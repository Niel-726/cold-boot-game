# COLD BOOT - testing cheatsheet

Every answer, command and ending trigger in one place. All of it is case data in `src/data/world_data.json`; nothing here touches the host machine.

Reset between runs: **Settings -> RESET INVESTIGATION** (two clicks), or in the browser console run `localStorage.removeItem('cold-boot-save-v1')` and reload. Starting a new case over a save also works from the boot screen.

## Secrets

| What | Value |
|---|---|
| Self-Service answers (pet / outpost / graduation) | `Kepler` / `McMurdo` / `2018` |
| Relay SSH | `ssh vance@10.44.8.19 3109-KEPLER` |
| Relay scan target | `nmap 10.44.8.0/24` |
| XOR key | `0x4B` |
| Vault passphrase | `VAULT-KEY-8841-CHRONOS-99` (local half `VAULT-KEY-8841` + remote half `-CHRONOS-99`) |
| Audio bandpass | local `1450 Hz`, remote `2150 Hz` (tolerance 70 Hz) |
| C2 address | `198.51.100.42` |
| Press node | `198.51.100.77` (only printed by the decrypted manifest) |
| Wiper PIDs | initial `6612`, watchdog `6690`, respawn `6613` |
| Badges | Vance `#3109`, Krell `#4401`, Mercer `#1002` |
| Fraud archive | `/vault/chronos_fraud_audit.tar.gz` |
| Biometrics archive | `/vault/staff_biometrics_unredacted.tar.gz` |

## Campaign walkthrough

Order matters: `ssh` is only accepted once the relay evidence is read, `/vault` only mounts after both audio halves are filtered, and the final report is only accepted after the C2 route is blocked and the wiper is dead.

### Phase 1 - handoff and mailbox

1. **Explorer -> Recycle Bin** -> select `handoff_note.txt` -> **Recover**.
2. **Explorer -> /home/vance** -> tick **Show hidden** -> open `.bash_history` and `.hr_onboarding_2018.log`; open `station_photo.img`.
3. **NetComm -> Chat** -> open `chat_ops` (the dog is Kepler) and `chat_svalbard`.
4. **Intranet -> Self-Service Portal** -> `Kepler` / `McMurdo` / `2018` -> **Verify**. Inbox unlocks.

### Phase 2 - alibi and relay

5. **NetComm** -> read emails `mail_policy`, `mail_vance`, `mail_mercer`, `mail_hr`; chats `chat_krell`, `chat_vance`, `chat_mercer_alibi`.
6. **Explorer -> /var/log** -> open `auth.log`, `badge_access.log`, `hvac_telemetry.log`, `ups_power.log`, `printer_spool.log`, `shuttle_schedule.html`, `it_memo_9.4.txt`, `dhcp_leases.log`.
7. **Inspectra -> CCTV** -> select `CAM-01` (01:55) and `CAM-04` (02:13:40 / 02:14:15 / 02:14:52). Opening a camera records it.
8. **Intranet -> Employee Directory** -> click **Dr. Elena Vance** (records `#3109` and `directory_vance`).
9. **sh_prompt**:
   ```
   nmap 10.44.8.0/24
   ssh vance@10.44.8.19 3109-KEPLER
   ```
10. **Explorer -> /relay** -> open `uplink_trace.log` (completes the SSH milestone).

### Phase 3 - decrypt and audio

11. ```
    fsck /var/log/auth_dump.corrupt
    ```
12. **Explorer -> /tmp** -> open `telemetry_export.pdf` (or run `hexview /tmp/telemetry_export.pdf`).
13. ```
    decode_base64 auth_dump.corrupt
    xor_decrypt /tmp/telemetry_export.pdf 0x4B
    ```
    The manifest prints `C2=198.51.100.42` and `PRESS=198.51.100.77`. Decrypting it starts the 120-second wiper.
14. Immediately:
    ```
    firewall --block 198.51.100.42
    throttle 6612
    kill 6612
    ```
    (or TaskMonitor -> **Block C2**, **Throttle**, **Terminate**). The clock stops once the route is blocked and the wiper is dead. Killing before blocking makes the watchdog respawn `6613` after 12 seconds.
15. **Explorer -> /tmp** -> open `sys_cache_09.txt`. **Inspectra -> AUDIO FORENSICS -> LOCAL** -> set `1450 Hz`.
16. **Explorer -> /relay** -> open `vance_backup_memo.wav`. **Inspectra -> AUDIO FORENSICS -> RELAY** -> set `2150 Hz`. The combined phrase is now ready.
17. ```
    mount /vault VAULT-KEY-8841-CHRONOS-99
    ```

Opening the two `/tmp` files early matters: the wiper purges unseen `/tmp` files at 30 seconds remaining.

### Phase 4 - verdict

18. CaseFile: pin and slot the timeline evidence, then **Submit Final Report** (or transmit an archive from the vault).

## Timeline answer key

Pin each item first (Pin to CaseFile), then pick it in the CaseFile slot dropdown.

| Slot | Accepts | Easiest pick |
|---|---|---|
| `01:19` Perimeter sign-out | `chat_krell`, `badge_access` | `chat_krell` |
| `01:55` Relay corridor entry | `cam01`, `cam03`, `chat_vance` | `cam01` |
| `02:10` Mercer's written alibi | `chat_mercer_alibi` | `chat_mercer_alibi` |
| `02:14` Rack 04 cloning event | `cam04_0214`, `cam02`, `ups_power`, `badge_access` | `cam04_0214` |

Three linked entries plus a mounted `/vault` unlock the seal. Links are graded only when you submit: a wrong link produces the incomplete audit, so re-check before submitting.

## Endings

| Ending | Trigger |
|---|---|
| **Corporate Cover-Up** | 3 valid links + mounted vault + C2 blocked + wiper killed + **Submit Final Report**. A wrong link gives the incomplete audit instead. |
| **Whistleblower Leak** | Same defense + `scp /vault/chronos_fraud_audit.tar.gz press@198.51.100.77` |
| **Whistleblower Leak / Privacy Breach** | Same, with `/vault/staff_biometrics_unredacted.tar.gz` or `/vault/*` |
| **Incomplete Audit (mismatch)** | 3 links with at least one wrong slot + **Submit Final Report** |
| **Incomplete Audit (wiped)** | Let the wiper timer reach 0 |

`scp` also requires the route blocked and the wiper dead, so the leak cannot skip the defense.

## Intrusion clock

Decrypting the XOR manifest starts 120 seconds. Mounting `/vault` does not start it.

| Remaining | Event |
|---|---|
| 120 | Manifest decrypted; wiper `6612` active |
| 95 | Watchdog arms; killing the wiper now schedules a respawn |
| 65 | Fake re-authentication overlay appears; dismiss with **Ctrl+C** in sh_prompt |
| 30 | Unseen `/tmp` files are purged (`telemetry_export`, `sys_cache_audio`) |
| 0 | Vault wiped; Incomplete Audit ending |

`throttle` adds 30 seconds once. `firewall --block` requires a live route, so pre-blocking before the manifest is decrypted is refused. The clock stops once the route is blocked and the wiper is dead.

## Tutorial - CASE #000

| What | Value |
|---|---|
| Sandbox key halves | `DEMO-KEY-01` (email) + `-ALPHA` (tone) |
| Relay | `10.0.0.5` |
| XOR key | `0x1A` |
| Tone | `1100 Hz` |
| C2 | `203.0.113.9` |
| Drill wiper | PID `9001` |

1. NetComm: read the director email, **Pin** it to CaseFile.
2. Explorer -> Recycle Bin: restore `memo_backup.txt`.
3. Explorer: **Show .dot files**, open `.cipher_note`.
4. sh_prompt: `grep -r "GATEWAY" /var/log`, then `fsck /var/log/test_auth.corrupt`.
5. Inspectra: check the RIFF/WAVE header, tune the bandpass to `1100 Hz`.
6. sh_prompt: `mount /sandbox`; TaskMonitor: **Block C2**, then **Terminate PID 9001**.
7. CaseFile: slot both pinned clues, complete calibration.

The tutorial terminal also accepts `manual`; the campaign does not.

## Terminal reference

| Command | Accepted form |
|---|---|
| Help | `help`, `hint` |
| Files | `ls`, `ls -la`, `cd /path`, `cat /path/file`, `grep term file`, `grep -r term /path` |
| Network | `nmap 10.44.8.0/24`, `ping host`, `netstat`, `ssh vance@10.44.8.19 3109-KEPLER`, `exit` |
| Forensics | `fsck /var/log/auth_dump.corrupt`, `decode_base64 auth_dump.corrupt`, `xor_decrypt /tmp/telemetry_export.pdf 0x4B`, `hexview /path/file` |
| Vault | `tar -tzf /vault/...tar.gz`, `tar -xzf /vault/...tar.gz`, `mount /vault VAULT-KEY-8841-CHRONOS-99` |
| Defense | `firewall --block 198.51.100.42`, `ps`, `throttle 6612`, `kill 6612`, `kill 6690` |
| Exfil | `scp /vault/chronos_fraud_audit.tar.gz press@198.51.100.77` |

## Feature checklist

- Window drag, resize, focus, minimize, taskbar restore.
- Pause with `P` / `Esc`; audio mute; CRT scanlines; high contrast; large text.
- `F1` Field Manual, `00. Start Here` and `05. Tips & Glossary`.
- Save on reload; Settings reset with two-click confirm; ending **Export dossier**.
- Wrong answers 3 times -> Audit Assist unlocks; hints escalate by tier.
- Fake session overlay appears and `Ctrl+C` dismisses it.
- Audio clue is still solvable while muted.
- Narrow window (<=820px) keeps controls reachable.
