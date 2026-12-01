import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, {type Request, type Response} from 'express';

const PORT = 3000;
const ROOT_DIR = process.cwd();

const ADMIN_USERNAME = (process.env.ADMIN_USERNAME || 'admin').trim();
const ENV_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const DEFAULT_PASSWORD_SALT = 'hydropin_admin_salt_2026';
const DEFAULT_PASSWORD_HASH =
  'bd1705113fb79e7617c47ce842db400e83b5e929804bd57fb1f4de9400c783cdc1c2fe385706410230fb56c89dc6130e991b75dc0ee0724a63770a622d88c6bf';

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function timingSafeHexEqual(aHex: string, bHex: string): boolean {
  const aBuf = Buffer.from(aHex, 'hex');
  const bBuf = Buffer.from(bHex, 'hex');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function timingSafeUtf8Equal(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, 'utf8');
  const bBuf = Buffer.from(b, 'utf8');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function verifyAdminPassword(candidate: string): boolean {
  if (ENV_ADMIN_PASSWORD.length > 0) {
    return timingSafeUtf8Equal(candidate, ENV_ADMIN_PASSWORD);
  }
  const derivedHex = crypto
    .scryptSync(candidate, DEFAULT_PASSWORD_SALT, 64)
    .toString('hex');
  return timingSafeHexEqual(derivedHex, DEFAULT_PASSWORD_HASH);
}

function signSessionToken(username: string): {token: string; expiresAt: number} {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = Buffer.from(
    JSON.stringify({sub: username, role: 'admin', exp: expiresAt}),
    'utf8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return {token: `${payload}.${sig}`, expiresAt};
}

function verifySessionToken(
  token: string
): {sub: string; role: string; exp: number} | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  if (!timingSafeUtf8Equal(sig, expectedSig)) return null;
  try {
    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as {sub?: string; role?: string; exp?: number};
    if (
      !decoded ||
      decoded.role !== 'admin' ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.exp !== 'number' ||
      decoded.exp < Date.now()
    ) {
      return null;
    }
    return {sub: decoded.sub, role: decoded.role, exp: decoded.exp};
  } catch {
    return null;
  }
}

interface ServerPhotoRecord {
  id?: string;
  url?: string;
  driveFileId?: string;
  driveUrl?: string;
  stage?: string;
  caption?: string;
  addedAt?: string;
  [key: string]: unknown;
}

interface ServerLeakRecord {
  id: string;
  photos?: ServerPhotoRecord[];
  [key: string]: unknown;
}

interface RealtimeBroadcastPayload {
  action: 'upsert' | 'delete' | 'replace';
  version: number;
  leak?: ServerLeakRecord;
  id?: string;
  leaks?: ServerLeakRecord[];
  sourceClientId?: string;
  reason?: string;
  silent?: boolean;
  timestamp: string;
}

const DATA_DIR = path.join(ROOT_DIR, '.data');
const STORE_FILE_PATH = path.join(DATA_DIR, 'leaks-store.json');

function extractServerDriveId(url?: string): string | undefined {
  if (!url) return undefined;
  const match =
    url.match(/\/d\/([a-zA-Z0-9_-]+)/) ||
    url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return match?.[1];
}

function getServerPhotoContentKey(url?: string): string {
  const raw = (url || '').trim();
  if (!raw) return '';
  if (raw.startsWith('data:image/')) {
    const commaIdx = raw.indexOf(',');
    const payload = commaIdx >= 0 ? raw.slice(commaIdx + 1) : raw;
    const len = payload.length;
    const midStart = Math.max(0, Math.floor(len / 2) - 48);
    return `data:${len}:${payload.slice(0, 96)}:${payload.slice(midStart, midStart + 96)}:${payload.slice(-96)}`;
  }
  const driveId = extractServerDriveId(raw);
  if (driveId) return `drive:${driveId}`;
  return `url:${raw}`;
}

function dedupeServerPhotos(photos: unknown): ServerPhotoRecord[] {
  if (!Array.isArray(photos)) return [];
  const result: ServerPhotoRecord[] = [];
  const byDriveId = new Map<string, number>();
  const byContentKey = new Map<string, number>();
  const byId = new Map<string, number>();

  for (const raw of photos) {
    if (!raw || typeof raw !== 'object') continue;
    const p = raw as ServerPhotoRecord;
    const url = typeof p.url === 'string' ? p.url.trim() : '';
    const driveUrl = typeof p.driveUrl === 'string' ? p.driveUrl.trim() : '';
    const driveFileId =
      (typeof p.driveFileId === 'string' ? p.driveFileId.trim() : '') ||
      extractServerDriveId(driveUrl) ||
      extractServerDriveId(url);

    if (!url && !driveUrl && !driveFileId) continue;

    const clean: ServerPhotoRecord = {
      ...p,
      url:
        url ||
        (driveFileId
          ? `https://drive.google.com/thumbnail?id=${driveFileId}&sz=w1000`
          : driveUrl),
      ...(driveFileId ? {driveFileId} : {}),
      ...(driveUrl ? {driveUrl} : {}),
    };

    const contentKey = getServerPhotoContentKey(
      typeof clean.url === 'string' ? clean.url : ''
    );
    const idKey = typeof clean.id === 'string' ? clean.id.trim() : '';

    let existingIdx: number | undefined;
    if (driveFileId && byDriveId.has(driveFileId)) {
      existingIdx = byDriveId.get(driveFileId);
    } else if (contentKey && byContentKey.has(contentKey)) {
      existingIdx = byContentKey.get(contentKey);
    } else if (idKey && byId.has(idKey)) {
      existingIdx = byId.get(idKey);
    }

    if (existingIdx !== undefined) {
      const existing = result[existingIdx];
      const existingUrl = typeof existing.url === 'string' ? existing.url : '';
      const cleanUrl = typeof clean.url === 'string' ? clean.url : '';
      const mergedUrl = existingUrl.startsWith('data:image/')
        ? existingUrl
        : cleanUrl.startsWith('data:image/')
          ? cleanUrl
          : existingUrl || cleanUrl;
      result[existingIdx] = {
        ...existing,
        url: mergedUrl,
        driveFileId: existing.driveFileId || clean.driveFileId,
        driveUrl: existing.driveUrl || clean.driveUrl,
        caption: existing.caption || clean.caption,
        stage: existing.stage || clean.stage,
      };
      if (driveFileId) byDriveId.set(driveFileId, existingIdx);
      if (contentKey) byContentKey.set(contentKey, existingIdx);
      if (idKey) byId.set(idKey, existingIdx);
      continue;
    }

    const nextIdx = result.length;
    result.push(clean);
    if (driveFileId) byDriveId.set(driveFileId, nextIdx);
    if (contentKey) byContentKey.set(contentKey, nextIdx);
    if (idKey) byId.set(idKey, nextIdx);
  }

  return result;
}

function normalizeServerLeak(leak: ServerLeakRecord): ServerLeakRecord {
  return {
    ...leak,
    photos: dedupeServerPhotos(leak.photos),
  };
}

function getServerLeakCloneKey(leak: ServerLeakRecord): string {
  const lat = typeof leak.lat === 'number' && Number.isFinite(leak.lat) ? leak.lat.toFixed(6) : '';
  const lng = typeof leak.lng === 'number' && Number.isFinite(leak.lng) ? leak.lng.toFixed(6) : '';
  const photoKey = dedupeServerPhotos(leak.photos)
    .map((p) => p.driveFileId || p.driveUrl || p.url || '')
    .sort()
    .join('|');
  const dma = typeof leak.dma === 'string' ? leak.dma.trim().toUpperCase() : '';
  const no = typeof leak.no === 'string' ? leak.no.trim().toUpperCase() : '';
  const reportDate = typeof leak.reportDate === 'string' ? leak.reportDate.trim() : '';
  const locationName = typeof leak.locationName === 'string' ? leak.locationName.trim() : '';
  const pipeSpec = typeof leak.pipeSpec === 'string' ? leak.pipeSpec.trim() : '';
  const technician = typeof leak.technician === 'string' ? leak.technician.trim() : '';
  const repairMethod = typeof leak.repairMethod === 'string' ? leak.repairMethod.trim() : '';
  const severity = typeof leak.severity === 'string' ? leak.severity.trim() : '';

  return [
    dma,
    no,
    reportDate,
    lat,
    lng,
    locationName,
    pipeSpec,
    technician,
    repairMethod,
    severity,
    photoKey,
  ].join('::');
}

function ensureUniqueServerLeaks(
  leaks: ServerLeakRecord[]
): {leaks: ServerLeakRecord[]; repaired: boolean} {
  let repaired = false;
  const deduped: ServerLeakRecord[] = [];
  const cloneMap = new Map<string, number>();

  for (const raw of leaks) {
    if (!raw || typeof raw !== 'object') {
      repaired = true;
      continue;
    }
    const normalized = normalizeServerLeak(raw);
    const cloneKey = getServerLeakCloneKey(normalized);
    const existingIdx = cloneMap.get(cloneKey);
    if (existingIdx !== undefined) {
      repaired = true;
      const existing = deduped[existingIdx];
      deduped[existingIdx] = {
        ...existing,
        photos: dedupeServerPhotos([
          ...(existing.photos || []),
          ...(normalized.photos || []),
        ]),
      };
      continue;
    }
    cloneMap.set(cloneKey, deduped.length);
    deduped.push(normalized);
  }

  const usedIds = new Set<string>();
  const unique = deduped.map((item, idx) => {
    const baseId =
      typeof item.id === 'string' && item.id.trim()
        ? item.id.trim()
        : `leak-${idx + 1}`;
    let candidate = baseId;
    let suffix = 2;
    while (usedIds.has(candidate)) {
      repaired = true;
      candidate = `${baseId}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(candidate);
    if (candidate !== item.id) {
      repaired = true;
      return {...item, id: candidate};
    }
    return item;
  });

  return {leaks: unique, repaired};
}

let serverLeaks: ServerLeakRecord[] = [];
let serverVersion = 0;
let serverUpdatedAt = new Date().toISOString();
const sseClients = new Set<Response>();

function loadPersistedStore(): void {
  try {
    if (!fs.existsSync(STORE_FILE_PATH)) return;
    const raw = fs.readFileSync(STORE_FILE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as {
      version?: number;
      updatedAt?: string;
      leaks?: ServerLeakRecord[];
    };
    if (Array.isArray(parsed?.leaks)) {
      const validRaw = parsed.leaks.filter(
        (item): item is ServerLeakRecord =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof item.id === 'string' &&
          item.id.trim().length > 0
      );
      const {leaks: cleaned, repaired} = ensureUniqueServerLeaks(validRaw);
      serverLeaks = cleaned;
      const baseVersion =
        typeof parsed.version === 'number' && parsed.version > 0
          ? parsed.version
          : serverLeaks.length > 0
            ? 1
            : 0;
      serverVersion = repaired ? baseVersion + 1 : baseVersion;
      serverUpdatedAt = repaired
        ? new Date().toISOString()
        : typeof parsed.updatedAt === 'string' && parsed.updatedAt
          ? parsed.updatedAt
          : new Date().toISOString();
      if (repaired) {
        savePersistedStore();
      }
    }
  } catch (err) {
    console.warn('Could not load persisted leak store:', err);
  }
}

function savePersistedStore(): void {
  try {
    fs.mkdirSync(DATA_DIR, {recursive: true});
    const tmpPath = `${STORE_FILE_PATH}.tmp`;
    fs.writeFileSync(
      tmpPath,
      JSON.stringify({
        version: serverVersion,
        updatedAt: serverUpdatedAt,
        leaks: serverLeaks,
      }),
      'utf8'
    );
    fs.renameSync(tmpPath, STORE_FILE_PATH);
  } catch (err) {
    console.warn('Could not persist leak store:', err);
  }
}

loadPersistedStore();

function broadcastLeakEvent(payload: RealtimeBroadcastPayload): void {
  const serialized = `event: leak_sync\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(serialized);
    } catch {
      sseClients.delete(client);
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({limit: '50mb'}));

  app.get('/api/realtime/stream', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    sseClients.add(res);
    res.write(
      `retry: 2000\nevent: connected\ndata: ${JSON.stringify({
        version: serverVersion,
        updatedAt: serverUpdatedAt,
      })}\n\n`
    );

    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
        sseClients.delete(res);
      }
    }, 20000);

    req.on('close', () => {
      clearInterval(heartbeat);
      sseClients.delete(res);
    });
  });

  app.get('/api/leaks/version', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      version: serverVersion,
      updatedAt: serverUpdatedAt,
    });
  });

  app.get('/api/leaks', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      version: serverVersion,
      updatedAt: serverUpdatedAt,
      leaks: serverLeaks,
    });
  });

  app.post('/api/leaks/mutate', (req: Request, res: Response) => {
    const body = req.body as {
      action?: unknown;
      leak?: unknown;
      id?: unknown;
      leaks?: unknown;
      sourceClientId?: unknown;
      reason?: unknown;
      silent?: unknown;
    };

    const action = typeof body?.action === 'string' ? body.action : '';
    const sourceClientId =
      typeof body?.sourceClientId === 'string'
        ? body.sourceClientId
        : undefined;
    const reason = typeof body?.reason === 'string' ? body.reason : undefined;
    const silent = body?.silent === true;

    if (action === 'seed_if_empty') {
      if (
        serverVersion === 0 &&
        Array.isArray(body?.leaks) &&
        body.leaks.length > 0
      ) {
        const validRaw = body.leaks.filter(
          (item): item is ServerLeakRecord =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as ServerLeakRecord).id === 'string'
        );
        serverLeaks = ensureUniqueServerLeaks(validRaw).leaks;
        serverVersion = 1;
        serverUpdatedAt = new Date().toISOString();
        savePersistedStore();
        broadcastLeakEvent({
          action: 'replace',
          version: serverVersion,
          leaks: serverLeaks,
          sourceClientId,
          reason,
          silent: true,
          timestamp: serverUpdatedAt,
        });
      }
      res.json({ok: true, version: serverVersion});
      return;
    }

    if (action === 'upsert') {
      const rawLeak = body?.leak as ServerLeakRecord | undefined;
      if (
        !rawLeak ||
        typeof rawLeak !== 'object' ||
        typeof rawLeak.id !== 'string' ||
        !rawLeak.id.trim()
      ) {
        res.status(400).json({ok: false, error: 'Invalid leak payload'});
        return;
      }

      const leak = normalizeServerLeak(rawLeak);
      const idx = serverLeaks.findIndex((item) => item.id === leak.id);
      if (idx >= 0) {
        serverLeaks = serverLeaks.map((item) =>
          item.id === leak.id ? leak : item
        );
      } else {
        serverLeaks = ensureUniqueServerLeaks([leak, ...serverLeaks]).leaks;
      }

      serverVersion += 1;
      serverUpdatedAt = new Date().toISOString();
      savePersistedStore();
      broadcastLeakEvent({
        action: 'upsert',
        version: serverVersion,
        leak,
        sourceClientId,
        reason,
        silent,
        timestamp: serverUpdatedAt,
      });
      res.json({ok: true, version: serverVersion});
      return;
    }

    if (action === 'delete') {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';
      const verified = token ? verifySessionToken(token) : null;
      if (!verified) {
        res.status(401).json({ok: false, error: 'Unauthorized delete'});
        return;
      }

      const id = typeof body?.id === 'string' ? body.id.trim() : '';
      if (!id) {
        res.status(400).json({ok: false, error: 'Invalid leak id'});
        return;
      }

      serverLeaks = serverLeaks.filter((item) => item.id !== id);
      serverVersion += 1;
      serverUpdatedAt = new Date().toISOString();
      savePersistedStore();
      broadcastLeakEvent({
        action: 'delete',
        version: serverVersion,
        id,
        sourceClientId,
        reason,
        silent,
        timestamp: serverUpdatedAt,
      });
      res.json({ok: true, version: serverVersion});
      return;
    }

    if (action === 'replace') {
      if (!Array.isArray(body?.leaks)) {
        res.status(400).json({ok: false, error: 'Invalid leaks list'});
        return;
      }
      const validRaw = body.leaks.filter(
        (item): item is ServerLeakRecord =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as ServerLeakRecord).id === 'string'
      );
      serverLeaks = ensureUniqueServerLeaks(validRaw).leaks;
      serverVersion += 1;
      serverUpdatedAt = new Date().toISOString();
      savePersistedStore();
      broadcastLeakEvent({
        action: 'replace',
        version: serverVersion,
        leaks: serverLeaks,
        sourceClientId,
        reason,
        silent,
        timestamp: serverUpdatedAt,
      });
      res.json({ok: true, version: serverVersion});
      return;
    }

    res.status(400).json({ok: false, error: 'Unsupported action'});
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = req.body as {username?: unknown; password?: unknown};
    const username =
      typeof body?.username === 'string' ? body.username.trim() : '';
    const password =
      typeof body?.password === 'string' ? body.password : '';

    if (!username || !password) {
      res.status(400).json({
        ok: false,
        error: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน',
      });
      return;
    }

    const userOk = timingSafeUtf8Equal(username, ADMIN_USERNAME);
    const passOk = verifyAdminPassword(password);
    if (!userOk || !passOk) {
      res.status(401).json({
        ok: false,
        error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง',
      });
      return;
    }

    const {token, expiresAt} = signSessionToken(username);
    res.json({
      ok: true,
      token,
      user: {username, role: 'admin'},
      expiresAt,
    });
  });

  app.get('/api/auth/session', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';
    if (!token) {
      res.json({authenticated: false});
      return;
    }
    const verified = verifySessionToken(token);
    if (!verified) {
      res.status(401).json({authenticated: false});
      return;
    }
    res.json({
      authenticated: true,
      user: {username: verified.sub, role: verified.role},
    });
  });

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    res.json({ok: true});
  });

  if (process.env.NODE_ENV !== 'production') {
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript; charset=utf-8').send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    decline: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return pathname + "?" + queryToInject + (search ? "&" + search.slice(1) : "") + (hash || "");
}
export class ErrorOverlay extends HTMLElement {
  close() { this.remove(); }
}
`);
    });

    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Not Found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
