import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 10;

interface RateEntry {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateEntry>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const existing = rateBuckets.get(ip);
  if (!existing || now > existing.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  if (existing.count >= RATE_MAX_REQUESTS) {
    return true;
  }
  existing.count += 1;
  return false;
}

function sanitizeField(value: unknown, maxLen = 120): string | null {
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/[\r\n\t]+/g, ' ').trim();
  if (!cleaned || cleaned.length > maxLen) return null;
  return cleaned;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/telegram/status', (_req: Request, res: Response) => {
    const configured = Boolean(
      process.env.TELEGRAM_BOT_TOKEN?.trim() && process.env.TELEGRAM_CHAT_ID?.trim()
    );
    res.json({ configured });
  });

  app.post('/api/telegram/send', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Too many requests. Please wait a few minutes before sending another report.',
      });
      return;
    }

    const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
    const chatId = process.env.TELEGRAM_CHAT_ID?.trim();

    if (!token || !chatId) {
      res.status(503).json({
        error:
          'Telegram bot secrets are not configured on the server. Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in your environment variables.',
      });
      return;
    }

    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object' || body.consentConfirmed !== true) {
      res.status(400).json({
        error: 'Explicit user consent is required before sending device information.',
      });
      return;
    }

    const device = body.device as Record<string, unknown> | undefined;
    if (!device || typeof device !== 'object') {
      res.status(400).json({ error: 'Invalid device payload.' });
      return;
    }

    const mobileBrand = sanitizeField(device.mobileBrand, 80);
    const mobileModel = sanitizeField(device.mobileModel, 100);
    const deviceType = sanitizeField(device.deviceType, 40);
    const operatingSystem = sanitizeField(device.operatingSystem, 60);
    const osVersion = sanitizeField(device.osVersion, 60);
    const browserName = sanitizeField(device.browserName, 60);
    const browserVersion = sanitizeField(device.browserVersion, 60);
    const screenResolution = sanitizeField(device.screenResolution, 60);
    const deviceLanguage = sanitizeField(device.deviceLanguage, 80);
    const timeZone = sanitizeField(device.timeZone, 80);

    if (
      !mobileBrand ||
      !mobileModel ||
      !deviceType ||
      !operatingSystem ||
      !osVersion ||
      !browserName ||
      !browserVersion ||
      !screenResolution ||
      !deviceLanguage ||
      !timeZone
    ) {
      res.status(400).json({ error: 'Incomplete or invalid device specification fields.' });
      return;
    }

    const messageText = [
      'Black & White — Verified Device Report',
      `Time: ${new Date().toISOString()}`,
      '',
      `Mobile Brand: ${mobileBrand}`,
      `Mobile Model: ${mobileModel}`,
      `Device Type: ${deviceType}`,
      `Operating System: ${operatingSystem}`,
      `OS Version: ${osVersion}`,
      `Browser Name: ${browserName}`,
      `Browser Version: ${browserVersion}`,
      `Screen Resolution: ${screenResolution}`,
      `Device Language: ${deviceLanguage}`,
      `Time Zone: ${timeZone}`,
    ].join('\n');

    try {
      const telegramResponse = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: messageText,
        }),
      });

      if (!telegramResponse.ok) {
        const tgError = (await telegramResponse.json().catch(() => null)) as {
          description?: string;
        } | null;
        const reason = tgError?.description
          ? ` (${tgError.description})`
          : '';
        res.status(502).json({
          error: `Telegram API rejected the message${reason}. Ensure you tapped Start on your bot and verify TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID.`,
        });
        return;
      }

      res.json({ ok: true });
    } catch {
      res.status(502).json({ error: 'Failed to connect to Telegram API.' });
    }
  });

  const OG_IMAGE_PATH = '/assets/og-share.jpg';

  function resolveSafeOrigin(req: Request): string {
    const rawHost = req.get('x-forwarded-host') || req.get('host') || '';
    const firstHost = rawHost.split(',')[0]?.trim() || '';
    if (firstHost && /^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(firstHost)) {
      const protoHeader = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
        .split(',')[0]
        ?.trim();
      const proto = protoHeader === 'http' || protoHeader === 'https' ? protoHeader : 'https';
      return `${proto}://${firstHost}`;
    }
    const envUrl = process.env.APP_URL?.trim();
    if (envUrl && /^https?:\/\//.test(envUrl)) {
      return envUrl.replace(/\/+$/, '');
    }
    return '';
  }

  function injectAbsoluteOgImage(html: string, req: Request): string {
    const origin = resolveSafeOrigin(req);
    if (!origin) return html;
    const absoluteImage = `${origin}${OG_IMAGE_PATH}`;
    return html
      .replace(
        '<meta property="og:type" content="website" />',
        `<meta property="og:type" content="website" />\n    <meta property="og:url" content="${origin}/" />`
      )
      .replaceAll(`content="${OG_IMAGE_PATH}"`, `content="${absoluteImage}"`);
  }

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.get('/', async (req: Request, res: Response, next) => {
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const rawHtml = fs.readFileSync(indexPath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(
          injectAbsoluteOgImage(transformed, req)
        );
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        const rawHtml = fs.readFileSync(indexHtml, 'utf-8');
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(
          injectAbsoluteOgImage(rawHtml, req)
        );
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
