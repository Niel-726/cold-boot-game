# COLD BOOT — completion plan

Date: 2026-12-02
Ship target: web / itch.io (folder build). Tauri bundle is deferred.

## Status

Stage: Production code, Polish in progress. No `production/stage.txt` override.

| Gate | Verdict |
|---|---|
| Production → Polish | CONCERNS — tests pass, but no playtest report and two open bugs |
| Polish → Release | FAIL — no QA sign-off, release checklist, metadata or native build check |

## Checks that pass

- `npm run test:unit` — 16/16
- `npm run test:e2e` — 8/8, no console errors
- `npm run validate:clues` — 29 dependency nodes, 4 timeline slots, 6 ending paths
- `npx tsc --noEmit`, `npm run build`, `npm run build:single`
- No Unicode emoji in `src/`
- Tauri capability manifest has all required permissions
- No full credential appears in any single artifact or message
- All 8 shipped images are referenced; none orphaned; all valid JPEG

Not verified: Rust/Tauri native build (`cargo` absent), performance profiling, human playtest.

## Open bugs (fix first)

1. `src/gameplay/reducer.ts:133-135` — `firewall --block` sets `watchdogRunning = false`, but the next one-second tick sets it back to true because the wipe timer is already below the watchdog threshold. TaskMonitor and `ps` then show ACTIVE instead of ISOLATED. Fix: gate the watchdog start on `!state.intrusion.firewallBlocked`. One line.
2. `src/ui/App.tsx:961` and `src/gameplay/reducer.ts:305-307` — "REVEAL FIELD ADVISORY" does not reveal a hint; it only increments `hintsViewed`, which lowers the dossier rank. Hints already appear when the tier rises. Fix: delete the button and the `REVEAL_HINT` action.

Lower priority: three artifact-access gates disagree (`reducer.ts:88-96`, `commands.ts:35-42`, `App.tsx:87-95`); redundant `evaluateProgress` calls; leftover `probe.tmp.mjs`.

## Image work

Existing raster art (8 files): wallpaper, 4 CCTV stills, 3 portraits (Vance, Mercer, Krell). The other 39 directory employees use the procedural Canvas fallback, so portraits are art polish, not a playability blocker.

Portraits to generate (all 39), one full-slug filename each:

Imani Okafor, Jun Park, Mara Chen, Sofia Alvarez, Niko Petrov, Priya Raman, Luca Moretti, Hana Sato, Omar Haddad, Greta Lind, Isaac Bell, Noor Rahman, Elias Romero, Tess Morgan, Wei Lin, Anika Bose, Mateo Silva, Ruth Okoye, Caleb Wright, Yara Haddad, Milan Kovac, Zoe Fischer, Darius Cole, Linh Tran, Asha Ndlovu, Pavel Novak, Mina Park, Gabriel Costa, Eve Sinclair, Samira Yusuf, Theo Anders, Yuki Tanaka, Amara Mensah, Rafael Costa, Nell Brooks, Kofi Owusu, Mira Jovanovic, Ben Adler, Leila Farouk.

Filename rule: `portrait_<first>_<last>.jpg` (drop "Dr."). Names and roles live in `src/data/world_data.json`.

Shared prompt template: *"Late-1990s corporate personnel ID photograph of {name}, {role} at {station} in a research facility, neutral studio grey-green backdrop, muted phosphor-green and amber colour grade, slight film grain, head-and-shoulders, square 1:1 institutional badge-photo framing, no text, no logo, no watermark."* Negative: *"no emoji, no illustration, no cyberpunk neon, no weapons, no text."*

Code wiring: replace the 3-entry `portraitAssets` map at `src/ui/App.tsx:112-116` with one name-to-filename function, and rename the three existing files to full slugs. A missing file still falls back to procedural art, so generation can be gradual.

Optional: `cam03` is labelled airlock but `cctvAsset()` returns the corridor still. Generate `cctv_airlock_0155.jpg` and add one branch.

Blocker on 2026-12-02: image generation failed with "Insufficient balance" from the pay-as-you-go image provider. No portraits were produced. Top up OpenCode credits, then rerun the batch.

## Asset hygiene

- 8 images total ~28 MB (2.4–4.1 MB each, 2048–2752 px). Recompress to 1280×720 for wallpaper/CCTV and 512×512 for portraits at quality ~75 → roughly 1–2 MB total. Matters for itch.io first load.
- `assets/provenance.yaml` has no entries for the 8 shipped images. Add them.
- `design/game-brief.md` lines 13 and 37 state all art is code-generated. Adding AI portraits contradicts that; update the brief if the portraits ship.

## Ordered work

1. Fix the two open bugs (~15 min).
2. Top up image credits; generate the 39 portraits; wire the loader (~50 min).
3. Recompress the 8 images (~10 min).
4. Add provenance entries (~10 min).
5. Write a short playtest/QA note from the brief's "After play" list to clear the Polish gate (~15 min).
6. Defer Tauri icons, metadata and native build check until a desktop target is chosen.

Studio docs (GDDs, ADRs, sprint plans) are absent. They do not affect the shipped game; skip unless the project becomes team-run.
