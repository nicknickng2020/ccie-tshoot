import { Cloud, CloudAlert, CloudCheck, Moon, Plus, RefreshCw, Sun, Zap } from 'lucide-react';

export default function Header({
  theme,
  onToggleTheme,
  onGoHome,
  onStartSprint,
  onOpenNewTicket,
  onOpenSync,
  dueCount,
  syncStatus, // 'disconnected' | 'syncing' | 'synced' | 'error'
}) {
  const renderSyncIcon = () => {
    if (syncStatus === 'syncing') return <RefreshCw size={15} className="spin" />;
    if (syncStatus === 'synced') return <CloudCheck size={16} color="var(--green)" />;
    if (syncStatus === 'error') return <CloudAlert size={16} color="var(--red)" />;
    return <Cloud size={16} />;
  };

  const syncTitle =
    syncStatus === 'syncing'
      ? '正在同步到 GitHub Gist...'
      : syncStatus === 'synced'
        ? '已連結 GitHub Private Gist 自動同步'
        : syncStatus === 'error'
          ? 'GitHub Gist 同步失敗（點擊檢查）'
          : '設定 GitHub Gist 跨裝置自動同步 / JSON 備份';

  return (
    <header className="topbar">
      <button
        id="nav-brand-home"
        type="button"
        className="brand-btn"
        onClick={onGoHome}
        aria-label="返回 CCIE T-Shoot Lab 主頁"
      >
        <span className="brand-mark" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <line x1="6" y1="7" x2="18" y2="7" stroke="#2DD4BF" strokeWidth="2" />
            <line x1="6" y1="7" x2="12" y2="17" stroke="#2DD4BF" strokeWidth="2" />
            <line x1="18" y1="7" x2="12" y2="17" stroke="#F59E0B" strokeWidth="2" strokeDasharray="3 2" />
            <circle cx="6" cy="7" r="3" fill="#0B6E75" stroke="#5EEAD4" strokeWidth="1.5" />
            <circle cx="18" cy="7" r="3" fill="#0B6E75" stroke="#5EEAD4" strokeWidth="1.5" />
            <circle cx="12" cy="17" r="3.2" fill="#1E293B" stroke="#F59E0B" strokeWidth="1.5" />
          </svg>
        </span>
        <span>
          <span className="brand-title">CCIE T-Shoot Lab</span>
          <span className="brand-sub">Enterprise Infrastructure · PWA</span>
        </span>
      </button>

      <nav className="topbar-actions" aria-label="主導覽工具">
        <button
          id="nav-daily-sprint"
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onStartSprint}
        >
          <Zap size={14} />
          <span>每日 5 題快測</span>
          {dueCount > 0 && <span className="domain-count">({dueCount})</span>}
        </button>

        <button
          id="nav-add-ticket"
          type="button"
          className="btn btn-sm"
          onClick={onOpenNewTicket}
          title="新增自己日常遇過嘅故障實戰題"
        >
          <Plus size={15} />
          <span className="btn-label-hide-sm">新增踩坑題</span>
        </button>

        <button
          id="nav-data-sync"
          type="button"
          className="btn btn-sm"
          onClick={onOpenSync}
          title={syncTitle}
          aria-label="雲端同步與備份"
        >
          {renderSyncIcon()}
          <span className="btn-label-hide-sm">
            {syncStatus === 'syncing'
              ? '同步中'
              : syncStatus === 'synced'
                ? '已同步'
                : syncStatus === 'error'
                  ? '同步異常'
                  : '雲端同步'}
          </span>
        </button>

        <button
          id="nav-theme-toggle"
          type="button"
          className="btn btn-icon"
          onClick={onToggleTheme}
          title={theme === 'dark' ? '切換日間紙張模式' : '切換夜間 NOC 深色模式'}
          aria-label="切換深淺色主題"
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      </nav>
    </header>
  );
}
