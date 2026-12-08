const GIST_CONFIG_KEY = 'ccie_tshoot_gist_config_v1';
const GIST_FILENAME = 'ccie-tshoot-sync.json';
const GIST_DESCRIPTION = 'CCIE T-Shoot Lab — Personal Sync Data (Private)';

export function loadGistConfig() {
  try {
    const raw = localStorage.getItem(GIST_CONFIG_KEY);
    return raw ? JSON.parse(raw) : { token: '', gistId: '', lastSyncedAt: null, autoSync: true };
  } catch {
    return { token: '', gistId: '', lastSyncedAt: null, autoSync: true };
  }
}

export function saveGistConfig(config) {
  localStorage.setItem(GIST_CONFIG_KEY, JSON.stringify(config));
}

export function clearGistConfig() {
  localStorage.removeItem(GIST_CONFIG_KEY);
}

/**
 * Conflict-safe merge between local and remote sync payloads.
 * Ensures completing tickets on Phone + Laptop never overwrites each other.
 */
export function mergeSyncPayloads(local, remote) {
  if (!remote || typeof remote !== 'object') return local;

  // 1. Merge progress per ticketId (pick latest lastReviewedAt, tie-break by attempts)
  const mergedProgress = { ...(remote.progress || {}) };
  for (const [id, locRec] of Object.entries(local.progress || {})) {
    const remRec = mergedProgress[id];
    if (!remRec) {
      mergedProgress[id] = locRec;
    } else {
      const locTime = locRec.lastReviewedAt || 0;
      const remTime = remRec.lastReviewedAt || 0;
      if (locTime > remTime || (locTime === remTime && (locRec.attempts || 0) >= (remRec.attempts || 0))) {
        mergedProgress[id] = locRec;
      }
    }
  }

  // 2. Merge notes using per-note timestamps (noteUpdatedAt)
  const locMeta = local.noteUpdatedAt || {};
  const remMeta = remote.noteUpdatedAt || {};
  const mergedNotes = { ...(remote.notes || {}) };
  const mergedNoteMeta = { ...remMeta };

  for (const [id, locText] of Object.entries(local.notes || {})) {
    const remText = mergedNotes[id];
    const lt = locMeta[id] || 0;
    const rt = remMeta[id] || 0;
    if (remText === undefined || lt > rt || (lt === rt && String(locText || '').length >= String(remText || '').length)) {
      mergedNotes[id] = locText;
      mergedNoteMeta[id] = Math.max(lt, rt);
    }
  }

  // 3. Merge customTickets with deletion tombstones
  const deletedSet = new Set([
    ...(local.deletedCustomIds || []),
    ...(remote.deletedCustomIds || []),
  ]);

  const ticketMap = new Map();
  for (const t of remote.customTickets || []) {
    if (t && t.id && !deletedSet.has(t.id)) ticketMap.set(t.id, t);
  }
  for (const t of local.customTickets || []) {
    if (t && t.id && !deletedSet.has(t.id)) ticketMap.set(t.id, t);
  }

  const mergedCustomTickets = Array.from(ticketMap.values()).sort((a, b) => {
    const ta = Number(String(a.id).replace('custom-', '')) || 0;
    const tb = Number(String(b.id).replace('custom-', '')) || 0;
    return tb - ta;
  });

  return {
    version: 2,
    updatedAt: Date.now(),
    progress: mergedProgress,
    notes: mergedNotes,
    noteUpdatedAt: mergedNoteMeta,
    customTickets: mergedCustomTickets,
    deletedCustomIds: Array.from(deletedSet),
  };
}

function githubHeaders(token) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token.trim()}`,
    'Content-Type': 'application/json',
  };
}

async function parseGitHubError(res) {
  try {
    const data = await res.json();
    if (res.status === 401) return 'Token 無效或已過期，請檢查並重新貼上。';
    if (res.status === 403) return 'Token 權限不足（請確保已勾選 gist 權限）或超出 API 限額。';
    if (res.status === 404) return '搵唔到對應嘅 Gist，請確認 Token 已開 gist 權限。';
    return data.message || `GitHub API 錯誤 (${res.status})`;
  } catch {
    return `GitHub API 錯誤 (${res.status})`;
  }
}

async function findExistingGist(token) {
  const res = await fetch('https://api.github.com/gists?per_page=100', {
    headers: githubHeaders(token),
  });
  if (!res.ok) throw new Error(await parseGitHubError(res));
  const list = await res.json();
  return list.find((g) => g.files && g.files[GIST_FILENAME]) || null;
}

async function fetchGistPayload(token, gistId) {
  const res = await fetch(`https://api.github.com/gists/${gistId}`, {
    headers: githubHeaders(token),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(await parseGitHubError(res));
  const gist = await res.json();
  const file = gist.files?.[GIST_FILENAME];
  if (!file) return null;

  let content = file.content;
  if (file.truncated && file.raw_url) {
    const rawRes = await fetch(file.raw_url);
    content = await rawRes.text();
  }
  return JSON.parse(content);
}

async function createGist(token, payload) {
  const res = await fetch('https://api.github.com/gists', {
    method: 'POST',
    headers: githubHeaders(token),
    body: JSON.stringify({
      description: GIST_DESCRIPTION,
      public: false,
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(payload, null, 2),
        },
      },
    }),
  });
  if (!res.ok) throw new Error(await parseGitHubError(res));
  const gist = await res.json();
  return gist.id;
}

async function updateGist(token, gistId, payload) {
  const res = await fetch(`https://api.github.com/gists/${gistId}`, {
    method: 'PATCH',
    headers: githubHeaders(token),
    body: JSON.stringify({
      description: GIST_DESCRIPTION,
      files: {
        [GIST_FILENAME]: {
          content: JSON.stringify(payload, null, 2),
        },
      },
    }),
  });
  if (!res.ok) throw new Error(await parseGitHubError(res));
  return gistId;
}

/**
 * Full bidirectional sync:
 * 1. Locate existing Private Gist (or create one if first device)
 * 2. Pull remote payload and smart-merge with local state
 * 3. Push merged payload back to Private Gist
 */
export async function syncWithGitHubGist(token, existingGistId, localPayload) {
  const cleanToken = (token || '').trim();
  if (!cleanToken) throw new Error('請先輸入 GitHub Personal Access Token');

  let gistId = (existingGistId || '').trim();
  let remotePayload = null;

  if (gistId) {
    remotePayload = await fetchGistPayload(cleanToken, gistId);
    if (!remotePayload) {
      gistId = '';
    }
  }

  if (!gistId) {
    const existing = await findExistingGist(cleanToken);
    if (existing) {
      gistId = existing.id;
      remotePayload = await fetchGistPayload(cleanToken, gistId);
    }
  }

  const merged = mergeSyncPayloads(localPayload, remotePayload);

  if (!gistId) {
    gistId = await createGist(cleanToken, merged);
  } else {
    await updateGist(cleanToken, gistId, merged);
  }

  const syncedAt = Date.now();
  return {
    gistId,
    merged,
    syncedAt,
  };
}
