import { useEffect, useState } from 'react';
import { ArrowLeft, Download, Lock } from 'lucide-react';
import { MediaImage } from './MediaImage';
import { auth, optionalAuthFetch } from '../lib/firebase';
import { calculateDiscountedPrice, formatInr } from '../utils/marketplace';
import type { SensitivityProduct } from '../types/store';

interface SensitivityDetailPageProps {
  idOrSlug: string;
  onBack: () => void;
  onBuyNow: (pack: SensitivityProduct) => void;
  onOpenAuth: () => void;
}

export function SensitivityDetailPage({
  idOrSlug,
  onBack,
  onBuyNow,
  onOpenAuth,
}: SensitivityDetailPageProps) {
  const [product, setProduct] = useState<SensitivityProduct | null>(null);
  const [purchased, setPurchased] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    optionalAuthFetch(`/api/sensitivity/${encodeURIComponent(idOrSlug)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Pack not found.');
        return data;
      })
      .then((data) => {
        if (!active) return;
        setProduct(data.product);
        setPurchased(Boolean(data.purchased));
        setIsAdmin(Boolean(data.isAdmin));
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load sensitivity pack.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [idOrSlug]);

  const handleDownload = async () => {
    if (!product) return;
    setError('');
    setDownloading(true);
    try {
      await auth.authStateReady();
      if (!auth.currentUser) {
        onOpenAuth();
        return;
      }
      const token = await auth.currentUser.getIdToken();
      const res = await fetch(`/api/sensitivity/${product.id}/download`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Download locked.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = product.downloadFileName || 'm1nx-sensitivity-pack.txt';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Download failed.');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) {
    return (
      <main className="max-w-7xl mx-auto px-4 py-12">
        <div className="h-[420px] rounded-2xl skeleton-shimmer" />
      </main>
    );
  }

  if (!product) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-white">Pack Not Found</h1>
        <p className="text-sm text-zinc-400">{error}</p>
        <button type="button" onClick={onBack} className="px-5 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-semibold">
          Back to Sensitivity Store
        </button>
      </main>
    );
  }

  const finalPrice = calculateDiscountedPrice(product.priceInr, product.discountPercent);
  const available = product.status === 'Available';

  const scopes = [
    { label: 'General', value: product.generalSens },
    { label: 'Red Dot', value: product.redDotSens },
    { label: '2X Scope', value: product.scope2xSens },
    { label: '4X Scope', value: product.scope4xSens },
    { label: 'Sniper Scope', value: product.sniperScopeSens },
    { label: 'Free Look', value: product.freeLookSens },
  ];

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Sensitivity Store</span>
      </button>

      {error && (
        <div role="alert" className="mb-6 rounded-lg px-4 py-3 bg-red-500/10 border border-red-500/30 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div className="rgb-frame-subtle">
            <div className="rgb-frame-subtle-inner overflow-hidden aspect-[4/3]">
              <MediaImage
                src={product.imageUrl}
                alt={product.name}
                fallbackLabel={product.name}
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="rounded-xl p-6 bg-[#111116] border border-white/10 space-y-5">
            <h2 className="font-display text-lg font-semibold text-white">Calibration Matrix</h2>
            <p className="text-xs text-zinc-400">
              Preview configuration targets. The complete fire button guide, HUD notes, and downloadable PDF/TXT file unlock after payment verification.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-white/10 text-xs text-zinc-400">
                  <tr>
                    <th className="py-2.5 pr-4 font-medium">Setting</th>
                    <th className="py-2.5 text-right font-medium">Target Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {scopes.map((s) => (
                    <tr key={s.label}>
                      <td className="py-3 pr-4 text-zinc-200">{s.label}</td>
                      <td className="py-3 text-right font-mono-tabular font-semibold text-cyan-300">
                        {purchased || isAdmin ? s.value : 'Unlock on purchase'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <aside className="lg:col-span-5 lg:sticky lg:top-24 rounded-xl p-6 bg-[#111116] border border-white/10 space-y-6">
          <div className="space-y-2">
            <div className="text-xs text-zinc-400">
              {product.category} <span aria-hidden="true">·</span> {product.status}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
              {product.name}
            </h1>
          </div>

          <div className="flex items-baseline gap-3 pb-5 border-b border-white/10">
            <span className="font-mono-tabular text-3xl font-bold text-white">
              {formatInr(finalPrice)}
            </span>
            {product.discountPercent > 0 && (
              <>
                <span className="font-mono-tabular text-base text-zinc-500 line-through">
                  {formatInr(product.priceInr)}
                </span>
                <span className="text-xs font-semibold text-cyan-300">
                  {product.discountPercent}% Off
                </span>
              </>
            )}
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex justify-between gap-4 py-2 border-b border-white/5">
              <span className="text-zinc-400">Compatibility</span>
              <span className="text-white text-right font-medium">{product.deviceCompatibility}</span>
            </div>
            <div className="flex justify-between gap-4 py-2 border-b border-white/5">
              <span className="text-zinc-400">Recommended DPI</span>
              <span className="text-white font-mono-tabular text-right font-medium">{product.dpiInfo}</span>
            </div>
          </div>

          <p className="text-sm text-zinc-300 leading-relaxed">{product.description}</p>

          <div className="space-y-3 pt-2">
            {purchased && product.hasDownloadFile ? (
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownload}
                className="w-full py-3.5 px-5 rounded-lg text-sm font-semibold bg-cyan-500 hover:bg-cyan-400 text-zinc-950 inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>{downloading ? 'Preparing download...' : 'Download Sensitivity Pack'}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!available}
                onClick={() => onBuyNow(product)}
                className={`w-full py-3.5 px-5 rounded-lg text-sm font-bold transition-colors ${
                  available
                    ? 'btn-gold'
                    : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                }`}
              >
                {available ? `Buy Now · ${formatInr(finalPrice)}` : 'Out of Stock'}
              </button>
            )}

            {isAdmin && !purchased && product.hasDownloadFile && (
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownload}
                className="w-full py-2 px-4 rounded-lg text-xs font-semibold text-purple-200 hover:text-yellow-300 border border-purple-500/35 hover:border-yellow-400/50 bg-purple-950/30 inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{downloading ? 'Preparing download...' : 'Admin Preview: Download File'}</span>
              </button>
            )}

            {!purchased && (
              <div className="flex items-start gap-2.5 text-xs text-zinc-400 pt-1">
                <Lock className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />
                <span>
                  Digital files are restricted to verified buyers. Download unlocks in your account dashboard after payment approval.
                </span>
              </div>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}
