# Nexio Schedule — Xiaomi Watch S4 &amp; Band Pro (Vela QuickApp)

Companion wearable QuickApp for **Nexio Schedule (Thailand &amp; Global)** built on Xiaomi Vela (`aiot-toolkit`), supporting both round watches (**Xiaomi Watch S4**, `480×480` in `watch-round/`) and wide bands (**Xiaomi Band Pro**, `336×480` in `src/`).

- **Mobile Companion Repo**: [BallTH24/NexioSchedule](https://github.com/BallTH24/NexioSchedule)
- **TH &amp; Global Maintainer**: [@BallTH24](https://github.com/BallTH24) · Instagram [@ball_dev_](https://www.instagram.com/ball_dev_/)
- **Upstream Projects**: [Alittlejelly/NexioSchedule-for-MiBand](https://github.com/Alittlejelly/NexioSchedule-for-MiBand) &amp; [HaoZai000/NexioSchedule](https://github.com/HaoZai000/NexioSchedule)

---

## Features

- **Bilingual EN / TH UI**: Instant language switching (`English` / `ไทย`) persisted via `@system.storage`, with Thai-aware date, week, and countdown formatting.
- **Full-Semester Sync (Protocol v4.2)**:
  - Phone pushes the complete semester (`courses`, `settings`, `times`, `holidays`, `overrides`) via `system.interconnect`.
  - **Chunked Transfer (`replace_chunk`)**: Automatically reassembles multi-chunk pushes when payloads exceed 12 KB, preventing Mi Fitness `sendMessage` size-limit failures (`errorCode: -12`).
  - **Smart Compact Labels**: Displays cluster-safe `shortName` / `shortLocation` for Thai and long course names.
  - **Live Watch S4 Cards**: Real-time `mm:ss` countdowns, in-class &amp; break progress indicators, and two-way quick actions (`snooze_reminder` / `cancel_class_today`).
- **Offline Storage &amp; Diagnostics**: Caches schedules locally in `@system.storage` (`nexio.schedule.payload.v2`) and shows actionable `connect.diagnosis` error hints (`1001`, `204`, `1000`).
- **Export &amp; Native Reminder Integration**: Supports `action=export` for AstroBox backup extraction and writes JSON summaries (`export_file.js`) for Canopus alert modules.

---

## Project Layout

```text
src/                       # Band Pro source (336px) & shared common/ modules
  common/
    i18n.js                # EN/TH runtime i18n
    locales/{en,th}.js     # Language dictionaries
    schedule.js            # Protocol v4.x schedule & override resolver
    sync.js                # @system.interconnect + replace_chunk handler
    util.js                # Date, countdown & formatting helpers
    export_file.js         # File export for native alert module
  pages/index/index.ux     # Band Pro UI
watch-round/               # Xiaomi Watch S4 round UI (480px)
  src/common/              # Auto-synced from src/common/ via tools/sync-watch-common.mjs
  src/pages/index/index.ux # Watch S4 round UI
tools/
  sync-watch-common.mjs    # Keeps src/common and watch-round/src/common identical
  check-wearable-sync.mjs  # Node regression test suite (no hardware required)
downloads/                 # Built release .rpk packages
```

---

## Build &amp; Test

Requires **Node.js** and **`aiot-toolkit`**.

```bash
npm install

# Sync shared common/ modules and run all Node regression tests
npm test

# Build production Band Pro .rpk
npm run release

# Build production Xiaomi Watch S4 (round) .rpk
cd watch-round && npm run release
```

Packaged `.rpk` outputs are copied to `downloads/`:
- **Xiaomi Watch S4**: `downloads/com.haooz.chedule.th.release.2.1.0-th-xmws4xring.rpk`
- **Xiaomi Band Pro**: `downloads/com.haooz.chedule.th.release.2.1.0-th.rpk`

---

## Signing &amp; Pairing Notes

`@system.interconnect` requires **identical package name (`com.haooz.chedule.th`) and signing certificate** between the Android APK and the wearable `.rpk`:

| Watch Status Message | Code | Fix |
|---|---|---|
| `Nexio app not installed` | `1001` | Install matching `com.haooz.chedule.th` Android APK |
| `Timeout, check pairing` | `204` | Re-pair watch in Mi Fitness and check Bluetooth |
| `Link error, reopen app` | `1000` | Signature mismatch — ensure APK and `.rpk` share the same keystore |

Signing certificates reside in `sign/` (excluded from Git via `.gitignore`).

---

## License

Follows the upstream repository license terms. See upstream [Alittlejelly/NexioSchedule-for-MiBand](https://github.com/Alittlejelly/NexioSchedule-for-MiBand) and [HaoZai000/NexioSchedule](https://github.com/HaoZai000/NexioSchedule) (AGPL-3.0).
