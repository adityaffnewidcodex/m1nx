import { useState, type ClipboardEvent, type FormEvent } from 'react';
import { AlertTriangle, Upload } from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { uploadFileWithProgress } from '../../utils/upload';
import type { SiteSettings } from '../../types/store';

interface AdminSettingsTabProps {
  settings: SiteSettings;
  onSaved: (next: SiteSettings) => void;
}

export function AdminSettingsTab({ settings, onSaved }: AdminSettingsTabProps) {
  const [form, setForm] = useState<SiteSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<'logoUrl' | 'heroBannerUrl' | 'upiQrImageUrl' | null>(null);
  const [brokenQrUrl, setBrokenQrUrl] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const uploadField = async (field: 'logoUrl' | 'heroBannerUrl' | 'upiQrImageUrl', file: File | undefined) => {
    if (!file) return;
    setError('');
    setNotice('');
    setUploadingField(field);
    try {
      const res = await uploadFileWithProgress('/api/uploads/media', file, () => {}, true);
      if (res.url) {
        const nextUrl = res.url;
        setForm((prev) => ({ ...prev, [field]: nextUrl }));
        if (field === 'upiQrImageUrl') {
          setBrokenQrUrl('');
          setNotice('Payment QR image uploaded. Click "Save All Changes" to apply it live.');
        } else {
          setNotice('Image uploaded. Click "Save All Changes" to apply it live.');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploadingField(null);
    }
  };

  const handleQrPaste = (e: ClipboardEvent<HTMLElement>) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imageItem = items.find((item) => item.type.startsWith('image/'));
    if (!imageItem) return;
    const blob = imageItem.getAsFile();
    if (!blob) return;
    e.preventDefault();
    const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
    const file = new File([blob], `upi-qr-${Date.now()}.${ext}`, { type: blob.type || 'image/png' });
    void uploadField('upiQrImageUrl', file);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const res = await authFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save settings.');
      setForm(data.settings);
      setBrokenQrUrl('');
      onSaved(data.settings);
      setNotice('Website settings saved and applied live.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-8 max-w-4xl">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-xl font-bold text-white">Website Customization</h2>
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
        >
          {saving ? 'Saving...' : 'Save All Changes'}
        </button>
      </div>

      {error && <div role="alert" className="rounded-lg px-4 py-3 bg-red-500/10 border border-red-500/30 text-xs text-red-300">{error}</div>}
      {notice && <div className="rounded-lg px-4 py-3 bg-cyan-500/10 border border-cyan-400/30 text-xs text-cyan-200">{notice}</div>}

      {/* Brand & Visual Theme */}
      <section className="rounded-xl p-6 bg-[#111116] border border-white/10 space-y-4">
        <h3 className="font-display text-base font-semibold text-white">Branding & Theme</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Website Name</label>
            <input value={form.siteName} onChange={(e) => setForm({ ...form, siteName: e.target.value })} className="w-full px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Tagline</label>
            <input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="w-full px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-300">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.rgbEffectsEnabled} onChange={(e) => setForm({ ...form, rgbEffectsEnabled: e.target.checked })} />
            Enable RGB animated borders
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.announcementEnabled} onChange={(e) => setForm({ ...form, announcementEnabled: e.target.checked })} />
            Show Announcement Bar
          </label>
          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-white/5 border border-white/15 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Logo</span>
            <input type="file" accept="image/*" onChange={(e) => uploadField('logoUrl', e.target.files?.[0])} className="sr-only" />
          </label>
        </div>
        <input placeholder="Announcement bar text" value={form.announcementText} onChange={(e) => setForm({ ...form, announcementText: e.target.value })} className="w-full px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
      </section>

      {/* Hero & Offers */}
      <section className="rounded-xl p-6 bg-[#111116] border border-white/10 space-y-4">
        <h3 className="font-display text-base font-semibold text-white">Hero Banner & Homepage Sections</h3>
        <input placeholder="Hero headline" value={form.heroTitle} onChange={(e) => setForm({ ...form, heroTitle: e.target.value })} className="w-full px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
        <textarea rows={2} placeholder="Hero subtitle" value={form.heroSubtitle} onChange={(e) => setForm({ ...form, heroSubtitle: e.target.value })} className="w-full px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
        <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/5 border border-white/15 text-xs text-zinc-200 cursor-pointer">
          <Upload className="w-3.5 h-3.5" />
          <span>Upload Hero Banner Image</span>
          <input type="file" accept="image/*" onChange={(e) => uploadField('heroBannerUrl', e.target.files?.[0])} className="sr-only" />
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs text-zinc-300 pt-2">
          {[
            ['showFeaturedSection', 'Featured FF IDs'],
            ['showLatestSection', 'Latest Listings'],
            ['showSensitivitySection', 'Sensitivity Section'],
            ['showOffersSection', 'Special Offers Banner'],
            ['showReviewsSection', 'Customer Reviews'],
            ['showFaqSection', 'FAQ Accordion'],
          ].map(([key, label]) => (
            <label key={key} className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form[key as keyof SiteSettings])}
                onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <input placeholder="Special offer title" value={form.specialOfferTitle} onChange={(e) => setForm({ ...form, specialOfferTitle: e.target.value })} className="px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
          <input placeholder="Discount label" value={form.specialOfferDiscountLabel} onChange={(e) => setForm({ ...form, specialOfferDiscountLabel: e.target.value })} className="px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
        </div>
      </section>

      {/* Payments */}
      <section
        onPaste={handleQrPaste}
        className="rounded-xl p-6 bg-[#111116] border border-white/10 space-y-4"
      >
        <h3 className="font-display text-base font-semibold text-white">Payment Settings (UPI & QR Code)</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-zinc-400 mb-1">UPI ID</label>
            <input value={form.upiId} onChange={(e) => setForm({ ...form, upiId: e.target.value })} className="w-full px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm font-mono-tabular text-white" />
          </div>
          <div>
            <label className="block text-xs text-zinc-400 mb-1">Payee Name</label>
            <input value={form.upiPayeeName} onChange={(e) => setForm({ ...form, upiPayeeName: e.target.value })} className="w-full px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
          </div>
        </div>
        <div>
          <label className="block text-xs text-zinc-400 mb-1">
            Custom UPI QR Image URL (or paste/upload image below)
          </label>
          <input
            type="text"
            placeholder="Paste QR image URL (https://...) or leave empty for auto-generated QR"
            value={form.upiQrImageUrl || ''}
            onChange={(e) => {
              setForm({ ...form, upiQrImageUrl: e.target.value.trim() });
              setBrokenQrUrl('');
            }}
            className="w-full px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm font-mono-tabular text-white"
          />
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-1">
          <div className="bg-white p-2 rounded-lg shrink-0 w-fit">
            <img
              src={
                form.upiQrImageUrl && form.upiQrImageUrl !== brokenQrUrl
                  ? form.upiQrImageUrl
                  : `/api/payments/upi-qr?amount=100&note=${encodeURIComponent(form.siteName || 'M1NX STORE')}`
              }
              alt="UPI QR Preview"
              referrerPolicy="no-referrer"
              onError={() => {
                if (form.upiQrImageUrl) setBrokenQrUrl(form.upiQrImageUrl);
              }}
              className="w-28 h-28 object-contain"
            />
          </div>
          <div className="space-y-2.5 flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-cyan-500/10 border border-cyan-400/30 text-xs text-cyan-200 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {uploadingField === 'upiQrImageUrl'
                    ? 'Uploading QR...'
                    : form.upiQrImageUrl
                    ? 'Replace Custom UPI QR Image'
                    : 'Upload Custom UPI QR Image'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingField === 'upiQrImageUrl'}
                  onChange={(e) => uploadField('upiQrImageUrl', e.target.files?.[0])}
                  className="sr-only"
                />
              </label>
              {form.upiQrImageUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setForm({ ...form, upiQrImageUrl: '' });
                    setBrokenQrUrl('');
                  }}
                  className="text-xs text-zinc-400 hover:text-white"
                >
                  Use Auto-Generated QR Instead
                </button>
              )}
            </div>
            <p className="text-[11px] text-zinc-400">
              Tip: Upload a JPG/PNG QR image, paste a screenshot directly with Ctrl+V inside this box, or paste an image link above. Then click <strong className="text-zinc-200">Save All Changes</strong>.
            </p>
            {form.upiQrImageUrl && form.upiQrImageUrl === brokenQrUrl && (
              <p className="flex items-start gap-1.5 text-xs text-amber-300">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  Your saved QR image link could not be loaded (missing/404), so checkout is showing the auto-generated UPI QR code. Re-upload your QR image and click Save All Changes.
                </span>
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Support & Social Links */}
      <section className="rounded-xl p-6 bg-[#111116] border border-white/10 space-y-4">
        <h3 className="font-display text-base font-semibold text-white">Support, Contact & Social Links</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <input placeholder="WhatsApp number (+91...)" value={form.whatsappNumber} onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })} className="px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
          <input placeholder="Support Email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
          <input placeholder="WhatsApp Channel URL (https://whatsapp.com/channel/...)" value={form.whatsappChannelUrl || ''} onChange={(e) => setForm({ ...form, whatsappChannelUrl: e.target.value })} className="px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
          <input placeholder="Instagram URL" value={form.instagramUrl} onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })} className="px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
          <input placeholder="YouTube URL" value={form.youtubeUrl} onChange={(e) => setForm({ ...form, youtubeUrl: e.target.value })} className="px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
          <input placeholder="Discord URL" value={form.discordUrl} onChange={(e) => setForm({ ...form, discordUrl: e.target.value })} className="px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
        </div>
        <input placeholder="Support Hours" value={form.supportHours} onChange={(e) => setForm({ ...form, supportHours: e.target.value })} className="w-full px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
        <textarea rows={2} placeholder="Footer description" value={form.footerDescription} onChange={(e) => setForm({ ...form, footerDescription: e.target.value })} className="w-full px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
      </section>

      {/* Policies */}
      <section className="rounded-xl p-6 bg-[#111116] border border-white/10 space-y-4">
        <h3 className="font-display text-base font-semibold text-white">Terms & Privacy Policy</h3>
        <div>
          <label className="block text-xs text-zinc-400 mb-1">Terms & Conditions</label>
          <textarea rows={4} value={form.termsContent} onChange={(e) => setForm({ ...form, termsContent: e.target.value })} className="w-full px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
        </div>
        <div>
          <label className="block text-xs text-zinc-400 mb-1">Privacy Policy</label>
          <textarea rows={4} value={form.privacyContent} onChange={(e) => setForm({ ...form, privacyContent: e.target.value })} className="w-full px-3.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
        </div>
      </section>
    </form>
  );
}
