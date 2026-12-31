// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Resvg, initWasm } from '@resvg/resvg-wasm';

export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;

const MODULE_PATH = fileURLToPath(import.meta.url);
const MODULE_DIR = path.dirname(MODULE_PATH);
const FONTS_DIR = path.resolve(MODULE_DIR, '../assets/fonts');
const REGULAR_FONT_PATH = path.join(FONTS_DIR, 'NotoSans-Regular.ttf');
const BOLD_FONT_PATH = path.join(FONTS_DIR, 'NotoSans-Bold.ttf');

const require = createRequire(import.meta.url);

let wasmInitPromise = null;
let cachedFontBuffers = null;

const ACCENT_COLORS = {
  'ev-established': '#22b573',
  'ev-limited': '#f0a52a',
  'ev-none': '#7a9bb8',
  'ev-refuted': '#e04f4f',
  dossier: '#e04f4f',
  default: '#5ce1d6',
};

const BADGE_THEMES = {
  'ev-established': {
    bg: '#103b2c',
    border: '#38c98a',
    dot: '#38c98a',
    text: '#b8f5d8',
  },
  'ev-limited': {
    bg: '#3d2b0c',
    border: '#f5b841',
    dot: '#f5b841',
    text: '#ffe5a8',
  },
  'ev-none': {
    bg: '#1d3147',
    border: '#89a8c7',
    dot: '#89a8c7',
    text: '#dce9f5',
  },
  'ev-refuted': {
    bg: '#42171b',
    border: '#f06464',
    dot: '#f06464',
    text: '#ffd1d1',
  },
  dossier: {
    bg: '#3b1922',
    border: '#e66c75',
    dot: '#f06464',
    text: '#ffd7da',
  },
  default: {
    bg: '#0f3045',
    border: '#49bfb5',
    dot: '#5ce1d6',
    text: '#ccf7f3',
  },
};

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function estimateCharWidth(ch, fontSize, isBold = false) {
  const boldFactor = isBold ? 1.08 : 1.0;
  if (ch === ' ' || ch === '\u00a0') return fontSize * 0.28;
  if ("ilIj1.,:;!|'’`".includes(ch)) return fontSize * 0.29 * boldFactor;
  if ('frt()-/\\[]{}«»'.includes(ch)) return fontSize * 0.40 * boldFactor;
  if ('MWmw@%—–®œŒ'.includes(ch)) return fontSize * 0.90 * boldFactor;
  if (ch >= 'A' && ch <= 'Z') return fontSize * 0.69 * boldFactor;
  if (ch >= 'À' && ch <= 'Ö') return fontSize * 0.69 * boldFactor;
  if (ch >= 'Ø' && ch <= 'Ý') return fontSize * 0.69 * boldFactor;
  if (ch === '·') return fontSize * 0.34;
  return fontSize * 0.59 * boldFactor;
}

function estimateTextWidth(text, fontSize, isBold = false) {
  let width = 0;
  for (const ch of String(text || '')) {
    width += estimateCharWidth(ch, fontSize, isBold);
  }
  return width;
}

function truncateToWidth(text, maxWidth, fontSize, isBold = false) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  const ellipsis = '…';
  if (estimateTextWidth(clean, fontSize, isBold) <= maxWidth) return clean;

  // Prefer breaking cleanly on a word boundary
  const words = clean.split(' ');
  if (words.length > 1) {
    let fitted = '';
    for (const word of words) {
      const candidate = fitted ? `${fitted} ${word}` : word;
      if (estimateTextWidth(`${candidate}${ellipsis}`, fontSize, isBold) <= maxWidth) {
        fitted = candidate;
      } else {
        break;
      }
    }
    if (fitted) {
      return fitted.replace(/[\s,;:–—-]+$/u, '') + ellipsis;
    }
  }

  // Fallback for a single oversized token
  let result = '';
  let used = estimateCharWidth(ellipsis, fontSize, isBold);
  for (const ch of clean) {
    const w = estimateCharWidth(ch, fontSize, isBold);
    if (used + w > maxWidth) break;
    result += ch;
    used += w;
  }
  return result.replace(/[\s,;:–—-]+$/u, '') + ellipsis;
}

function normalizeFrenchSpaces(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/«\s+/g, '«\u00a0')
    .replace(/\s+»/g, '\u00a0»')
    .replace(/\s+([:;!?])/g, '\u00a0$1');
}

function wrapText(text, maxWidth, fontSize, maxLines, isBold = false) {
  const normalized = normalizeFrenchSpaces(text);
  if (!normalized) return [];

  const words = normalized.split(' ');
  const lines = [];
  let current = '';

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i];
    const candidate = current ? `${current} ${word}` : word;
    if (estimateTextWidth(candidate, fontSize, isBold) <= maxWidth) {
      current = candidate;
      continue;
    }

    if (current) {
      if (lines.length === maxLines - 1) {
        const remaining = [current, ...words.slice(i)].join(' ');
        lines.push(truncateToWidth(remaining, maxWidth, fontSize, isBold));
        return lines;
      }
      lines.push(current);
      if (estimateTextWidth(word, fontSize, isBold) <= maxWidth) {
        current = word;
      } else {
        current = truncateToWidth(word, maxWidth, fontSize, isBold);
      }
    } else {
      if (lines.length === maxLines - 1) {
        lines.push(truncateToWidth(words.slice(i).join(' '), maxWidth, fontSize, isBold));
        return lines;
      }
      lines.push(truncateToWidth(word, maxWidth, fontSize, isBold));
      current = '';
    }
  }

  if (current) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

export function ogFilenameForDoc(lang, doc) {
  if (doc.relPath === 'index.md') return `${lang}-index.png`;
  if (doc.relPath === 'fiches/index.md') return `${lang}-fiches-index.png`;
  if (doc.relPath === 'dossiers/index.md') return `${lang}-dossiers-index.png`;
  if (doc.meta.section === 'fiches') return `${lang}-fiche-${doc.meta.slug}.png`;
  if (doc.meta.section === 'dossiers') return `${lang}-dossier-${doc.meta.slug}.png`;
  return `${lang}-${doc.meta.slug}.png`;
}

export function buildOgSvg({
  title,
  summary = '',
  sectionPill,
  badgeText,
  badgeTone = 'default',
  accentTone = 'default',
  footerLeft = '',
  domain = 'nfm.cognidamesh.org',
  licenseLabel = 'CC BY-SA 4.0',
}) {
  const accentColor = ACCENT_COLORS[accentTone] || ACCENT_COLORS.default;
  const badgeTheme = BADGE_THEMES[badgeTone] || BADGE_THEMES.default;

  const padX = 64;
  const contentWidth = OG_IMAGE_WIDTH - padX * 2; // 1072
  const dividerY = 528;

  // Section pill width (top-right, symmetrical padding)
  const pillFontSize = 15;
  const pillText = String(sectionPill || '').toUpperCase();
  const pillLetterSpacingExtra = Math.max(0, pillText.length - 1) * 0.7;
  const pillWidth = Math.min(
    440,
    Math.max(150, Math.ceil(estimateTextWidth(pillText, pillFontSize, true) + pillLetterSpacingExtra) + 46)
  );
  const pillX = OG_IMAGE_WIDTH - padX - pillWidth;
  const pillY = 56;
  const pillHeight = 36;

  // Context / evidence badge (below header, generous symmetrical padding around dot + label)
  const badgeFontSize = 17;
  const badgeLabel = String(badgeText || '').trim();
  const maxBadgeTextWidth = contentWidth - 76;
  const fittedBadgeLabel = truncateToWidth(badgeLabel, maxBadgeTextWidth, badgeFontSize, true);
  const badgeWidth = Math.min(
    contentWidth,
    Math.max(180, Math.ceil(estimateTextWidth(fittedBadgeLabel, badgeFontSize, true)) + 68)
  );
  const badgeX = padX;
  const badgeY = 134;
  const badgeHeight = 44;

  // Adaptive title sizing
  const cleanTitle = String(title || '').replace(/\s+/g, ' ').trim();
  let titleFontSize = 38;
  let titleLineHeight = 49;
  if (cleanTitle.length <= 28) {
    titleFontSize = 52;
    titleLineHeight = 64;
  } else if (cleanTitle.length <= 58) {
    titleFontSize = 44;
    titleLineHeight = 56;
  }
  const titleLines = wrapText(cleanTitle, contentWidth - 16, titleFontSize, 3, true);
  const titleTopY = 208;
  const titleBaselineStart = titleTopY + titleFontSize;
  const titleBottomY = titleTopY + titleLines.length * titleLineHeight;

  // Dynamic summary placement (aligned cleanly within divider margins, never overlaps title or footer)
  const summaryFontSize = 22;
  const summaryLineHeight = 33;
  const summaryTopY = titleBottomY + 24;
  const availableForSummary = dividerY - 24 - summaryTopY;
  const maxSummaryLines = Math.max(0, Math.min(3, Math.floor(availableForSummary / summaryLineHeight)));
  const summaryLines = maxSummaryLines > 0
    ? wrapText(summary, contentWidth - 12, summaryFontSize, maxSummaryLines, false)
    : [];
  const summaryBaselineStart = summaryTopY + summaryFontSize;

  // Footer left text (truncated safely to avoid colliding with right domain label)
  const footerRightWidth = estimateTextWidth(`${domain} · ${licenseLabel}`, 20, true) + 32;
  const footerLeftMaxWidth = Math.max(240, contentWidth - footerRightWidth);
  const fittedFooterLeft = truncateToWidth(String(footerLeft || ''), footerLeftMaxWidth, 18, false);

  const titleTspans = titleLines
    .map((line, idx) => {
      const y = titleBaselineStart + idx * titleLineHeight;
      return `<text x="${padX}" y="${y}" font-family="Noto Sans" font-size="${titleFontSize}" font-weight="700" fill="#ffffff" letter-spacing="-0.4">${escapeXml(line)}</text>`;
    })
    .join('\n  ');

  const summaryTspans = summaryLines
    .map((line, idx) => {
      const y = summaryBaselineStart + idx * summaryLineHeight;
      return `<text x="${padX}" y="${y}" font-family="Noto Sans" font-size="${summaryFontSize}" font-weight="400" fill="#c7d7e6">${escapeXml(line)}</text>`;
    })
    .join('\n  ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" viewBox="0 0 ${OG_IMAGE_WIDTH} ${OG_IMAGE_HEIGHT}">
  <defs>
    <linearGradient id="bg-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#091726"/>
      <stop offset="55%" stop-color="#0d1f33"/>
      <stop offset="100%" stop-color="#122c47"/>
    </linearGradient>
    <radialGradient id="glow-teal" cx="0.88" cy="0.22" r="0.52">
      <stop offset="0%" stop-color="#5ce1d6" stop-opacity="0.16"/>
      <stop offset="65%" stop-color="#154c79" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#0d1f33" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow-accent" cx="0.15" cy="0.02" r="0.48">
      <stop offset="0%" stop-color="${accentColor}" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#0d1f33" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <!-- Background -->
  <rect width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" fill="url(#bg-grad)"/>
  <rect width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" fill="url(#glow-teal)"/>
  <rect width="${OG_IMAGE_WIDTH}" height="${OG_IMAGE_HEIGHT}" fill="url(#glow-accent)"/>

  <!-- Subtle hexagonal mesh motif on right edge -->
  <g fill="none" stroke="#8be9e1" stroke-opacity="0.075" stroke-width="1.5">
    <polygon points="1030,68 1120,120 1120,224 1030,276 940,224 940,120"/>
    <polygon points="1165,146 1255,198 1255,302 1165,354 1075,302 1075,198"/>
    <polygon points="1030,276 1120,328 1120,432 1030,484 940,432 940,328"/>
    <polygon points="895,198 985,250 985,354 895,406 805,354 805,250" stroke-opacity="0.04"/>
    <circle cx="1030" cy="276" r="5" fill="#5ce1d6" fill-opacity="0.16" stroke="none"/>
    <circle cx="1120" cy="224" r="4" fill="#8be9e1" fill-opacity="0.14" stroke="none"/>
    <circle cx="940" cy="224" r="4" fill="#8be9e1" fill-opacity="0.12" stroke="none"/>
    <circle cx="1120" cy="328" r="4" fill="#8be9e1" fill-opacity="0.14" stroke="none"/>
    <circle cx="940" cy="328" r="4" fill="#8be9e1" fill-opacity="0.12" stroke="none"/>
    <circle cx="1030" cy="484" r="4" fill="#5ce1d6" fill-opacity="0.14" stroke="none"/>
  </g>

  <!-- Top semantic accent bar -->
  <rect x="0" y="0" width="${OG_IMAGE_WIDTH}" height="7" fill="${accentColor}"/>

  <!-- Header: brand mark + wordmark -->
  <g transform="translate(${padX}, 49) scale(1.225)">
    <rect width="40" height="40" rx="9" fill="#0d1f33" stroke="#244a6e" stroke-width="1"/>
    <polygon points="20,6.5 31.7,13.25 31.7,26.75 20,33.5 8.3,26.75 8.3,13.25" fill="#154c79" stroke="#5ce1d6" stroke-width="1.6"/>
    <path d="M13.5 16L20 12.2L26.5 16M13.5 24L20 27.8L26.5 24M20 12.2V27.8" stroke="#8be9e1" stroke-width="1.2" stroke-opacity="0.55"/>
    <path d="M14.2 20.4L18.1 24.1L25.8 15.9" stroke="#7be0d6" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="20" cy="12.2" r="1.8" fill="#e8f4f8"/>
    <circle cx="13.5" cy="16" r="1.5" fill="#7be0d6"/>
    <circle cx="26.5" cy="16" r="1.5" fill="#7be0d6"/>
    <circle cx="13.5" cy="24" r="1.5" fill="#7be0d6"/>
    <circle cx="26.5" cy="24" r="1.5" fill="#7be0d6"/>
    <circle cx="20" cy="27.8" r="1.8" fill="#e8f4f8"/>
  </g>
  <text x="${padX + 66}" y="83" font-family="Noto Sans" font-size="28" font-weight="700" fill="#f4f7fa">Cognidamesh-NFM</text>

  <!-- Header: section + language pill -->
  <rect x="${pillX}" y="${pillY}" width="${pillWidth}" height="${pillHeight}" rx="18" fill="#132d49" stroke="#2c557d" stroke-width="1.2"/>
  <text x="${pillX + pillWidth / 2}" y="${pillY + 23.5}" text-anchor="middle" font-family="Noto Sans" font-size="${pillFontSize}" font-weight="700" fill="#9fd9e8" letter-spacing="0.7">${escapeXml(pillText)}</text>

  <!-- Evidence / context badge -->
  <rect x="${badgeX}" y="${badgeY}" width="${badgeWidth}" height="${badgeHeight}" rx="22" fill="${badgeTheme.bg}" stroke="${badgeTheme.border}" stroke-width="1.5"/>
  <circle cx="${badgeX + 24}" cy="${badgeY + badgeHeight / 2}" r="6" fill="${badgeTheme.dot}"/>
  <text x="${badgeX + 41}" y="${badgeY + 28}" font-family="Noto Sans" font-size="${badgeFontSize}" font-weight="700" fill="${badgeTheme.text}">${escapeXml(fittedBadgeLabel)}</text>

  <!-- Main title -->
  ${titleTspans}

  <!-- Summary -->
  ${summaryTspans}

  <!-- Footer -->
  <line x1="${padX}" y1="${dividerY}" x2="${OG_IMAGE_WIDTH - padX}" y2="${dividerY}" stroke="#23415f" stroke-width="1.5"/>
  <text x="${padX}" y="571" font-family="Noto Sans" font-size="18" font-weight="400" fill="#95b7d2">${escapeXml(fittedFooterLeft)}</text>
  <text x="${OG_IMAGE_WIDTH - padX}" y="571" text-anchor="end" font-family="Noto Sans" font-size="16" font-weight="400" fill="#7f9bb5"><tspan font-size="20" font-weight="700" fill="#5ce1d6">${escapeXml(domain)}</tspan> · ${escapeXml(licenseLabel)}</text>
</svg>`;
}

async function ensureWasmInitialized() {
  if (!wasmInitPromise) {
    const wasmPath = require.resolve('@resvg/resvg-wasm/index_bg.wasm');
    const wasmBytes = readFileSync(wasmPath);
    wasmInitPromise = initWasm(wasmBytes);
  }
  await wasmInitPromise;
}

function getFontBuffers() {
  if (!cachedFontBuffers) {
    cachedFontBuffers = [
      readFileSync(REGULAR_FONT_PATH),
      readFileSync(BOLD_FONT_PATH),
    ];
  }
  return cachedFontBuffers;
}

async function renderBatchSequential(cards) {
  await ensureWasmInitialized();
  const fontBuffers = getFontBuffers();
  const batch = [];

  for (const card of cards) {
    const svg = buildOgSvg(card);
    const resvg = new Resvg(svg, {
      fitTo: {
        mode: 'width',
        value: OG_IMAGE_WIDTH,
      },
      font: {
        fontBuffers,
        loadSystemFonts: false,
        defaultFontFamily: 'Noto Sans',
      },
    });
    const rendered = resvg.render();
    const pngBuffer = Buffer.from(rendered.asPng());
    batch.push({ filename: card.filename, pngBuffer });
    rendered.free?.();
    resvg.free?.();
  }

  return batch;
}

function runWorker(cardsChunk) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(MODULE_PATH, { workerData: cardsChunk });
    worker.once('message', resolve);
    worker.once('error', reject);
    worker.once('exit', (code) => {
      if (code !== 0) {
        reject(new Error(`OG image worker exited with code ${code}`));
      }
    });
  });
}

export async function renderOgCards(cards) {
  const results = new Map();
  if (!cards.length) return results;

  const parallelism = Math.min(4, Math.max(1, os.availableParallelism()));
  if (parallelism === 1 || cards.length < 32) {
    const items = await renderBatchSequential(cards);
    for (const item of items) {
      results.set(item.filename, item.pngBuffer);
    }
    return results;
  }

  // Partition deterministically into contiguous chunks so output order is stable
  const chunkSize = Math.ceil(cards.length / parallelism);
  const chunks = [];
  for (let i = 0; i < cards.length; i += chunkSize) {
    chunks.push(cards.slice(i, i + chunkSize));
  }

  const chunkResults = await Promise.all(chunks.map((chunk) => runWorker(chunk)));
  for (const items of chunkResults) {
    for (const item of items) {
      results.set(item.filename, Buffer.from(item.pngBuffer));
    }
  }
  return results;
}

if (!isMainThread && workerData && parentPort) {
  renderBatchSequential(workerData)
    .then((items) => {
      parentPort.postMessage(items);
    })
    .catch((err) => {
      setImmediate(() => {
        throw err;
      });
    });
}
