import { useState, type FormEvent } from 'react';
import { CheckCircle2, Search, Trash2, Upload, Video } from 'lucide-react';
import { optionalAuthFetch } from '../lib/firebase';
import { uploadFileWithProgress } from '../utils/upload';
import { formatInr, validateEmailAddress, validateWhatsappNumber } from '../utils/marketplace';
import type { CurrentUser } from '../types/store';

interface SellIdPageProps {
  user: CurrentUser | null;
}

interface TrackedRequest {
  requestCode: string;
  accountLevel: number;
  expectedPriceInr: number;
  status: string;
  adminNotes: string;
  createdAt: string;
}

export function SellIdPage({ user }: SellIdPageProps) {
  const [sellerName, setSellerName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [whatsapp, setWhatsapp] = useState(user?.phone || '');
  const [expectedPrice, setExpectedPrice] = useState('');
  const [accountLevel, setAccountLevel] = useState('');
  const [description, setDescription] = useState('');
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState('');
  const [uploadingPct, setUploadingPct] = useState<number | null>(null);
  const [uploadLabel, setUploadLabel] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdCode, setCreatedCode] = useState('');

  const [lookupCode, setLookupCode] = useState('');
  const [lookupResult, setLookupResult] = useState<TrackedRequest | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);

  const handleImageUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const remaining = Math.max(0, 10 - images.length);
    const chosen = Array.from(fileList).slice(0, remaining);
    if (chosen.length === 0) {
      setError('Maximum 10 images allowed per selling request.');
      return;
    }
    setError('');
    for (let i = 0; i < chosen.length; i++) {
      const file = chosen[i];
      setUploadLabel(`Uploading image ${i + 1} of ${chosen.length}...`);
      setUploadingPct(0);
      try {
        const res = await uploadFileWithProgress('/api/uploads/media', file, setUploadingPct);
        if (res.url) {
          setImages((prev) => [...prev, res.url!]);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Image upload failed.');
        break;
      }
    }
    setUploadingPct(null);
    setUploadLabel('');
  };

  const handleVideoUpload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 30 * 1024 * 1024) {
      setError('Video must be 30 MB or smaller.');
      return;
    }
    setError('');
    setUploadLabel('Uploading account video...');
    setUploadingPct(0);
    try {
      const res = await uploadFileWithProgress('/api/uploads/media', file, setUploadingPct);
      if (res.url) setVideoUrl(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video upload failed.');
    } finally {
      setUploadingPct(null);
      setUploadLabel('');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const priceNum = Number(expectedPrice);
    const levelNum = Number(accountLevel);
    if (sellerName.trim().length < 2) return setError('Please enter your name.');
    if (!validateEmailAddress(email)) return setError('Please enter a valid email address.');
    if (!validateWhatsappNumber(whatsapp)) return setError('Please enter a valid WhatsApp number.');
    if (!Number.isInteger(priceNum) || priceNum < 100) return setError('Expected price must be at least ₹100.');
    if (!Number.isInteger(levelNum) || levelNum < 1 || levelNum > 150) return setError('Please enter a valid account level (1–150).');
    if (description.trim().length < 15) return setError('Please describe your account (minimum 15 characters).');

    setSubmitting(true);
    try {
      const res = await optionalAuthFetch('/api/seller-requests', {
        method: 'POST',
        body: JSON.stringify({
          sellerName: sellerName.trim(),
          email: email.trim(),
          whatsapp: whatsapp.trim(),
          expectedPriceInr: priceNum,
          accountLevel: levelNum,
          description: description.trim(),
          additionalInfo: additionalInfo.trim(),
          images,
          videoUrl: videoUrl || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit request.');
      setCreatedCode(data.request.requestCode);
      setLookupCode(data.request.requestCode);
      setDescription('');
      setAdditionalInfo('');
      setImages([]);
      setVideoUrl('');
      setExpectedPrice('');
      setAccountLevel('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit selling request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (e: FormEvent) => {
    e.preventDefault();
    if (!lookupCode.trim()) return;
    setLookupError('');
    setLookupResult(null);
    setLookupLoading(true);
    try {
      const res = await fetch(`/api/seller-requests/track/${encodeURIComponent(lookupCode.trim())}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Request not found.');
      setLookupResult(data.request);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Lookup failed.');
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-10 max-w-2xl">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">Sell Your Free Fire ID</h1>
        <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
          Submit your account details and media for admin valuation. Never include your account login password in this public submission form.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8">
          {createdCode && (
            <div className="mb-6 rounded-xl p-6 bg-cyan-500/10 border border-cyan-400/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-cyan-400 shrink-0 mt-0.5" />
                <div>
                  <h2 className="font-display text-lg font-semibold text-white">Request Submitted</h2>
                  <p className="text-sm text-zinc-300 mt-0.5">
                    Your selling request is saved and awaiting admin review.
                  </p>
                </div>
              </div>
              <div className="px-4 py-2 rounded-lg bg-[#0d0d12] border border-white/10">
                <p className="text-[11px] text-zinc-400">Request ID</p>
                <p className="font-mono-tabular text-base font-bold text-cyan-300">{createdCode}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="rounded-xl p-6 sm:p-8 bg-[#111116] border border-white/10 space-y-6">
            {error && (
              <div role="alert" className="rounded-lg px-4 py-3 bg-red-500/10 border border-red-500/30 text-sm text-red-300">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="sell-name" className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Seller Name *
                </label>
                <input
                  id="sell-name"
                  required
                  value={sellerName}
                  onChange={(e) => setSellerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
                />
              </div>
              <div>
                <label htmlFor="sell-whatsapp" className="block text-xs font-medium text-zinc-300 mb-1.5">
                  WhatsApp Number *
                </label>
                <input
                  id="sell-whatsapp"
                  required
                  placeholder="+91 9876543210"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-1">
                <label htmlFor="sell-email" className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Email Address *
                </label>
                <input
                  id="sell-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
                />
              </div>
              <div>
                <label htmlFor="sell-price" className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Expected Price (₹) *
                </label>
                <input
                  id="sell-price"
                  type="number"
                  min={100}
                  required
                  placeholder="8500"
                  value={expectedPrice}
                  onChange={(e) => setExpectedPrice(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm font-mono-tabular text-white focus:outline-none focus:border-violet-500"
                />
              </div>
              <div>
                <label htmlFor="sell-level" className="block text-xs font-medium text-zinc-300 mb-1.5">
                  Account Level *
                </label>
                <input
                  id="sell-level"
                  type="number"
                  min={1}
                  max={150}
                  required
                  placeholder="72"
                  value={accountLevel}
                  onChange={(e) => setAccountLevel(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm font-mono-tabular text-white focus:outline-none focus:border-violet-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="sell-desc" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Account Description (gun skins, bundles, Evo levels) *
              </label>
              <textarea
                id="sell-desc"
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="List maxed Evo guns, rare bundles, character count, and bind type (Google/Facebook/VK)..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label htmlFor="sell-info" className="block text-xs font-medium text-zinc-300 mb-1.5">
                Additional Information (optional)
              </label>
              <textarea
                id="sell-info"
                rows={2}
                value={additionalInfo}
                onChange={(e) => setAdditionalInfo(e.target.value)}
                placeholder="Rare items, guild level, negotiable range..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
              />
            </div>

            {/* Media Uploads */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/10">
              <div>
                <p className="text-xs font-medium text-zinc-300 mb-2">
                  Screenshots ({images.length}/10 max)
                </p>
                <label
                  htmlFor="sell-images"
                  className="flex flex-col items-center justify-center gap-1.5 py-5 px-4 rounded-lg border border-dashed border-white/20 hover:border-violet-400/70 bg-[#0b0b10] text-xs text-zinc-300 cursor-pointer transition-colors"
                >
                  <Upload className="w-4 h-4 text-violet-400" />
                  <span>Select up to 10 images</span>
                </label>
                <input
                  id="sell-images"
                  type="file"
                  multiple
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => handleImageUpload(e.target.files)}
                  className="sr-only"
                />
              </div>

              <div>
                <p className="text-xs font-medium text-zinc-300 mb-2">
                  Optional Video (up to 30 MB)
                </p>
                <label
                  htmlFor="sell-video"
                  className="flex flex-col items-center justify-center gap-1.5 py-5 px-4 rounded-lg border border-dashed border-white/20 hover:border-cyan-400/70 bg-[#0b0b10] text-xs text-zinc-300 cursor-pointer transition-colors"
                >
                  <Video className="w-4 h-4 text-cyan-400" />
                  <span>{videoUrl ? 'Replace uploaded video' : 'Upload MP4 / WEBM / MOV'}</span>
                </label>
                <input
                  id="sell-video"
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  onChange={(e) => handleVideoUpload(e.target.files?.[0])}
                  className="sr-only"
                />
              </div>
            </div>

            {uploadingPct !== null && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-zinc-300">
                  <span>{uploadLabel}</span>
                  <span className="font-mono-tabular">{uploadingPct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-violet-500 to-cyan-400 transition-all" style={{ width: `${uploadingPct}%` }} />
                </div>
              </div>
            )}

            {images.length > 0 && (
              <div className="flex flex-wrap gap-2.5">
                {images.map((url, idx) => (
                  <div key={`${url}-${idx}`} className="relative w-20 h-16 rounded-lg overflow-hidden border border-white/15">
                    <img src={url} alt={`Uploaded screenshot ${idx + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label={`Remove image ${idx + 1}`}
                      className="absolute top-1 right-1 p-1 rounded bg-black/75 text-red-300 hover:text-white"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {videoUrl && (
              <div className="flex items-center justify-between px-4 py-2.5 rounded-lg bg-[#16161f] border border-white/10 text-xs text-cyan-300">
                <span>Account walkthrough video attached</span>
                <button type="button" onClick={() => setVideoUrl('')} className="text-red-400 hover:text-red-300">
                  Remove
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || uploadingPct !== null}
              className="w-full sm:w-auto px-8 py-3 rounded-lg text-sm font-semibold bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white transition-colors"
            >
              {submitting ? 'Submitting Request...' : 'Submit Selling Request'}
            </button>
          </form>
        </div>

        {/* Status Lookup Sidebar */}
        <aside className="lg:col-span-4 rounded-xl p-6 bg-[#111116] border border-white/10 space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">Check Request Status</h2>
            <p className="text-xs text-zinc-400 mt-1">
              Enter your Request ID (e.g. REQ-2026-XXXXX) to view review progress.
            </p>
          </div>
          <form onSubmit={handleTrack} className="flex gap-2">
            <label htmlFor="req-lookup" className="sr-only">Request ID</label>
            <input
              id="req-lookup"
              value={lookupCode}
              onChange={(e) => setLookupCode(e.target.value)}
              placeholder="REQ-2026-..."
              className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm font-mono-tabular text-white focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={lookupLoading}
              aria-label="Track seller request"
              className="px-4 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-zinc-950 font-semibold text-sm shrink-0"
            >
              <Search className="w-4 h-4" />
            </button>
          </form>

          {lookupError && <p className="text-xs text-red-400">{lookupError}</p>}

          {lookupResult && (
            <div className="p-4 rounded-lg bg-[#16161f] border border-white/10 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular font-semibold text-white">{lookupResult.requestCode}</span>
                <span className="text-xs font-semibold text-cyan-300">{lookupResult.status}</span>
              </div>
              <p className="text-xs text-zinc-400 tabular-nums">
                Lv.{lookupResult.accountLevel} · Expected {formatInr(lookupResult.expectedPriceInr)}
              </p>
              {lookupResult.adminNotes && (
                <p className="text-xs text-zinc-300 pt-2 border-t border-white/10">
                  Note: {lookupResult.adminNotes}
                </p>
              )}
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
