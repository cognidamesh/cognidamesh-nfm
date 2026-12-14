// SPDX-License-Identifier: Apache-2.0
import path from 'node:path';
import matter from 'gray-matter';
import { Marked, Renderer } from 'marked';
import { slugifyHeading } from './taxonomies.mjs';

export function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function escapeXml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

const HTML_ENTITY_MAP = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
  '&apos;': "'",
};

export function decodeHtmlEntities(str) {
  return String(str ?? '').replace(
    /&(?:amp|lt|gt|quot|apos|#39|#x27);/gi,
    (match) => HTML_ENTITY_MAP[match.toLowerCase()] ?? match
  );
}

export function assertSafeSegment(value, label = 'segment') {
  if (typeof value !== 'string' || value.length === 0 || value.length > 128) {
    throw new Error(`Invalid ${label}: must be a non-empty string <= 128 chars`);
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) {
    throw new Error(`Unsafe ${label} "${value}": must match ^[a-z0-9]+(?:-[a-z0-9]+)*$`);
  }
  return value;
}

export function assertInsideDir(baseDir, targetPath) {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  if (resolvedTarget !== resolvedBase && !resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new Error(`Path traversal rejected: "${targetPath}" escapes "${baseDir}"`);
  }
  return resolvedTarget;
}

export function parseFrontmatter(raw, sourceLabel = '') {
  const src = String(raw ?? '');
  if (/^\uFEFF?---+[ \t]*[^\s\r\n]/.test(src)) {
    throw new Error(`Non-YAML frontmatter engine rejected in ${sourceLabel || 'input'}`);
  }
  const fmMatch = src.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (fmMatch && /!!js\//i.test(fmMatch[1])) {
    throw new Error(`Unsafe YAML js tag rejected in ${sourceLabel || 'input'}`);
  }
  return matter(src, {
    engines: {
      js: () => {
        throw new Error('JS frontmatter engine is disabled');
      },
      javascript: () => {
        throw new Error('JS frontmatter engine is disabled');
      },
    },
  });
}

export function isSafeUrl(href) {
  if (typeof href !== 'string') return false;
  const trimmed = href.trim();
  if (!trimmed) return false;
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return false;
  return /^(?:https?:\/\/|mailto:|\/|#|(?:\.\.?\/))/i.test(trimmed);
}

export function renderMarkdown(mdText, { lang = 'fr' } = {}) {
  const headings = [];
  const usedIds = new Map();
  const baseRenderer = new Renderer();
  const marked = new Marked({ gfm: true, breaks: false });
  const tableLabel = lang === 'en' ? 'Scrollable data table' : 'Tableau défilable';

  marked.use({
    renderer: {
      heading({ tokens, depth }) {
        const html = this.parser.parseInline(tokens);
        const plain = decodeHtmlEntities(html.replace(/<[^>]+>/g, '')).trim();
        let id = slugifyHeading(plain);
        const count = usedIds.get(id) || 0;
        usedIds.set(id, count + 1);
        if (count > 0) id = `${id}-${count + 1}`;
        if (depth === 2 || depth === 3) {
          headings.push({ depth, id, text: plain });
        }
        return `<h${depth} id="${escapeHtml(id)}">${html}</h${depth}>\n`;
      },
      html(token) {
        const rawHtml = typeof token === 'string' ? token : (token.text ?? token.raw ?? '');
        return escapeHtml(rawHtml);
      },
      link(token) {
        if (!isSafeUrl(token.href)) {
          throw new Error(`Unsafe link URL rejected: ${String(token.href)}`);
        }
        return baseRenderer.link.call(this, token);
      },
      image(token) {
        if (!isSafeUrl(token.href)) {
          throw new Error(`Unsafe image URL rejected: ${String(token.href)}`);
        }
        return baseRenderer.image.call(this, token);
      },
      table(token) {
        const inner = baseRenderer.table.call(this, token);
        return `<div class="table-wrap" role="region" tabindex="0" aria-label="${escapeHtml(tableLabel)}">${inner}</div>\n`;
      },
    },
  });

  // Only fold the final background section. Keep the primary bibliography visible.
  const label = lang === 'en' ? 'Background and personal accounts' : 'Contexte et témoignages';
  const tokens = marked.lexer(mdText);
  const last = tokens.findLastIndex((t) => t.type === 'heading');
  let html;
  if (tokens[last]?.depth === 4 && tokens[last].text === label) {
    html = marked.parser(tokens.slice(0, last));
    html += `<details class="background-reading"><summary>${escapeHtml(label)}</summary>\n${marked.parser(tokens.slice(last + 1))}</details>\n`;
  } else {
    html = marked.parser(tokens);
  }
  return { html, headings };
}
