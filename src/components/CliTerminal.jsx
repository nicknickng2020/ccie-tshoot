import { useState } from 'react';
import { Check, Copy, Eye, EyeOff, Terminal } from 'lucide-react';

function classifyLine(line) {
  const trimmed = line.trim();
  if (/^[A-Za-z0-9._-]+(\([^)]+\))?#/.test(trimmed) || trimmed.startsWith('---')) {
    return 'cli-prompt-line';
  }
  if (trimmed.startsWith('!') || trimmed.startsWith('#')) {
    return 'cli-comment-line';
  }
  if (
    /(inaccessible|DENIED|rejected|dropped|CRTREJ|RECURDOWN|No Label|nolabel|Inv,U|verification drops|415|EXSTART|larger interface MTU|Subnet not in table)/i.test(
      trimmed
    )
  ) {
    return 'cli-alert-line';
  }
  return '';
}

export default function CliTerminal({ terminals, showClues, onToggleClues }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [copied, setCopied] = useState(false);

  if (!terminals || terminals.length === 0) return null;

  const safeIdx = activeIdx < terminals.length ? activeIdx : 0;
  const current = terminals[safeIdx];
  const lines = (current.output || '').split('\n');
  const clueSet = new Set(current.clueLines || []);
  const hasAnyClues = terminals.some((t) => t.clueLines && t.clueLines.length > 0);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(current.output);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  return (
    <section className="terminal-card" aria-label="Cisco CLI 終端輸出">
      <div className="terminal-bar">
        <div className="terminal-tabs" role="tablist" aria-label="切換設備 CLI">
          {terminals.map((term, idx) => (
            <button
              key={`${term.device}-${idx}`}
              id={`term-tab-${idx}`}
              type="button"
              role="tab"
              aria-selected={safeIdx === idx}
              className={`terminal-tab ${safeIdx === idx ? 'active' : ''}`}
              onClick={() => setActiveIdx(idx)}
            >
              {term.device}
            </button>
          ))}
        </div>

        <div className="terminal-tools">
          {hasAnyClues && (
            <button
              id="term-toggle-clues"
              type="button"
              className={`term-btn ${showClues ? 'active' : ''}`}
              onClick={onToggleClues}
              title="喺 CLI Output 標示關鍵異常行數"
            >
              {showClues ? <EyeOff size={13} /> : <Eye size={13} />}
              <span>{showClues ? '隱藏線索' : '標示關鍵線索'}</span>
            </button>
          )}
          <button
            id="term-copy-output"
            type="button"
            className="term-btn"
            onClick={handleCopy}
            title="複製呢段 CLI Output"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>{copied ? '已複製' : '複製'}</span>
          </button>
        </div>
      </div>

      <div className="terminal-cmd-strip">
        <Terminal size={12} />
        <span>{current.command}</span>
      </div>

      <div className="terminal-body" role="tabpanel">
        {lines.map((line, i) => {
          const lineNum = i + 1;
          const isClue = showClues && clueSet.has(lineNum);
          const toneClass = classifyLine(line);
          return (
            <div key={lineNum} className={`cli-line ${isClue ? 'clue' : ''}`}>
              <span className="cli-ln">{lineNum}</span>
              <span className={toneClass}>{line || ' '}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
