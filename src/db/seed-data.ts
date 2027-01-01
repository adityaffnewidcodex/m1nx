import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { count, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  ffAccounts,
  reviews,
  sensitivityProducts,
  siteSettings,
} from './schema.ts';
import type { SiteSettings } from '../types/store.ts';

export const STORAGE_ROOT = process.env['VERCEL']
  ? path.join(os.tmpdir(), 'm1nx-storage')
  : path.resolve(process.cwd(), 'storage');

export const PRIVATE_DOWNLOADS_DIR = path.join(STORAGE_ROOT, 'private_downloads');

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  siteName: 'M1NX STORE',
  tagline: 'Verified Free Fire Accounts & Precision Sensitivity Packs',
  logoUrl: '/assets/aistudio/image_dddefef9.png',
  faviconUrl: '/assets/aistudio/image_dddefef9.png',
  announcementEnabled: true,
  announcementText: 'Manual UPI verification active · Instant access to purchased sensitivity packs once approved',
  rgbEffectsEnabled: true,
  primaryColor: '#a855f7',
  secondaryColor: '#d946ef',
  accentColor: '#facc15',
  heroTitle: 'Verified Free Fire IDs & Tournament Sensitivity',
  heroSubtitle: 'Acquire rare high-level accounts with verified ownership checks, sell your ID directly to our desk, and unlock precision-tuned DPI sensitivity configurations.',
  heroBannerUrl: '/src/assets/images/hero_gaming_vault_1798516992480.jpg',
  heroPrimaryCta: 'Browse FF IDs',
  heroSecondaryCta: 'Sensitivity Store',
  showFeaturedSection: true,
  showLatestSection: true,
  showSensitivitySection: true,
  showOffersSection: true,
  showReviewsSection: true,
  showFaqSection: true,
  specialOfferTitle: 'Season Bundle Savings',
  specialOfferSubtitle: 'Save up to 25% on pro-tuned sensitivity bundles paired with device DPI guides.',
  specialOfferDiscountLabel: 'Up to 25% Off',
  footerDescription: 'M1NX STORE is an independent Free Fire account exchange and sensitivity configuration storefront serving players across India.',
  contactEmail: 'support@m1nxstore.in',
  whatsappNumber: '+919876543210',
  whatsappChannelUrl: '',
  telegramUrl: 'https://t.me/m1nxstore',
  instagramUrl: 'https://instagram.com/m1nxstore',
  youtubeUrl: 'https://youtube.com/@m1nxstore',
  discordUrl: 'https://discord.gg/m1nxstore',
  supportHours: '10:00 AM – 11:00 PM IST Daily',
  upiId: 'm1nxstore@upi',
  upiPayeeName: 'M1NX STORE',
  upiQrImageUrl: '',
  razorpayEnabled: false,
  razorpayKeyId: '',
  termsContent:
    'All account purchases are manually verified via UPI or supported payment gateway before login handover. Never share your payment proof publicly. Digital sensitivity packs become downloadable exclusively from your signed-in account after payment verification. All accounts are verified for safe transfer; buyers should immediately update recovery credentials upon delivery.',
  privacyContent:
    'M1NX STORE collects only the contact and order details required to verify payments, process account transfers, and provide customer support. Private order details, payment proofs, and seller request attachments are strictly restricted to authorized administrators and the submitting account holder.',
  faqs: [
    {
      question: 'How does manual UPI payment verification work?',
      answer: 'After scanning the QR code or paying our configured UPI ID, enter your 12-digit UTR/reference number and optionally attach a screenshot. Our team verifies the credit in our bank before moving your order to Payment Verified and Processing.',
    },
    {
      question: 'When can I download a purchased sensitivity pack?',
      answer: 'Once an administrator verifies your payment, the downloadable PDF/TXT configuration file unlocks inside My Orders and My Sensitivity Packs in your account dashboard.',
    },
    {
      question: 'How do I sell my Free Fire ID?',
      answer: 'Open the Sell Your ID page, enter your expected price, account level, description, and upload up to 10 screenshots plus an optional walkthrough video (up to 30 MB). You will receive a unique Request ID to track status updates.',
    },
    {
      question: 'Are seller login credentials ever shown publicly?',
      answer: 'No. We never collect or display seller login credentials publicly. Account handover happens privately after payment verification through your order dashboard.',
    },
  ],
};

function writeSeedConfigFile(filename: string, content: string): string {
  fs.mkdirSync(PRIVATE_DOWNLOADS_DIR, { recursive: true });
  const target = path.join(PRIVATE_DOWNLOADS_DIR, filename);
  if (!fs.existsSync(target)) {
    fs.writeFileSync(target, content, 'utf8');
  }
  return filename;
}

const REQUIRED_TABLES = [
  'users',
  'ff_accounts',
  'seller_requests',
  'sensitivity_products',
  'orders',
  'support_enquiries',
  'reviews',
  'site_settings',
  'uploaded_media',
];

async function ensureColumnMigrations(): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "ff_accounts" ADD COLUMN IF NOT EXISTS "prime_level" integer DEFAULT 0 NOT NULL;
  `);
  await db.execute(sql`
    ALTER TABLE "ff_accounts" ADD COLUMN IF NOT EXISTS "years_old" text DEFAULT '' NOT NULL;
  `);
}

async function ensureSchema(): Promise<void> {
  try {
    const existing = await db.execute(sql`
      SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';
    `);
    const found = new Set(
      (existing.rows as Array<{ table_name?: string }>).map((r) => String(r.table_name || ''))
    );
    if (REQUIRED_TABLES.every((t) => found.has(t))) {
      await ensureColumnMigrations();
      return;
    }
  } catch {
    // Fall through to CREATE TABLE IF NOT EXISTS attempt
  }

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "users" (
      "id" serial PRIMARY KEY NOT NULL,
      "uid" text NOT NULL UNIQUE,
      "email" text NOT NULL,
      "name" text DEFAULT '' NOT NULL,
      "phone" text DEFAULT '' NOT NULL,
      "role" text DEFAULT 'customer' NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "ff_accounts" (
      "id" serial PRIMARY KEY NOT NULL,
      "slug" text NOT NULL UNIQUE,
      "title" text NOT NULL,
      "description" text NOT NULL,
      "price_inr" integer NOT NULL,
      "original_price_inr" integer,
      "images" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "video_url" text,
      "account_level" integer DEFAULT 1 NOT NULL,
      "characters_count" integer DEFAULT 0 NOT NULL,
      "gun_skins_count" integer DEFAULT 0 NOT NULL,
      "bundles_count" integer DEFAULT 0 NOT NULL,
      "prime_level" integer DEFAULT 0 NOT NULL,
      "years_old" text DEFAULT '' NOT NULL,
      "rare_items" text DEFAULT '' NOT NULL,
      "login_method" text DEFAULT 'Google' NOT NULL,
      "status" text DEFAULT 'Available' NOT NULL,
      "featured" boolean DEFAULT false NOT NULL,
      "best_seller" boolean DEFAULT false NOT NULL,
      "views_count" integer DEFAULT 0 NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "seller_requests" (
      "id" serial PRIMARY KEY NOT NULL,
      "request_code" text NOT NULL UNIQUE,
      "user_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
      "seller_name" text NOT NULL,
      "email" text NOT NULL,
      "whatsapp" text NOT NULL,
      "expected_price_inr" integer NOT NULL,
      "account_level" integer NOT NULL,
      "description" text NOT NULL,
      "additional_info" text DEFAULT '' NOT NULL,
      "images" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "video_url" text,
      "status" text DEFAULT 'Pending' NOT NULL,
      "admin_notes" text DEFAULT '' NOT NULL,
      "converted_account_id" integer REFERENCES "ff_accounts"("id") ON DELETE SET NULL,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "sensitivity_products" (
      "id" serial PRIMARY KEY NOT NULL,
      "slug" text NOT NULL UNIQUE,
      "name" text NOT NULL,
      "category" text NOT NULL,
      "image_url" text NOT NULL,
      "description" text NOT NULL,
      "device_compatibility" text NOT NULL,
      "dpi_info" text DEFAULT 'Default' NOT NULL,
      "general_sens" integer DEFAULT 100 NOT NULL,
      "red_dot_sens" integer DEFAULT 95 NOT NULL,
      "scope_2x_sens" integer DEFAULT 85 NOT NULL,
      "scope_4x_sens" integer DEFAULT 75 NOT NULL,
      "sniper_scope_sens" integer DEFAULT 60 NOT NULL,
      "free_look_sens" integer DEFAULT 80 NOT NULL,
      "price_inr" integer NOT NULL,
      "discount_percent" integer DEFAULT 0 NOT NULL,
      "status" text DEFAULT 'Available' NOT NULL,
      "featured" boolean DEFAULT false NOT NULL,
      "best_seller" boolean DEFAULT false NOT NULL,
      "download_file_url" text,
      "download_file_name" text,
      "download_content_type" text,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "orders" (
      "id" serial PRIMARY KEY NOT NULL,
      "order_code" text NOT NULL UNIQUE,
      "user_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
      "customer_name" text NOT NULL,
      "customer_email" text NOT NULL,
      "customer_whatsapp" text NOT NULL,
      "product_type" text NOT NULL,
      "product_id" integer NOT NULL,
      "product_title" text NOT NULL,
      "amount_inr" integer NOT NULL,
      "payment_method" text DEFAULT 'upi_manual' NOT NULL,
      "payment_status" text DEFAULT 'Pending' NOT NULL,
      "order_status" text DEFAULT 'Payment Pending' NOT NULL,
      "upi_reference" text DEFAULT '' NOT NULL,
      "payment_proof_url" text,
      "razorpay_order_id" text,
      "razorpay_payment_id" text,
      "delivery_info" text DEFAULT '' NOT NULL,
      "notes" text DEFAULT '' NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "support_enquiries" (
      "id" serial PRIMARY KEY NOT NULL,
      "ticket_code" text NOT NULL UNIQUE,
      "user_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
      "name" text NOT NULL,
      "email" text NOT NULL,
      "whatsapp" text DEFAULT '' NOT NULL,
      "order_code" text DEFAULT '' NOT NULL,
      "subject" text NOT NULL,
      "message" text NOT NULL,
      "status" text DEFAULT 'Open' NOT NULL,
      "admin_reply" text DEFAULT '' NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "reviews" (
      "id" serial PRIMARY KEY NOT NULL,
      "author_name" text NOT NULL,
      "author_role" text DEFAULT 'Verified Buyer' NOT NULL,
      "rating" integer DEFAULT 5 NOT NULL,
      "comment" text NOT NULL,
      "product_type" text DEFAULT 'ff_account' NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "site_settings" (
      "id" serial PRIMARY KEY NOT NULL,
      "key" text NOT NULL UNIQUE,
      "value" jsonb NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);

  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "uploaded_media" (
      "id" serial PRIMARY KEY NOT NULL,
      "filename" text NOT NULL UNIQUE,
      "kind" text DEFAULT 'public' NOT NULL,
      "content_type" text NOT NULL,
      "data_base64" text NOT NULL,
      "size_bytes" integer DEFAULT 0 NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL
    );
  `);

  await ensureColumnMigrations();
}

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = (async () => {
    try {
      await ensureSchema();
      const existingSettings = await db.select({ total: count() }).from(siteSettings);
      if ((existingSettings[0]?.total ?? 0) === 0) {
        await db
          .insert(siteSettings)
          .values({
            key: 'general',
            value: DEFAULT_SITE_SETTINGS as unknown as Record<string, unknown>,
          })
          .onConflictDoNothing();
      }

      const existingAccounts = await db.select({ total: count() }).from(ffAccounts);
      if ((existingAccounts[0]?.total ?? 0) === 0) {
        await db.insert(ffAccounts).values([
          {
            slug: 'obsidian-phantom-lv78-evo-vault',
            title: 'Obsidian Phantom Lv.78 — 4 Evo Max Vault',
            description:
              'High-tier veteran Indian server account featuring maxed Evo rifles, clean UID history, full ranked Grandmaster banner collection, and verified Google bind ready for smooth transfer.',
            priceInr: 14999,
            originalPriceInr: 18500,
            images: [
              '/src/assets/images/ff_account_showcase_1_1798516993406.jpg',
              '/src/assets/images/ff_account_showcase_2_1798516993960.jpg',
              '/src/assets/images/ff_account_showcase_4_1798516994976.jpg',
            ],
            videoUrl: null,
            accountLevel: 78,
            charactersCount: 46,
            gunSkinsCount: 284,
            bundlesCount: 162,
            rareItems: 'Draco AK Lv.7, Blue Flame MP40 Lv.7, Megalodon Scar Lv.7, Cobra MP40 Lv.7, Arctic Blue Bundle, Breakdancer Bundle',
            loginMethod: 'Google',
            status: 'Available',
            featured: true,
            bestSeller: true,
            viewsCount: 412,
          },
          {
            slug: 'crimson-shogun-lv74-collector-id',
            title: 'Crimson Shogun Lv.74 — Rare Bundle Collector',
            description:
              'Old-school collector profile with iconic samurai & criminal bundles, clean reputation score, 190+ emotes/backpacks, and strong shotgun & SMG skin roster built for Clash Squad.',
            priceInr: 9499,
            originalPriceInr: 11999,
            images: [
              '/src/assets/images/ff_account_showcase_3_1798516994877.jpg',
              '/src/assets/images/ff_account_showcase_2_1798516993960.jpg',
            ],
            videoUrl: null,
            accountLevel: 74,
            charactersCount: 41,
            gunSkinsCount: 215,
            bundlesCount: 138,
            rareItems: 'Red Samurai Bundle, Green Criminal, One Punch Man M1887, Tropical Parrot M1887, 6x Incubator Top Blueprints',
            loginMethod: 'Facebook',
            status: 'Available',
            featured: true,
            bestSeller: true,
            viewsCount: 289,
          },
          {
            slug: 'titanium-vanguard-lv69-esports-id',
            title: 'Titanium Vanguard Lv.69 — Esports Ready Gun Collection',
            description:
              'Balanced competitive account focused on tournament-viable weapon attributes: rate-of-fire ARs, double-damage shotguns, crisp sniper skins, and maxed pet loadout.',
            priceInr: 5299,
            originalPriceInr: 6499,
            images: [
              '/src/assets/images/ff_account_showcase_2_1798516993960.jpg',
              '/src/assets/images/ff_account_showcase_1_1798516993406.jpg',
            ],
            videoUrl: null,
            accountLevel: 69,
            charactersCount: 38,
            gunSkinsCount: 164,
            bundlesCount: 92,
            rareItems: 'Titan Scar, Bunny MP40, Rapper Underworld M1887, Level 4 Guild Leader Slot',
            loginMethod: 'Google',
            status: 'Available',
            featured: true,
            bestSeller: false,
            viewsCount: 175,
          },
          {
            slug: 'monarch-crown-lv82-grandmaster-archive',
            title: 'Monarch Crown Lv.82 — Grandmaster Archive ID',
            description:
              'Ultra-rare antique ID with early season Booyah & Elite Pass cosmetics, royal mask sets, maxed weapon glory titles, and deep vault inventory maintained by a single owner.',
            priceInr: 22999,
            originalPriceInr: 26500,
            images: [
              '/src/assets/images/ff_account_showcase_4_1798516994976.jpg',
              '/src/assets/images/ff_account_showcase_3_1798516994877.jpg',
              '/src/assets/images/ff_account_showcase_1_1798516993406.jpg',
            ],
            videoUrl: null,
            accountLevel: 82,
            charactersCount: 52,
            gunSkinsCount: 340,
            bundlesCount: 214,
            rareItems: 'Season 2 Hip Hop Mask, Season 1–12 Badges, Cobra Bundle, 5x Max Evo Weapons, Rare Heroic Emotes',
            loginMethod: 'Google',
            status: 'Available',
            featured: false,
            bestSeller: true,
            viewsCount: 530,
          },
          {
            slug: 'cyber-lynx-lv63-budget-starter',
            title: 'Cyber Lynx Lv.63 — Clean Ranked Starter',
            description:
              'Affordable entry account ideal for players jumping straight into ranked lobbies with useful character skills unlocked, clean kill ratio, and reliable weapon skins.',
            priceInr: 2499,
            originalPriceInr: 2999,
            images: [
              '/src/assets/images/ff_account_showcase_1_1798516993406.jpg',
            ],
            videoUrl: null,
            accountLevel: 63,
            charactersCount: 29,
            gunSkinsCount: 98,
            bundlesCount: 48,
            rareItems: 'Poker MP40 Blue, Mechanical Wings, Maxed Alok / Tatsuya / Orion presets',
            loginMethod: 'VK',
            status: 'Available',
            featured: false,
            bestSeller: false,
            viewsCount: 141,
          },
          {
            slug: 'eclipse-ronin-lv71-sold-archive',
            title: 'Eclipse Ronin Lv.71 — Archived Sold Vault',
            description:
              'Previously sold verified account kept in our catalog archive to show completed quality listings and pricing benchmarks.',
            priceInr: 7999,
            originalPriceInr: 8999,
            images: [
              '/src/assets/images/ff_account_showcase_3_1798516994877.jpg',
            ],
            videoUrl: null,
            accountLevel: 71,
            charactersCount: 39,
            gunSkinsCount: 188,
            bundlesCount: 112,
            rareItems: 'Blue Dino, Incubator AK, Season 6 Elite Pass items',
            loginMethod: 'Google',
            status: 'Sold',
            featured: false,
            bestSeller: false,
            viewsCount: 318,
          },
        ]).onConflictDoNothing();
      }

      const existingSens = await db.select({ total: count() }).from(sensitivityProducts);
      if ((existingSens[0]?.total ?? 0) === 0) {
        const f1 = writeSeedConfigFile(
          'm1nx-onetap-pro-config.txt',
          `M1NX STORE — Precision One-Tap Pro Pack\n=========================================\nDevices: Android 6GB–12GB RAM (90Hz / 120Hz)\nRecommended DPI: 680 - 760\n\nIn-Game Sensitivity:\n- General: 100\n- Red Dot: 96\n- 2X Scope: 88\n- 4X Scope: 79\n- Sniper Scope: 62\n- Free Look: 82\n\nHUD & Fire Button Notes:\n- Primary Fire Button Size: 42% – 46%\n- Pointer Speed: Max (100%)\n- Drag Angle: Clean straight-up flick for mid-range M1887/Desert Eagle.\n`
        );
        const f2 = writeSeedConfigFile(
          'm1nx-headshot-drag-config.txt',
          `M1NX STORE — Drag Headshot Velocity Pack\n===========================================\nDevices: Universal Android (4GB – 8GB RAM)\nRecommended DPI: 540 - 620\n\nIn-Game Sensitivity:\n- General: 98\n- Red Dot: 92\n- 2X Scope: 84\n- 4X Scope: 74\n- Sniper Scope: 58\n- Free Look: 75\n\nNotes:\n- Keep touch delay set to Short.\n- Practice smooth J-curve drags in Training Ground for 10 mins.\n`
        );
        const f3 = writeSeedConfigFile(
          'm1nx-lowend-zero-lag-config.txt',
          `M1NX STORE — Low-End Device (2GB–4GB RAM)\n============================================\nRecommended DPI: Default or 480 max (avoid overheating)\nGraphics: Smooth + High FPS\n\nIn-Game Sensitivity:\n- General: 100\n- Red Dot: 99\n- 2X Scope: 92\n- 4X Scope: 85\n- Sniper Scope: 68\n- Free Look: 88\n`
        );
        const f4 = writeSeedConfigFile(
          'm1nx-highend-120hz-config.txt',
          `M1NX STORE — High-End 120Hz Tournament Config\n================================================\nDevices: Snapdragon 8 Gen series / iPhone ProMotion / ROG / iQOO\nRecommended DPI: 720 (Android) / High Refining Cursor (iOS)\n\nIn-Game Sensitivity:\n- General: 97\n- Red Dot: 94\n- 2X Scope: 86\n- 4X Scope: 78\n- Sniper Scope: 64\n- Free Look: 84\n`
        );

        await db.insert(sensitivityProducts).values([
          {
            slug: 'apex-one-tap-desert-eagle-m1887',
            name: 'Apex One-Tap — M1887 & Desert Eagle Calibration',
            category: 'One Tap Sensitivity',
            imageUrl: '/src/assets/images/sensitivity_pack_cover_1798516994455.jpg',
            description:
              'Tuned for crisp single-flick locks with Desert Eagle, M1887, and Woodpecker across 60Hz–120Hz panels. Includes fire button placement sheet and DPI scaling chart.',
            deviceCompatibility: 'Android (6GB–12GB) & iOS',
            dpiInfo: '680 – 760 DPI',
            generalSens: 100,
            redDotSens: 96,
            scope2xSens: 88,
            scope4xSens: 79,
            sniperScopeSens: 62,
            freeLookSens: 82,
            priceInr: 299,
            discountPercent: 20,
            status: 'Available',
            featured: true,
            bestSeller: true,
            downloadFileUrl: f1,
            downloadFileName: 'M1NX-Apex-OneTap-Pack.txt',
            downloadContentType: 'text/plain',
          },
          {
            slug: 'drag-headshot-velocity-universal',
            name: 'Velocity Drag Headshot — AR & SMG Control',
            category: 'Drag Headshot Sensitivity',
            imageUrl: '/src/assets/images/sensitivity_pack_cover_1798516994455.jpg',
            description:
              'Balanced vertical recoil control designed for MP40, UMP, and SCAR spray drags with minimal chest lock. Download includes touch-response tuning checklist.',
            deviceCompatibility: 'All Android Smartphones',
            dpiInfo: '540 – 620 DPI',
            generalSens: 98,
            redDotSens: 92,
            scope2xSens: 84,
            scope4xSens: 74,
            sniperScopeSens: 58,
            freeLookSens: 75,
            priceInr: 249,
            discountPercent: 15,
            status: 'Available',
            featured: true,
            bestSeller: true,
            downloadFileUrl: f2,
            downloadFileName: 'M1NX-Velocity-Drag-Pack.txt',
            downloadContentType: 'text/plain',
          },
          {
            slug: 'low-end-smooth-headshot-2gb-4gb',
            name: 'Zero-Lag Headshot Pack — 2GB to 4GB RAM',
            category: 'Low-End Device Sensitivity',
            imageUrl: '/src/assets/images/sensitivity_pack_cover_1798516994455.jpg',
            description:
              'Built specifically for budget 60Hz displays and older chipsets. High base sensitivity compensates for lower touch sampling rates without pushing unsafe DPI values.',
            deviceCompatibility: '2GB / 3GB / 4GB RAM Android',
            dpiInfo: 'Default – 480 DPI',
            generalSens: 100,
            redDotSens: 99,
            scope2xSens: 92,
            scope4xSens: 85,
            sniperScopeSens: 68,
            freeLookSens: 88,
            priceInr: 149,
            discountPercent: 10,
            status: 'Available',
            featured: true,
            bestSeller: false,
            downloadFileUrl: f3,
            downloadFileName: 'M1NX-LowEnd-Headshot-Pack.txt',
            downloadContentType: 'text/plain',
          },
          {
            slug: 'flagship-120hz-tournament-suite',
            name: 'Flagship 120Hz Tournament Suite',
            category: 'High-End Device Sensitivity',
            imageUrl: '/src/assets/images/sensitivity_pack_cover_1798516994455.jpg',
            description:
              'Refined micro-aim precision tailored for iQOO Neo, ROG Phone, OnePlus, and iPhone ProMotion screens so fast swipes never overshoot the head hitbox.',
            deviceCompatibility: '90Hz / 120Hz Flagship Phones',
            dpiInfo: '720 DPI / iOS Cursor',
            generalSens: 97,
            redDotSens: 94,
            scope2xSens: 86,
            scope4xSens: 78,
            sniperScopeSens: 64,
            freeLookSens: 84,
            priceInr: 399,
            discountPercent: 25,
            status: 'Available',
            featured: false,
            bestSeller: true,
            downloadFileUrl: f4,
            downloadFileName: 'M1NX-120Hz-Tournament-Suite.txt',
            downloadContentType: 'text/plain',
          },
          {
            slug: 'ranked-headshot-custom-hud-guide',
            name: 'Custom Ranked Headshot + 3-Finger HUD',
            category: 'Headshot Sensitivity',
            imageUrl: '/src/assets/images/sensitivity_pack_cover_1798516994455.jpg',
            description:
              'Complete ranked climb sensitivity with 2X/4X scope ratios calibrated for Gloo Wall instant crouch combos and crisp mid-range tracking.',
            deviceCompatibility: 'Android & iOS Phones',
            dpiInfo: '600 DPI Recommended',
            generalSens: 99,
            redDotSens: 95,
            scope2xSens: 87,
            scope4xSens: 77,
            sniperScopeSens: 60,
            freeLookSens: 80,
            priceInr: 199,
            discountPercent: 0,
            status: 'Available',
            featured: false,
            bestSeller: false,
            downloadFileUrl: f2,
            downloadFileName: 'M1NX-Ranked-Headshot-HUD.txt',
            downloadContentType: 'text/plain',
          },
        ]).onConflictDoNothing();
      }

      const existingReviews = await db.select({ total: count() }).from(reviews);
      if ((existingReviews[0]?.total ?? 0) === 0) {
        await db.insert(reviews).values([
          {
            authorName: 'Rohan Verma',
            authorRole: 'FF ID Buyer · Pune',
            rating: 5,
            comment: 'Paid through UPI and uploaded the reference number. Verification took under 15 minutes and account handover matched every single screenshot listed.',
            productType: 'ff_account',
          },
          {
            authorName: 'Karthik Nair',
            authorRole: 'Tournament Player · Kochi',
            rating: 5,
            comment: 'The 120Hz Tournament Suite solved my overshoot issue on Desert Eagle completely. Download appeared straight inside My Orders after approval.',
            productType: 'sensitivity',
          },
          {
            authorName: 'Aman Sheikh',
            authorRole: 'Seller · Jaipur',
            rating: 5,
            comment: 'Submitted my Lv.72 ID through Sell Your ID with 6 screenshots. Tracked the status from Pending to Accepted cleanly without any hassle.',
            productType: 'ff_account',
          },
        ]);
      }
    } catch (error) {
      console.error('Database seeding check failed:', error);
      seedPromise = null;
    }
  })();

  return seedPromise;
}
