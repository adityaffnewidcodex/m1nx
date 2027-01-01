import { Flame, Play } from 'lucide-react';
import { MediaImage } from './MediaImage';
import { formatInr } from '../utils/marketplace';
import type { FFAccount } from '../types/store';

interface AccountCardProps {
  account: FFAccount;
  onSelect: (account: FFAccount) => void;
  onBuyNow?: (account: FFAccount) => void;
  variant?: 'purple' | 'cyan' | 'gold';
  compact?: boolean;
}

export function AccountCard({
  account,
  onSelect,
  onBuyNow,
  variant,
  compact = false,
}: AccountCardProps) {
  const isSold = account.status === 'Sold';
  const cardVariant =
    variant || (account.featured && !isSold ? 'gold' : 'purple');
  const frameClass =
    cardVariant === 'gold'
      ? 'rgb-card-gold'
      : cardVariant === 'cyan'
      ? 'rgb-card-cyan'
      : '';

  return (
    <article className={`group rgb-card ${frameClass} flex flex-col h-full`}>
      <div className="rgb-card-inner rgb-sheen-group flex flex-col h-full relative">
        <button
          type="button"
          onClick={() => onSelect(account)}
          className="w-full text-left flex flex-col flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
        >
          <div className={`relative w-full overflow-hidden bg-[#16082c] ${compact ? 'aspect-[4/3]' : 'aspect-[4/3]'}`}>
            <MediaImage
              src={account.images[0]}
              alt={account.title}
              fallbackLabel={account.title}
              className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 ${
                isSold ? 'opacity-50 grayscale-[45%]' : ''
              }`}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#100520] via-transparent to-transparent pointer-events-none" />
            <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between text-[11px] font-semibold text-zinc-100">
              <span className="px-1.5 py-0.5 rounded bg-black/60 backdrop-blur-sm tabular-nums">
                Lv.{account.accountLevel}
              </span>
              <span className="inline-flex items-center gap-1">
                {account.videoUrl && (
                  <Play className="w-3 h-3 text-yellow-300 fill-yellow-300/50" aria-label="Has video" />
                )}
                <span className={isSold ? 'text-red-400' : 'text-emerald-300'}>
                  {account.status}
                </span>
              </span>
            </div>
          </div>

          <div className={`${compact ? 'p-3 pb-2' : 'p-4 pb-2.5'} flex flex-col flex-1 gap-1`}>
            <h3 className={`font-display ${compact ? 'text-[13px]' : 'text-[15px]'} font-bold text-white leading-snug line-clamp-1 group-hover:text-yellow-300 transition-colors inline-flex items-center gap-1`}>
              <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-500/80 shrink-0" aria-hidden="true" />
              <span className="truncate">{account.title}</span>
            </h3>
            <p className={`${compact ? 'text-[11px]' : 'text-xs'} text-zinc-300/90 tabular-nums truncate`}>
              Lv.{account.accountLevel} | {account.gunSkinsCount}+ Skins
              {(account.primeLevel ?? 0) > 0 ? ` | Prime ${account.primeLevel}` : ''}
              {account.yearsOld ? ` | ${account.yearsOld}` : ''}
            </p>
          </div>
        </button>

        <div className={`${compact ? 'px-2.5 pb-2.5 pt-1 flex flex-col gap-1.5' : 'px-4 pb-4 pt-2 flex items-center justify-between gap-2'}`}>
          <div className="flex flex-col leading-none min-w-0">
            <span className={`font-mono-tabular ${compact ? 'text-sm' : 'text-lg'} font-extrabold text-white`}>
              {formatInr(account.priceInr)}
            </span>
            {!compact && account.originalPriceInr && account.originalPriceInr > account.priceInr && (
              <span className="font-mono-tabular text-[11px] text-zinc-400 line-through mt-0.5">
                {formatInr(account.originalPriceInr)}
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={isSold}
            onClick={(e) => {
              e.stopPropagation();
              if (onBuyNow && !isSold) {
                onBuyNow(account);
              } else {
                onSelect(account);
              }
            }}
            className={`${
              isSold
                ? `bg-zinc-800 text-zinc-400 cursor-not-allowed ${compact ? 'w-full py-1.5 text-[11px]' : 'px-3 py-1.5 text-xs'} rounded-md font-bold`
                : `btn-gold ${compact ? 'w-full py-1.5 text-[11px]' : 'px-3.5 py-1.5 text-xs'} rounded-md whitespace-nowrap shrink-0`
            }`}
          >
            {isSold ? 'Sold' : 'Buy Now'}
          </button>
        </div>
      </div>
    </article>
  );
}
