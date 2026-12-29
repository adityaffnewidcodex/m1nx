import { MediaImage } from './MediaImage';
import { calculateDiscountedPrice, formatInr } from '../utils/marketplace';
import type { SensitivityProduct } from '../types/store';

interface SensitivityCardProps {
  pack: SensitivityProduct;
  onSelect: (pack: SensitivityProduct) => void;
  onBuyNow?: (pack: SensitivityProduct) => void;
  compact?: boolean;
}

export function SensitivityCard({ pack, onSelect, onBuyNow, compact = false }: SensitivityCardProps) {
  const finalPrice = calculateDiscountedPrice(pack.priceInr, pack.discountPercent);
  const available = pack.status === 'Available';

  return (
    <article className="group rgb-card flex flex-col h-full">
      <div className="rgb-card-inner rgb-sheen-group flex flex-col h-full relative">
        <button
          type="button"
          onClick={() => onSelect(pack)}
          className="w-full text-left flex flex-col flex-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400"
        >
          <div className={`relative w-full overflow-hidden bg-[#140728] aspect-[4/3]`}>
            <MediaImage
              src={pack.imageUrl}
              alt={pack.name}
              fallbackLabel={pack.name}
              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#100520] via-transparent to-transparent pointer-events-none" />
            {pack.discountPercent > 0 && available && (
              <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-yellow-400 text-[#12081e] text-[10px] font-black shadow">
                -{pack.discountPercent}%
              </span>
            )}
          </div>

          <div className={`${compact ? 'p-3 pb-2' : 'p-4 pb-2.5'} flex flex-col flex-1 gap-1`}>
            <h3 className={`font-display ${compact ? 'text-[13px]' : 'text-[15px]'} font-bold text-white leading-snug line-clamp-2 group-hover:text-yellow-300 transition-colors`}>
              {pack.name}
            </h3>
            {!compact && (
              <p className="text-xs text-zinc-300/85 truncate">
                {pack.category} · {pack.deviceCompatibility}
              </p>
            )}
          </div>
        </button>

        <div className={`${compact ? 'px-2.5 pb-2.5 pt-1 flex flex-col gap-1.5' : 'px-4 pb-4 pt-2 flex items-center justify-between gap-2'}`}>
          <div className="flex flex-col leading-none min-w-0">
            <span className={`font-mono-tabular ${compact ? 'text-sm' : 'text-lg'} font-extrabold text-white`}>
              {formatInr(finalPrice)}
            </span>
            {!compact && pack.discountPercent > 0 && (
              <span className="font-mono-tabular text-[11px] text-zinc-400 line-through mt-0.5">
                {formatInr(pack.priceInr)}
              </span>
            )}
          </div>
          <button
            type="button"
            disabled={!available}
            onClick={(e) => {
              e.stopPropagation();
              if (onBuyNow && available) {
                onBuyNow(pack);
              } else {
                onSelect(pack);
              }
            }}
            className={`${
              !available
                ? `bg-zinc-800 text-zinc-400 cursor-not-allowed ${compact ? 'w-full py-1.5 text-[11px]' : 'px-3 py-1.5 text-xs'} rounded-md font-bold`
                : `btn-gold ${compact ? 'w-full py-1.5 text-[11px]' : 'px-3.5 py-1.5 text-xs'} rounded-md whitespace-nowrap shrink-0`
            }`}
          >
            {available ? 'Buy Now' : 'Unavailable'}
          </button>
        </div>
      </div>
    </article>
  );
}
