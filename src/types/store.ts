export interface SiteSettings {
  siteName: string;
  tagline: string;
  logoUrl: string;
  faviconUrl: string;
  announcementEnabled: boolean;
  announcementText: string;
  rgbEffectsEnabled: boolean;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  heroTitle: string;
  heroSubtitle: string;
  heroBannerUrl: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  showFeaturedSection: boolean;
  showLatestSection: boolean;
  showSensitivitySection: boolean;
  showOffersSection: boolean;
  showReviewsSection: boolean;
  showFaqSection: boolean;
  specialOfferTitle: string;
  specialOfferSubtitle: string;
  specialOfferDiscountLabel: string;
  footerDescription: string;
  contactEmail: string;
  whatsappNumber: string;
  whatsappChannelUrl?: string;
  telegramUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  discordUrl: string;
  supportHours: string;
  upiId: string;
  upiPayeeName: string;
  upiQrImageUrl: string;
  razorpayEnabled: boolean;
  razorpayKeyId: string;
  termsContent: string;
  privacyContent: string;
  faqs: Array<{ question: string; answer: string }>;
}

export interface FFAccount {
  id: number;
  slug: string;
  title: string;
  description: string;
  priceInr: number;
  originalPriceInr: number | null;
  images: string[];
  videoUrl: string | null;
  accountLevel: number;
  charactersCount: number;
  gunSkinsCount: number;
  bundlesCount: number;
  primeLevel?: number;
  yearsOld?: string;
  rareItems: string;
  loginMethod: string;
  status: 'Available' | 'Sold';
  featured: boolean;
  bestSeller: boolean;
  viewsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SensitivityProduct {
  id: number;
  slug: string;
  name: string;
  category: string;
  imageUrl: string;
  description: string;
  deviceCompatibility: string;
  dpiInfo: string;
  generalSens: number;
  redDotSens: number;
  scope2xSens: number;
  scope4xSens: number;
  sniperScopeSens: number;
  freeLookSens: number;
  priceInr: number;
  discountPercent: number;
  status: 'Available' | 'Out of Stock';
  featured: boolean;
  bestSeller: boolean;
  hasDownloadFile?: boolean;
  downloadFileName?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SellerRequest {
  id: number;
  requestCode: string;
  userId: number | null;
  sellerName: string;
  email: string;
  whatsapp: string;
  expectedPriceInr: number;
  accountLevel: number;
  description: string;
  additionalInfo: string;
  images: string[];
  videoUrl: string | null;
  status: 'Pending' | 'Under Review' | 'Accepted' | 'Rejected' | 'Completed';
  adminNotes: string;
  convertedAccountId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderRecord {
  id: number;
  orderCode: string;
  userId: number | null;
  customerName: string;
  customerEmail: string;
  customerWhatsapp: string;
  productType: 'ff_account' | 'sensitivity' | 'diamond';
  productId: number;
  productTitle: string;
  amountInr: number;
  paymentMethod: 'upi_manual' | 'razorpay';
  paymentStatus: 'Pending' | 'Verified' | 'Rejected' | 'Refunded';
  orderStatus: 'Order Received' | 'Payment Pending' | 'Payment Verified' | 'Processing' | 'Completed' | 'Cancelled';
  upiReference: string;
  hasPaymentProof?: boolean;
  paymentProofUrl?: string | null;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  deliveryInfo: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupportEnquiry {
  id: number;
  ticketCode: string;
  userId: number | null;
  name: string;
  email: string;
  whatsapp: string;
  orderCode: string;
  subject: string;
  message: string;
  status: 'Open' | 'Replied' | 'Closed';
  adminReply: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewItem {
  id: number;
  authorName: string;
  authorRole: string;
  rating: number;
  comment: string;
  productType: string;
  createdAt: string;
}

export interface CurrentUser {
  id: number;
  uid: string;
  email: string;
  name: string;
  phone: string;
  role: 'customer' | 'admin';
}

export interface AdminOverviewStats {
  totalCustomers: number;
  totalFfAccounts: number;
  availableAccounts: number;
  soldAccounts: number;
  totalSensitivityPacks: number;
  totalOrders: number;
  pendingOrders: number;
  totalSellerRequests: number;
  pendingSellerRequests: number;
  verifiedRevenueInr: number;
  pendingRevenueInr: number;
  openEnquiries: number;
}
