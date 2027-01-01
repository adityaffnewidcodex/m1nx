import { useEffect, useState } from 'react';
import { ArrowLeft, MessageCircle, ShieldCheck, Video } from 'lucide-react';
import { MediaImage } from './MediaImage';
import { AccountCard } from './AccountCard';
import { formatInr, formatWhatsAppUrl } from '../utils/marketplace';
import type { FFAccount, SiteSettings } from '../types/store';

interface AccountDetailPageProps {
  idOrSlug: string;
  settings: SiteSettings;
  onBack: () => void;
  onSelectRelated: (account: FFAccount) => void;
  onBuyNow: (account: FFAccount) => void;
}

export function AccountDetailPage({
  idOrSlug,
  settings,
  onBack,
  onSelectRelated,
  onBuyNow,
}: AccountDetailPageProps) {
  const [account, setAccount] = useState<FFAccount | null>(null);
  const [related, setRelated] = useState<FFAccount[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showVideo, setShowVideo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setActiveIndex(0);
    setShowVideo(false);
    fetch(`/api/accounts/${encodeURIComponent(idOrSlug)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Account not found.');
        return data;
      })
      .then((data) => {
        if (!active) return;
        setAccount(data.account);
        setRelated(data.related || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load account details.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [idOrSlug]);

  if (loading) {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="h-[460px] rounded-2xl skeleton-shimmer" />
      </main>
    );
  }

  if (error || !account) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-white">Account Unavailable</h1>
        <p className="text-sm text-zinc-400">{error || 'This listing could not be found.'}</p>
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 rounded-lg text-sm font-semibold bg-violet-600 text-white"
        >
          Back to Marketplace
        </button>
      </main>
    );
  }

  const images = account.images.length > 0 ? account.images : [''];
  const isSold = account.status === 'Sold';

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to FF IDs</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left Gallery & Video */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rgb-frame-subtle">
            <div className="rgb-frame-subtle-inner overflow-hidden aspect-[4/3] bg-black">
              {showVideo && account.videoUrl ? (
                <video
                  src={account.videoUrl}
                  controls
                  className="w-full h-full object-contain bg-black"
                />
              ) : (
                <MediaImage
                  src={images[activeIndex]}
                  alt={`${account.title} screenshot ${activeIndex + 1}`}
                  fallbackLabel={account.title}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {images.map((img, idx) => (
              <button
                key={`${img}-${idx}`}
                type="button"
                onClick={() => {
                  setShowVideo(false);
                  setActiveIndex(idx);
                }}
                aria-label={`View image ${idx + 1}`}
                className={`w-20 h-16 rounded-lg overflow-hidden border transition-colors ${
                  !showVideo && activeIndex === idx
                    ? 'border-cyan-400'
                    : 'border-white/10 hover:border-white/30'
                }`}
              >
                <MediaImage
                  src={img}
                  alt={`Thumbnail ${idx + 1}`}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}

            {account.videoUrl && (
              <button
                type="button"
                onClick={() => setShowVideo(true)}
                className={`w-24 h-16 rounded-lg border flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors ${
                  showVideo
                    ? 'border-violet-500 bg-violet-500/20 text-white'
                    : 'border-white/10 bg-[#111116] text-zinc-300 hover:border-white/30'
                }`}
              >
                <Video className="w-4 h-4 text-cyan-300" />
                <span>Video</span>
              </button>
            )}
          </div>

          {/* Description & Rare Items */}
          <div className="rounded-xl p-6 bg-[#111116] border border-white/10 space-y-5 mt-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-white mb-2">Account Overview</h2>
              <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-line">
                {account.description}
              </p>
            </div>
            {account.rareItems && (
              <div className="pt-4 border-t border-white/10">
                <h3 className="font-display text-base font-semibold text-white mb-2">Rare Items & Highlights</h3>
                <p className="text-sm text-cyan-200/90 leading-relaxed">{account.rareItems}</p>
              </div>
            )}
          </div>
        </div>

        {/* Right Sticky Purchase Module */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 rounded-xl p-6 bg-[#111116] border border-white/10 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">Login Method: {account.loginMethod}</span>
              <span className={isSold ? 'text-red-400 font-semibold' : 'text-cyan-300 font-semibold'}>
                {account.status}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
              {account.title}
            </h1>
          </div>

          <div className="flex items-baseline gap-3 pb-5 border-b border-white/10">
            <span className="font-mono-tabular text-3xl font-bold text-white">
              {formatInr(account.priceInr)}
            </span>
            {account.originalPriceInr && account.originalPriceInr > account.priceInr && (
              <span className="font-mono-tabular text-base text-zinc-500 line-through">
                {formatInr(account.originalPriceInr)}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="p-3.5 rounded-lg bg-[#16161f] border border-white/5">
              <p className="text-xs text-zinc-400">Account Level</p>
              <p className="font-mono-tabular text-lg font-semibold text-white mt-0.5">
                {account.accountLevel}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-[#16161f] border border-white/5">
              <p className="text-xs text-zinc-400">Characters</p>
              <p className="font-mono-tabular text-lg font-semibold text-white mt-0.5">
                {account.charactersCount}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-[#16161f] border border-white/5">
              <p className="text-xs text-zinc-400">Gun Skins</p>
              <p className="font-mono-tabular text-lg font-semibold text-white mt-0.5">
                {account.gunSkinsCount}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-[#16161f] border border-white/5">
              <p className="text-xs text-zinc-400">Bundles</p>
              <p className="font-mono-tabular text-lg font-semibold text-white mt-0.5">
                {account.bundlesCount}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-[#16161f] border border-cyan-500/20">
              <p className="text-xs text-cyan-300/80">Prime Level</p>
              <p className="font-mono-tabular text-lg font-semibold text-white mt-0.5">
                {(account.primeLevel ?? 0) > 0 ? `Prime ${account.primeLevel}` : 'None'}
              </p>
            </div>
            <div className="p-3.5 rounded-lg bg-[#16161f] border border-yellow-500/20">
              <p className="text-xs text-yellow-300/80">Account Age</p>
              <p className="font-mono-tabular text-lg font-semibold text-white mt-0.5">
                {account.yearsOld ? account.yearsOld : '—'}
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <button
              type="button"
              disabled={isSold}
              onClick={() => onBuyNow(account)}
              className="w-full py-3.5 px-5 rounded-lg text-sm font-semibold bg-violet-600 hover:bg-violet-500 disabled:bg-zinc-800 disabled:text-zinc-500 disabled:cursor-not-allowed text-white transition-colors"
            >
              {isSold ? 'Account Already Sold' : `Buy Now · ${formatInr(account.priceInr)}`}
            </button>
            <a
              href={formatWhatsAppUrl(
                settings.whatsappNumber,
                `Hi ${settings.siteName}, I have a question about "${account.title}" (${formatInr(account.priceInr)}).`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-3 px-5 rounded-lg text-sm font-medium bg-white/5 hover:bg-white/10 border border-white/15 text-white inline-flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-cyan-400" />
              <span>Contact Support</span>
            </a>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-zinc-400 pt-2">
            <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
            <span>
              Login credentials are never shown publicly. Handover is completed privately inside your verified order record.
            </span>
          </div>
        </aside>
      </div>

      {/* Related Accounts */}
      {related.length > 0 && (
        <section className="mt-16 pt-12 border-t border-white/10">
          <h2 className="font-display text-2xl font-bold text-white mb-6">Related FF Accounts</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {related.map((item) => (
              <AccountCard key={item.id} account={item} onSelect={onSelectRelated} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
