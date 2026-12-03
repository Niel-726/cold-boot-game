---
name: forensic-graph-auditor
description: Audits the COLD BOOT clue graph in src/data/worldData.ts and scripts/validate-clues.ts. Proves a 35-45 minute multi-hop chain with no single-file password leak, no unreachable clue node, and no dead end across four phases and four endings. Use after any change to world_data.json, timeline slots, hint cards, access credentials, or ending logic.
---

# Forensic Graph Auditor

## When to use

- `src/data/world_data.json` or `src/data/worldData.ts` changed.
- Timeline slots, hint cards, credentials, vault archives, or ending paths changed.
- A playtester reports "I have the answer but the game will not let me continue".

## Hard invariants

1. Every credential requires at least two independent source artifacts.
   No file may contain the final relay password, full vault key, XOR key plus ciphertext, or C2 address as a complete pair.
2. Every node in `clueDependencies` is reachable from `clueRoots` using only real evidence IDs that exist in artifacts, emails, chats, or the synthetic evidence set.
3. No dead ends: every dependency chain ends in one of `coverup`, `surgical`, `scorched`, `incomplete`.
4. All four phases are solvable in order. Milestones advance only through `evaluateProgress`.
5. All four endings are reachable by command paths, including the retainer-only cover-up path.
6. `estimatedMinutes` stays `[35, 45]` and clutter stays within 25-45 percent of artifacts.

## Procedure

1. Run the validator:

   ```powershell
   npx tsx scripts/validate-clues.ts
   ```

2. Run the unit and shell tests:

   ```powershell
   npx vitest run
   ```

3. Inspect the data directly:

   ```powershell
   node -e "const d=require('./src/data/world_data.json'); console.log(d.clue_dependencies); console.log(d.clue_roots); console.log(d.timeline_slots);"
   ```

4. For every credential in `access_credentials`, grep all artifact bodies and messages for the full value. It must never appear as a single complete string.

5. For every `accepts` entry in a timeline slot, confirm the evidence ID exists and can be pinned.

6. Walk the four ending paths with the validator's `assertAllEndingsSolvable`. If an ending needs a new state flag, add it to both `GameState` and `gameStateFromUnknown`.

## Pass criteria

- Validator prints the dependency, slot, and ending counts with no assertion failure.
- Every ending path is asserted in `scripts/validate-clues.ts`.
- No credential value is readable in one artifact.
- Phase 4 cannot soft-lock: killing the wiper before the firewall block must still respawn it, and every ending must stay reachable.