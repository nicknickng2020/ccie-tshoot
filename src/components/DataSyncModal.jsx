import { useRef, useState } from 'react';
import { Download, RotateCcw, Upload, X } from 'lucide-react';
import { exportAllData, importAllData } from '../utils/storage';

export default function DataSyncModal({ onClose, onDataImported, onResetProgress }) {
  const fileRef = useRef(null);
  const [statusMsg, setStatusMsg] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleDownloadBackup = () => {
    const json = exportAllData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ccie-tshoot-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg({ type: 'ok', text: '已下載完整備份檔案（包含溫習進度、個人備忘及自訂實戰題）。' });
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
      <div className="modal-card" style={{ maxWidth: '520px' }}>
        <div className="modal-head">
          <h2 id="sync-modal-title">資料備份與跨裝置同步</h2>
          <button type="button" className="btn btn-icon btn-ghost" onClick={onClose} aria-label="關閉">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--ink-secondary)' }}>
            所有答題紀錄、遺忘曲線排程、個人備忘同自訂實戰題都安全儲存在你部機嘅瀏覽器（100% 離線可用）。你可以隨時匯出 JSON 喺電腦同手機 PWA 之間同步。
          </p>

          {statusMsg && <div className={`inline-msg ${statusMsg.type}`}>{statusMsg.text}</div>}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button
              id="sync-export-btn"
              type="button"
              className="btn btn-primary"
              onClick={handleDownloadBackup}
            >
              <Download size={15} />
              <span>匯出 JSON 備份檔</span>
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
              className="btn"
              onClick={() => fileRef.current?.click()}
            >
              <Upload size={15} />
              <span>從 JSON 檔匯入還原</span>
            </button>

            <hr style={{ width: '100%', border: 'none', borderTop: '1px solid var(--border-hairline)', margin: '6px 0' }} />

            <button
              id="sync-reset-progress"
              type="button"
              className="btn btn-danger"
              onClick={handleReset}
            >
              <RotateCcw size={15} />
              <span>{confirmReset ? '再按一次確認清空所有答題紀錄' : '重設所有答題與排程進度'}</span>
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
