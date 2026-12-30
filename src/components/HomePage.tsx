import { useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Crown,
  Gift,
  Gem,
  Headphones,
  MessageCircle,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  Repeat,
  Crosshair,
  ClipboardList,
  Zap,
  Sparkles,
} from 'lucide-react';
import { AccountCard } from './AccountCard';
import { SensitivityCard } from './SensitivityCard';
import { MediaImage } from './MediaImage';
import { formatInr, formatWhatsAppUrl, isSafeExternalUrl } from '../utils/marketplace';
import { DIAMOND_PACKS, type DiamondPack } from '../utils/diamonds';
import type { PageRoute } from './Navbar';
import type { FFAccount, ReviewItem, SensitivityProduct, SiteSettings } from '../types/store';

interface HomePageProps {
  settings: SiteSettings;
  accounts: FFAccount[];
  sensitivity: SensitivityProduct[];
  reviews: ReviewItem[];
  loading: boolean;
  onNavigate: (next: PageRoute) => void;
  onBuyAccount?: (account: FFAccount) => void;
  onBuySensitivity?: (pack: SensitivityProduct) => void;
  onBuyDiamond?: (pack: DiamondPack, playerUid: string) => void;
}

export function HomePage({
  settings,
  accounts,
  sensitivity,
  reviews,
  loading,
  onNavigate,
  onBuyAccount,
  onBuySensitivity,
  onBuyDiamond,
}: HomePageProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const featuredAccounts = accounts.filter((a) => a.featured && a.status === 'Available').slice(0, 3);
  const displayFeatured = featuredAccounts.length > 0 ? featuredAccounts : accounts.slice(0, 3);
  const featuredIds = new Set(displayFeatured.map((a) => a.id));
  const nonFeaturedLatest = accounts.filter((a) => !featuredIds.has(a.id)).slice(0, 3);
  const featuredSens = sensitivity.filter((s) => s.featured || s.bestSeller).slice(0, 3);
  const displaySens = featuredSens.length > 0 ? featuredSens : sensitivity.slice(0, 3);

  const mainCharMale = '/assets/aistudio/images_86d9b212.jpg';
  const mainCharFemale = '/assets/aistudio/images__1__551b05fb.jpg';

  const whatsappChannelHref = isSafeExternalUrl(settings.whatsappChannelUrl)
    ? settings.whatsappChannelUrl!
    : formatWhatsAppUrl(
        settings.whatsappNumber,
        `Hi ${settings.siteName}, please share your WhatsApp Channel link!`
      );

  const go = (target: PageRoute) => {
    onNavigate(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const categories: Array<{ label: string; icon: typeof ShoppingBag; target: PageRoute }> = [
    { label: 'FF ID Buy', icon: ShoppingBag, target: { page: 'accounts' } },
    { label: 'FF ID Sell', icon: Repeat, target: { page: 'sell' } },
    { label: 'FF Diamonds', icon: Gem, target: { page: 'diamonds' } },
    { label: 'Sensitivity Packs', icon: Crosshair, target: { page: 'sensitivity' } },
    { label: 'Track Order', icon: ClipboardList, target: { page: 'track' } },
    { label: '24x7 Support', icon: Headphones, target: { page: 'support' } },
    { label: 'Admin Panel', icon: Sparkles, target: { page: 'admin' } },
  ];

  const cardVariants: Array<'cyan' | 'purple' | 'gold'> = ['cyan', 'purple', 'gold'];

  return (
    <main className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 pt-4 pb-10 space-y-4 sm:space-y-5 overflow-x-clip">
      {/* =================================================================
          ROW 1: CATEGORIES SIDEBAR + EPIC PURPLE/GOLD HERO BANNER
          ================================================================= */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch rise-in">
        {/* Left Sidebar: Categories */}
        <aside className="lg:col-span-2 portal-panel-gold">
          <div className="portal-panel-inner h-full p-3 sm:p-4 flex flex-col">
            <h2 className="font-display text-sm sm:text-base font-extrabold text-yellow-300 flex items-center gap-2 pb-3 mb-2 border-b border-purple-500/35">
              <Crown className="w-4 h-4 fill-yellow-400 text-yellow-400 shrink-0" />
              <span>Categories</span>
            </h2>
            <nav aria-label="Categories" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1.5 flex-1">
              {categories.map((cat) => {
                const Icon = cat.icon;
                return (
                  <button
                    key={cat.label}
                    type="button"
                    onClick={() => go(cat.target)}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs sm:text-[13px] font-semibold text-zinc-100 hover:text-yellow-300 hover:bg-purple-600/25 border border-transparent hover:border-yellow-400/30 transition-all text-left whitespace-nowrap"
                  >
                    <Icon className="w-3.5 h-3.5 text-purple-300 shrink-0" />
                    <span className="truncate">{cat.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Right: Epic FF STORE Plasma Hero Banner */}
        <div className="lg:col-span-10 portal-panel">
          <div className="relative overflow-hidden rounded-[calc(1rem-1.5px)] hero-plasma min-h-[290px] sm:min-h-[325px] flex items-center justify-center px-5 py-8 sm:px-10">
            {/* Subtle background vault texture */}
            <MediaImage
              src={settings.heroBannerUrl}
              alt=""
              fallbackLabel=""
              className="absolute inset-0 w-full h-full object-cover opacity-28 mix-blend-screen pointer-events-none"
            />
            {/* Flanking main character renders (shown subtly on mobile corners, bold on md+) */}
            <div className="block absolute left-0 bottom-0 top-0 w-[40%] md:w-[30%] lg:w-[27%] pointer-events-none overflow-hidden">
              <MediaImage
                src={mainCharMale}
                alt="M1NX STORE main character"
                fallbackLabel=""
                className="w-full h-full object-cover object-[50%_14%] opacity-40 md:opacity-95 [mask-image:linear-gradient(to_right,black_55%,transparent_100%)]"
              />
              <div className="absolute inset-0 bg-gradient-to-tr from-amber-500/20 via-transparent to-purple-900/45" />
            </div>
            <div className="block absolute right-0 bottom-0 top-0 w-[40%] md:w-[30%] lg:w-[27%] pointer-events-none overflow-hidden">
              <MediaImage
                src={mainCharFemale}
                alt="M1NX STORE featured character"
                fallbackLabel=""
                className="w-full h-full object-cover object-[50%_8%] opacity-40 md:opacity-95 [mask-image:linear-gradient(to_left,black_55%,transparent_100%)]"
              />
              <div className="absolute inset-0 bg-gradient-to-tl from-cyan-500/18 via-transparent to-purple-900/45" />
            </div>

            {/* Fiery energy vignette */}
            <div className="absolute inset-0 bg-gradient-to-b from-[#170430]/35 via-transparent to-[#090214]/85 pointer-events-none" />

            {/* Center Brand Typography & CTA */}
            <div className="relative z-10 text-center max-w-xl mx-auto space-y-3 sm:space-y-4">
              <div className="inline-flex flex-col items-center">
                <Crown className="w-7 h-7 sm:w-9 sm:h-9 text-yellow-400 fill-yellow-400 drop-shadow-[0_0_16px_rgba(250,204,21,0.9)] -mb-1" aria-hidden="true" />
                <h1 className="font-display italic font-black text-4xl sm:text-5xl xl:text-[62px] tracking-tight leading-[0.98] uppercase">
                  <span className="text-white drop-shadow-[0_4px_18px_rgba(0,0,0,0.85)]">
                    {settings.siteName.split(' ')[0]}{' '}
                  </span>
                  <span className="text-gold-display">
                    {settings.siteName.split(' ').slice(1).join(' ') || 'STORE'}
                  </span>
                </h1>
              </div>

              <p className="font-display italic font-extrabold tracking-[0.22em] text-xs sm:text-sm md:text-base text-yellow-300 uppercase drop-shadow">
                Buy · Sell · Play Bigger
              </p>

              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11px] sm:text-xs font-semibold text-zinc-100">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-yellow-400" />
                  <span>100% Safe & Trusted</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                  <span>Instant Delivery</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Headphones className="w-3.5 h-3.5 text-yellow-400" />
                  <span>24x7 Support</span>
                </span>
              </div>

              <div className="pt-1 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => go({ page: 'accounts' })}
                  className="btn-gold inline-flex items-center gap-2 px-7 py-3 rounded-xl text-sm sm:text-base whitespace-nowrap"
                >
                  <span>Shop Now</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Floating White 24x7 Support Pill (Matches Reference Bottom-Right) */}
            <button
              type="button"
              onClick={() => go({ page: 'support' })}
              className="hidden sm:flex items-center gap-2.5 absolute bottom-4 right-4 z-10 px-3.5 py-2 rounded-xl bg-white/95 hover:bg-white text-[#12081e] shadow-[0_10px_28px_-6px_rgba(0,0,0,0.65)] transition-transform hover:-translate-y-0.5 text-left"
            >
              <span className="relative flex items-center justify-center w-8 h-8 rounded-full bg-emerald-500/15 text-emerald-600 shrink-0">
                <Headphones className="w-4 h-4" />
              </span>
              <span className="leading-tight pr-1">
                <span className="block text-xs font-extrabold text-[#12081e]">24x7</span>
                <span className="block text-[10px] font-semibold text-zinc-600">Customer Support</span>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 rgb-pulse" />
                  Online Now
                </span>
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* =================================================================
          ROW 2: WHATSAPP CHANNEL | FF ID BUY | FF SENSITIVITY PACKS
          ================================================================= */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch rise-in rise-delay-1">
        {/* Left: Join Our WhatsApp Channel */}
        <div className="lg:col-span-2 portal-panel-purple">
          <a
            href={whatsappChannelHref}
            target="_blank"
            rel="noopener noreferrer"
            className="portal-panel-inner rgb-sheen h-full p-4 flex flex-col items-center justify-center text-center gap-3 hover:bg-emerald-950/40 transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-full bg-emerald-500 flex items-center justify-center text-white shadow-[0_0_20px_-2px_rgba(16,185,129,0.85)] shrink-0">
                <MessageCircle className="w-5 h-5" />
              </span>
              <span className="font-display text-sm font-extrabold text-white text-left leading-tight">
                Join Our<br />WhatsApp<br />Channel
              </span>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-bold text-emerald-300 truncate max-w-[160px]">Official Channel</p>
              <p className="text-[11px] font-semibold text-zinc-200">Get Latest Deals!</p>
            </div>
          </a>
        </div>

        {/* Center-Left: FF ID Buy (3 compact cards) */}
        <div className="lg:col-span-5 portal-panel">
          <div className="portal-panel-inner h-full p-3.5 sm:p-4 flex flex-col">
            <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-purple-500/30">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-yellow-400" />
                <span>FF ID Buy</span>
              </h2>
              <button
                type="button"
                onClick={() => go({ page: 'accounts' })}
                className="text-xs font-semibold text-zinc-200 hover:text-yellow-300 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-52 rounded-xl skeleton-shimmer" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
                {displayFeatured.map((account, idx) => (
                  <AccountCard
                    key={account.id}
                    account={account}
                    variant={cardVariants[idx % cardVariants.length]}
                    compact
                    onSelect={(a) => go({ page: 'account-detail', idOrSlug: a.slug })}
                    onBuyNow={onBuyAccount}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Center-Right: FF Sensitivity Packs (3 compact cards) */}
        <div className="lg:col-span-5 portal-panel">
          <div className="portal-panel-inner h-full p-3.5 sm:p-4 flex flex-col">
            <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-purple-500/30">
              <h2 className="font-display text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
                <Settings className="w-4 h-4 text-yellow-400" />
                <span>FF Sensitivity Packs</span>
              </h2>
              <button
                type="button"
                onClick={() => go({ page: 'sensitivity' })}
                className="text-xs font-semibold text-zinc-200 hover:text-yellow-300 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-52 rounded-xl skeleton-shimmer" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
                {displaySens.map((pack) => (
                  <SensitivityCard
                    key={pack.id}
                    pack={pack}
                    compact
                    onSelect={(p) => go({ page: 'sensitivity-detail', idOrSlug: p.slug })}
                    onBuyNow={onBuySensitivity}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =================================================================
          FREE FIRE DIAMOND TOP-UP STRIP
          ================================================================= */}
      <section className="portal-panel-cyan rise-in rise-delay-2">
        <div className="portal-panel-inner p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-cyan-400/25">
            <h2 className="font-display text-base sm:text-lg font-extrabold text-white flex items-center gap-2">
              <Gem className="w-4 h-4 text-cyan-300" />
              <span>Free Fire Diamond Top-Up</span>
            </h2>
            <button
              type="button"
              onClick={() => go({ page: 'diamonds' })}
              className="text-xs font-semibold text-cyan-200 hover:text-yellow-300 inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>View All Packs</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3">
            {DIAMOND_PACKS.slice(0, 4).map((pack) => (
              <div
                key={pack.id}
                className="rounded-xl p-3 bg-[#110622]/90 border border-cyan-400/30 hover:border-yellow-400/60 transition-colors flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-display text-sm font-extrabold text-white leading-tight">
                      {pack.label}
                    </p>
                    {pack.bonusDiamonds > 0 && (
                      <p className="text-[11px] font-bold text-cyan-300">
                        +{pack.bonusDiamonds} Bonus
                      </p>
                    )}
                  </div>
                  <Gem className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-sm sm:text-base font-black text-yellow-300">
                    {formatInr(pack.priceInr)}
                  </span>
                  <button
                    type="button"
                    onClick={() => (onBuyDiamond ? onBuyDiamond(pack, '') : go({ page: 'diamonds' }))}
                    className="btn-gold px-3 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap"
                  >
                    Buy Now
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =================================================================
          ROW 3: TRUST STRIP + SELL YOUR FF ID GOLD RIBBON BANNER
          ================================================================= */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch rise-in rise-delay-2">
        {/* Left Trust Pills */}
        <div className="lg:col-span-5 portal-panel-purple">
          <div className="portal-panel-inner h-full px-4 py-4 grid grid-cols-3 gap-2 sm:gap-4 items-center">
            <div className="flex flex-col sm:flex-row items-center gap-2 text-center sm:text-left">
              <ShieldCheck className="w-6 h-6 text-yellow-400 shrink-0" />
              <p className="text-[11px] sm:text-xs font-bold text-white leading-tight">
                Trusted by<br className="hidden sm:inline" /> Players
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-2 text-center sm:text-left border-x border-purple-500/25 px-2">
              <Zap className="w-6 h-6 text-yellow-400 fill-yellow-400 shrink-0" />
              <p className="text-[11px] sm:text-xs font-bold text-white leading-tight">
                Fast Delivery<br className="hidden sm:inline" /> & Verification
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-2 text-center sm:text-left">
              <Gift className="w-6 h-6 text-yellow-400 shrink-0" />
              <p className="text-[11px] sm:text-xs font-bold text-white leading-tight">
                Exclusive Offers<br className="hidden sm:inline" /> & Discounts
              </p>
            </div>
          </div>
        </div>

        {/* Right: 24x7 Support + Gold Sell Your FF ID Banner */}
        <div className="lg:col-span-7 portal-panel-gold">
          <div className="portal-panel-inner h-full overflow-hidden flex flex-col sm:flex-row items-stretch">
            <button
              type="button"
              onClick={() => go({ page: 'support' })}
              className="px-5 py-4 flex items-center gap-3 hover:bg-purple-900/30 transition-colors shrink-0 text-left"
            >
              <Headphones className="w-7 h-7 text-yellow-400 shrink-0" />
              <div>
                <p className="text-xs sm:text-sm font-extrabold text-white leading-tight">24x7 Support</p>
                <p className="text-[11px] text-zinc-300">Always Here</p>
              </div>
            </button>

            <div className="relative flex-1 bg-gradient-to-r from-[#facc15] via-[#eab308] to-[#f59e0b] px-5 py-4 flex items-center justify-between gap-4 overflow-hidden">
              <div className="relative z-10 space-y-1.5">
                <p className="font-display italic font-black text-base sm:text-lg text-[#12081e] leading-none uppercase">
                  Sell Your FF ID<br />Get The Best Price!
                </p>
                <button
                  type="button"
                  onClick={() => go({ page: 'sell' })}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#12081e] hover:bg-[#230b42] text-yellow-300 text-xs font-bold transition-colors"
                >
                  <span>Sell Now</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="hidden sm:flex items-center gap-2 shrink-0 relative z-10">
                <div className="w-16 h-20 rounded-lg overflow-hidden border border-black/25 shadow-lg bg-[#16062e]">
                  <MediaImage
                    src={mainCharMale}
                    alt="Sell your Free Fire ID"
                    fallbackLabel="Sell ID"
                    className="w-full h-full object-cover object-[50%_14%]"
                  />
                </div>
                <div className="w-16 h-20 rounded-lg overflow-hidden border border-black/25 shadow-lg bg-[#16062e]">
                  <MediaImage
                    src={mainCharFemale}
                    alt="M1NX STORE main character"
                    fallbackLabel="M1NX"
                    className="w-full h-full object-cover object-[50%_8%]"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          BELOW-THE-FOLD: LATEST IDs, REVIEWS & FAQs
          ================================================================= */}
      {settings.showLatestSection && nonFeaturedLatest.length > 0 && (
        <section className="pt-6 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                Latest FF ID Listings
              </h2>
              <p className="text-xs sm:text-sm text-zinc-300/80">
                Freshly verified accounts ready for safe handover.
              </p>
            </div>
            <button
              type="button"
              onClick={() => go({ page: 'sell' })}
              className="text-xs sm:text-sm font-bold text-yellow-300 hover:text-yellow-200 transition-colors"
            >
              Have an ID to sell? Submit request →
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {nonFeaturedLatest.map((account, idx) => (
              <AccountCard
                key={`latest-${account.id}`}
                account={account}
                variant={cardVariants[idx % cardVariants.length]}
                onSelect={(a) => go({ page: 'account-detail', idOrSlug: a.slug })}
                onBuyNow={onBuyAccount}
              />
            ))}
          </div>
        </section>
      )}

      {settings.showReviewsSection && reviews.length > 0 && (
        <section className="pt-6 space-y-4">
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white">
            Customer Reviews
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {reviews.slice(0, 3).map((review) => (
              <div key={review.id} className="portal-panel-purple">
                <div className="portal-panel-inner p-5 h-full flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-1" aria-label={`${review.rating} out of 5 stars`}>
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star
                          key={idx}
                          className={`w-4 h-4 ${
                            idx < review.rating
                              ? 'text-yellow-400 fill-yellow-400'
                              : 'text-zinc-700'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-sm text-zinc-200 leading-relaxed">{review.comment}</p>
                  </div>
                  <div className="pt-3 border-t border-purple-500/25">
                    <p className="text-sm font-bold text-white">{review.authorName}</p>
                    <p className="text-xs text-yellow-300/85">{review.authorRole}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {settings.showFaqSection && settings.faqs.length > 0 && (
        <section className="pt-6 max-w-4xl mx-auto">
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white mb-4 text-center">
            Frequently Asked Questions
          </h2>
          <div className="portal-panel">
            <div className="portal-panel-inner divide-y divide-purple-500/25 px-5 sm:px-6">
              {settings.faqs.map((faq, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={idx}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="w-full py-4 flex items-center justify-between gap-4 text-left text-white hover:text-yellow-300 transition-colors"
                    >
                      <span className="font-semibold text-sm">{faq.question}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-yellow-400 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="pb-4 text-xs sm:text-sm text-zinc-300 leading-relaxed pr-6">
                        {faq.answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
