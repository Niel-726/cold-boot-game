import { useMemo, useState } from 'react';

type ManualSection = {
  id: string;
  title: string;
  entries: { term: string; detail: string }[];
};

const sections: ManualSection[] = [
  {
    id: 'start',
    title: '00. Start Here',
    entries: [
      { term: 'No coding needed', detail: 'Commands are fixed phrases. Type one exactly as a hint shows it, press Enter, and read the reply. You cannot damage the simulation.' },
      { term: 'Your goal', detail: 'Collect evidence, work out what happened at the facility, and seal the verdict in CaseFile. The case is solved with clues, not code.' },
      { term: 'Open an app', detail: 'Click an icon on the left rail or an item in the taskbar. Click a window to bring it forward; drag its title bar to move it.' },
      { term: 'Read and pin', detail: 'Emails, notes and files hold the clues. Open a file to read it, then pin useful items to CaseFile so you can link them later.' },
      { term: 'Use the terminal', detail: 'sh_prompt is a simulated command line. Type help for the command list. Commands look like: cat /home/vance/handoff_note.txt' },
      { term: 'Get unstuck', detail: 'Press F1 for this manual, type hint in sh_prompt, or open CaseFile / AUDIT ASSIST. Hints unlock as you play.' },
    ],
  },
  {
    id: 'nav',
    title: '01. Navigation & Files',
    entries: [
      { term: 'Show .dot files', detail: 'Explorer checkbox. Reveals hidden files such as .cipher_note.' },
      { term: 'Recycle Bin', detail: 'Deleted files wait here until restored. Restored files return to their original folder.' },
      { term: 'Metadata inspection', detail: 'Select a file in Explorer to read path, author, size and declared type.' },
      { term: 'File preview', detail: 'Double-click a file to read its body and pin it as evidence.' },
      { term: 'Window focus', detail: 'Click a window to raise it. Drag the title bar to move it inside the desktop.' },
    ],
  },
  {
    id: 'shell',
    title: '02. Terminal Cheatsheet',
    entries: [
      { term: 'ls -la', detail: 'List a folder including hidden .dot files.' },
      { term: 'cat <file>', detail: 'Print the body of a virtual file.' },
      { term: 'grep -r <term> <path>', detail: 'Search file bodies recursively. Use quotes around multi-word terms.' },
      { term: 'fsck <file>', detail: 'Repair a corrupted log so its payload can be decoded.' },
      { term: 'decode_base64 <string>', detail: 'Decode a verified Base64 payload from a repaired log.' },
      { term: 'xor_decrypt <file> <hexkey>', detail: 'Decrypt an archive manifest with the recovered XOR key.' },
      { term: 'nmap <subnet>', detail: 'Simulated scan of the authorized in-game subnet only.' },
      { term: 'ssh <user>@<ip> <password>', detail: 'Open a simulated relay session; no network traffic is sent.' },
      { term: 'netstat', detail: 'Reveal the active C2 address during a live intrusion.' },
      { term: 'firewall --block <ip>', detail: 'Isolate the control route before terminating the watchdog.' },
      { term: 'kill <pid>', detail: 'Terminate the active wiper. Watchdogs respawn until the route is blocked.' },
    ],
  },
  {
    id: 'forensics',
    title: '03. Inspectra Forensics',
    entries: [
      { term: 'Hex headers', detail: 'A spoofed .txt can carry a RIFF/WAVE magic header. Read the header, not the extension.' },
      { term: 'CCTV frames', detail: 'Scrub the frame slider or chips. Labels, captions and timestamps move together.' },
      { term: '2.5x magnifier', detail: 'Hover the frame to inspect detail. The lens stays inside the camera view.' },
      { term: 'Bandpass tuning', detail: 'Move the frequency slider until the FFT peak sits on the target and clarity reaches 100 percent.' },
      { term: 'Muted operation', detail: 'The clarity meter and oscilloscope work with audio muted. Solve the clue by eye.' },
    ],
  },
  {
    id: 'defense',
    title: '04. Intrusion Defense & CaseFile',
    entries: [
      { term: 'Mount /vault', detail: 'Starts the wipe countdown. Block the C2 route, then terminate the active PID.' },
      { term: 'Throttle', detail: 'Adds time to the wipe window once per wiper process.' },
      { term: 'Pin evidence', detail: 'Pinned cards appear on the CaseFile evidence board and can be slotted into the timeline.' },
      { term: 'Timeline check', detail: 'A slot accepts only matching evidence. A wrong link is marked CHECK, not accepted.' },
      { term: 'Final verdict', detail: 'Requires three verified links plus a mounted vault or an accepted retainer.' },
      { term: 'Open manual', detail: 'Press F1, type manual in sh_prompt, or open the Field Manual from the desktop.' },
    ],
  },
  {
    id: 'tips',
    title: '05. Tips & Glossary',
    entries: [
      { term: 'Tip: read twice', detail: 'Skim for names, dates, badge numbers and timestamps. Most contradictions hide in small details.' },
      { term: 'Tip: trust the header', detail: 'A .txt file can really be audio or an image. Inspectra shows the true file type.' },
      { term: 'Tip: a wrong link is safe', detail: 'A timeline slot marked CHECK is not accepted. Remove it and try another clue; nothing is lost.' },
      { term: 'Tip: no time pressure offline', detail: 'The wipe timer only starts when you mount the vault. Read first, act second.' },
      { term: 'Command', detail: 'A fixed instruction typed into sh_prompt, for example grep. Capital letters usually do not matter, but paths do.' },
      { term: 'Path', detail: 'A file address such as /home/vance/handoff_note.txt. The slashes separate folders.' },
      { term: 'PID', detail: 'Process ID: the number that identifies a running program, shown by ps or TaskMonitor.' },
      { term: 'Base64 / XOR', detail: 'Two simple ways to scramble text. Use decode_base64 or xor_decrypt with the key you find.' },
      { term: 'C2', detail: 'Command-and-control: the remote address an intruder uses. Block it with firewall --block before you kill the process.' },
    ],
  },
];

export default function FieldManual({ onClose }: { onClose?: () => void }) {
  const [active, setActive] = useState(sections[0].id);
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return sections.map((section) => ({
      ...section,
      entries: needle
        ? section.entries.filter((entry) => `${entry.term} ${entry.detail}`.toLowerCase().includes(needle))
        : section.entries,
    }));
  }, [query]);
  const current = filtered.find((section) => section.id === active) ?? filtered[0];
  return (
    <div className="app-pane field-manual">
      <p className="pane-intro">AEGIS FIELD MANUAL / QUICK REFERENCE</p>
      <div className="toolbar">
        <label className="keyword-filter"><span>Search</span><input aria-label="Search field manual" onChange={(event) => setQuery(event.target.value)} placeholder="filter quick reference" value={query} /></label>
        {onClose && <button className="button" onClick={onClose} type="button">CLOSE MANUAL</button>}
      </div>
      <div className="tab-row">
        {filtered.map((section) => <button aria-pressed={current.id === section.id} className={current.id === section.id ? 'tab selected' : 'tab'} key={section.id} onClick={() => setActive(section.id)} type="button">{section.title}</button>)}
      </div>
      <div className="manual-entries">
        {current.entries.length === 0 && <p className="quiet">No quick-reference entries match that search.</p>}
        {current.entries.map((entry) => <p key={entry.term}><strong>{entry.term}</strong> — {entry.detail}</p>)}
      </div>
      <p className="quiet">F1 and the sh_prompt command manual open this reference at any time.</p>
    </div>
  );
}
