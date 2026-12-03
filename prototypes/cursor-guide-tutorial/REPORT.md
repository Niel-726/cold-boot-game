<!-- PROTOTYPE - NOT FOR PRODUCTION
Question: Does a cursor-following highlight + target spotlight + coach card teach a 3-step desktop loop without blocking the player?
Date: 2026-12-03 -->

## Prototype Report: Cursor Guide Tutorial

### Hypothesis
A tutorial that (a) draws a glowing reticle on the cursor, (b) spotlights the next correct control, and (c) shows a small step card will teach a multi-app desktop loop faster than text alone, without stealing clicks or blocking play.

### Approach
One self-contained `index.html` (no build, no production imports) simulating three panels: NetComm, Explorer, Terminal. Three steps: Pin the email, Restore the file, run `fsck`. The reticle follows `mousemove`; a dashed spotlight frames the current target and pulses; the reticle and spotlight turn green when the pointer is within 80px of the target centre. A fixed coach card shows `STEP n/3`, the directive and a hint. Wrong clicks and a wrong terminal action surface a nudge instead of advancing. Built and iterated in ~20 minutes.

### Result
The loop works end to end. All three steps advanced on the correct control. The spotlight and reticle read clearly against the dimmed board. Clicks pass through the guide layer (`pointer-events: none`) — the prototype never blocked an input. The one real bug was a first-load drift: the spotlight slid in from the top-left because `transition: all` animated `left/top` from 0,0. Scoping the transition to `border-color`/`box-shadow` fixed it. The wrong-command guard correctly held the player on step 3 rather than letting them skip.

### Metrics
- Step times (Playwright-driven, not human): 467 ms, 211 ms, 215 ms.
- Misclicks: 0. Intentional nudges: 1 (Run pressed with empty command).
- Iteration count: 2 (initial build + first-frame transition fix).
- Feel: reticle tracked the pointer with no visible lag; spotlight snap reads as intentional guidance, not a blocker (subjective, single observer).
- Note: Playwright moves the mouse instantly, so step times understate real human pace.

### Recommendation: PROCEED

The concept answers the question cleanly: cursor-following highlight plus a spotlight plus a 2-line coach card guides a 3-step loop and does not block input. The prototype proves the interaction, not the content. One caveat shapes the production approach: `cursor: none` with a custom reticle is an accessibility risk (low-vision users, high-contrast mode, pointer devices that differ). Proceed by keeping the native cursor and drawing the halo *around* it, not replacing it.

### If Proceeding
- Integrate into the existing `TutorialCoach` (it already runs a `requestAnimationFrame` measurement loop and draws bracket highlights on `data-tutorial-target`). Add the reticle halo and magnetic-snap state there; do not rebuild the step engine.
- Keep `pointer-events: none` on all guide layers; keep the native cursor.
- Gate the pulse on `prefers-reduced-motion`; keyboard users must still see a focus ring on the target.
- Cache target rects; recompute only on step change, scroll and resize — no per-frame layout reads.
- Estimated production effort: 4-6 hours including accessibility pass and one e2e test per step.

### Lessons Learned
- Never put `transition: all` on a positioned highlight — it animates the first placement from 0,0. Transition only the properties meant to animate.
- A spotlight with `box-shadow: 0 0 0 100vmax` is a cheap, reliable way to dim everything except the target, and costs no extra DOM.
- The user's phrase "highlights on cursor" is best read as *highlight anchored to the cursor*, not *replace the cursor*. The prototype confirms the anchored version is safer.

### Files
- `index.html` — the prototype.
- `drive.mjs` — Playwright run that clicks through all three steps and records metrics.
- `shot-1-start.png`, `shot-2-near-target.png`, `shot-3-complete.png` — captured states.

### Production update (2026-12-03)
Shipped into `src/components/TutorialCoach.tsx` and `src/ui/desktop.css`:
- Cursor halo follows the real pointer; the native cursor is kept (`cursor: auto`).
- Target brackets and the halo turn green near the target (magnetic snap).
- Coach card body is click-through; only its buttons capture pointer events.
- Target rect is measured on mount/step change and refreshed on scroll/resize instead of every frame.
- `prefers-reduced-motion` already disables the pulse and transitions globally.
- Added shell styles for the tutorial (`tutorial-desktop`, `tutorial-body`, `tutorial-icons`, `tutorial-pane`).

Verified: `tsc --noEmit`, `validate:clues`, and `build:single` pass; 9/9 Playwright integration tests and 16/16 unit tests pass, including a new 7-step tutorial walkthrough. Visual check: `production-step1.png`.

