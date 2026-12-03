---
name: diegetic-ui-verifier
description: Verifies AegisOS v4.2 diegetic UI mechanics in src/ui/App.tsx and src/ui/desktop.css. Checks window z-index stacking, viewport clamping, public/assets raster loading with Canvas fallback, Inspectra CCTV scrubbing plus 2.5x magnifier and FFT waveform, CaseFile timeline contradictions, and zero emoji in src/. Use after any UI, asset, or CSS change.
---

# Diegetic UI Verifier

## Hard invariants

1. Every opened window gets a strictly increasing `z` value and the newest window is on top.
2. Dragged windows stay inside the desktop: `x >= 0`, `y >= 40`, right edge and bottom edge inside the viewport.
3. Real assets load from `public/assets/` and every consumer falls back to a Canvas render on `img.onerror`. A missing file must never leave a blank box or throw.
4. CCTV shows the three Rack 04 frames `02:13:40`, `02:14:15`, `02:14:52`; the slider, frame chips, and captions agree.
5. The magnifier is exactly 2.5x and follows the pointer without leaving the frame.
6. The audio visualizer keeps a clarity meter that works while muted and exposes the FFT waveform.
7. CaseFile verifies timeline links against `slot.accepts`, shows the Mercer contradiction, and keeps the final seal locked until three verified links plus `/vault` or the retainer.
8. No Unicode emoji anywhere in `src/`.

## Procedure

1. Run the emoji scan:

   ```powershell
   node -e "const fs=require('fs'),p=require('path');let bad=[];for(const f of (function walk(d){return fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(p.join(d,e.name)):[p.join(d,e.name)])})('src')){if(!/\.(ts|tsx|css|json)$/.test(f))continue;const t=fs.readFileSync(f,'utf8');for(const m of t.matchAll(/\p{Extended_Pictographic}/gu))bad.push(f+':'+m.index)}if(bad.length){console.error(bad);process.exit(1)}console.log('no emoji')"
   ```

2. Confirm assets exist and are valid PNG headers:

   ```powershell
   Get-ChildItem public\assets | Select-Object Name,Length
   node -e "const fs=require('fs');for(const f of fs.readdirSync('public/assets'))console.log(f,fs.readFileSync('public/assets/'+f).subarray(1,4).toString())"
   ```

3. Run the unit suite, then the Playwright boot and UI tests:

   ```powershell
   npx vitest run
   npm run build:single
   npx playwright test
   ```

4. Stacking and clamping are covered by `tests/integration/desktop.spec.ts`. Do not remove those assertions.

5. Manual checks in the running app:

   - Drag a window to the bottom-right corner; it must not cross the taskbar.
   - Open Explorer then NetComm; NetComm must be in front.
   - In Inspectra, step all three Rack 04 frames, toggle Night Vision and High Contrast, and hover the lens over the person and the ajar door.
   - Mute audio, tune each bandpass to its target, and confirm the waveform and clarity meter still respond.
   - Link an incorrect evidence item to a CaseFile slot and confirm `CHECK`, then fix it.

## Pass criteria

- Emoji scan exits zero.
- `npm run build:single` and Playwright pass with no console errors.
- No blank CCTV or portrait when an asset is deleted (fallback still renders).
- Magnifier reads 2.5x in code and in the UI label.
- Final seal stays disabled with fewer than three verified links.