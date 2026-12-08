import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Copy,
  Lightbulb,
  RotateCcw,
  StickyNote,
  Trash2,
  Wrench,
  XCircle,
} from 'lucide-react';
import { DIFFICULTY_META } from '../data/domains';
import { formatNextReview } from '../utils/storage';
import CliTerminal from './CliTerminal';
import TopologyDiagram from './TopologyDiagram';

const OPTION_KEYS = ['A', 'B', 'C', 'D'];

export default function TicketWorkbench({
  ticket,
  record,
  note,
  sprintState,
  onBack,
  onSaveRating,
  onSaveNote,
  onNextTicket,
  onPrevTicket,
  onDeleteCustom,
  hasNext,
  hasPrev,
}) {
  const [selectedId, setSelectedId] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [revealedHints, setRevealedHints] = useState(0);
  const [showClues, setShowClues] = useState(false);
  const [pickedRating, setPickedRating] = useState(null);
  const [copiedFix, setCopiedFix] = useState(false);
  const [draftNote, setDraftNote] = useState(note || '');
  const [noteSaved, setNoteSaved] = useState(false);

  const isCorrect = submitted && selectedId === ticket.correctOptionId;
  const diffMeta = DIFFICULTY_META[ticket.difficulty] || DIFFICULTY_META.Core;

  const handleSubmit = () => {
    if (!selectedId || submitted) return;
    setSubmitted(true);
    setShowClues(true);
  };

  const handleRetry = () => {
    setSelectedId(null);
    setSubmitted(false);
    setPickedRating(null);
  };

  const handleRate = (rating) => {
    setPickedRating(rating);
    onSaveRating(ticket.id, rating, isCorrect);
  };

  const handleCopyFix = async () => {
    try {
      await navigator.clipboard.writeText(ticket.fixCommands || '');
      setCopiedFix(true);
      setTimeout(() => setCopiedFix(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSaveNote = () => {
    onSaveNote(ticket.id, draftNote);
    setNoteSaved(true);
    setTimeout(() => setNoteSaved(false), 1600);
  };

  return (
    <div>
      {/* Top Workbench Navigation */}
      <div className="workbench-nav">
        <button id="wb-back-btn" type="button" className="btn btn-sm" onClick={onBack}>
          <ArrowLeft size={15} />
          <span>{sprintState ? '離開快測返回題庫' : '返回故障題庫'}</span>
        </button>

        {sprintState ? (
          <div className="sprint-progress-pill" aria-live="polite">
            <span>
              每日快測 {sprintState.index + 1} / {sprintState.total}
            </span>
            <span>·</span>
            <span>已答對 {sprintState.correct}</span>
          </div>
        ) : (
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {ticket.isCustom && (
              <button
                id="wb-delete-custom"
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => onDeleteCustom(ticket.id)}
              >
                <Trash2 size={14} />
                <span>刪除自訂題</span>
              </button>
            )}
            <button
              id="wb-prev-ticket"
              type="button"
              className="btn btn-sm"
              onClick={onPrevTicket}
              disabled={!hasPrev}
            >
              上一題
            </button>
            <button
              id="wb-next-ticket"
              type="button"
              className="btn btn-sm"
              onClick={onNextTicket}
              disabled={!hasNext}
            >
              下一題
            </button>
          </div>
        )}
      </div>

      {/* Ticket Header & Symptom */}
      <article className="workbench-header">
        <div className="workbench-meta-row">
          <span className="ticket-code">{ticket.code}</span>
          <span className="domain-chip">{ticket.domain}</span>
          <span className={`badge badge-${diffMeta.tone}`}>{diffMeta.label}</span>
          {ticket.isCustom && <span className="badge badge-neutral">個人自訂</span>}
          <span className="review-due-label" style={{ marginLeft: 'auto' }}>
            排程：{formatNextReview(record)}
          </span>
        </div>

        <h1>{ticket.title}</h1>
        <p className="symptom-box">
          <strong>故障報告：</strong>
          {ticket.symptom}
        </p>
      </article>

      {/* Split-Pane Lab Workbench */}
      <div className="workbench-grid">
        {/* Left Column: Topology + Authentic Cisco CLI Terminal + Hints */}
        <div className="workbench-left">
          <TopologyDiagram topology={ticket.topology} />

          <CliTerminal
            key={ticket.id}
            terminals={ticket.terminals}
            showClues={showClues}
            onToggleClues={() => setShowClues((prev) => !prev)}
          />

          {/* Progressive Hints */}
          {ticket.hints && ticket.hints.length > 0 && (
            <section className="panel-card" aria-label="漸進式排錯提示">
              <div className="panel-head">
                <span className="panel-title">
                  <Lightbulb size={15} />
                  <span>排錯思路提示 ({revealedHints}/{ticket.hints.length})</span>
                </span>
                {revealedHints < ticket.hints.length && (
                  <button
                    id="wb-reveal-hint"
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setRevealedHints((n) => n + 1)}
                  >
                    顯示 Hint {revealedHints + 1}
                  </button>
                )}
              </div>

              {revealedHints > 0 && (
                <div className="hints-body">
                  {ticket.hints.slice(0, revealedHints).map((hint, idx) => (
                    <div key={idx} className="hint-item">
                      <span className="hint-label">Hint {idx + 1}</span>
                      {hint}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right Column: Root Cause Diagnosis + Deep Dive + SRS + Personal Notes */}
        <div className="workbench-right">
          <section className="panel-card" aria-label="根因診斷">
            <div className="panel-head">
              <span className="panel-title">
                <Wrench size={15} />
                <span>搵出 Root Cause 同修復方案</span>
              </span>
              {submitted && !sprintState && (
                <button id="wb-retry-btn" type="button" className="btn btn-ghost btn-sm" onClick={handleRetry}>
                  <RotateCcw size={13} />
                  <span>重答</span>
                </button>
              )}
            </div>

            <div className="diagnosis-body">
              {ticket.options.map((opt, idx) => {
                const isSelected = selectedId === opt.id;
                const isRightOption = opt.id === ticket.correctOptionId;
                let stateClass = '';
                if (!submitted && isSelected) stateClass = 'selected';
                if (submitted && isRightOption) stateClass = 'correct';
                if (submitted && isSelected && !isRightOption) stateClass = 'wrong';

                return (
                  <button
                    key={opt.id}
                    id={`wb-option-${opt.id}`}
                    type="button"
                    disabled={submitted}
                    className={`option-btn ${stateClass}`}
                    onClick={() => setSelectedId(opt.id)}
                  >
                    <span className="option-key">{OPTION_KEYS[idx] || opt.id.toUpperCase()}</span>
                    <div style={{ flex: 1 }}>
                      <div>{opt.text}</div>
                      {submitted && !isRightOption && opt.whyWrong && (isSelected || !isCorrect) && (
                        <div className="option-why-wrong">
                          <strong>點解唔係呢個：</strong>
                          {opt.whyWrong}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}

              {!submitted && (
                <button
                  id="wb-submit-answer"
                  type="button"
                  className="btn btn-primary"
                  style={{ width: '100%', marginTop: '4px', padding: '11px 16px' }}
                  disabled={!selectedId}
                  onClick={handleSubmit}
                >
                  提交診斷結果
                </button>
              )}
            </div>

            {/* Revealed Solution, CLI Fix Commands & Spaced Repetition Scheduler */}
            {submitted && (
              <div className="solution-block">
                <div className={`result-banner ${isCorrect ? 'pass' : 'fail'}`} role="status">
                  {isCorrect ? <CheckCircle2 size={18} /> : <XCircle size={18} />}
                  <span>
                    {isCorrect
                      ? '診斷正確！一針見血搵到 Root Cause。'
                      : '差少少！已經喺左邊 CLI Terminal 標示咗關鍵行，睇下下面詳解。'}
                  </span>
                </div>

                <div>
                  <h2 style={{ fontSize: '14px', margin: '0 0 6px', fontWeight: 700 }}>
                    技術原理解析 (Deep Dive)
                  </h2>
                  <p className="explanation-text">{ticket.explanation}</p>
                </div>

                {ticket.fixCommands && (
                  <div className="code-block-wrap">
                    <div className="code-block-head">
                      <span>Remediation CLI Commands</span>
                      <button
                        id="wb-copy-fix"
                        type="button"
                        className="term-btn"
                        onClick={handleCopyFix}
                      >
                        {copiedFix ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedFix ? '已複製' : '複製指令'}</span>
                      </button>
                    </div>
                    <pre className="code-block-pre">{ticket.fixCommands}</pre>
                  </div>
                )}

                {ticket.verificationCmd && (
                  <div className="verify-line">
                    <strong>Verify：</strong> {ticket.verificationCmd}
                  </div>
                )}

                {ticket.gotcha && (
                  <div className="gotcha-box">
                    <div className="gotcha-title">
                      <AlertTriangle size={14} />
                      <span>CCIE 實戰易忘伏位 (Gotcha)</span>
                    </div>
                    {ticket.gotcha}
                  </div>
                )}

                {/* Spaced Repetition Self-Rating */}
                <div className="srs-section">
                  <p className="srs-prompt">
                    <BookmarkCheck
                      size={14}
                      style={{ display: 'inline', verticalAlign: '-2px', marginRight: '6px' }}
                    />
                    為呢題設定遺忘曲線重溫時間（SM-2 排程）：
                  </p>
                  <div className="srs-grid">
                    <button
                      id="srs-again"
                      type="button"
                      className={`srs-btn again ${pickedRating === 'again' ? 'picked' : ''}`}
                      onClick={() => handleRate('again')}
                    >
                      <span className="srs-label">唔記得</span>
                      <span className="srs-interval">今日重溫</span>
                    </button>
                    <button
                      id="srs-hard"
                      type="button"
                      className={`srs-btn hard ${pickedRating === 'hard' ? 'picked' : ''}`}
                      onClick={() => handleRate('hard')}
                    >
                      <span className="srs-label">有啲猶豫</span>
                      <span className="srs-interval">1-2 日後</span>
                    </button>
                    <button
                      id="srs-good"
                      type="button"
                      className={`srs-btn good ${pickedRating === 'good' ? 'picked' : ''}`}
                      onClick={() => handleRate('good')}
                    >
                      <span className="srs-label">即刻睇穿</span>
                      <span className="srs-interval">3-6 日後</span>
                    </button>
                    <button
                      id="srs-easy"
                      type="button"
                      className={`srs-btn easy ${pickedRating === 'easy' ? 'picked' : ''}`}
                      onClick={() => handleRate('easy')}
                    >
                      <span className="srs-label">秒殺</span>
                      <span className="srs-interval">7+ 日後</span>
                    </button>
                  </div>

                  {pickedRating && (
                    <div
                      style={{
                        marginTop: '12px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '10px',
                      }}
                    >
                      <span className="review-due-label">
                        已更新排程：{formatNextReview(record)}
                      </span>
                      {(sprintState || hasNext) && (
                        <button
                          id="wb-continue-next"
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={onNextTicket}
                        >
                          <span>
                            {sprintState && sprintState.index + 1 >= sprintState.total
                              ? '完成今輪快測'
                              : '下一題'}
                          </span>
                          <ArrowRight size={14} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Personal Engineering Notes */}
          <section className="panel-card" aria-label="個人實戰備忘錄">
            <div className="panel-head">
              <span className="panel-title">
                <StickyNote size={15} />
                <span>個人踩坑備忘 (自動本機儲存)</span>
              </span>
              {noteSaved && <span className="badge badge-green">已儲存</span>}
            </div>
            <div className="notes-body">
              <textarea
                id="wb-personal-note"
                className="notes-textarea"
                placeholder="記低你自己公司網絡相關嘅經驗、常用 show command 或提醒自己嘅口訣..."
                value={draftNote}
                onChange={(e) => setDraftNote(e.target.value)}
                onBlur={handleSaveNote}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  id="wb-save-note"
                  type="button"
                  className="btn btn-sm"
                  onClick={handleSaveNote}
                >
                  儲存備忘
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
