import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { AccountCard } from './AccountCard';
import { filterAndSortAccounts } from '../utils/marketplace';
import type { FFAccount } from '../types/store';

interface MarketplacePageProps {
  accounts: FFAccount[];
  loading: boolean;
  onSelect: (account: FFAccount) => void;
  onOpenSell: () => void;
}

export function MarketplacePage({ accounts, loading, onSelect, onOpenSell }: MarketplacePageProps) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'All' | 'Available' | 'Sold'>('All');
  const [sort, setSort] = useState<'latest' | 'featured' | 'price_asc' | 'price_desc' | 'level_desc'>('featured');

  const filtered = useMemo(
    () => filterAndSortAccounts(accounts, { search, status, sort }),
    [accounts, search, status, sort]
  );

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">
            Free Fire Accounts Marketplace
          </h1>
          <p className="text-sm text-zinc-400 mt-2">
            Browse verified FF IDs with complete gun skin counts, levels, and clean ownership checks.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenSell}
          className="self-start md:self-auto px-5 py-2.5 rounded-lg text-sm font-semibold bg-white/10 hover:bg-white/15 border border-white/15 text-white whitespace-nowrap transition-colors"
        >
          Sell Your FF ID
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col lg:flex-row gap-4 mb-8 pb-6 border-b border-white/10">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <label htmlFor="ff-search" className="sr-only">Search Free Fire accounts</label>
          <input
            id="ff-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Evo gun, bundle, level, or login method..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[#111116] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 rounded-lg bg-[#111116] border border-white/10">
            {(['All', 'Available', 'Sold'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatus(tab)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-all ${
                  status === tab
                    ? 'rgb-btn text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <label htmlFor="ff-sort" className="sr-only">Sort accounts</label>
          <select
            id="ff-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="px-3.5 py-2.5 rounded-lg bg-[#111116] border border-white/10 text-sm text-zinc-200 focus:outline-none focus:border-violet-500"
          >
            <option value="featured">Sort: Featured</option>
            <option value="latest">Sort: Latest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="level_desc">Highest Level</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-[360px] rounded-xl skeleton-shimmer" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#111116] py-16 px-6 text-center space-y-3">
          <h2 className="font-display text-lg font-semibold text-white">No FF accounts matched your filters</h2>
          <p className="text-sm text-zinc-400">Try clearing your search term or switching availability status.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStatus('All');
            }}
            className="mt-2 px-4 py-2 rounded-lg text-xs font-semibold bg-violet-600 hover:bg-violet-500 text-white"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <p className="text-xs text-zinc-400 mb-5 tabular-nums">
            Showing {filtered.length} {filtered.length === 1 ? 'account' : 'accounts'}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((account) => (
              <AccountCard key={account.id} account={account} onSelect={onSelect} />
            ))}
          </div>
        </>
      )}
    </main>
  );
}
