import { createClient } from '@supabase/supabase-js';

const RUNTIME_CFG_KEY = 'ccie_tshoot_supabase_cfg_v1';
const LAST_SYNC_KEY = 'ccie_tshoot_last_sync_v1';
const SYNC_TABLE = 'user_sync_state';

let cachedClient = null;
let cachedKey = '';

function normalizeSupabaseUrl(raw) {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    return new URL(trimmed).origin;
  } catch {
    return trimmed.replace(/\/+$/, '');
  }
}

export function getEnvSupabaseConfig() {
  return {
    url: normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL),
    anonKey: (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim(),
  };
}

export function loadRuntimeSupabaseConfig() {
  try {
    const raw = localStorage.getItem(RUNTIME_CFG_KEY);
    return raw ? JSON.parse(raw) : { url: '', anonKey: '' };
  } catch {
    return { url: '', anonKey: '' };
  }
}

export function saveRuntimeSupabaseConfig(cfg) {
  localStorage.setItem(RUNTIME_CFG_KEY, JSON.stringify({
    url: normalizeSupabaseUrl(cfg.url),
    anonKey: (cfg.anonKey || '').trim(),
  }));
  cachedClient = null;
  cachedKey = '';
}

export function getActiveSupabaseConfig() {
  const env = getEnvSupabaseConfig();
  if (env.url && env.anonKey) {
    return { ...env, source: 'env' };
  }
  const rt = loadRuntimeSupabaseConfig();
  if (rt.url && rt.anonKey) {
    return { ...rt, source: 'local' };
  }
  return { url: '', anonKey: '', source: 'none' };
}

export function getSupabaseClient() {
  const cfg = getActiveSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) return null;
  const sig = `${cfg.url}|${cfg.anonKey}`;
  if (cachedClient && cachedKey === sig) return cachedClient;
  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  cachedKey = sig;
  return cachedClient;
}

export function loadLastSyncedAt() {
  try {
    const v = localStorage.getItem(LAST_SYNC_KEY);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

export function saveLastSyncedAt(ts) {
  localStorage.setItem(LAST_SYNC_KEY, String(ts));
}

/**
 * Conflict-safe bidirectional merge between local and cloud payloads.
 * Ensures practicing on Phone + Laptop never overwrites each other.
 */
export function mergeSyncPayloads(local, remote) {
  if (!remote || typeof remote !== 'object') return local;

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

  const locMeta = local.noteUpdatedAt || {};
  const remMeta = remote.noteUpdatedAt || {};
  const mergedNotes = { ...(remote.notes || {}) };
  const mergedNoteMeta = { ...remMeta };

  for (const [id, locText] of Object.entries(local.notes || {})) {
    const remText = mergedNotes[id];
    const lt = locMeta[id] || 0;
    const rt = remMeta[id] || 0;
    if (
      remText === undefined ||
      lt > rt ||
      (lt === rt && String(locText || '').length >= String(remText || '').length)
    ) {
      mergedNotes[id] = locText;
      mergedNoteMeta[id] = Math.max(lt, rt);
    }
  }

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

function friendlySupabaseError(err) {
  const msg = err?.message || String(err || '');
  if (/Invalid login credentials/i.test(msg)) return '電郵或密碼唔啱，請再檢查。';
  if (/Email not confirmed/i.test(msg)) return '請先去你嘅 Email 信箱撳確認連結，再返黎登入。';
  if (/User already registered/i.test(msg)) return '呢個 Email 已經註冊咗，直接切換去「登入」就得！';
  if (/Password should be at least/i.test(msg)) return '密碼至少需要 6 個字元。';
  if (/relation .*user_sync_state.* does not exist/i.test(msg) || /42P01/.test(msg)) {
    return '尚未喺 Supabase SQL Editor 建立 user_sync_state 資料表，請先執行設定 SQL。';
  }
  return msg || '雲端同步發生錯誤';
}

export async function signInWithEmail(email, password) {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('尚未設定 Supabase 連線資料');
  const { data, error } = await sb.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw new Error(friendlySupabaseError(error));
  return data.user;
}

export async function signUpWithEmail(email, password) {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('尚未設定 Supabase 連線資料');
  const { data, error } = await sb.auth.signUp({
    email: email.trim(),
    password,
    options: {
      emailRedirectTo: window.location.origin + window.location.pathname,
    },
  });
  if (error) throw new Error(friendlySupabaseError(error));
  return {
    user: data.user,
    needsEmailConfirm: Boolean(data.user && !data.session),
  };
}

export async function signInWithGoogle() {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('尚未設定 Supabase 連線資料');
  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin + window.location.pathname,
    },
  });
  if (error) throw new Error(friendlySupabaseError(error));
}

export async function signOutCloud() {
  const sb = getSupabaseClient();
  if (!sb) return;
  await sb.auth.signOut();
}

export async function syncWithSupabase(userId, localPayload) {
  const sb = getSupabaseClient();
  if (!sb) throw new Error('尚未設定 Supabase 連線資料');

  const { data: row, error: fetchErr } = await sb
    .from(SYNC_TABLE)
    .select('payload')
    .eq('user_id', userId)
    .maybeSingle();

  if (fetchErr) throw new Error(friendlySupabaseError(fetchErr));

  const merged = mergeSyncPayloads(localPayload, row?.payload || null);

  const { error: upsertErr } = await sb
    .from(SYNC_TABLE)
    .upsert(
      {
        user_id: userId,
        payload: merged,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' }
    );

  if (upsertErr) throw new Error(friendlySupabaseError(upsertErr));

  const syncedAt = Date.now();
  saveLastSyncedAt(syncedAt);
  return { merged, syncedAt };
}

export const SETUP_SQL = `create table if not exists public.user_sync_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_sync_state enable row level security;

create policy "Users manage own sync state"
  on public.user_sync_state
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);`;
