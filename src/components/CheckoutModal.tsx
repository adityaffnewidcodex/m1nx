import { useState, type FormEvent } from 'react';
import { CheckCircle2, Copy, Upload, X } from 'lucide-react';
import { optionalAuthFetch } from '../lib/firebase';
import { uploadFileWithProgress } from '../utils/upload';
import {
  calculateDiscountedPrice,
  formatInr,
  validateEmailAddress,
  validateWhatsappNumber,
} from '../utils/marketplace';
import type { CurrentUser, FFAccount, SensitivityProduct, SiteSettings } from '../types/store';
import type { DiamondPack } from '../utils/diamonds';

export interface CheckoutTarget {
  type: 'ff_account' | 'sensitivity' | 'diamond';
  account?: FFAccount;
  sensitivity?: SensitivityProduct;
  diamond?: DiamondPack;
  playerUid?: string;
}

interface CheckoutModalProps {
  target: CheckoutTarget;
  settings: SiteSettings;
  user: CurrentUser | null;
  onClose: () => void;
  onOrderCreated: (orderCode: string) => void;
}

export function CheckoutModal({ target, settings, user, onClose, onOrderCreated }: CheckoutModalProps) {
  const title =
    target.type === 'ff_account'
      ? target.account!.title
      : target.type === 'sensitivity'
      ? target.sensitivity!.name
      : target.diamond!.bonusDiamonds > 0
      ? `FF ${target.diamond!.label} (+${target.diamond!.bonusDiamonds} Bonus)`
      : `FF ${target.diamond!.label}`;
  const productId =
    target.type === 'ff_account'
      ? target.account!.id
      : target.type === 'sensitivity'
      ? target.sensitivity!.id
      : target.diamond!.id;
  const amountInr =
    target.type === 'ff_account'
      ? target.account!.priceInr
      : target.type === 'sensitivity'
      ? calculateDiscountedPrice(target.sensitivity!.priceInr, target.sensitivity!.discountPercent)
      : target.diamond!.priceInr;

  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerWhatsapp, setCustomerWhatsapp] = useState(user?.phone || '');
  const [playerUid, setPlayerUid] = useState(target.playerUid || '');
  const [upiReference, setUpiReference] = useState('');
  const [notes, setNotes] = useState('');
  const [proofFilename, setProofFilename] = useState('');
  const [proofOriginalName, setProofOriginalName] = useState('');
  const [uploadPct, setUploadPct] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [createdCode, setCreatedCode] = useState('');
  const [failedQrUrl, setFailedQrUrl] = useState('');

  const autoQrUrl = `/api/payments/upi-qr?amount=${encodeURIComponent(String(amountInr))}&note=${encodeURIComponent(title.slice(0, 28))}`;
  const customQrUrl = settings.upiQrImageUrl?.trim() || '';
  const qrUrl = customQrUrl && customQrUrl !== failedQrUrl ? customQrUrl : autoQrUrl;

  const handleCopyUpi = () => {
    navigator.clipboard?.writeText(settings.upiId).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleProofChange = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setUploading(true);
    setUploadPct(0);
    try {
      const res = await uploadFileWithProgress('/api/uploads/proof', file, setUploadPct, false);
      setProofFilename(res.filename || '');
      setProofOriginalName(res.originalName || file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Screenshot upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (customerName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!validateEmailAddress(customerEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!validateWhatsappNumber(customerWhatsapp)) {
      setError('Please enter a valid WhatsApp number (10–15 digits).');
      return;
    }
    if (target.type === 'diamond') {
      const cleanedUid = playerUid.replace(/\D/g, '');
      if (cleanedUid.length < 5 || cleanedUid.length > 15) {
        setError('Please enter a valid Free Fire Player UID (5–15 digits).');
        return;
      }
    }
    if (upiReference.trim().length < 6) {
      setError('Please enter your UPI transaction reference (UTR) number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await optionalAuthFetch('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          productType: target.type,
          productId,
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerWhatsapp: customerWhatsapp.trim(),
          playerUid: target.type === 'diamond' ? playerUid.replace(/\D/g, '') : undefined,
          paymentMethod: 'upi_manual',
          upiReference: upiReference.trim(),
          paymentProofFilename: proofFilename || undefined,
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not place order.');
      setCreatedCode(data.order.orderCode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Checkout"
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
    >
      <div className="relative w-full max-w-2xl rounded-2xl bg-[#111116] border border-white/15 shadow-2xl my-4 sm:my-6">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              {createdCode ? 'Order Submitted' : 'Manual UPI Checkout'}
            </h2>
            <p className="text-xs text-zinc-400 truncate max-w-md">{title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {createdCode ? (
          <div className="p-8 text-center space-y-5">
            <CheckCircle2 className="w-12 h-12 text-cyan-400 mx-auto" />
            <div className="space-y-1">
              <h3 className="font-display text-2xl font-bold text-white">Payment Pending Verification</h3>
              <p className="text-sm text-zinc-400 max-w-md mx-auto">
                Your order has been recorded. Our team will verify your UPI transaction reference before approving handover.
              </p>
            </div>
            <div className="inline-flex flex-col items-center px-6 py-4 rounded-xl bg-[#16161f] border border-white/10">
              <span className="text-xs text-zinc-400">Your Order ID</span>
              <span className="font-mono-tabular text-xl font-bold text-cyan-300 mt-1">
                {createdCode}
              </span>
            </div>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onOrderCreated(createdCode)}
                className="px-6 py-2.5 rounded-lg text-sm font-semibold bg-violet-600 hover:bg-violet-500 text-white"
              >
                Track Order Status
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-lg text-sm font-medium bg-white/5 hover:bg-white/10 border border-white/10 text-zinc-200"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            {error && (
              <div role="alert" className="rounded-lg px-4 py-3 bg-red-500/10 border border-red-500/30 text-sm text-red-300">
                {error}
              </div>
            )}

            {/* Payment QR Panel */}
            <div className="rounded-xl p-5 bg-[#16161f] border border-white/10 flex flex-col sm:flex-row items-center gap-5">
              <div className="bg-white p-2 rounded-lg shrink-0">
                <img
                  src={qrUrl}
                  alt="UPI Payment QR Code"
                  referrerPolicy="no-referrer"
                  onError={() => {
                    if (qrUrl !== autoQrUrl) {
                      setFailedQrUrl(qrUrl);
                    }
                  }}
                  className="w-36 h-36 object-contain"
                />
              </div>
              <div className="space-y-2.5 text-center sm:text-left flex-1 min-w-0">
                <p className="text-xs text-zinc-400">Amount Payable</p>
                <p className="font-mono-tabular text-2xl font-bold text-white">
                  {formatInr(amountInr)}
                </p>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                  <span className="font-mono-tabular text-xs text-cyan-300 break-all">
                    {settings.upiId}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyUpi}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/15 text-[11px] font-medium text-white"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Pay exactly {formatInr(amountInr)} to {settings.upiPayeeName}, then enter your UTR/reference number below. Orders are verified manually before delivery.
                </p>
              </div>
            </div>

            {target.type === 'diamond' && (
              <div>
                <label htmlFor="co-ff-uid" className="block text-xs font-medium text-cyan-300 mb-1.5">
                  Free Fire Player UID (India Server) *
                </label>
                <input
                  id="co-ff-uid"
                  required
                  inputMode="numeric"
                  placeholder="Enter your numeric Free Fire UID (e.g. 1234567890)"
                  value={playerUid}
                  onChange={(e) => setPlayerUid(e.target.value.replace(/\D/g, '').slice(0, 15))}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0c0c10] border border-cyan-400/40 text-sm font-mono-tabular text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="co-name" className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Full Name *
                </label>
                <input
                  id="co-name"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0c0c10] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
                />
              </div>
              <div>
                <label htmlFor="co-whatsapp" className="block text-xs font-medium text-zinc-300 mb-1.5">
                  WhatsApp Number *
                </label>
                <input
                  id="co-whatsapp"
                  required
                  placeholder="+91 9876543210"
                  value={customerWhatsapp}
                  onChange={(e) => setCustomerWhatsapp(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0c0c10] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="co-email" className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Email Address *
                </label>
                <input
                  id="co-email"
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0c0c10] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
                />
              </div>
              <div>
                <label htmlFor="co-utr" className="block text-xs font-medium text-zinc-300 mb-1.5">
                  UPI Reference / UTR Number *
                </label>
                <input
                  id="co-utr"
                  required
                  placeholder="e.g. 436281920411"
                  value={upiReference}
                  onChange={(e) => setUpiReference(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0c0c10] border border-white/10 text-sm font-mono-tabular text-white focus:outline-none focus:border-violet-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="co-proof" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Payment Screenshot (optional, JPG/PNG/WEBP)
              </label>
              <label
                htmlFor="co-proof"
                className="flex items-center justify-center gap-2 w-full py-3 px-4 rounded-lg border border-dashed border-white/20 hover:border-cyan-400/60 bg-[#0c0c10] text-xs text-zinc-300 cursor-pointer transition-colors"
              >
                <Upload className="w-4 h-4 text-cyan-400" />
                <span>{proofOriginalName || 'Upload payment screenshot'}</span>
              </label>
              <input
                id="co-proof"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => handleProofChange(e.target.files?.[0])}
                className="sr-only"
              />
              {uploading && (
                <div className="mt-2 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-cyan-400 transition-all" style={{ width: `${uploadPct}%` }} />
                </div>
              )}
            </div>

            <div>
              <label htmlFor="co-notes" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Additional Note (optional)
              </label>
              <textarea
                id="co-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Preferred handover time or device model..."
                className="w-full px-3.5 py-2 rounded-lg bg-[#0c0c10] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-lg text-sm font-medium text-zinc-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || uploading}
                className="px-6 py-2.5 rounded-lg text-sm font-semibold bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white transition-colors"
              >
                {submitting ? 'Submitting Order...' : 'Submit Payment Order'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
