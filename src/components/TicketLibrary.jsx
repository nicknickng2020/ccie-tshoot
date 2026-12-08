import { useMemo, useState } from 'react';
import { AlertCircle, Plus, Search, StickyNote, Zap } from 'lucide-react';
import { DIFFICULTY_META, DOMAINS } from '../data/domains';
import { formatNextReview, getTicketStatus } from '../utils/storage';

const STATUS_FILTERS = [
  { id: 'all', label: '全部' },
  { id: 'due', label: '待重溫' },
  { id: 'needs_work', label: '答錯重練' },
  { id: 'unseen', label: '未做過' },
  { id: 'mastered', label: '已掌握' },
  { id: 'custom', label: '自訂題目' },
];

export default function TicketLibrary({
  tickets,
  progress,
  notes,
  onSelectTicket,
  onStartSprint,
  onOpenNewTicket,
}) {
  const [selectedDomain, setSelectedDomain] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [query, setQuery] = useState('');

  const stats = useMemo(() => {
    let dueCount = 0;
    let masteredCount = 0;
    let attempts = 0;
    let correct = 0;
    const domainStats = {};

    for (const t of tickets) {
      const rec = progress[t.id];
      const st = getTicketStatus(rec);
      if (st === 'due' || st === 'needs_work') dueCount += 1;
      if (st === 'mastered') masteredCount += 1;
      if (rec && rec.attempts > 0) {
        attempts += rec.attempts;
        correct += rec.correctCount || 0;
        if (!domainStats[t.domain]) {
          domainStats[t.domain] = { attempts: 0, correct: 0 };
        }
        domainStats[t.domain].attempts += rec.attempts;
        domainStats[t.domain].correct += rec.correctCount || 0;
      }
    }

    let weakestDomain = null;
    let lowestAcc = 1;
    for (const [dom, ds] of Object.entries(domainStats)) {
      const acc = ds.correct / ds.attempts;
      if (acc < lowestAcc && acc < 0.85) {
        lowestAcc = acc;
        weakestDomain = { domain: dom, acc: Math.round(acc * 100) };
      }
    }

    return {
      total: tickets.length,
      dueCount,
      masteredCount,
      accuracy: attempts > 0 ? Math.round((correct / attempts) * 100) : null,
      weakestDomain,
    };
  }, [tickets, progress]);

  const domainCounts = useMemo(() => {
    const map = { all: tickets.length };
    for (const t of tickets) {
      map[t.domain] = (map[t.domain] || 0) + 1;
    }
    return map;
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tickets.filter((t) => {
      if (selectedDomain !== 'all' && t.domain !== selectedDomain) return false;

      const rec = progress[t.id];
      const st = getTicketStatus(rec);

      if (statusFilter === 'due' && st !== 'due' && st !== 'needs_work') return false;
      if (statusFilter === 'needs_work' && st !== 'needs_work') return false;
      if (statusFilter === 'unseen' && st !== 'unseen') return false;
      if (statusFilter === 'mastered' && st !== 'mastered') return false;
      if (statusFilter === 'custom' && !t.isCustom) return false;

      if (q) {
        const hay = [
          t.code,
          t.title,
          t.domain,
          t.symptom,
          ...(t.tags || []),
          ...(t.terminals || []).map((term) => `${term.command} ${term.output}`),
          notes[t.id] || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tickets, selectedDomain, statusFilter, query, progress, notes]);

  return (
    <div>
      {/* Focused Hero Strip */}
      <section className="hero-strip">
        <div className="hero-copy">
          <h1>CCIE Enterprise Infrastructure 故障排除實戰庫</h1>
          <p>
            唔使重新啃幾百頁教材——直接睇真實 Cisco IOS-XE / Catalyst SD-WAN CLI
            Output 搵 Bug，配合遺忘曲線排程保持手熱，仲可以加低自己日常踩過嘅坑。
          </p>
        </div>

        <div className="hero-cta-group">
          <button
            id="hero-start-sprint"
            type="button"
            className="btn btn-primary"
            onClick={onStartSprint}
          >
            <Zap size={15} />
            <span>開始每日 5 題快測</span>
          </button>
          <button
            id="hero-add-ticket"
            type="button"
            className="btn"
            onClick={onOpenNewTicket}
          >
            <Plus size={15} />
            <span>新增踩坑實戰題</span>
          </button>
        </div>
      </section>

      {/* Compact Readiness Summary Bar */}
      <section className="readiness-bar" aria-label="溫習進度摘要">
        <div className="readiness-item">
          <span>待重溫：</span>
          <span className={`readiness-value ${stats.dueCount > 0 ? 'due' : ''}`}>
            {stats.dueCount}
          </span>
        </div>
        <span className="readiness-divider" aria-hidden="true" />
        <div className="readiness-item">
          <span>已掌握：</span>
          <span className="readiness-value good">
            {stats.masteredCount} / {stats.total}
          </span>
        </div>
        <span className="readiness-divider" aria-hidden="true" />
        <div className="readiness-item">
          <span>累計命中率：</span>
          <span className="readiness-value">
            {stats.accuracy !== null ? `${stats.accuracy}%` : '—'}
          </span>
        </div>

        {stats.weakestDomain && (
          <button
            type="button"
            className="weak-spot-inline"
            style={{ border: 'none' }}
            onClick={() => setSelectedDomain(stats.weakestDomain.domain)}
          >
            <AlertCircle size={14} />
            <span>
              弱項提示：{stats.weakestDomain.domain} 命中率 {stats.weakestDomain.acc}%（點擊集中溫習）
            </span>
          </button>
        )}
      </section>

      {/* Domain Tabs & Search Toolbar */}
      <section className="filter-toolbar" aria-label="篩選實戰題目">
        <div className="domain-tabs" role="tablist" aria-label="技術領域分類">
          {DOMAINS.map((dom) => (
            <button
              key={dom.id}
              id={`domain-tab-${dom.id.replace(/\s+/g, '-').toLowerCase()}`}
              type="button"
              role="tab"
              aria-selected={selectedDomain === dom.id}
              className={`domain-tab ${selectedDomain === dom.id ? 'active' : ''}`}
              onClick={() => setSelectedDomain(dom.id)}
            >
              <span>{dom.shortLabel}</span>
              <span className="domain-count">{domainCounts[dom.id] || 0}</span>
            </button>
          ))}
        </div>

        <div className="search-filter-row">
          <div className="search-box">
            <Search size={15} />
            <input
              id="library-search-input"
              type="search"
              className="search-input"
              placeholder="搜尋協議、CLI 或 Error（如 CRTREJ、EXSTART）..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="status-pills" role="group" aria-label="溫習狀態篩選">
            {STATUS_FILTERS.map((sf) => (
              <button
                key={sf.id}
                id={`status-pill-${sf.id}`}
                type="button"
                className={`status-pill ${statusFilter === sf.id ? 'active' : ''}`}
                onClick={() => setStatusFilter(sf.id)}
              >
                {sf.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Ticket Rows */}
      <section className="ticket-list" aria-label="故障排除實戰題清單">
        {filteredTickets.length === 0 ? (
          <div className="empty-state">
            <p style={{ margin: '0 0 12px', fontWeight: 600 }}>暫時冇符合呢個條件嘅題目</p>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setSelectedDomain('all');
                setStatusFilter('all');
                setQuery('');
              }}
            >
              重設篩選條件
            </button>
          </div>
        ) : (
          filteredTickets.map((t) => {
            const rec = progress[t.id];
            const status = getTicketStatus(rec);
            const diffMeta = DIFFICULTY_META[t.difficulty] || DIFFICULTY_META.Core;
            const hasNote = Boolean(notes[t.id] && notes[t.id].trim());

            return (
              <button
                key={t.id}
                id={`ticket-row-${t.id}`}
                type="button"
                className="ticket-row"
                onClick={() => onSelectTicket(t.id)}
              >
                <div className="ticket-code-col">
                  <span className="ticket-code">{t.code}</span>
                  <span className="domain-chip">{t.domain}</span>
                </div>

                <div className="ticket-main-col">
                  <h2 className="ticket-title">{t.title}</h2>
                  <p className="ticket-symptom-preview">{t.symptom}</p>
                  <div className="ticket-tags">
                    {(t.tags || []).slice(0, 4).map((tag) => (
                      <span key={tag} className="tag-item">
                        {tag}
                      </span>
                    ))}
                    {hasNote && (
                      <span className="tag-item" style={{ color: 'var(--accent-ink)' }}>
                        <StickyNote
                          size={10}
                          style={{ display: 'inline', verticalAlign: '-1px', marginRight: '3px' }}
                        />
                        有筆記
                      </span>
                    )}
                  </div>
                </div>

                <div className="ticket-meta-col">
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    {status === 'needs_work' && <span className="badge badge-red">重練</span>}
                    {status === 'due' && <span className="badge badge-amber">待重溫</span>}
                    {status === 'mastered' && <span className="badge badge-green">已掌握</span>}
                    <span className={`badge badge-${diffMeta.tone}`}>{diffMeta.label}</span>
                  </div>
                  <span className="review-due-label">{formatNextReview(rec)}</span>
                </div>
              </button>
            );
          })
        )}
      </section>
    </div>
  );
}
