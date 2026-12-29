import { useEffect, useState, type FormEvent } from 'react';
import { Check, Search, XCircle } from 'lucide-react';
import { ORDER_STATUS_SEQUENCE, formatInr, getOrderTimelineStep } from '../utils/marketplace';

interface TrackedOrder {
  orderCode: string;
  productType: string;
  productTitle: string;
  amountInr: number;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  createdAt: string;
  updatedAt: string;
}

export function TrackOrderPage({ initialCode = '' }: { initialCode?: string }) {
  const [code, setCode] = useState(initialCode);
  const [result, setResult] = useState<TrackedOrder | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const runLookup = async (orderCode: string) => {
    const trimmed = orderCode.trim();
    if (!trimmed) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await fetch(`/api/orders/track/${encodeURIComponent(trimmed)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Order not found.');
      setResult(data.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to track order.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      setCode(initialCode);
      void runLookup(initialCode);
    }
  }, [initialCode]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runLookup(code);
  };

  const stepIndex = result ? getOrderTimelineStep(result.orderStatus) : -2;

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <div className="mb-8 text-center space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">Track Your Order</h1>
        <p className="text-sm text-zinc-400">
          Enter your unique Order ID (e.g. M1NX-2026-XXXXX) to view live payment verification and fulfillment status.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3 mb-10">
        <label htmlFor="track-order-code" className="sr-only">Order ID</label>
        <input
          id="track-order-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="Enter Order ID (M1NX-2026-...)"
          className="flex-1 px-4 py-3 rounded-lg bg-[#111116] border border-white/15 text-sm font-mono-tabular text-white placeholder:text-zinc-500 focus:outline-none focus:border-cyan-400"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-lg text-sm font-semibold bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white whitespace-nowrap transition-colors"
        >
          <Search className="w-4 h-4" />
          <span>{loading ? 'Searching...' : 'Track Order'}</span>
        </button>
      </form>

      {error && (
        <div role="alert" className="rounded-xl p-5 bg-red-500/10 border border-red-500/30 text-sm text-red-300 text-center">
          {error}
        </div>
      )}

      {result && (
        <div className="rounded-2xl p-6 sm:p-8 bg-[#111116] border border-white/10 space-y-8">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-white/10">
            <div>
              <p className="text-xs text-zinc-400">Order Reference</p>
              <h2 className="font-mono-tabular text-2xl font-bold text-white mt-0.5">
                {result.orderCode}
              </h2>
              <p className="text-sm text-zinc-300 mt-2">{result.productTitle}</p>
            </div>
            <div className="sm:text-right">
              <p className="font-mono-tabular text-xl font-bold text-white">
                {formatInr(result.amountInr)}
              </p>
              <p className="text-xs text-zinc-400 mt-1">
                Payment: <span className={result.paymentStatus === 'Verified' ? 'text-cyan-300 font-semibold' : result.paymentStatus === 'Rejected' ? 'text-red-400 font-semibold' : 'text-amber-300 font-semibold'}>{result.paymentStatus}</span>
              </p>
            </div>
          </div>

          {result.orderStatus === 'Cancelled' ? (
            <div className="flex items-center gap-3 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
              <XCircle className="w-5 h-5 shrink-0" />
              <span>This order was cancelled. Please contact support with your Order ID if you need assistance.</span>
            </div>
          ) : (
            <div className="space-y-4">
              <h3 className="text-xs font-medium text-zinc-400">Order Timeline</h3>
              <ol className="grid grid-cols-1 sm:grid-cols-5 gap-4">
                {ORDER_STATUS_SEQUENCE.map((step, idx) => {
                  const done = idx <= stepIndex;
                  const current = idx === stepIndex;
                  return (
                    <li
                      key={step}
                      className={`p-3.5 rounded-lg border text-xs flex sm:flex-col items-center sm:items-start gap-3 ${
                        done
                          ? current
                            ? 'border-cyan-400 bg-cyan-500/10 text-white'
                            : 'border-violet-500/40 bg-violet-500/10 text-zinc-200'
                          : 'border-white/10 bg-[#0c0c10] text-zinc-500'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 font-mono-tabular text-[11px] font-semibold ${
                          done ? 'bg-cyan-400 text-zinc-950' : 'bg-white/10 text-zinc-400'
                        }`}
                      >
                        {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                      </span>
                      <span className="font-medium leading-snug">{step}</span>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          <p className="text-xs text-zinc-500 pt-2">
            Sign in to your customer account to view private delivery instructions or download verified sensitivity packs.
          </p>
        </div>
      )}
    </main>
  );
}
