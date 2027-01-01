import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').notNull().default(''),
  phone: text('phone').notNull().default(''),
  role: text('role').notNull().default('customer'), // 'customer' | 'admin'
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const ffAccounts = pgTable('ff_accounts', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  priceInr: integer('price_inr').notNull(),
  originalPriceInr: integer('original_price_inr'),
  images: jsonb('images').$type<string[]>().notNull().default([]),
  videoUrl: text('video_url'),
  accountLevel: integer('account_level').notNull().default(1),
  charactersCount: integer('characters_count').notNull().default(0),
  gunSkinsCount: integer('gun_skins_count').notNull().default(0),
  bundlesCount: integer('bundles_count').notNull().default(0),
  primeLevel: integer('prime_level').notNull().default(0),
  yearsOld: text('years_old').notNull().default(''),
  rareItems: text('rare_items').notNull().default(''),
  loginMethod: text('login_method').notNull().default('Google'),
  status: text('status').notNull().default('Available'), // 'Available' | 'Sold'
  featured: boolean('featured').notNull().default(false),
  bestSeller: boolean('best_seller').notNull().default(false),
  viewsCount: integer('views_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const sellerRequests = pgTable('seller_requests', {
  id: serial('id').primaryKey(),
  requestCode: text('request_code').notNull().unique(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  sellerName: text('seller_name').notNull(),
  email: text('email').notNull(),
  whatsapp: text('whatsapp').notNull(),
  expectedPriceInr: integer('expected_price_inr').notNull(),
  accountLevel: integer('account_level').notNull(),
  description: text('description').notNull(),
  additionalInfo: text('additional_info').notNull().default(''),
  images: jsonb('images').$type<string[]>().notNull().default([]),
  videoUrl: text('video_url'),
  status: text('status').notNull().default('Pending'), // 'Pending' | 'Under Review' | 'Accepted' | 'Rejected' | 'Completed'
  adminNotes: text('admin_notes').notNull().default(''),
  convertedAccountId: integer('converted_account_id').references(() => ffAccounts.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const sensitivityProducts = pgTable('sensitivity_products', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  imageUrl: text('image_url').notNull(),
  description: text('description').notNull(),
  deviceCompatibility: text('device_compatibility').notNull(),
  dpiInfo: text('dpi_info').notNull().default('Default'),
  generalSens: integer('general_sens').notNull().default(100),
  redDotSens: integer('red_dot_sens').notNull().default(95),
  scope2xSens: integer('scope_2x_sens').notNull().default(85),
  scope4xSens: integer('scope_4x_sens').notNull().default(75),
  sniperScopeSens: integer('sniper_scope_sens').notNull().default(60),
  freeLookSens: integer('free_look_sens').notNull().default(80),
  priceInr: integer('price_inr').notNull(),
  discountPercent: integer('discount_percent').notNull().default(0),
  status: text('status').notNull().default('Available'), // 'Available' | 'Out of Stock'
  featured: boolean('featured').notNull().default(false),
  bestSeller: boolean('best_seller').notNull().default(false),
  downloadFileUrl: text('download_file_url'),
  downloadFileName: text('download_file_name'),
  downloadContentType: text('download_content_type'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderCode: text('order_code').notNull().unique(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  customerName: text('customer_name').notNull(),
  customerEmail: text('customer_email').notNull(),
  customerWhatsapp: text('customer_whatsapp').notNull(),
  productType: text('product_type').notNull(), // 'ff_account' | 'sensitivity'
  productId: integer('product_id').notNull(),
  productTitle: text('product_title').notNull(),
  amountInr: integer('amount_inr').notNull(),
  paymentMethod: text('payment_method').notNull().default('upi_manual'), // 'upi_manual' | 'razorpay'
  paymentStatus: text('payment_status').notNull().default('Pending'), // 'Pending' | 'Verified' | 'Rejected' | 'Refunded'
  orderStatus: text('order_status').notNull().default('Payment Pending'), // 'Order Received' | 'Payment Pending' | 'Payment Verified' | 'Processing' | 'Completed' | 'Cancelled'
  upiReference: text('upi_reference').notNull().default(''),
  paymentProofUrl: text('payment_proof_url'),
  razorpayOrderId: text('razorpay_order_id'),
  razorpayPaymentId: text('razorpay_payment_id'),
  deliveryInfo: text('delivery_info').notNull().default(''),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const supportEnquiries = pgTable('support_enquiries', {
  id: serial('id').primaryKey(),
  ticketCode: text('ticket_code').notNull().unique(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  email: text('email').notNull(),
  whatsapp: text('whatsapp').notNull().default(''),
  orderCode: text('order_code').notNull().default(''),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  status: text('status').notNull().default('Open'), // 'Open' | 'Replied' | 'Closed'
  adminReply: text('admin_reply').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  authorName: text('author_name').notNull(),
  authorRole: text('author_role').notNull().default('Verified Buyer'),
  rating: integer('rating').notNull().default(5),
  comment: text('comment').notNull(),
  productType: text('product_type').notNull().default('ff_account'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const siteSettings = pgTable('site_settings', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: jsonb('value').$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const uploadedMedia = pgTable('uploaded_media', {
  id: serial('id').primaryKey(),
  filename: text('filename').notNull().unique(),
  kind: text('kind').notNull().default('public'), // 'public' | 'proof'
  contentType: text('content_type').notNull(),
  dataBase64: text('data_base64').notNull(),
  sizeBytes: integer('size_bytes').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
