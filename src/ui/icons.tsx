import type { ReactNode } from 'react';

export type AppId = 'explorer' | 'terminal' | 'netcomm' | 'intranet' | 'inspectra' | 'monitor' | 'casefile' | 'recycle' | 'settings' | 'manual';
export type AssetGlyphKind = 'folder' | 'file' | 'corrupt' | 'hex' | 'network' | 'image' | 'audio';

const iconShapes: Record<AppId, ReactNode> = {
  explorer: <><path d="M3 8h10l2 2h10v13H3z" /><path d="M3 8V5h8l2 3" /></>,
  terminal: <><rect x="3" y="4" width="22" height="19" rx="1" /><path d="m7 10 4 3-4 3M14 17h6" /></>,
  netcomm: <><rect x="3" y="6" width="22" height="16" rx="1" /><path d="m4 8 10 7 10-7M6 4h16" /></>,
  intranet: <><circle cx="14" cy="14" r="10" /><path d="M4 14h20M14 4c5 5 5 15 0 20M14 4c-5 5-5 15 0 20" /></>,
  inspectra: <><path d="M4 4h20v20H4z" /><circle cx="12" cy="12" r="4" /><path d="m15 15 5 5M7 21h14" /></>,
  monitor: <><path d="M5 4h18v20H5z" /><path d="M8 18v-4h3v4M14 18V9h3v9M20 18v-7h1" /></>,
  casefile: <><path d="M3 7h8l2 2h12v13H3z" /><path d="M8 14h12M8 18h8" /></>,
  recycle: <><path d="M7 8h14l-1 15H8zM5 5h18M10 5l1-2h6l1 2M11 12v7M17 12v7" /></>,
  settings: <><circle cx="14" cy="14" r="4" /><path d="M14 2v4M14 22v4M2 14h4M22 14h4M5.5 5.5l3 3m11 11 3 3m0-17-3 3m-11 11-3 3" /></>,
  manual: <><path d="M5 4h15l3 3v17H5z" /><path d="M8 9h12M8 13h12M8 17h8" /></>,
};

const assetShapes: Record<AssetGlyphKind, ReactNode> = {
  folder: <><path d="M2 8h10l2 3h12v13H2z" /><path d="M2 8V5h9l2 3" /></>,
  file: <><path d="M6 2h11l6 6v18H6z" /><path d="M17 2v7h6M9 14h10M9 18h10M9 22h7" /></>,
  corrupt: <><path d="M6 2h11l6 6v18H6z" /><path d="M17 2v7h6M9 14h10M14 12l-3 5 4 1-3 5" /></>,
  hex: <><path d="m14 2 10 6v12l-10 6-10-6V8z" /><path d="M9 9h10M9 14h8M9 19h6" /></>,
  network: <><circle cx="14" cy="5" r="3" /><circle cx="5" cy="22" r="3" /><circle cx="23" cy="22" r="3" /><path d="m12 8-5 11M16 8l5 11M8 22h12" /></>,
  image: <><rect x="2" y="3" width="24" height="22" /><circle cx="10" cy="10" r="2" /><path d="m3 22 8-7 5 4 4-5 5 6" /></>,
  audio: <><path d="M3 16h3l3-9 4 14 4-17 4 12h4" /><path d="M2 25h24" /></>,
};

export function AppIcon({ app, size = 32, label }: { app: AppId; size?: number; label?: string }) {
  return (
    <svg
      aria-hidden={label ? undefined : true}
      aria-label={label}
      className="app-icon"
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="square"
      strokeLinejoin="miter"
      shapeRendering="crispEdges"
      role={label ? 'img' : undefined}
    >
      {iconShapes[app]}
    </svg>
  );
}

export function AssetGlyph({ kind, size = 22 }: { kind: AssetGlyphKind; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      className={`asset-glyph asset-glyph-${kind}`}
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="square"
      strokeLinejoin="miter"
      shapeRendering="crispEdges"
    >
      {assetShapes[kind]}
    </svg>
  );
}

export function AegisMark({ size = 24 }: { size?: number }) {
  return (
    <svg aria-hidden="true" className="app-icon aegis-mark" width={size} height={size} viewBox="0 0 28 28" fill="none" shapeRendering="crispEdges">
      <path d="M14 2 25 7v8c0 5-4 9-11 12C7 24 3 20 3 15V7z" stroke="currentColor" strokeWidth="1.5" />
      <path d="m8 18 6-12 6 12M10 15h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
    </svg>
  );
}
