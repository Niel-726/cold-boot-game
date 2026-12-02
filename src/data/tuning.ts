import rawConfig from '../../data/config.json';

export const config = {
  seed: rawConfig.seed.value,
  volume: rawConfig.volume.value,
  timing: {
    wiperSeconds: rawConfig.timing.wiper_seconds.value,
    watchdogStartsAtRemaining: rawConfig.timing.watchdog_starts_at_remaining.value,
    watchdogRespawnSeconds: rawConfig.timing.watchdog_respawn_seconds.value,
    throttleBonusSeconds: rawConfig.timing.throttle_bonus_seconds.value,
    fakeSessionAtRemaining: rawConfig.timing.fake_session_at_remaining.value,
    tempPurgeAtRemaining: rawConfig.timing.temp_purge_at_remaining.value,
    stallHintSeconds: rawConfig.timing.stall_hint_seconds.value,
    userInactivitySeconds: rawConfig.timing.user_inactivity_seconds.value,
    hintTierSeconds: rawConfig.timing.hint_tier_seconds.value,
    failedAttemptsToTrigger: rawConfig.timing.failed_attempts_to_trigger.value,
    failedAttemptsPerTier: rawConfig.timing.failed_attempts_per_tier.value,
    loopTriggerCount: rawConfig.timing.loop_trigger_count.value,
  },
  audio: {
    localVaultPhraseHz: rawConfig.audio.local_vault_phrase_hz.value,
    remoteVaultPhraseHz: rawConfig.audio.remote_vault_phrase_hz.value,
    filterToleranceHz: rawConfig.audio.filter_tolerance_hz.value,
  },
} as const;

export const configRanges = {
  audio: {
    localVaultPhraseHz: {
      min: rawConfig.audio.local_vault_phrase_hz.min,
      max: rawConfig.audio.local_vault_phrase_hz.max,
      step: rawConfig.audio.local_vault_phrase_hz.step,
    },
    remoteVaultPhraseHz: {
      min: rawConfig.audio.remote_vault_phrase_hz.min,
      max: rawConfig.audio.remote_vault_phrase_hz.max,
      step: rawConfig.audio.remote_vault_phrase_hz.step,
    },
  },
} as const;
