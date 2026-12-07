import { describe, expect, it } from 'vitest';
import { createInitialState, gameReducer, gameStateFromUnknown } from '../../src/gameplay/reducer';
import { executeTerminalCommand } from '../../src/gameplay/commands';
import { config } from '../../src/data/tuning';
import { accessCredentials, artifacts, intrusion, securityAnswers, vaultArchives } from '../../src/data/worldData';
import { advanceClock, canReadArtifact, finalSealUnlocked, forensicIndependenceRating } from '../../src/gameplay/progression';

describe('investigation access gates', () => {
  it('keeps the final report sealed until timeline contradictions are verified', () => {
    const initial = createInitialState();
    const state = {
      ...initial,
      vaultMounted: true,
      intrusion: { ...initial.intrusion, firewallBlocked: true },
    };

    const result = gameReducer(state, { type: 'SUBMIT_COVERUP' });

    expect(result.ending).toBeNull();
    expect(result.scene).toBe('boot');
  });

  it('does not mount the vault before recovering both audio fragments', () => {
    const state = createInitialState();
    const result = executeTerminalCommand(state, 'mount /vault VAULT-KEY-8841-CHRONOS-99');
    expect(result.state.vaultMounted).toBe(false);
    expect(result.output.join(' ')).toContain('requires both audio phrase halves');
  });

  it('requires all three independent identity answers and recovered Act I clues', () => {
    const started = gameReducer(createInitialState(), { type: 'START_INVESTIGATION' });
    const result = gameReducer(started, { type: 'RESET_ANSWERS', answers: ['Kepler', 'McMurdo', '2018'] });
    expect(result.accountUnlocked).toBe(false);
    expect(result.resetFeedback).toBe('failure');
  });

  it('unlocks NetComm when the recovered Act I clues verify all three answers', () => {
    const state = {
      ...createInitialState(),
      handoffRecovered: true,
      seenArtifacts: ['chat_ops', 'station_photo', 'hr_onboarding'],
    };

    const result = gameReducer(state, {
      type: 'RESET_ANSWERS',
      answers: [securityAnswers.pet, securityAnswers.outpost, securityAnswers.graduationYear],
    });

    expect(result.accountUnlocked).toBe(true);
    expect(result.resetFeedback).toBe('success');
    expect(result.seenArtifacts).toContain('vance_mailbox_unlocked');
  });

  it('routes a sealed report with one incorrect timeline link to an incomplete audit', () => {
    const initial = createInitialState();
    const state = {
      ...initial,
      vaultMounted: true,
      timelineEvidence: {
        at_0119: 'chat_krell',
        at_0155: 'cam01',
        at_0210: 'chat_mercer_alibi',
        at_0214: 'chat_krell',
      },
      intrusion: { ...initial.intrusion, firewallBlocked: true },
    };
    const result = gameReducer(state, { type: 'SUBMIT_COVERUP' });
    expect(result.ending).toBe('incomplete');
  });

  it('lets a player clear a timeline link so a misclick is recoverable', () => {
    const state = {
      ...createInitialState(),
      vaultMounted: true,
      timelineEvidence: { at_0119: 'chat_krell', at_0155: 'cam01', at_0210: 'chat_mercer_alibi', at_0214: 'cam04_0214' },
    };
    const cleared = gameReducer(state, { type: 'CLEAR_TIMELINE_EVIDENCE', slot: 'at_0214' });
    expect(cleared.timelineEvidence.at_0214).toBeNull();
    expect(finalSealUnlocked(cleared)).toBe(true);

    const belowThreshold = gameReducer(cleared, { type: 'CLEAR_TIMELINE_EVIDENCE', slot: 'at_0210' });
    expect(finalSealUnlocked(belowThreshold)).toBe(false);
  });

  it('grades a fully correct timeline as the cover-up verdict without a retainer', () => {
    const state = {
      ...createInitialState(),
      vaultMounted: true,
      timelineEvidence: {
        at_0119: 'chat_krell',
        at_0155: 'cam01',
        at_0210: 'chat_mercer_alibi',
        at_0214: 'badge_access',
      },
      intrusion: { ...createInitialState().intrusion, firewallBlocked: true },
    };

    expect(finalSealUnlocked(state)).toBe(true);
    expect(gameReducer(state, { type: 'SUBMIT_COVERUP' }).ending).toBe('coverup');
  });

  it('migrates existing version-one saves without reopening first-boot onboarding', () => {
    const previous: Record<string, unknown> = {
      ...createInitialState(),
      schemaVersion: 1,
      slots: { culprit: 'badge_access' },
    };
    for (const key of [
      'timelineEvidence',
      'retainerSelected',
      'c2AddressDiscovered',
      'extractedArchives',
      'welcomeNoticeSeen',
      'idleSeconds',
    ]) {
      delete previous[key];
    }

    const restored = gameStateFromUnknown(previous);

    expect(restored?.schemaVersion).toBe(3);
    expect(restored?.timelineEvidence.at_0119).toBeNull();
    expect(restored?.extractedArchives).toEqual([]);
    expect(restored?.c2AddressDiscovered).toBe(false);
    expect(restored?.idleSeconds).toBe(0);
    expect(restored?.welcomeNoticeSeen).toBe(true);
  });
});

describe('simulated forensic shell', () => {
  it('reveals the live C2 address through netstat during the intrusion', () => {
    const initial = createInitialState();
    const state = {
      ...initial,
      vaultMounted: true,
      intrusion: { ...initial.intrusion, active: true, activePid: intrusion.initialPid },
    };

    const result = executeTerminalCommand(state, 'netstat');

    expect(result.output.join('\n')).toContain(intrusion.c2Address);
  });

  it('lists and extracts a vault archive without touching the host filesystem', () => {
    const initial = createInitialState();
    const state = { ...initial, vaultMounted: true };
    const archivePath = vaultArchives[0].path;

    const listing = executeTerminalCommand(state, `tar -tzf ${archivePath}`);
    const extraction = executeTerminalCommand(state, `tar -xzf ${archivePath}`);

    expect(listing.output.join('\n')).toContain('manifest.txt');
    expect(extraction.output.join('\n')).toContain('Extracted');
  });

  it('searches accessible virtual files recursively with grep -r', () => {
    const state = createInitialState();

    const result = executeTerminalCommand(state, 'grep -r Mercer /var/log');

    expect(result.output.join('\n')).toContain('/var/log/badge_access.log');
  });
});

describe('Inspectra audio clue progression', () => {
  it('requires both clear carrier bands before allowing vault access', () => {
    const initial = createInitialState();
    const state = {
      ...initial,
      phase: 3,
      currentMilestone: 'PHASE_3_AUDIO_SPLIT' as const,
      seenArtifacts: ['sys_cache_audio', 'relay_backup'],
      remoteMounted: true,
    };

    const localOnly = gameReducer(state, {
      type: 'AUDIO_FILTER',
      track: 'local',
      frequency: config.audio.localVaultPhraseHz,
    });
    expect(localOnly.localAudioUnlocked).toBe(true);
    expect(localOnly.fullVaultPhraseReady).toBe(false);

    const bothTracks = gameReducer(localOnly, {
      type: 'AUDIO_FILTER',
      track: 'remote',
      frequency: config.audio.remoteVaultPhraseHz,
    });
    expect(bothTracks.remoteAudioUnlocked).toBe(true);
    expect(bothTracks.fullVaultPhraseReady).toBe(true);
    expect(bothTracks.fullVaultPhrase).not.toBeNull();
    expect(bothTracks.currentMilestone).toBe('PHASE_4_INTRUSION_DEFENSE');
  });

  it('does not accept a frequency outside the tuned carrier band', () => {
    const initial = createInitialState();
    const state = {
      ...initial,
      seenArtifacts: ['sys_cache_audio'],
    };

    const result = gameReducer(state, {
      type: 'AUDIO_FILTER',
      track: 'local',
      frequency: config.audio.localVaultPhraseHz + config.audio.filterToleranceHz + 1,
    });

    expect(result.localAudioUnlocked).toBe(false);
    expect(result.fullVaultPhraseReady).toBe(false);
  });
});

describe('intrusion clock', () => {
  it('does not trigger stall hints while the player has been inactive', () => {
    const state = createInitialState();

    const result = advanceClock(state, config.timing.stallHintSeconds);

    expect(result.auditAssistUnlocked).toBe(false);
  });

  it('keeps the wipe countdown stopped while paused', () => {
    const initial = createInitialState();
    const state = {
      ...initial,
      paused: true,
      xorDecrypted: true,
      vaultMounted: true,
      intrusion: { ...initial.intrusion, active: true, activePid: intrusion.initialPid },
    };
    const result = gameReducer(state, { type: 'TICK', seconds: 5 });
    expect(result.intrusion.secondsRemaining).toBe(config.timing.wiperSeconds);
    expect(result.stallSeconds).toBe(0);
  });

  it('respawns a killed wiper while the remote control path remains open', () => {
    let state = createInitialState();
    state = {
      ...state,
      xorDecrypted: true,
      vaultMounted: true,
      intrusion: { ...state.intrusion, active: true, activePid: intrusion.initialPid },
    };
    state = gameReducer(state, { type: 'TICK', seconds: config.timing.wiperSeconds - config.timing.watchdogStartsAtRemaining });
    state = executeTerminalCommand(state, `kill ${intrusion.initialPid}`).state;
    state = gameReducer(state, { type: 'TICK', seconds: config.timing.watchdogRespawnSeconds });
    expect(state.intrusion.active).toBe(true);
    expect(state.intrusion.activePid).toBe(intrusion.respawnPid);
  });

  it('keeps the watchdog isolated when the C2 route is blocked late in the countdown', () => {
    const initial = createInitialState();
    let state = {
      ...initial,
      vaultMounted: true,
      xorDecrypted: true,
      intrusion: {
        ...initial.intrusion,
        active: true,
        activePid: intrusion.initialPid,
        secondsRemaining: config.timing.watchdogStartsAtRemaining,
      },
    };
    state = executeTerminalCommand(state, `firewall --block ${intrusion.c2Address}`).state;
    state = gameReducer(state, { type: 'TICK', seconds: 1 });
    expect(state.intrusion.firewallBlocked).toBe(true);
    expect(state.intrusion.watchdogRunning).toBe(false);
  });

  it('adds the throttle bonus even when the wiper is at full time', () => {
    const initial = createInitialState();
    const state = {
      ...initial,
      vaultMounted: true,
      intrusion: { ...initial.intrusion, active: true, activePid: intrusion.initialPid },
    };

    const throttled = executeTerminalCommand(state, `throttle ${intrusion.initialPid}`).state;
    expect(throttled.intrusion.secondsRemaining).toBe(
      config.timing.wiperSeconds + config.timing.throttleBonusSeconds,
    );

    // A second throttle on the same process must not stack.
    const again = executeTerminalCommand(throttled, `throttle ${intrusion.initialPid}`).state;
    expect(again.intrusion.secondsRemaining).toBe(throttled.intrusion.secondsRemaining);
  });

  it('refuses to pre-block the C2 route before the vault mounts', () => {
    const initial = createInitialState();
    // Knowing the address from the decrypted manifest is not the same as a live route.
    const informed = { ...initial, xorDecrypted: true };

    const result = executeTerminalCommand(informed, `firewall --block ${intrusion.c2Address}`);
    expect(result.state.intrusion.firewallBlocked).toBe(false);

    const live = {
      ...informed,
      vaultMounted: true,
      intrusion: { ...initial.intrusion, active: true, activePid: intrusion.initialPid },
    };
    expect(executeTerminalCommand(live, `firewall --block ${intrusion.c2Address}`).state.intrusion.firewallBlocked).toBe(true);
  });

  it('starts the wiper on manifest decryption and refuses the press node before defense', () => {
    const informed = {
      ...createInitialState(),
      authRepaired: true,
      base64Decoded: true,
      seenArtifacts: ['telemetry_export'],
    };
    const decrypted = executeTerminalCommand(informed, `xor_decrypt /tmp/telemetry_export.pdf ${accessCredentials.xorKey}`).state;
    expect(decrypted.xorDecrypted).toBe(true);
    expect(decrypted.intrusion.active).toBe(true);

    const sealed = {
      ...decrypted,
      vaultMounted: true,
      pinnedEvidence: ['chat_krell'],
      timelineEvidence: { at_0119: 'chat_krell', at_0155: 'cam01', at_0210: 'chat_mercer_alibi', at_0214: null },
    };
    const refused = executeTerminalCommand(sealed, `scp ${vaultArchives[0].path} press@${intrusion.pressAddress}`);
    expect(refused.state.ending ?? null).toBeNull();

    const blocked = {
      ...sealed,
      intrusion: { ...sealed.intrusion, firewallBlocked: true, active: false, activePid: null },
    };
    expect(executeTerminalCommand(blocked, `scp ${vaultArchives[0].path} press@${intrusion.pressAddress}`).state.ending)
      .toBe('surgical');
  });

  it('caps automatic hints at tier two and gates the solution behind a confirmation', () => {
    const state = { ...createInitialState(), auditAssistUnlocked: true, hintTier: 2 };
    expect(gameReducer(state, { type: 'REVEAL_SOLUTION' }).solutionRevealed).toBe(true);
    expect(gameReducer({ ...state, hintTier: 1 }, { type: 'REVEAL_SOLUTION' }).solutionRevealed).toBe(false);
    expect(forensicIndependenceRating({ ...state, solutionRevealed: true }).rank).toBe('C');
  });

  it('applies one artifact gate to purged /tmp files and a wiped vault', () => {
    const initial = createInitialState();
    const purgedArtifact = artifacts.find((entry) => entry.id === 'sys_cache_audio')!;
    const vaultArtifact = artifacts.find((entry) => entry.path.startsWith('/vault/'))!;

    const purged = {
      ...initial,
      intrusion: { ...initial.intrusion, tempPurged: true },
    };
    expect(canReadArtifact(purged, purgedArtifact)).toBe(false);
    expect(gameReducer(purged, { type: 'OPEN_ARTIFACT', id: purgedArtifact.id }).seenArtifacts)
      .not.toContain(purgedArtifact.id);

    const alreadySeen = { ...purged, seenArtifacts: [purgedArtifact.id] };
    expect(canReadArtifact(alreadySeen, purgedArtifact)).toBe(true);

    const wiped = {
      ...initial,
      vaultMounted: true,
      intrusion: { ...initial.intrusion, vaultWiped: true },
    };
    expect(canReadArtifact(wiped, vaultArtifact)).toBe(false);
  });

  it('does not restore an invalid save as a playable session', () => {
    expect(gameStateFromUnknown({ schemaVersion: 999, scene: 'desktop' })).toBeNull();
  });
});
