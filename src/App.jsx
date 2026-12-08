import { useEffect, useMemo, useState } from 'react';
import { Award, RotateCcw } from 'lucide-react';
import CustomTicketModal from './components/CustomTicketModal';
import DataSyncModal from './components/DataSyncModal';
import Header from './components/Header';
import TicketLibrary from './components/TicketLibrary';
import TicketWorkbench from './components/TicketWorkbench';
import { BUILTIN_SCENARIOS } from './data/scenarios';
import {
  clearProgressOnly,
  computeNextReview,
  getTicketStatus,
  loadCustomTickets,
  loadNotes,
  loadProgress,
  loadTheme,
  saveCustomTickets,
  saveNotes,
  saveProgress,
  saveTheme,
} from './utils/storage';

function buildSprintQueue(allTickets, progress, size = 5) {
  const priorityScore = (ticket) => {
    const rec = progress[ticket.id];
    const st = getTicketStatus(rec);
    if (st === 'needs_work') return 0;
    if (st === 'due') return 1;
    if (st === 'unseen') return 2;
    if (st === 'scheduled') return 3;
    return 4;
  };

  const ranked = [...allTickets].sort((a, b) => {
    const pa = priorityScore(a);
    const pb = priorityScore(b);
    if (pa !== pb) return pa - pb;
    const ta = progress[a.id]?.nextReviewAt || 0;
    const tb = progress[b.id]?.nextReviewAt || 0;
    return ta - tb;
  });

  return ranked.slice(0, Math.min(size, ranked.length)).map((t) => t.id);
}

export default function App() {
  const [theme, setTheme] = useState(loadTheme);
  const [progress, setProgress] = useState(loadProgress);
  const [notes, setNotes] = useState(loadNotes);
  const [customTickets, setCustomTickets] = useState(loadCustomTickets);

  const [activeTicketId, setActiveTicketId] = useState(null);
  const [sprint, setSprint] = useState(null); // { ids: [], index: 0, correct: 0, done: false }
  const [showNewModal, setShowNewModal] = useState(false);
  const [showSyncModal, setShowSyncModal] = useState(false);

  const allTickets = useMemo(() => [...customTickets, ...BUILTIN_SCENARIOS], [customTickets]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
  }, [theme]);

  const dueCount = useMemo(() => {
    return allTickets.filter((t) => {
      const st = getTicketStatus(progress[t.id]);
      return st === 'due' || st === 'needs_work';
    }).length;
  }, [allTickets, progress]);

  const activeTicket = useMemo(() => {
    const targetId = sprint && !sprint.done ? sprint.ids[sprint.index] : activeTicketId;
    return allTickets.find((t) => t.id === targetId) || null;
  }, [allTickets, activeTicketId, sprint]);

  const activeIndexInAll = useMemo(() => {
    if (!activeTicket || sprint) return -1;
    return allTickets.findIndex((t) => t.id === activeTicket.id);
  }, [allTickets, activeTicket, sprint]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleGoHome = () => {
    setSprint(null);
    setActiveTicketId(null);
  };

  const handleStartSprint = () => {
    const ids = buildSprintQueue(allTickets, progress, 5);
    if (ids.length === 0) return;
    setActiveTicketId(null);
    setSprint({ ids, index: 0, correct: 0, answeredSet: {}, done: false });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectTicket = (id) => {
    setSprint(null);
    setActiveTicketId(id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveRating = (ticketId, rating, wasCorrect) => {
    setProgress((prev) => {
      const next = {
        ...prev,
        [ticketId]: computeNextReview(prev[ticketId], rating, wasCorrect),
      };
      saveProgress(next);
      return next;
    });

    if (sprint && !sprint.done && !sprint.answeredSet[ticketId]) {
      setSprint((prev) => ({
        ...prev,
        correct: prev.correct + (wasCorrect ? 1 : 0),
        answeredSet: { ...prev.answeredSet, [ticketId]: true },
      }));
    }
  };

  const handleSaveNote = (ticketId, text) => {
    setNotes((prev) => {
      const next = { ...prev, [ticketId]: text };
      saveNotes(next);
      return next;
    });
  };

  const handleNextTicket = () => {
    if (sprint) {
      if (sprint.index + 1 >= sprint.ids.length) {
        setSprint((prev) => ({ ...prev, done: true }));
      } else {
        setSprint((prev) => ({ ...prev, index: prev.index + 1 }));
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (activeIndexInAll >= 0 && activeIndexInAll + 1 < allTickets.length) {
      setActiveTicketId(allTickets[activeIndexInAll + 1].id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrevTicket = () => {
    if (activeIndexInAll > 0) {
      setActiveTicketId(allTickets[activeIndexInAll - 1].id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleAddCustomTicket = (ticket) => {
    setCustomTickets((prev) => {
      const next = [ticket, ...prev];
      saveCustomTickets(next);
      return next;
    });
    handleSelectTicket(ticket.id);
  };

  const handleDeleteCustomTicket = (id) => {
    setCustomTickets((prev) => {
      const next = prev.filter((t) => t.id !== id);
      saveCustomTickets(next);
      return next;
    });
    handleGoHome();
  };

  const handleDataImported = ({ progress: p, notes: n, customTickets: ct }) => {
    setProgress(p);
    setNotes(n);
    setCustomTickets(ct);
  };

  const handleResetProgress = () => {
    clearProgressOnly();
    setProgress({});
  };

  return (
    <div className="app-shell">
      <Header
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onGoHome={handleGoHome}
        onStartSprint={handleStartSprint}
        onOpenNewTicket={() => setShowNewModal(true)}
        onOpenSync={() => setShowSyncModal(true)}
        dueCount={dueCount}
      />

      <main className="main-content">
        {sprint && sprint.done ? (
          <section className="sprint-summary" aria-label="快測完成總結">
            <Award size={40} color="var(--accent)" />
            <h1 style={{ margin: '10px 0 4px', fontSize: '22px' }}>每日快測完成！</h1>
            <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: '14px' }}>
              今輪 5 條 CCIE 實戰故障題已經全部根據你嘅記憶程度排好下次重溫日期。
            </p>
            <div className="sprint-score-big">
              {sprint.correct} / {sprint.ids.length}
            </div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginTop: '18px' }}>
              <button type="button" className="btn btn-primary" onClick={handleStartSprint}>
                <RotateCcw size={15} />
                <span>再做多一輪</span>
              </button>
              <button type="button" className="btn" onClick={handleGoHome}>
                返回故障題庫
              </button>
            </div>
          </section>
        ) : activeTicket ? (
          <TicketWorkbench
            key={activeTicket.id}
            ticket={activeTicket}
            record={progress[activeTicket.id]}
            note={notes[activeTicket.id] || ''}
            sprintState={
              sprint ? { index: sprint.index, total: sprint.ids.length, correct: sprint.correct } : null
            }
            onBack={handleGoHome}
            onSaveRating={handleSaveRating}
            onSaveNote={handleSaveNote}
            onNextTicket={handleNextTicket}
            onPrevTicket={handlePrevTicket}
            onDeleteCustom={handleDeleteCustomTicket}
            hasNext={sprint ? true : activeIndexInAll >= 0 && activeIndexInAll + 1 < allTickets.length}
            hasPrev={!sprint && activeIndexInAll > 0}
          />
        ) : (
          <TicketLibrary
            tickets={allTickets}
            progress={progress}
            notes={notes}
            onSelectTicket={handleSelectTicket}
            onStartSprint={handleStartSprint}
            onOpenNewTicket={() => setShowNewModal(true)}
          />
        )}
      </main>

      {showNewModal && (
        <CustomTicketModal
          onClose={() => setShowNewModal(false)}
          onSave={handleAddCustomTicket}
        />
      )}

      {showSyncModal && (
        <DataSyncModal
          onClose={() => setShowSyncModal(false)}
          onDataImported={handleDataImported}
          onResetProgress={handleResetProgress}
        />
      )}
    </div>
  );
}
