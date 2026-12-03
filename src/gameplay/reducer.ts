import { config } from '../data/tuning';
import {
  artifacts,
  audioPhraseParts,
  intrusion as intrusionConstants,
  milestones,
  securityAnswers,
  timelineSlots,
  type TimelineSlotId,
} from '../data/worldData';
import type { GameAction, GameState } from './types';
import { executeTerminalCommand } from './commands';
import {
  advanceClock,
  evaluateProgress,
  finalSealUnlocked,
  hasMismatchedTimelineEvidence,
  markProgress,
  recordArtifactOpened,
  recordFailure,
} from './progression';

// Implements the persistence, clue gates, and endings in design/game-brief.md.
export const SAVE_SCHEMA_VERSION = 2;

export function createInitialState(): GameState {
  return {
    schemaVersion: SAVE_SCHEMA_VERSION,
    scene: 'boot',
    paused: false,
    phase: 1,
    currentMilestone: 'PHASE_1_RECYCLE',
    completedMilestones: [],
    seenArtifacts: [],
    pinnedEvidence: [],
    timelineEvidence: { at_0119: null, at_0155: null, at_0210: null, at_0214: null },
    retainerSelected: false,
    c2AddressDiscovered: false,
    extractedArchives: [],
    welcomeNoticeSeen: false,
    handoffRecovered: false,
    accountUnlocked: false,
    networkScanned: false,
    sshAuthenticated: false,
    remoteMounted: false,
    authRepaired: false,
    base64Decoded: false,
    xorDecrypted: false,
    localAudioUnlocked: false,
    remoteAudioUnlocked: false,
    fullVaultPhraseReady: false,
    fullVaultPhrase: null,
    vaultMounted: false,
    intrusion: {
      active: false,
      activePid: null,
      throttled: false,
      watchdogRunning: false,
      secondsRemaining: config.timing.wiperSeconds,
      elapsedSeconds: 0,
      nextRespawnAt: null,
      firewallBlocked: false,
      fakeSessionVisible: false,
      fakeSessionTriggered: false,
      tempPurged: false,
      vaultWiped: false,
    },
    failedAttempts: {},
    stallSeconds: 0,
    secondsSinceHintTier: 0,
    idleSeconds: 0,
    repeatTrail: [],
    auditAssistUnlocked: false,
    hintTier: 0,
    hintsViewed: 0,
    notes: '',
    terminalCwd: '/home/vance',
    terminalHistory: [],
    terminalOutput: ['AEGIS RECOVERY SHELL / SIMULATED LOCAL SESSION', 'Type help for available commands.'],
    ending: null,
    exfiltratedArchives: [],
    lastWallMessage: '',
    hasSavedState: false,
    resetFeedback: 'none',
  };
}

function isValidArtifactAccess(state: GameState, id: string): boolean {
  const artifact = artifacts.find((entry) => entry.id === id);
  if (!artifact) return true;
  if (artifact.deleted && !state.handoffRecovered) return false;
  if (artifact.locked && artifact.path.startsWith('/relay/') && !state.remoteMounted) return false;
  if (artifact.locked && artifact.path.startsWith('/vault/') && !state.vaultMounted) return false;
  if (artifact.archiveId && !state.extractedArchives.includes(artifact.archiveId)) return false;
  return true;
}

function addSeenEvidence(state: GameState, id: string): GameState {
  if (state.seenArtifacts.includes(id)) return state;
  return { ...state, seenArtifacts: [...state.seenArtifacts, id] };
}

function validResetAnswers(state: GameState, answers: [string, string, string]): boolean {
  return (
    state.handoffRecovered &&
    state.seenArtifacts.includes('chat_ops') &&
    state.seenArtifacts.includes('station_photo') &&
    state.seenArtifacts.includes('hr_onboarding') &&
    answers[0].trim().toLowerCase() === securityAnswers.pet.toLowerCase() &&
    answers[1].trim().toLowerCase() === securityAnswers.outpost.toLowerCase() &&
    answers[2].trim() === securityAnswers.graduationYear
  );
}

function tickIntrusion(state: GameState, seconds: number): GameState {
  if (
    !state.vaultMounted ||
    state.paused ||
    state.ending ||
    state.intrusion.firewallBlocked && !state.intrusion.active
  ) return state;
  const elapsedSeconds = state.intrusion.elapsedSeconds + seconds;
  const secondsRemaining = Math.max(0, state.intrusion.secondsRemaining - seconds);
  let intrusion = {
    ...state.intrusion,
    elapsedSeconds,
    secondsRemaining,
    tempPurged: state.intrusion.tempPurged || secondsRemaining <= config.timing.tempPurgeAtRemaining,
    fakeSessionTriggered: state.intrusion.fakeSessionTriggered || secondsRemaining <= config.timing.fakeSessionAtRemaining,
    fakeSessionVisible:
      state.intrusion.fakeSessionVisible ||
      (!state.intrusion.fakeSessionTriggered && secondsRemaining <= config.timing.fakeSessionAtRemaining),
    watchdogRunning:
      state.intrusion.watchdogRunning ||
      secondsRemaining <= config.timing.watchdogStartsAtRemaining,
  };
  let terminalOutput = [...state.terminalOutput];
  let lastWallMessage = state.lastWallMessage;

  if (!state.intrusion.watchdogRunning && intrusion.watchdogRunning) {
    lastWallMessage = `[WALL] watchdog_svc PID ${intrusionConstants.watchdogPid} is active.`;
    terminalOutput.push(lastWallMessage, '[NETCOMM] Arthur Mercer: Walk away and your retainer doubles. The wiper does not pause.');
  }
  if (!state.intrusion.fakeSessionTriggered && intrusion.fakeSessionTriggered) {
    terminalOutput.push('[WALL] Spoofed re-authentication overlay detected. Dismiss with ESC or Ctrl+C.');
  }
  if (!state.intrusion.tempPurged && intrusion.tempPurged) {
    terminalOutput.push('[WALL] /tmp purge started: non-essential files are disappearing. /vault is next.');
  }
  if (
    intrusion.watchdogRunning &&
    !intrusion.active &&
    !intrusion.firewallBlocked &&
    intrusion.nextRespawnAt === null
  ) {
    intrusion.nextRespawnAt = elapsedSeconds + config.timing.watchdogRespawnSeconds;
  }
  if (
    intrusion.watchdogRunning &&
    !intrusion.active &&
    !intrusion.firewallBlocked &&
    intrusion.nextRespawnAt !== null &&
    elapsedSeconds >= intrusion.nextRespawnAt
  ) {
    intrusion = {
      ...intrusion,
      active: true,
      activePid: intrusionConstants.respawnPid,
      nextRespawnAt: null,
    };
    lastWallMessage = `[WALL] watchdog 6690 respawned sys_purge.exe PID ${intrusionConstants.respawnPid}.`;
    terminalOutput.push(lastWallMessage);
  }
  if (secondsRemaining <= 0) {
    intrusion = { ...intrusion, active: false, activePid: null, vaultWiped: true };
    terminalOutput.push('[WALL] /vault has been wiped. Incomplete audit recorded.');
    return {
      ...state,
      scene: 'ending',
      ending: 'incomplete',
      intrusion,
      terminalOutput: terminalOutput.slice(-100),
      lastWallMessage: '[WALL] /vault has been wiped. Incomplete audit recorded.',
    };
  }
  return {
    ...state,
    intrusion,
    terminalOutput: terminalOutput.slice(-100),
    lastWallMessage,
  };
}

function submitCoverup(state: GameState): GameState {
  if (!finalSealUnlocked(state) || state.intrusion.vaultWiped) {
    return {
      ...recordFailure(state),
      terminalOutput: [...state.terminalOutput, 'CaseFile: verify at least three timeline contradictions and mount /vault or select the cover-up retainer.'].slice(-100),
    };
  }
  if (state.vaultMounted && (!state.intrusion.firewallBlocked || state.intrusion.active)) {
    return {
      ...recordFailure(state),
      terminalOutput: [...state.terminalOutput, 'CaseFile: isolate the C2 route and terminate the active wiper before submitting.'].slice(-100),
    };
  }
  if (hasMismatchedTimelineEvidence(state)) {
    return {
      ...state,
      scene: 'ending',
      ending: 'incomplete',
      intrusion: { ...state.intrusion, active: false, activePid: null },
    };
  }
  return { ...state, scene: 'ending', ending: 'coverup', intrusion: { ...state.intrusion, active: false, activePid: null } };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'START_INVESTIGATION':
      return { ...state, scene: 'desktop', hasSavedState: true };
    case 'RESET_INVESTIGATION':
      return createInitialState();
    case 'RESTORE_STATE':
      return { ...action.state, hasSavedState: true };
    case 'TOGGLE_PAUSE':
      return { ...state, paused: !state.paused };
    case 'OPEN_ARTIFACT':
      if (!isValidArtifactAccess(state, action.id)) return state;
      return recordArtifactOpened(state, action.id);
    case 'RECOVER_HANDOFF': {
      const artifact = artifacts.find((entry) => entry.id === 'handoff_note');
      if (!artifact || artifact.deleted && state.handoffRecovered) return state;
      let next = { ...state, handoffRecovered: true };
      next = recordArtifactOpened(next, 'handoff_note');
      return evaluateProgress(next);
    }
    case 'RESET_ANSWERS': {
      if (!validResetAnswers(state, action.answers)) {
        return { ...recordFailure({ ...state, resetFeedback: 'failure' }) };
      }
      return markProgress({
        ...state,
        resetFeedback: 'success',
        accountUnlocked: true,
      }, { seenArtifacts: addSeenEvidence(state, 'vance_mailbox_unlocked').seenArtifacts });
    }
    case 'PIN_EVIDENCE': {
      const pinned = state.pinnedEvidence.includes(action.id)
        ? state.pinnedEvidence.filter((id) => id !== action.id)
        : [...state.pinnedEvidence, action.id];
      return { ...state, pinnedEvidence: pinned };
    }
    case 'SET_TIMELINE_EVIDENCE': {
      if (!state.pinnedEvidence.includes(action.evidenceId)) return state;
      const slot = timelineSlots.find((entry) => entry.id === action.slot);
      if (!slot) return state;
      return evaluateProgress({
        ...state,
        timelineEvidence: { ...state.timelineEvidence, [action.slot]: action.evidenceId },
        stallSeconds: 0,
        secondsSinceHintTier: 0,
        idleSeconds: 0,
      });
    }
    case 'SELECT_RETAINER':
      return { ...state, retainerSelected: action.selected, idleSeconds: 0 };
    case 'DISMISS_WELCOME':
      return { ...state, welcomeNoticeSeen: true, idleSeconds: 0 };
    case 'USER_ACTIVITY':
      return { ...state, idleSeconds: 0 };
    case 'SET_NOTES':
      return { ...state, notes: action.notes.slice(0, 8000) };
    case 'COMMAND': {
      const result = executeTerminalCommand(state, action.command);
      return result.state;
    }
    case 'AUDIO_FILTER': {
      const expected = action.track === 'local' ? config.audio.localVaultPhraseHz : config.audio.remoteVaultPhraseHz;
      const artifactId = action.track === 'local' ? 'sys_cache_audio' : 'relay_backup';
      const hasAccess = state.seenArtifacts.includes(artifactId) &&
        (action.track === 'local' || state.remoteMounted);
      if (!hasAccess || Math.abs(action.frequency - expected) > config.audio.filterToleranceHz) return state;
      const seenArtifacts = state.seenArtifacts.includes(artifactId)
        ? state.seenArtifacts
        : [...state.seenArtifacts, artifactId];
      const localAudioUnlocked = state.localAudioUnlocked || action.track === 'local';
      const remoteAudioUnlocked = state.remoteAudioUnlocked || action.track === 'remote';
      const fullVaultPhraseReady = localAudioUnlocked && remoteAudioUnlocked;
      const fullVaultPhrase = fullVaultPhraseReady
        ? `${audioPhraseParts.local}${audioPhraseParts.remote}`
        : null;
      const evidenceIds = fullVaultPhraseReady && !state.seenArtifacts.includes('vault_phrase_complete')
        ? [...seenArtifacts, 'vault_phrase_complete']
        : seenArtifacts;
      const next = markProgress(state, {
        seenArtifacts: evidenceIds,
        localAudioUnlocked,
        remoteAudioUnlocked,
        fullVaultPhraseReady,
        fullVaultPhrase,
      });
      return evaluateProgress(next);
    }
    case 'REVEAL_HINT':
      if (!state.auditAssistUnlocked || state.hintTier < 1) return state;
      return { ...state, hintsViewed: state.hintsViewed + 1 };
    case 'TICK': {
      const timed = advanceClock(state, action.seconds);
      return tickIntrusion(timed, action.seconds);
    }
    case 'DISMISS_FAKE_SESSION':
      return { ...state, intrusion: { ...state.intrusion, fakeSessionVisible: false, fakeSessionTriggered: true } };
    case 'SUBMIT_COVERUP':
      return submitCoverup(state);
    case 'SUBMIT_MISMATCHED_VERDICT':
      if (!finalSealUnlocked(state)) {
        return {
          ...recordFailure(state),
          terminalOutput: [...state.terminalOutput, 'CaseFile: the final verdict remains sealed until three timeline contradictions are verified and /vault is mounted or the retainer is selected.'].slice(-100),
        };
      }
      if (!hasMismatchedTimelineEvidence(state)) return recordFailure(state);
      return { ...state, scene: 'ending', ending: 'incomplete', intrusion: { ...state.intrusion, active: false, activePid: null } };
    case 'SET_SAVED_STATE':
      return { ...state, hasSavedState: action.hasSavedState };
  }
}

export function gameStateFromUnknown(value: unknown): GameState | null {
  if (!isRecord(value)) return null;
  const migrated = value.schemaVersion === 1
    ? {
        ...value,
        schemaVersion: SAVE_SCHEMA_VERSION,
        timelineEvidence: { at_0119: null, at_0155: null, at_0210: null, at_0214: null },
        retainerSelected: false,
        c2AddressDiscovered: false,
        extractedArchives: [],
        welcomeNoticeSeen: true,
        idleSeconds: 0,
      }
    : value;
  return isGameState(migrated) ? migrated : null;
}

function isGameState(value: unknown): value is GameState {
  if (!isRecord(value)) return false;
  const timelineSlotIds: TimelineSlotId[] = ['at_0119', 'at_0155', 'at_0210', 'at_0214'];
  const booleanKeys = [
    'paused', 'handoffRecovered', 'accountUnlocked', 'networkScanned', 'sshAuthenticated',
    'remoteMounted', 'authRepaired', 'base64Decoded', 'xorDecrypted', 'localAudioUnlocked',
    'remoteAudioUnlocked', 'fullVaultPhraseReady', 'vaultMounted', 'auditAssistUnlocked',
    'hasSavedState', 'retainerSelected', 'c2AddressDiscovered', 'welcomeNoticeSeen',
  ] as const;
  const arrays = ['completedMilestones', 'seenArtifacts', 'pinnedEvidence', 'terminalHistory', 'terminalOutput', 'exfiltratedArchives', 'extractedArchives', 'repeatTrail'] as const;
  const intrusionState = value.intrusion;
  const timelineEvidence = value.timelineEvidence;
  const failedAttempts = value.failedAttempts;
  if (!isRecord(intrusionState) || !isRecord(timelineEvidence) || !isRecord(failedAttempts)) return false;
  if (value.schemaVersion !== SAVE_SCHEMA_VERSION || !milestones.some((entry) => entry.id === value.currentMilestone)) return false;
  if (value.scene !== 'boot' && value.scene !== 'desktop' && value.scene !== 'ending') return false;
  if (typeof value.phase !== 'number' || ![1, 2, 3, 4].includes(value.phase)) return false;
  if (booleanKeys.some((key) => typeof value[key] !== 'boolean')) return false;
  if (arrays.some((key) => !isStringArray(value[key]))) return false;
  if (!timelineSlotIds.every((key) => timelineEvidence[key] === null || typeof timelineEvidence[key] === 'string')) return false;
  if (!isNumberRecord(failedAttempts)) return false;
  if (
    typeof value.handoffRecovered !== 'boolean' ||
    typeof value.stallSeconds !== 'number' ||
    typeof value.secondsSinceHintTier !== 'number' ||
    typeof value.idleSeconds !== 'number' ||
    typeof value.hintTier !== 'number' ||
    typeof value.hintsViewed !== 'number' ||
    typeof value.notes !== 'string' ||
    typeof value.terminalCwd !== 'string' ||
    typeof value.lastWallMessage !== 'string' ||
    typeof value.resetFeedback !== 'string' ||
    !['none', 'failure', 'success'].includes(value.resetFeedback)
  ) return false;
  if (
    typeof intrusionState.active !== 'boolean' ||
    typeof intrusionState.watchdogRunning !== 'boolean' ||
    typeof intrusionState.firewallBlocked !== 'boolean' ||
    typeof intrusionState.fakeSessionVisible !== 'boolean' ||
    typeof intrusionState.fakeSessionTriggered !== 'boolean' ||
    typeof intrusionState.tempPurged !== 'boolean' ||
    typeof intrusionState.vaultWiped !== 'boolean' ||
    typeof intrusionState.throttled !== 'boolean' ||
    typeof intrusionState.secondsRemaining !== 'number' ||
    typeof intrusionState.elapsedSeconds !== 'number' ||
    !(intrusionState.activePid === null || typeof intrusionState.activePid === 'number') ||
    !(intrusionState.nextRespawnAt === null || typeof intrusionState.nextRespawnAt === 'number')
  ) return false;
  if (value.ending !== null && (typeof value.ending !== 'string' || !['coverup', 'surgical', 'scorched', 'incomplete'].includes(value.ending))) return false;
  return true;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isNumberRecord(value: Record<string, unknown>): boolean {
  return Object.values(value).every((item) => typeof item === 'number' && Number.isFinite(item));
}
