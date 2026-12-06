import rawWorldData from './world_data.json';

export type MilestoneId =
  | 'PHASE_1_RECYCLE'
  | 'PHASE_1_NETCOMM_UNLOCK'
  | 'PHASE_2_ALIBI_LOGS'
  | 'PHASE_2_SSH_PIVOT'
  | 'PHASE_3_HEX_XOR'
  | 'PHASE_3_AUDIO_SPLIT'
  | 'PHASE_4_INTRUSION_DEFENSE'
  | 'PHASE_4_VERDICT';

export type TimelineSlotId = 'at_0119' | 'at_0155' | 'at_0210' | 'at_0214';
export type CctvScene =
  | 'corridor'
  | 'server_rack'
  | 'airlock'
  | 'rack_empty'
  | 'mercer_cloner'
  | 'rack_amber';

export type ArtifactKind = 'file' | 'log' | 'photo' | 'audio' | 'email' | 'chat' | 'web';

export interface Employee {
  id: string;
  name: string;
  role: string;
  station: string;
  bio: string;
  badge: string;
  portraitSeed: number;
}

export interface Artifact {
  id: string;
  path: string;
  title: string;
  kind: ArtifactKind;
  author: string;
  modified: string;
  size: string;
  body: string;
  stage: 1 | 2 | 3 | 4;
  relevant: boolean;
  hidden?: boolean;
  deleted?: boolean;
  locked?: boolean;
  spoofedAs?: string;
  actualType?: string;
  metadata?: Record<string, string>;
  archiveId?: string;
  frames?: { timestamp: string; scene: CctvScene; caption: string }[];
}

export interface Message {
  id: string;
  sender: string;
  recipient?: string;
  channel?: string;
  subject?: string;
  time: string;
  body: string;
  locked?: boolean;
  linkedArtifactId?: string;
}

export interface TimelineSlot {
  id: TimelineSlotId;
  timestamp: string;
  label: string;
  description: string;
  accepts: string[];
}

export interface VaultArchive {
  id: string;
  path: string;
  title: string;
  summary: string;
  privacy: string;
  memberIds: string[];
}

export interface BiometricProfile {
  employeeId: string;
  fatigueIndex: number;
  compliancePrediction: number;
  voiceStressScore: number;
  keystrokeVariance: number;
  note: string;
}

export interface WorldData {
  employees: Employee[];
  artifacts: Artifact[];
  emails: Message[];
  chats: Message[];
  facilityWiki: {
    title: string;
    introduction: string;
    sections: { heading: string; body: string }[];
  };
  browserHistory: { time: string; entry: string }[];
  shiftRoster: { employeeId: string; shift: string }[];
  endings: Record<'coverup' | 'surgical' | 'scorched', { heading: string; body: string }> & {
    incomplete: { heading: string; body: string; wipedBody: string };
  };
  timelineSlots: TimelineSlot[];
  timelineAlert: { title: string; body: string };
  welcomeNotice: { title: string; body: string };
  milestones: { id: MilestoneId; phase: number; title: string }[];
  hintCards: Record<MilestoneId, [string, string, string]>;
  clueDependencies: { id: string; requires: string[] }[];
  clueRoots: string[];
  vaultArchives: VaultArchive[];
  biometricProfiles: BiometricProfile[];
  intrusion: {
    initialPid: number;
    watchdogPid: number;
    respawnPid: number;
    c2Address: string;
    pressAddress: string;
    relayAddress: string;
  };
  securityAnswers: { pet: string; outpost: string; graduationYear: string };
  accessCredentials: { relay: string; vault: string; xorKey: string };
  audioPhraseParts: { local: string; remote: string };
  gameMetadata: {
    title: string;
    os: string;
    facility: string;
    estimatedMinutes: [number, number];
    clutterRatio: number;
    safeSimulationOnly: boolean;
  };
}

const milestoneIds: MilestoneId[] = [
  'PHASE_1_RECYCLE',
  'PHASE_1_NETCOMM_UNLOCK',
  'PHASE_2_ALIBI_LOGS',
  'PHASE_2_SSH_PIVOT',
  'PHASE_3_HEX_XOR',
  'PHASE_3_AUDIO_SPLIT',
  'PHASE_4_INTRUSION_DEFENSE',
  'PHASE_4_VERDICT',
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function camelizeKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(camelizeKeys);
  if (!isRecord(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, nested]) => [
      key.replace(/_([a-z])/g, (_match, letter: string) => letter.toUpperCase()),
      camelizeKeys(nested),
    ]),
  );
}

function hasStrings(value: unknown, keys: string[]): boolean {
  return isRecord(value) && keys.every((key) => typeof value[key] === 'string');
}

function isEmployee(value: unknown): value is Employee {
  return hasStrings(value, ['id', 'name', 'role', 'station', 'bio', 'badge']) &&
    isRecord(value) && typeof value.portraitSeed === 'number';
}

function isArtifact(value: unknown): value is Artifact {
  if (!hasStrings(value, ['id', 'path', 'title', 'author', 'modified', 'size', 'body'])) return false;
  if (!isRecord(value)) return false;
  const kinds: ArtifactKind[] = ['file', 'log', 'photo', 'audio', 'email', 'chat', 'web'];
  return kinds.some((kind) => kind === value.kind) &&
    [1, 2, 3, 4].some((stage) => stage === value.stage) &&
    typeof value.relevant === 'boolean' &&
    (value.archiveId === undefined || typeof value.archiveId === 'string') &&
    (value.frames === undefined || Array.isArray(value.frames) && value.frames.every((frame) =>
      hasStrings(frame, ['timestamp', 'caption', 'scene']) &&
      isRecord(frame) &&
      ['corridor', 'server_rack', 'airlock', 'rack_empty', 'mercer_cloner', 'rack_amber'].includes(String(frame.scene)),
    )) &&
    (value.metadata === undefined || isRecord(value.metadata) && Object.values(value.metadata).every((item) => typeof item === 'string'));
}

function isMessage(value: unknown): value is Message {
  if (!hasStrings(value, ['id', 'sender', 'time', 'body']) || !isRecord(value)) return false;
  return ['recipient', 'channel', 'subject', 'linkedArtifactId'].every((key) => value[key] === undefined || typeof value[key] === 'string') &&
    (value.locked === undefined || typeof value.locked === 'boolean');
}

function isTimelineSlot(value: unknown): value is TimelineSlot {
  if (!hasStrings(value, ['id', 'timestamp', 'label', 'description']) || !isRecord(value)) return false;
  return ['at_0119', 'at_0155', 'at_0210', 'at_0214'].some((id) => id === value.id) &&
    Array.isArray(value.accepts) && value.accepts.every((item) => typeof item === 'string');
}

function isWorldData(value: unknown): value is WorldData {
  if (!isRecord(value)) return false;
  const employeeRecords = Array.isArray(value.employees) ? value.employees.filter(isEmployee) : [];
  if (
    !Array.isArray(value.employees) || !value.employees.every(isEmployee) ||
    !Array.isArray(value.artifacts) || !value.artifacts.every(isArtifact) ||
    !Array.isArray(value.emails) || !value.emails.every(isMessage) ||
    !Array.isArray(value.chats) || !value.chats.every(isMessage) ||
    !hasStrings(value.facilityWiki, ['title', 'introduction']) || !isRecord(value.facilityWiki) ||
    !Array.isArray(value.facilityWiki.sections) || !value.facilityWiki.sections.every((section) => hasStrings(section, ['heading', 'body'])) ||
    !Array.isArray(value.browserHistory) || !value.browserHistory.every((entry) => hasStrings(entry, ['time', 'entry'])) ||
    !Array.isArray(value.shiftRoster) || !value.shiftRoster.every((entry) =>
      hasStrings(entry, ['employeeId', 'shift']) && employeeRecords.some((employee) => employee.id === entry.employeeId),
    ) ||
    !Array.isArray(value.timelineSlots) || value.timelineSlots.length !== 4 || !value.timelineSlots.every(isTimelineSlot) ||
    !hasStrings(value.timelineAlert, ['title', 'body']) ||
    !hasStrings(value.welcomeNotice, ['title', 'body']) ||
    !Array.isArray(value.milestones) || !value.milestones.every((entry) =>
      isRecord(entry) && milestoneIds.some((id) => id === entry.id) && typeof entry.phase === 'number' && typeof entry.title === 'string',
    ) ||
    !Array.isArray(value.clueDependencies) || !value.clueDependencies.every((entry) =>
      isRecord(entry) && typeof entry.id === 'string' && Array.isArray(entry.requires) && entry.requires.every((item) => typeof item === 'string'),
    ) ||
    !Array.isArray(value.clueRoots) || !value.clueRoots.every((root) => typeof root === 'string') ||
    !Array.isArray(value.vaultArchives) || !value.vaultArchives.every((archive) =>
      hasStrings(archive, ['id', 'path', 'title', 'summary', 'privacy']) &&
      isRecord(archive) && Array.isArray(archive.memberIds) &&
      archive.memberIds.every((memberId) => typeof memberId === 'string'),
    ) ||
    !Array.isArray(value.biometricProfiles) || !value.biometricProfiles.every((profile) =>
      hasStrings(profile, ['employeeId', 'note']) && isRecord(profile) &&
      ['fatigueIndex', 'compliancePrediction', 'voiceStressScore', 'keystrokeVariance'].every((key) => typeof profile[key] === 'number'),
    )
  ) return false;
  const artifactsById = new Map((value.artifacts as Artifact[]).map((artifact) => [artifact.id, artifact]));
  if ((value.timelineSlots as TimelineSlot[]).some((slot) =>
    slot.accepts.some((id) => !artifactsById.has(id) &&
      !(value.emails as Message[]).some((message) => message.id === id) &&
      !(value.chats as Message[]).some((message) => message.id === id)),
  )) return false;
  if ((value.vaultArchives as VaultArchive[]).some((archive) =>
    archive.memberIds.some((memberId) => artifactsById.get(memberId)?.archiveId !== archive.id),
  )) return false;
  const endingIds = ['coverup', 'surgical', 'scorched', 'incomplete'];
  const endings = value.endings;
  if (!isRecord(endings) || Object.keys(endings).length !== endingIds.length ||
    !endingIds.every((id) => hasStrings(endings[id], id === 'incomplete' ? ['heading', 'body', 'wipedBody'] : ['heading', 'body']))) return false;
  const hints = value.hintCards;
  if (!isRecord(hints) || Object.keys(hints).length !== milestoneIds.length) return false;
  if (!milestoneIds.every((id) => {
    const entries = hints[id];
    return Array.isArray(entries) && entries.length === 3 && entries.every((hint: unknown) => typeof hint === 'string');
  })) return false;
  if (!isRecord(value.intrusion) || !isRecord(value.securityAnswers) || !isRecord(value.accessCredentials) ||
    !isRecord(value.audioPhraseParts) || !isRecord(value.gameMetadata)) return false;
  const intrusionValues = value.intrusion;
  const gameInfo = value.gameMetadata;
  return ['initialPid', 'watchdogPid', 'respawnPid'].every((key) => typeof intrusionValues[key] === 'number') &&
    ['c2Address', 'pressAddress', 'relayAddress'].every((key) => typeof intrusionValues[key] === 'string') &&
    hasStrings(value.securityAnswers, ['pet', 'outpost', 'graduationYear']) &&
    hasStrings(value.accessCredentials, ['relay', 'vault', 'xorKey']) &&
    hasStrings(value.audioPhraseParts, ['local', 'remote']) &&
    hasStrings(gameInfo, ['title', 'os', 'facility']) &&
    Array.isArray(gameInfo.estimatedMinutes) && gameInfo.estimatedMinutes.length === 2 &&
    gameInfo.estimatedMinutes.every((minutes) => typeof minutes === 'number') &&
    typeof gameInfo.clutterRatio === 'number' &&
    typeof gameInfo.safeSimulationOnly === 'boolean';
}

const camelizedWorldData = camelizeKeys(rawWorldData);
const rawHintCards = isRecord(camelizedWorldData) ? camelizedWorldData.hintCards : undefined;
const normalizedHints: Record<string, unknown> = {};
if (Array.isArray(rawHintCards)) {
  for (const entry of rawHintCards) {
    if (!isRecord(entry) || typeof entry.milestoneId !== 'string') {
      throw new Error('src/data/world_data.json contains an invalid hint-card entry.');
    }
    const id = milestoneIds.find((milestoneId) => milestoneId === entry.milestoneId);
    if (!id || Object.hasOwn(normalizedHints, id)) {
      throw new Error('src/data/world_data.json contains an unknown or duplicate hint-card milestone.');
    }
    normalizedHints[id] = entry.hints;
  }
}
const convertedWorldData = isRecord(camelizedWorldData)
  ? { ...camelizedWorldData, hintCards: normalizedHints }
  : camelizedWorldData;
if (!isWorldData(convertedWorldData)) {
  throw new Error('src/data/world_data.json does not match the typed world-data schema.');
}

export const worldData = convertedWorldData;
export const employees = worldData.employees;
export const artifacts = worldData.artifacts;
export const emails = worldData.emails;
export const chats = worldData.chats;
export const facilityWiki = worldData.facilityWiki;
export const browserHistory = worldData.browserHistory;
export const shiftRoster = worldData.shiftRoster;
export const endings = worldData.endings;
export const timelineSlots = worldData.timelineSlots;
export const timelineAlert = worldData.timelineAlert;
export const welcomeNotice = worldData.welcomeNotice;
export const milestones = worldData.milestones;
export const hintCards = worldData.hintCards;
export const clueDependencies = worldData.clueDependencies;
export const clueRoots = worldData.clueRoots;
export const vaultArchives = worldData.vaultArchives;
export const biometricProfiles = worldData.biometricProfiles;
export const intrusion = worldData.intrusion;
export const securityAnswers = worldData.securityAnswers;
export const accessCredentials = worldData.accessCredentials;
export const audioPhraseParts = worldData.audioPhraseParts;
export const gameMetadata = worldData.gameMetadata;
