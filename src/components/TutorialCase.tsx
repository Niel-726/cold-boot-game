import { useEffect, useRef, useState, type FormEvent } from 'react';
import { createSoundEngine } from '../core/soundEngine';
import { tutorialCaseId, tutorialCredentials, tutorialEmail, tutorialFiles, tutorialSteps, tutorialTimeline } from '../data/tutorialData';
import FieldManual from './FieldManual';
import TutorialCoach from './TutorialCoach';

type TutorialApp = 'netcomm' | 'explorer' | 'terminal' | 'inspectra' | 'monitor' | 'casefile';

const appForStep: TutorialApp[] = ['netcomm', 'explorer', 'explorer', 'terminal', 'inspectra', 'monitor', 'casefile'];
const appLabels: Record<TutorialApp, string> = {
  netcomm: 'NetComm',
  explorer: 'Explorer',
  terminal: 'sh_prompt',
  inspectra: 'Inspectra',
  monitor: 'TaskMonitor',
  casefile: 'CaseFile',
};

function MiniScope({ hz, tuned }: { hz: number; tuned: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const { width, height } = canvas;
    context.fillStyle = '#050b08';
    context.fillRect(0, 0, width, height);
    context.strokeStyle = tuned ? '#9ee8ad' : '#6ea17a';
    context.lineWidth = 2;
    context.beginPath();
    for (let index = 0; index < width; index += 1) {
      const amplitude = Math.sin(index * (hz / 4200)) * (tuned ? 28 : 12);
      const y = height / 2 + amplitude;
      if (index === 0) context.moveTo(index, y);
      else context.lineTo(index, y);
    }
    context.stroke();
    context.fillStyle = '#e2bb70';
    context.fillRect(Math.round((hz / 3000) * width), 0, 2, height);
  }, [hz, tuned]);
  return <canvas aria-label={`FFT waveform at ${hz} Hz`} className="tutorial-scope" height={80} ref={ref} width={360} />;
}

export default function TutorialCase({
  sound,
  onExit,
  onLaunchCampaign,
}: {
  sound: ReturnType<typeof createSoundEngine>;
  onExit: () => void;
  onLaunchCampaign: () => void;
}) {
  const [step, setStep] = useState(0);
  const [activeApp, setActiveApp] = useState<TutorialApp>('netcomm');
  const [pinned, setPinned] = useState<string[]>([]);
  const [restored, setRestored] = useState(false);
  const [dotShown, setDotShown] = useState(false);
  const [explorerView, setExplorerView] = useState<'recycle' | 'home'>('recycle');
  const [opened, setOpened] = useState<string[]>([]);
  const [gatewayFound, setGatewayFound] = useState(false);
  const [repaired, setRepaired] = useState(false);
  const [hexSeen, setHexSeen] = useState(false);
  const [hz, setHz] = useState(850);
  const [mounted, setMounted] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [killed, setKilled] = useState(false);
  const [slots, setSlots] = useState<Record<string, string>>({ tut_slot_key: '', tut_slot_tone: '' });
  const [submitted, setSubmitted] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [terminalInput, setTerminalInput] = useState('');
  const [terminalLines, setTerminalLines] = useState<string[]>([
    'AEGIS TRAINING SHELL / TRAINING-01',
    'Type help for available commands.',
  ]);
  const lastAdvanced = useRef(-1);

  const tuned = Math.abs(hz - tutorialCredentials.audioHz) <= 10;
  const stepDone = [
    pinned.includes(tutorialEmail.id),
    restored,
    dotShown && opened.includes('tut_cipher_note'),
    gatewayFound && repaired,
    hexSeen && tuned,
    mounted && blocked && killed,
    submitted,
  ];
  const finished = step >= tutorialSteps.length;

  useEffect(() => {
    if (finished) return;
    setActiveApp(appForStep[step]);
  }, [step, finished]);

  useEffect(() => {
    if (step === 1) setExplorerView('recycle');
    if (step === 2) setExplorerView('home');
  }, [step]);

  useEffect(() => {
    if (finished) return;
    if (lastAdvanced.current !== step && stepDone[step]) {
      lastAdvanced.current = step;
      setStep(step + 1);
      sound.unlock();
    }
  }, [step, finished, stepDone[0], stepDone[1], stepDone[2], stepDone[3], stepDone[4], stepDone[5], stepDone[6], sound]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'F1') {
        event.preventDefault();
        setManualOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function skipStep() {
    if (finished) return;
    lastAdvanced.current = step;
    setStep(step + 1);
  }

  function openFile(id: string) {
    if (!opened.includes(id)) setOpened([...opened, id]);
  }

  function runCommand(event: FormEvent) {
    event.preventDefault();
    const command = terminalInput.trim();
    if (!command) return;
    const lower = command.toLowerCase();
    let response = '';
    if (lower === 'help') {
      response = 'No coding needed - type a command and press Enter. F1 opens the manual. Commands: grep -r <term> <path> | fsck <file> | mount /sandbox <key> | firewall --block <ip> | kill <pid> | manual';
    } else if (lower === 'manual') {
      setManualOpen(true);
      response = 'Field Manual opened.';
    } else if (lower.includes('gateway')) {
      setGatewayFound(true);
      response = `/var/log/test_auth.corrupt:1:GATEWAY=${tutorialCredentials.relayIp}`;
    } else if (lower.startsWith('fsck')) {
      setRepaired(true);
      response = 'fsck: CRC repaired. Training auth log is readable.';
    } else if (lower.startsWith('mount /sandbox')) {
      setMounted(true);
      response = `/sandbox mounted. Drill wiper drill_purge.exe PID ${tutorialCredentials.wiperPid} is active.`;
    } else if (lower.includes('firewall --block')) {
      setBlocked(true);
      response = `[WALL] Route to ${tutorialCredentials.c2Ip} blocked.`;
    } else if (lower.startsWith('kill')) {
      setKilled(true);
      response = `PID ${tutorialCredentials.wiperPid} terminated. Drill complete.`;
    } else {
      response = `sh_prompt: unknown command "${command}". Type help, or press F1 for the manual.`;
    }
    setTerminalLines((lines) => [...lines, `operator@training> ${command}`, response].slice(-60));
    setTerminalInput('');
  }

  const pinnedFiles = tutorialFiles.filter((file) => pinned.includes(file.id));
  const bothSlotted = tutorialTimeline.every((slot) => slots[slot.id] === slot.accepts[0]);

  if (finished) {
    return (
      <main className="ending-screen tutorial-complete">
        <div className="ending-card">
          <p className="eyebrow">CASE #000 / AEGIS CALIBRATION SANDBOX</p>
          <h1>CALIBRATION COMPLETE</h1>
          <p>You recovered the split key, isolated the drill route and stopped the wiper. All seven field tools are now certified for live casework.</p>
          <div className="button-row ending-actions">
            <button className="button button-primary" onClick={onLaunchCampaign} type="button">Launch Case #001: Sector B4</button>
            <button className="button" onClick={onExit} type="button">Return to case selection</button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="tutorial-desktop">
      <header className="desktop-topbar">
        <div className="brand"><strong>{tutorialCaseId}</strong><span>TRAINING NODE / {tutorialCredentials.node}</span></div>
        <div className="topbar-status"><span className="online-dot" />LEARNING MODE / NO LIVE CASE DATA</div>
      </header>
      <div className="tutorial-body">
        <nav aria-label="Tutorial applications" className="tutorial-icons">
          {(['netcomm', 'explorer', 'terminal', 'inspectra', 'monitor', 'casefile'] as TutorialApp[]).map((app) => (
            <button aria-pressed={activeApp === app} className={activeApp === app ? 'nav-item selected' : 'nav-item'} key={app} onClick={() => setActiveApp(app)} type="button">{appLabels[app]}</button>
          ))}
          <button className="nav-item" onClick={() => setManualOpen(true)} type="button">Field Manual</button>
        </nav>
        <section className="app-window tutorial-pane">
          <header className="window-titlebar"><span className="window-title">{appLabels[activeApp]} / TRAINING-01</span></header>
          <div className="window-content">
            {activeApp === 'netcomm' && (
              <div className="app-pane">
                <p className="pane-intro">NetComm / Onboarding inbox</p>
                <article className="message-card">
                  <header><strong>{tutorialEmail.subject}</strong><time>09:14</time></header>
                  <p className="message-byline">{tutorialEmail.sender}</p>
                  <p>{tutorialEmail.body}</p>
                  <button className="button" data-tutorial-target="tut_pin_email" disabled={pinned.includes(tutorialEmail.id)} onClick={() => setPinned([...pinned, tutorialEmail.id])} type="button">Pin to CaseFile</button>
                </article>
              </div>
            )}
            {activeApp === 'explorer' && (
              <div className="app-pane">
                <p className="pane-intro">Explorer / Virtual training filesystem</p>
                <div className="toolbar">
                  <button className={explorerView === 'recycle' ? 'tab selected' : 'tab'} onClick={() => setExplorerView('recycle')} type="button">Recycle Bin</button>
                  <button className={explorerView === 'home' ? 'tab selected' : 'tab'} onClick={() => setExplorerView('home')} type="button">/home/trainee</button>
                  <label className="checkbox-label"><input checked={dotShown} data-tutorial-target="tut_show_dot" onChange={(event) => setDotShown(event.target.checked)} type="checkbox" />Show .dot files</label>
                </div>
                {explorerView === 'recycle' ? (
                  tutorialFiles.filter((file) => file.deleted && !restored).map((file) => (
                    <div className="file-row" key={file.id}>
                      <span className="file-name">{file.title}</span>
                      <button className="button button-primary" data-tutorial-target="tut_restore" onClick={() => { setRestored(true); setOpened([...opened, file.id]); }} type="button">Restore</button>
                    </div>
                  ))
                ) : (
                  tutorialFiles.filter((file) => !file.deleted || restored).filter((file) => !file.hidden || dotShown).map((file) => (
                    <div className="file-row" key={file.id}>
                      <span className="file-name">{file.title}</span>
                      <button className="button" onClick={() => openFile(file.id)} type="button">Open</button>
                    </div>
                  ))
                )}
                {opened.map((id) => {
                  const file = tutorialFiles.find((entry) => entry.id === id);
                  return file ? <p className="metadata-preview" key={id}>{file.path}: {file.body}</p> : null;
                })}
              </div>
            )}
            {activeApp === 'terminal' && (
              <div className="terminal-app">
                <p className="pane-intro">sh_prompt / Training shell</p>
                <div aria-live="polite" className="terminal-output">
                  {terminalLines.map((line, index) => <pre key={`${index}-${line}`}>{line}</pre>)}
                </div>
                <form className="terminal-form" onSubmit={runCommand}>
                  <label htmlFor="tutorial-command">operator@training&gt;</label>
                  <input autoFocus data-tutorial-target="tut-terminal" id="tutorial-command" onChange={(event) => setTerminalInput(event.target.value)} value={terminalInput} />
                  <button className="button button-primary" type="submit">Run</button>
                </form>
              </div>
            )}
            {activeApp === 'inspectra' && (
              <div className="app-pane">
                <p className="pane-intro">Inspectra / Forensics bench</p>
                <section className="manual-entries">
                  <h3>HEX INSPECTOR</h3>
                  <p><strong>File:</strong> /tmp/beacon_log.txt / declared type: .txt</p>
                  <p><strong>Magic bytes:</strong> {hexSeen ? 'RIFF....WAVE' : 'not inspected'}</p>
                  <button className="button" onClick={() => setHexSeen(true)} type="button">Inspect header</button>
                </section>
                <section className="manual-entries">
                  <h3>AUDIO FORENSICS</h3>
                  <MiniScope hz={hz} tuned={tuned} />
                  <label>Bandpass: {hz} Hz<input data-tutorial-target="tut-frequency" max="3000" min="500" onChange={(event) => setHz(Number(event.target.value))} step="25" type="range" value={hz} /></label>
                  <p className={tuned ? 'success-text' : 'quiet'}>{tuned ? `Carrier isolated. Recovered fragment: ${tutorialCredentials.audioKeyHalf}` : 'Tune until clarity peaks at 1100 Hz.'}</p>
                </section>
                <section className="manual-entries">
                  <h3>CCTV / RACK 04</h3>
                  <p className="quiet">Frames 02:13:40 / 02:14:15 / 02:14:52. The bench lens is 2.5x; the live case uses the full scrubbable player.</p>
                </section>
              </div>
            )}
            {activeApp === 'monitor' && (
              <div className="app-pane">
                <p className="pane-intro">TaskMonitor / Sandbox drill</p>
                {!mounted ? <p className="quiet">No drill process active. Mount /sandbox from sh_prompt to start the exercise.</p> : (
                  <>
                    <p><strong>{killed ? 'drill_purge.exe terminated' : 'drill_purge.exe ACTIVE'}</strong> / PID {tutorialCredentials.wiperPid}</p>
                    <p><strong>{blocked ? 'C2 route isolated' : `C2 route open: ${tutorialCredentials.c2Ip}`}</strong></p>
                    <div className="button-row">
                      <button className="button button-danger" disabled={blocked} onClick={() => setBlocked(true)} type="button">Block C2</button>
                      <button className="button" data-tutorial-target="tut-kill" disabled={!blocked || killed} onClick={() => setKilled(true)} type="button">Terminate PID {tutorialCredentials.wiperPid}</button>
                    </div>
                  </>
                )}
              </div>
            )}
            {activeApp === 'casefile' && (
              <div className="app-pane">
                <p className="pane-intro">CaseFile / Calibration timeline</p>
                <h3>Pinned evidence</h3>
                <div className="pinned-list">
                  {pinnedFiles.length === 0 && <p className="quiet">Pin the director email in NetComm to begin.</p>}
                  {pinnedFiles.map((file) => <span className="evidence-chip" key={file.id}>{file.title}</span>)}
                  {pinned.includes(tutorialEmail.id) && <span className="evidence-chip">{tutorialEmail.subject}</span>}
                  {tuned && <span className="evidence-chip">{tutorialFiles[3].title} / -ALPHA</span>}
                </div>
                <h3>Timeline</h3>
                {tutorialTimeline.map((slot) => (
                  <label className="verdict-slot" key={slot.id}>
                    {slot.label}
                    <select onChange={(event) => setSlots({ ...slots, [slot.id]: event.target.value })} value={slots[slot.id]}>
                      <option value="">Select evidence</option>
                      <option value={slot.accepts[0]}>{slot.accepts[0] === tutorialEmail.id ? tutorialEmail.subject : `${tutorialFiles[3].title} / -ALPHA`}</option>
                    </select>
                  </label>
                ))}
                <button className="button button-primary" data-tutorial-target="tut-submit" disabled={!bothSlotted || submitted} onClick={() => setSubmitted(true)} type="button">Complete Calibration</button>
              </div>
            )}
          </div>
        </section>
      </div>
      <TutorialCoach
        step={step}
        total={tutorialSteps.length}
        targetId={tutorialSteps[step].id}
        app={tutorialSteps[step].app}
        directive={tutorialSteps[step].directive}
        onSkip={skipStep}
        onExit={onExit}
      />
      <footer className="taskbar">
        <button className="start-button" onClick={() => setActiveApp('netcomm')} type="button">AegisOS</button>
        <nav aria-label="Tutorial taskbar" className="taskbar-apps">
          {(['netcomm', 'explorer', 'terminal', 'inspectra', 'monitor', 'casefile'] as TutorialApp[]).map((app) => (
            <button className={activeApp === app ? 'taskbar-item active' : 'taskbar-item'} key={app} onClick={() => setActiveApp(app)} type="button">{appLabels[app]}</button>
          ))}
        </nav>
        <div className="system-tray">
          <button onClick={() => setManualOpen(true)} type="button">Field Manual</button>
          <button onClick={onExit} type="button">Exit Tutorial</button>
        </div>
      </footer>
      {manualOpen && <div className="system-overlay"><section><FieldManual onClose={() => setManualOpen(false)} /></section></div>}
    </main>
  );
}
