# PocketOS — Mobile Terminal Productivity Suite

A CLI body-system interface running on Android/Termux. Treats your body like an operating system: deadlock detection, watchdog timers, process scheduling, state snapshots.

## Quick Install

```bash
git clone https://github.com/YOUR_USER/pocketos.git
cd pocketos
bash install.sh
```

## Commands

### Body Interface
| Command | Description |
|---|---|
| `pos ignite` | 90-second ignition protocol (face pump + cardio + breath) |
| `pos state` | Capture 6-dimension state (energy/clarity/mood/body/face/readiness) |
| `pos check` | Body watchdog — shows overdue micro-habits |
| `pos log <action>` | Log micro-habit (face/leg/cardio/breath/walk/stretch/posture) |
| `pos history` | View state timeline + long-term trends |
| `pos report` | Generate HTML dashboard → auto-opens in browser |
| `pos serve` | Start local web server for remote state capture |
| `pos sync <repo>` | Generate report + push to GitHub |

### System Interface
| Command | Description |
|---|---|
| `pos dash` | Real-time system monitor TUI |
| `pos info` | Device health report |
| `pos scan` | File system intelligence (duplicates, large files, categorization) |

## Architecture

```
lib/ui.js        — ANSI rendering engine (colors, boxes, progress bars, animations)
lib/monitor.js   — System probes (CPU, memory, battery, thermal, network, processes)
lib/scanner.js   — File intelligence (content-hash dedup, type categorization)
lib/info.js      — Device report renderer
lib/dashboard.js — Real-time TUI dashboard
lib/ignite.js    — 90-second body ignition protocol + micro-habit watchdog
lib/state.js     — 6-dimension state journal (before/after shift tracking)
lib/report.js    — HTML dashboard generator + GitHub sync
lib/serve.js     — Local HTTP server with interactive web capture
bin/pos          — CLI entry point
```

## System Agent Skill

The file `CLAUDE.md` installs to `~/.claude/CLAUDE.md` — it encodes a problem-solving methodology:
- Deadlock detection across life domains
- Zero-dependency entry point discovery
- Prefrontal cortex bypass via hook binding
- Watchdog model for continuous monitoring

When you describe being stuck to Claude Code, it automatically applies this framework.

## Zero Dependencies

Pure Node.js — no npm packages required. Runs on any Android device with Termux + Node.js.

## Built With

Claude Code on Android 15 / Termux / Honor MAG-AN00 (SM8550)

> 境随心转 · 斗转星移
