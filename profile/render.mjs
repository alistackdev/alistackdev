import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const DATA_PATH = path.join(__dirname, 'data', 'github.json');
const CARDS_DIR = path.join(__dirname, 'cards');

const FONT_400_PATH = path.join(ROOT, 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2');
const FONT_700_PATH = path.join(ROOT, 'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2');

// 5x7 Pixel Font for Header Name (uppercase + dot + space)
const PIXEL_FONT_5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '_': ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  ' ': ['000', '000', '000', '000', '000', '000', '000']
};

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapText(text, maxChars) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += ' ' + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function shortHash(text) {
  return crypto.createHash('sha1').update(String(text)).digest('hex').slice(0, 7);
}

// Custom crisp line icons for icons missing in simple-icons v16 or link buttons
const CUSTOM_ICONS = {
  aws: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 15.5c-2.5 0-4.5-1.7-4.5-4 0-2 1.4-3.6 3.3-3.9A5.5 5.5 0 0 1 16.5 6.8a4.2 4.2 0 0 1 4.9 4.2c0 2.4-1.8 4.5-4.3 4.5H7Z"/><path d="M5 19c4 2 10 2 14 0"/><path d="m17 17.5 2.2 1.4-.9 2.3"/></g>`,
  linkedin: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 11v5"/><path d="M8 8v.01"/><path d="M12 16v-5"/><path d="M16 16v-3a2 2 0 0 0-4 0"/></g>`,
  globe: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18Z"/></g>`,
  mail: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></g>`,
  pin: `<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6-5.7-6-10.5a6 6 0 1 1 12 0C18 15.3 12 21 12 21Z"/><circle cx="12" cy="10.5" r="2"/></g>`
};

function getSimpleIconPath(slug) {
  const key = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1).toLowerCase();
  const icon = simpleIcons[key];
  return icon ? icon.path : null;
}

function renderIcon(iconName, x, y, size, color) {
  const siPath = getSimpleIconPath(iconName);
  if (siPath) {
    const scale = size / 24;
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><path d="${siPath}" fill="${color}"/></g>`;
  }
  const custom = CUSTOM_ICONS[iconName] || CUSTOM_ICONS.globe;
  const scale = size / 24;
  return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})" color="${color}">${custom}</g>`;
}

let font400Buf = null;
let font700Buf = null;

async function buildFontFaceCss(textUsed) {
  if (!font400Buf) font400Buf = await fs.readFile(FONT_400_PATH);
  if (!font700Buf) font700Buf = await fs.readFile(FONT_700_PATH);

  const uniqueChars = [...new Set((' ' + textUsed).split(''))].join('');
  const [sub400, sub700] = await Promise.all([
    subsetFont(font400Buf, uniqueChars, { targetFormat: 'woff2' }),
    subsetFont(font700Buf, uniqueChars, { targetFormat: 'woff2' })
  ]);

  return `
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 400;
  src: url('data:font/woff2;base64,${sub400.toString('base64')}') format('woff2');
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 700;
  src: url('data:font/woff2;base64,${sub700.toString('base64')}') format('woff2');
}`;
}

function wrapSvg({ width, height, title, palette, fontCss, extraCss, body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>
${fontCss}
    svg { font-family: 'JetBrains Mono', monospace; }
    .card-bg { fill: ${palette.card}; stroke: ${palette.border}; stroke-width: 1.5; }
    .t-main { fill: ${palette.text}; }
    .t-sec { fill: ${palette.secondary}; }
    .t-acc { fill: ${palette.squares[3]}; }
${extraCss}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        opacity: 1 !important;
        transform: none !important;
      }
    }
  </style>
  <rect class="card-bg" x="1" y="1" width="${width - 2}" height="${height - 2}" rx="12" />
${body}
</svg>
`;
}

// Generate 40x40 portrait mosaic from profile/photo.jpg using border-seeded flood-fill background removal
async function buildFaceGrid(photoPath) {
  const fullPath = path.join(ROOT, photoPath);
  const meta = await sharp(fullPath).metadata();
  const w = meta.width || 1024;
  const h = meta.height || 1024;

  // Crop centered tightly on head & shoulders
  const cropSize = Math.round(Math.min(w, h) * 0.80);
  const left = Math.max(0, Math.round((w - cropSize) / 2));
  const top = Math.max(0, Math.round(h * 0.05));

  const { data } = await sharp(fullPath)
    .extract({ left, top, width: cropSize, height: cropSize })
    .resize(40, 40, { fit: 'cover' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Sample studio backdrop color from top corners
  const corners = [
    [0, 0], [1, 0], [2, 0], [0, 1], [1, 1],
    [39, 0], [38, 0], [37, 0], [39, 1], [38, 1]
  ];
  let bgR = 0, bgG = 0, bgB = 0;
  for (const [cx, cy] of corners) {
    const idx = (cy * 40 + cx) * 3;
    bgR += data[idx];
    bgG += data[idx + 1];
    bgB += data[idx + 2];
  }
  bgR /= corners.length;
  bgG /= corners.length;
  bgB /= corners.length;

  const isBgCandidate = (x, y) => {
    const idx = (y * 40 + x) * 3;
    const r = data[idx], g = data[idx + 1], b = data[idx + 2];
    const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    // Studio wall is warm off-white (r >= b - 8), whereas shirt is cool light-blue (b > r + 10)
    return dist < 54 && lum > 0.64 && sat < 42 && (b - r) < 8;
  };

  // 4-connected BFS flood-fill from top, left, and right borders
  const isBg = Array.from({ length: 40 }, () => Array(40).fill(false));
  const queue = [];
  const enqueue = (x, y) => {
    if (x < 0 || x >= 40 || y < 0 || y >= 40 || isBg[y][x]) return;
    if (isBgCandidate(x, y)) {
      isBg[y][x] = true;
      queue.push([x, y]);
    }
  };
  for (let x = 0; x < 40; x++) enqueue(x, 0);
  for (let y = 0; y < 34; y++) {
    enqueue(0, y);
    enqueue(39, y);
  }
  while (queue.length) {
    const [cx, cy] = queue.shift();
    enqueue(cx + 1, cy);
    enqueue(cx - 1, cy);
    enqueue(cx, cy + 1);
    enqueue(cx, cy - 1);
  }

  // Collect foreground luminances for 5th-95th percentile contrast stretching
  const fgLums = [];
  const lumGrid = Array.from({ length: 40 }, () => Array(40).fill(0));
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const idx = (y * 40 + x) * 3;
      const lum = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
      lumGrid[y][x] = lum;
      if (!isBg[y][x]) fgLums.push(lum);
    }
  }
  fgLums.sort((a, b) => a - b);
  const lo = fgLums[Math.floor(fgLums.length * 0.05)] ?? 0.05;
  const hi = fgLums[Math.floor(fgLums.length * 0.95)] ?? 0.85;
  const span = Math.max(0.15, hi - lo);

  const grid = [];
  for (let y = 0; y < 40; y++) {
    const row = [];
    for (let x = 0; x < 40; x++) {
      if (isBg[y][x]) {
        row.push(-1);
      } else {
        const norm = Math.max(0, Math.min(1, (lumGrid[y][x] - lo) / span));
        const shade = Math.max(0, Math.min(6, Math.floor(norm * 6.999)));
        row.push(shade);
      }
    }
    grid.push(row);
  }
  return grid;
}

function generateSampleData(config) {
  const rand = seededRand(20261215);
  const weeks = [];
  const end = new Date('2026-12-15T00:00:00Z');
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 52 * 7 + 1);

  let totalContributions = 0;
  const allDays = [];
  for (let w = 0; w < 52; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const cur = new Date(start);
      cur.setUTCDate(start.getUTCDate() + w * 7 + d);
      const iso = cur.toISOString().slice(0, 10);
      // Create realistic active streak around weeks 30..33 and recent weeks
      let count = 0;
      if (w >= 28 && w <= 30) {
        count = 3 + Math.floor(rand() * 7);
      } else if (w >= 49) {
        count = d === 0 ? 0 : 2 + Math.floor(rand() * 6);
      } else if (rand() > 0.38) {
        count = 1 + Math.floor(rand() * 8);
      }
      totalContributions += count;
      const level =
        count === 0 ? 'NONE' :
        count <= 2 ? 'FIRST_QUARTILE' :
        count <= 4 ? 'SECOND_QUARTILE' :
        count <= 6 ? 'THIRD_QUARTILE' : 'FOURTH_QUARTILE';
      const dayObj = { date: iso, contributionCount: count, contributionLevel: level };
      days.push(dayObj);
      allDays.push(dayObj);
    }
    weeks.push({ contributionDays: days });
  }

  // Compute streaks from sample calendar
  let longestDates = [];
  let run = [];
  for (const day of allDays) {
    if (day.contributionCount > 0) {
      run.push(day.date);
      if (run.length > longestDates.length) longestDates = [...run];
    } else {
      run = [];
    }
  }
  let curRun = [];
  for (let i = allDays.length - 1; i >= 0; i--) {
    if (allDays[i].contributionCount > 0) curRun.unshift(allDays[i].date);
    else if (curRun.length > 0) break;
  }

  return {
    isSample: true,
    username: config.username,
    stats: {
      commits: 642,
      prs: 48,
      issues: 29,
      stars: 18,
      repos: 14
    },
    languages: [
      { name: 'JavaScript', percent: 41.0, color: '#E1141A' },
      { name: 'TypeScript', percent: 26.0, color: '#F08A80' },
      { name: 'PHP', percent: 15.0, color: '#9A0B10' },
      { name: 'Python', percent: 11.0, color: '#7A5E5A' },
      { name: 'Shell', percent: 7.0, color: '#F7C6BF' }
    ],
    calendar: {
      totalContributions,
      weeks
    },
    streaks: {
      currentStreak: {
        count: curRun.length,
        start: curRun[0] || null,
        end: curRun[curRun.length - 1] || null
      },
      longestStreak: {
        count: longestDates.length,
        start: longestDates[0] || null,
        end: longestDates[longestDates.length - 1] || null,
        dates: longestDates
      }
    }
  };
}

// ── CARD 1: HEADER (1280x420) ──
async function renderHeader(config, faceGrid, mode) {
  const pal = config.colors[mode];
  const sq = pal.squares;

  // 7 shades for face: in light mode 0=darkest hair/eyes -> 6=lightest skin; in dark mode flipped so dark features stay dark against card and skin/highlights glow cleanly
  const faceShadesLight = ['#2B0406', '#61070B', '#9A0B10', '#D9141A', '#EB5C59', '#F4A69E', '#FADBD5'];
  const faceShadesDark = ['#26090B', '#540C11', '#871017', '#C2141B', '#E1141A', '#FF5A5E', '#FFC7C8'];
  const faceShades = mode === 'light' ? faceShadesLight : faceShadesDark;

  const extraCss = `
    @keyframes sqPop {
      0%, 58% { opacity: 1; transform: scale(1); }
      62%, 67% { opacity: 0; transform: scale(0.55); }
      72%, 100% { opacity: 1; transform: scale(1); }
    }
    @keyframes nameLight {
      0%, 58% { fill: ${sq[3]}; opacity: 1; }
      62%, 67% { fill: ${sq[0]}; opacity: 0.28; }
      71% { fill: ${sq[4]}; opacity: 1; }
      78%, 100% { fill: ${sq[3]}; opacity: 1; }
    }
    .f-sq { transform-box: fill-box; transform-origin: center; animation: sqPop 12s ease-in-out infinite; }
    .n-sq { animation: nameLight 12s ease-in-out infinite; }
  `;

  let body = '';
  // Left: 40x40 face mosaic at x=36, y=34, cell=8.8, size=7.6
  const fx0 = 36, fy0 = 34, fStep = 8.8, fSize = 7.6;
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const shade = faceGrid[y][x];
      const px = (fx0 + x * fStep).toFixed(1);
      const py = (fy0 + y * fStep).toFixed(1);
      const delay = (((x + y) / 78) * 1.1).toFixed(2);
      if (shade === -1) {
        body += `  <rect x="${px}" y="${py}" width="${fSize}" height="${fSize}" rx="2" fill="none" stroke="${sq[0]}" stroke-width="0.7" opacity="0.22"/>\n`;
      } else {
        body += `  <rect class="f-sq" x="${px}" y="${py}" width="${fSize}" height="${fSize}" rx="2" fill="${faceShades[shade]}" style="animation-delay:${delay}s"/>\n`;
      }
    }
  }

  // Right: 5x7 Pixel Font for headerName on a clean, quiet square grid (no cluttered red noise dots)
  const nameStr = config.headerName.toUpperCase().slice(0, 8);
  const charCols = nameStr.split('').map((ch) => PIXEL_FONT_5X7[ch] || PIXEL_FONT_5X7[' ']);
  // Build matrix 7 rows tall, join with 1-col spacer
  const nameMatrix = Array.from({ length: 7 }, () => []);
  charCols.forEach((glyph, ci) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < glyph[r].length; c++) {
        nameMatrix[r].push(glyph[r][c] === '1' ? 1 : 0);
      }
      if (ci < charCols.length - 1) nameMatrix[r].push(0);
    }
  });

  const gridCols = Math.max(41, nameMatrix[0].length + 2);
  const gridRows = 9;
  const nx0 = 428, ny0 = 44;
  const nStep = Math.min(19.2, Math.floor(810 / gridCols));
  const nSize = nStep - 3;
  const offsetCol = Math.floor((gridCols - nameMatrix[0].length) / 2);

  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const px = (nx0 + c * nStep).toFixed(1);
      const py = (ny0 + r * nStep).toFixed(1);
      const mr = r - 1;
      const mc = c - offsetCol;
      const isLit = mr >= 0 && mr < 7 && mc >= 0 && mc < nameMatrix[0].length && nameMatrix[mr][mc] === 1;
      if (isLit) {
        const delay = ((c / gridCols) * 1.15).toFixed(2);
        body += `  <rect class="n-sq" x="${px}" y="${py}" width="${nSize}" height="${nSize}" rx="3.5" fill="${sq[3]}" style="animation-delay:${delay}s"/>\n`;
      } else {
        body += `  <rect x="${px}" y="${py}" width="${nSize}" height="${nSize}" rx="3.5" fill="${sq[0]}" opacity="0.22"/>\n`;
      }
    }
  }

  // Role / Philosophy & Location underneath pixel name
  const roleLines = wrapText(config.role, 58).slice(0, 2);
  const roleY = ny0 + gridRows * nStep + 36;
  const eyebrow = `@${config.username.toUpperCase()} // BACKEND & AUTOMATION ENGINEER`;
  body += `  <text class="t-sec" x="${nx0}" y="${roleY - 24}" font-size="13" font-weight="700" letter-spacing="1.4">${esc(eyebrow)}</text>\n`;
  roleLines.forEach((line, idx) => {
    body += `  <text class="t-main" x="${nx0}" y="${roleY + idx * 28}" font-size="18" font-weight="700">${esc(line)}</text>\n`;
  });

  const locY = roleY + roleLines.length * 28 + 20;
  body += renderIcon('pin', nx0, locY - 15, 18, sq[3]) + '\n';
  body += `  <text class="t-sec" x="${nx0 + 26}" y="${locY}" font-size="15" font-weight="400">${esc(config.location)}</text>\n`;

  const textUsed = `${eyebrow} ${roleLines.join(' ')} ${config.location}`;
  const fontCss = await buildFontFaceCss(textUsed);
  return wrapSvg({
    width: 1280,
    height: 420,
    title: `${config.headerName} — ${config.username} Profile Header`,
    palette: pal,
    fontCss,
    extraCss,
    body
  });
}

// ── CARD 2: ABOUT (git log --graph, 1280x290) ──
async function renderAbout(config, mode) {
  const pal = config.colors[mode];
  const sq = pal.squares;
  const commits = config.about.slice(0, 4);

  const extraCss = `
    @keyframes lineDraw {
      0%, 58% { stroke-dashoffset: 0; }
      62%, 66% { stroke-dashoffset: 210; }
      76%, 100% { stroke-dashoffset: 0; }
    }
    @keyframes commitPop {
      0%, 58% { opacity: 1; transform: translateY(0); }
      62%, 66% { opacity: 0; transform: translateY(-6px); }
      72%, 100% { opacity: 1; transform: translateY(0); }
    }
    .branch-line { stroke-dasharray: 210; stroke-dashoffset: 0; animation: lineDraw 12s ease-in-out infinite; }
    .c-row { animation: commitPop 12s ease-in-out infinite; }
  `;

  let body = `  <text class="t-sec" x="36" y="42" font-size="14" font-weight="700">$ git log --graph --oneline</text>\n`;
  body += `  <rect x="1220" y="28" width="14" height="14" rx="3" fill="${sq[3]}"/>\n`;
  body += `  <rect x="1200" y="28" width="14" height="14" rx="3" fill="${sq[2]}"/>\n`;
  body += `  <rect x="1180" y="28" width="14" height="14" rx="3" fill="${sq[1]}"/>\n`;

  const startY = 88;
  const rowH = 48;
  const lineX = 52;
  const lineEndY = startY + (commits.length - 1) * rowH;

  body += `  <line class="branch-line" x1="${lineX}" y1="${startY}" x2="${lineX}" y2="${lineEndY}" stroke="${sq[2]}" stroke-width="3" stroke-linecap="round"/>\n`;

  let textUsed = '$ git log --graph --oneline (HEAD -> main) ';
  commits.forEach((c, idx) => {
    const y = startY + idx * rowH;
    const hash = shortHash(`${idx}:${c.date}:${c.message}`);
    const delay = (idx * 0.22).toFixed(2);
    const isHead = idx === 0;
    const nodeFill = isHead ? sq[4] : sq[2];

    body += `  <g class="c-row" style="animation-delay:${delay}s">\n`;
    body += `    <rect x="${lineX - 8}" y="${y - 8}" width="16" height="16" rx="4" fill="${nodeFill}" stroke="${pal.card}" stroke-width="2"/>\n`;
    body += `    <text class="t-acc" x="84" y="${y + 5}" font-size="15" font-weight="700">${hash}</text>\n`;
    let msgX = 166;
    if (isHead) {
      body += `    <rect x="166" y="${y - 12}" width="138" height="22" rx="4" fill="${sq[0]}" stroke="${sq[2]}" stroke-width="1"/>\n`;
      body += `    <text class="t-acc" x="176" y="${y + 4}" font-size="13" font-weight="700">(HEAD -&gt; main)</text>\n`;
      msgX = 318;
    }
    body += `    <text class="t-main" x="${msgX}" y="${y + 5}" font-size="15" font-weight="400">${esc(c.message)}</text>\n`;
    body += `    <text class="t-sec" x="1244" y="${y + 5}" font-size="14" text-anchor="end">${esc(c.date)}</text>\n`;
    body += `  </g>\n`;

    textUsed += `${hash} ${c.message} ${c.date} `;
  });

  const fontCss = await buildFontFaceCss(textUsed);
  return wrapSvg({
    width: 1280,
    height: 290,
    title: 'About — git log',
    palette: pal,
    fontCss,
    extraCss,
    body
  });
}

// ── CARD 3: STACK (16 tools, 8 per row, 1280x330) ──
async function renderStack(config, mode) {
  const pal = config.colors[mode];
  const sq = pal.squares;
  const tools = config.stack.slice(0, 16);

  const extraCss = `
    @keyframes tileFlip {
      0%, 58% { opacity: 1; transform: scaleX(1); }
      62%, 66% { opacity: 0; transform: scaleX(0.15); }
      72%, 100% { opacity: 1; transform: scaleX(1); }
    }
    .s-tile { transform-box: fill-box; transform-origin: center; animation: tileFlip 11s ease-in-out infinite; }
  `;

  let body = `  <text class="t-sec" x="36" y="42" font-size="14" font-weight="700">stack // ${tools.length} core tools</text>\n`;
  let textUsed = `stack // ${tools.length} core tools `;

  const cols = 8;
  const tileW = 136;
  const tileH = 108;
  const gapX = 17;
  const gapY = 16;
  const startX = 36;
  const startY = 66;

  tools.forEach((tool, idx) => {
    const row = Math.floor(idx / cols);
    const col = idx % cols;
    const x = startX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);
    const delay = (idx * 0.08).toFixed(2);
    const fillBg = sq[0];

    body += `  <g class="s-tile" style="animation-delay:${delay}s">\n`;
    body += `    <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="10" fill="${fillBg}" fill-opacity="0.65" stroke="${pal.border}" stroke-width="1"/>\n`;
    body += `    ` + renderIcon(tool.icon, x + (tileW - 36) / 2, y + 20, 36, pal.text) + '\n';
    body += `    <text class="t-main" x="${x + tileW / 2}" y="${y + 84}" font-size="13" font-weight="700" text-anchor="middle">${esc(tool.name)}</text>\n`;
    body += `  </g>\n`;
    textUsed += tool.name + ' ';
  });

  const fontCss = await buildFontFaceCss(textUsed);
  return wrapSvg({
    width: 1280,
    height: 330,
    title: 'Tech Stack',
    palette: pal,
    fontCss,
    extraCss,
    body
  });
}

// ── CARD 4: STATS (630x340, 5 towers of stacked blocks, log scale) ──
async function renderStats(config, data, mode) {
  const pal = config.colors[mode];
  const sq = pal.squares;
  const s = data.stats;
  const items = [
    { label: 'Commits', value: s.commits },
    { label: 'PRs', value: s.prs },
    { label: 'Issues', value: s.issues },
    { label: 'Stars', value: s.stars },
    { label: 'Repos', value: s.repos }
  ];

  const extraCss = `
    @keyframes dropBlock {
      0%, 58% { opacity: 1; transform: translateY(0); }
      62%, 66% { opacity: 0; transform: translateY(-22px); }
      72%, 100% { opacity: 1; transform: translateY(0); }
    }
    .b-blk { animation: dropBlock 10.5s cubic-bezier(0.22, 1, 0.36, 1) infinite; }
  `;

  let body = `  <text class="t-sec" x="28" y="38" font-size="14" font-weight="700">stats // github activity</text>\n`;
  let textUsed = 'stats // github activity Sample data ';

  if (data.isSample) {
    body += `  <rect x="498" y="21" width="104" height="22" rx="4" fill="${sq[0]}" stroke="${sq[2]}" stroke-width="1"/>\n`;
    body += `  <text class="t-sec" x="550" y="36" font-size="11" font-weight="700" text-anchor="middle">Sample data</text>\n`;
  }

  const maxBlocks = 9;
  const baseLineY = 278;
  const blockW = 64;
  const blockH = 16;
  const blockGap = 4;
  const colSpacing = 112;
  const startX = 58;

  items.forEach((item, colIdx) => {
    const val = Math.max(0, Number(item.value) || 0);
    // Log scale so small numbers still show clearly
    const blocks = val === 0 ? 1 : Math.min(maxBlocks, Math.max(1, Math.round(Math.log10(val + 1) * 3.1)));
    const cx = startX + colIdx * colSpacing;

    for (let b = 0; b < blocks; b++) {
      const by = baseLineY - (b + 1) * (blockH + blockGap);
      const shadeIdx = Math.min(4, 1 + Math.floor((b / maxBlocks) * 3.5));
      const delay = (colIdx * 0.14 + b * 0.05).toFixed(2);
      body += `  <rect class="b-blk" x="${cx}" y="${by}" width="${blockW}" height="${blockH}" rx="3.5" fill="${sq[shadeIdx]}" style="animation-delay:${delay}s"/>\n`;
    }

    const topY = baseLineY - blocks * (blockH + blockGap) - 10;
    const valStr = val.toLocaleString('en-US');
    body += `  <text class="t-main b-blk" x="${cx + blockW / 2}" y="${topY}" font-size="17" font-weight="700" text-anchor="middle" style="animation-delay:${(colIdx * 0.14 + blocks * 0.05).toFixed(2)}s">${valStr}</text>\n`;
    body += `  <text class="t-sec" x="${cx + blockW / 2}" y="${baseLineY + 24}" font-size="13" font-weight="700" text-anchor="middle">${esc(item.label)}</text>\n`;
    textUsed += `${valStr} ${item.label} `;
  });

  const fontCss = await buildFontFaceCss(textUsed);
  return wrapSvg({
    width: 630,
    height: 340,
    title: 'GitHub Stats',
    palette: pal,
    fontCss,
    extraCss,
    body
  });
}

// ── CARD 5: LANGUAGES (630x340, 10x10 grid = 100 squares, 1% each) ──
async function renderLanguages(config, data, mode) {
  const pal = config.colors[mode];
  const sq = pal.squares;

  const topLangs = (data.languages || []).slice(0, 5);
  // Allocate exact 100 integer squares using largest-remainder method
  const rawTotal = topLangs.reduce((s, l) => s + l.percent, 0) || 100;
  const scaled = topLangs.map((l) => {
    const exact = (l.percent / rawTotal) * 100;
    return { ...l, squares: Math.floor(exact), rem: exact - Math.floor(exact) };
  });
  let sumSq = scaled.reduce((s, l) => s + l.squares, 0);
  const byRem = [...scaled].sort((a, b) => b.rem - a.rem);
  let ri = 0;
  while (sumSq < 100 && byRem.length > 0) {
    byRem[ri % byRem.length].squares += 1;
    sumSq += 1;
    ri += 1;
  }

  // Palette mapping for up to 5 languages
  const langColors = mode === 'light'
    ? ['#9A0B10', '#E1141A', '#F08A80', '#7A5E5A', '#F7C6BF']
    : ['#FF5A5E', '#E1141A', '#A98F8B', '#9A1218', '#5A0D12'];

  const cellColors = [];
  scaled.forEach((l, i) => {
    for (let k = 0; k < l.squares; k++) cellColors.push(langColors[i % langColors.length]);
  });
  while (cellColors.length < 100) cellColors.push(sq[0]);

  const extraCss = `
    @keyframes langFill {
      0%, 58% { opacity: 1; transform: scale(1); }
      62%, 66% { opacity: 0.18; transform: scale(0.7); }
      70%, 100% { opacity: 1; transform: scale(1); }
    }
    .l-sq { transform-box: fill-box; transform-origin: center; animation: langFill 11.5s ease-in-out infinite; }
  `;

  let body = `  <text class="t-sec" x="28" y="38" font-size="14" font-weight="700">languages // 10x10 breakdown</text>\n`;
  let textUsed = 'languages // 10x10 breakdown Sample data ';

  if (data.isSample) {
    body += `  <rect x="498" y="21" width="104" height="22" rx="4" fill="${sq[0]}" stroke="${sq[2]}" stroke-width="1"/>\n`;
    body += `  <text class="t-sec" x="550" y="36" font-size="11" font-weight="700" text-anchor="middle">Sample data</text>\n`;
  }

  // 10x10 grid on left
  const gx0 = 32, gy0 = 70, gStep = 23, gSize = 19;
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gx0 + c * gStep;
    const y = gy0 + r * gStep;
    const delay = (i * 0.014).toFixed(2);
    body += `  <rect class="l-sq" x="${x}" y="${y}" width="${gSize}" height="${gSize}" rx="4" fill="${cellColors[i]}" style="animation-delay:${delay}s"/>\n`;
  }

  // Legend on right
  const lx = 296;
  const ly0 = 88;
  scaled.forEach((l, i) => {
    const y = ly0 + i * 44;
    const pctStr = `${l.percent.toFixed(1)}%`;
    body += `  <rect x="${lx}" y="${y - 13}" width="18" height="18" rx="4" fill="${langColors[i % langColors.length]}"/>\n`;
    body += `  <text class="t-main" x="${lx + 28}" y="${y}" font-size="15" font-weight="700">${esc(l.name)}</text>\n`;
    body += `  <text class="t-sec" x="596" y="${y}" font-size="14" font-weight="400" text-anchor="end">${pctStr}</text>\n`;
    textUsed += `${l.name} ${pctStr} `;
  });

  const fontCss = await buildFontFaceCss(textUsed);
  return wrapSvg({
    width: 630,
    height: 340,
    title: 'Top Languages',
    palette: pal,
    fontCss,
    extraCss,
    body
  });
}

// ── CARD 6: STREAK (1280x300, 52-week graph + longest streak wave + metrics) ──
async function renderStreak(config, data, mode) {
  const pal = config.colors[mode];
  const sq = pal.squares;
  const weeks = (data.calendar?.weeks || []).slice(-52);
  const longestDates = new Set(data.streaks?.longestStreak?.dates || []);
  const longestList = data.streaks?.longestStreak?.dates || [];
  const longestIndexMap = new Map(longestList.map((d, i) => [d, i]));

  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4
  };

  const extraCss = `
    @keyframes dayPop {
      0%, 56% { opacity: 1; transform: scale(1); }
      60%, 64% { opacity: 0.15; transform: scale(0.6); }
      68%, 100% { opacity: 1; transform: scale(1); }
    }
    @keyframes streakIgnite {
      0%, 56% { fill: ${sq[4]}; opacity: 1; transform: scale(1); }
      60%, 66% { fill: ${sq[1]}; opacity: 0.35; transform: scale(0.75); }
      74% { fill: ${sq[4]}; opacity: 1; transform: scale(1.18); }
      80%, 100% { fill: ${sq[4]}; opacity: 1; transform: scale(1); }
    }
    .cal-d { transform-box: fill-box; transform-origin: center; animation: dayPop 13s ease-in-out infinite; }
    .cal-st { transform-box: fill-box; transform-origin: center; animation: streakIgnite 13s ease-in-out infinite; }
  `;

  let body = `  <text class="t-sec" x="36" y="42" font-size="14" font-weight="700">contributions // 52-week heatmap &amp; streak</text>\n`;
  let textUsed = 'contributions // 52-week heatmap & streak Total Contributions Current Streak Longest Streak Sample data days ';

  if (data.isSample) {
    body += `  <rect x="1140" y="25" width="104" height="22" rx="4" fill="${sq[0]}" stroke="${sq[2]}" stroke-width="1"/>\n`;
    body += `  <text class="t-sec" x="1192" y="40" font-size="11" font-weight="700" text-anchor="middle">Sample data</text>\n`;
  }

  const gx0 = 36, gy0 = 78, step = 15.6, size = 12.6;
  weeks.forEach((week, wi) => {
    (week.contributionDays || []).forEach((day, di) => {
      const x = (gx0 + wi * step).toFixed(1);
      const y = (gy0 + di * step).toFixed(1);
      const lv = levelMap[day.contributionLevel] ?? (day.contributionCount > 0 ? 2 : 0);
      if (longestDates.has(day.date)) {
        const idx = longestIndexMap.get(day.date) || 0;
        const delay = (0.5 + idx * 0.05).toFixed(2);
        body += `  <rect class="cal-st" x="${x}" y="${y}" width="${size}" height="${size}" rx="2.5" fill="${sq[4]}" style="animation-delay:${delay}s"/>\n`;
      } else {
        const delay = ((wi / 52) * 0.6).toFixed(2);
        body += `  <rect class="cal-d" x="${x}" y="${y}" width="${size}" height="${size}" rx="2.5" fill="${sq[lv]}" style="animation-delay:${delay}s"/>\n`;
      }
    });
  });

  // Side metrics
  const mx = 884;
  const totalStr = (data.calendar?.totalContributions || 0).toLocaleString('en-US');
  const curCount = data.streaks?.currentStreak?.count || 0;
  const curRange = data.streaks?.currentStreak?.start
    ? `${data.streaks.currentStreak.start} -> ${data.streaks.currentStreak.end}`
    : 'No active streak';
  const longCount = data.streaks?.longestStreak?.count || 0;
  const longRange = data.streaks?.longestStreak?.start
    ? `${data.streaks.longestStreak.start} -> ${data.streaks.longestStreak.end}`
    : 'No streak data';

  const metrics = [
    { label: 'Total Contributions', val: totalStr, sub: 'Past 52 weeks' },
    { label: 'Current Streak', val: `${curCount} days`, sub: curRange },
    { label: 'Longest Streak', val: `${longCount} days`, sub: longRange }
  ];

  metrics.forEach((m, i) => {
    const my = 80 + i * 68;
    body += `  <rect x="${mx}" y="${my - 14}" width="360" height="58" rx="8" fill="${sq[0]}" fill-opacity="0.45" stroke="${pal.border}" stroke-width="1"/>\n`;
    body += `  <text class="t-sec" x="${mx + 16}" y="${my + 6}" font-size="12" font-weight="700">${esc(m.label)}</text>\n`;
    body += `  <text class="t-sec" x="${mx + 16}" y="${my + 29}" font-size="11">${esc(m.sub)}</text>\n`;
    body += `  <text class="t-acc" x="${mx + 344}" y="${my + 18}" font-size="18" font-weight="700" text-anchor="end">${esc(m.val)}</text>\n`;
    textUsed += `${m.label} ${m.sub} ${m.val} `;
  });

  const fontCss = await buildFontFaceCss(textUsed);
  return wrapSvg({
    width: 1280,
    height: 300,
    title: 'Contribution Streak',
    palette: pal,
    fontCss,
    extraCss,
    body
  });
}

// ── CARD 7A: PROJECTS HEADING (1280x76) ──
async function renderProjectsHeading(config, mode) {
  const pal = config.colors[mode];
  const sq = pal.squares;
  const extraCss = `
    @keyframes hSq {
      0%, 58% { opacity: 1; }
      63%, 67% { opacity: 0.25; }
      72%, 100% { opacity: 1; }
    }
    .h-sq { animation: hSq 11s ease-in-out infinite; }
  `;
  let squares = '';
  for (let i = 0; i < 8; i++) {
    squares += `  <rect class="h-sq" x="${1090 + i * 20}" y="31" width="14" height="14" rx="3" fill="${sq[i % 5]}" style="animation-delay:${(i * 0.08).toFixed(2)}s"/>\n`;
  }
  const title = 'projects // selected systems & repositories';
  const body = `  <rect x="36" y="30" width="16" height="16" rx="4" fill="${sq[3]}"/>\n  <text class="t-main" x="64" y="43" font-size="16" font-weight="700">${esc(title)}</text>\n${squares}`;
  const fontCss = await buildFontFaceCss(title);
  return wrapSvg({
    width: 1280,
    height: 76,
    title: 'Projects Heading',
    palette: pal,
    fontCss,
    extraCss,
    body
  });
}

// ── CARD 7B: PROJECT CARD (630x220) ──
async function renderProjectCard(config, proj, idx, mode) {
  const pal = config.colors[mode];
  const sq = pal.squares;

  const extraCss = `
    @keyframes pDot {
      0%, 58% { opacity: 1; transform: scale(1); }
      62%, 67% { opacity: 0.2; transform: scale(0.6); }
      72%, 100% { opacity: 1; transform: scale(1); }
    }
    .p-dot { transform-box: fill-box; transform-origin: center; animation: pDot 11.5s ease-in-out infinite; }
  `;

  const descLines = wrapText(proj.description, 48).slice(0, 2);
  let body = '';
  // Decorative 3-square corner pulse
  for (let i = 0; i < 3; i++) {
    body += `  <rect class="p-dot" x="${544 + i * 20}" y="28" width="14" height="14" rx="3" fill="${sq[2 + (i % 3)]}" style="animation-delay:${(idx * 0.15 + i * 0.09).toFixed(2)}s"/>\n`;
  }

  body += `  <rect x="28" y="27" width="14" height="14" rx="3.5" fill="${sq[3]}"/>\n`;
  body += `  <text class="t-main" x="52" y="40" font-size="18" font-weight="700">${esc(proj.name)}</text>\n`;

  descLines.forEach((line, li) => {
    body += `  <text class="t-sec" x="28" y="${80 + li * 25}" font-size="14">${esc(line)}</text>\n`;
  });

  // Language dot + tags row at bottom
  const bottomY = 176;
  body += `  <rect class="p-dot" x="28" y="${bottomY - 12}" width="12" height="12" rx="3" fill="${sq[4]}" style="animation-delay:${(idx * 0.18).toFixed(2)}s"/>\n`;
  body += `  <text class="t-main" x="48" y="${bottomY - 1}" font-size="13" font-weight="700">${esc(proj.language)}</text>\n`;

  let tagX = 598;
  [...(proj.tags || [])].reverse().forEach((tag) => {
    const w = tag.length * 8.2 + 20;
    tagX -= w;
    body += `  <rect x="${tagX}" y="${bottomY - 18}" width="${w}" height="24" rx="5" fill="${sq[0]}" stroke="${sq[2]}" stroke-width="1"/>\n`;
    body += `  <text class="t-sec" x="${tagX + w / 2}" y="${bottomY - 2}" font-size="12" font-weight="700" text-anchor="middle">${esc(tag)}</text>\n`;
    tagX -= 8;
  });

  const textUsed = `${proj.name} ${descLines.join(' ')} ${proj.language} ${(proj.tags || []).join(' ')}`;
  const fontCss = await buildFontFaceCss(textUsed);
  return wrapSvg({
    width: 630,
    height: 220,
    title: `Project: ${proj.name}`,
    palette: pal,
    fontCss,
    extraCss,
    body
  });
}

// ── CARD 8: LINK BUTTON (300x92) ──
async function renderLinkCard(config, link, idx, mode) {
  const pal = config.colors[mode];
  const sq = pal.squares;

  const extraCss = `
    @keyframes lPulse {
      0%, 58% { opacity: 1; }
      62%, 67% { opacity: 0.3; }
      72%, 100% { opacity: 1; }
    }
    .l-pulse { animation: lPulse 10.5s ease-in-out infinite; }
  `;

  let body = `  <rect x="18" y="21" width="50" height="50" rx="10" fill="${sq[0]}" stroke="${sq[2]}" stroke-width="1"/>\n`;
  body += `  ` + renderIcon(link.icon, 30, 33, 26, sq[3]) + '\n';
  body += `  <text class="t-main" x="82" y="42" font-size="16" font-weight="700">${esc(link.label)}</text>\n`;
  body += `  <text class="t-sec" x="82" y="64" font-size="12">${esc(link.handle)}</text>\n`;
  body += `  <rect class="l-pulse" x="272" y="39" width="12" height="12" rx="3" fill="${sq[3]}" style="animation-delay:${(idx * 0.16).toFixed(2)}s"/>\n`;

  const textUsed = `${link.label} ${link.handle}`;
  const fontCss = await buildFontFaceCss(textUsed);
  return wrapSvg({
    width: 300,
    height: 92,
    title: `Link: ${link.label}`,
    palette: pal,
    fontCss,
    extraCss,
    body
  });
}

// ── CARD 9: FOOTER (1280x110) ──
async function renderFooter(config, mode) {
  const pal = config.colors[mode];
  const sq = pal.squares;

  const extraCss = `
    @keyframes barFill {
      0%, 58% { opacity: 1; transform: scale(1); }
      62%, 66% { opacity: 0.15; transform: scale(0.6); }
      71%, 100% { opacity: 1; transform: scale(1); }
    }
    @keyframes doneFade {
      0%, 58% { opacity: 1; }
      62%, 75% { opacity: 0.2; }
      82%, 100% { opacity: 1; }
    }
    .f-bar { transform-box: fill-box; transform-origin: center; animation: barFill 11s ease-in-out infinite; }
    .f-done { animation: doneFade 11s ease-in-out infinite; }
  `;

  let body = `  <text class="t-main" x="36" y="61" font-size="16" font-weight="700">$ git push origin main</text>\n`;

  const barCount = 24;
  const bx0 = 330;
  for (let i = 0; i < barCount; i++) {
    const bx = bx0 + i * 24;
    const shade = sq[1 + Math.floor((i / barCount) * 3.8)];
    const delay = (i * 0.04).toFixed(2);
    body += `  <rect class="f-bar" x="${bx}" y="46" width="18" height="18" rx="4" fill="${shade}" style="animation-delay:${delay}s"/>\n`;
  }

  body += `  <text class="t-acc f-done" x="1244" y="61" font-size="15" font-weight="700" text-anchor="end">Everything up-to-date</text>\n`;

  const textUsed = '$ git push origin main Everything up-to-date';
  const fontCss = await buildFontFaceCss(textUsed);
  return wrapSvg({
    width: 1280,
    height: 110,
    title: 'Footer — git push origin main',
    palette: pal,
    fontCss,
    extraCss,
    body
  });
}

function buildPicture(cardName, alt, widthAttr) {
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${cardName}-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${cardName}-light.svg" />
  <img src="profile/cards/${cardName}-light.svg" alt="${esc(alt)}" width="${widthAttr}" />
</picture>`;
}

function generateReadme(config) {
  const l = config.links;

  return `<p align="center">
${buildPicture('header', `${config.headerName} — ${config.username} Backend & Automation Engineer`, '100%')}
</p>

<p align="center">
${buildPicture('about', 'About — git log commit history', '100%')}
</p>

<p align="center">
${buildPicture('stack', 'Core backend, cloud, and AI technology stack', '100%')}
</p>

<p align="center">
${buildPicture('stats', 'GitHub activity statistics', '49%')}
${buildPicture('languages', 'Top programming languages breakdown', '49%')}
</p>

<p align="center">
${buildPicture('streak', '52-week contribution heatmap and streak metrics', '100%')}
</p>

<p align="center">
<a href="${l[0].url}">
${buildPicture('link-1', `${l[0].label}: ${l[0].handle}`, '23%')}
</a>
<a href="${l[1].url}">
${buildPicture('link-2', `${l[1].label}: ${l[1].handle}`, '23%')}
</a>
<a href="${l[2].url}">
${buildPicture('link-3', `${l[2].label}: ${l[2].handle}`, '23%')}
</a>
<a href="${l[3].url}">
${buildPicture('link-4', `${l[3].label}: ${l[3].handle}`, '23%')}
</a>
</p>

<p align="center">
${buildPicture('footer', 'git push origin main — Everything up-to-date', '100%')}
</p>
`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));

  let data;
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    data = { ...JSON.parse(raw), isSample: false };
    console.log(`Loaded live GitHub data from ${path.relative(ROOT, DATA_PATH)}`);
  } catch {
    data = generateSampleData(config);
    console.log('No profile/data/github.json found — rendering with deterministic sample data.');
  }

  const faceGrid = await buildFaceGrid(config.photo);
  await fs.mkdir(CARDS_DIR, { recursive: true });

  const outputs = [];
  for (const mode of ['light', 'dark']) {
    outputs.push([`header-${mode}.svg`, await renderHeader(config, faceGrid, mode)]);
    outputs.push([`about-${mode}.svg`, await renderAbout(config, mode)]);
    outputs.push([`stack-${mode}.svg`, await renderStack(config, mode)]);
    outputs.push([`stats-${mode}.svg`, await renderStats(config, data, mode)]);
    outputs.push([`languages-${mode}.svg`, await renderLanguages(config, data, mode)]);
    outputs.push([`streak-${mode}.svg`, await renderStreak(config, data, mode)]);

    for (let i = 0; i < 4; i++) {
      outputs.push([`link-${i + 1}-${mode}.svg`, await renderLinkCard(config, config.links[i], i, mode)]);
    }

    outputs.push([`footer-${mode}.svg`, await renderFooter(config, mode)]);
  }

  await Promise.all(
    outputs.map(([name, svg]) => fs.writeFile(path.join(CARDS_DIR, name), svg, 'utf8'))
  );

  const readme = generateReadme(config);
  await fs.writeFile(path.join(ROOT, 'README.md'), readme, 'utf8');

  console.log(`Rendered ${outputs.length} SVG cards into profile/cards/ and updated README.md.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
