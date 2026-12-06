// CASE #000 is deliberately isolated from the campaign clue graph in world_data.json.
// No campaign save, milestone or credential is read or written by this case.

export interface TutorialStep {
  id: string;
  app: string;
  directive: string;
  hint: string;
}

export interface TutorialFile {
  id: string;
  path: string;
  title: string;
  body: string;
  hidden?: boolean;
  deleted?: boolean;
}

export const tutorialCredentials = {
  node: 'TRAINING-01',
  mailKeyHalf: 'DEMO-KEY-01',
  audioKeyHalf: '-ALPHA',
  relayIp: '10.0.0.5',
  xorKey: '0x1A',
  c2Ip: '203.0.113.9',
  wiperPid: 9001,
  audioHz: 1100,
} as const;

export const tutorialEmail = {
  id: 'tut_mail_onboarding',
  sender: 'training.director@aegis-res.local',
  subject: 'Calibration case: missing test key',
  body: 'Trainee, the sandbox key is split. Half is issued here: DEMO-KEY-01. The second half is carried on the beacon tone. Recover the deleted memo, read the hidden cipher note, and repair the auth log before you mount /sandbox.',
};

export const tutorialFiles: TutorialFile[] = [
  {
    id: 'tut_memo_backup',
    path: '/home/trainee/memo_backup.txt',
    title: 'memo_backup.txt',
    body: 'Sandbox note: the relay lives at 10.0.0.5. Search the logs for GATEWAY before you trust that address.',
    deleted: true,
  },
  {
    id: 'tut_cipher_note',
    path: '/home/trainee/.cipher_note',
    title: '.cipher_note',
    body: 'XOR key for the training archive: 0x1A.',
    hidden: true,
  },
  {
    id: 'tut_auth_corrupt',
    path: '/var/log/test_auth.corrupt',
    title: 'test_auth.corrupt',
    body: 'GATEWAY=10.0.0.5 / CRC MISMATCH / run fsck to repair',
  },
  {
    id: 'tut_beacon_log',
    path: '/tmp/beacon_log.txt',
    title: 'beacon_log.txt',
    body: 'RIFF/WAVE payload disguised as a text log. Isolate the carrier at 1100 Hz to hear the second half of the key.',
  },
];

export const tutorialTimeline = [
  { id: 'tut_slot_key', label: 'Issued key half', accepts: ['tut_mail_onboarding'] },
  { id: 'tut_slot_tone', label: 'Recovered tone half', accepts: ['tut_beacon_log'] },
];

export const tutorialSteps: TutorialStep[] = [
  {
    id: 'tut_pin_email',
    app: 'NetComm',
    directive: 'Read the director email and pin the missing-key notice to CaseFile.',
    hint: 'Open NetComm and use Pin to CaseFile on the onboarding message.',
  },
  {
    id: 'tut_restore_memo',
    app: 'Explorer',
    directive: 'Recover the deleted memo_backup.txt from the Recycle Bin.',
    hint: 'Open Explorer, switch to Recycle Bin, then restore the file.',
  },
  {
    id: 'tut_show_dot',
    app: 'Explorer',
    directive: 'Show .dot files and read .cipher_note for the XOR key.',
    hint: 'Toggle Show .dot files, then open .cipher_note in the file list.',
  },
  {
    id: 'tut_terminal',
    app: 'sh_prompt',
    directive: 'In sh_prompt, type grep -r "GATEWAY" /var/log and press Enter. Then type fsck /var/log/test_auth.corrupt and press Enter.',
    hint: 'The relay address is in the log; the corrupted log needs repair before mount.',
  },
  {
    id: 'tut_frequency',
    app: 'Inspectra',
    directive: 'Check the RIFF/WAVE header, then tune the bandpass to 1100 Hz.',
    hint: 'Hex shows the real file type. The tone reveals -ALPHA at 1100 Hz.',
  },
  {
    id: 'tut_kill',
    app: 'TaskMonitor',
    directive: 'In sh_prompt, type mount /sandbox and press Enter. Then in TaskMonitor click Block C2, then Terminate PID 9001.',
    hint: 'The drill wiper is harmless, but it must be isolated and stopped.',
  },
  {
    id: 'tut_submit',
    app: 'CaseFile',
    directive: 'Slot both pinned clues into the timeline and complete calibration.',
    hint: 'Two clues, two slots. The submit control unlocks when both match.',
  },
];

export const tutorialCaseId = 'CASE #000: AEGIS CALIBRATION SANDBOX';
export const tutorialDuration = '10 Min Guided Tutorial';
