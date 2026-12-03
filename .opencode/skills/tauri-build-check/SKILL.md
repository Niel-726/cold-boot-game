---
name: tauri-build-check
description: Verifies the Tauri v2 shell for COLD BOOT. Checks src-tauri/capabilities/default.json permissions, native window close (Shut Down), local dossier .txt export, TypeScript strict compilation, and the Vite production build. Use before shipping or after changing src-tauri, saveStore, export, or build config.
---

# Tauri Build Check

## Hard invariants

1. `src-tauri/capabilities/default.json` includes `core:default`, `core:window:allow-close`, `fs:default`, and `fs:allow-write-text-file` for `$APPLOCALDATA/*` and `$DOCUMENT/*`.
2. `TAURI` detection uses `isTauri()` from `@tauri-apps/api/core`; browser mode must never call a Tauri API.
3. `Shut Down` calls `getCurrentWindow().close()` in Tauri and shows a browser notice otherwise.
4. The ending screen exports `COLD BOOT Case Dossier.txt` through `writeTextFile` in Tauri and a Blob download in the browser.
5. Auto-save uses `localStorage` in the browser and `BaseDirectory.AppLocalData` in Tauri.
6. TypeScript strict compilation and the Vite production build both pass with no warnings.

## Procedure

1. Validate the capability manifest:

   ```powershell
   node -e "const c=require('./src-tauri/capabilities/default.json');const p=JSON.stringify(c.permissions);for(const need of ['core:window:allow-close','fs:allow-write-text-file','fs:allow-read-text-file','fs:allow-exists','fs:allow-remove'])if(!p.includes(need))throw new Error('missing '+need);console.log('capabilities ok')"
   ```

2. Confirm the Rust plugin and config:

   ```powershell
   Get-Content src-tauri\src\lib.rs
   Get-Content src-tauri\tauri.conf.json
   ```

3. Type-check, validate clues, and build:

   ```powershell
   npx tsc --noEmit
   npx tsx scripts/validate-clues.ts
   npm run build
   ```

4. Build the Tauri bundle only when the Rust toolchain is installed:

   ```powershell
   npm run tauri:build
   ```

   If `cargo` is missing, record it as not verified instead of claiming a pass.

5. Confirm the dossier text is generated in memory and written only through the allowed document path. It must not touch the host filesystem in browser mode.

## Pass criteria

- Capability check prints `capabilities ok`.
- `npx tsc --noEmit` exits zero.
- `npm run build` completes and writes `dist/`.
- Native close and dossier export are present in `src/ui/App.tsx`.
