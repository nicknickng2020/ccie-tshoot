import { useRef, useState } from 'react';
import {
  Cloud,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  RefreshCw,
  RotateCcw,
  Unlink,
  Upload,
  X,
} from 'lucide-react';
import { exportAllData, importAllData } from '../utils/storage';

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
  gistConfig,
  syncStatus,
  syncError,
  onConnectAndSync,
  onSyncNow,
  onToggleAutoSync,
  onDisconnectGist,
  onClose,
  onDataImported,
  onResetProgress,
}) {
  const fileRef = useRef(null);
  const [tokenInput, setTokenInput] = useState(gistConfig.token || '');
  const [showToken, setShowToken] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const isConnected = Boolean(gistConfig.token);
  const isSyncing = syncStatus === 'syncing';

  const handleConnectSubmit = async (e) => {
    e.preventDefault();
    setStatusMsg(null);
    const res = await onConnectAndSync(tokenInput);
    if (res.ok) {
      setStatusMsg({
        type: 'ok',
        text: 'GitHub Private Gist 雙向同步成功！以後你喺任何電腦或手機貼上同一條 Token，就會自動拉取並合併所有紀錄。',
      });
    } else {
      setStatusMsg({ type: 'err', text: res.error || '同步失敗，請檢查 Token 權限。' });
    }
  };

  const handleManualSync = async () => {
    setStatusMsg(null);
    const res = await onSyncNow();
    if (res.ok) {
      setStatusMsg({ type: 'ok', text: '雙向合併同步完成！所有進度、個人筆記及自訂題目均已更新至最新。' });
    } else {
      setStatusMsg({ type: 'err', text: res.error || '同步失敗' });
    }
  };

  const handleDisconnect = () => {
    onDisconnectGist();
    setTokenInput('');
    setStatusMsg({ type: 'ok', text: '已中斷本機連結並清除本機儲存嘅 Token（雲端 Gist 備份仍安全保留）。' });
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
    setStatusMsg({ type: 'ok', text: '已下載完整 JSON 備份檔案。' });
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const restored = importAllData(text);
      onDataImported(restored);
      setStatusMsg({ type: 'ok', text: '備份匯入成功！所有進度、筆記及自訂題目已還原。' });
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
    setStatusMsg({ type: 'ok', text: '已清除溫習答題進度（已保留個人筆記同自訂題目）。' });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="sync-modal-title">
      <div className="modal-card" style={{ maxWidth: '580px' }}>
        <div className="modal-head">
          <h2 id="sync-modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Cloud size={18} color="var(--accent)" />
            <span>GitHub Private Gist 跨裝置自動同步</span>
          </h2>
          <button type="button" className="btn btn-icon btn-ghost" onClick={onClose} aria-label="關閉">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {statusMsg && <div className={`inline-msg ${statusMsg.type}`}>{statusMsg.text}</div>}
          {!statusMsg && syncError && <div className="inline-msg err">{syncError}</div>}

          {/* GitHub Gist Cloud Sync Box */}
          <div className="sync-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '14px' }}>
                {isConnected ? '已連結私人雲端 Gist' : '步驟：10 秒建立 gist 專用 Token'}
              </strong>
              {isConnected && (
                <span className="badge badge-green">
                  上次同步：{formatSyncTime(gistConfig.lastSyncedAt)}
                </span>
              )}
            </div>

            {!isConnected && (
              <ol className="sync-steps">
                <li>
                  打開{' '}
                  <a
                    href="https://github.com/settings/tokens/new?scopes=gist&description=CCIE-TShoot-Sync"
                    target="_blank"
                    rel="noreferrer"
                    className="sync-link"
                  >
                    GitHub 建立 Token 頁面 <ExternalLink size={12} style={{ display: 'inline', verticalAlign: '-1px' }} />
                  </a>
                  （已自動幫你勾選最低權限 <code>gist</code>）。
                </li>
                <li>拉到底撳 <strong>Generate token</strong>，複製 <code>ghp_...</code> 貼喺下面。</li>
                <li>喺你另一部電腦或手機貼入<strong>同一條 Token</strong>，即會自動搜尋並雙向合併你嘅紀錄！</li>
              </ol>
            )}

            <form onSubmit={handleConnectSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="field-group">
                <label className="field-label" htmlFor="gist-token-input">
                  GitHub Personal Access Token（只儲於本機瀏覽器，絕唔會外傳）
                </label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <input
                    id="gist-token-input"
                    type={showToken ? 'text' : 'password'}
                    className="field-input"
                    style={{ fontFamily: 'var(--font-mono)', fontSize: '12.5px' }}
                    placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    autoComplete="off"
                  />
                  <button
                    type="button"
                    className="btn btn-icon"
                    onClick={() => setShowToken((v) => !v)}
                    title={showToken ? '隱藏 Token' : '顯示 Token'}
                    aria-label="顯示或隱藏 Token"
                  >
                    {showToken ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                {!isConnected ? (
                  <button
                    id="gist-connect-btn"
                    type="submit"
                    className="btn btn-primary"
                    disabled={isSyncing || !tokenInput.trim()}
                    style={{ flex: 1 }}
                  >
                    <RefreshCw size={15} className={isSyncing ? 'spin' : ''} />
                    <span>{isSyncing ? '正在連結並同步...' : '連結並立即同步'}</span>
                  </button>
                ) : (
                  <>
                    <button
                      id="gist-sync-now-btn"
                      type="button"
                      className="btn btn-primary"
                      disabled={isSyncing}
                      onClick={handleManualSync}
                      style={{ flex: 1 }}
                    >
                      <RefreshCw size={15} className={isSyncing ? 'spin' : ''} />
                      <span>{isSyncing ? '正在雙向合併...' : '立即雙向同步'}</span>
                    </button>

                    {tokenInput.trim() !== gistConfig.token && (
                      <button type="submit" className="btn" disabled={isSyncing || !tokenInput.trim()}>
                        更新 Token
                      </button>
                    )}

                    <button
                      id="gist-disconnect-btn"
                      type="button"
                      className="btn btn-danger"
                      onClick={handleDisconnect}
                      title="中斷呢部機嘅自動同步並清除 Token"
                    >
                      <Unlink size={14} />
                      <span>中斷</span>
                    </button>
                  </>
                )}
              </div>
            </form>

            {isConnected && (
              <div className="sync-meta-row">
                <label style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '12.5px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={gistConfig.autoSync !== false}
                    onChange={(e) => onToggleAutoSync(e.target.checked)}
                  />
                  <span>答題 / 寫筆記後自動背景同步（切換分頁自動拉最新）</span>
                </label>

                {gistConfig.gistId && (
                  <a
                    href={`https://gist.github.com/${gistConfig.gistId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="sync-link"
                    style={{ fontSize: '12px', fontFamily: 'var(--font-mono)' }}
                  >
                    睇私人 Gist <ExternalLink size={11} style={{ display: 'inline', verticalAlign: '-1px' }} />
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Local JSON Backup Fallback */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--ink-secondary)' }}>
              本機檔案備份 / 進階工具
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
