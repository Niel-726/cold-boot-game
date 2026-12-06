# COLD BOOT — completion plan

Date: 2026-12-02, updated 2026-12-03 (M1 hardening)
Ship target: web / itch.io (folder build). Tauri bundle is deferred.

## Status

Stage: Release candidate hardening on `release/v0.1.0`. No `production/stage.txt` override.

| Gate | Verdict |
|---|---|
| Production → Polish | PASS — open bugs fixed, 17/17 unit, 9/9 e2e |
| Polish → Release | CONCERNS — no human playtest report yet; asset, provenance and brief work is done |
| Release | CONCERNS — RC built (`build/COLD-BOOT-web.zip`, 1.26 MB) and gates green; blocked only on the playtest and a store page |

## Release candidate (2026-12-03)

- `build/COLD-BOOT-web.zip` — 48 entries (1.26 MB): `index.html` plus `assets/` at the root, relative paths, no server needed. Gitignored.
- Smoke: boot → sign-in → retainer notice → desktop → tutorial (7/7 steps) → Explorer, NetComm, Intranet, Inspectra, TaskMonitor, CaseFile, sh_prompt → ending screen render, all covered by `tests/integration/desktop.spec.ts`.
- Ending reachability for all 6 paths is proven at the logic layer by `scripts/validate-clues.ts`, not by UI clicks.
- Screenshots for the store page: `design/shot-desktop.png`, `design/shot-directory.png`.
- Tutorial UX pass (2026-12-03): the header and taskbar now take layout space instead of floating over the app nav; file rows give the name the width and keep Open compact; checkboxes no longer inherit the 130px toolbar input width (this also fixes the desktop Explorer); CaseFile slots, Inspectra cards and the terminal form fit the pane. Follow-up (2026-12-06): the floating coach card became a reserved mission bar between the pane and the taskbar, so it can no longer cover a button or field (it used to park over the terminal input when the current step pointed at another app); the compact `<=820px` app-window height override now skips the tutorial pane. Visual record: `design/tut-netcomm.png`, `design/tut-home-dot.png`.
- Beginner pass (2026-12-06): Field Manual gains `00. Start Here` (no coding needed, goal, apps, terminal, pinning, getting unstuck) and `05. Tips & Glossary`; the boot screen labels CASE #000 as the no-coding starting point; `help` and unknown-command replies point to F1; the tutorial terminal and mount directives spell out exactly what to type. E2E covers the beginner path.
- Code review + balance pass (2026-12-06): one artifact gate in `progression.ts` now serves Explorer, `sh_prompt` and the reducer (the three copies disagreed on purged `/tmp` files and a wiped vault); `throttle` always adds its 30 seconds (the old cap made the first, obvious throttle do nothing); the TaskMonitor countdown bar is clamped to 100%; `firewall` now refuses a pre-mount block, so knowing the C2 address from the decrypted manifest cannot skip the whole intrusion. New unit tests cover each. Balance audit found no dead end: every timeline slot accepts evidence from `/var/log` or chats, which the `/tmp` purge cannot delete, and a timeout ends the case instead of soft-locking it.

## Checks that pass

- `npm run test:unit` — 20/20
- `npm run test:e2e` — 12/12, no console errors
- `npm run validate:clues` — 29 dependency nodes, 4 timeline slots, 6 ending paths
- `npx tsc --noEmit`, `npm run build`, `npm run build:single`
- No Unicode emoji in `src/`
- Tauri capability manifest has all required permissions
- No full credential appears in any single artifact or message
- All 47 shipped images are referenced; none orphaned; all valid JPEG
- Shipped asset weight: 1.14 MB for 47 files (`dist-single` totals 1.57 MB)

Not verified: Rust/Tauri native build (`cargo` absent), performance profiling, human playtest.

## Open bugs (both fixed 2026-12-03)

1. ~~`src/gameplay/reducer.ts:133-135` — `firewall --block` sets `watchdogRunning = false`, but the next one-second tick sets it back to true because the wipe timer is already below the watchdog threshold.~~ Fixed by gating the watchdog on `!state.intrusion.firewallBlocked`; regression test in `tests/unit/gameplay.test.ts`.
2. ~~`src/ui/App.tsx:961` and `src/gameplay/reducer.ts:305-307` — "REVEAL FIELD ADVISORY" does not reveal a hint; it only increments `hintsViewed`, which lowers the dossier rank.~~ Fixed by deleting the button, the `REVEAL_HINT` action and its copy.

~~Known inconsistency, left for after the playtest: the artifact-access gate exists three times with different rules — `isValidArtifactAccess` (`reducer.ts:87-95`) allows a purged `/tmp` file and a wiped vault, `artifactAvailable` (`App.tsx:91-99`) allows a wiped vault, and only `canReadArtifact` (`commands.ts:34-42`) applies both.~~ Fixed 2026-12-06: all three call the exported `canReadArtifact` in `progression.ts`. `probe.tmp.mjs` is gone.

## Image work (done 2026-12-03)

All 39 directory portraits were cropped from the AI-generated contact sheet `assets/Employees.jpg` by `scripts/extract-employees.mjs` and written to `public/assets/portrait_<first>_<last>.jpg` at 256×256. The existing `portraitAssets` map already covers all 42 names, so no UI change was needed. Duplicate and unreadable tiles on the sheet were skipped; the first readable occurrence wins. The 3 cast portraits (Vance, Mercer, Krell) keep their larger standalone images.

If the sheet is regenerated, update the grid geometry and the tile table in `scripts/extract-employees.mjs` together. Prompt template used for the sheet: *"Late-1990s corporate personnel ID photograph, neutral studio grey-green backdrop, muted phosphor-green and amber colour grade, slight film grain, head-and-shoulders, square 1:1 institutional badge-photo framing, no text, no logo, no watermark."*

Optional and not done: `cam03` is labelled airlock but `cctvAsset()` returns the corridor still.

## Asset hygiene (done 2026-12-03)

- Recompressed with `scripts/optimize-assets.mjs`: wallpaper and 4 CCTV stills to 1280×720, the 3 cast portraits to 512×512, JPEG quality 75. Total shipped art went from 27.6 MB to 1.14 MB; the whole `dist-single` build is 1.57 MB.
- `assets/provenance.yaml` now has 48 entries: one per shipped file plus the unshipped contact sheet, with real paths (`public/assets/...`). No `placeholder: true` records remain.
- `design/game-brief.md` corrected: the brief no longer claims all art is code-generated; icons, effects and audio still are, the 47 rasters are AI-generated.

## Ordered work

1. ~~Fix the two open bugs~~ done.
2. ~~Generate the 39 portraits and wire the loader~~ done via contact-sheet extraction, no loader change needed.
3. ~~Recompress the 8 images~~ done.
4. ~~Add provenance entries~~ done.
5. **Next:** write a short playtest/QA note from the brief's "After play" list to clear the Polish gate.
6. Defer Tauri icons, metadata and native build check until a desktop target is chosen.

Studio docs (GDDs, ADRs, sprint plans) are absent. They do not affect the shipped game; skip unless the project becomes team-run.
