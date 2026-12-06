import assert from 'node:assert/strict';
import { accessCredentials, artifacts, timelineSlots, chats, clueDependencies, clueRoots, employees, emails, audioPhraseParts, gameMetadata, securityAnswers, intrusion, vaultArchives } from '../src/data/worldData';
import configFile from '../data/config.json';
import { config } from '../src/data/tuning';
import worldDataFile from '../src/data/world_data.json';
import { createInitialState, gameReducer } from '../src/gameplay/reducer';
import { executeTerminalCommand } from '../src/gameplay/commands';
import { finalSealUnlocked, hasMismatchedTimelineEvidence, mercerAlibiContradictionVerified, verifiedTimelineCount } from '../src/gameplay/progression';
import type { GameState, TimelineSlotId } from '../src/gameplay/types';

const syntheticEvidence = new Set(['directory_vance', 'vance_mailbox_unlocked', 'decrypted_manifest', 'vault_phrase_complete']);
const sourceArtifacts: Record<string, string> = {
  chat_kepler: 'chat_ops',
  photo_mcmurdo: 'station_photo',
  hr_2018: 'hr_onboarding',
  badge_mercer: 'badge_access',
  hvac_flat: 'hvac_telemetry',
  ups_clone: 'ups_power',
  policy_9_4: 'it_memo',
  badge_3109: 'directory_vance',
  dhcp_relay: 'dhcp_leases',
  auth_repaired: 'auth_dump',
  telemetry_zip_magic: 'telemetry_export',
  xor_key_4b: 'auth_dump',
  local_audio_1450: 'sys_cache_audio',
  remote_audio_2150: 'relay_backup',
  c2_blocked: 'uplink_trace',
  wiper_killed: 'uplink_trace',
  fraud_archive_exfiltrated: 'fraud_archive',
  biometrics_exfiltrated: 'biometric_archive',
  krell_chat_timeline: 'chat_krell',
  vance_camera_timeline: 'cam01',
  mercer_chat_alibi: 'chat_mercer_alibi',
  rack04_cctv: 'cam04_0214',
};
const sourcePrerequisites: Record<string, string[]> = {
  chat_kepler: [],
  photo_mcmurdo: [],
  hr_2018: [],
  badge_mercer: ['mailbox_unlocked'],
  hvac_flat: ['mailbox_unlocked'],
  ups_clone: ['mailbox_unlocked'],
  policy_9_4: ['mailbox_unlocked'],
  badge_3109: ['mailbox_unlocked'],
  dhcp_relay: ['mailbox_unlocked'],
  auth_repaired: ['relay_access'],
  telemetry_zip_magic: ['relay_access'],
  xor_key_4b: ['relay_access'],
  local_audio_1450: ['relay_access'],
  remote_audio_2150: ['relay_access'],
  c2_blocked: ['xor_manifest', 'vault_mounted'],
  wiper_killed: ['c2_blocked', 'vault_mounted'],
  krell_chat_timeline: [],
  vance_camera_timeline: [],
  mercer_chat_alibi: ['mailbox_unlocked'],
  rack04_cctv: [],
  fraud_archive_exfiltrated: ['vault_mounted'],
  biometrics_exfiltrated: ['vault_mounted'],
};

function assertGraphReachable(): void {
  const nodes = new Map(clueDependencies.map((node) => [node.id, node.requires]));
  const known = new Set([...nodes.keys(), ...clueRoots, ...Object.keys(sourceArtifacts)]);
  for (const root of clueRoots) assert(known.has(root), `Unknown clue root: ${root}`);
  for (const [id, requirements] of nodes) {
    for (const requirement of requirements) {
      assert(known.has(requirement), `${id} depends on unregistered clue ${requirement}`);
    }
  }
  for (const [clue, artifactId] of Object.entries(sourceArtifacts)) {
    assert(
      syntheticEvidence.has(artifactId) || artifacts.some((artifact) => artifact.id === artifactId) ||
        emails.some((message) => message.id === artifactId) || chats.some((message) => message.id === artifactId),
      `${clue} has no source evidence: ${artifactId}`,
    );
  }
  const reachable = new Set(clueRoots);
  let changed = true;
  while (changed) {
    changed = false;
    for (const [clue, requirements] of Object.entries(sourcePrerequisites)) {
      if (!reachable.has(clue) && requirements.every((requirement) => reachable.has(requirement))) {
        reachable.add(clue);
        changed = true;
      }
    }
    for (const [id, requirements] of nodes) {
      if (!reachable.has(id) && requirements.every((requirement) => reachable.has(requirement))) {
        reachable.add(id);
        changed = true;
      }
    }
  }
  for (const id of nodes.keys()) assert(reachable.has(id), `Dead-end clue node: ${id}`);
  for (const id of Object.keys(sourceArtifacts)) assert(reachable.has(id), `Unreachable evidence clue: ${id}`);
}

function assertAuthSourcesReachable(): void {
  const artifactText = artifacts.map((artifact) => `${artifact.body} ${artifact.metadata ? Object.values(artifact.metadata).join(' ') : ''}`).join(' ').toLowerCase();
  const messageText = [...emails, ...chats].map((message) => `${message.body} ${message.subject ?? ''}`).join(' ').toLowerCase();
  assert(messageText.includes(securityAnswers.pet.toLowerCase()), 'Current pet answer is not present in the reachable messages.');
  assert(artifactText.includes(securityAnswers.outpost.toLowerCase()), 'Outpost answer is not present in artifact text or metadata.');
  assert(artifactText.includes(securityAnswers.graduationYear), 'Graduation year is not present in artifact text.');
  assert(employees.some((employee) => employee.badge.replace('#', '') === accessCredentials.relay.slice(0, 4)), 'Relay badge prefix is absent from the directory.');
  assert(accessCredentials.vault === `${audioPhraseParts.local}${audioPhraseParts.remote}`, 'The two audio fragments do not form the vault key.');
  assert(artifacts.some((artifact) => artifact.id === 'sys_cache_audio') && artifacts.some((artifact) => artifact.id === 'relay_backup'), 'One or both audio fragments are not stored as artifacts.');
  assert(employees.length === 42, `Expected 42 directory records, found ${employees.length}.`);
  assert(artifacts.filter((artifact) => artifact.hidden).every((artifact) => artifact.path.startsWith('/home/vance/')), 'A hidden file is outside the accessible Vance home directory.');
  assert(artifacts.some((artifact) => artifact.deleted && artifact.id === 'handoff_note'), 'The deleted handoff is not present in the recycle data.');
  const initial = gameReducer(createInitialState(), { type: 'START_INVESTIGATION' });
  const hiddenListing = executeTerminalCommand(initial, 'ls -la').output.join('\n');
  const ordinaryListing = executeTerminalCommand(initial, 'ls').output.join('\n');
  for (const artifact of artifacts.filter((entry) => entry.hidden)) {
    const fileName = artifact.path.split('/').at(-1) ?? artifact.path;
    assert(hiddenListing.includes(fileName), `${fileName} is missing from Act I ls -la output.`);
    assert(!ordinaryListing.includes(fileName), `${fileName} should remain hidden in an ordinary listing.`);
  }
  let recycled = gameReducer(initial, { type: 'RECOVER_HANDOFF' });
  assert(recycled.handoffRecovered && recycled.seenArtifacts.includes('handoff_note'), 'The deleted handoff cannot be recovered from the Act I recycle bin.');
  let hiddenFileState = initial;
  for (const artifact of artifacts.filter((entry) => entry.hidden)) {
    assert(artifact.stage === 1 && !artifact.locked && !artifact.deleted, `Hidden file ${artifact.id} is not available during Act I.`);
    hiddenFileState = gameReducer(hiddenFileState, { type: 'OPEN_ARTIFACT', id: artifact.id });
    assert(hiddenFileState.seenArtifacts.includes(artifact.id), `Hidden file ${artifact.id} is unreachable from the starting desktop.`);
  }
  const actualClutterRatio = artifacts.filter((artifact) => !artifact.relevant).length / artifacts.length;
  assert(Math.abs(gameMetadata.clutterRatio - actualClutterRatio) < Number.EPSILON, 'The recorded clutter ratio is stale.');
  assert(actualClutterRatio >= 0.25 && actualClutterRatio <= 0.45, 'The data clutter ratio is outside the intended investigative range.');
  assert(vaultArchives.every((archive) => artifacts.some((artifact) => artifact.id === (archive.id === 'chronos_fraud_audit' ? 'fraud_archive' : 'biometric_archive'))), 'A vault archive is missing from the virtual file system.');
  for (const slot of timelineSlots) {
    assert(slot.accepts.length > 0, `CaseFile slot ${slot.id} accepts no evidence.`);
    for (const evidenceId of slot.accepts) {
      assert(
        artifacts.some((artifact) => artifact.id === evidenceId) || syntheticEvidence.has(evidenceId) ||
          emails.some((message) => message.id === evidenceId) || chats.some((message) => message.id === evidenceId),
        `Timeline slot ${slot.id} accepts missing evidence ${evidenceId}.`,
      );
    }
  }
  assert(vaultArchives.every((archive) => archive.memberIds.length > 0 && archive.memberIds.every((id) =>
    artifacts.some((artifact) => artifact.id === id && artifact.archiveId === archive.id),
  )), 'An archive has a missing virtual member.');
  const cctvClip = artifacts.find((artifact) => artifact.id === 'cam04_0214');
  assert(cctvClip?.frames?.map((frame) => frame.timestamp).join('|') === '02:13:40|02:14:15|02:14:52', 'The Rack 04 CCTV clip is missing one or more required frames.');
}

function assertConfigSchema(): void {
  const inspect = (value: unknown, path: string): void => {
    if (typeof value !== 'object' || value === null || !('value' in value)) return;
    const tuning = value as { value: number; min: number; max: number; step: number };
    assert(Number.isFinite(tuning.value) && Number.isFinite(tuning.min) && Number.isFinite(tuning.max) && Number.isFinite(tuning.step), `Invalid numeric tuning at ${path}.`);
    assert(tuning.min <= tuning.value && tuning.value <= tuning.max, `Tuning value outside range at ${path}.`);
    assert(tuning.step > 0, `Tuning step must be positive at ${path}.`);
  };
  const visit = (value: unknown, path: string): void => {
    if (typeof value !== 'object' || value === null) return;
    for (const [key, nested] of Object.entries(value)) {
      if (typeof nested === 'object' && nested !== null && 'value' in nested) inspect(nested, `${path}.${key}`);
      else visit(nested, `${path}.${key}`);
    }
  };
  visit(configFile, 'config');
  assert(config.timing.wiperSeconds > config.timing.watchdogStartsAtRemaining, 'The wiper window must allow the watchdog to engage before expiry.');
}

function assertSnakeCaseDataKeys(): void {
  const visit = (value: unknown, path: string): void => {
    if (Array.isArray(value)) {
      value.forEach((entry, index) => visit(entry, `${path}[${index}]`));
      return;
    }
    if (typeof value !== 'object' || value === null) return;
    for (const [key, nested] of Object.entries(value)) {
      assert(/^[a-z][a-z0-9_]*$/.test(key), `Data key is not snake_case: ${path}.${key}`);
      visit(nested, `${path}.${key}`);
    }
  };
  visit(worldDataFile, 'world_data');
  visit(configFile, 'config');
}

function open(state: GameState, id: string): GameState {
  return gameReducer(state, { type: 'OPEN_ARTIFACT', id });
}
function command(state: GameState, commandText: string): GameState {
  return gameReducer(state, { type: 'COMMAND', command: commandText });
}

function buildActThree(): GameState {
  let state = createInitialState();
  state = gameReducer(state, { type: 'START_INVESTIGATION' });
  state = gameReducer(state, { type: 'RECOVER_HANDOFF' });
  state = open(state, 'chat_ops');
  state = open(state, 'station_photo');
  state = open(state, 'hr_onboarding');
  state = gameReducer(state, { type: 'RESET_ANSWERS', answers: ['Kepler', 'McMurdo', '2018'] });
  assert(state.accountUnlocked, 'Act I security reset did not unlock the account.');

  for (const id of ['badge_access', 'hvac_telemetry', 'ups_power', 'printer_spool', 'shuttle_schedule', 'cam01']) state = open(state, id);
  state = open(state, 'it_memo');
  state = open(state, 'directory_vance');
  state = open(state, 'dhcp_leases');
  state = command(state, 'nmap 10.44.8.0/24');
  state = command(state, `ssh vance@${intrusion.relayAddress} ${accessCredentials.relay}`);
  assert(state.sshAuthenticated && state.remoteMounted, 'Relay credentials were not accepted after the Act II evidence chain.');
  state = open(state, 'uplink_trace');
  state = command(state, 'fsck /var/log/auth_dump.corrupt');
  state = open(state, 'telemetry_export');
  state = command(state, 'decode_base64 auth_dump.corrupt');
  state = command(state, `xor_decrypt /tmp/telemetry_export.pdf ${accessCredentials.xorKey}`);
  assert(state.xorDecrypted, 'Repaired authentication evidence did not unlock the manifest.');
  state = open(state, 'sys_cache_audio');
  state = gameReducer(state, { type: 'AUDIO_FILTER', track: 'local', frequency: config.audio.localVaultPhraseHz });
  state = open(state, 'relay_backup');
  state = gameReducer(state, { type: 'AUDIO_FILTER', track: 'remote', frequency: config.audio.remoteVaultPhraseHz });
  assert(state.fullVaultPhraseReady && state.fullVaultPhrase === accessCredentials.vault, 'The two audio filters did not produce the configured vault phrase.');
  assert(state.intrusion.active, 'Decrypting the manifest did not start the live intrusion.');
  state = command(state, `mount /vault ${accessCredentials.vault}`);
  assert(state.vaultMounted, 'The vault did not mount after the audio phrase was recovered.');
  return state;
}

function fillTimeline(state: GameState, withMismatch = false): GameState {
  const choices: Record<TimelineSlotId, string> = {
    at_0119: 'chat_krell',
    at_0155: 'cam01',
    at_0210: 'chat_mercer_alibi',
    at_0214: 'cam04_0214',
  };
  for (const slot of timelineSlots) {
    const evidenceId = withMismatch && slot.id === 'at_0214' ? 'chat_krell' : choices[slot.id];
    if (!withMismatch || slot.id !== 'at_0214') {
      assert(slot.accepts.includes(evidenceId), `${evidenceId} is not valid for ${slot.id}.`);
    }
    state = gameReducer(state, { type: 'OPEN_ARTIFACT', id: evidenceId });
    if (!state.pinnedEvidence.includes(evidenceId)) {
      state = gameReducer(state, { type: 'PIN_EVIDENCE', id: evidenceId });
    }
    state = gameReducer(state, { type: 'SET_TIMELINE_EVIDENCE', slot: slot.id, evidenceId });
  }
  assert(verifiedTimelineCount(state) >= 3, 'Three verified timeline contradictions are not reachable.');
  assert(finalSealUnlocked(state), 'The final verdict seal did not unlock after timeline completion and vault access.');
  if (!withMismatch) assert(mercerAlibiContradictionVerified(state), 'The Mercer chat alibi did not trigger a B4 telemetry contradiction.');
  if (withMismatch) assert(hasMismatchedTimelineEvidence(state), 'The mismatched timeline link was not detected.');
  return state;
}

function assertAllEndingsSolvable(): void {
  let state = fillTimeline(buildActThree());
  state = command(state, `firewall --block ${intrusion.c2Address}`);
  state = command(state, `kill ${state.intrusion.activePid}`);
  assert(state.completedMilestones.includes('PHASE_4_INTRUSION_DEFENSE'), 'Firewall and process control did not complete the defense milestone.');
  state = gameReducer(state, { type: 'SUBMIT_COVERUP' });
  assert(state.ending === 'coverup', 'Corporate cover-up ending is unreachable.');

  state = fillTimeline(buildActThree());
  state = command(state, `firewall --block ${intrusion.c2Address}`);
  state = command(state, `kill ${state.intrusion.activePid}`);
  state = command(state, `scp ${vaultArchives[0].path} press@${intrusion.pressAddress}`);
  assert(state.ending === 'surgical' && state.exfiltratedArchives.length === 1, 'Privacy-preserving whistleblower ending is unreachable.');

  state = fillTimeline(buildActThree());
  state = command(state, `firewall --block ${intrusion.c2Address}`);
  state = command(state, `kill ${state.intrusion.activePid}`);
  state = command(state, `scp ${vaultArchives[1].path} press@${intrusion.pressAddress}`);
  assert(state.ending === 'scorched' && state.exfiltratedArchives.length === 2, 'Biometric-leak ending is unreachable.');

  state = fillTimeline(buildActThree(), true);
  state = command(state, `firewall --block ${intrusion.c2Address}`);
  state = command(state, `kill ${state.intrusion.activePid}`);
  state = gameReducer(state, { type: 'SUBMIT_COVERUP' });
  assert(state.ending === 'incomplete', 'Mismatched-evidence ending is unreachable.');

  state = buildActThree();
  state = gameReducer(state, { type: 'TICK', seconds: config.timing.wiperSeconds });
  assert(state.ending === 'incomplete' && state.intrusion.vaultWiped, 'The vault-wipe ending is unreachable at the configured deadline.');

  state = buildActThree();
  state = { ...state, xorDecrypted: false };
  const liveConnections = executeTerminalCommand(state, 'netstat');
  state = liveConnections.state;
  assert(state.c2AddressDiscovered && liveConnections.output.join('\n').includes(intrusion.c2Address), 'Live netstat does not reveal the C2 address without the decrypted export.');
  state = command(state, `firewall --block ${intrusion.c2Address}`);
  assert(state.intrusion.firewallBlocked, 'The discovered live C2 route cannot be blocked.');

  state = buildActThree();
  const archiveListing = executeTerminalCommand(state, `tar -tzf ${vaultArchives[0].path}`).output.join('\n');
  assert(archiveListing.includes('manifest.txt') && archiveListing.includes('finance/wire_confirmation.txt'), 'The Chronos archive manifest cannot be inspected.');
  state = command(state, `tar -xzf ${vaultArchives[0].path}`);
  assert(state.extractedArchives.includes(vaultArchives[0].id), 'The virtual archive extraction state was not recorded.');
  state = open(state, 'chronos_wire_confirmation');
  assert(state.seenArtifacts.includes('chronos_wire_confirmation'), 'An extracted archive member cannot be opened in Explorer.');

  state = buildActThree();
  state = gameReducer(state, { type: 'TICK', seconds: config.timing.wiperSeconds - config.timing.watchdogStartsAtRemaining });
  state = command(state, `kill ${state.intrusion.activePid}`);
  state = gameReducer(state, { type: 'TICK', seconds: config.timing.watchdogRespawnSeconds });
  assert(state.intrusion.active && state.intrusion.activePid === intrusion.respawnPid, 'The unblocked watchdog does not respawn the wiper.');

  state = buildActThree();
  state = command(state, `kill ${state.intrusion.activePid}`);
  assert(!state.intrusion.active && state.intrusion.watchdogRunning, 'Killing PID 6612 before 95 seconds must activate the watchdog immediately.');
  state = gameReducer(state, { type: 'TICK', seconds: config.timing.watchdogRespawnSeconds });
  assert(state.intrusion.active && state.intrusion.activePid === intrusion.respawnPid, 'The early kill path does not respawn PID 6613.');

  state = fillTimeline(buildActThree());
  state = command(state, `firewall --block ${intrusion.c2Address}`);
  state = command(state, `kill ${state.intrusion.activePid}`);
  state = command(state, `scp ${vaultArchives[0].path} press@${intrusion.pressAddress}`);
  assert(state.ending === 'surgical', 'The whistleblower ending soft-locks when the wiper is stopped before exfiltration.');
}

assertGraphReachable();
assertAuthSourcesReachable();
assertConfigSchema();
assertSnakeCaseDataKeys();
assertAllEndingsSolvable();
console.log(`Clue validation passed: ${clueDependencies.length} dependency nodes, ${timelineSlots.length} timeline slots, 6 ending paths.`);
