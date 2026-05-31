'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');

const STATE_FILE  = path.join(os.homedir(), '.pocketos-state.json');
const IGNITE_FILE = path.join(os.homedir(), '.pocketos-ignite.json');
const REPORT_DIR  = path.join(os.homedir(), 'pocketos-report');
const REPORT_FILE = path.join(REPORT_DIR, 'index.html');

const METRICS = {
  energy:    { label: 'Energy',    emoji: '⚡', color: '#f59e0b' },
  clarity:   { label: 'Clarity',   emoji: '🧠', color: '#6366f1' },
  mood:      { label: 'Mood',      emoji: '🌤️', color: '#10b981' },
  body:      { label: 'Body',      emoji: '💪', color: '#ef4444' },
  face:      { label: 'Face',      emoji: '😊', color: '#ec4899' },
  readiness: { label: 'Readiness', emoji: '🚀', color: '#00d4ff' },
};

function loadJSON(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (_) { return null; }
}

// ─── Build SVG Chart ─────────────────────────────────────────────────────────
function buildSVGChart(entries, metricKey, width = 600, height = 120) {
  const m = METRICS[metricKey];
  const points = entries
    .map((e, i) => e.metrics && e.metrics[metricKey] ? { i, v: e.metrics[metricKey] } : null)
    .filter(Boolean);

  if (points.length < 2) {
    return `<div class="chart-empty">Not enough data points yet</div>`;
  }

  const pad = { top: 10, right: 10, bottom: 25, left: 25 };
  const w = width - pad.left - pad.right;
  const h = height - pad.top - pad.bottom;

  const maxX = points.length - 1;
  const minV = 1, maxV = 10;

  const xScale = (i) => pad.left + (i / maxX) * w;
  const yScale = (v) => pad.top + h - ((v - minV) / (maxV - minV)) * h;

  // Path
  let pathD = '';
  points.forEach((p, i) => {
    pathD += (i === 0 ? 'M' : 'L') + ` ${xScale(p.i).toFixed(1)} ${yScale(p.v).toFixed(1)} `;
  });

  // Area fill under curve
  let areaD = pathD + ` L ${xScale(points[points.length-1].i).toFixed(1)} ${yScale(1).toFixed(1)} L ${xScale(points[0].i).toFixed(1)} ${yScale(1).toFixed(1)} Z`;

  // Y-axis labels
  let yLabels = '';
  for (let v = 1; v <= 10; v += 3) {
    yLabels += `<text x="${pad.left - 5}" y="${yScale(v) + 4}" text-anchor="end" class="chart-label">${v}</text>`;
  }

  // Grid lines
  let grid = '';
  for (let v = 1; v <= 10; v += 3) {
    grid += `<line x1="${pad.left}" y1="${yScale(v)}" x2="${width - pad.right}" y2="${yScale(v)}" class="chart-grid"/>`;
  }

  // Dots
  let dots = '';
  points.forEach((p, i) => {
    dots += `<circle cx="${xScale(p.i).toFixed(1)}" cy="${yScale(p.v).toFixed(1)}" r="3" fill="${m.color}" stroke="#fff" stroke-width="1"/>`;
  });

  return `
    <svg viewBox="0 0 ${width} ${height}" class="chart-svg">
      ${grid}
      ${yLabels}
      <path d="${areaD}" fill="${m.color}22" stroke="none"/>
      <path d="${pathD}" fill="none" stroke="${m.color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      ${dots}
    </svg>`;
}

// ─── Build Full HTML ─────────────────────────────────────────────────────────
function buildHTML() {
  const stateData = loadJSON(STATE_FILE);
  const igniteData = loadJSON(IGNITE_FILE);

  const entries = stateData ? stateData.entries : [];
  const igniteRecords = igniteData ? igniteData.records : [];

  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const timeStr = now.toLocaleTimeString('zh-CN');

  // Latest entry stats
  const latest = entries.length > 0 ? entries[entries.length - 1] : null;
  const first  = entries.length > 0 ? entries[0] : null;

  // Streak calculation
  const recordDays = new Set();
  for (const e of entries) {
    recordDays.add(new Date(e.ts).toDateString());
  }
  const sortedDays = Array.from(recordDays).sort().reverse();
  let streak = 0;
  for (let i = 0; i < sortedDays.length; i++) {
    const expected = new Date(Date.now() - i * 86400000).toDateString();
    if (sortedDays[i] === expected) streak++;
    else break;
  }

  // Today's entries
  const todayStart = new Date().setHours(0,0,0,0);
  const todayEntries = entries.filter(e => e.ts > todayStart);

  // Score cards HTML
  let scoreCards = '';
  if (latest && latest.metrics) {
    for (const [key, m] of Object.entries(METRICS)) {
      const val = latest.metrics[key] || '—';
      const firstVal = first && first.metrics ? first.metrics[key] : null;
      const delta = firstVal !== null && val !== '—' ? val - firstVal : null;
      const deltaHTML = delta !== null && delta !== 0
        ? `<span class="${delta > 0 ? 'delta-up' : 'delta-down'}">${delta > 0 ? '+' : ''}${delta}</span>`
        : '';
      scoreCards += `
      <div class="score-card">
        <div class="score-emoji">${m.emoji}</div>
        <div class="score-value" style="color:${m.color}">${val}</div>
        <div class="score-label">${m.label} ${deltaHTML}</div>
      </div>`;
    }
  } else {
    scoreCards = '<div class="empty-state">Run <code>pos state</code> to capture your first baseline</div>';
  }

  // Timeline HTML
  let timelineHTML = '';
  if (entries.length > 0) {
    for (const e of entries.slice(-30).reverse()) {
      const t = new Date(e.ts);
      const tStr = t.toLocaleString('zh-CN', { month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit' });
      const ctxClass = e.context === 'ignite' ? 'ctx-ignite' : e.context === 'morning' ? 'ctx-morning' : 'ctx-manual';
      const ctxLabel = e.context === 'ignite' ? 'IGNITE' : e.context.toUpperCase().slice(0,4);
      let scores = '';
      for (const [k, m] of Object.entries(METRICS)) {
        if (e.metrics[k] !== undefined) {
          scores += `<span class="timeline-score" style="color:${m.color}">${m.emoji}${e.metrics[k]}</span> `;
        }
      }
      const noteHTML = e.note ? `<div class="timeline-note">"${e.note}"</div>` : '';

      // Calculate shift from previous
      const idx = entries.indexOf(e);
      let shiftHTML = '';
      if (idx > 0 && e.metrics && entries[idx-1].metrics) {
        const prev = entries[idx-1].metrics;
        let totalShift = 0;
        for (const k of Object.keys(e.metrics)) {
          if (prev[k] !== undefined) totalShift += e.metrics[k] - prev[k];
        }
        if (totalShift !== 0) {
          shiftHTML = `<span class="shift-badge ${totalShift > 0 ? 'shift-up' : 'shift-down'}">${totalShift > 0 ? '+' : ''}${totalShift}</span>`;
        }
      }

      timelineHTML += `
      <div class="timeline-item">
        <div class="timeline-header">
          <span class="ctx-badge ${ctxClass}">${ctxLabel}</span>
          <span class="timeline-time">${tStr}</span>
          ${shiftHTML}
        </div>
        <div class="timeline-scores">${scores}</div>
        ${noteHTML}
      </div>`;
    }
  } else {
    timelineHTML = '<div class="empty-state">No state entries yet. Start with <code>pos state</code></div>';
  }

  // Charts section
  let chartsHTML = '';
  if (entries.length >= 2) {
    const metricKeys = Object.keys(METRICS);
    const chartRows = [];
    for (let i = 0; i < metricKeys.length; i += 2) {
      const k1 = metricKeys[i];
      const k2 = metricKeys[i + 1];
      const m1 = METRICS[k1];
      let row = `<div class="chart-row">`;
      row += `<div class="chart-cell"><div class="chart-title">${m1.emoji} ${m1.label}</div>${buildSVGChart(entries, k1)}</div>`;
      if (k2) {
        const m2 = METRICS[k2];
        row += `<div class="chart-cell"><div class="chart-title">${m2.emoji} ${m2.label}</div>${buildSVGChart(entries, k2)}</div>`;
      }
      row += `</div>`;
      chartRows.push(row);
    }
    chartsHTML = chartRows.join('\n');
  }

  // Ignite stats
  let igniteStatsHTML = '';
  if (igniteRecords.length > 0) {
    const todayIgnites = igniteRecords.filter(r => r.ts > todayStart);
    const igniteCount = igniteRecords.filter(r => r.action === 'ignition').length;
    const actionCounts = {};
    for (const r of igniteRecords) {
      actionCounts[r.action] = (actionCounts[r.action] || 0) + 1;
    }
    const actionLabels = {
      'face-pump': '面部泵血', 'leg-raise': '直腿抬举', 'upper-cardio': '上肢有氧',
      'deep-breath': '深呼吸', 'micro-walk': '微型步行', 'stand-stretch': '站立拉伸',
      'ignition': '点火协议', 'posture-fix': '姿态校正',
    };
    let actionsHTML = '';
    for (const [action, count] of Object.entries(actionCounts).sort((a,b) => b[1]-a[1])) {
      const pct = Math.round(count / igniteRecords.length * 100);
      actionsHTML += `<div class="action-bar"><span class="action-label">${actionLabels[action] || action}</span><div class="action-bar-fill"><div style="width:${pct}%"></div></div><span class="action-count">${count}</span></div>`;
    }
    igniteStatsHTML = `
    <div class="stat-grid">
      <div class="stat-box"><div class="stat-num">${igniteCount}</div><div class="stat-desc">点火次数</div></div>
      <div class="stat-box"><div class="stat-num">${igniteRecords.length}</div><div class="stat-desc">总动作次数</div></div>
      <div class="stat-box"><div class="stat-num">${todayIgnites.length}</div><div class="stat-desc">今日动作</div></div>
      <div class="stat-box"><div class="stat-num">${streak}</div><div class="stat-desc">连续天数</div></div>
    </div>
    <div class="action-breakdown">${actionsHTML}</div>`;
  }

  // Full document
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>PocketOS — State Dashboard</title>
<style>
* { margin:0; padding:0; box-sizing:border-box; }
body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background:#0f1117; color:#e2e8f0; min-height:100vh; }
.container { max-width:720px; margin:0 auto; padding:20px 16px 60px; }

/* Header */
header { text-align:center; padding:30px 0 20px; }
header h1 { font-size:28px; background:linear-gradient(135deg, #00d4ff, #6366f1, #ec4899); -webkit-background-clip:text; -webkit-text-fill-color:transparent; background-clip:text; }
header .sub { color:#64748b; font-size:13px; margin-top:4px; }

/* Score Cards */
.score-grid { display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin:16px 0 24px; }
.score-card { background:#1a1d2e; border-radius:12px; padding:16px 10px; text-align:center; border:1px solid #252840; }
.score-emoji { font-size:24px; margin-bottom:6px; }
.score-value { font-size:36px; font-weight:700; line-height:1; }
.score-label { font-size:11px; color:#94a3b8; margin-top:4px; }
.empty-state { grid-column:1/-1; text-align:center; padding:30px; color:#64748b; }
.empty-state code { color:#00d4ff; background:#1e2332; padding:2px 8px; border-radius:4px; }

/* Delta badges */
.delta-up { color:#10b981; font-weight:600; font-size:11px; margin-left:2px; }
.delta-down { color:#ef4444; font-weight:600; font-size:11px; margin-left:2px; }

/* Sections */
section { margin:24px 0; }
.section-title { font-size:16px; font-weight:600; color:#94a3b8; padding-bottom:10px; border-bottom:1px solid #1e2332; margin-bottom:14px; }
.section-title .emoji { margin-right:6px; }

/* Timeline */
.timeline-item { background:#1a1d2e; border-radius:10px; padding:12px 14px; margin-bottom:8px; border-left:3px solid #252840; }
.timeline-item:has(.ctx-ignite) { border-left-color:#f59e0b; }
.timeline-header { display:flex; align-items:center; gap:8px; margin-bottom:6px; }
.ctx-badge { font-size:10px; font-weight:700; padding:2px 8px; border-radius:10px; letter-spacing:0.5px; }
.ctx-ignite { background:#f59e0b22; color:#f59e0b; }
.ctx-morning { background:#f59e0b22; color:#f59e0b; }
.ctx-manual { background:#00d4ff22; color:#00d4ff; }
.timeline-time { font-size:11px; color:#64748b; }
.shift-badge { font-size:10px; font-weight:700; padding:1px 6px; border-radius:8px; }
.shift-up { background:#10b98122; color:#10b981; }
.shift-down { background:#ef444422; color:#ef4444; }
.timeline-scores { font-size:13px; display:flex; flex-wrap:wrap; gap:8px; }
.timeline-score { font-size:13px; }
.timeline-note { color:#94a3b8; font-style:italic; font-size:13px; margin-top:4px; padding-left:2px; border-left:2px solid #252840; padding-left:8px; }

/* Charts */
.chart-row { display:flex; gap:12px; margin-bottom:12px; }
.chart-cell { flex:1; background:#1a1d2e; border-radius:10px; padding:12px; border:1px solid #252840; min-width:0; }
.chart-title { font-size:12px; color:#94a3b8; margin-bottom:8px; }
.chart-svg { width:100%; height:auto; display:block; }
.chart-label { font-size:9px; fill:#64748b; font-family:monospace; }
.chart-grid { stroke:#1e2332; stroke-width:1; }
.chart-empty { color:#64748b; font-size:12px; text-align:center; padding:20px 0; }

/* Stats */
.stat-grid { display:grid; grid-template-columns:repeat(4, 1fr); gap:8px; margin-bottom:16px; }
.stat-box { background:#1a1d2e; border-radius:10px; padding:14px 8px; text-align:center; border:1px solid #252840; }
.stat-num { font-size:28px; font-weight:700; background:linear-gradient(135deg, #f59e0b, #ef4444); -webkit-background-clip:text; -webkit-text-fill-color:transparent; background-clip:text; }
.stat-desc { font-size:10px; color:#64748b; margin-top:4px; text-transform:uppercase; letter-spacing:0.5px; }

/* Action breakdown */
.action-breakdown { background:#1a1d2e; border-radius:10px; padding:14px; border:1px solid #252840; }
.action-bar { display:flex; align-items:center; gap:10px; padding:6px 0; }
.action-label { width:80px; font-size:12px; color:#94a3b8; text-align:right; flex-shrink:0; }
.action-bar-fill { flex:1; height:6px; background:#1e2332; border-radius:3px; overflow:hidden; }
.action-bar-fill div { height:100%; background:linear-gradient(90deg, #00d4ff, #6366f1); border-radius:3px; transition:width 0.5s; }
.action-count { font-size:12px; color:#64748b; width:24px; text-align:left; flex-shrink:0; }

/* Footer */
footer { text-align:center; padding:20px 0; color:#475569; font-size:11px; }
footer a { color:#6366f1; text-decoration:none; }

/* Mobile */
@media (max-width:480px) {
  .score-grid { grid-template-columns:repeat(2, 1fr); }
  .stat-grid { grid-template-columns:repeat(2, 1fr); }
  .chart-row { flex-direction:column; }
}
</style>
</head>
<body>
<div class="container">
<header>
  <h1>PocketOS State Dashboard</h1>
  <div class="sub">Generated ${dateStr} ${timeStr} · ${entries.length} entries · ${streak} day streak</div>
</header>

<section>
  <div class="section-title"><span class="emoji">📊</span>Current State${latest ? ' — ' + new Date(latest.ts).toLocaleDateString('zh-CN') : ''}</div>
  <div class="score-grid">${scoreCards}</div>
</section>

${igniteRecords.length > 0 ? `
<section>
  <div class="section-title"><span class="emoji">🔥</span>Ignite Stats</div>
  ${igniteStatsHTML}
</section>
` : ''}

${entries.length >= 2 ? `
<section>
  <div class="section-title"><span class="emoji">📈</span>Trend Charts</div>
  ${chartsHTML}
</section>
` : ''}

<section>
  <div class="section-title"><span class="emoji">📋</span>Timeline</div>
  ${timelineHTML}
</section>

<footer>
  <p>PocketOS v2.0 — Body-System Interface</p>
  <p>Sync to GitHub with <code>pos sync</code></p>
  <p style="margin-top:8px;opacity:0.5">境随心转 · 斗转星移</p>
</footer>
</div>
</body>
</html>`;
}

// ─── Generate Report ─────────────────────────────────────────────────────────
function generateReport() {
  const ui = require('./ui');
  const { c } = ui;

  const html = buildHTML();

  if (!fs.existsSync(REPORT_DIR)) {
    fs.mkdirSync(REPORT_DIR, { recursive: true });
  }

  fs.writeFileSync(REPORT_FILE, html);
  console.log(c.success('\n  ✅ Report generated!'));
  console.log(c.value(`  ${REPORT_FILE}`));
  console.log('');

  // Try to open in browser
  try {
    const { execSync } = require('child_process');
    execSync(`termux-open ${REPORT_FILE}`, { stdio: 'ignore' });
    console.log(c.primary('  📱 Opened in browser'));
  } catch (_) {
    console.log(c.dim('  Open manually:'));
    console.log(c.primary(`  termux-open ${REPORT_FILE}`));
  }
  console.log('');

  return REPORT_FILE;
}

// ─── GitHub Sync ─────────────────────────────────────────────────────────────
function syncToGitHub(repoUrl) {
  const ui = require('./ui');
  const { c } = ui;
  const { execSync } = require('child_process');

  console.log(ui.header('GITHUB SYNC'));

  // Ensure report is fresh
  generateReport();

  // Copy data files into report dir
  const DATA_DIR = path.join(REPORT_DIR, 'data');
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(STATE_FILE))  fs.copyFileSync(STATE_FILE,  path.join(DATA_DIR, 'state.json'));
  if (fs.existsSync(IGNITE_FILE)) fs.copyFileSync(IGNITE_FILE, path.join(DATA_DIR, 'ignite.json'));

  // Write README
  fs.writeFileSync(path.join(REPORT_DIR, 'README.md'),
`# PocketOS State Dashboard

🔄 Personal state tracking dashboard — mind-body interface.

- **State Drops**: \`data/state.json\` — 6-dimension self-assessments
- **Ignite Log**: \`data/ignite.json\` — micro-habit execution log

Built with PocketOS CLI on Android/Termux.

> 境随心转 · 斗转星移
`);

  const isNewRepo = !fs.existsSync(path.join(REPORT_DIR, '.git'));

  try {
    if (isNewRepo) {
      console.log(c.dim('  Initializing git repo...'));
      execSync('git init -b main', { cwd: REPORT_DIR, stdio: 'pipe' });
      // Need an initial empty commit so the branch exists
      execSync('git config user.email "pocketos@localhost"', { cwd: REPORT_DIR, stdio: 'pipe' });
      execSync('git config user.name "PocketOS"', { cwd: REPORT_DIR, stdio: 'pipe' });
    }

    execSync('git add -A', { cwd: REPORT_DIR, stdio: 'pipe' });
    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
    // Check if there's anything to commit
    let status = '';
    try { status = execSync('git status --porcelain', { cwd: REPORT_DIR, encoding: 'utf8' }); } catch {}
    if (status.trim()) {
      execSync(`git commit -m "state sync: ${stamp}"`, { cwd: REPORT_DIR, stdio: 'pipe' });
      console.log(c.success(`  Committed: ${stamp}`));
    } else {
      console.log(c.dim('  Nothing new to commit'));
    }

    if (repoUrl) {
      // Set remote
      let remotes = '';
      try { remotes = execSync('git remote', { cwd: REPORT_DIR, encoding: 'utf8' }); } catch {}
      if (!remotes.includes('origin')) {
        execSync(`git remote add origin ${repoUrl}`, { cwd: REPORT_DIR, stdio: 'pipe' });
        console.log(c.dim(`  Remote set: ${repoUrl}`));
      }

      // Push using the current branch name
      execSync('git push -u origin HEAD', { cwd: REPORT_DIR, stdio: 'pipe' });
      console.log(c.success(`  ✅ Pushed to ${repoUrl}`));
    } else {
      console.log(c.warning('  No remote URL provided, committed locally.'));
      console.log(c.dim(`  Use: pos sync https://github.com/YOU/REPO.git`));
    }
  } catch (err) {
    const msg = err.stderr || err.message;
    console.log(c.danger(`  Git error: ${msg.slice(0, 200)}`));
    console.log(c.dim('  Tips:'));
    console.log(c.dim('  1. Make sure the GitHub repo exists (empty, no README)'));
    console.log(c.dim('  2. You have push access'));
    console.log(c.dim('  3. Try: pos sync https://github.com/YOU/REPO.git'));
  }

  console.log('');
}

module.exports = { generateReport, syncToGitHub, REPORT_FILE, REPORT_DIR };
