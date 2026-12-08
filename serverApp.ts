import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = process.cwd();
const IS_VERCEL = process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);

// Use writable /tmp on Vercel serverless; configurable UPLOADS_DIR on Render; local ./uploads in dev
const UPLOADS_ROOT = process.env.UPLOADS_DIR
  ? path.resolve(process.env.UPLOADS_DIR)
  : IS_VERCEL
    ? path.join('/tmp', 'studysnap-uploads')
    : path.resolve(ROOT_DIR, 'uploads');

let firebaseProjectId = process.env.FIREBASE_PROJECT_ID || '';
if (!firebaseProjectId) {
  for (const candidate of [
    path.resolve(ROOT_DIR, 'firebase-applet-config.json'),
    path.resolve(MODULE_DIR, 'firebase-applet-config.json'),
  ]) {
    try {
      if (fs.existsSync(candidate)) {
        const parsed = JSON.parse(fs.readFileSync(candidate, 'utf8'));
        if (typeof parsed.projectId === 'string' && parsed.projectId) {
          firebaseProjectId = parsed.projectId;
          break;
        }
      }
    } catch {
      // try next path
    }
  }
}

function ensureUploadDirs(): void {
  for (const sub of ['materials', 'videos', 'attachments']) {
    fs.mkdirSync(path.join(UPLOADS_ROOT, sub), { recursive: true });
  }
}

function requireFirebaseAuth(req: Request, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required to upload files.' });
    return;
  }
  const token = header.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) {
    res.status(401).json({ error: 'Invalid authentication token.' });
    return;
  }
  try {
    const payloadJson = Buffer.from(parts[1], 'base64url').toString('utf8');
    const payload = JSON.parse(payloadJson) as {
      aud?: string;
      exp?: number;
      sub?: string;
      email_verified?: boolean;
      firebase?: { sign_in_provider?: string };
    };
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.sub || typeof payload.exp !== 'number' || payload.exp < nowSec) {
      res.status(401).json({ error: 'Authentication session expired. Please sign in again.' });
      return;
    }
    if (firebaseProjectId && payload.aud !== firebaseProjectId) {
      res.status(401).json({ error: 'Token audience mismatch.' });
      return;
    }
    const provider = payload.firebase?.sign_in_provider;
    if (provider === 'anonymous') {
      res.status(403).json({ error: 'Signed-in campus account required for uploads.' });
      return;
    }
    if (payload.email_verified !== true && provider !== 'password') {
      res.status(403).json({ error: 'Verified email required for uploads.' });
      return;
    }
    next();
  } catch {
    res.status(401).json({ error: 'Malformed authentication token.' });
  }
}

const MATERIAL_MIME_TO_EXT: Record<string, string> = {
  'application/pdf': '.pdf',
  'text/plain': '.txt',
  'text/markdown': '.md',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-powerpoint': '.ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
};

const VIDEO_MIME_TO_EXT: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/ogg': '.ogg',
  'video/quicktime': '.mov',
};

const ATTACHMENT_MIME_TO_EXT: Record<string, string> = {
  'application/pdf': '.pdf',
  'text/plain': '.txt',
  'text/markdown': '.md',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
};

function createUploader(
  subfolder: 'materials' | 'videos' | 'attachments',
  allowedMap: Record<string, string>,
  maxSizeBytes: number,
) {
  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      ensureUploadDirs();
      cb(null, path.join(UPLOADS_ROOT, subfolder));
    },
    filename: (_req, file, cb) => {
      const ext = allowedMap[file.mimetype] || '.bin';
      const safeName = `${Date.now()}_${crypto.randomBytes(8).toString('hex')}${ext}`;
      cb(null, safeName);
    },
  });

  return multer({
    storage,
    limits: { fileSize: maxSizeBytes, files: 1 },
    fileFilter: (_req, file, cb) => {
      if (allowedMap[file.mimetype]) {
        cb(null, true);
      } else {
        cb(new Error(`Unsupported file type: ${file.mimetype}`));
      }
    },
  });
}

const uploadMaterial = createUploader('materials', MATERIAL_MIME_TO_EXT, 25 * 1024 * 1024);
const uploadVideo = createUploader('videos', VIDEO_MIME_TO_EXT, 100 * 1024 * 1024);
const uploadAttachment = createUploader('attachments', ATTACHMENT_MIME_TO_EXT, 15 * 1024 * 1024);

export function createApp(): express.Express {
  ensureUploadDirs();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Serve uploaded files safely with nosniff headers
  app.use(
    '/uploads',
    (_req, res, next) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      next();
    },
    express.static(UPLOADS_ROOT),
  );

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'studysnap',
      runtime: IS_VERCEL ? 'vercel' : 'node',
    });
  });

  app.get('/api/video-meta', requireFirebaseAuth, async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 500) {
      res.status(400).json({ error: 'Provide a valid YouTube or Vimeo video URL.' });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Invalid URL format.' });
      return;
    }

    const host = parsed.hostname.toLowerCase();
    const isYouTube =
      host === 'youtube.com' ||
      host === 'www.youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'youtu.be';
    const isVimeo = host === 'vimeo.com' || host === 'www.vimeo.com';

    if (parsed.protocol !== 'https:' || (!isYouTube && !isVimeo)) {
      res.status(400).json({ error: 'Auto-fetch supports HTTPS YouTube and Vimeo URLs.' });
      return;
    }

    try {
      const oembedEndpoint = isYouTube
        ? `https://www.youtube.com/oembed?url=${encodeURIComponent(rawUrl)}&format=json`
        : `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(rawUrl)}`;

      const upstream = await fetch(oembedEndpoint, {
        signal: AbortSignal.timeout(6000),
      });
      if (!upstream.ok) {
        res.status(404).json({ error: 'Could not find a public embeddable video at that URL.' });
        return;
      }
      const meta = (await upstream.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
        provider_name?: string;
      };
      res.json({
        title: typeof meta.title === 'string' ? meta.title.slice(0, 140) : '',
        authorName: typeof meta.author_name === 'string' ? meta.author_name.slice(0, 80) : '',
        thumbnailUrl: typeof meta.thumbnail_url === 'string' ? meta.thumbnail_url.slice(0, 500) : '',
        provider: typeof meta.provider_name === 'string' ? meta.provider_name : isYouTube ? 'YouTube' : 'Vimeo',
      });
    } catch {
      res.status(502).json({ error: 'Timed out fetching video metadata. You can still enter details manually.' });
    }
  });

  app.post('/api/uploads/material', requireFirebaseAuth, (req, res) => {
    uploadMaterial.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Material upload failed.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No file attached.' });
        return;
      }
      res.json({
        url: `/uploads/materials/${req.file.filename}`,
        fileName: req.file.originalname.slice(0, 140),
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
      });
    });
  });

  app.post('/api/uploads/video', requireFirebaseAuth, (req, res) => {
    uploadVideo.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Video upload failed.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No video file attached.' });
        return;
      }
      res.json({
        url: `/uploads/videos/${req.file.filename}`,
        fileName: req.file.originalname.slice(0, 140),
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
      });
    });
  });

  app.post('/api/uploads/attachment', requireFirebaseAuth, (req, res) => {
    uploadAttachment.single('file')(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Attachment upload failed.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No attachment file selected.' });
        return;
      }
      res.json({
        url: `/uploads/attachments/${req.file.filename}`,
        fileName: req.file.originalname.slice(0, 140),
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
      });
    });
  });

  return app;
}
