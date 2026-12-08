import { useState } from 'react';
import { X } from 'lucide-react';
import { DOMAINS } from '../data/domains';

const EDITABLE_DOMAINS = DOMAINS.filter((d) => d.id !== 'all');

export default function CustomTicketModal({ onClose, onSave }) {
  const [domain, setDomain] = useState('BGP');
  const [difficulty, setDifficulty] = useState('Core');
  const [title, setTitle] = useState('');
  const [symptom, setSymptom] = useState('');
  const [deviceName, setDeviceName] = useState('R1');
  const [cliCommand, setCliCommand] = useState('show running-config');
  const [cliOutput, setCliOutput] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [wrongOption1, setWrongOption1] = useState('');
  const [wrongOption2, setWrongOption2] = useState('');
  const [fixCommands, setFixCommands] = useState('');
  const [gotcha, setGotcha] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim() || !symptom.trim() || !cliOutput.trim() || !correctAnswer.trim()) {
      setError('請至少填寫標題、故障現象、CLI Output 同正確 Root Cause！');
      return;
    }

    const id = `custom-${Date.now()}`;
    const code = `TT-MY-${String(Date.now()).slice(-3)}`;

    const options = [
      { id: 'a', text: correctAnswer.trim(), whyWrong: '' },
      {
        id: 'b',
        text: wrongOption1.trim() || '底層 L1/L2 介面故障或防火牆阻擋封包',
        whyWrong: '根據貼上嘅 CLI 證據，真正根因並唔係呢項。',
      },
      {
        id: 'c',
        text: wrongOption2.trim() || '對端設備路由協議計時器或認證不匹配',
        whyWrong: '呢個係常見干擾假設，並非本次故障真正原因。',
      },
    ];

    // Shuffle options deterministically so correct answer isn't always A
    const swapIdx = Date.now() % options.length;
    if (swapIdx !== 0) {
      const tmp = options[0];
      options[0] = options[swapIdx];
      options[swapIdx] = tmp;
    }

    const newTicket = {
      id,
      code,
      isCustom: true,
      domain,
      difficulty,
      title: title.trim(),
      tags: [domain, '個人踩坑'],
      symptom: symptom.trim(),
      topology: null,
      terminals: [
        {
          device: deviceName.trim() || 'R1',
          command: cliCommand.trim() || 'show output',
          clueLines: [],
          output: cliOutput.trim(),
        },
      ],
      hints: ['重溫返當日遇過嘅現場 CLI 輸出，搵出同預期唔一致嘅關鍵欄位。'],
      options,
      correctOptionId: 'a',
      fixCommands: fixCommands.trim() || '! 記低你當時用過嘅修復指令',
      verificationCmd: '',
      explanation: correctAnswer.trim(),
      gotcha: gotcha.trim() || '自己真實踩過嘅坑最易再犯，記得定期重溫！',
    };

    onSave(newTicket);
    onClose();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="custom-modal-title">
      <div className="modal-card">
        <div className="modal-head">
          <h2 id="custom-modal-title">新增自己嘅踩坑實戰題</h2>
          <button type="button" className="btn btn-icon btn-ghost" onClick={onClose} aria-label="關閉">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div className="inline-msg err">{error}</div>}

            <div className="form-grid-2">
              <div className="field-group">
                <label className="field-label" htmlFor="ct-domain">
                  技術領域
                </label>
                <select
                  id="ct-domain"
                  className="field-select"
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                >
                  {EDITABLE_DOMAINS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="ct-difficulty">
                  難度標籤
                </label>
                <select
                  id="ct-difficulty"
                  className="field-select"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                >
                  <option value="Core">CCIE Core</option>
                  <option value="Deep">CCIE Deep Dive</option>
                  <option value="Trap">經典伏位</option>
                </select>
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="ct-title">
                故障標題 *
              </label>
              <input
                id="ct-title"
                className="field-input"
                placeholder="例：Nexus vPC Peer-Link 斷開導致 Orphan Port 變黑洞"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="ct-symptom">
                故障現象 / Ticket 背景 *
              </label>
              <textarea
                id="ct-symptom"
                className="field-textarea"
                rows={2}
                placeholder="簡述當時客戶報咩錯、邊啲流量唔通..."
                value={symptom}
                onChange={(e) => setSymptom(e.target.value)}
              />
            </div>

            <div className="form-grid-2">
              <div className="field-group">
                <label className="field-label" htmlFor="ct-device">
                  設備名稱
                </label>
                <input
                  id="ct-device"
                  className="field-input"
                  value={deviceName}
                  onChange={(e) => setDeviceName(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="ct-cmd">
                  執行指令
                </label>
                <input
                  id="ct-cmd"
                  className="field-input"
                  value={cliCommand}
                  onChange={(e) => setCliCommand(e.target.value)}
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="ct-output">
                CLI Output / 關鍵 Config（記得先打碼敏感 IP）*
              </label>
              <textarea
                id="ct-output"
                className="field-textarea mono"
                rows={5}
                placeholder="貼上 show ip bgp / show logging / show running-config..."
                value={cliOutput}
                onChange={(e) => setCliOutput(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="ct-answer">
                正確 Root Cause 分析 *
              </label>
              <textarea
                id="ct-answer"
                className="field-textarea"
                rows={2}
                placeholder="寫低真正原因，考返幾個月後嘅自己..."
                value={correctAnswer}
                onChange={(e) => setCorrectAnswer(e.target.value)}
              />
            </div>

            <div className="form-grid-2">
              <div className="field-group">
                <label className="field-label" htmlFor="ct-w1">
                  干擾選項 1（選填）
                </label>
                <input
                  id="ct-w1"
                  className="field-input"
                  placeholder="似是而非嘅假設 1"
                  value={wrongOption1}
                  onChange={(e) => setWrongOption1(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="ct-w2">
                  干擾選項 2（選填）
                </label>
                <input
                  id="ct-w2"
                  className="field-input"
                  placeholder="似是而非嘅假設 2"
                  value={wrongOption2}
                  onChange={(e) => setWrongOption2(e.target.value)}
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="ct-fix">
                修復 CLI 指令（選填）
              </label>
              <textarea
                id="ct-fix"
                className="field-textarea mono"
                rows={3}
                placeholder="R1(config)# ..."
                value={fixCommands}
                onChange={(e) => setFixCommands(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="ct-gotcha">
                防再踩坑提醒 / Gotcha（選填）
              </label>
              <input
                id="ct-gotcha"
                className="field-input"
                placeholder="下次見到邊個症狀要即刻醒起..."
                value={gotcha}
                onChange={(e) => setGotcha(e.target.value)}
              />
            </div>
          </div>

          <div className="modal-foot">
            <button type="button" className="btn" onClick={onClose}>
              取消
            </button>
            <button id="ct-submit-btn" type="submit" className="btn btn-primary">
              儲存入題庫
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
