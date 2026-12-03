---
name: tutorial-case-architect
description: Design and verify non-intrusive, diegetic onboarding for complex desktop mystery games. Use when adding a guided tutorial case, live HUD spotlights, or an interactive field manual to a desktop mystery game.
---

# Tutorial Case Architect

Design and verify non-intrusive, diegetic onboarding for complex desktop mystery games. Every core mechanic must be taught through a self-contained mini-case with live target-element spotlights and zero soft-locks.

## Invariants

1. The tutorial is isolated: a separate dataset and state path, never mixed into the main campaign's clue graph or saves.
2. Every step has exactly one active target carrying `data-tutorial-target="<step_id>"`.
3. The spotlight never covers its target: brackets sit outside, the directive card is anchored beside it.
4. Auto-advance fires the instant the required action happens; Skip Step and Exit Tutorial are always available.
5. No step can soft-lock: every required item is reachable before it is needed, and skipping leaves the case playable.
6. Completion unlocks the campaign; nothing in the tutorial blocks the main case.
7. No Unicode emoji. All player-facing strings are plain ASCII or typographic punctuation.

## Procedure

1. Define the step table: id, app, target selector, directive, and completion predicate.
2. Build the isolated dataset with all credentials split across at least two sources.
3. Implement the coach as a read-only overlay that measures the live target with `getBoundingClientRect()` on each render and on scroll/resize.
4. Wire a procedural confirmation chime on step completion.
5. Add a searchable field manual with four sections, reachable from desktop, taskbar, F1 and `manual`.
6. Validate both cases in `scripts/validate-clues.ts`, then run `npx tsx scripts/validate-clues.ts`, `npx tsc --noEmit` and `npm run build`.

## Pass criteria

- Validator covers both datasets with no assertion failure.
- TypeScript and production build pass with zero errors.
- Every step target exists in the DOM while that step is active.
- Skipping any step still reaches the completion screen.
- No emoji in `src/` or the skill.
