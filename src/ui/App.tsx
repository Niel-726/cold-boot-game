import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type FormEvent,
  type Dispatch,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { documentDir, join } from '@tauri-apps/api/path';
import { isTauri } from '@tauri-apps/api/core';
import { writeTextFile } from '@tauri-apps/plugin-fs';
import { artifacts, browserHistory, chats, emails, employees, endings, facilityWiki, hintCards, intrusion, milestones, shiftRoster, timelineSlots, vaultArchives, welcomeNotice, type MilestoneId, type TimelineSlotId } from '../data/worldData';
import { config, configRanges } from '../data/tuning';
import { createSoundEngine } from '../core/soundEngine';
import { drawAudioSpectrum, drawAudioWaveform, drawPortrait, drawRasterPortrait, drawRasterStill, drawSurveillance } from '../core/proceduralArt';
import { clearSavedGame, loadSavedGame, saveGame } from '../core/saveStore';
import { createInitialState, gameReducer } from '../gameplay/reducer';
import { canReadArtifact, filledTimelineCount, finalSealUnlocked, forensicIndependenceRating, verifiedTimelineCount } from '../gameplay/progression';
import type { GameState } from '../gameplay/types';
import { uiCopy } from '../data/uiCopy';
import { tutorialCaseId, tutorialDuration } from '../data/tutorialData';
import FieldManual from '../components/FieldManual';
import TutorialCase from '../components/TutorialCase';
import { AegisMark, AppIcon, AssetGlyph, type AppId } from './icons';
import './desktop.css';

interface DesktopWindow {
  app: AppId;
  x: number;
  y: number;
  width: number;
  height: number;
  z: number;
  minimized: boolean;
}

interface DesktopSettings {
  soundEnabled: boolean;
  volume: number;
  crtEnabled: boolean;
  highContrast: boolean;
  largeText: boolean;
  toggleSound: () => void;
  changeVolume: (volume: number) => void;
  toggleCrt: () => void;
  toggleContrast: () => void;
  toggleLargeText: () => void;
  resetInvestigation: () => void;
}

const appNames: Record<AppId, string> = {
  explorer: uiCopy.app.explorer,
  terminal: uiCopy.app.terminal,
  netcomm: uiCopy.app.netcomm,
  intranet: uiCopy.app.intranet,
  inspectra: uiCopy.app.inspectra,
  monitor: uiCopy.app.monitor,
  casefile: uiCopy.app.casefile,
  recycle: uiCopy.app.recycle,
  settings: uiCopy.desktop.settings,
  manual: 'Field Manual',
};

const desktopApps: AppId[] = ['explorer', 'netcomm', 'intranet', 'inspectra', 'terminal', 'monitor', 'casefile', 'recycle', 'manual'];
const firstLeadApps: Record<MilestoneId, AppId> = {
  PHASE_1_RECYCLE: 'recycle',
  PHASE_1_NETCOMM_UNLOCK: 'intranet',
  PHASE_2_ALIBI_LOGS: 'explorer',
  PHASE_2_SSH_PIVOT: 'terminal',
  PHASE_3_HEX_XOR: 'terminal',
  PHASE_3_AUDIO_SPLIT: 'inspectra',
  PHASE_4_INTRUSION_DEFENSE: 'monitor',
  PHASE_4_VERDICT: 'casefile',
};
const syntheticEvidence: Record<string, string> = {
  directory_vance: 'Employee Directory / Elena Vance',
  vance_mailbox_unlocked: 'NetComm account recovery verified',
  decrypted_manifest: 'Decrypted fraud manifest',
  vault_phrase_complete: 'Combined split vault phrase',
};
const allEvidenceNames = new Map([
  ...artifacts.map((artifact) => [artifact.id, artifact.title] as const),
  ...emails.map((message) => [message.id, message.subject ?? message.id] as const),
  ...chats.map((message) => [message.id, `${message.sender} / ${message.time}`] as const),
  ...Object.entries(syntheticEvidence),
]);

function artifactAvailable(state: GameState, id: string): boolean {
  const artifact = artifacts.find((entry) => entry.id === id);
  // Synthetic evidence (emails, chats, derived clues) has no file gate.
  return artifact ? canReadArtifact(state, artifact) : state.seenArtifacts.includes(id);
}

function formatTime(): string {
  return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date());
}

function formatCopy(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => String(values[key] ?? ''));
}

function rosterEmployee(id: string) {
  const employee = employees.find((entry) => entry.id === id);
  if (!employee) throw new Error(`Unknown shift-roster employee: ${id}`);
  return employee;
}

const assetUrl = (name: string): string => `${import.meta.env.BASE_URL}assets/${name}`;
const portraitAssets: Record<string, string> = {
  'Dr. Elena Vance': assetUrl('portrait_vance.jpg'),
  'Dr. Arthur Mercer': assetUrl('portrait_mercer.jpg'),
  'Tariq Krell': assetUrl('portrait_krell.jpg'),
  'Dr. Imani Okafor': assetUrl('portrait_imani_okafor.jpg'),
  'Jun Park': assetUrl('portrait_jun_park.jpg'),
  'Mara Chen': assetUrl('portrait_mara_chen.jpg'),
  'Sofia Alvarez': assetUrl('portrait_sofia_alvarez.jpg'),
  'Niko Petrov': assetUrl('portrait_niko_petrov.jpg'),
  'Priya Raman': assetUrl('portrait_priya_raman.jpg'),
  'Luca Moretti': assetUrl('portrait_luca_moretti.jpg'),
  'Hana Sato': assetUrl('portrait_hana_sato.jpg'),
  'Omar Haddad': assetUrl('portrait_omar_haddad.jpg'),
  'Greta Lind': assetUrl('portrait_greta_lind.jpg'),
  'Isaac Bell': assetUrl('portrait_isaac_bell.jpg'),
  'Noor Rahman': assetUrl('portrait_noor_rahman.jpg'),
  'Elias Romero': assetUrl('portrait_elias_romero.jpg'),
  'Tess Morgan': assetUrl('portrait_tess_morgan.jpg'),
  'Wei Lin': assetUrl('portrait_wei_lin.jpg'),
  'Anika Bose': assetUrl('portrait_anika_bose.jpg'),
  'Mateo Silva': assetUrl('portrait_mateo_silva.jpg'),
  'Ruth Okoye': assetUrl('portrait_ruth_okoye.jpg'),
  'Caleb Wright': assetUrl('portrait_caleb_wright.jpg'),
  'Yara Haddad': assetUrl('portrait_yara_haddad.jpg'),
  'Milan Kovac': assetUrl('portrait_milan_kovac.jpg'),
  'Zoe Fischer': assetUrl('portrait_zoe_fischer.jpg'),
  'Darius Cole': assetUrl('portrait_darius_cole.jpg'),
  'Linh Tran': assetUrl('portrait_linh_tran.jpg'),
  'Asha Ndlovu': assetUrl('portrait_asha_ndlovu.jpg'),
  'Pavel Novak': assetUrl('portrait_pavel_novak.jpg'),
  'Mina Park': assetUrl('portrait_mina_park.jpg'),
  'Gabriel Costa': assetUrl('portrait_gabriel_costa.jpg'),
  'Eve Sinclair': assetUrl('portrait_eve_sinclair.jpg'),
  'Samira Yusuf': assetUrl('portrait_samira_yusuf.jpg'),
  'Theo Anders': assetUrl('portrait_theo_anders.jpg'),
  'Yuki Tanaka': assetUrl('portrait_yuki_tanaka.jpg'),
  'Amara Mensah': assetUrl('portrait_amara_mensah.jpg'),
  'Rafael Costa': assetUrl('portrait_rafael_costa.jpg'),
  'Nell Brooks': assetUrl('portrait_nell_brooks.jpg'),
  'Kofi Owusu': assetUrl('portrait_kofi_owusu.jpg'),
  'Mira Jovanovic': assetUrl('portrait_mira_jovanovic.jpg'),
  'Ben Adler': assetUrl('portrait_ben_adler.jpg'),
  'Leila Farouk': assetUrl('portrait_leila_farouk.jpg'),
};
const rackFrames = ['cctv_b4_0213.jpg', 'cctv_b4_0214.jpg', 'cctv_b4_0215.jpg'];

function cctvAsset(cameraId: string, frameIndex: number): string {
  if (cameraId === 'cam04_0214') return assetUrl(rackFrames[frameIndex] ?? rackFrames[1]);
  if (cameraId === 'cam02') return assetUrl('cctv_b4_0213.jpg');
  return assetUrl('cctv_corridor_0155.jpg');
}

const cameraFocus: Record<string, { zoom: number; cx: number; cy: number }> = {
  cam02: { zoom: 1.6, cx: 0.45, cy: 0.5 },
  cam03: { zoom: 2.2, cx: 0.72, cy: 0.52 },
};

function ArtCanvas({ employeeName, seed }: { employeeName: string; seed: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const asset = portraitAssets[employeeName];
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fallback = () => drawPortrait(canvas, employeeName, seed);
    if (!asset) { fallback(); return; }
    let cancelled = false;
    const image = new Image();
    image.onload = () => { if (!cancelled) drawRasterPortrait(canvas, image, employeeName); };
    image.onerror = () => { if (!cancelled) fallback(); };
    image.src = asset;
    return () => { cancelled = true; };
  }, [asset, employeeName, seed]);
  return <canvas aria-label={formatCopy(uiCopy.accessibility.employeePortrait, { name: employeeName })} className="portrait-canvas" height={120} ref={canvasRef} width={96} />;
}

function CameraCanvas({ timestamp, scene = 'corridor', asset, focus }: { timestamp: string; scene?: 'corridor' | 'server_rack' | 'airlock' | 'rack_empty' | 'mercer_cloner' | 'rack_amber'; asset?: string; focus?: { zoom: number; cx: number; cy: number } }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const fallback = () => drawSurveillance(canvas, scene, config.seed, timestamp);
    if (!asset) { fallback(); return; }
    let cancelled = false;
    const image = new Image();
    image.onload = () => { if (!cancelled) drawRasterStill(canvas, image, scene, timestamp, focus); };
    image.onerror = () => { if (!cancelled) fallback(); };
    image.src = asset;
    return () => { cancelled = true; };
  }, [asset, scene, timestamp, focus]);
  return <canvas aria-label={formatCopy(uiCopy.accessibility.cctvStill, { timestamp })} className="cctv-canvas" height={270} ref={canvasRef} width={480} />;
}

function AudioOscilloscope({
  sound,
  active,
  frequency,
  target,
}: {
  sound: ReturnType<typeof createSoundEngine>;
  active: boolean;
  frequency: number;
  target: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const waveRef = useRef<HTMLCanvasElement>(null);
  const clarity = Math.max(0, 1 - Math.abs(frequency - target) / 700);
  useEffect(() => {
    const canvas = canvasRef.current;
    const wave = waveRef.current;
    if (!canvas || !wave) return;
    let frame = 0;
    const render = () => {
      const measured = sound.getSpectrum();
      const live = active && measured.some((value) => value > 0);
      const spectrum = live
        ? measured
        : Uint8Array.from({ length: 64 }, (_value, index) => Math.round(
          clarity * 220 * (0.25 + 0.75 * Math.abs(Math.sin(index * 0.39 + frequency / 190))),
        ));
      const waveform = live
        ? sound.getWaveform()
        : Uint8Array.from({ length: 128 }, (_value, index) => Math.round(
          128 + Math.sin(index * 0.42 + frequency / 80) * 110 * clarity,
        ));
      drawAudioSpectrum(canvas, spectrum, clarity);
      drawAudioWaveform(wave, waveform, clarity, frequency, target);
      frame = window.requestAnimationFrame(render);
    };
    render();
    return () => window.cancelAnimationFrame(frame);
  }, [sound, active, clarity, frequency, target]);
  return (
    <div className="signal-visualizer">
      <canvas aria-label={`FFT waveform at ${frequency} Hz, target ${target} Hz`} className="waveform-canvas" height={96} ref={waveRef} width={480} />
      <canvas aria-label={`${uiCopy.inspectra.signalClarity}: ${Math.round(clarity * 100)} percent`} className="spectrum-canvas" height={96} ref={canvasRef} width={480} />
      <label>{uiCopy.inspectra.signalClarity}: {Math.round(clarity * 100)}%<progress max="100" value={Math.round(clarity * 100)} /></label>
    </div>
  );
}

function AppWindow({
  windowInfo,
  state,
  dispatch,
  focus,
  minimize,
  close,
  sound,
  settings,
  positionChange,
  onOpenAttachment,
  requestedArtifactId,
  consumeAttachmentRequest,
  onOpenManual,
}: {
  windowInfo: DesktopWindow;
  state: GameState;
  dispatch: Dispatch<Parameters<typeof gameReducer>[1]>;
  focus: () => void;
  minimize: () => void;
  close: () => void;
  sound: ReturnType<typeof createSoundEngine>;
  settings: DesktopSettings;
  positionChange: (x: number, y: number) => void;
  onOpenAttachment: (id: string) => void;
  requestedArtifactId: string | null;
  consumeAttachmentRequest: () => void;
  onOpenManual: () => void;
}) {
  const drag = useRef<{
    x: number;
    y: number;
    originX: number;
    originY: number;
    clientX: number;
    clientY: number;
    frame: number | null;
  } | null>(null);
  const [offset, setOffset] = useState({ x: windowInfo.x, y: windowInfo.y });
  const sectionRef = useRef<HTMLElement>(null);
  useEffect(() => setOffset({ x: windowInfo.x, y: windowInfo.y }), [windowInfo.x, windowInfo.y]);
  const title = appNames[windowInfo.app];

  function getDragPosition(active: NonNullable<typeof drag.current>) {
    const desktopBounds = sectionRef.current?.parentElement?.getBoundingClientRect();
    const windowBounds = sectionRef.current?.getBoundingClientRect();
    const maxX = Math.max(0, (desktopBounds?.width ?? window.innerWidth) - (windowBounds?.width ?? windowInfo.width));
    const minY = 40;
    const maxY = Math.max(minY, (desktopBounds?.height ?? window.innerHeight) - 45 - (windowBounds?.height ?? windowInfo.height));
    return {
      x: Math.min(maxX, Math.max(0, active.originX + active.clientX - active.x)),
      y: Math.min(maxY, Math.max(minY, active.originY + active.clientY - active.y)),
    };
  }

  function onHeaderDown(event: ReactPointerEvent<HTMLElement>) {
    if ((event.target as HTMLElement).closest('button')) return;
    focus();
    drag.current = {
      x: event.clientX,
      y: event.clientY,
      originX: offset.x,
      originY: offset.y,
      clientX: event.clientX,
      clientY: event.clientY,
      frame: null,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function onHeaderMove(event: ReactPointerEvent<HTMLElement>) {
    const active = drag.current;
    if (!active) return;
    active.clientX = event.clientX;
    active.clientY = event.clientY;
    if (active.frame !== null) return;
    active.frame = window.requestAnimationFrame(() => {
      const current = drag.current;
      if (!current) return;
      current.frame = null;
      setOffset(getDragPosition(current));
    });
  }
  function finishDrag(event: ReactPointerEvent<HTMLElement>) {
    const active = drag.current;
    if (!active) return;
    active.clientX = event.clientX;
    active.clientY = event.clientY;
    if (active.frame !== null) window.cancelAnimationFrame(active.frame);
    const position = getDragPosition(active);
    drag.current = null;
    setOffset(position);
    positionChange(position.x, position.y);
  }

  if (windowInfo.minimized) return null;
  return (
    <section
      aria-label={`${title} window`}
      className="app-window"
      ref={sectionRef}
      onPointerDown={focus}
      style={{ left: offset.x, top: offset.y, zIndex: windowInfo.z, width: windowInfo.width, height: windowInfo.height }}
    >
      <header
        className="window-titlebar"
        onPointerDown={onHeaderDown}
        onPointerMove={onHeaderMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
      >
        <span className="window-title">
          <AppIcon app={windowInfo.app} size={18} />
          {title}
        </span>
        <span className="window-controls">
          <button aria-label={`${uiCopy.window.minimize} ${title}`} onClick={minimize} type="button">{uiCopy.window.minimizeControl}</button>
          <button aria-label={`${uiCopy.window.close} ${title}`} onClick={close} type="button">{uiCopy.window.closeControl}</button>
        </span>
      </header>
      <div className="window-content">
        <AppContent app={windowInfo.app} state={state} dispatch={dispatch} sound={sound} settings={settings} onOpenAttachment={onOpenAttachment} requestedArtifactId={requestedArtifactId} consumeAttachmentRequest={consumeAttachmentRequest} onOpenManual={onOpenManual} />
      </div>
    </section>
  );
}

function Settings({ settings }: { settings: DesktopSettings }) {
  const [confirmReset, setConfirmReset] = useState(false);
  return (
    <div className="app-pane settings-app">
      <p className="pane-intro">{uiCopy.settings.title}</p>
      <p className="quiet">{uiCopy.settings.description}</p>
      <section className="settings-section">
        <h2>{uiCopy.settings.sound}</h2>
        <button aria-pressed={!settings.soundEnabled} className="button" onClick={settings.toggleSound} type="button">
          {settings.soundEnabled ? uiCopy.desktop.muteAudio : uiCopy.desktop.unmuteAudio}
        </button>
        <label className="settings-range">
          <span>{uiCopy.settings.volume}: {Math.round(settings.volume * 100)}%</span>
          <input aria-label={uiCopy.settings.volume} max="1" min="0" onChange={(event) => settings.changeVolume(Number(event.target.value))} step="0.05" type="range" value={settings.volume} />
        </label>
      </section>
      <section className="settings-section">
        <h2>Display and accessibility</h2>
        <label className="settings-toggle"><input checked={settings.crtEnabled} onChange={settings.toggleCrt} type="checkbox" />{uiCopy.settings.crt}</label>
        <label className="settings-toggle"><input checked={settings.highContrast} onChange={settings.toggleContrast} type="checkbox" />{uiCopy.settings.contrast}</label>
        <label className="settings-toggle"><input checked={settings.largeText} onChange={settings.toggleLargeText} type="checkbox" />{uiCopy.settings.largeText}</label>
      </section>
      <section className="settings-section">
        <h2>{uiCopy.settings.investigation}</h2>
        <p className="quiet">{uiCopy.settings.resetHint}</p>
        <button
          className={confirmReset ? 'button button-danger' : 'button'}
          onClick={() => { if (confirmReset) settings.resetInvestigation(); else setConfirmReset(true); }}
          type="button"
        >
          {confirmReset ? uiCopy.settings.resetConfirm : uiCopy.settings.reset}
        </button>
      </section>
    </div>
  );
}

function AppContent({
  app,
  state,
  dispatch,
  sound,
  settings,
  onOpenAttachment,
  requestedArtifactId,
  consumeAttachmentRequest,
  onOpenManual,
}: {
  app: AppId;
  state: GameState;
  dispatch: Dispatch<Parameters<typeof gameReducer>[1]>;
  sound: ReturnType<typeof createSoundEngine>;
  settings: DesktopSettings;
  onOpenAttachment: (id: string) => void;
  requestedArtifactId: string | null;
  consumeAttachmentRequest: () => void;
  onOpenManual: () => void;
}) {
  switch (app) {
    case 'explorer':
      return <Explorer state={state} dispatch={dispatch} requestedArtifactId={requestedArtifactId} consumeAttachmentRequest={consumeAttachmentRequest} />;
    case 'recycle':
      return <Explorer initialRecycle state={state} dispatch={dispatch} />;
    case 'terminal':
      return <Terminal state={state} dispatch={dispatch} onOpenManual={onOpenManual} />;
    case 'netcomm':
      return <NetComm state={state} dispatch={dispatch} onOpenAttachment={onOpenAttachment} />;
    case 'intranet':
      return <Intranet state={state} dispatch={dispatch} />;
    case 'inspectra':
      return <Inspectra state={state} dispatch={dispatch} sound={sound} />;
    case 'monitor':
      return <TaskMonitor state={state} dispatch={dispatch} />;
    case 'casefile':
      return <CaseFile state={state} dispatch={dispatch} />;
    case 'settings':
      return <Settings settings={settings} />;
    case 'manual':
      return <FieldManual />;
  }
}

function EvidenceActions({ id, state, dispatch }: { id: string; state: GameState; dispatch: Dispatch<Parameters<typeof gameReducer>[1]> }) {
  const pinned = state.pinnedEvidence.includes(id);
  return (
    <button className={pinned ? 'button button-muted' : 'button'} onClick={() => dispatch({ type: 'PIN_EVIDENCE', id })} type="button">
      {pinned ? uiCopy.explorer.pinned : uiCopy.explorer.pin}
    </button>
  );
}

function FileViewer({
  artifact,
  archive,
  members,
  state,
  dispatch,
  onClose,
}: {
  artifact: (typeof artifacts)[number];
  archive?: (typeof vaultArchives)[number];
  members: (typeof artifacts)[number][];
  state: GameState;
  dispatch: Dispatch<Parameters<typeof gameReducer>[1]>;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    return () => { if (dialog.open) dialog.close(); };
  }, []);

  return (
    <dialog
      aria-labelledby="file-viewer-title"
      className="file-viewer-dialog"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      ref={dialogRef}
    >
      <header className="file-viewer-header">
        <div><p className="eyebrow">{uiCopy.explorer.metadata}</p><h2 id="file-viewer-title">{artifact.title}</h2></div>
        <button autoFocus aria-label={uiCopy.explorer.viewerClose} className="button" onClick={onClose} type="button">{uiCopy.explorer.viewerClose}</button>
      </header>
      <dl className="metadata-grid">
        <dt>{uiCopy.explorer.path}</dt><dd>{artifact.path}</dd>
        <dt>{uiCopy.explorer.author}</dt><dd>{artifact.author}</dd>
        <dt>{uiCopy.explorer.modified}</dt><dd>{artifact.modified}</dd>
        <dt>{uiCopy.explorer.size}</dt><dd>{artifact.size}</dd>
        <dt>{uiCopy.explorer.type}</dt><dd>{artifact.actualType ?? artifact.kind}</dd>
      </dl>
      <pre className="file-viewer-body">{artifact.body || uiCopy.explorer.viewerEmpty}</pre>
      <div className="button-row"><EvidenceActions id={artifact.id} state={state} dispatch={dispatch} /></div>
      {artifact.kind === 'audio' && <p className="quiet">{uiCopy.explorer.audioHint}</p>}
      {archive && (
        <section className="file-viewer-manifest">
          <h3>{uiCopy.explorer.archivePreview}</h3>
          <p>{archive.summary}</p>
          <ul>{members.map((member) => <li key={member.id}>{member.path.slice(`/tmp/${archive.id}/`.length)} / {member.size}</li>)}</ul>
          <p>{archive.privacy}</p>
        </section>
      )}
    </dialog>
  );
}

function Explorer({
  state,
  dispatch,
  initialRecycle = false,
  requestedArtifactId = null,
  consumeAttachmentRequest,
}: {
  state: GameState;
  dispatch: Dispatch<Parameters<typeof gameReducer>[1]>;
  initialRecycle?: boolean;
  requestedArtifactId?: string | null;
  consumeAttachmentRequest?: () => void;
}) {
  const [directory, setDirectory] = useState('/home/vance');
  const [query, setQuery] = useState('');
  const [showHidden, setShowHidden] = useState(false);
  const [recycle, setRecycle] = useState(initialRecycle);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [openedArtifactId, setOpenedArtifactId] = useState<string | null>(null);
  const selected = artifacts.find((artifact) => artifact.id === selectedId);
  const selectedArchive = vaultArchives.find((archive) => archive.path === selected?.path);
  const archiveMembers = selectedArchive?.memberIds
    .map((id) => artifacts.find((artifact) => artifact.id === id))
    .filter((artifact): artifact is (typeof artifacts)[number] => artifact !== undefined) ?? [];
  const openedArtifact = artifacts.find((artifact) => artifact.id === openedArtifactId);
  const openedArchive = vaultArchives.find((archive) => archive.path === openedArtifact?.path);
  const openedMembers = openedArchive?.memberIds
    .map((id) => artifacts.find((artifact) => artifact.id === id))
    .filter((artifact): artifact is (typeof artifacts)[number] => artifact !== undefined) ?? [];
  const directories = ['/home/vance', '/home/shared', '/var/log', '/tmp', '/relay', '/vault'];
  useEffect(() => {
    if (!requestedArtifactId) return;
    const artifact = artifacts.find((entry) => entry.id === requestedArtifactId);
    if (!artifact) throw new Error(`Unknown NetComm attachment: ${requestedArtifactId}`);
    if (!artifactAvailable(state, artifact.id) || artifact.deleted) {
      throw new Error(`NetComm attachment is not available in Explorer: ${artifact.path}`);
    }
    setDirectory(artifact.path.slice(0, artifact.path.lastIndexOf('/')));
    setShowHidden(Boolean(artifact.hidden));
    setRecycle(false);
    setSelectedId(artifact.id);
    setOpenedArtifactId(artifact.id);
    dispatch({ type: 'OPEN_ARTIFACT', id: artifact.id });
    consumeAttachmentRequest?.();
  }, [requestedArtifactId, state, dispatch, consumeAttachmentRequest]);
  function openArtifact(artifact: (typeof artifacts)[number]) {
    if (!artifactAvailable(state, artifact.id) || artifact.deleted) return;
    dispatch({ type: 'OPEN_ARTIFACT', id: artifact.id });
    if (vaultArchives.some((archive) => archive.path === artifact.path)) setSelectedId(artifact.id);
    setOpenedArtifactId(artifact.id);
  }
  const entries = artifacts.filter((artifact) => {
    if (recycle) return artifact.deleted && !state.handoffRecovered;
    if (artifact.path.slice(0, artifact.path.lastIndexOf('/')) !== directory) return false;
    if (artifact.hidden && !showHidden) return false;
    if (artifact.deleted && !state.handoffRecovered) return false;
    if (artifact.archiveId && !state.extractedArchives.includes(artifact.archiveId)) return false;
    if (state.intrusion.tempPurged && artifact.path.startsWith('/tmp/') && !state.seenArtifacts.includes(artifact.id)) return false;
    if (query && !`${artifact.title} ${artifact.path}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });
  return (
    <div className="explorer-layout">
      <aside className="side-nav">
        <strong>{uiCopy.explorer.virtualFilesystem}</strong>
        {directories.map((path) => (
          <button className={directory === path && !recycle ? 'nav-item selected' : 'nav-item'} disabled={path === '/vault' && !state.vaultMounted || path === '/relay' && !state.remoteMounted} key={path} onClick={() => { setDirectory(path); setRecycle(false); setSelectedId(null); }} type="button">
            <AssetGlyph kind={path === '/relay' ? 'network' : 'folder'} size={15} />{path}
          </button>
        ))}
        <button className={recycle ? 'nav-item selected' : 'nav-item'} onClick={() => { setRecycle(true); setSelectedId(null); }} type="button">
          {uiCopy.explorer.recycle}
        </button>
      </aside>
      <section className="file-browser">
        <div className="toolbar">
          <span className="path-label">{recycle ? '/.recycle-bin' : directory}</span>
          <input aria-label={uiCopy.explorer.search} onChange={(event) => setQuery(event.target.value)} placeholder={uiCopy.explorer.searchPlaceholder} value={query} />
          <label className="checkbox-label">
            <input checked={showHidden} onChange={(event) => setShowHidden(event.target.checked)} type="checkbox" />
            {uiCopy.explorer.showHidden}
          </label>
        </div>
        <div className="file-list">
          {entries.length === 0 && <p className="quiet">{uiCopy.explorer.empty}</p>}
          {entries.map((artifact) => {
            const locked = !artifactAvailable(state, artifact.id);
            return (
              <button className={`file-row${selectedId === artifact.id ? ' selected' : ''}${locked ? ' locked' : ''}`} key={artifact.id} onClick={() => setSelectedId(artifact.id)} onDoubleClick={() => openArtifact(artifact)} type="button">
                <span className="file-mark"><AssetGlyph kind={artifact.id === 'auth_dump' ? 'corrupt' : artifact.spoofedAs ? 'hex' : artifact.kind === 'photo' ? 'image' : artifact.kind === 'audio' ? 'audio' : 'file'} size={20} /></span>
                <span className="file-name">{artifact.title}{artifact.hidden ? uiCopy.explorer.hiddenTag : ''}{locked ? uiCopy.explorer.lockedTag : ''}</span>
                <span className="file-size">{artifact.size}</span>
              </button>
            );
          })}
        </div>
        <aside className="metadata-pane">
          {selected ? (
            <>
              <h3>{selected.title}</h3>
              <dl className="metadata-grid">
                <dt>{uiCopy.explorer.path}</dt><dd>{selected.path}</dd>
                <dt>{uiCopy.explorer.author}</dt><dd>{selected.author}</dd>
                <dt>{uiCopy.explorer.modified}</dt><dd>{selected.modified}</dd>
                <dt>{uiCopy.explorer.size}</dt><dd>{selected.size}</dd>
                <dt>{uiCopy.explorer.type}</dt><dd>{selected.actualType ?? selected.kind}</dd>
              </dl>
              {selected.deleted && !state.handoffRecovered ? (
                <button className="button button-primary" onClick={() => dispatch({ type: 'RECOVER_HANDOFF' })} type="button">{uiCopy.explorer.recover}</button>
              ) : (
                <div className="button-row">
                  <button className="button" disabled={!artifactAvailable(state, selected.id)} onClick={() => openArtifact(selected)} type="button">{uiCopy.explorer.open}</button>
                  <EvidenceActions id={selected.id} state={state} dispatch={dispatch} />
                </div>
              )}
              {selected.body && <p className="metadata-preview">{selected.body}</p>}
              {selectedArchive && (
                <section className="archive-preview">
                  <p className="eyebrow">{uiCopy.explorer.archivePreview}</p>
                  {!state.vaultMounted ? <p>{uiCopy.explorer.archiveUnavailable}</p> : <>
                    <p>{selectedArchive.summary}</p>
                    <ul>{archiveMembers.map((member) => <li key={member.id}>{member.path.slice(`/tmp/${selectedArchive.id}/`.length)} / {member.size}</li>)}</ul>
                    <p>{selectedArchive.privacy}</p>
                    <p className="quiet">{uiCopy.explorer.extractHint}</p>
                  </>}
                </section>
              )}
            </>
          ) : <p className="quiet">{uiCopy.explorer.title}</p>}
        </aside>
      </section>
      {openedArtifact && <FileViewer artifact={openedArtifact} archive={openedArchive} members={openedMembers} state={state} dispatch={dispatch} onClose={() => setOpenedArtifactId(null)} />}
    </div>
  );
}

function Terminal({ state, dispatch, onOpenManual }: { state: GameState; dispatch: Dispatch<Parameters<typeof gameReducer>[1]>; onOpenManual: () => void }) {
  const [command, setCommand] = useState('');
  const [historyIndex, setHistoryIndex] = useState<number | null>(null);
  const outputRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const output = outputRef.current;
    if (output) output.scrollTo({ top: output.scrollHeight });
  }, [state.terminalOutput]);
  function run(event: FormEvent) {
    event.preventDefault();
    if (!command.trim()) return;
    if (command.trim().toLowerCase() === 'manual') {
      onOpenManual();
      setCommand('');
      return;
    }
    dispatch({ type: 'COMMAND', command });
    setCommand('');
    setHistoryIndex(null);
  }
  function history(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const list = state.terminalHistory;
    if (!list.length) return;
    const index = historyIndex === null ? list.length - 1 : Math.max(0, Math.min(list.length - 1, historyIndex + (event.key === 'ArrowUp' ? -1 : 1)));
    setHistoryIndex(index);
    setCommand(list[index] ?? '');
  }
  function keys(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Tab') {
      history(event);
      return;
    }
    event.preventDefault();
    const tokens = command.split(/\s+/);
    const partial = tokens.at(-1) ?? '';
    if (tokens.length <= 1) {
      const verbs = ['help', 'hint', 'ls', 'cd', 'cat', 'grep', 'nmap', 'ssh', 'exit', 'fsck', 'decode_base64', 'xor_decrypt', 'mount', 'firewall', 'ps', 'kill', 'throttle', 'netstat', 'tar', 'scp', 'hexview'];
      const matches = verbs.filter((verb) => verb.startsWith(partial));
      if (matches.length === 1) setCommand(`${matches[0]} `);
      return;
    }
    const paths = [...new Set([
      ...artifacts.map((artifact) => artifact.path),
      ...artifacts.map((artifact) => artifact.path.slice(0, artifact.path.lastIndexOf('/')) || '/'),
      '/home/vance', '/home/shared', '/tmp', '/var/log', '/relay', '/vault',
    ])].filter((path) => path.startsWith(partial));
    if (paths.length === 1) {
      tokens[tokens.length - 1] = paths[0];
      setCommand(`${tokens.join(' ')}${paths[0].endsWith('/') ? '' : ' '}`);
    }
  }
  return (
    <div className="terminal-app">
      <div className="terminal-status"><span>{uiCopy.terminal.status}</span><span>{state.terminalCwd}</span></div>
      <div aria-live="polite" className="terminal-output" ref={outputRef}>
        {state.terminalOutput.map((line, index) => <pre key={`${index}-${line}`}>{line}</pre>)}
      </div>
      <form className="terminal-form" onSubmit={run}>
        <label htmlFor="terminal-command">{uiCopy.terminal.prompt}&gt;</label>
        <input autoComplete="off" id="terminal-command" onChange={(event) => setCommand(event.target.value)} onKeyDown={keys} placeholder={uiCopy.terminal.placeholder} value={command} />
        <button className="button button-primary" type="submit">{uiCopy.terminal.run}</button>
      </form>
      <p className="quiet">{uiCopy.terminal.safe} {uiCopy.terminal.history} {uiCopy.terminal.tab}</p>
    </div>
  );
}

function NetComm({
  state,
  dispatch,
  onOpenAttachment,
}: {
  state: GameState;
  dispatch: Dispatch<Parameters<typeof gameReducer>[1]>;
  onOpenAttachment: (id: string) => void;
}) {
  const [tab, setTab] = useState<'email' | 'chat'>('email');
  const [search, setSearch] = useState('');
  const [sender, setSender] = useState('');
  const messages = tab === 'email' ? emails : chats;
  const filtered = messages.filter((message) => {
    const locked = Boolean(message.locked && !state.accountUnlocked);
    return !locked &&
      (!sender || message.sender === sender) &&
      `${message.sender} ${message.subject ?? ''} ${message.body} ${message.channel ?? ''}`.toLowerCase().includes(search.toLowerCase());
  });
  const senders = [...new Set(messages.map((message) => message.sender))];
  return (
    <div className="app-pane">
      <p className="pane-intro">{uiCopy.netcomm.title}</p>
      {!state.accountUnlocked && <p className="locked-notice">{uiCopy.netcomm.inboxLocked}</p>}
      <div className="toolbar">
        <div className="tab-row">
          <button className={tab === 'email' ? 'tab selected' : 'tab'} onClick={() => setTab('email')} type="button">{uiCopy.netcomm.email}</button>
          <button className={tab === 'chat' ? 'tab selected' : 'tab'} onClick={() => setTab('chat')} type="button">{uiCopy.netcomm.chat}</button>
        </div>
        <label className="keyword-filter"><span>{uiCopy.netcomm.keywordFilter}</span><input aria-label={uiCopy.netcomm.keywordFilter} onChange={(event) => setSearch(event.target.value)} placeholder={uiCopy.netcomm.search} value={search} /></label>
        <select aria-label={uiCopy.netcomm.allSenders} onChange={(event) => setSender(event.target.value)} value={sender}>
          <option value="">{uiCopy.netcomm.allSenders}</option>
          {senders.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>
      </div>
      <div className="message-list">
        {filtered.map((message) => (
          <article className="message-card" key={message.id}>
            <header><strong>{message.subject ?? message.channel}</strong><time>{message.time}</time></header>
            <p className="message-byline">{message.sender}{message.recipient ? `${uiCopy.netcomm.recipientSeparator}${message.recipient}` : ''}</p>
            <p>{message.body}</p>
            {message.linkedArtifactId && (
              <button className="button" onClick={() => { dispatch({ type: 'OPEN_ARTIFACT', id: message.linkedArtifactId! }); onOpenAttachment(message.linkedArtifactId!); }} type="button">
                {uiCopy.netcomm.attachment}: {allEvidenceNames.get(message.linkedArtifactId)}
              </button>
            )}
            <EvidenceActions id={message.id} state={state} dispatch={dispatch} />
          </article>
        ))}
        {!filtered.length && <p className="quiet">{uiCopy.netcomm.noMatches}</p>}
      </div>
    </div>
  );
}

function Intranet({ state, dispatch }: { state: GameState; dispatch: Dispatch<Parameters<typeof gameReducer>[1]> }) {
  const [tab, setTab] = useState<'wiki' | 'directory' | 'roster' | 'history' | 'portal'>('wiki');
  const [employeeQuery, setEmployeeQuery] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState(employees[0]);
  const [answers, setAnswers] = useState<[string, string, string]>(['', '', '']);
  const tabs: [typeof tab, string][] = [
    ['wiki', uiCopy.intranet.wiki], ['directory', uiCopy.intranet.directory],
    ['roster', uiCopy.intranet.roster], ['history', uiCopy.intranet.history], ['portal', uiCopy.intranet.portal],
  ];
  const visibleEmployees = employees.filter((person) => `${person.name} ${person.role} ${person.badge}`.toLowerCase().includes(employeeQuery.toLowerCase()));
  return (
    <div className="app-pane">
      <div className="tab-row intranet-tabs">{tabs.map(([id, title]) => <button className={tab === id ? 'tab selected' : 'tab'} key={id} onClick={() => { setTab(id); if (id === 'wiki') dispatch({ type: 'OPEN_ARTIFACT', id: 'it_memo' }); }} type="button">{title}</button>)}</div>
      {tab === 'wiki' && (
        <article className="document-card">
          <p className="eyebrow">{uiCopy.intranet.wikiCache}</p>
          <h2>{facilityWiki.title}</h2>
          <p>{facilityWiki.introduction}</p>
          {facilityWiki.sections.map((section) => <section key={section.heading}><h3>{section.heading}</h3><p>{section.body}</p></section>)}
          <EvidenceActions id="it_memo" state={state} dispatch={dispatch} />
        </article>
      )}
      {tab === 'directory' && (
        <div className="directory-view">
          <div className="directory-list">
            <input aria-label={uiCopy.accessibility.employeeSearch} onChange={(event) => setEmployeeQuery(event.target.value)} placeholder={uiCopy.accessibility.employeeSearchPlaceholder} value={employeeQuery} />
            {visibleEmployees.map((person) => <button className={selectedEmployee.id === person.id ? 'directory-row selected' : 'directory-row'} key={person.id} onClick={() => { setSelectedEmployee(person); if (person.name === 'Dr. Elena Vance') dispatch({ type: 'OPEN_ARTIFACT', id: 'directory_vance' }); }} type="button">{person.badge} / {person.name}</button>)}
          </div>
          <article className="employee-card">
            <ArtCanvas employeeName={selectedEmployee.name} seed={selectedEmployee.portraitSeed} />
            <div><p className="eyebrow">PERSONNEL RECORD / {selectedEmployee.badge}</p><h2>{selectedEmployee.name}</h2><p>{selectedEmployee.role}</p><p>{selectedEmployee.station}</p><p>{selectedEmployee.bio}</p></div>
            <button className="button" disabled={selectedEmployee.name !== 'Dr. Elena Vance'} onClick={() => dispatch({ type: 'PIN_EVIDENCE', id: 'directory_vance' })} type="button">{state.pinnedEvidence.includes('directory_vance') ? uiCopy.explorer.pinned : uiCopy.explorer.pin}</button>
          </article>
        </div>
      )}
      {tab === 'roster' && (
        <div className="table-scroll"><table><thead><tr><th>{uiCopy.intranet.employeeColumn}</th><th>{uiCopy.intranet.assignmentColumn}</th><th>{uiCopy.intranet.shiftColumn}</th></tr></thead><tbody>
        {shiftRoster.map((entry) => { const person = rosterEmployee(entry.employeeId); return <tr key={person.id}><td>{person.name}</td><td>{person.station}</td><td>{entry.shift}</td></tr>; })}
        </tbody></table><EvidenceActions id="roster" state={state} dispatch={dispatch} /></div>
      )}
      {tab === 'history' && (
        <div className="document-card"><p className="eyebrow">{uiCopy.intranet.historyCache}</p><ul className="record-list">{browserHistory.map((entry) => <li key={entry.time}>{entry.time} — {entry.entry}</li>)}</ul><p>{uiCopy.intranet.historyDisclaimer}</p></div>
      )}
      {tab === 'portal' && (
        <form className="portal-form" onSubmit={(event) => { event.preventDefault(); dispatch({ type: 'RESET_ANSWERS', answers }); }}>
          <p className="eyebrow">{uiCopy.intranet.selfService}</p>
          <h2>{uiCopy.intranet.identityChallenge}</h2>
          <p>{uiCopy.intranet.identityPrompt}</p>
          <label>{uiCopy.intranet.pet}<input onChange={(event) => setAnswers([event.target.value, answers[1], answers[2]])} value={answers[0]} /></label>
          <label>{uiCopy.intranet.firstOutpost}<input onChange={(event) => setAnswers([answers[0], event.target.value, answers[2]])} value={answers[1]} /></label>
          <label>{uiCopy.intranet.graduation}<input inputMode="numeric" onChange={(event) => setAnswers([answers[0], answers[1], event.target.value])} value={answers[2]} /></label>
          <button className="button button-primary" type="submit">{uiCopy.intranet.verify}</button>
          {state.resetFeedback === 'failure' && <p aria-live="polite" className="error-text">{uiCopy.intranet.mismatch}</p>}
          {state.resetFeedback === 'success' && <p aria-live="polite" className="success-text">{uiCopy.intranet.success}</p>}
        </form>
      )}
    </div>
  );
}

function MagnifierLens({ source, x, y, left, top }: { source: HTMLCanvasElement | null; x: number; y: number; left: number; top: number }) {
  const lensRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const lens = lensRef.current;
    if (!lens) return;
    const context = lens.getContext('2d');
    if (!context) return;
    const zoom = 2.5;
    const size = 150;
    const sample = Math.max(8, size / zoom);
    context.fillStyle = '#050b08';
    context.fillRect(0, 0, size, size);
    if (source) {
      context.imageSmoothingEnabled = false;
      context.drawImage(source, x - sample / 2, y - sample / 2, sample, sample, 0, 0, size, size);
    }
    context.strokeStyle = 'rgba(158, 232, 173, 0.9)';
    context.lineWidth = 2;
    context.strokeRect(1, 1, size - 2, size - 2);
    context.beginPath();
    context.moveTo(size / 2 - 10, size / 2);
    context.lineTo(size / 2 + 10, size / 2);
    context.moveTo(size / 2, size / 2 - 10);
    context.lineTo(size / 2, size / 2 + 10);
    context.stroke();
    context.fillStyle = '#9ee8ad';
    context.font = '11px monospace';
    context.fillText('2.5x', 8, 16);
  }, [source, x, y]);
  return <canvas aria-label="2.5x hover magnifier" className="magnifier-lens" height={150} ref={lensRef} style={{ left, top }} width={150} />;
}

function Inspectra({ state, dispatch, sound }: { state: GameState; dispatch: Dispatch<Parameters<typeof gameReducer>[1]>; sound: ReturnType<typeof createSoundEngine> }) {
  const [tab, setTab] = useState<'cctv' | 'audio' | 'hex'>('cctv');
  const [cameraId, setCameraId] = useState('cam01');
  const [frameIndex, setFrameIndex] = useState(0);
  const [vision, setVision] = useState<'normal' | 'night' | 'contrast'>('normal');
  const [lens, setLens] = useState<{ x: number; y: number; left: number; top: number } | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const [localHz, setLocalHz] = useState(config.audio.localVaultPhraseHz - 350);
  const [remoteHz, setRemoteHz] = useState(config.audio.remoteVaultPhraseHz + 350);
  const [playing, setPlaying] = useState<'local' | 'remote' | null>(null);
  const [selectedHex, setSelectedHex] = useState('telemetry_export');
  const camera = artifacts.find((artifact) => artifact.id === cameraId) ?? artifacts.find((artifact) => artifact.id === 'cam01')!;
  const frame = camera.frames?.[frameIndex];
  const cameraScene = frame?.scene ?? (camera.id === 'cam02' ? 'server_rack' : camera.id === 'cam03' ? 'airlock' : 'corridor');
  const hexItems = artifacts.filter((artifact) => artifact.spoofedAs || artifact.metadata?.header);
  const selected = artifacts.find((artifact) => artifact.id === selectedHex)!;
  function trackLens(event: ReactPointerEvent<HTMLDivElement>) {
    const canvas = frameRef.current?.querySelector('canvas');
    const frameBox = frameRef.current;
    if (!canvas || !frameBox) return;
    const canvasBox = canvas.getBoundingClientRect();
    const frameRect = frameBox.getBoundingClientRect();
    if (!canvasBox.width || !canvasBox.height) return;
    const x = (event.clientX - canvasBox.left) * (canvas.width / canvasBox.width);
    const y = (event.clientY - canvasBox.top) * (canvas.height / canvasBox.height);
    const left = Math.min(Math.max(4, event.clientX - frameRect.left - 75), Math.max(4, frameRect.width - 154));
    const top = Math.min(Math.max(4, event.clientY - frameRect.top - 75), Math.max(4, frameRect.height - 154));
    setLens({ x, y, left, top });
  }
  function play(track: 'local' | 'remote') {
    setPlaying(track);
    sound.playVoicemail(track, track === 'local' ? localHz : remoteHz);
  }
  function setFrequency(track: 'local' | 'remote', frequency: number) {
    if (track === 'local') setLocalHz(frequency);
    else setRemoteHz(frequency);
    if (playing === track) sound.updateVoicemailFilter(frequency);
    dispatch({ type: 'AUDIO_FILTER', track, frequency });
  }
  return (
    <div className="app-pane">
      <div className="tab-row"><button className={tab === 'cctv' ? 'tab selected' : 'tab'} onClick={() => setTab('cctv')} type="button">{uiCopy.inspectra.cctv}</button><button className={tab === 'audio' ? 'tab selected' : 'tab'} onClick={() => setTab('audio')} type="button">{uiCopy.inspectra.voicemail}</button><button className={tab === 'hex' ? 'tab selected' : 'tab'} onClick={() => { setTab('hex'); dispatch({ type: 'OPEN_ARTIFACT', id: selectedHex }); }} type="button">{uiCopy.inspectra.hex}</button></div>
      {tab === 'cctv' && (
        <div className="inspectra-view">
          <div className="toolbar"><select aria-label={uiCopy.accessibility.selectCamera} onChange={(event) => { setCameraId(event.target.value); setFrameIndex(0); dispatch({ type: 'OPEN_ARTIFACT', id: event.target.value }); }} value={camera.id}>{artifacts.filter((artifact) => artifact.id.startsWith('cam')).map((item) => <option key={item.id} value={item.id}>{item.metadata?.camera} / {item.metadata?.location}</option>)}</select><span className="quiet">MAGNIFIER 2.5x</span></div>
          <div className="button-row vision-row">
            {(['normal', 'night', 'contrast'] as const).map((mode) => (
              <button aria-pressed={vision === mode} className={vision === mode ? 'button button-primary' : 'button'} key={mode} onClick={() => setVision(mode)} type="button">
                {mode === 'normal' ? 'STANDARD' : mode === 'night' ? 'NIGHT VISION' : 'HIGH CONTRAST'}
              </button>
            ))}
          </div>
          {camera.frames && camera.frames.length > 1 && <label className="frame-slider">{uiCopy.inspectra.frame}: {frame?.timestamp}<input aria-label={uiCopy.inspectra.frame} max={camera.frames.length - 1} min="0" onChange={(event) => setFrameIndex(Number(event.target.value))} step="1" type="range" value={frameIndex} /></label>}
          {camera.frames && camera.frames.length > 1 && (
            <div className="frame-chips">
              {camera.frames.map((item, index) => (
                <button aria-pressed={frameIndex === index} className={frameIndex === index ? 'frame-chip selected' : 'frame-chip'} key={item.timestamp} onClick={() => setFrameIndex(index)} type="button">{item.timestamp}</button>
              ))}
            </div>
          )}
          <div className={`camera-frame vision-${vision}`} onPointerLeave={() => setLens(null)} onPointerMove={trackLens} ref={frameRef}>
            <CameraCanvas asset={cctvAsset(camera.id, frameIndex)} focus={camera.id === 'cam04_0214' ? undefined : cameraFocus[camera.id]} scene={cameraScene} timestamp={frame?.timestamp ?? camera.metadata?.timestamp ?? camera.modified} />
            {lens && <MagnifierLens left={lens.left} source={frameRef.current?.querySelector('canvas') ?? null} top={lens.top} x={lens.x} y={lens.y} />}
          </div>
          <p>{frame?.caption ?? camera.body}</p>
          <EvidenceActions id={camera.id} state={state} dispatch={dispatch} />
        </div>
      )}
      {tab === 'audio' && (
        <div className="audio-view">
          <p className="eyebrow">{uiCopy.inspectra.audioDisclaimer}</p>
          <p className="audio-guide">{uiCopy.inspectra.filterGuide}</p>
          {(['local', 'remote'] as const).map((track) => {
            const available = track === 'local' ? state.seenArtifacts.includes('sys_cache_audio') : state.remoteMounted && state.seenArtifacts.includes('relay_backup');
            const frequency = track === 'local' ? localHz : remoteHz;
            const unlocked = track === 'local' ? state.localAudioUnlocked : state.remoteAudioUnlocked;
            return (
              <section className="audio-track" key={track}>
                <h3>{track === 'local' ? uiCopy.inspectra.localTrack : uiCopy.inspectra.remoteTrack}</h3>
                {!available ? <p className="locked-notice">{uiCopy.inspectra.trackUnavailable}</p> : <>
                  <AudioOscilloscope frequency={frequency} active={playing === track} sound={sound} target={track === 'local' ? config.audio.localVaultPhraseHz : config.audio.remoteVaultPhraseHz} />
                  <label>{uiCopy.inspectra.filter}: {frequency} Hz<input max={track === 'local' ? configRanges.audio.localVaultPhraseHz.max : configRanges.audio.remoteVaultPhraseHz.max} min={track === 'local' ? configRanges.audio.localVaultPhraseHz.min : configRanges.audio.remoteVaultPhraseHz.min} onChange={(event) => setFrequency(track, Number(event.target.value))} step={track === 'local' ? configRanges.audio.localVaultPhraseHz.step : configRanges.audio.remoteVaultPhraseHz.step} type="range" value={frequency} /></label>
                  <div className="button-row"><button className="button" onClick={() => play(track)} type="button">{uiCopy.inspectra.play}</button><button className="button" onClick={() => { sound.stopVoicemail(); setPlaying(null); }} type="button">{uiCopy.inspectra.stop}</button><EvidenceActions id={track === 'local' ? 'sys_cache_audio' : 'relay_backup'} state={state} dispatch={dispatch} /></div>
                  {unlocked && <p className="success-text">{uiCopy.inspectra.recoveredFragment} <strong>{track === 'local' ? uiCopy.inspectra.localReveal : uiCopy.inspectra.remoteReveal}</strong></p>}
                </>}
              </section>
            );
          })}
        </div>
      )}
      {tab === 'hex' && (
        <div className="hex-view">
          <label>{uiCopy.inspectra.selectFile}<select onChange={(event) => { setSelectedHex(event.target.value); dispatch({ type: 'OPEN_ARTIFACT', id: event.target.value }); }} value={selectedHex}>{hexItems.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>
          <div className="hex-panel"><p>{uiCopy.inspectra.fileLabel}: {selected.path}</p><p>{uiCopy.inspectra.declaredExtension}: {selected.spoofedAs ?? uiCopy.inspectra.noExtension}</p><p>{uiCopy.inspectra.magicBytes}: {selected.metadata?.header ?? uiCopy.inspectra.unavailable}</p><p>{uiCopy.inspectra.detectedContent}: {selected.actualType ?? selected.kind}</p><pre>{selected.body}</pre></div>
          <EvidenceActions id={selected.id} state={state} dispatch={dispatch} />
        </div>
      )}
    </div>
  );
}

function TaskMonitor({ state, dispatch }: { state: GameState; dispatch: Dispatch<Parameters<typeof gameReducer>[1]> }) {
  const threat = state.intrusion;
  return (
    <div className="app-pane task-monitor">
      <p className="pane-intro">{uiCopy.monitor.title}</p>
      {!threat.active && !threat.watchdogRunning ? <p className="quiet">{uiCopy.monitor.noThreat}</p> : (
        <>
          <div className="threat-heading"><span className={threat.active ? 'status-light danger' : 'status-light'} />{threat.active ? uiCopy.monitor.active : uiCopy.monitor.routeIsolated}</div>
          <div className="table-scroll"><table className="process-table"><thead><tr><th>{uiCopy.monitor.process}</th><th>{uiCopy.monitor.processId}</th><th>{uiCopy.monitor.status}</th><th>{uiCopy.monitor.remoteIp}</th></tr></thead><tbody>
            <tr><td>sys_purge.exe</td><td>{threat.activePid ?? '—'}</td><td>{threat.active ? uiCopy.monitor.activeProcess : uiCopy.monitor.dormantProcess}</td><td>{state.xorDecrypted ? intrusion.c2Address : '—'}</td></tr>
            <tr><td>watchdog_svc</td><td>{intrusion.watchdogPid}</td><td>{threat.watchdogRunning ? uiCopy.monitor.activeProcess : threat.firewallBlocked ? uiCopy.monitor.isolatedProcess : uiCopy.monitor.dormantProcess}</td><td>{state.xorDecrypted && threat.watchdogRunning ? intrusion.c2Address : '—'}</td></tr>
          </tbody></table></div>
          <div className="countdown"><span style={{ width: `${Math.min(100, (threat.secondsRemaining / config.timing.wiperSeconds) * 100)}%` }} /></div>
          <p className="countdown-label">{Math.ceil(threat.secondsRemaining)} {uiCopy.monitor.remaining}</p>
          <p className="warning-text">{uiCopy.monitor.block}</p>
          <div className="button-row">
            <button className={threat.active && !threat.firewallBlocked ? 'button button-danger ready' : 'button button-danger'} disabled={!threat.active || threat.firewallBlocked} onClick={() => dispatch({ type: 'COMMAND', command: `firewall --block ${intrusion.c2Address}` })} type="button">{uiCopy.monitor.firewall}</button>
            <button className="button" disabled={!threat.active || threat.throttled} onClick={() => dispatch({ type: 'COMMAND', command: `throttle ${threat.activePid}` })} type="button">{uiCopy.monitor.throttle}</button>
            <button className={threat.active && threat.firewallBlocked ? 'button button-primary ready' : 'button'} disabled={!threat.active} onClick={() => dispatch({ type: 'COMMAND', command: `kill ${threat.activePid}` })} type="button">{uiCopy.monitor.kill} PID {threat.activePid ?? '-'}</button>
          </div>
        </>
      )}
      <div className="monitor-records">{state.terminalOutput.filter((line) => line.startsWith('[WALL]')).slice(-6).map((line, index) => <p key={`${index}-${line}`}>{line}</p>)}</div>
    </div>
  );
}

function CaseFile({ state, dispatch }: { state: GameState; dispatch: Dispatch<Parameters<typeof gameReducer>[1]> }) {
  const [archiveChoice, setArchiveChoice] = useState<string>(vaultArchives[0].path);
  const pinned = state.pinnedEvidence.filter((id) => allEvidenceNames.has(id));
  const linkedIds = new Set(Object.values(state.timelineEvidence).filter((id): id is string => Boolean(id)));
  const [draggedEvidence, setDraggedEvidence] = useState<string | null>(null);
  const visibleHints = state.auditAssistUnlocked ? hintCards[state.currentMilestone].slice(0, state.hintTier) : [];
  const filled = filledTimelineCount(state);
  const sealReady = finalSealUnlocked(state);
  const routeBlocked = state.intrusion.firewallBlocked && !state.intrusion.active;
  const canSubmitReport = sealReady && routeBlocked && !state.intrusion.vaultWiped;
  const canTransmit = sealReady && routeBlocked && !state.intrusion.vaultWiped && state.xorDecrypted;
  function assign(slot: TimelineSlotId, id: string) {
    dispatch({ type: 'SET_TIMELINE_EVIDENCE', slot, evidenceId: id });
  }
  return (
    <div className="casefile-layout">
      <div className="casefile-top">
        <div className="case-overview"><p className="eyebrow">{uiCopy.casefile.caseLabel}</p><h2>{uiCopy.casefile.question}</h2><p>{uiCopy.casefile.brief}</p><div className="phase-indicator">{formatCopy(uiCopy.casefile.phase, { phase: state.phase, current: milestones.findIndex((milestone) => milestone.id === state.currentMilestone) + 1, total: milestones.length })}</div><progress max={milestones.length} value={state.completedMilestones.length} /></div>
        <section className="audit-assist">
          <header><strong>{uiCopy.casefile.auditAssist}</strong><span>{state.solutionRevealed ? 'SOLUTION' : state.auditAssistUnlocked ? `TIER ${state.hintTier}` : 'LOCKED'}</span></header>
          {visibleHints.map((hint, index) => <p key={index}>{hint}</p>)}
          {state.auditAssistUnlocked && state.hintTier >= 2 && !state.solutionRevealed && (
            <button className="button button-danger" onClick={() => dispatch({ type: 'REVEAL_SOLUTION' })} type="button">{uiCopy.casefile.revealSolution}</button>
          )}
          {!state.auditAssistUnlocked && <p>{uiCopy.casefile.hiddenHint}</p>}
        </section>
      </div>
      <div className="casefile-columns">
        <section className="evidence-board">
          <h3>{uiCopy.casefile.evidence}</h3>
          {pinned.length === 0 && <p className="quiet">{uiCopy.casefile.empty}</p>}
          <div className="pinned-list">
            {pinned.map((id) => <button className={linkedIds.has(id) ? 'evidence-chip used' : 'evidence-chip'} draggable onDragEnd={() => setDraggedEvidence(null)} onDragStart={() => setDraggedEvidence(id)} key={id} onClick={() => setDraggedEvidence(id)} type="button">{allEvidenceNames.get(id)}</button>)}
          </div>
          {draggedEvidence && <p className="quiet">{formatCopy(uiCopy.casefile.selectedEvidence, { evidence: allEvidenceNames.get(draggedEvidence) ?? '' })}</p>}
          <label className="notes-label">{uiCopy.casefile.notes}<textarea onChange={(event) => dispatch({ type: 'SET_NOTES', notes: event.target.value })} value={state.notes} /></label>
        </section>
        <section className="verdict-board">
          <h3>{uiCopy.casefile.timeline}</h3>
          <p>{formatCopy(uiCopy.casefile.timelineProgress, { filled, total: timelineSlots.length })}</p>
          {timelineSlots.map((slot) => {
            const evidenceId = state.timelineEvidence[slot.id];
            return (
              <div className={evidenceId ? 'verdict-slot filled' : 'verdict-slot'} key={slot.id} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); const id = draggedEvidence ?? event.dataTransfer.getData('text/plain'); if (id) assign(slot.id, id); }}>
                <label htmlFor={`timeline-${slot.id}`}>{slot.timestamp} / {slot.label}<small>{slot.description}</small></label>
                <select id={`timeline-${slot.id}`} onChange={(event) => event.target.value && assign(slot.id, event.target.value)} value={evidenceId ?? ''}>
                  <option value="">{uiCopy.casefile.selectEvidence}</option>
                  {pinned.map((id) => <option key={id} value={id}>{allEvidenceNames.get(id)}</option>)}
                </select>
                {evidenceId ? <button aria-label={formatCopy(uiCopy.casefile.clearSlot, { timestamp: slot.timestamp })} className="slot-clear" onClick={() => dispatch({ type: 'CLEAR_TIMELINE_EVIDENCE', slot: slot.id })} type="button">{uiCopy.casefile.clear}</button> : <span aria-hidden="true" />}
              </div>
            );
          })}
          <h3 className="seal-heading">{uiCopy.casefile.verdict}</h3>
          <p className={sealReady ? 'success-text' : 'locked-notice'}>{sealReady ? uiCopy.casefile.sealReady : uiCopy.casefile.sealLocked}</p>
          <div className="button-row verdict-actions">
            <button className={canSubmitReport ? 'button button-primary ready' : 'button button-primary'} disabled={!canSubmitReport} onClick={() => dispatch({ type: 'SUBMIT_COVERUP' })} type="button">{uiCopy.casefile.submit}</button>
          </div>
          {sealReady && !routeBlocked && <p className="locked-notice">{uiCopy.casefile.defendFirst}</p>}
          {state.vaultMounted && (
            <div className="archive-choice">
              <label>{uiCopy.casefile.archiveChoice}<select onChange={(event) => setArchiveChoice(event.target.value)} value={archiveChoice}>{vaultArchives.map((archive) => <option key={archive.id} value={archive.path}>{archive.title}</option>)}</select></label>
              <p>{vaultArchives.find((archive) => archive.path === archiveChoice)?.privacy}</p>
              <button className="button button-danger" disabled={!canTransmit} onClick={() => dispatch({ type: 'COMMAND', command: `scp ${archiveChoice} press@${intrusion.pressAddress}` })} type="button">{uiCopy.casefile.transmit}</button>
              {!state.xorDecrypted && <p className="locked-notice">{uiCopy.casefile.pressLocked}</p>}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function caseDossierText(state: GameState): string {
  const ending = endings[state.ending ?? 'incomplete'];
  const body = state.ending === 'incomplete' && state.intrusion.vaultWiped
    ? endings.incomplete.wipedBody
    : ending.body;
  const timeline = timelineSlots.map((slot) => {
    const evidenceId = state.timelineEvidence[slot.id];
    return `${slot.timestamp} / ${slot.label}: ${evidenceId ? allEvidenceNames.get(evidenceId) ?? evidenceId : 'No evidence linked'}`;
  });
  const pinned = state.pinnedEvidence.map((id) => allEvidenceNames.get(id) ?? id);
  const exfiltrated = state.exfiltratedArchives.map((id) => vaultArchives.find((archive) => archive.id === id)?.title ?? id);
  const rating = forensicIndependenceRating(state);
  return [
    'COLD BOOT / AEGISOS v4.2',
    'FORENSIC CASE DOSSIER',
    '',
    `Outcome: ${ending.heading}`,
    body,
    '',
    'INCIDENT TIMELINE',
    ...timeline,
    '',
    `Verified contradictions: ${verifiedTimelineCount(state)} / ${timelineSlots.length}`,
    `${uiCopy.casefile.independence}: ${rating.label}`,
    `Failed attempts logged: ${Object.values(state.failedAttempts).reduce((total, value) => total + value, 0)}`,
    `Solution revealed: ${state.solutionRevealed ? 'yes' : 'no'}`,
    `Vault mounted: ${state.vaultMounted ? 'yes' : 'no'}`,
    `Vault wiped: ${state.intrusion.vaultWiped ? 'yes' : 'no'}`,
    `C2 route blocked: ${state.intrusion.firewallBlocked ? 'yes' : 'no'}`,
    `Evidence pinned: ${pinned.length ? pinned.join('; ') : 'none'}`,
    `Archives transmitted: ${exfiltrated.length ? exfiltrated.join('; ') : 'none'}`,
    '',
    'INVESTIGATION NOTES',
    state.notes || 'No notes recorded.',
    '',
    'All records describe the fictional, local AegisOS simulation.',
  ].join('\n');
}

async function exportCaseDossier(state: GameState): Promise<'saved' | 'downloaded'> {
  const text = caseDossierText(state);
  const fileName = 'COLD BOOT Case Dossier.txt';
  if (isTauri()) {
    const path = await join(await documentDir(), fileName);
    await writeTextFile(path, text);
    return 'saved';
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

function Ending({ state, onReset }: { state: GameState; onReset: () => void }) {
  const [exportMessage, setExportMessage] = useState('');
  const ending = endings[state.ending ?? 'incomplete'];
  const body = state.ending === 'incomplete' && state.intrusion.vaultWiped
    ? endings.incomplete.wipedBody
    : ending.body;
  const rating = forensicIndependenceRating(state);
  async function exportDossier() {
    try {
      const result = await exportCaseDossier(state);
      setExportMessage(result === 'saved' ? uiCopy.casefile.dossierSaved : uiCopy.casefile.dossierDownloaded);
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown filesystem error.';
      setExportMessage(formatCopy(uiCopy.casefile.dossierError, { error: detail }));
    }
  }
  return (
    <main className="ending-screen">
      <div className="ending-card"><AppIcon app="casefile" size={54} /><p className="eyebrow">{uiCopy.casefile.auditClosed}</p><h1>{ending.heading}</h1><p>{body}</p><p className="ending-meta">{formatCopy(uiCopy.casefile.evidenceLinked, { linked: verifiedTimelineCount(state), total: timelineSlots.length })}</p><p className="ending-rating">{uiCopy.casefile.independence}: <strong>{rating.rank}-RANK</strong> / {rating.label}</p><div className="button-row ending-actions"><button className="button" onClick={exportDossier} type="button">{uiCopy.casefile.exportDossier}</button><button className="button button-primary" onClick={onReset} type="button">{uiCopy.boot.reset}</button></div>{exportMessage && <p aria-live="polite" className={exportMessage.startsWith('Dossier export failed') ? 'error-text' : 'success-text'}>{exportMessage}</p>}</div>
    </main>
  );
}

function CaseStatus({ state, openApp }: { state: GameState; openApp: (app: AppId) => void }) {
  const currentIndex = milestones.findIndex((milestone) => milestone.id === state.currentMilestone);
  const currentMilestone = milestones[currentIndex];
  if (!currentMilestone) throw new Error(`Unknown active case milestone: ${state.currentMilestone}`);
  const completed = Math.min(state.completedMilestones.length, milestones.length);
  const firstLead = hintCards[state.currentMilestone][0];
  const threatActive = state.xorDecrypted && state.intrusion.active;
  const sealReady = finalSealUnlocked(state);
  const defenseDone = state.intrusion.firewallBlocked && !state.intrusion.active;
  const remainingLinks = Math.max(0, 3 - filledTimelineCount(state));
  return (
    <aside aria-label={uiCopy.desktop.caseStatus} className="case-status-panel">
      <p className="eyebrow">{uiCopy.desktop.caseStatus} / INCIDENT 02:14</p>
      {threatActive && (
        <div className="case-action case-action-danger">
          <strong>{uiCopy.desktop.wiperLive} / {Math.ceil(state.intrusion.secondsRemaining)}s</strong>
          <button className="button button-danger" onClick={() => openApp('monitor')} type="button">{uiCopy.desktop.defendNow}</button>
        </div>
      )}
      {!threatActive && sealReady && defenseDone && (
        <div className="case-action case-action-ready" role="status">
          <strong>{uiCopy.desktop.reportReady}</strong>
          <button className="button button-primary" onClick={() => openApp('casefile')} type="button">{uiCopy.desktop.submitReport}</button>
        </div>
      )}
      {!threatActive && sealReady && !defenseDone && (
        <div className="case-action case-action-danger" role="status">
          <strong>{uiCopy.desktop.defendFirst}</strong>
          <button className="button button-danger" onClick={() => openApp('monitor')} type="button">{uiCopy.desktop.defendNow}</button>
        </div>
      )}
      {!threatActive && !sealReady && state.phase >= 4 && remainingLinks > 0 && (
        <p className="case-action case-action-hint">{formatCopy(uiCopy.desktop.linkMore, { remaining: remainingLinks })}</p>
      )}
      <p className="case-status-summary">{uiCopy.desktop.caseSummary}</p>
      <p className="eyebrow">{uiCopy.desktop.currentMission}</p>
      <h2>{currentMilestone.title}</h2>
      <progress aria-label={uiCopy.desktop.caseProgress} max={milestones.length} value={completed} />
      <p className="case-status-progress">{formatCopy(uiCopy.desktop.milestoneProgress, {
        current: currentIndex + 1,
        total: milestones.length,
        completed,
      })}</p>
      <p className="eyebrow">{uiCopy.desktop.firstLead}</p>
      <p className="case-status-lead">{firstLead}</p>
      <div className="button-row">
        <button className="button button-primary" onClick={() => openApp(firstLeadApps[state.currentMilestone])} type="button">{uiCopy.desktop.openFirstLead}</button>
        <button className="button" onClick={() => openApp('casefile')} type="button">{uiCopy.desktop.openCaseFile}</button>
      </div>
    </aside>
  );
}

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, undefined, createInitialState);
  const [windows, setWindows] = useState<DesktopWindow[]>([]);
  const [requestedAttachmentId, setRequestedAttachmentId] = useState<string | null>(null);
  const [, setZIndex] = useState(10);
  const [storageReady, setStorageReady] = useState(false);
  const [savedAvailable, setSavedAvailable] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [shutdownNotice, setShutdownNotice] = useState('');
  const [bootComplete, setBootComplete] = useState(false);
  const [clock, setClock] = useState(formatTime);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [volume, setVolume] = useState(config.volume);
  const [crtEnabled, setCrtEnabled] = useState(true);
  const [highContrast, setHighContrast] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [tutorialMode, setTutorialMode] = useState(false);
  const sound = useMemo(() => createSoundEngine(), []);
  const justMountedVault = useRef(false);
  const nextZ = useRef(10);

  useEffect(() => {
    let active = true;
    loadSavedGame().then((saved) => {
      if (!active) return;
      if (saved) {
        dispatch({ type: 'RESTORE_STATE', state: saved });
        setSavedAvailable(true);
      }
      setStorageReady(true);
    }).catch((error: unknown) => {
      if (!active) return;
      setSaveError(error instanceof Error ? error.message : 'Unable to read the saved investigation.');
      setStorageReady(true);
    });
    const bootTimer = window.setTimeout(() => setBootComplete(true), 1800);
    const clockTimer = window.setInterval(() => setClock(formatTime()), 1000);
    return () => { active = false; window.clearTimeout(bootTimer); window.clearInterval(clockTimer); sound.dispose(); };
  }, [sound]);

  useEffect(() => {
    if (!storageReady || state.scene === 'boot') return;
    const timer = window.setTimeout(() => {
      saveGame(state).then(() => setSaveError('')).catch((error: unknown) => {
        setSaveError(error instanceof Error ? error.message : 'Unable to save the investigation.');
      });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [state, storageReady]);

  useEffect(() => {
    if (state.scene !== 'desktop' || state.paused || state.ending) return;
    const timer = window.setInterval(() => dispatch({ type: 'TICK', seconds: 1 }), 1000);
    return () => window.clearInterval(timer);
  }, [state.scene, state.paused, state.ending]);

  useEffect(() => {
    if (state.scene !== 'desktop') return;
    // A dispatch here re-renders the tree; on a <select> that resets the value
    // between the native input and change events, so the choice is lost.
    const markActivity = (event: Event) => {
      if (event.target instanceof HTMLSelectElement) return;
      dispatch({ type: 'USER_ACTIVITY' });
    };
    window.addEventListener('pointerdown', markActivity);
    window.addEventListener('keydown', markActivity);
    window.addEventListener('input', markActivity);
    return () => {
      window.removeEventListener('pointerdown', markActivity);
      window.removeEventListener('keydown', markActivity);
      window.removeEventListener('input', markActivity);
    };
  }, [state.scene]);

  const openApp = useCallback((app: AppId) => {
    sound.open();
    setWindows((current) => {
      const existing = current.find((item) => item.app === app);
      const topZ = ++nextZ.current;
      setZIndex(topZ);
      if (existing) return current.map((item) => item.app === app ? { ...item, minimized: false, z: topZ } : item);
      const viewportWidth = document.documentElement.clientWidth;
      const viewportHeight = document.documentElement.clientHeight;
      const width = Math.min(780, Math.max(300, viewportWidth - 16));
      const height = Math.min(580, Math.max(260, viewportHeight - 100));
      const offset = current.length * 28;
      const maxX = Math.max(0, viewportWidth - width - 8);
      const maxY = Math.max(40, viewportHeight - height - 45);
      return [...current, {
        app,
        x: Math.min(maxX, Math.max(0, 86 + offset)),
        y: Math.min(maxY, Math.max(40, 42 + offset)),
        width,
        height,
        z: topZ,
        minimized: false,
      }];
    });
  }, [sound]);

  const updateWindowPosition = useCallback((app: AppId, x: number, y: number) => {
    setWindows((current) => current.map((item) => item.app === app ? { ...item, x, y } : item));
  }, []);
  const openAttachmentInExplorer = useCallback((id: string) => {
    setRequestedAttachmentId(id);
    openApp('explorer');
  }, [openApp]);
  const consumeAttachmentRequest = useCallback(() => setRequestedAttachmentId(null), []);

  useEffect(() => {
    if (!state.vaultMounted || justMountedVault.current) return;
    justMountedVault.current = true;
    setWindows((current) => current.map((item) => ({ ...item, minimized: item.app !== 'monitor' })));
    openApp('monitor');
    const restore = window.setTimeout(() => setWindows((current) => current.map((item) => ({ ...item, minimized: false }))), 1400);
    return () => window.clearTimeout(restore);
  }, [state.vaultMounted, openApp]);

  useEffect(() => {
    if (!state.intrusion.fakeSessionVisible) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dispatch({ type: 'DISMISS_FAKE_SESSION' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.intrusion.fakeSessionVisible]);

  useEffect(() => {
    if (state.scene !== 'desktop' || state.intrusion.fakeSessionVisible) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && (event.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName))) return;
      if (event.key.toLowerCase() === 'p' || event.key === 'Escape') dispatch({ type: 'TOGGLE_PAUSE' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.scene, state.intrusion.fakeSessionVisible]);

  useEffect(() => {
    const previousButtons = new Map<number, boolean>();
    const onGamepad = () => {
      if (state.scene !== 'desktop') return;
      const pad = navigator.getGamepads?.().find((candidate) => candidate !== null);
      if (!pad) return;
      const pressed = (index: number) => {
        const down = Boolean(pad.buttons[index]?.pressed);
        const rising = down && !previousButtons.get(index);
        previousButtons.set(index, down);
        return rising;
      };
      const activeElement = document.activeElement as HTMLElement | null;
      if (pressed(0)) { dispatch({ type: 'USER_ACTIVITY' }); activeElement?.click(); }
      if (pressed(1)) { dispatch({ type: 'USER_ACTIVITY' }); dispatch({ type: 'TOGGLE_PAUSE' }); }
      if (pressed(12) || pressed(14)) {
        const focusable = [...document.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]')];
        const current = focusable.indexOf(activeElement ?? document.body);
        focusable[(current - 1 + focusable.length) % focusable.length]?.focus();
      }
      if (pressed(13) || pressed(15)) {
        const focusable = [...document.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]')];
        const current = focusable.indexOf(activeElement ?? document.body);
        focusable[(current + 1) % focusable.length]?.focus();
      }
    };
    const timer = window.setInterval(onGamepad, 180);
    return () => window.clearInterval(timer);
  }, [state.scene]);

  useEffect(() => {
    if (state.scene !== 'desktop') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'F1') return;
      event.preventDefault();
      openApp('manual');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state.scene, openApp]);

  function focusApp(app: AppId) {
    const topZ = ++nextZ.current;
    setWindows((current) => current.map((item) => item.app === app ? { ...item, z: topZ } : item));
    setZIndex(topZ);
  }
  function closeApp(app: AppId) {
    setWindows((current) => current.filter((item) => item.app !== app));
  }
  function minimizeApp(app: AppId) {
    setWindows((current) => current.map((item) => item.app === app ? { ...item, minimized: true } : item));
  }
  function launch() {
    sound.open();
    sound.startAmbient();
    dispatch({ type: 'START_INVESTIGATION' });
    setSavedAvailable(true);
  }
  async function shutdown() {
    if (!isTauri()) {
      setShutdownNotice(uiCopy.desktop.shutdownBrowser);
      return;
    }
    try {
      await getCurrentWindow().close();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Unable to close the AegisOS window.');
    }
  }
  async function reset() {
    try {
      await clearSavedGame();
      setWindows([]);
      setSavedAvailable(false);
      justMountedVault.current = false;
      dispatch({ type: 'RESET_INVESTIGATION' });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Unable to clear the saved investigation.');
    }
  }

  function toggleSound() {
    const nextEnabled = !soundEnabled;
    if (nextEnabled && volume === 0) {
      setVolume(config.volume);
      sound.setVolume(config.volume);
    }
    setSoundEnabled(nextEnabled);
    sound.setMuted(!nextEnabled);
  }
  function changeVolume(nextVolume: number) {
    const normalized = Math.min(1, Math.max(0, nextVolume));
    setVolume(normalized);
    sound.setVolume(normalized);
    sound.setMuted(normalized === 0);
    setSoundEnabled(normalized > 0);
  }
  const settings: DesktopSettings = {
    soundEnabled,
    volume,
    crtEnabled,
    highContrast,
    largeText,
    toggleSound,
    changeVolume,
    toggleCrt: () => setCrtEnabled((enabled) => !enabled),
    toggleContrast: () => setHighContrast((enabled) => !enabled),
    toggleLargeText: () => setLargeText((enabled) => !enabled),
    resetInvestigation: () => { void reset(); },
  };

  if (tutorialMode) {
    return (
      <TutorialCase
        sound={sound}
        onExit={() => setTutorialMode(false)}
        onLaunchCampaign={() => { setTutorialMode(false); launch(); }}
      />
    );
  }
  if (state.scene === 'ending' && state.ending) return <Ending state={state} onReset={reset} />;
  if (!storageReady) return <main className="boot-screen"><div className="boot-mark">{uiCopy.desktop.brandStart}</div><p>{uiCopy.boot.loading}</p></main>;
  if (state.scene === 'boot') {
    return (
      <main className="boot-screen">
        <div className="boot-mark"><AegisMark size={42} /><span>{uiCopy.boot.os}</span></div>
        {!bootComplete ? <div className="boot-console"><p>{uiCopy.boot.recoveryFacility}</p><p>{uiCopy.boot.recoveryConsole}</p><p>{uiCopy.boot.checkingRecords}</p><div className="boot-progress"><span /></div></div> :
          <section className="login-panel"><p className="eyebrow">{uiCopy.boot.incident}</p><h1>{uiCopy.boot.title}</h1><p>{uiCopy.boot.facility}</p><label>{uiCopy.boot.operatorAccount}<input aria-label={uiCopy.boot.accountAria} readOnly value="elena.vance" /></label><label>{uiCopy.boot.localPassword}<input aria-label={uiCopy.boot.passwordAria} readOnly type="password" value="aegis-recovery" /></label><button className="button button-primary" onClick={launch} type="button">{savedAvailable ? uiCopy.boot.continue : uiCopy.boot.signIn}</button>{savedAvailable && <button className="button" onClick={reset} type="button">{uiCopy.boot.reset}</button>}<div className="case-drives"><p className="eyebrow">SELECT CASE DRIVE</p><button className="button button-primary" onClick={() => setTutorialMode(true)} type="button">[RECOMMENDED] {tutorialCaseId} ({tutorialDuration})</button><button className="button" onClick={launch} type="button">CASE #001: SECTOR B4 BLACKOUT (35-45 Min Main Campaign)</button></div><p className="quiet">{uiCopy.boot.newPlayer}</p><p className="quiet">{uiCopy.boot.offline}</p></section>}
        {saveError && <p className="error-banner">{saveError}</p>}
      </main>
    );
  }

  const desktopClass = [
    'desktop',
    crtEnabled ? 'crt-enabled' : '',
    highContrast ? 'high-contrast' : '',
    largeText ? 'large-text' : '',
    state.intrusion.fakeSessionVisible ? 'crt-glitch' : '',
    state.intrusion.active && state.intrusion.elapsedSeconds % 18 < 2 ? 'cursor-hijack' : '',
  ].filter(Boolean).join(' ');
  const threatActive = state.xorDecrypted && state.intrusion.active;
  const attentionApp: AppId = threatActive
    ? 'monitor'
    : finalSealUnlocked(state) && state.intrusion.firewallBlocked && !state.intrusion.active
      ? 'casefile'
      : firstLeadApps[state.currentMilestone];

  return (
    <main className={desktopClass}>
      <img alt="" aria-hidden className="desktop-wallpaper" onError={(event) => { event.currentTarget.style.display = 'none'; }} src={assetUrl('aegis_wallpaper.jpg')} />
      <div className="desktop-backdrop">
        <header className="desktop-topbar"><div className="brand"><AegisMark size={23} /><strong>{uiCopy.boot.brand}</strong><span>{uiCopy.desktop.recoveryStatus}</span></div><div className="topbar-status">{threatActive && <button aria-label={`${uiCopy.desktop.defendNow}. ${uiCopy.desktop.wiperLive} ${Math.ceil(state.intrusion.secondsRemaining)} seconds remaining.`} className="threat-chip" onClick={() => openApp('monitor')} type="button">{uiCopy.desktop.wiperLive} {Math.ceil(state.intrusion.secondsRemaining)}s</button>}<span className="online-dot" />{uiCopy.desktop.local}<span className="wall-clock">{clock}</span></div></header>
        <div aria-label={uiCopy.accessibility.desktopApplications} className="desktop-icons">
          {desktopApps.map((app) => (
            <button aria-label={app === attentionApp ? `${appNames[app]} / ${uiCopy.desktop.suggestedApp}` : undefined} className={app === attentionApp ? 'desktop-icon attention' : 'desktop-icon'} key={app} onClick={() => openApp(app)} type="button">
              {app === attentionApp && <span aria-hidden="true" className="attention-dot" />}
              <AppIcon app={app} size={32} /><span>{appNames[app]}</span>
            </button>
          ))}
        </div>
        <div className="desktop-watermark"><span>{uiCopy.boot.title}</span><small>{uiCopy.desktop.watermark}</small></div>
        <CaseStatus state={state} openApp={openApp} />
        {windows.map((windowInfo) => <AppWindow key={windowInfo.app} windowInfo={windowInfo} state={state} dispatch={dispatch} focus={() => focusApp(windowInfo.app)} minimize={() => minimizeApp(windowInfo.app)} close={() => closeApp(windowInfo.app)} sound={sound} settings={settings} positionChange={(x, y) => updateWindowPosition(windowInfo.app, x, y)} onOpenAttachment={openAttachmentInExplorer} requestedArtifactId={requestedAttachmentId} consumeAttachmentRequest={consumeAttachmentRequest} onOpenManual={() => openApp('manual')} />)}
        <footer className="taskbar">
          <button aria-label={uiCopy.accessibility.openStartMenu} className="start-button" onClick={() => openApp('explorer')} type="button"><AegisMark size={22} /> {uiCopy.desktop.brandStart}</button>
          <nav aria-label={uiCopy.accessibility.openApplications} className="taskbar-apps">{windows.map((item) => <button aria-pressed={!item.minimized} className={!item.minimized ? 'taskbar-item active' : 'taskbar-item'} key={item.app} onClick={() => item.minimized ? openApp(item.app) : minimizeApp(item.app)} type="button"><AppIcon app={item.app} size={18} />{appNames[item.app]}</button>)}</nav>
          <div className="system-tray">
            <button aria-label={soundEnabled ? uiCopy.desktop.muteAudio : uiCopy.desktop.unmuteAudio} aria-pressed={!soundEnabled} onClick={toggleSound} type="button">{soundEnabled ? uiCopy.desktop.muteAudio : uiCopy.desktop.unmuteAudio}</button>
            <button aria-label={uiCopy.desktop.settings} onClick={() => openApp('settings')} type="button">{uiCopy.desktop.settings}</button>
            <button onClick={() => dispatch({ type: 'TOGGLE_PAUSE' })} type="button">{state.paused ? uiCopy.desktop.resume : uiCopy.desktop.pause}</button>
            <button onClick={() => { void shutdown(); }} type="button">{uiCopy.desktop.shutdown}</button>
            <time>{clock}</time>
          </div>
        </footer>
      </div>
      {state.paused && <div className="system-overlay"><section><p className="eyebrow">{uiCopy.session.pausedEyebrow}</p><h1>{uiCopy.session.pausedTitle}</h1><p>{uiCopy.session.pausedBody}</p><button className="button button-primary" onClick={() => dispatch({ type: 'TOGGLE_PAUSE' })} type="button">{uiCopy.desktop.resume}</button></section></div>}
      {state.intrusion.fakeSessionVisible && <div className="system-overlay fake-session"><section role="alertdialog" aria-modal="true" aria-labelledby="fake-session-title"><p className="eyebrow">{uiCopy.session.remoteAuthority}</p><h1 id="fake-session-title">{uiCopy.monitor.fakeSession}</h1><p>{uiCopy.session.sessionInvalid}</p><p className="quiet">{uiCopy.session.simulatedIntrusion}</p><div className="button-row"><button className="button button-danger" onClick={() => dispatch({ type: 'DISMISS_FAKE_SESSION' })} type="button">{uiCopy.monitor.dismiss}</button><button className="button" onClick={() => dispatch({ type: 'COMMAND', command: '^C' })} type="button">{uiCopy.session.controlC}</button></div></section></div>}
      {state.scene === 'desktop' && !state.welcomeNoticeSeen && <div className="system-overlay welcome-notice"><section role="dialog" aria-modal="true" aria-labelledby="welcome-title"><p className="eyebrow">{uiCopy.session.welcomeEyebrow}</p><h1 id="welcome-title">{welcomeNotice.title}</h1><p>{welcomeNotice.body}</p><div className="button-row"><button className="button button-primary" onClick={() => { dispatch({ type: 'DISMISS_WELCOME' }); openApp('netcomm'); }} type="button">{uiCopy.session.welcomeNetComm}</button><button className="button" onClick={() => { dispatch({ type: 'DISMISS_WELCOME' }); openApp('explorer'); }} type="button">{uiCopy.session.welcomeExplorer}</button><button className="button" onClick={() => dispatch({ type: 'DISMISS_WELCOME' })} type="button">{uiCopy.session.welcomeDismiss}</button></div></section></div>}
      <div className="save-status" aria-live="polite">{shutdownNotice || (saveError ? `${uiCopy.status.saveErrorPrefix}${saveError}` : uiCopy.status.saved)}</div>
    </main>
  );
}
