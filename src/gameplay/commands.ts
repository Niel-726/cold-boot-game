import { config } from '../data/tuning';
import {
  accessCredentials,
  artifacts,
  intrusion,
  vaultArchives,
} from '../data/worldData';
import type { CommandResult, GameState } from './types';
import { canReadArtifact, evaluateProgress, finalSealUnlocked, markProgress, recordArtifactOpened, recordFailure, verifiedTimelineCount } from './progression';

// Implements the simulated shell and intrusion commands in design/game-brief.md.
const VIRTUAL_DIRECTORIES = [
  '/home/vance',
  '/home/shared',
  '/tmp',
  '/var/log',
  '/relay',
  '/vault',
  '/tmp/chronos_fraud_audit',
  '/tmp/chronos_fraud_audit/finance',
  '/tmp/chronos_fraud_audit/telemetry',
  '/tmp/staff_biometrics_unredacted',
  '/tmp/staff_biometrics_unredacted/profiles',
] as const;

function resolvePath(path: string, cwd: string): string {
  if (path.startsWith('/')) return path.replace(/\/+/g, '/').replace(/\/$/, '') || '/';
  return `${cwd}/${path}`.replace(/\/+/g, '/').replace(/\/$/, '');
}

function findArtifact(path: string): (typeof artifacts)[number] | undefined {
  return artifacts.find((artifact) => artifact.path === path);
}

function appendOutput(state: GameState, lines: string[]): GameState {
  return { ...state, terminalOutput: [...state.terminalOutput, ...lines].slice(-100) };
}

function fail(state: GameState, message: string, countsAsAttempt = true): GameState {
  // Only a genuine wrong deduction counts. Unknown verbs, bad paths and syntax
  // errors are interface friction, not investigative failure.
  const next = countsAsAttempt ? recordFailure(state) : state;
  return appendOutput(next, [message]);
}

function decodeBase64(value: string): string {
  const normalized = value.trim();
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(normalized)) return '';
  return new TextDecoder().decode(Uint8Array.from(atob(normalized), (character) => character.charCodeAt(0)));
}

function finishWithLines(state: GameState, lines: string[]): CommandResult {
  return { state: appendOutput(state, lines), output: lines };
}

export function executeTerminalCommand(state: GameState, rawCommand: string): CommandResult {
  const command = rawCommand.trim();
  if (!command) return { state, output: [] };
  const tokens = command.split(/\s+/);
  const verb = (tokens.shift() ?? '').toLowerCase();
  const argument = tokens.join(' ');
  let next = { ...state, terminalHistory: [...state.terminalHistory, command].slice(-80) };

  if (next.intrusion.fakeSessionVisible && (command === '^C' || command.toLowerCase() === 'ctrl+c')) {
    next = { ...next, intrusion: { ...next.intrusion, fakeSessionVisible: false, fakeSessionTriggered: true } };
    return finishWithLines(next, ['[WALL] Re-authentication overlay dismissed with Ctrl+C.']);
  }

  switch (verb) {
    case 'man':
    case 'help':
      return finishWithLines(next, [
        'No coding needed: type a command exactly as shown, then press Enter. F1 opens the plain-English Field Manual.',
        'help | hint | clear | pwd | whoami | ls -la | cd <path> | cat <file> | grep <term> <file> | grep -r <term> [path]',
        'nmap <subnet> | ssh <user>@<ip> <password> | exit | fsck <file> | decode_base64 <string|file>',
        'ping <host> | netstat | hexview <file> | tar -tzf <archive> | tar -xzf <archive>',
        'xor_decrypt <file> <hexkey> | mount /vault <key>',
        'firewall --block <ip> | ps | throttle <pid> | kill <pid> | scp <file> press@198.51.100.77',
        'All commands use the simulated AegisOS filesystem. No packets leave this page.',
      ]);
    case 'clear':
      return { state: { ...next, terminalOutput: [] }, output: [] };
    case 'pwd':
      return finishWithLines(next, [next.terminalCwd]);
    case 'whoami':
      return finishWithLines(next, ['contractor / recovered operator account: elena.vance']);
    case 'hint':
      if (!next.auditAssistUnlocked) {
        return finishWithLines(next, ['[AuditAssist] Investigation progressing normally. No field advisory triggered.']);
      }
      if (next.hintTier < 1) return finishWithLines(next, ['[AuditAssist] Field Advisory is unlocked. Open CaseFile / AUDIT ASSIST.']);
      return {
        state: { ...appendOutput(next, [`[AuditAssist] ${next.currentMilestone}: advisory tier ${next.hintTier}.`]), hintsViewed: next.hintsViewed + 1 },
        output: [`[AuditAssist] ${next.currentMilestone}: advisory tier ${next.hintTier}.`],
      };
    case 'ls': {
      const directory = tokens.find((token) => token.startsWith('/')) ?? next.terminalCwd;
      const includeHidden = tokens.some((token) => /^-[a-z]*a[a-z]*$/.test(token));
      if (directory === '/vault' && !next.vaultMounted) return finishWithLines(next, ['Permission denied: /vault is not mounted.']);
      if (directory === '/relay' && !next.remoteMounted) return finishWithLines(next, ['Permission denied: relay session is not authenticated.']);
      const listed = artifacts
        .filter((artifact) => artifact.path.slice(0, artifact.path.lastIndexOf('/')) === directory)
        .filter((artifact) => !artifact.hidden || includeHidden)
        .filter((artifact) => !artifact.deleted || next.handoffRecovered)
        .filter((artifact) => canReadArtifact(next, artifact))
        .map((artifact) => artifact.title);
      const display = listed.length > 0 ? listed.join('  ') : '(empty)';
      return finishWithLines(next, [`${directory}`, display]);
    }
    case 'cd': {
      const destination = resolvePath(argument || '/home/vance', next.terminalCwd);
      if (!VIRTUAL_DIRECTORIES.includes(destination as (typeof VIRTUAL_DIRECTORIES)[number])) {
        return finishWithLines(next, [`No such virtual directory: ${destination}`]);
      }
      if (destination === '/vault' && !next.vaultMounted) return finishWithLines(next, ['Permission denied: vault is locked.']);
      if (destination === '/relay' && !next.remoteMounted) return finishWithLines(next, ['Permission denied: relay is not authenticated.']);
      return finishWithLines({ ...next, terminalCwd: destination }, [`working directory: ${destination}`]);
    }
    case 'cat': {
      const path = resolvePath(argument, next.terminalCwd);
      const artifact = findArtifact(path);
      if (!artifact) return finishWithLines(next, ['No such file in the simulated filesystem.']);
      if (!canReadArtifact(next, artifact)) return finishWithLines(next, ['Permission denied or file unavailable.']);
      next = recordArtifactOpened(next, artifact.id);
      if (artifact.id === 'auth_dump' && !next.authRepaired) {
        return finishWithLines(next, ['[CRC MISMATCH] Run fsck /var/log/auth_dump.corrupt to recover the payload.']);
      }
      return finishWithLines(next, [artifact.body]);
    }
    case 'grep': {
      const recursive = tokens[0] === '-r';
      if (recursive) tokens.shift();
      const lastToken = tokens.at(-1);
      const rootToken = recursive && lastToken && (lastToken.startsWith('/') || lastToken === '.')
        ? tokens.pop()
        : undefined;
      const term = tokens.join(' ').replace(/^["']|["']$/g, '').toLowerCase();
      if (!term) return finishWithLines(next, ['grep: provide a search term.']);
      if (!recursive) {
        const filePath = tokens.pop() ?? '';
        const searchTerm = tokens.join(' ').replace(/^["']|["']$/g, '').toLowerCase();
        const artifact = findArtifact(resolvePath(filePath, next.terminalCwd));
        if (!artifact || !canReadArtifact(next, artifact)) return finishWithLines(next, ['No readable file matched that path.']);
        next = recordArtifactOpened(next, artifact.id);
        const lines = artifact.body.split('\n').filter((line) => line.toLowerCase().includes(searchTerm));
        return finishWithLines(next, lines.length ? lines : ['No matching lines.']);
      }
      const root = rootToken === '.' ? next.terminalCwd : rootToken ? resolvePath(rootToken, next.terminalCwd) : next.terminalCwd;
      const matches: string[] = [];
      for (const artifact of artifacts) {
        const inRoot = artifact.path === root || artifact.path.startsWith(`${root}/`);
        if (!inRoot || !canReadArtifact(next, artifact)) continue;
        const lines = artifact.body.split('\n');
        lines.forEach((line, index) => {
          if (line.toLowerCase().includes(term)) matches.push(`${artifact.path}:${index + 1}:${line}`);
        });
        if (lines.some((line) => line.toLowerCase().includes(term))) next = recordArtifactOpened(next, artifact.id);
      }
      return finishWithLines(next, matches.length ? matches.slice(0, 100) : ['No matching lines.']);
    }
    case 'nmap':
      if (argument !== '10.44.8.0/24') {
        return finishWithLines(next, ['Simulated scan complete: no authorized in-game subnet matched. No network traffic was sent.']);
      }
      next = { ...next, networkScanned: true };
      next = recordArtifactOpened(next, 'dhcp_leases');
      return finishWithLines(next, [
        'SIMULATED SCAN / 10.44.8.0/24',
        '10.44.8.19 AUX-RELAY-NODE / SSH service / unmanaged device',
        'No packets were sent; this result is generated from local case data.',
      ]);
    case 'ping':
      return finishWithLines(next, [
        `SIMULATED ICMP ${argument || 'localhost'}: response 18 ms (case data only).`,
        'No network traffic was sent.',
      ]);
    case 'netstat':
      if (!next.intrusion.active) {
        return finishWithLines(next, ['No active remote sessions in the simulated recovery shell.']);
      }
      next = { ...next, c2AddressDiscovered: true };
      return finishWithLines(next, [
        'Proto  Local endpoint         Remote IP             State        PID',
        `TCP    AEGISOS:49822           ${intrusion.c2Address}:443  ESTABLISHED  ${next.intrusion.activePid}`,
        'Connection data is generated locally from the simulated case state.',
      ]);
    case 'ssh': {
      const [address, password] = tokens;
      const hasCredentialClues =
        next.networkScanned &&
        next.seenArtifacts.includes('it_memo') &&
        next.seenArtifacts.includes('chat_ops') &&
        next.seenArtifacts.includes('directory_vance');
      if (address !== `vance@${intrusion.relayAddress}` || password !== accessCredentials.relay || !hasCredentialClues) {
        return { state: fail(next, 'SSH simulation refused: check the relay address and cross-referenced credential clues.'), output: ['SSH simulation refused: check the relay address and cross-referenced credential clues.'] };
      }
      next = markProgress(next, { sshAuthenticated: true, remoteMounted: true, terminalCwd: '/relay' });
      return finishWithLines(next, [
        'SIMULATED SSH SESSION OPEN / AUX-RELAY-NODE',
        'Remote files are now available in the local virtual filesystem. No network connection was made.',
      ]);
    }
    case 'exit':
      return finishWithLines({ ...next, remoteMounted: false, terminalCwd: '/home/vance' }, ['Relay session closed. Local recovery shell remains active.']);
    case 'fsck': {
      const path = resolvePath(argument, next.terminalCwd);
      if (!path.endsWith('/auth_dump.corrupt')) {
        return { state: fail(next, 'fsck: no recoverable authentication dump at that path.', false), output: ['fsck: no recoverable authentication dump at that path.'] };
      }
      next = markProgress(next, { authRepaired: true });
      next = recordArtifactOpened(next, 'auth_dump');
      return finishWithLines(next, [
        'fsck: CRC repaired; recovered payload:',
        'XOR_KEY=0x4B; Base64 payload retained in auth_dump.corrupt.',
      ]);
    }
    case 'decode_base64': {
      if (!next.authRepaired) {
        return { state: fail(next, 'decode_base64: repair auth_dump.corrupt with fsck first.'), output: ['decode_base64: repair auth_dump.corrupt with fsck first.'] };
      }
      const payload = argument.includes('auth_dump')
        ? artifacts.find((artifact) => artifact.id === 'auth_dump')?.body.split(/\s+/).at(-1) ?? ''
        : argument;
      const decoded = decodeBase64(payload);
      if (!decoded || !decoded.includes('WATCHDOG_PID=6690')) {
        return { state: fail(next, 'decode_base64: payload did not verify against the recovered dump.'), output: ['decode_base64: payload did not verify against the recovered dump.'] };
      }
      next = markProgress(next, { base64Decoded: true });
      return finishWithLines(next, [`${decoded}`, 'Decoded locally from the case payload.']);
    }
    case 'hexview': {
      const path = resolvePath(argument, next.terminalCwd);
      const artifact = findArtifact(path);
      if (!artifact || !canReadArtifact(next, artifact)) return finishWithLines(next, ['hexview: file is missing or unavailable.']);
      next = recordArtifactOpened(next, artifact.id);
      return finishWithLines(next, [
        `FILE: ${artifact.path}`,
        `HEADER: ${artifact.metadata?.header ?? artifact.metadata?.['actualType'] ?? 'No recorded magic bytes.'}`,
        `ACTUAL TYPE: ${artifact.actualType ?? artifact.kind.toUpperCase()}`,
      ]);
    }
    case 'tar': {
      const option = tokens.shift();
      const archivePath = resolvePath(tokens.pop() ?? '', next.terminalCwd);
      const archive = vaultArchives.find((entry) => entry.path === archivePath);
      if (!archive || !next.vaultMounted || next.intrusion.vaultWiped) {
        return finishWithLines(next, ['tar: archive is missing or unavailable; mount /vault first.']);
      }
      const members = archive.memberIds
        .map((id) => artifacts.find((artifact) => artifact.id === id))
        .filter((artifact): artifact is (typeof artifacts)[number] => artifact !== undefined);
      const archiveFile = artifacts.find((artifact) => artifact.path === archive.path);
      if (archiveFile && canReadArtifact(next, archiveFile)) next = recordArtifactOpened(next, archiveFile.id);
      if (option === '-tzf') {
        return finishWithLines(next, [
          `Archive manifest: ${archive.title}`,
          ...members.map((artifact) => artifact.path.slice(`/tmp/${archive.id}/`.length)),
        ]);
      }
      if (option === '-xzf') {
        if (members.length !== archive.memberIds.length) {
          return finishWithLines(next, ['tar: archive manifest references missing virtual members.']);
        }
        next = {
          ...next,
          extractedArchives: next.extractedArchives.includes(archive.id)
            ? next.extractedArchives
            : [...next.extractedArchives, archive.id],
        };
        return finishWithLines(next, [`Extracted ${members.length} virtual files from ${archive.title} into /tmp.`]);
      }
      return finishWithLines(next, ['tar: use -tzf to list or -xzf to extract a simulated archive.']);
    }
    case 'xor_decrypt': {
      const path = resolvePath(tokens[0] ?? '', next.terminalCwd);
      const key = Number.parseInt(tokens[1] ?? '', 16);
      const artifact = findArtifact(path);
      if (
        !artifact ||
        artifact.id !== 'telemetry_export' ||
        !next.authRepaired ||
        !next.base64Decoded ||
        !next.seenArtifacts.includes('telemetry_export') ||
        key !== Number.parseInt(accessCredentials.xorKey, 16)
      ) {
        return { state: fail(next, 'xor_decrypt: repair the dump, decode the payload, inspect the archive magic, and provide the recovered key.'), output: ['xor_decrypt: repair the dump, decode the payload, inspect the archive magic, and provide the recovered key.'] };
      }
      const cipherHex = artifact.metadata?.ciphertextHex;
      if (!cipherHex) return finishWithLines(next, ['xor_decrypt: encrypted manifest data is missing from this case build.']);
      const bytes = cipherHex.split(/\s+/).map((part) => Number.parseInt(part, 16) ^ key);
      const manifest = new TextDecoder().decode(new Uint8Array(bytes));
      next = markProgress(next, { xorDecrypted: true });
      next = recordArtifactOpened(next, 'decrypted_manifest');
      const lines = [`DECRYPTED FRAUD MANIFEST: ${manifest}`, 'Manifest linked to CaseFile as evidence.'];
      if (!next.intrusion.active && next.intrusion.elapsedSeconds === 0 && !next.intrusion.vaultWiped) {
        // Reading the manifest is what trips the wiper; the defense is now the critical path.
        next = {
          ...next,
          intrusion: {
            ...next.intrusion,
            active: true,
            activePid: intrusion.initialPid,
            throttled: false,
            secondsRemaining: config.timing.wiperSeconds,
            elapsedSeconds: 0,
            watchdogRunning: false,
            nextRespawnAt: null,
            fakeSessionVisible: false,
            fakeSessionTriggered: false,
          },
        };
        lines.push(`[WALL] Remote uplink active from ${intrusion.c2Address} / sys_purge.exe PID ${intrusion.initialPid}.`, `Counter-intrusion timer: ${config.timing.wiperSeconds} seconds.`);
      }
      return finishWithLines(next, lines);
    }
    case 'mount': {
      const [mountPath, ...keyParts] = tokens;
      const key = keyParts.join(' ');
      if (mountPath !== '/vault') {
        return { state: fail(next, 'mount: the only mountable simulated target is /vault.', false), output: ['mount: the only mountable simulated target is /vault.'] };
      }
      if (!next.fullVaultPhraseReady || key !== accessCredentials.vault) {
        return { state: fail(next, 'mount: /vault requires both audio phrase halves and the verified full passphrase.'), output: ['mount: /vault requires both audio phrase halves and the verified full passphrase.'] };
      }
      if (next.intrusion.vaultWiped) return finishWithLines(next, ['mount: vault data has already been wiped.']);
      next = markProgress(next, { vaultMounted: true });
      next = recordArtifactOpened(next, 'vault_access');
      return finishWithLines(next, [
        '/vault mounted in the simulated AegisOS session.',
        next.intrusion.active ? `[WALL] sys_purge.exe PID ${next.intrusion.activePid} is still active. ${Math.ceil(next.intrusion.secondsRemaining)} seconds remain.` : '[WALL] No active wiper on this mount.',
      ]);
    }
    case 'firewall': {
      const [flag, address] = tokens;
      if (flag !== '--block') {
        return { state: fail(next, 'firewall: use firewall --block <ip> to isolate the live route.', false), output: ['firewall: use firewall --block <ip> to isolate the live route.'] };
      }
      // The address must be discovered from the case data, not assumed.
      const c2Visible = next.xorDecrypted || next.c2AddressDiscovered;
      // Only a live route can be blocked, so pre-blocking before the vault mounts cannot skip the defense.
      if (address !== intrusion.c2Address || !c2Visible || !next.intrusion.active) {
        return { state: fail(next, 'firewall: block the live C2 route while the wiper is active; use netstat or the decrypted manifest to find the address.'), output: ['firewall: block the live C2 route while the wiper is active; use netstat or the decrypted manifest to find the address.'] };
      }
      next = markProgress(next, {
        intrusion: { ...next.intrusion, firewallBlocked: true, watchdogRunning: false, nextRespawnAt: null },
      });
      return finishWithLines(next, [`[WALL] Route to ${address} blocked. Terminate the active wiper process to complete defense.`]);
    }
    case 'ps': {
      const active = next.intrusion.activePid
        ? `sys_purge.exe PID ${next.intrusion.activePid} ACTIVE`
        : 'sys_purge.exe no active instance';
      const watchdog = next.intrusion.watchdogRunning
        ? `watchdog_svc PID ${intrusion.watchdogPid} WATCHING`
        : `watchdog_svc PID ${intrusion.watchdogPid} ${next.intrusion.firewallBlocked ? 'ISOLATED' : 'DORMANT'}`;
      return finishWithLines(next, [`${active} / ${watchdog}`]);
    }
    case 'throttle': {
      const pid = Number.parseInt(tokens[0] ?? '', 10);
      if (pid !== next.intrusion.activePid || !next.intrusion.active || next.intrusion.throttled) {
        return { state: fail(next, 'throttle: target the active wiper PID; the process can only be throttled once.'), output: ['throttle: target the active wiper PID; the process can only be throttled once.'] };
      }
      next = {
        ...next,
        intrusion: {
          ...next.intrusion,
          throttled: true,
          // Always add the bonus. Capping at the starting time made an immediate
          // throttle add nothing, which is the first thing a new player tries.
          secondsRemaining: next.intrusion.secondsRemaining + config.timing.throttleBonusSeconds,
        },
      };
      return finishWithLines(next, [`PID ${pid} throttled. ${config.timing.throttleBonusSeconds} seconds added to the wipe window.`]);
    }
    case 'kill': {
      const pid = Number.parseInt(tokens[0] ?? '', 10);
      if (pid === intrusion.watchdogPid) {
        if (!next.intrusion.firewallBlocked) {
          return { state: fail(next, 'kill: watchdog can respawn while the C2 route remains open. Block the IP first.'), output: ['kill: watchdog can respawn while the C2 route remains open. Block the IP first.'] };
        }
        return finishWithLines({
          ...next,
          intrusion: { ...next.intrusion, watchdogRunning: false, nextRespawnAt: null },
        }, ['watchdog_svc terminated after the C2 route was blocked.']);
      }
      if (pid !== next.intrusion.activePid || !next.intrusion.active) {
        return { state: fail(next, 'kill: PID is not the active wiper process.'), output: ['kill: PID is not the active wiper process.'] };
      }
      const canRespawn = !next.intrusion.firewallBlocked;
      next = {
        ...next,
        intrusion: {
          ...next.intrusion,
          active: false,
          activePid: null,
          watchdogRunning: canRespawn ? true : next.intrusion.watchdogRunning,
          nextRespawnAt: canRespawn ? next.intrusion.elapsedSeconds + config.timing.watchdogRespawnSeconds : null,
        },
      };
      next = evaluateProgress(next);
      return finishWithLines(next, [
        `PID ${pid} terminated.`,
        canRespawn ? `[WALL] watchdog_svc PID ${intrusion.watchdogPid} activated; replacement wiper scheduled in ${config.timing.watchdogRespawnSeconds} seconds.` : 'Remote wipe halted.',
      ]);
    }
    case 'scp': {
      const source = tokens[0] ?? '';
      const destination = tokens[1] ?? '';
      if (
        destination !== `press@${intrusion.pressAddress}` ||
        !next.vaultMounted ||
        next.intrusion.vaultWiped ||
        !next.pinnedEvidence.length ||
        !finalSealUnlocked(next)
      ) {
        return { state: fail(next, 'scp: verify at least three timeline contradictions, mount /vault, and use the press node from the decrypted manifest.'), output: ['scp: verify at least three timeline contradictions, mount /vault, and use the press node from the decrypted manifest.'] };
      }
      if (!next.xorDecrypted) {
        return { state: fail(next, 'scp: decrypt the manifest to recover the press node address.'), output: ['scp: decrypt the manifest to recover the press node address.'] };
      }
      if (!next.intrusion.firewallBlocked || next.intrusion.active) {
        return { state: fail(next, 'scp: isolate the C2 route and terminate the active wiper before transmitting.'), output: ['scp: isolate the C2 route and terminate the active wiper before transmitting.'] };
      }
      if (verifiedTimelineCount(next) < 3) {
        return { state: fail(next, 'scp: the final verdict seal requires three verified timeline contradictions.'), output: ['scp: the final verdict seal requires three verified timeline contradictions.'] };
      }
      if (source === vaultArchives[0].path) {
        next = { ...next, ending: 'surgical', scene: 'ending', exfiltratedArchives: [vaultArchives[0].id] };
        return finishWithLines(next, ['Whistleblower transfer complete: fraud evidence only. Employee biometrics remain protected.']);
      }
      if (source === vaultArchives[1].path || source === '/vault/*') {
        next = { ...next, ending: 'scorched', scene: 'ending', exfiltratedArchives: vaultArchives.map((archive) => archive.id) };
        return finishWithLines(next, ['Whistleblower transfer complete. The fraud is exposed, but unredacted employee biometrics were also leaked.']);
      }
      return { state: fail(next, 'scp: choose a listed archive. The wildcard transfers both archives and exposes private employee data.', false), output: ['scp: choose a listed archive. The wildcard transfers both archives and exposes private employee data.'] };
    }
    default:
      return { state: fail(next, `sh_prompt: unknown command "${verb}". Type help for the list, or press F1 for plain-English help.`, false), output: [`sh_prompt: unknown command "${verb}". Type help for the list, or press F1 for plain-English help.`] };
  }
}

export function manifestEvidenceIsComplete(state: GameState): boolean {
  return state.xorDecrypted && state.seenArtifacts.includes('decrypted_manifest');
}
