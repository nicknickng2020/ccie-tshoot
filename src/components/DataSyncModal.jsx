import { useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  LogIn,
  LogOut,
  RefreshCw,
  RotateCcw,
  Settings,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { exportAllData, importAllData } from '../utils/storage';
import {
  SETUP_SQL,
  getActiveSupabaseConfig,
  saveRuntimeSupabaseConfig,
  signInWithEmail,
  signOutCloud,
  signUpWithEmail,
} from '../utils/supabaseSync';

function formatSyncTime(ts) {
  if (!ts) return '尚未同步';
  try {
    return new Date(ts).toLocaleString('zh-HK', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '已同步';
  }
}

export default function DataSyncModal({
  user,
  syncStatus,
  syncError,
  lastSyncedAt,
  onSyncNow,
  onSupabaseConfigUpdated,
  onClose,
  onDataImported,
  onResetProgress,
}) {
  const fileRef = useRef(null);
  const activeCfg = getActiveSupabaseConfig();

  const [authMode, setAuthMode] = useState('login'); // 'login' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const [showSetup, setShowSetup] = useState(activeCfg.source === 'none');
  const [sbUrl, setSbUrl] = useState(activeCfg.url || '');
  const [sbKey, setSbKey] = useState(activeCfg.anonKey || '');
  const [copiedSql, setCopiedSql] = useState(false);

  const [statusMsg, setStatusMsg] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const isConfigured = activeCfg.source !== 'none';
  const isSyncing = syncStatus === 'syncing';

  const handleSaveSupabaseConfig = (e) => {
    e.preventDefault();
    if (!sbUrl.trim() || !sbKey.trim()) {
      setStatusMsg({ type: 'err', text: '請輸入 Supabase Project URL 同 Anon Public Key。' });
      return;
    }
    saveRuntimeSupabaseConfig({ url: sbUrl, anonKey: sbKey });
    onSupabaseConfigUpdated();
    setShowSetup(false);
    setStatusMsg({ type: 'ok', text: '已儲存 Supabase 連線設定，而家可以用 Email 註冊或登入！' });
  };

  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      if (authMode === 'login') {
        await signInWithEmail(email, password);
        setStatusMsg({ type: 'ok', text: '登入成功！正在同步你嘅雲端溫習紀錄...' });
      } else {
        const res = await signUpWithEmail(email, password);
        if (res.needsEmailConfirm) {
          setStatusMsg({
            type: 'ok',
            text: '註冊成功！請去你嘅 Email 信箱撳確認連結（或者喺 Supabase Auth 關掉 Confirm Email），然後返黎登入。',
          });
        } else {
          setStatusMsg({ type: 'ok', text: '註冊並登入成功！已自動開始雲端同步。' });
        }
      }
      setPassword('');
    } catch (err) {
      setStatusMsg({ type: 'err', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    try {
      await signOutCloud();
      setStatusMsg({ type: 'ok', text: '已登出（本機離線紀錄仍保留，雲端資料不受影響）。' });
    } finally {
      setBusy(false);
    }
  };

  const handleManualSync = async () => {
    setStatusMsg(null);
    const res = await onSyncNow();
    if (res.ok) {
      setStatusMsg({ type: 'ok', text: '雙向合併同步完成！全部電腦同手機嘅進度已對齊。' });
    } else {
      setStatusMsg({ type: 'err', text: res.error || '同步失敗' });
    }
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SETUP_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 1600);
    } catch {
      // ignore
    }
  };

  const handleDownloadBackup = () => {
    const json = exportAllData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ccie-tshoot-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg({ type: 'ok', text: '已下載 JSON 備份檔案。' });
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const restored = importAllData(text);
      onDataImported(restored);
      setStatusMsg({ type: 'ok', text: '備份匯入成功！' });
    } catch (err) {
      setStatusMsg({ type: 'err', text: `匯入失敗：${err.message}` });
    }
    e.target.value = '';
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    onResetProgress();
    setConfirmReset(false);
    setStatusMsg({ type: 'ok', text: '已重設本機答題進度（筆記與自訂題目已保留）。' });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="sync-modal-title">
      <div className="modal-card" style={{ maxWidth: '560px' }}>
        <div className="modal-head">
          <h2 id="sync-modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Cloud size={18} color="var(--accent)" />
            <span>帳號雲端同步 (Supabase)</span>
          </h2>
          <button type="button" className="btn btn-icon btn-ghost" onClick={onClose} aria-label="關閉">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {statusMsg && <div className={`inline-msg ${statusMsg.type}`}>{statusMsg.text}</div>}
          {!statusMsg && syncError && <div className="inline-msg err">{syncError}</div>}

          {/* Logged-in State */}
          {user ? (
            <div className="sync-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: '12px', color: 'var(--ink-muted)' }}>已登入帳號</div>
                  <strong style={{ fontSize: '14.5px', fontFamily: 'var(--font-mono)' }}>{user.email}</strong>
                </div>
                <span className="badge badge-green">上次同步：{formatSyncTime(lastSyncedAt)}</span>
              </div>

              <p style={{ margin: 0, fontSize: '13px', color: 'var(--ink-secondary)' }}>
                答題、排程、個人筆記同自訂題目會喺背景自動雙向合併同步。喺任何電腦或手機用同一個 Email 登入即會自動拉齊全部紀錄！
              </p>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  id="cloud-sync-now"
                  type="button"
                  className="btn btn-primary"
                  disabled={isSyncing}
                  onClick={handleManualSync}
                  style={{ flex: 1 }}
                >
                  <RefreshCw size={15} className={isSyncing ? 'spin' : ''} />
                  <span>{isSyncing ? '同步中...' : '立即雙向同步'}</span>
                </button>
                <button
                  id="cloud-signout"
                  type="button"
                  className="btn btn-danger"
                  disabled={busy}
                  onClick={handleSignOut}
                >
                  <LogOut size={14} />
                  <span>登出</span>
                </button>
              </div>
            </div>
          ) : isConfigured && !showSetup ? (
            /* Logged-out Auth Form (Email + Password) */
            <div className="sync-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${authMode === 'login' ? 'btn-primary' : ''}`}
                    onClick={() => { setAuthMode('login'); setStatusMsg(null); }}
                  >
                    <LogIn size={14} />
                    <span>登入</span>
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${authMode === 'signup' ? 'btn-primary' : ''}`}
                    onClick={() => { setAuthMode('signup'); setStatusMsg(null); }}
                  >
                    <UserPlus size={14} />
                    <span>首次註冊</span>
                  </button>
                </div>

                {activeCfg.source !== 'env' && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setShowSetup(true)}
                  >
                    <Settings size={13} />
                    <span>設定</span>
                  </button>
                )}
              </div>

              <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div className="field-group">
                  <label className="field-label" htmlFor="auth-email">Email</label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    className="field-input"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="auth-password">密碼（至少 6 位）</label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    className="field-input"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                  />
                </div>

                <button
                  id="auth-submit-btn"
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy}
                >
                  <span>
                    {busy
                      ? '處理中...'
                      : authMode === 'login'
                        ? '登入並同步雲端紀錄'
                        : '建立帳號並開始同步'}
                  </span>
                </button>
              </form>
            </div>
          ) : (
            /* One-time Supabase Project Setup Guide */
            <div className="sync-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '14px' }}>一次性設定免費 Supabase 雲端資料庫</strong>
                {isConfigured && (
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowSetup(false)}>
                    返回登入
                  </button>
                )}
              </div>

              <ol className="sync-steps">
                <li>
                  去{' '}
                  <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer" className="sync-link">
                    Supabase Dashboard <ExternalLink size={12} style={{ display: 'inline', verticalAlign: '-1px' }} />
                  </a>{' '}
                  開一個免費 Project。
                </li>
                <li>去左邊 <strong>SQL Editor</strong> 貼上並執行下面段建表 SQL（只需做一次）。</li>
                <li>
                  將 <strong>Project Settings → Data API / API Keys</strong> 入面嘅 <code>Project URL</code> 同{' '}
                  <code>anon / publishable key</code> 加落 GitHub Repo Secrets（<code>VITE_SUPABASE_URL</code>、
                  <code>VITE_SUPABASE_ANON_KEY</code>），或者先貼喺下面測試：
                </li>
              </ol>

              <div className="code-block-wrap">
                <div className="code-block-head">
                  <span>supabase/schema.sql</span>
                  <button type="button" className="term-btn" onClick={handleCopySql}>
                    {copiedSql ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedSql ? '已複製 SQL' : '複製 SQL'}</span>
                  </button>
                </div>
                <pre className="code-block-pre" style={{ maxHeight: '130px', overflowY: 'auto' }}>
                  {SETUP_SQL}
                </pre>
              </div>

              <form onSubmit={handleSaveSupabaseConfig} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <input
                  className="field-input"
                  style={{ fontFamily: 'var(--font-mono)', fontSize: '12px' }}
                  placeholder="https://xxxxxxxxxxxx.supabase.co"
                  value={sbUrl}
                  onChange={(e) => setSbUrl(e.target.value)}
                />
                <input
                  className="field-input"
                  style={{ fontFamily: 'var(--font-mono)', fontSize: '12px' }}
                  placeholder="eyJhbGciOiJIUzI1NiIs... (anon / publishable key)"
                  value={sbKey}
                  onChange={(e) => setSbKey(e.target.value)}
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  儲存 Supabase 連線並前往登入
                </button>
              </form>
            </div>
          )}

          {/* Local JSON Backup Fallback */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--ink-secondary)' }}>
              本機檔案備份 / 重設
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button id="sync-export-btn" type="button" className="btn btn-sm" onClick={handleDownloadBackup}>
                <Download size={14} />
                <span>匯出 JSON 檔</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json,.json"
                style={{ display: 'none' }}
                onChange={handleImportFile}
              />
              <button
                id="sync-import-btn"
                type="button"
                className="btn btn-sm"
                onClick={() => fileRef.current?.click()}
              >
                <Upload size={14} />
                <span>匯入 JSON 檔</span>
              </button>
            </div>

            <button
              id="sync-reset-progress"
              type="button"
              className="btn btn-sm btn-danger"
              onClick={handleReset}
              style={{ marginTop: '4px' }}
            >
              <RotateCcw size={14} />
              <span>{confirmReset ? '再按一次確認清空本機答題紀錄' : '重設本機答題與排程進度'}</span>
            </button>
          </div>
        </div>

        <div className="modal-foot">
          <button type="button" className="btn" onClick={onClose}>
            關閉
          </button>
        </div>
      </div>
    </div>
  );
}
