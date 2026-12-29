import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildUpiPaymentUri,
  calculateDiscountedPrice,
  createSlug,
  filterAndSortAccounts,
  formatInr,
  formatWhatsAppUrl,
  getOrderTimelineStep,
  isSafeExternalUrl,
  validateEmailAddress,
  validateWhatsappNumber,
} from './marketplace';

test('formatInr formats Indian currency without decimals', () => {
  assert.equal(formatInr(14999), '₹14,999');
  assert.equal(formatInr(-50), '₹0');
});

test('calculateDiscountedPrice applies clamped percentages accurately', () => {
  assert.equal(calculateDiscountedPrice(1000, 20), 800);
  assert.equal(calculateDiscountedPrice(499, 0), 499);
  assert.equal(calculateDiscountedPrice(500, 120), 25);
});

test('createSlug produces clean URL-safe identifiers', () => {
  assert.equal(createSlug('Sakura Season 1 Max Account!', 'a1'), 'sakura-season-1-max-account-a1');
});

test('buildUpiPaymentUri builds valid INR UPI deep link', () => {
  const uri = buildUpiPaymentUri({
    upiId: 'cotzff@upi',
    payeeName: 'COTZ FF STORE',
    amountInr: 2500,
    note: 'COTZ-2026-AB12',
  });
  assert.ok(uri.startsWith('upi://pay?'));
  assert.ok(uri.includes('pa=cotzff%40upi'));
  assert.ok(uri.includes('am=2500'));
  assert.ok(uri.includes('cu=INR'));
});

test('getOrderTimelineStep handles normal progression and cancelled orders', () => {
  assert.equal(getOrderTimelineStep('Order Received'), 0);
  assert.equal(getOrderTimelineStep('Payment Pending'), 1);
  assert.equal(getOrderTimelineStep('Completed'), 4);
  assert.equal(getOrderTimelineStep('Cancelled'), -1);
});

test('isSafeExternalUrl blocks javascript: and data: schemes', () => {
  assert.equal(isSafeExternalUrl('https://t.me/cotzffstore'), true);
  assert.equal(isSafeExternalUrl('/uploads/file.pdf'), true);
  assert.equal(isSafeExternalUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalUrl('data:text/html,<script>x</script>'), false);
  assert.equal(isSafeExternalUrl('//evil.example/x'), false);
});

test('formatWhatsAppUrl normalizes numbers and preserves safe URLs', () => {
  assert.equal(formatWhatsAppUrl('+91 98765-43210', 'Hi'), 'https://wa.me/919876543210?text=Hi');
  assert.equal(formatWhatsAppUrl('javascript:void(0)'), '#');
});

test('validation helpers verify emails and phone lengths', () => {
  assert.equal(validateEmailAddress('player@example.com'), true);
  assert.equal(validateEmailAddress('invalid-email'), false);
  assert.equal(validateWhatsappNumber('+91 9876543210'), true);
  assert.equal(validateWhatsappNumber('12345'), false);
});

test('filterAndSortAccounts filters by search, status, price and sorts cleanly', () => {
  const sample = [
    {
      title: 'Evo Draco AK Vault',
      description: 'Max level 78 account',
      rareItems: 'Draco AK Lv7',
      status: 'Available',
      priceInr: 12000,
      accountLevel: 78,
      featured: true,
      createdAt: '2026-12-01',
    },
    {
      title: 'Starter Rank ID',
      description: 'Clean guild starter',
      rareItems: 'MP40 skin',
      status: 'Sold',
      priceInr: 1800,
      accountLevel: 54,
      featured: false,
      createdAt: '2026-12-05',
    },
    {
      title: 'Grandmaster Collector ID',
      description: 'Old elite pass bundles',
      rareItems: 'Hip Hop, Sakura',
      status: 'Available',
      priceInr: 24000,
      accountLevel: 82,
      featured: false,
      createdAt: '2026-12-03',
    },
  ];

  const availableSorted = filterAndSortAccounts(sample, { status: 'Available', sort: 'price_desc' });
  assert.equal(availableSorted.length, 2);
  assert.equal(availableSorted[0].title, 'Grandmaster Collector ID');

  const searched = filterAndSortAccounts(sample, { search: 'draco' });
  assert.equal(searched.length, 1);
  assert.equal(searched[0].accountLevel, 78);
});
