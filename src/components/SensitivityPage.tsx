import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { SensitivityCard } from './SensitivityCard';
import { SENSITIVITY_CATEGORIES } from '../utils/marketplace';
import type { SensitivityProduct } from '../types/store';

interface SensitivityPageProps {
  products: SensitivityProduct[];
  loading: boolean;
  onSelect: (pack: SensitivityProduct) => void;
  onBuyNow?: (pack: SensitivityProduct) => void;
}

export function SensitivityPage({ products, loading, onSelect, onBuyNow }: SensitivityPageProps) {
  const [category, setCategory] = useState<string>('All');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (q) {
        const hay = `${p.name} ${p.category} ${p.deviceCompatibility} ${p.dpiInfo} ${p.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, category, search]);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-8">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
          Free Fire Sensitivity Store
        </h1>
        <p className="text-sm text-zinc-400 mt-2 max-w-2xl">
          Calibrated headshot, one-tap, drag, and device-specific sensitivity packs. Verified purchases unlock protected digital file downloads in your account.
        </p>
      </div>

      {/* Search + Category Buttons */}
      <div className="space-y-4 mb-8 pb-6 border-b border-white/10">
        <div className="relative max-w-lg">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <label htmlFor="sens-search" className="sr-only">Search sensitivity packs</label>
          <input
            id="sens-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by phone model, RAM, DPI, or style..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#111116] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {['All', ...SENSITIVITY_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all border ${
                category === cat
                  ? 'rgb-btn-cyan border-cyan-300/60 text-white'
                  : 'bg-[#11111a]/90 border-white/10 text-zinc-300 hover:border-cyan-400/50 hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[340px] rounded-xl skeleton-shimmer" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#111116] py-16 px-6 text-center space-y-3">
          <h2 className="font-display text-lg font-semibold text-white">No sensitivity packs in this filter</h2>
          <p className="text-sm text-zinc-400">Select All categories or broaden your search query.</p>
          <button
            type="button"
            onClick={() => {
              setCategory('All');
              setSearch('');
            }}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white"
          >
            Show All Packs
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((pack) => (
            <SensitivityCard key={pack.id} pack={pack} onSelect={onSelect} onBuyNow={onBuyNow} />
          ))}
        </div>
      )}
    </main>
  );
}
