import { useState } from 'react';
import { CheckCircle2, Crown, Gem, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { DIAMOND_PACKS, type DiamondPack } from '../utils/diamonds';
import { formatInr } from '../utils/marketplace';

interface DiamondsPageProps {
  onBuyDiamond: (pack: DiamondPack, playerUid: string) => void;
}

export function DiamondsPage({ onBuyDiamond }: DiamondsPageProps) {
  const [playerUid, setPlayerUid] = useState('');
  const [uidError, setUidError] = useState('');
  const [filter, setFilter] = useState<'all' | 'topup' | 'membership'>('all');

  const visiblePacks = DIAMOND_PACKS.filter((p) => filter === 'all' || p.kind === filter);

  const handleSelectPack = (pack: DiamondPack) => {
    const cleaned = playerUid.replace(/\D/g, '').trim();
    if (cleaned.length > 0 && (cleaned.length < 5 || cleaned.length > 15)) {
      setUidError('Enter a valid Free Fire Player UID (5–15 digits) or leave blank to enter at checkout.');
      return;
    }
    setUidError('');
    onBuyDiamond(pack, cleaned);
  };

  return (
    <main className="max-w-[1440px] mx-auto px-3 sm:px-5 lg:px-6 pt-6 pb-14 space-y-6">
      {/* Header Banner */}
      <section className="portal-panel-gold rise-in">
        <div className="portal-panel-inner p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-cyan-300">
              <Gem className="w-4 h-4 text-cyan-400" />
              <span>Free Fire Diamond Top-Up</span>
            </div>
            <h1 className="font-display italic font-black text-3xl sm:text-4xl text-white uppercase leading-tight">
              Instant <span className="text-gold-display">Diamond Purchase</span>
            </h1>
            <p className="text-sm text-zinc-300 leading-relaxed">
              Top up your Free Fire India account safely using only your Player UID — no password required. Pay via UPI and get fast verified delivery.
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-xs font-semibold text-zinc-200">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>UID Only · No Login Needed</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                <span>Fast Manual Verification</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-cyan-400" />
                <span>100% Safe Indian Server</span>
              </span>
            </div>
          </div>

          {/* Player UID quick entry */}
          <div className="w-full lg:w-[340px] shrink-0 rounded-xl bg-[#120624]/90 border border-cyan-400/35 p-4 space-y-2.5">
            <label htmlFor="ff-uid-input" className="block text-xs font-bold uppercase tracking-wider text-cyan-300">
              Step 1 · Enter Free Fire UID
            </label>
            <input
              id="ff-uid-input"
              type="text"
              inputMode="numeric"
              placeholder="e.g. 1234567890"
              value={playerUid}
              onChange={(e) => {
                setPlayerUid(e.target.value.replace(/\D/g, '').slice(0, 15));
                if (uidError) setUidError('');
              }}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#090214] border border-purple-500/40 text-sm font-mono-tabular text-white placeholder:text-zinc-500 focus:outline-none focus:border-cyan-400"
            />
            {uidError ? (
              <p className="text-[11px] text-red-300">{uidError}</p>
            ) : (
              <p className="text-[11px] text-zinc-400">
                Open Free Fire → Profile → copy your numeric Player ID.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { key: 'all', label: 'All Packs' },
          { key: 'topup', label: 'Diamond Top-Ups' },
          { key: 'membership', label: 'Memberships' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key as 'all' | 'topup' | 'membership')}
            className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
              filter === tab.key
                ? 'btn-gold'
                : 'bg-[#16082c]/85 border border-purple-500/30 text-zinc-200 hover:text-white hover:border-cyan-400/50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Packs Grid */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {visiblePacks.map((pack) => {
          const isHighlighted = pack.tag === 'Popular' || pack.tag === 'Best Value';
          const savingsPct =
            pack.originalPriceInr > pack.priceInr
              ? Math.round(((pack.originalPriceInr - pack.priceInr) / pack.originalPriceInr) * 100)
              : 0;
          return (
            <div
              key={pack.id}
              className={isHighlighted ? 'portal-panel-gold' : 'portal-panel-cyan'}
            >
              <div className="portal-panel-inner rgb-sheen h-full p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-11 h-11 rounded-xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center shrink-0">
                      {pack.kind === 'membership' ? (
                        <Crown className="w-5 h-5 text-yellow-400" />
                      ) : (
                        <Gem className="w-5 h-5 text-cyan-300" />
                      )}
                    </div>
                    {pack.tag && (
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-extrabold uppercase tracking-wider ${
                          pack.tag === 'Best Value'
                            ? 'bg-yellow-400 text-[#12081e]'
                            : pack.tag === 'Popular'
                            ? 'bg-fuchsia-500/25 border border-fuchsia-400/50 text-fuchsia-200'
                            : 'bg-cyan-500/20 border border-cyan-400/40 text-cyan-200'
                        }`}
                      >
                        <Sparkles className="w-2.5 h-2.5" />
                        <span>{pack.tag}</span>
                      </span>
                    )}
                  </div>

                  <div>
                    <h2 className="font-display text-lg font-extrabold text-white leading-tight">
                      {pack.label}
                    </h2>
                    {pack.bonusDiamonds > 0 ? (
                      <p className="text-xs font-bold text-cyan-300 mt-0.5">
                        +{pack.bonusDiamonds} Bonus Diamonds
                      </p>
                    ) : (
                      <p className="text-xs font-bold text-yellow-300 mt-0.5">
                        Up to {pack.diamonds.toLocaleString('en-IN')} Diamonds value
                      </p>
                    )}
                    <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
                      {pack.subtitle}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 pt-3 border-t border-purple-500/25">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono-tabular text-2xl font-black text-white">
                        {formatInr(pack.priceInr)}
                      </span>
                      {pack.originalPriceInr > pack.priceInr && (
                        <span className="font-mono-tabular text-xs text-zinc-500 line-through">
                          {formatInr(pack.originalPriceInr)}
                        </span>
                      )}
                    </div>
                    {savingsPct > 0 && (
                      <span className="text-[11px] font-bold text-emerald-300">
                        {savingsPct}% OFF
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSelectPack(pack)}
                    className="w-full py-2.5 rounded-lg text-sm btn-gold flex items-center justify-center gap-1.5"
                  >
                    <Gem className="w-4 h-4" />
                    <span>Buy Now</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </section>
    </main>
  );
}
