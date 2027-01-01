import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import QRCode from 'qrcode';
import { z } from 'zod';
import { and, count, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  ffAccounts,
  orders,
  reviews,
  sellerRequests,
  sensitivityProducts,
  siteSettings,
  supportEnquiries,
  uploadedMedia,
  users,
} from './src/db/schema.ts';
import {
  DEFAULT_SITE_SETTINGS,
  PRIVATE_DOWNLOADS_DIR,
  STORAGE_ROOT,
  ensureSeeded,
} from './src/db/seed-data.ts';
import {
  checkPasscodeRateLimit,
  clearPasscodeFailures,
  getAdminPasscodeRecord,
  isDatabaseConfigured,
  issueAdminSessionToken,
  optionalAuth,
  recordPasscodeFailure,
  requireAdmin,
  requireAuth,
  revokeAdminSessionToken,
  saveAdminPasscodeHash,
  verifySubmittedAdminPasscode,
  type AuthRequest,
} from './src/middleware/auth.ts';
import {
  buildUpiPaymentUri,
  calculateDiscountedPrice,
  createSlug,
  generateReferenceCode,
  isSafeExternalUrl,
} from './src/utils/marketplace.ts';
import { findDiamondPackById } from './src/utils/diamonds.ts';
import type { SiteSettings } from './src/types/store.ts';

const PORT = Number(process.env['PORT'] || 3000);
const isProduction = process.env['NODE_ENV'] === 'production';
const isVercel = Boolean(process.env['VERCEL']);

const PUBLIC_UPLOADS_DIR = path.join(STORAGE_ROOT, 'public_uploads');
const PAYMENT_PROOFS_DIR = path.join(STORAGE_ROOT, 'payment_proofs');

try {
  fs.mkdirSync(PUBLIC_UPLOADS_DIR, { recursive: true });
  fs.mkdirSync(PAYMENT_PROOFS_DIR, { recursive: true });
  fs.mkdirSync(PRIVATE_DOWNLOADS_DIR, { recursive: true });
} catch (err) {
  console.warn('Storage directory initialization warning:', err);
}

function safeResolveInside(baseDir: string, filename: string): string | null {
  const cleaned = path.basename(filename);
  if (!cleaned || cleaned === '.' || cleaned === '..') return null;
  const resolved = path.resolve(baseDir, cleaned);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  return resolved;
}

const IMAGE_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const VIDEO_EXTS = new Set(['.mp4', '.webm', '.mov']);
const DOC_EXTS = new Set(['.pdf', '.txt', '.png', '.jpg', '.jpeg', '.webp']);

function makeDiskStorage(targetDir: string) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(targetDir, { recursive: true });
      cb(null, targetDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase().slice(0, 10);
      const safeExt = /^[.][a-z0-9]+$/.test(ext) ? ext : '.bin';
      cb(null, `${crypto.randomUUID()}${safeExt}`);
    },
  });
}

function generateSafeMediaFilename(originalName: string): string {
  const ext = path.extname(originalName || '').toLowerCase().slice(0, 10);
  const safeExt = /^[.][a-z0-9]+$/.test(ext) ? ext : '.bin';
  return `${crypto.randomUUID()}${safeExt}`;
}

async function saveUploadedMediaToDb(params: {
  filename: string;
  kind: 'public' | 'proof';
  contentType: string;
  buffer: Buffer;
}): Promise<void> {
  await ensureSeeded();
  await db
    .insert(uploadedMedia)
    .values({
      filename: params.filename,
      kind: params.kind,
      contentType: params.contentType || 'application/octet-stream',
      dataBase64: params.buffer.toString('base64'),
      sizeBytes: params.buffer.length,
    })
    .onConflictDoUpdate({
      target: uploadedMedia.filename,
      set: {
        contentType: params.contentType || 'application/octet-stream',
        dataBase64: params.buffer.toString('base64'),
        sizeBytes: params.buffer.length,
      },
    });
}

const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 30 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const ok =
      (file.mimetype.startsWith('image/') && IMAGE_EXTS.has(ext)) ||
      (file.mimetype.startsWith('video/') && VIDEO_EXTS.has(ext));
    if (!ok) {
      cb(new Error('Only JPG, PNG, WEBP, GIF images and MP4, WEBM, MOV videos are allowed.'));
      return;
    }
    cb(null, true);
  },
});

const proofUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!file.mimetype.startsWith('image/') || !IMAGE_EXTS.has(ext)) {
      cb(new Error('Payment proof must be a JPG, PNG, or WEBP image.'));
      return;
    }
    cb(null, true);
  },
});

const downloadAssetUpload = multer({
  storage: makeDiskStorage(PRIVATE_DOWNLOADS_DIR),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!DOC_EXTS.has(ext)) {
      cb(new Error('Downloadable sensitivity files must be PDF, TXT, PNG, JPG, or WEBP.'));
      return;
    }
    cb(null, true);
  },
});

async function getStoredSettings(): Promise<SiteSettings> {
  await ensureSeeded();
  const rows = await db
    .select({ value: siteSettings.value })
    .from(siteSettings)
    .where(eq(siteSettings.key, 'general'))
    .limit(1);

  if (rows.length === 0) return DEFAULT_SITE_SETTINGS;
  return {
    ...DEFAULT_SITE_SETTINGS,
    ...(rows[0].value as Partial<SiteSettings>),
  };
}

function serializeSensitivityPublic(row: typeof sensitivityProducts.$inferSelect, includeFileName = false) {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    imageUrl: row.imageUrl,
    description: row.description,
    deviceCompatibility: row.deviceCompatibility,
    dpiInfo: row.dpiInfo,
    generalSens: row.generalSens,
    redDotSens: row.redDotSens,
    scope2xSens: row.scope2xSens,
    scope4xSens: row.scope4xSens,
    sniperScopeSens: row.sniperScopeSens,
    freeLookSens: row.freeLookSens,
    priceInr: row.priceInr,
    discountPercent: row.discountPercent,
    status: row.status,
    featured: row.featured,
    bestSeller: row.bestSeller,
    hasDownloadFile: Boolean(row.downloadFileUrl),
    downloadFileName: includeFileName ? row.downloadFileName : null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function serializeOrderPublicTracking(row: typeof orders.$inferSelect) {
  return {
    orderCode: row.orderCode,
    productType: row.productType,
    productTitle: row.productTitle,
    amountInr: row.amountInr,
    paymentMethod: row.paymentMethod,
    paymentStatus: row.paymentStatus,
    orderStatus: row.orderStatus,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

// Public uploaded storefront media (images/videos) — served from PostgreSQL for Vercel persistence
app.get('/api/media/:filename', async (req: Request, res: Response) => {
  const filename = path.basename(String(req.params['filename'] || ''));
  if (!filename) {
    res.status(404).json({ error: 'Media file not found.' });
    return;
  }

  if (isDatabaseConfigured()) {
    try {
      await ensureSeeded();
      const rows = await db
        .select({
          contentType: uploadedMedia.contentType,
          dataBase64: uploadedMedia.dataBase64,
        })
        .from(uploadedMedia)
        .where(and(eq(uploadedMedia.filename, filename), eq(uploadedMedia.kind, 'public')))
        .limit(1);
      if (rows.length > 0 && rows[0].dataBase64) {
        const buffer = Buffer.from(rows[0].dataBase64, 'base64');
        res.setHeader('Content-Type', rows[0].contentType || 'application/octet-stream');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('Content-Length', String(buffer.length));
        res.send(buffer);
        return;
      }
    } catch (err) {
      console.error('DB media fetch warning:', err);
    }
  }

  const resolved = safeResolveInside(PUBLIC_UPLOADS_DIR, filename);
  if (!resolved || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Media file not found.' });
    return;
  }
  res.sendFile(resolved);
});

// Health endpoint (instant, never blocked by DB seeding)
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    runtime: isVercel ? 'vercel' : 'node',
    dbConfigured: isDatabaseConfigured(),
  });
});

// Require DB configuration for database-backed API routes; allow env-backed passcode auth routes through
const DB_OPTIONAL_API_PATHS = new Set([
  '/admin/passcode/status',
  '/admin/passcode/login',
  '/admin/passcode/logout',
]);

app.use('/api', async (req, res, next) => {
  if (!isDatabaseConfigured()) {
    if (DB_OPTIONAL_API_PATHS.has(req.path)) {
      next();
      return;
    }
    res.status(503).json({
      error:
        'Database is not configured on this host. Add DATABASE_URL in Vercel → Settings → Environment Variables and redeploy.',
    });
    return;
  }
  try {
    await ensureSeeded();
  } catch (err) {
    console.error('Seed guard warning:', err);
  }
  next();
});

// Auth profile endpoint
app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
  res.json({ user: req.appUser });
});

app.patch('/api/auth/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(1).max(80),
      phone: z.string().trim().max(25).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide a valid name and phone number.' });
      return;
    }
    const updated = await db
      .update(users)
      .set({
        name: parsed.data.name,
        phone: parsed.data.phone,
        updatedAt: new Date(),
      })
      .where(eq(users.id, req.appUser!.id))
      .returning({
        id: users.id,
        uid: users.uid,
        email: users.email,
        name: users.name,
        phone: users.phone,
        role: users.role,
      });
    res.json({ user: updated[0] });
  } catch (error) {
    console.error('Profile update failed:', error);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// Storefront settings
app.get('/api/settings', async (_req, res) => {
  try {
    const settings = await getStoredSettings();
    res.json({ settings });
  } catch (error) {
    console.error('Fetch settings failed:', error);
    res.status(500).json({ error: 'Failed to load store settings.' });
  }
});

// Dynamic scannable UPI QR code SVG endpoint
app.get('/api/payments/upi-qr', async (req, res) => {
  try {
    const settings = await getStoredSettings();
    const amountRaw = Number(req.query['amount'] || 1);
    const amountInr = Number.isFinite(amountRaw) && amountRaw > 0 ? Math.round(amountRaw) : 1;
    const note = String(req.query['note'] || 'M1NX STORE').slice(0, 40);
    const uri = buildUpiPaymentUri({
      upiId: settings.upiId || 'm1nxstore@upi',
      payeeName: settings.upiPayeeName || settings.siteName,
      amountInr,
      note,
    });
    const svg = await QRCode.toString(uri, {
      type: 'svg',
      margin: 1,
      width: 240,
      color: { dark: '#09090b', light: '#ffffff' },
    });
    res.type('image/svg+xml').send(svg);
  } catch (error) {
    console.error('UPI QR generation failed:', error);
    res.status(500).json({ error: 'Unable to generate payment QR code.' });
  }
});

// Public Reviews
app.get('/api/reviews', async (_req, res) => {
  try {
    const rows = await db.select().from(reviews).orderBy(desc(reviews.createdAt)).limit(12);
    res.json({ reviews: rows });
  } catch (error) {
    console.error('Fetch reviews failed:', error);
    res.status(500).json({ error: 'Failed to load reviews.' });
  }
});

app.post('/api/reviews', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      rating: z.number().int().min(1).max(5),
      comment: z.string().trim().min(10).max(500),
      productType: z.enum(['ff_account', 'sensitivity']).default('ff_account'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please write a short review (at least 10 characters) with a 1–5 rating.' });
      return;
    }
    const inserted = await db
      .insert(reviews)
      .values({
        authorName: req.appUser!.name || req.appUser!.email.split('@')[0],
        authorRole: 'Verified Member',
        rating: parsed.data.rating,
        comment: parsed.data.comment,
        productType: parsed.data.productType,
      })
      .returning();
    res.status(201).json({ review: inserted[0] });
  } catch (error) {
    console.error('Create review failed:', error);
    res.status(500).json({ error: 'Failed to submit review.' });
  }
});

// Media Upload Endpoints (persisted in PostgreSQL so files survive Vercel cold starts)
app.post('/api/uploads/media', optionalAuth, (req: Request, res: Response) => {
  mediaUpload.single('file')(req, res, async (err: unknown) => {
    if (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed.';
      res.status(400).json({ error: msg });
      return;
    }
    if (!req.file || !req.file.buffer) {
      res.status(400).json({ error: 'No file selected.' });
      return;
    }
    try {
      const filename = generateSafeMediaFilename(req.file.originalname);
      await saveUploadedMediaToDb({
        filename,
        kind: 'public',
        contentType: req.file.mimetype || 'application/octet-stream',
        buffer: req.file.buffer,
      });
      res.status(201).json({
        url: `/api/media/${filename}`,
        filename,
        originalName: req.file.originalname,
        size: req.file.size,
        mimeType: req.file.mimetype,
      });
    } catch (saveErr) {
      console.error('Save uploaded media failed:', saveErr);
      res.status(500).json({ error: 'Failed to save uploaded media to database.' });
    }
  });
});

app.post('/api/uploads/proof', optionalAuth, (req: Request, res: Response) => {
  proofUpload.single('file')(req, res, async (err: unknown) => {
    if (err) {
      const msg = err instanceof Error ? err.message : 'Payment proof upload failed.';
      res.status(400).json({ error: msg });
      return;
    }
    if (!req.file || !req.file.buffer) {
      res.status(400).json({ error: 'Please select a payment screenshot image.' });
      return;
    }
    try {
      const filename = generateSafeMediaFilename(req.file.originalname);
      await saveUploadedMediaToDb({
        filename,
        kind: 'proof',
        contentType: req.file.mimetype || 'image/jpeg',
        buffer: req.file.buffer,
      });
      res.status(201).json({
        filename,
        originalName: req.file.originalname,
        size: req.file.size,
      });
    } catch (saveErr) {
      console.error('Save payment proof failed:', saveErr);
      res.status(500).json({ error: 'Failed to save payment proof screenshot.' });
    }
  });
});

app.post('/api/uploads/sensitivity-file', requireAdmin, (req: AuthRequest, res: Response) => {
  downloadAssetUpload.single('file')(req, res, (err: unknown) => {
    if (err) {
      const msg = err instanceof Error ? err.message : 'File upload failed.';
      res.status(400).json({ error: msg });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Please select a PDF, TXT, or image file.' });
      return;
    }
    res.status(201).json({
      fileKey: req.file.filename,
      fileName: req.file.originalname.slice(0, 120),
      contentType: req.file.mimetype || 'application/octet-stream',
      size: req.file.size,
    });
  });
});

// ========================
// FF ACCOUNTS MARKETPLACE
// ========================
app.get('/api/accounts', async (req, res) => {
  try {
    const search = String(req.query['search'] || '').trim().toLowerCase();
    const status = String(req.query['status'] || 'All');
    const featured = req.query['featured'] === 'true';
    const sort = String(req.query['sort'] || 'latest');

    const rows = await db.select().from(ffAccounts).orderBy(desc(ffAccounts.createdAt));

    let filtered = rows.filter((row) => {
      if (status !== 'All' && row.status !== status) return false;
      if (featured && !row.featured) return false;
      if (search) {
        const hay = `${row.title} ${row.description} ${row.rareItems} ${row.loginMethod}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    if (sort === 'price_asc') filtered.sort((a, b) => a.priceInr - b.priceInr);
    else if (sort === 'price_desc') filtered.sort((a, b) => b.priceInr - a.priceInr);
    else if (sort === 'level_desc') filtered.sort((a, b) => b.accountLevel - a.accountLevel);
    else if (sort === 'featured') filtered.sort((a, b) => Number(b.featured) - Number(a.featured));

    res.json({ accounts: filtered });
  } catch (error) {
    console.error('Fetch accounts failed:', error);
    res.status(500).json({ error: 'Failed to load FF ID listings.' });
  }
});

app.get('/api/accounts/:idOrSlug', async (req, res) => {
  try {
    const param = String(req.params['idOrSlug'] || '');
    const numericId = Number(param);
    const whereClause =
      Number.isInteger(numericId) && numericId > 0
        ? eq(ffAccounts.id, numericId)
        : eq(ffAccounts.slug, param);

    const rows = await db.select().from(ffAccounts).where(whereClause).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: 'FF ID listing not found.' });
      return;
    }

    const account = rows[0];
    await db
      .update(ffAccounts)
      .set({ viewsCount: sql`${ffAccounts.viewsCount} + 1` })
      .where(eq(ffAccounts.id, account.id));

    const related = await db
      .select()
      .from(ffAccounts)
      .where(and(eq(ffAccounts.status, 'Available'), sql`${ffAccounts.id} <> ${account.id}`))
      .orderBy(desc(ffAccounts.featured), desc(ffAccounts.createdAt))
      .limit(3);

    res.json({ account: { ...account, viewsCount: account.viewsCount + 1 }, related });
  } catch (error) {
    console.error('Fetch account detail failed:', error);
    res.status(500).json({ error: 'Failed to load FF ID details.' });
  }
});

// ========================
// SENSITIVITY STORE
// ========================
app.get('/api/sensitivity', async (req, res) => {
  try {
    const category = String(req.query['category'] || 'All');
    const search = String(req.query['search'] || '').trim().toLowerCase();
    const rows = await db.select().from(sensitivityProducts).orderBy(desc(sensitivityProducts.createdAt));

    const filtered = rows
      .filter((row) => {
        if (category !== 'All' && row.category !== category) return false;
        if (search) {
          const hay = `${row.name} ${row.category} ${row.deviceCompatibility} ${row.description}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      })
      .map((row) => serializeSensitivityPublic(row));

    res.json({ products: filtered });
  } catch (error) {
    console.error('Fetch sensitivity products failed:', error);
    res.status(500).json({ error: 'Failed to load sensitivity packs.' });
  }
});

app.get('/api/sensitivity/:idOrSlug', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const param = String(req.params['idOrSlug'] || '');
    const numericId = Number(param);
    const whereClause =
      Number.isInteger(numericId) && numericId > 0
        ? eq(sensitivityProducts.id, numericId)
        : eq(sensitivityProducts.slug, param);

    const rows = await db.select().from(sensitivityProducts).where(whereClause).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: 'Sensitivity pack not found.' });
      return;
    }

    const pack = rows[0];
    const isAdmin = req.appUser?.role === 'admin';
    let purchased = false;
    if (req.appUser) {
      const owned = await db
        .select({ id: orders.id })
        .from(orders)
        .where(
          and(
            eq(orders.productType, 'sensitivity'),
            eq(orders.productId, pack.id),
            or(eq(orders.userId, req.appUser.id), eq(orders.customerEmail, req.appUser.email)),
            or(eq(orders.paymentStatus, 'Verified'), eq(orders.orderStatus, 'Completed'))
          )
        )
        .limit(1);
      purchased = owned.length > 0;
    }
    const canDownload = purchased || isAdmin;

    res.json({
      product: serializeSensitivityPublic(pack, canDownload),
      purchased,
      isAdmin,
      canDownload,
    });
  } catch (error) {
    console.error('Fetch sensitivity detail failed:', error);
    res.status(500).json({ error: 'Failed to load sensitivity details.' });
  }
});

// PROTECTED Digital Download Route (authorized verified buyers or admins ONLY)
app.get('/api/sensitivity/:id/download', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }

    const rows = await db.select().from(sensitivityProducts).where(eq(sensitivityProducts.id, id)).limit(1);
    if (rows.length === 0 || !rows[0].downloadFileUrl) {
      res.status(404).json({ error: 'Downloadable file not found for this pack.' });
      return;
    }

    const pack = rows[0];
    if (req.appUser!.role !== 'admin') {
      const owned = await db
        .select({ id: orders.id })
        .from(orders)
        .where(
          and(
            eq(orders.productType, 'sensitivity'),
            eq(orders.productId, pack.id),
            or(eq(orders.userId, req.appUser!.id), eq(orders.customerEmail, req.appUser!.email)),
            or(eq(orders.paymentStatus, 'Verified'), eq(orders.orderStatus, 'Completed'))
          )
        )
        .limit(1);

      if (owned.length === 0) {
        res.status(403).json({
          error: 'Download locked. Please purchase this pack and wait for payment verification.',
        });
        return;
      }
    }

    if (!pack.downloadFileUrl) {
      res.status(404).json({ error: 'Pack file is currently unavailable.' });
      return;
    }
    const resolved = safeResolveInside(PRIVATE_DOWNLOADS_DIR, pack.downloadFileUrl);
    if (!resolved || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Pack file is currently unavailable.' });
      return;
    }

    res.download(resolved, pack.downloadFileName || 'm1nx-sensitivity-pack.txt');
  } catch (error) {
    console.error('Protected download failed:', error);
    res.status(500).json({ error: 'Unable to process file download.' });
  }
});

// ========================
// SELLER REQUESTS
// ========================
const sellerRequestSchema = z.object({
  sellerName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(150),
  whatsapp: z.string().trim().min(10).max(20),
  expectedPriceInr: z.number().int().min(100).max(1000000),
  accountLevel: z.number().int().min(1).max(150),
  description: z.string().trim().min(15).max(2000),
  additionalInfo: z.string().trim().max(1000).default(''),
  images: z.array(z.string().trim().max(300)).max(10).default([]),
  videoUrl: z.string().trim().max(300).nullable().optional(),
});

app.post('/api/seller-requests', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = sellerRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required fields accurately (minimum 15 characters for description).' });
      return;
    }

    const safeImages = parsed.data.images.filter((u) => isSafeExternalUrl(u));
    const safeVideo = parsed.data.videoUrl && isSafeExternalUrl(parsed.data.videoUrl) ? parsed.data.videoUrl : null;
    const requestCode = generateReferenceCode('REQ');

    const inserted = await db
      .insert(sellerRequests)
      .values({
        requestCode,
        userId: req.appUser?.id ?? null,
        sellerName: parsed.data.sellerName,
        email: parsed.data.email.toLowerCase(),
        whatsapp: parsed.data.whatsapp,
        expectedPriceInr: parsed.data.expectedPriceInr,
        accountLevel: parsed.data.accountLevel,
        description: parsed.data.description,
        additionalInfo: parsed.data.additionalInfo,
        images: safeImages,
        videoUrl: safeVideo,
        status: 'Pending',
      })
      .returning();

    res.status(201).json({ request: inserted[0] });
  } catch (error) {
    console.error('Create seller request failed:', error);
    res.status(500).json({ error: 'Failed to submit selling request.' });
  }
});

app.get('/api/seller-requests/track/:code', async (req, res) => {
  try {
    const code = String(req.params['code'] || '').trim().toUpperCase();
    const rows = await db
      .select({
        requestCode: sellerRequests.requestCode,
        accountLevel: sellerRequests.accountLevel,
        expectedPriceInr: sellerRequests.expectedPriceInr,
        status: sellerRequests.status,
        adminNotes: sellerRequests.adminNotes,
        createdAt: sellerRequests.createdAt,
        updatedAt: sellerRequests.updatedAt,
      })
      .from(sellerRequests)
      .where(eq(sellerRequests.requestCode, code))
      .limit(1);

    if (rows.length === 0) {
      res.status(404).json({ error: 'No seller request found with that Request ID.' });
      return;
    }
    res.json({ request: rows[0] });
  } catch (error) {
    console.error('Track seller request failed:', error);
    res.status(500).json({ error: 'Unable to track seller request.' });
  }
});

// ========================
// ORDERS & PAYMENTS
// ========================
const createOrderSchema = z.object({
  productType: z.enum(['ff_account', 'sensitivity', 'diamond']),
  productId: z.number().int().positive(),
  customerName: z.string().trim().min(2).max(100),
  customerEmail: z.string().trim().email().max(150),
  customerWhatsapp: z.string().trim().min(10).max(20),
  playerUid: z.string().trim().max(20).optional(),
  paymentMethod: z.enum(['upi_manual', 'razorpay']).default('upi_manual'),
  upiReference: z.string().trim().max(80).default(''),
  paymentProofFilename: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(500).default(''),
});

app.post('/api/orders', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please fill in your name, valid email, and WhatsApp number.' });
      return;
    }

    if (parsed.data.paymentMethod === 'upi_manual' && parsed.data.upiReference.trim().length < 6) {
      res.status(400).json({ error: 'Please enter a valid UPI transaction reference (UTR) number.' });
      return;
    }

    // Authoritative server-side price & availability lookup
    let productTitle = '';
    let authoritativeAmount = 0;

    let cleanedPlayerUid = '';
    if (parsed.data.productType === 'ff_account') {
      const rows = await db
        .select()
        .from(ffAccounts)
        .where(eq(ffAccounts.id, parsed.data.productId))
        .limit(1);
      if (rows.length === 0) {
        res.status(404).json({ error: 'Selected FF account was not found.' });
        return;
      }
      if (rows[0].status !== 'Available') {
        res.status(409).json({ error: 'This FF account has already been sold.' });
        return;
      }
      productTitle = rows[0].title;
      authoritativeAmount = rows[0].priceInr;
    } else if (parsed.data.productType === 'sensitivity') {
      const rows = await db
        .select()
        .from(sensitivityProducts)
        .where(eq(sensitivityProducts.id, parsed.data.productId))
        .limit(1);
      if (rows.length === 0) {
        res.status(404).json({ error: 'Selected sensitivity pack was not found.' });
        return;
      }
      if (rows[0].status !== 'Available') {
        res.status(409).json({ error: 'This sensitivity pack is currently out of stock.' });
        return;
      }
      productTitle = rows[0].name;
      authoritativeAmount = calculateDiscountedPrice(rows[0].priceInr, rows[0].discountPercent);
    } else {
      const pack = findDiamondPackById(parsed.data.productId);
      if (!pack) {
        res.status(404).json({ error: 'Selected diamond pack was not found.' });
        return;
      }
      cleanedPlayerUid = (parsed.data.playerUid || '').replace(/\D/g, '');
      if (cleanedPlayerUid.length < 5 || cleanedPlayerUid.length > 15) {
        res.status(400).json({ error: 'Please enter a valid Free Fire Player UID (5–15 digits).' });
        return;
      }
      productTitle =
        pack.bonusDiamonds > 0
          ? `FF ${pack.label} (+${pack.bonusDiamonds} Bonus)`
          : `FF ${pack.label}`;
      authoritativeAmount = pack.priceInr;
    }

    let safeProof: string | null = null;
    if (parsed.data.paymentProofFilename) {
      const proofName = path.basename(parsed.data.paymentProofFilename);
      const dbProof = await db
        .select({ id: uploadedMedia.id })
        .from(uploadedMedia)
        .where(and(eq(uploadedMedia.filename, proofName), eq(uploadedMedia.kind, 'proof')))
        .limit(1);
      if (dbProof.length > 0) {
        safeProof = proofName;
      } else {
        const check = safeResolveInside(PAYMENT_PROOFS_DIR, proofName);
        if (check && fs.existsSync(check)) {
          safeProof = path.basename(check);
        }
      }
    }

    const combinedNotes = cleanedPlayerUid
      ? `FF UID: ${cleanedPlayerUid}${parsed.data.notes ? ` | ${parsed.data.notes}` : ''}`
      : parsed.data.notes;

    const orderCode = generateReferenceCode('M1NX');
    const inserted = await db
      .insert(orders)
      .values({
        orderCode,
        userId: req.appUser?.id ?? null,
        customerName: parsed.data.customerName,
        customerEmail: parsed.data.customerEmail.toLowerCase(),
        customerWhatsapp: parsed.data.customerWhatsapp,
        productType: parsed.data.productType,
        productId: parsed.data.productId,
        productTitle,
        amountInr: authoritativeAmount,
        paymentMethod: parsed.data.paymentMethod,
        paymentStatus: 'Pending',
        orderStatus: 'Payment Pending',
        upiReference: parsed.data.upiReference.trim(),
        paymentProofUrl: safeProof,
        notes: combinedNotes,
      })
      .returning();

    res.status(201).json({ order: serializeOrderPublicTracking(inserted[0]) });
  } catch (error) {
    console.error('Create order failed:', error);
    res.status(500).json({ error: 'Unable to record your order. Please try again.' });
  }
});

// Optional Razorpay order creation (only active when server env keys are configured)
app.post('/api/payments/razorpay/create-order', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const keyId = process.env['RAZORPAY_KEY_ID'];
    const keySecret = process.env['RAZORPAY_KEY_SECRET'];
    if (!keyId || !keySecret) {
      res.status(501).json({
        error: 'Razorpay gateway keys are not configured yet on the server. Please use manual UPI checkout.',
      });
      return;
    }

    const schema = z.object({
      productType: z.enum(['ff_account', 'sensitivity', 'diamond']),
      productId: z.number().int().positive(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid product details.' });
      return;
    }

    let amountInr = 0;
    if (parsed.data.productType === 'ff_account') {
      const rows = await db.select().from(ffAccounts).where(eq(ffAccounts.id, parsed.data.productId)).limit(1);
      if (rows.length === 0 || rows[0].status !== 'Available') {
        res.status(404).json({ error: 'Account unavailable.' });
        return;
      }
      amountInr = rows[0].priceInr;
    } else if (parsed.data.productType === 'sensitivity') {
      const rows = await db.select().from(sensitivityProducts).where(eq(sensitivityProducts.id, parsed.data.productId)).limit(1);
      if (rows.length === 0 || rows[0].status !== 'Available') {
        res.status(404).json({ error: 'Sensitivity pack unavailable.' });
        return;
      }
      amountInr = calculateDiscountedPrice(rows[0].priceInr, rows[0].discountPercent);
    } else {
      const pack = findDiamondPackById(parsed.data.productId);
      if (!pack) {
        res.status(404).json({ error: 'Diamond pack unavailable.' });
        return;
      }
      amountInr = pack.priceInr;
    }

    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountInr * 100,
        currency: 'INR',
        receipt: generateReferenceCode('RZP'),
      }),
    });

    if (!rzpRes.ok) {
      res.status(502).json({ error: 'Payment gateway could not initialize order. Please use UPI checkout.' });
      return;
    }
    const rzpData = (await rzpRes.json()) as { id: string; amount: number; currency: string };
    res.json({ keyId, razorpayOrderId: rzpData.id, amount: rzpData.amount, currency: rzpData.currency });
  } catch (error) {
    console.error('Razorpay init failed:', error);
    res.status(500).json({ error: 'Unable to initialize online payment.' });
  }
});

// Public Order Tracking (sanitized — never exposes delivery credentials or PII)
app.get('/api/orders/track/:code', async (req, res) => {
  try {
    const code = String(req.params['code'] || '').trim().toUpperCase();
    if (!code) {
      res.status(400).json({ error: 'Please enter an Order ID.' });
      return;
    }
    const rows = await db.select().from(orders).where(eq(orders.orderCode, code)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: 'No order found matching that Order ID.' });
      return;
    }
    res.json({ order: serializeOrderPublicTracking(rows[0]) });
  } catch (error) {
    console.error('Order track failed:', error);
    res.status(500).json({ error: 'Unable to look up order status.' });
  }
});

// Payment Proof protected fetch (admin or owner)
app.get('/api/orders/:id/proof', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid order ID.' });
      return;
    }
    const rows = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
    if (rows.length === 0 || !rows[0].paymentProofUrl) {
      res.status(404).json({ error: 'Payment proof not found.' });
      return;
    }
    const row = rows[0];
    const isOwner =
      row.userId === req.appUser!.id || row.customerEmail.toLowerCase() === req.appUser!.email.toLowerCase();
    if (req.appUser!.role !== 'admin' && !isOwner) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    if (!row.paymentProofUrl) {
      res.status(404).json({ error: 'Payment proof not found.' });
      return;
    }
    const proofName = path.basename(row.paymentProofUrl);
    const dbProof = await db
      .select({
        contentType: uploadedMedia.contentType,
        dataBase64: uploadedMedia.dataBase64,
      })
      .from(uploadedMedia)
      .where(and(eq(uploadedMedia.filename, proofName), eq(uploadedMedia.kind, 'proof')))
      .limit(1);
    if (dbProof.length > 0 && dbProof[0].dataBase64) {
      const buffer = Buffer.from(dbProof[0].dataBase64, 'base64');
      res.setHeader('Content-Type', dbProof[0].contentType || 'image/jpeg');
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.setHeader('Content-Length', String(buffer.length));
      res.send(buffer);
      return;
    }

    const resolved = safeResolveInside(PAYMENT_PROOFS_DIR, proofName);
    if (!resolved || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Proof image unavailable.' });
      return;
    }
    res.sendFile(resolved);
  } catch (error) {
    console.error('Proof fetch failed:', error);
    res.status(500).json({ error: 'Unable to load payment proof.' });
  }
});

// ========================
// CUSTOMER DASHBOARD ROUTES
// ========================
app.get('/api/my/orders', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(orders)
      .where(or(eq(orders.userId, req.appUser!.id), eq(orders.customerEmail, req.appUser!.email.toLowerCase())))
      .orderBy(desc(orders.createdAt));

    const safe = rows.map((row) => ({
      ...row,
      hasPaymentProof: Boolean(row.paymentProofUrl),
      paymentProofUrl: null,
      deliveryInfo:
        row.paymentStatus === 'Verified' || row.orderStatus === 'Completed'
          ? row.deliveryInfo
          : '',
    }));
    res.json({ orders: safe });
  } catch (error) {
    console.error('Fetch my orders failed:', error);
    res.status(500).json({ error: 'Failed to load your orders.' });
  }
});

app.get('/api/my/sensitivity-packs', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const verifiedOrders = await db
      .select({
        orderCode: orders.orderCode,
        productId: orders.productId,
        purchasedAt: orders.updatedAt,
      })
      .from(orders)
      .where(
        and(
          eq(orders.productType, 'sensitivity'),
          or(eq(orders.userId, req.appUser!.id), eq(orders.customerEmail, req.appUser!.email.toLowerCase())),
          or(eq(orders.paymentStatus, 'Verified'), eq(orders.orderStatus, 'Completed'))
        )
      )
      .orderBy(desc(orders.updatedAt));

    if (verifiedOrders.length === 0) {
      res.json({ packs: [] });
      return;
    }

    const ids = Array.from(new Set(verifiedOrders.map((o) => o.productId)));
    const products = await db
      .select()
      .from(sensitivityProducts)
      .where(inArray(sensitivityProducts.id, ids));

    const byId = new Map(products.map((p) => [p.id, p]));
    const packs = verifiedOrders
      .map((ord) => {
        const prod = byId.get(ord.productId);
        if (!prod) return null;
        return {
          ...serializeSensitivityPublic(prod, true),
          orderCode: ord.orderCode,
          purchasedAt: ord.purchasedAt,
        };
      })
      .filter(Boolean);

    res.json({ packs });
  } catch (error) {
    console.error('Fetch my packs failed:', error);
    res.status(500).json({ error: 'Failed to load your purchased sensitivity packs.' });
  }
});

app.get('/api/my/seller-requests', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rows = await db
      .select()
      .from(sellerRequests)
      .where(
        or(
          eq(sellerRequests.userId, req.appUser!.id),
          eq(sellerRequests.email, req.appUser!.email.toLowerCase())
        )
      )
      .orderBy(desc(sellerRequests.createdAt));

    res.json({ requests: rows });
  } catch (error) {
    console.error('Fetch my seller requests failed:', error);
    res.status(500).json({ error: 'Failed to load your selling requests.' });
  }
});

// ========================
// SUPPORT ENQUIRIES
// ========================
app.post('/api/support/enquiries', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2).max(100),
      email: z.string().trim().email().max(150),
      whatsapp: z.string().trim().max(25).default(''),
      orderCode: z.string().trim().max(50).default(''),
      subject: z.string().trim().min(3).max(160),
      message: z.string().trim().min(10).max(2000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please complete all required support fields accurately.' });
      return;
    }

    const inserted = await db
      .insert(supportEnquiries)
      .values({
        ticketCode: generateReferenceCode('SUP'),
        userId: req.appUser?.id ?? null,
        name: parsed.data.name,
        email: parsed.data.email.toLowerCase(),
        whatsapp: parsed.data.whatsapp,
        orderCode: parsed.data.orderCode.toUpperCase(),
        subject: parsed.data.subject,
        message: parsed.data.message,
        status: 'Open',
      })
      .returning();

    res.status(201).json({ enquiry: inserted[0] });
  } catch (error) {
    console.error('Support enquiry failed:', error);
    res.status(500).json({ error: 'Failed to submit support enquiry.' });
  }
});

// ========================
// ADMIN PASSCODE AUTH
// ========================
app.get('/api/admin/passcode/status', async (_req, res) => {
  try {
    const record = await getAdminPasscodeRecord();
    res.json({
      configured: record.envConfigured || record.dbConfigured,
      managedByEnv: record.envConfigured,
      dbConfigured: isDatabaseConfigured(),
    });
  } catch (error) {
    console.error('Admin passcode status check failed:', error);
    res.status(500).json({ error: 'Unable to check admin passcode status.' });
  }
});

// One-time first-run setup (locks automatically once a passcode is saved or ADMIN_PASSCODE env var is set)
app.post('/api/admin/passcode/setup', async (req, res) => {
  try {
    const record = await getAdminPasscodeRecord();
    if (record.envConfigured || record.dbConfigured) {
      res.status(409).json({ error: 'Admin passcode is already configured. Please enter it to unlock.' });
      return;
    }
    const schema = z.object({
      passcode: z.string().trim().min(6, 'Passcode must be at least 6 characters.').max(64),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please enter a valid passcode (6–64 characters).' });
      return;
    }
    await saveAdminPasscodeHash(parsed.data.passcode);
    const token = issueAdminSessionToken();
    res.status(201).json({ token, configured: true });
  } catch (error) {
    console.error('Admin passcode setup failed:', error);
    res.status(500).json({ error: 'Failed to save admin passcode.' });
  }
});

app.post('/api/admin/passcode/login', async (req, res) => {
  try {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const rate = checkPasscodeRateLimit(ip);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Too many failed attempts. Please wait ${Math.ceil(rate.retryAfterSec / 60)} minutes and try again.`,
      });
      return;
    }

    const record = await getAdminPasscodeRecord();
    if (!record.envConfigured && !record.dbConfigured) {
      if (!isDatabaseConfigured()) {
        res.status(503).json({
          error:
            'Add DATABASE_URL (and optionally ADMIN_PASSCODE) in Vercel → Settings → Environment Variables, then redeploy.',
        });
        return;
      }
      res.status(400).json({ error: 'No admin passcode is configured yet. Complete first-run setup first.' });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ error: 'Please enter the admin passcode.' });
      return;
    }

    const ok = await verifySubmittedAdminPasscode(passcode);
    if (!ok) {
      recordPasscodeFailure(ip);
      res.status(401).json({ error: 'Incorrect admin passcode.' });
      return;
    }

    clearPasscodeFailures(ip);
    const token = issueAdminSessionToken();
    res.json({ token });
  } catch (error) {
    console.error('Admin passcode login failed:', error);
    res.status(500).json({ error: 'Unable to verify passcode right now.' });
  }
});

app.post('/api/admin/passcode/logout', (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    revokeAdminSessionToken(token);
  }
  res.json({ ok: true });
});

app.post('/api/admin/passcode/change', requireAdmin, async (req, res) => {
  try {
    const record = await getAdminPasscodeRecord();
    if (record.envConfigured) {
      res.status(400).json({
        error: 'Admin passcode is currently controlled by the ADMIN_PASSCODE environment secret. Update it in Settings → Secrets.',
      });
      return;
    }
    const schema = z.object({
      newPasscode: z.string().trim().min(6, 'Passcode must be at least 6 characters.').max(64),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid passcode.' });
      return;
    }
    await saveAdminPasscodeHash(parsed.data.newPasscode);
    res.json({ updated: true });
  } catch (error) {
    console.error('Admin passcode change failed:', error);
    res.status(500).json({ error: 'Failed to update admin passcode.' });
  }
});

// ========================
// ADMIN DASHBOARD ROUTES
// ========================
app.get('/api/admin/overview', requireAdmin, async (_req, res) => {
  try {
    const [
      customersCount,
      accountsRows,
      sensCount,
      ordersRows,
      requestsRows,
      enquiriesOpen,
    ] = await Promise.all([
      db.select({ total: count() }).from(users),
      db.select({ status: ffAccounts.status }).from(ffAccounts),
      db.select({ total: count() }).from(sensitivityProducts),
      db.select({
        amountInr: orders.amountInr,
        paymentStatus: orders.paymentStatus,
        orderStatus: orders.orderStatus,
      }).from(orders),
      db.select({ status: sellerRequests.status }).from(sellerRequests),
      db.select({ total: count() }).from(supportEnquiries).where(eq(supportEnquiries.status, 'Open')),
    ]);

    const availableAccounts = accountsRows.filter((a) => a.status === 'Available').length;
    const soldAccounts = accountsRows.filter((a) => a.status === 'Sold').length;
    const pendingOrders = ordersRows.filter(
      (o) => o.paymentStatus === 'Pending' && o.orderStatus !== 'Cancelled'
    ).length;
    const verifiedRevenueInr = ordersRows
      .filter((o) => o.paymentStatus === 'Verified' || o.orderStatus === 'Completed')
      .reduce((sum, o) => sum + o.amountInr, 0);
    const pendingRevenueInr = ordersRows
      .filter((o) => o.paymentStatus === 'Pending' && o.orderStatus !== 'Cancelled')
      .reduce((sum, o) => sum + o.amountInr, 0);
    const pendingSellerRequests = requestsRows.filter(
      (r) => r.status === 'Pending' || r.status === 'Under Review'
    ).length;

    res.json({
      stats: {
        totalCustomers: customersCount[0]?.total ?? 0,
        totalFfAccounts: accountsRows.length,
        availableAccounts,
        soldAccounts,
        totalSensitivityPacks: sensCount[0]?.total ?? 0,
        totalOrders: ordersRows.length,
        pendingOrders,
        totalSellerRequests: requestsRows.length,
        pendingSellerRequests,
        verifiedRevenueInr,
        pendingRevenueInr,
        openEnquiries: enquiriesOpen[0]?.total ?? 0,
      },
    });
  } catch (error) {
    console.error('Admin overview failed:', error);
    res.status(500).json({ error: 'Failed to load dashboard overview.' });
  }
});

// Admin FF Accounts CRUD
const accountPayloadSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(3000),
  priceInr: z.number().int().min(1).max(2000000),
  originalPriceInr: z.number().int().min(1).max(2000000).nullable().optional(),
  images: z.array(z.string().trim().max(300)).max(10).default([]),
  videoUrl: z.string().trim().max(300).nullable().optional(),
  accountLevel: z.number().int().min(1).max(150),
  charactersCount: z.number().int().min(0).max(500).default(0),
  gunSkinsCount: z.number().int().min(0).max(5000).default(0),
  bundlesCount: z.number().int().min(0).max(5000).default(0),
  primeLevel: z.number().int().min(0).max(20).default(0),
  yearsOld: z.string().trim().max(40).default(''),
  rareItems: z.string().trim().max(1500).default(''),
  loginMethod: z.string().trim().min(2).max(50).default('Google'),
  status: z.enum(['Available', 'Sold']).default('Available'),
  featured: z.boolean().default(false),
  bestSeller: z.boolean().default(false),
});

// Explicit update schema without .default() so partial PATCH calls never wipe omitted fields
const accountUpdateSchema = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().min(10).max(3000).optional(),
  priceInr: z.number().int().min(1).max(2000000).optional(),
  originalPriceInr: z.number().int().min(1).max(2000000).nullable().optional(),
  images: z.array(z.string().trim().max(300)).max(10).optional(),
  videoUrl: z.string().trim().max(300).nullable().optional(),
  accountLevel: z.number().int().min(1).max(150).optional(),
  charactersCount: z.number().int().min(0).max(500).optional(),
  gunSkinsCount: z.number().int().min(0).max(5000).optional(),
  bundlesCount: z.number().int().min(0).max(5000).optional(),
  primeLevel: z.number().int().min(0).max(20).optional(),
  yearsOld: z.string().trim().max(40).optional(),
  rareItems: z.string().trim().max(1500).optional(),
  loginMethod: z.string().trim().min(2).max(50).optional(),
  status: z.enum(['Available', 'Sold']).optional(),
  featured: z.boolean().optional(),
  bestSeller: z.boolean().optional(),
});

app.post('/api/admin/accounts', requireAdmin, async (req, res) => {
  try {
    const parsed = accountPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid FF account details. Check title, description, price, and numbers.' });
      return;
    }
    const suffix = crypto.randomBytes(2).toString('hex');
    const safeImages = parsed.data.images.filter((u) => isSafeExternalUrl(u));
    const safeVideo = parsed.data.videoUrl && isSafeExternalUrl(parsed.data.videoUrl) ? parsed.data.videoUrl : null;

    const inserted = await db
      .insert(ffAccounts)
      .values({
        slug: createSlug(parsed.data.title, suffix),
        title: parsed.data.title,
        description: parsed.data.description,
        priceInr: parsed.data.priceInr,
        originalPriceInr: parsed.data.originalPriceInr ?? null,
        images: safeImages,
        videoUrl: safeVideo,
        accountLevel: parsed.data.accountLevel,
        charactersCount: parsed.data.charactersCount,
        gunSkinsCount: parsed.data.gunSkinsCount,
        bundlesCount: parsed.data.bundlesCount,
        primeLevel: parsed.data.primeLevel,
        yearsOld: parsed.data.yearsOld,
        rareItems: parsed.data.rareItems,
        loginMethod: parsed.data.loginMethod,
        status: parsed.data.status,
        featured: parsed.data.featured,
        bestSeller: parsed.data.bestSeller,
      })
      .returning();

    res.status(201).json({ account: inserted[0] });
  } catch (error) {
    console.error('Admin create account failed:', error);
    res.status(500).json({ error: 'Failed to publish FF account.' });
  }
});

app.patch('/api/admin/accounts/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid account ID.' });
      return;
    }
    const parsed = accountUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid account update fields.' });
      return;
    }
    const rawBody = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    for (const [key, value] of Object.entries(parsed.data)) {
      if (Object.prototype.hasOwnProperty.call(rawBody, key) && value !== undefined) {
        updates[key] = value;
      }
    }
    if (Object.prototype.hasOwnProperty.call(rawBody, 'images') && Array.isArray(parsed.data.images)) {
      updates['images'] = parsed.data.images.filter((u) => isSafeExternalUrl(u));
    }
    if (Object.prototype.hasOwnProperty.call(rawBody, 'videoUrl') && parsed.data.videoUrl !== undefined) {
      updates['videoUrl'] = parsed.data.videoUrl && isSafeExternalUrl(parsed.data.videoUrl) ? parsed.data.videoUrl : null;
    }
    const updated = await db
      .update(ffAccounts)
      .set(updates)
      .where(eq(ffAccounts.id, id))
      .returning();

    if (updated.length === 0) {
      res.status(404).json({ error: 'FF account not found.' });
      return;
    }
    res.json({ account: updated[0] });
  } catch (error) {
    console.error('Admin update account failed:', error);
    res.status(500).json({ error: 'Failed to update FF account.' });
  }
});

app.delete('/api/admin/accounts/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid account ID.' });
      return;
    }
    await db.delete(ffAccounts).where(eq(ffAccounts.id, id));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Admin delete account failed:', error);
    res.status(500).json({ error: 'Failed to delete FF account.' });
  }
});

// Admin Seller Requests
app.get('/api/admin/seller-requests', requireAdmin, async (_req, res) => {
  try {
    const rows = await db.select().from(sellerRequests).orderBy(desc(sellerRequests.createdAt));
    res.json({ requests: rows });
  } catch (error) {
    console.error('Admin fetch seller requests failed:', error);
    res.status(500).json({ error: 'Failed to load seller requests.' });
  }
});

app.patch('/api/admin/seller-requests/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    const schema = z.object({
      status: z.enum(['Pending', 'Under Review', 'Accepted', 'Rejected', 'Completed']).optional(),
      adminNotes: z.string().trim().max(1500).optional(),
      expectedPriceInr: z.number().int().min(100).max(2000000).optional(),
      description: z.string().trim().min(5).max(2000).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success || !Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid seller request update payload.' });
      return;
    }
    const updated = await db
      .update(sellerRequests)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(sellerRequests.id, id))
      .returning();
    if (updated.length === 0) {
      res.status(404).json({ error: 'Seller request not found.' });
      return;
    }
    res.json({ request: updated[0] });
  } catch (error) {
    console.error('Admin update seller request failed:', error);
    res.status(500).json({ error: 'Failed to update seller request.' });
  }
});

app.post('/api/admin/seller-requests/:id/convert', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    const rows = await db.select().from(sellerRequests).where(eq(sellerRequests.id, id)).limit(1);
    if (rows.length === 0) {
      res.status(404).json({ error: 'Seller request not found.' });
      return;
    }
    const sr = rows[0];
    if (sr.convertedAccountId) {
      res.status(409).json({ error: 'This request has already been converted into a listing.' });
      return;
    }

    const title = String(req.body?.title || `Verified FF ID Lv.${sr.accountLevel}`).trim().slice(0, 160);
    const priceInr = Number(req.body?.priceInr || sr.expectedPriceInr);
    const suffix = crypto.randomBytes(2).toString('hex');

    const created = await db
      .insert(ffAccounts)
      .values({
        slug: createSlug(title, suffix),
        title,
        description: sr.description,
        priceInr: Number.isFinite(priceInr) && priceInr > 0 ? Math.round(priceInr) : sr.expectedPriceInr,
        originalPriceInr: null,
        images: sr.images.length > 0 ? sr.images : ['/src/assets/images/ff_account_showcase_1_1798516993406.jpg'],
        videoUrl: sr.videoUrl,
        accountLevel: sr.accountLevel,
        charactersCount: Number(req.body?.charactersCount || 30),
        gunSkinsCount: Number(req.body?.gunSkinsCount || 120),
        bundlesCount: Number(req.body?.bundlesCount || 60),
        rareItems: sr.additionalInfo || 'Seller-submitted verified vault',
        loginMethod: String(req.body?.loginMethod || 'Google'),
        status: 'Available',
        featured: false,
        bestSeller: false,
      })
      .returning();

    await db
      .update(sellerRequests)
      .set({
        status: 'Accepted',
        convertedAccountId: created[0].id,
        updatedAt: new Date(),
      })
      .where(eq(sellerRequests.id, sr.id));

    res.status(201).json({ account: created[0] });
  } catch (error) {
    console.error('Convert seller request failed:', error);
    res.status(500).json({ error: 'Failed to convert request into FF ID listing.' });
  }
});

// Admin Sensitivity CRUD
const sensPayloadSchema = z.object({
  name: z.string().trim().min(3).max(160),
  category: z.string().trim().min(2).max(80),
  imageUrl: z.string().trim().max(300).default('/src/assets/images/sensitivity_pack_cover_1798516994455.jpg'),
  description: z.string().trim().min(10).max(2000),
  deviceCompatibility: z.string().trim().min(2).max(200),
  dpiInfo: z.string().trim().max(100).default('Default'),
  generalSens: z.number().int().min(0).max(200),
  redDotSens: z.number().int().min(0).max(200),
  scope2xSens: z.number().int().min(0).max(200),
  scope4xSens: z.number().int().min(0).max(200),
  sniperScopeSens: z.number().int().min(0).max(200),
  freeLookSens: z.number().int().min(0).max(200),
  priceInr: z.number().int().min(1).max(100000),
  discountPercent: z.number().int().min(0).max(95).default(0),
  status: z.enum(['Available', 'Out of Stock']).default('Available'),
  featured: z.boolean().default(false),
  bestSeller: z.boolean().default(false),
  downloadFileUrl: z.string().trim().max(200).nullable().optional(),
  downloadFileName: z.string().trim().max(150).nullable().optional(),
  downloadContentType: z.string().trim().max(100).nullable().optional(),
});

// Explicit update schema without .default() so partial PATCH calls never reset imageUrl or flags
const sensUpdateSchema = z.object({
  name: z.string().trim().min(3).max(160).optional(),
  category: z.string().trim().min(2).max(80).optional(),
  imageUrl: z.string().trim().max(300).optional(),
  description: z.string().trim().min(10).max(2000).optional(),
  deviceCompatibility: z.string().trim().min(2).max(200).optional(),
  dpiInfo: z.string().trim().max(100).optional(),
  generalSens: z.number().int().min(0).max(200).optional(),
  redDotSens: z.number().int().min(0).max(200).optional(),
  scope2xSens: z.number().int().min(0).max(200).optional(),
  scope4xSens: z.number().int().min(0).max(200).optional(),
  sniperScopeSens: z.number().int().min(0).max(200).optional(),
  freeLookSens: z.number().int().min(0).max(200).optional(),
  priceInr: z.number().int().min(1).max(100000).optional(),
  discountPercent: z.number().int().min(0).max(95).optional(),
  status: z.enum(['Available', 'Out of Stock']).optional(),
  featured: z.boolean().optional(),
  bestSeller: z.boolean().optional(),
  downloadFileUrl: z.string().trim().max(200).nullable().optional(),
  downloadFileName: z.string().trim().max(150).nullable().optional(),
  downloadContentType: z.string().trim().max(100).nullable().optional(),
});

app.get('/api/admin/sensitivity', requireAdmin, async (_req, res) => {
  try {
    const rows = await db.select().from(sensitivityProducts).orderBy(desc(sensitivityProducts.createdAt));
    res.json({ products: rows });
  } catch (error) {
    console.error('Admin fetch sensitivity failed:', error);
    res.status(500).json({ error: 'Failed to load sensitivity products.' });
  }
});

app.post('/api/admin/sensitivity', requireAdmin, async (req, res) => {
  try {
    const parsed = sensPayloadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid sensitivity pack fields.' });
      return;
    }
    const suffix = crypto.randomBytes(2).toString('hex');
    const safeImg = isSafeExternalUrl(parsed.data.imageUrl)
      ? parsed.data.imageUrl
      : '/src/assets/images/sensitivity_pack_cover_1798516994455.jpg';

    const inserted = await db
      .insert(sensitivityProducts)
      .values({
        slug: createSlug(parsed.data.name, suffix),
        ...parsed.data,
        imageUrl: safeImg,
        downloadFileUrl: parsed.data.downloadFileUrl ? path.basename(parsed.data.downloadFileUrl) : null,
      })
      .returning();

    res.status(201).json({ product: inserted[0] });
  } catch (error) {
    console.error('Admin create sensitivity failed:', error);
    res.status(500).json({ error: 'Failed to create sensitivity pack.' });
  }
});

app.patch('/api/admin/sensitivity/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    const parsed = sensUpdateSchema.safeParse(req.body);
    if (!parsed.success || !Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid sensitivity update payload.' });
      return;
    }
    const rawBody = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    for (const [key, value] of Object.entries(parsed.data)) {
      if (Object.prototype.hasOwnProperty.call(rawBody, key) && value !== undefined) {
        updates[key] = value;
      }
    }
    if (updates['imageUrl'] && !isSafeExternalUrl(String(updates['imageUrl']))) {
      delete updates['imageUrl'];
    }
    if (typeof updates['downloadFileUrl'] === 'string' && updates['downloadFileUrl']) {
      updates['downloadFileUrl'] = path.basename(updates['downloadFileUrl']);
    }
    const updated = await db
      .update(sensitivityProducts)
      .set(updates)
      .where(eq(sensitivityProducts.id, id))
      .returning();

    if (updated.length === 0) {
      res.status(404).json({ error: 'Sensitivity pack not found.' });
      return;
    }
    res.json({ product: updated[0] });
  } catch (error) {
    console.error('Admin update sensitivity failed:', error);
    res.status(500).json({ error: 'Failed to update sensitivity pack.' });
  }
});

app.delete('/api/admin/sensitivity/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid product ID.' });
      return;
    }
    await db.delete(sensitivityProducts).where(eq(sensitivityProducts.id, id));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Admin delete sensitivity failed:', error);
    res.status(500).json({ error: 'Failed to delete sensitivity pack.' });
  }
});

// Admin Orders Management
app.get('/api/admin/orders', requireAdmin, async (req, res) => {
  try {
    const search = String(req.query['search'] || '').trim().toLowerCase();
    const rows = await db.select().from(orders).orderBy(desc(orders.createdAt));
    const filtered = rows
      .filter((r) => {
        if (!search) return true;
        return `${r.orderCode} ${r.customerName} ${r.customerEmail} ${r.productTitle} ${r.upiReference}`
          .toLowerCase()
          .includes(search);
      })
      .map((r) => ({ ...r, hasPaymentProof: Boolean(r.paymentProofUrl) }));
    res.json({ orders: filtered });
  } catch (error) {
    console.error('Admin fetch orders failed:', error);
    res.status(500).json({ error: 'Failed to load orders.' });
  }
});

app.patch('/api/admin/orders/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    const schema = z.object({
      paymentStatus: z.enum(['Pending', 'Verified', 'Rejected', 'Refunded']).optional(),
      orderStatus: z
        .enum(['Order Received', 'Payment Pending', 'Payment Verified', 'Processing', 'Completed', 'Cancelled'])
        .optional(),
      deliveryInfo: z.string().trim().max(3000).optional(),
      notes: z.string().trim().max(1000).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success || !Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid order update fields.' });
      return;
    }

    const updated = await db
      .update(orders)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(orders.id, id))
      .returning();

    if (updated.length === 0) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    // Automatically mark FF Account sold once its order is completed
    const ord = updated[0];
    if (ord.productType === 'ff_account' && ord.orderStatus === 'Completed') {
      await db
        .update(ffAccounts)
        .set({ status: 'Sold', updatedAt: new Date() })
        .where(eq(ffAccounts.id, ord.productId));
    }

    res.json({ order: { ...ord, hasPaymentProof: Boolean(ord.paymentProofUrl) } });
  } catch (error) {
    console.error('Admin update order failed:', error);
    res.status(500).json({ error: 'Failed to update order.' });
  }
});

// Admin Support Enquiries
app.get('/api/admin/enquiries', requireAdmin, async (_req, res) => {
  try {
    const rows = await db.select().from(supportEnquiries).orderBy(desc(supportEnquiries.createdAt));
    res.json({ enquiries: rows });
  } catch (error) {
    console.error('Admin fetch enquiries failed:', error);
    res.status(500).json({ error: 'Failed to load support enquiries.' });
  }
});

app.patch('/api/admin/enquiries/:id', requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    const schema = z.object({
      status: z.enum(['Open', 'Replied', 'Closed']).optional(),
      adminReply: z.string().trim().max(2000).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success || !Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid enquiry update.' });
      return;
    }
    const updated = await db
      .update(supportEnquiries)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(supportEnquiries.id, id))
      .returning();
    res.json({ enquiry: updated[0] });
  } catch (error) {
    console.error('Admin update enquiry failed:', error);
    res.status(500).json({ error: 'Failed to update enquiry.' });
  }
});

// Admin Website Customization Settings
app.put('/api/admin/settings', requireAdmin, async (req, res) => {
  try {
    const incoming = req.body as Partial<SiteSettings>;
    const current = await getStoredSettings();
    const merged: SiteSettings = {
      ...current,
      siteName: String(incoming.siteName ?? current.siteName).trim().slice(0, 80) || current.siteName,
      tagline: String(incoming.tagline ?? current.tagline).trim().slice(0, 160),
      logoUrl: incoming.logoUrl !== undefined && (incoming.logoUrl === '' || isSafeExternalUrl(incoming.logoUrl)) ? incoming.logoUrl : current.logoUrl,
      faviconUrl: incoming.faviconUrl !== undefined && (incoming.faviconUrl === '' || isSafeExternalUrl(incoming.faviconUrl)) ? incoming.faviconUrl : current.faviconUrl,
      announcementEnabled: Boolean(incoming.announcementEnabled ?? current.announcementEnabled),
      announcementText: String(incoming.announcementText ?? current.announcementText).trim().slice(0, 220),
      rgbEffectsEnabled: Boolean(incoming.rgbEffectsEnabled ?? current.rgbEffectsEnabled),
      primaryColor: /^#[0-9a-fA-F]{6}$/.test(String(incoming.primaryColor || '')) ? String(incoming.primaryColor) : current.primaryColor,
      secondaryColor: /^#[0-9a-fA-F]{6}$/.test(String(incoming.secondaryColor || '')) ? String(incoming.secondaryColor) : current.secondaryColor,
      accentColor: /^#[0-9a-fA-F]{6}$/.test(String(incoming.accentColor || '')) ? String(incoming.accentColor) : current.accentColor,
      heroTitle: String(incoming.heroTitle ?? current.heroTitle).trim().slice(0, 140),
      heroSubtitle: String(incoming.heroSubtitle ?? current.heroSubtitle).trim().slice(0, 320),
      heroBannerUrl: incoming.heroBannerUrl && isSafeExternalUrl(incoming.heroBannerUrl) ? incoming.heroBannerUrl : current.heroBannerUrl,
      heroPrimaryCta: String(incoming.heroPrimaryCta ?? current.heroPrimaryCta).trim().slice(0, 40),
      heroSecondaryCta: String(incoming.heroSecondaryCta ?? current.heroSecondaryCta).trim().slice(0, 40),
      showFeaturedSection: Boolean(incoming.showFeaturedSection ?? current.showFeaturedSection),
      showLatestSection: Boolean(incoming.showLatestSection ?? current.showLatestSection),
      showSensitivitySection: Boolean(incoming.showSensitivitySection ?? current.showSensitivitySection),
      showOffersSection: Boolean(incoming.showOffersSection ?? current.showOffersSection),
      showReviewsSection: Boolean(incoming.showReviewsSection ?? current.showReviewsSection),
      showFaqSection: Boolean(incoming.showFaqSection ?? current.showFaqSection),
      specialOfferTitle: String(incoming.specialOfferTitle ?? current.specialOfferTitle).trim().slice(0, 100),
      specialOfferSubtitle: String(incoming.specialOfferSubtitle ?? current.specialOfferSubtitle).trim().slice(0, 220),
      specialOfferDiscountLabel: String(incoming.specialOfferDiscountLabel ?? current.specialOfferDiscountLabel).trim().slice(0, 40),
      footerDescription: String(incoming.footerDescription ?? current.footerDescription).trim().slice(0, 400),
      contactEmail: String(incoming.contactEmail ?? current.contactEmail).trim().slice(0, 120),
      whatsappNumber: String(incoming.whatsappNumber ?? current.whatsappNumber).trim().slice(0, 40),
      whatsappChannelUrl: incoming.whatsappChannelUrl !== undefined && (incoming.whatsappChannelUrl === '' || isSafeExternalUrl(incoming.whatsappChannelUrl)) ? incoming.whatsappChannelUrl : (current.whatsappChannelUrl || ''),
      telegramUrl: incoming.telegramUrl !== undefined && (incoming.telegramUrl === '' || isSafeExternalUrl(incoming.telegramUrl)) ? incoming.telegramUrl : current.telegramUrl,
      instagramUrl: incoming.instagramUrl !== undefined && (incoming.instagramUrl === '' || isSafeExternalUrl(incoming.instagramUrl)) ? incoming.instagramUrl : current.instagramUrl,
      youtubeUrl: incoming.youtubeUrl !== undefined && (incoming.youtubeUrl === '' || isSafeExternalUrl(incoming.youtubeUrl)) ? incoming.youtubeUrl : current.youtubeUrl,
      discordUrl: incoming.discordUrl !== undefined && (incoming.discordUrl === '' || isSafeExternalUrl(incoming.discordUrl)) ? incoming.discordUrl : current.discordUrl,
      supportHours: String(incoming.supportHours ?? current.supportHours).trim().slice(0, 120),
      upiId: String(incoming.upiId ?? current.upiId).trim().slice(0, 100),
      upiPayeeName: String(incoming.upiPayeeName ?? current.upiPayeeName).trim().slice(0, 100),
      upiQrImageUrl: incoming.upiQrImageUrl !== undefined && (incoming.upiQrImageUrl === '' || isSafeExternalUrl(incoming.upiQrImageUrl)) ? incoming.upiQrImageUrl : current.upiQrImageUrl,
      razorpayEnabled: Boolean(incoming.razorpayEnabled ?? current.razorpayEnabled),
      razorpayKeyId: String(incoming.razorpayKeyId ?? current.razorpayKeyId).trim().slice(0, 100),
      termsContent: String(incoming.termsContent ?? current.termsContent).trim().slice(0, 8000),
      privacyContent: String(incoming.privacyContent ?? current.privacyContent).trim().slice(0, 8000),
      faqs: Array.isArray(incoming.faqs)
        ? incoming.faqs
            .filter((f) => f && typeof f.question === 'string' && typeof f.answer === 'string')
            .slice(0, 20)
            .map((f) => ({ question: f.question.trim().slice(0, 240), answer: f.answer.trim().slice(0, 1000) }))
        : current.faqs,
    };

    await db
      .insert(siteSettings)
      .values({ key: 'general', value: merged as unknown as Record<string, unknown>, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: siteSettings.key,
        set: { value: merged as unknown as Record<string, unknown>, updatedAt: new Date() },
      });

    res.json({ settings: merged });
  } catch (error) {
    console.error('Admin update settings failed:', error);
    res.status(500).json({ error: 'Failed to save website settings.' });
  }
});

// Global JSON error handler for /api routes (prevents plain-text 500s)
app.use('/api', (err: unknown, _req: Request, res: Response, _next: express.NextFunction) => {
  console.error('API error:', err);
  if (res.headersSent) return;
  const message = err instanceof Error ? err.message : 'Internal server error.';
  res.status(500).json({ error: message });
});

// Start Vite dev server middleware or serve built SPA in production (non-Vercel)
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`M1NX STORE listening on http://localhost:${PORT}`);
  });
}

if (!isVercel) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

export default app;
