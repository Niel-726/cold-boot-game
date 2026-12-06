import { artifacts, milestones, timelineSlots, type MilestoneId } from '../data/worldData';
import { config } from '../data/tuning';
import type { GameState } from './types';

// The single access gate for every artifact read path: Explorer, sh_prompt and the reducer.
export function canReadArtifact(state: GameState, artifact: (typeof artifacts)[number]): boolean {
  if (artifact.deleted && !state.handoffRecovered) return false;
  if (artifact.locked && artifact.path.startsWith('/relay/') && !state.remoteMounted) return false;
  if (artifact.locked && artifact.path.startsWith('/vault/') && (!state.vaultMounted || state.intrusion.vaultWiped)) return false;
  if (artifact.archiveId && !state.extractedArchives.includes(artifact.archiveId)) return false;
  if (state.intrusion.tempPurged && artifact.path.startsWith('/tmp/') && !state.seenArtifacts.includes(artifact.id)) return false;
  return true;
}

const REQUIRED_ALIBI_ARTIFACTS = [
  'badge_access',
  'hvac_telemetry',
  'ups_power',
  'printer_spool',
  'shuttle_schedule',
  'cam01',
] as const;

export function verifiedTimelineCount(state: GameState): number {
  return timelineSlots.filter((slot) => {
    const evidenceId = state.timelineEvidence[slot.id];
    return evidenceId !== null && slot.accepts.includes(evidenceId);
  }).length;
}

export function filledTimelineCount(state: GameState): number {
  return timelineSlots.filter((slot) => state.timelineEvidence[slot.id] !== null).length;
}

export function allTimelineSlotsValid(state: GameState): boolean {
  return verifiedTimelineCount(state) === timelineSlots.length;
}

export function hasMismatchedTimelineEvidence(state: GameState): boolean {
  return timelineSlots.some((slot) => {
    const evidenceId = state.timelineEvidence[slot.id];
    return evidenceId !== null && !slot.accepts.includes(evidenceId);
  });
}

export function finalSealUnlocked(state: GameState): boolean {
  // The seal grades the report, so it opens on three filled slots, not three
  // correct ones. Validation happens once, on submission.
  return filledTimelineCount(state) >= 3 && state.vaultMounted;
}

export function mercerAlibiContradictionVerified(state: GameState): boolean {
  const alibi = state.timelineEvidence.at_0210;
  const telemetry = state.timelineEvidence.at_0214;
  return alibi === 'chat_mercer_alibi' &&
    telemetry !== null &&
    ['badge_access', 'cam04_0214', 'cam02', 'ups_power'].includes(telemetry);
}

function milestoneComplete(state: GameState, milestone: MilestoneId): boolean {
  switch (milestone) {
    case 'PHASE_1_RECYCLE':
      return state.handoffRecovered;
    case 'PHASE_1_NETCOMM_UNLOCK':
      return state.accountUnlocked;
    case 'PHASE_2_ALIBI_LOGS':
      return REQUIRED_ALIBI_ARTIFACTS.every((id) => state.seenArtifacts.includes(id));
    case 'PHASE_2_SSH_PIVOT':
      return state.sshAuthenticated && state.seenArtifacts.includes('uplink_trace');
    case 'PHASE_3_HEX_XOR':
      return state.authRepaired && state.base64Decoded && state.xorDecrypted;
    case 'PHASE_3_AUDIO_SPLIT':
      return state.localAudioUnlocked && state.remoteAudioUnlocked && state.fullVaultPhraseReady;
    case 'PHASE_4_INTRUSION_DEFENSE':
      return state.vaultMounted && state.intrusion.firewallBlocked && !state.intrusion.active;
    case 'PHASE_4_VERDICT':
      return state.scene === 'ending' && state.ending !== null;
  }
}

function phaseFor(milestone: MilestoneId): GameState['phase'] {
  if (milestone.startsWith('PHASE_1')) return 1;
  if (milestone.startsWith('PHASE_2')) return 2;
  if (milestone.startsWith('PHASE_3')) return 3;
  return 4;
}

export function evaluateProgress(state: GameState): GameState {
  let next = { ...state, completedMilestones: [...state.completedMilestones] };
  while (milestoneComplete(next, next.currentMilestone)) {
    if (!next.completedMilestones.includes(next.currentMilestone)) {
      next.completedMilestones.push(next.currentMilestone);
    }
    const currentIndex = milestones.findIndex((entry) => entry.id === next.currentMilestone);
    const nextMilestone = milestones[currentIndex + 1];
    if (!nextMilestone) break;
    next = {
      ...next,
      currentMilestone: nextMilestone.id,
      phase: phaseFor(nextMilestone.id),
      failedAttempts: { ...next.failedAttempts, [nextMilestone.id]: 0 },
      stallSeconds: 0,
      secondsSinceHintTier: 0,
      repeatTrail: [],
      auditAssistUnlocked: false,
      hintTier: 0,
    };
  }
  return next;
}

function unlockHint(state: GameState, allowStalledHint = true): GameState {
  const milestoneFailures = state.failedAttempts[state.currentMilestone] ?? 0;
  const failureTriggered = milestoneFailures >=
  config.timing.failedAttemptsToTrigger + state.hintTier * config.timing.failedAttemptsPerTier;
  const stalled = allowStalledHint && state.stallSeconds >= config.timing.stallHintSeconds;
  const trailCounts = new Map<string, number>();
  for (const id of state.repeatTrail) trailCounts.set(id, (trailCounts.get(id) ?? 0) + 1);
  const looping = state.repeatTrail.length >= config.timing.loopTriggerCount &&
    trailCounts.size <= 3 &&
    Math.max(0, ...trailCounts.values()) >= 3;
  if (!state.auditAssistUnlocked && (failureTriggered || stalled || looping)) {
    return { ...state, auditAssistUnlocked: true, hintTier: 1, secondsSinceHintTier: 0 };
  }
  if (
    state.auditAssistUnlocked &&
    state.hintTier < 2 &&
    (failureTriggered || state.secondsSinceHintTier >= config.timing.hintTierSeconds)
  ) {
    return { ...state, hintTier: Math.min(2, state.hintTier + 1), secondsSinceHintTier: 0 };
  }
  return state;
}

export function recordFailure(state: GameState): GameState {
  const failedAttempts = {
    ...state.failedAttempts,
    [state.currentMilestone]: (state.failedAttempts[state.currentMilestone] ?? 0) + 1,
  };
  return unlockHint({ ...state, failedAttempts });
}

export function recordArtifactOpened(state: GameState, id: string): GameState {
  const alreadySeen = state.seenArtifacts.includes(id);
  const seenArtifacts = alreadySeen ? state.seenArtifacts : [...state.seenArtifacts, id];
  const repeatTrail = [...state.repeatTrail, id].slice(-config.timing.loopTriggerCount);
  let next: GameState = {
    ...state,
    seenArtifacts,
    repeatTrail,
    idleSeconds: 0,
    stallSeconds: alreadySeen ? state.stallSeconds : 0,
    secondsSinceHintTier: alreadySeen ? state.secondsSinceHintTier : 0,
  };
  next = unlockHint(next);
  return evaluateProgress(next);
}

export function markProgress(state: GameState, update: Partial<GameState>): GameState {
  return evaluateProgress({
    ...state,
    ...update,
    stallSeconds: 0,
    secondsSinceHintTier: 0,
    idleSeconds: 0,
    repeatTrail: [],
  });
}

export interface IndependenceRating {
  rank: 'S' | 'A' | 'B' | 'C';
  label: string;
}

export function forensicIndependenceRating(state: GameState): IndependenceRating {
  if (state.solutionRevealed) return { rank: 'C', label: 'C-RANK / solution revealed' };
  const failures = Object.values(state.failedAttempts).reduce((total, value) => total + value, 0);
  const cost = state.hintsViewed + failures * 0.5;
  if (cost === 0) return { rank: 'S', label: 'S-RANK / no field advisories, no failed attempts' };
  if (cost <= 2) return { rank: 'A', label: 'A-RANK / minimal assistance, clean audit trail' };
  if (cost <= 6) return { rank: 'B', label: 'B-RANK / some field advisories or retries' };
  return { rank: 'C', label: 'C-RANK / heavy advisory use, review recommended' };
}

export function advanceClock(state: GameState, seconds: number): GameState {  if (seconds <= 0 || !Number.isFinite(seconds) || state.paused) return state;
  const idleSeconds = state.idleSeconds + seconds;
  const activeSeconds = Math.max(
    0,
    Math.min(seconds, config.timing.userInactivitySeconds - state.idleSeconds),
  );
  let next: GameState = {
    ...state,
    idleSeconds,
    stallSeconds: state.stallSeconds + activeSeconds,
    secondsSinceHintTier: state.secondsSinceHintTier + activeSeconds,
  };
  next = unlockHint(next, idleSeconds < config.timing.userInactivitySeconds);
  return next;
}
