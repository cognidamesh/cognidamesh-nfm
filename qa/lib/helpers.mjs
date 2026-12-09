// SPDX-License-Identifier: Apache-2.0
import http from 'node:http';
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const QA_DIR = path.resolve(__dirname, '..');
export const REPO_ROOT = path.resolve(QA_DIR, '..');
export const DIST_DIR = path.join(REPO_ROOT, 'dist');
export const DEFAULT_LIVE_URL = 'https://nfm.cognidamesh.org';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
};

function contentTypeFor(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (MIME_TYPES[ext]) return MIME_TYPES[ext];
  const base = path.basename(filePath);
  if (base === 'CNAME' || base === '.nojekyll') return 'text/plain; charset=utf-8';
  return 'application/octet-stream';
}

function isInsideDir(baseDir, candidate) {
  const resolvedBase = path.resolve(baseDir);
  const resolvedCandidate = path.resolve(candidate);
  return (
    resolvedCandidate === resolvedBase ||
    resolvedCandidate.startsWith(resolvedBase + path.sep)
  );
}

export async function startStaticServer(distDir = DIST_DIR) {
  const rootDir = path.resolve(distDir);
  if (!existsSync(rootDir)) {
    throw new Error(`Static server root does not exist: ${rootDir} (run npm run build first)`);
  }

  const server = http.createServer((req, res) => {
    const method = (req.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed\n');
      return;
    }

    let pathname;
    try {
      const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
      pathname = decodeURIComponent(reqUrl.pathname);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request\n');
      return;
    }

    if (pathname.includes('\0')) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request\n');
      return;
    }

    const rel = pathname.replace(/^\/+/, '');
    const candidate = path.resolve(rootDir, rel);
    if (!isInsideDir(rootDir, candidate)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden\n');
      return;
    }

    let fileToServe = candidate;
    if (pathname.endsWith('/')) {
      fileToServe = path.join(candidate, 'index.html');
    } else if (existsSync(candidate) && statSync(candidate).isDirectory()) {
      const dirIndex = path.join(candidate, 'index.html');
      if (existsSync(dirIndex)) {
        res.writeHead(301, { Location: `${pathname}/` });
        res.end();
        return;
      }
    }

    if (!existsSync(fileToServe) || !statSync(fileToServe).isFile()) {
      const notFoundPath = path.join(rootDir, '404.html');
      if (existsSync(notFoundPath)) {
        const body = readFileSync(notFoundPath);
        res.writeHead(404, {
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Length': String(body.length),
          'Access-Control-Allow-Origin': '*',
          'Cache-Control': 'no-store',
        });
        if (method === 'HEAD') res.end();
        else res.end(body);
        return;
      }
      res.writeHead(404, {
        'Content-Type': 'text/plain; charset=utf-8',
        'Access-Control-Allow-Origin': '*',
      });
      res.end('Not Found\n');
      return;
    }

    const body = readFileSync(fileToServe);
    res.writeHead(200, {
      'Content-Type': contentTypeFor(fileToServe),
      'Content-Length': String(body.length),
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
    });
    if (method === 'HEAD') res.end();
    else res.end(body);
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      server.off('error', reject);
      resolve();
    });
  });

  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  const close = async () => {
    server.closeAllConnections?.();
    await new Promise((resolve) => {
      server.close(() => resolve());
    });
  };

  return { server, baseUrl, port, close };
}

export async function fetchWithTimeout(url, opts = {}) {
  const { timeoutMs = 15000, ...rest } = opts;
  return fetch(url, {
    ...rest,
    signal: AbortSignal.timeout(timeoutMs),
  });
}

export function walkFiles(dir, base = dir, { excludeDirs = ['node_modules', '.git'] } = {}) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory() && excludeDirs.includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, base, { excludeDirs }));
    } else {
      out.push(path.relative(base, full));
    }
  }
  return out.sort();
}

export async function createTempDir(prefix, registry) {
  const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
  if (registry) {
    if (Array.isArray(registry)) registry.push(dir);
    else if (typeof registry.add === 'function') registry.add(dir);
  }
  return dir;
}

export function cleanupTempDirs(registry) {
  if (!registry) return;
  for (const dir of registry) {
    rmSync(dir, { recursive: true, force: true });
  }
  if (Array.isArray(registry)) registry.length = 0;
  else if (typeof registry.clear === 'function') registry.clear();
}

export function decodeHtmlEntities(str) {
  return String(str ?? '')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export function joinUrl(baseUrl, relPath) {
  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  const cleanRel = relPath.startsWith('/') ? relPath : `/${relPath}`;
  return `${cleanBase}${cleanRel}`;
}
