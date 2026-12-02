import type { MilestoneId, TimelineSlotId } from '../data/worldData';

export type EndingId = 'coverup' | 'surgical' | 'scorched' | 'incomplete';

export interface IntrusionState {
  active: boolean;
  activePid: number | null;
  throttled: boolean;
  watchdogRunning: boolean;
  secondsRemaining: number;
  elapsedSeconds: number;
  nextRespawnAt: number | null;
  firewallBlocked: boolean;
  fakeSessionVisible: boolean;
  fakeSessionTriggered: boolean;
  tempPurged: boolean;
  vaultWiped: boolean;
}

export interface GameState {
  schemaVersion: number;
  scene: 'boot' | 'desktop' | 'ending';
  paused: boolean;
  phase: 1 | 2 | 3 | 4;
  currentMilestone: MilestoneId;
  completedMilestones: MilestoneId[];
  seenArtifacts: string[];
  pinnedEvidence: string[];
  timelineEvidence: Record<TimelineSlotId, string | null>;
  retainerSelected: boolean;
  c2AddressDiscovered: boolean;
  extractedArchives: string[];
  welcomeNoticeSeen: boolean;
  handoffRecovered: boolean;
  accountUnlocked: boolean;
  networkScanned: boolean;
  sshAuthenticated: boolean;
  remoteMounted: boolean;
  authRepaired: boolean;
  base64Decoded: boolean;
  xorDecrypted: boolean;
  localAudioUnlocked: boolean;
  remoteAudioUnlocked: boolean;
  fullVaultPhraseReady: boolean;
  fullVaultPhrase: string | null;
  vaultMounted: boolean;
  intrusion: IntrusionState;
  failedAttempts: Record<string, number>;
  stallSeconds: number;
  secondsSinceHintTier: number;
  idleSeconds: number;
  repeatTrail: string[];
  auditAssistUnlocked: boolean;
  hintTier: number;
  hintsViewed: number;
  notes: string;
  terminalCwd: string;
  terminalHistory: string[];
  terminalOutput: string[];
  ending: EndingId | null;
  exfiltratedArchives: string[];
  lastWallMessage: string;
  hasSavedState: boolean;
  resetFeedback: 'none' | 'failure' | 'success';
}

export type GameAction =
  | { type: 'START_INVESTIGATION' }
  | { type: 'TOGGLE_PAUSE' }
  | { type: 'RESET_INVESTIGATION' }
  | { type: 'RESTORE_STATE'; state: GameState }
  | { type: 'OPEN_ARTIFACT'; id: string }
  | { type: 'RECOVER_HANDOFF' }
  | { type: 'RESET_ANSWERS'; answers: [string, string, string] }
  | { type: 'PIN_EVIDENCE'; id: string }
  | { type: 'SET_TIMELINE_EVIDENCE'; slot: TimelineSlotId; evidenceId: string }
  | { type: 'SELECT_RETAINER'; selected: boolean }
  | { type: 'DISMISS_WELCOME' }
  | { type: 'USER_ACTIVITY' }
  | { type: 'SET_NOTES'; notes: string }
  | { type: 'COMMAND'; command: string }
  | { type: 'AUDIO_FILTER'; track: 'local' | 'remote'; frequency: number }
  | { type: 'REVEAL_HINT' }
  | { type: 'TICK'; seconds: number }
  | { type: 'DISMISS_FAKE_SESSION' }
  | { type: 'SUBMIT_COVERUP' }
  | { type: 'SUBMIT_MISMATCHED_VERDICT' }
  | { type: 'SET_SAVED_STATE'; hasSavedState: boolean };

export interface CommandResult {
  state: GameState;
  output: string[];
}
