export const ORDER_STATUS_SEQUENCE = [
  'Order Received',
  'Payment Pending',
  'Payment Verified',
  'Processing',
  'Completed',
] as const;

export type OrderStatus = (typeof ORDER_STATUS_SEQUENCE)[number] | 'Cancelled';

export const SELLER_REQUEST_STATUSES = [
  'Pending',
  'Under Review',
  'Accepted',
  'Rejected',
  'Completed',
] as const;

export type SellerRequestStatus = (typeof SELLER_REQUEST_STATUSES)[number];

export const SENSITIVITY_CATEGORIES = [
  'Headshot Sensitivity',
  'One Tap Sensitivity',
  'Drag Headshot Sensitivity',
  'Device-Specific Sensitivity',
  'Low-End Device Sensitivity',
  'High-End Device Sensitivity',
  'Custom Sensitivity',
] as const;

export function formatInr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function calculateDiscountedPrice(priceInr: number, discountPercent: number): number {
  const base = Math.max(0, Number.isFinite(priceInr) ? priceInr : 0);
  const pct = Math.min(95, Math.max(0, Number.isFinite(discountPercent) ? discountPercent : 0));
  return Math.round(base * (1 - pct / 100));
}

export function createSlug(input: string, suffix = ''): string {
  const clean = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const base = clean || 'item';
  return suffix ? `${base}-${suffix}` : base;
}

export function generateReferenceCode(prefix: string, seed?: string): string {
  const year = new Date().getFullYear();
  const token =
    seed ??
    Math.random()
      .toString(36)
      .slice(2, 7)
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, 'X');
  return `${prefix}-${year}-${token}`;
}

export function buildUpiPaymentUri(params: {
  upiId: string;
  payeeName: string;
  amountInr: number;
  note: string;
}): string {
  const query = new URLSearchParams({
    pa: params.upiId.trim(),
    pn: params.payeeName.trim(),
    am: String(Math.max(1, Math.round(params.amountInr))),
    cu: 'INR',
    tn: params.note.trim().slice(0, 45),
  });
  return `upi://pay?${query.toString()}`;
}

export function getOrderTimelineStep(status: string): number {
  if (status === 'Cancelled') return -1;
  const idx = ORDER_STATUS_SEQUENCE.indexOf(status as (typeof ORDER_STATUS_SEQUENCE)[number]);
  return idx >= 0 ? idx : 0;
}

export function isSafeExternalUrl(raw: string | undefined | null): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

export function formatWhatsAppUrl(phoneOrUrl: string, text?: string): string {
  const trimmed = (phoneOrUrl || '').trim();
  if (!trimmed) return '#';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return isSafeExternalUrl(trimmed) ? trimmed : '#';
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return '#';
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return '#';
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${digits}${query}`;
}

export function validateEmailAddress(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validateWhatsappNumber(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export interface FilterAccountOptions {
  search?: string;
  status?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: 'latest' | 'price_asc' | 'price_desc' | 'level_desc' | 'featured';
}

export function filterAndSortAccounts<
  T extends {
    title: string;
    description: string;
    rareItems: string;
    status: string;
    priceInr: number;
    accountLevel: number;
    featured: boolean;
    createdAt?: string;
  },
>(items: T[], options: FilterAccountOptions): T[] {
  const q = (options.search || '').trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (options.status && options.status !== 'All' && item.status !== options.status) return false;
    if (typeof options.minPrice === 'number' && Number.isFinite(options.minPrice) && item.priceInr < options.minPrice) {
      return false;
    }
    if (typeof options.maxPrice === 'number' && Number.isFinite(options.maxPrice) && item.priceInr > options.maxPrice) {
      return false;
    }
    if (q) {
      const hay = `${item.title} ${item.description} ${item.rareItems}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  switch (options.sort) {
    case 'price_asc':
      sorted.sort((a, b) => a.priceInr - b.priceInr);
      break;
    case 'price_desc':
      sorted.sort((a, b) => b.priceInr - a.priceInr);
      break;
    case 'level_desc':
      sorted.sort((a, b) => b.accountLevel - a.accountLevel);
      break;
    case 'featured':
      sorted.sort((a, b) => Number(b.featured) - Number(a.featured) || b.priceInr - a.priceInr);
      break;
    default:
      sorted.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  }
  return sorted;
}
