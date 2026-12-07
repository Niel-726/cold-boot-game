# COLD BOOT

A single-player, diegetic desktop mystery. You sit at a fictional workstation, open apps, read files and messages, reconstruct a timeline, and decide what to expose before a remote wiper destroys the evidence.

Built for the web (itch.io / folder build). No backend, no real network access, no coding knowledge required.

## Story

Aegis Research Facility has had an incident. A $14.5M transfer for the Chronos model weights went to Helix-Vanguard, the incident report was altered after approval, and the night technician is being set up to take the blame. Buried in the same vault are unredacted employee biometric profiles.

You are the contractor auditing the recovery from Dr. Elena Vance's account. Collect the evidence, reconstruct at least three timeline entries, and choose:

- **Corporate Cover-Up** - submit the sanitized report that blames the technician.
- **Whistleblower Leak** - send the fraud archive to the press; biometrics stay protected.
- **Whistleblower Leak / Privacy Breach** - send everything, exposing the fraud and the employees.
- **Incomplete Audit** - submit a report with a wrong timeline link, or let the wiper finish.

## Gameplay and mechanics

- **AegisOS desktop** - movable, resizable, focusable windows; taskbar, clock, mute, pause and shutdown.
- **Apps** - Explorer (files, metadata, Recycle Bin), NetComm (mail and chat), Intranet (wiki, 42-person directory, roster, reset portal), Inspectra (CCTV frames, 2.5x magnifier, audio bandpass, hex headers), TaskMonitor, CaseFile, sh_prompt, Settings, Field Manual.
- **Evidence** - open files, emails and chats; pin useful items to CaseFile; slot evidence into four timeline points (`01:19`, `01:55`, `02:10`, `02:14`). Links are graded once, on submission, so a wrong link is a real risk rather than an instant CHECK badge.
- **Verdict gate** - three linked timeline entries plus a mounted `/vault` unlock the final report. A wrong link produces the incomplete audit instead of the cover-up.
- **Terminal** - a simulated shell of fixed phrases, not programming: `ls`, `cat`, `grep`, `fsck`, `decode_base64`, `xor_decrypt`, `nmap`, `ssh`, `tar`, `mount`, `firewall`, `ps`, `throttle`, `kill`, `netstat`, `scp`, `help`, `hint`.
- **Vault and intrusion** - decrypting the XOR manifest starts a 120-second wipe countdown. Block the C2 route from the manifest, throttle the wiper once for +30 seconds, and terminate the active PID before mounting and submitting. The watchdog respawns the wiper until the route is blocked, and the press node (a separate address in the manifest) stays sealed until the manifest is decrypted. Pre-blocking before the wiper is live is refused, so the defense cannot be skipped.
- **Persistence** - progress saves automatically; Settings can reset the investigation with a two-click confirm.
- **Onboarding** - `CASE #000: AEGIS CALIBRATION SANDBOX` is a 10-minute guided tutorial that teaches every tool without blocking controls. The Field Manual has a `00. Start Here` section and a `05. Tips & Glossary` for non-programmers.
- **Guidance and emphasis** - the desktop icon for the suggested next app carries an amber marker, the case panel promotes the one action that matters now (defend, submit, or link entries), a live wiper chip stays in the topbar while the countdown runs, filled timeline slots are marked and can be cleared, pinned evidence already in a slot is outlined, and TaskMonitor spotlights the next defense button.
- **Accessibility** - mute, pause (`P` / `Esc`), CRT scanline and high-contrast toggles, large text, keyboard `F1` manual, and an audio clue that stays solvable while muted.

## Tech

- **TypeScript + React + Vite** for the UI and game shell.
- **Tauri v2** wrapper for a future desktop build; native bundle generation is deferred.
- **No backend** - all filesystem, mail, network, SSH, firewall and press-node behaviour is local simulated state. Nothing touches the host OS or sends traffic.
- **Data-driven** - story, clues, mail, directory, endings, timeline slots, hint cards and access values live in `src/data/world_data.json`; numeric tuning lives in `data/config.json`.
- **Art and audio** - 47 AI-generated raster stills plus procedural canvas icons, CCTV and waveform rendering; synthesized Web Audio. No emoji, no recorded audio, no external artwork.
- **Tests** - Vitest unit tests, Playwright end-to-end tests against the single-file build over `file://`, and `scripts/validate-clues.ts`, which proves clue reachability and all six ending paths.
- **Runtime** - Node `^22.12 || ^24 || >=26`.

## Project layout

```
src/gameplay/   reducer, commands, progression, types
src/data/       world_data.json, worldData.ts, tuning.ts, uiCopy.ts, tutorialData.ts
src/ui/         App.tsx, desktop.css, icons
src/components/ FieldManual, TutorialCase, TutorialCoach
src/core/       saveStore, soundEngine, proceduralArt
scripts/        validate-clues.ts, asset tooling
tests/          unit and integration suites
data/           config.json
public/assets/  shipped raster stills
design/         brief, completion plan, screenshots
```

## Run, build, test

```bash
npm install
npm run dev          # local dev server
npm run build        # typecheck + production web build
npm run build:single # typecheck + single-folder build used by e2e
npm test             # unit + e2e
npm run validate:clues
```

The release artifact is `build/COLD-BOOT-web.zip` (about 1.26 MB), containing `index.html` and `assets/` with relative paths. No server is required.

All answers, commands and ending triggers for QA: `CHEATSHEET.md`.

## Status

Release candidate on `release/v0.1.0`. Gates green: TypeScript, 22/22 unit, 12/12 e2e, clue validation, and the single-folder build. Outstanding: human playtest and store-page/itch.io upload.
