const STORAGE_KEYS = {
  PROGRESS: 'ccie_tshoot_progress_v1',
  NOTES: 'ccie_tshoot_notes_v1',
  NOTE_META: 'ccie_tshoot_note_meta_v1',
  CUSTOM_TICKETS: 'ccie_tshoot_custom_v1',
  DELETED_CUSTOM: 'ccie_tshoot_deleted_custom_v1',
  THEME: 'ccie_tshoot_theme_v1',
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PROGRESS);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveProgress(progress) {
  localStorage.setItem(STORAGE_KEYS.PROGRESS, JSON.stringify(progress));
}

export function loadNotes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.NOTES);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveNotes(notes) {
  localStorage.setItem(STORAGE_KEYS.NOTES, JSON.stringify(notes));
}

export function loadNoteMeta() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.NOTE_META);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveNoteMeta(meta) {
  localStorage.setItem(STORAGE_KEYS.NOTE_META, JSON.stringify(meta));
}

export function loadCustomTickets() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_TICKETS);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveCustomTickets(tickets) {
  localStorage.setItem(STORAGE_KEYS.CUSTOM_TICKETS, JSON.stringify(tickets));
}

export function loadDeletedCustomIds() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DELETED_CUSTOM);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveDeletedCustomIds(ids) {
  localStorage.setItem(STORAGE_KEYS.DELETED_CUSTOM, JSON.stringify(ids));
}

export function loadTheme() {
  try {
    return localStorage.getItem(STORAGE_KEYS.THEME) || 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme) {
  localStorage.setItem(STORAGE_KEYS.THEME, theme);
}

/**
 * SM-2 Spaced Repetition review scheduling tailored for CCIE troubleshooting retention.
 * rating: 'again' (0) | 'hard' (1) | 'good' (2) | 'easy' (3)
 */
export function computeNextReview(existing, rating, wasCorrect) {
  const now = Date.now();
  const prev = existing || {
    attempts: 0,
    correctCount: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    streak: 0,
    lastResult: null,
    nextReviewAt: now,
    lastReviewedAt: null,
  };

  let ease = prev.easeFactor || 2.5;
  let intervalDays = prev.intervalDays || 0;
  let streak = prev.streak || 0;

  if (rating === 'again') {
    intervalDays = 0; // Due immediately / today
    streak = 0;
    ease = Math.max(1.3, ease - 0.2);
  } else if (rating === 'hard') {
    intervalDays = intervalDays < 1 ? 1 : Math.max(2, Math.round(intervalDays * 1.2));
    streak = wasCorrect ? streak + 1 : 0;
    ease = Math.max(1.3, ease - 0.15);
  } else if (rating === 'good') {
    if (streak === 0) intervalDays = 3;
    else if (streak === 1) intervalDays = 6;
    else intervalDays = Math.round(intervalDays * ease);
    streak = streak + 1;
  } else if (rating === 'easy') {
    if (streak === 0) intervalDays = 7;
    else intervalDays = Math.round(Math.max(7, intervalDays * ease * 1.3));
    streak = streak + 1;
    ease = Math.min(3.0, ease + 0.15);
  }

  const nextReviewAt = intervalDays === 0 ? now : now + intervalDays * DAY_MS;

  return {
    attempts: (prev.attempts || 0) + 1,
    correctCount: (prev.correctCount || 0) + (wasCorrect ? 1 : 0),
    intervalDays,
    easeFactor: Number(ease.toFixed(2)),
    streak,
    lastResult: wasCorrect ? 'correct' : 'wrong',
    lastRating: rating,
    lastReviewedAt: now,
    nextReviewAt,
  };
}

export function getTicketStatus(record) {
  if (!record || !record.attempts) return 'unseen';
  const now = Date.now();
  if (record.lastResult === 'wrong' || record.lastRating === 'again') return 'needs_work';
  if (record.nextReviewAt && record.nextReviewAt <= now) return 'due';
  if (record.streak >= 2 && record.intervalDays >= 5) return 'mastered';
  return 'scheduled';
}

export function formatNextReview(record) {
  if (!record || !record.attempts) return '未練習';
  const now = Date.now();
  if (record.lastRating === 'again' || record.nextReviewAt <= now) return '今日重溫';
  const diffDays = Math.ceil((record.nextReviewAt - now) / DAY_MS);
  if (diffDays <= 1) return '明日重溫';
  return `${diffDays} 日後重溫`;
}

export function exportAllData() {
  return JSON.stringify(
    {
      version: 2,
      exportedAt: new Date().toISOString(),
      progress: loadProgress(),
      notes: loadNotes(),
      noteUpdatedAt: loadNoteMeta(),
      customTickets: loadCustomTickets(),
      deletedCustomIds: loadDeletedCustomIds(),
    },
    null,
    2
  );
}

export function importAllData(jsonString) {
  const parsed = JSON.parse(jsonString);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('無效嘅備份檔案格式');
  }
  if (parsed.progress && typeof parsed.progress === 'object') {
    saveProgress(parsed.progress);
  }
  if (parsed.notes && typeof parsed.notes === 'object') {
    saveNotes(parsed.notes);
  }
  if (parsed.noteUpdatedAt && typeof parsed.noteUpdatedAt === 'object') {
    saveNoteMeta(parsed.noteUpdatedAt);
  }
  if (Array.isArray(parsed.customTickets)) {
    saveCustomTickets(parsed.customTickets);
  }
  if (Array.isArray(parsed.deletedCustomIds)) {
    saveDeletedCustomIds(parsed.deletedCustomIds);
  }
  return {
    progress: loadProgress(),
    notes: loadNotes(),
    noteUpdatedAt: loadNoteMeta(),
    customTickets: loadCustomTickets(),
    deletedCustomIds: loadDeletedCustomIds(),
  };
}

export function clearProgressOnly() {
  localStorage.removeItem(STORAGE_KEYS.PROGRESS);
}
