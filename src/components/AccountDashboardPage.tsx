import { useEffect, useState, type FormEvent } from 'react';
import { Download, LogOut, ShieldCheck } from 'lucide-react';
import { auth, authFetch, logOut } from '../lib/firebase';
import { formatInr } from '../utils/marketplace';
import type { CurrentUser, OrderRecord, SellerRequest, SensitivityProduct } from '../types/store';

interface PurchasedPack extends SensitivityProduct {
  orderCode: string;
  purchasedAt: string;
}

interface AccountDashboardPageProps {
  user: CurrentUser;
  initialTab?: string;
  onUserUpdated: (next: CurrentUser) => void;
  onTrackOrder: (orderCode: string) => void;
  onOpenAdmin: () => void;
  onSignedOut: () => void;
}

export function AccountDashboardPage({
  user,
  initialTab = 'orders',
  onUserUpdated,
  onTrackOrder,
  onOpenAdmin,
  onSignedOut,
}: AccountDashboardPageProps) {
  const [tab, setTab] = useState<'orders' | 'packs' | 'requests' | 'profile'>(
    initialTab === 'packs' || initialTab === 'requests' || initialTab === 'profile' ? initialTab : 'orders'
  );
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [packs, setPacks] = useState<PurchasedPack[]>([]);
  const [requests, setRequests] = useState<SellerRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      authFetch('/api/my/orders').then((r) => r.json()),
      authFetch('/api/my/sensitivity-packs').then((r) => r.json()),
      authFetch('/api/my/seller-requests').then((r) => r.json()),
    ])
      .then(([ordData, packData, reqData]) => {
        if (!active) return;
        setOrders(ordData.orders || []);
        setPacks(packData.packs || []);
        setRequests(reqData.requests || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load dashboard data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user.uid]);

  const handleDownloadPack = async (pack: PurchasedPack) => {
    setError('');
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Please sign in again.');
      const res = await fetch(`/api/sensitivity/${pack.id}/download`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Download failed.');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = pack.downloadFileName || 'm1nx-sensitivity-pack.txt';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download pack.');
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const res = await authFetch('/api/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name: name.trim(), phone: phone.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed.');
      onUserUpdated(data.user);
      setNotice('Profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logOut();
    onSignedOut();
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 pb-6 border-b border-white/10">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">My Account</h1>
          <p className="text-sm text-zinc-400 mt-1">{user.email}</p>
        </div>
        <div className="flex items-center gap-3">
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 hover:bg-cyan-500/25 text-xs font-semibold"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Admin Dashboard</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-zinc-200 text-xs font-semibold"
          >
            <LogOut className="w-4 h-4" />
            <span>Log Out</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-8">
        {[
          { key: 'orders', label: `My Orders (${orders.length})` },
          { key: 'packs', label: `My Sensitivity Packs (${packs.length})` },
          { key: 'requests', label: `My Selling Requests (${requests.length})` },
          { key: 'profile', label: 'Profile & Settings' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key as typeof tab)}
            className={`px-4 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors border ${
              tab === item.key
                ? 'bg-violet-600 border-violet-500 text-white'
                : 'bg-[#111116] border-white/10 text-zinc-300 hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="mb-6 rounded-lg px-4 py-3 bg-red-500/10 border border-red-500/30 text-sm text-red-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="mb-6 rounded-lg px-4 py-3 bg-cyan-500/10 border border-cyan-400/30 text-sm text-cyan-200">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="h-64 rounded-xl skeleton-shimmer" />
      ) : tab === 'orders' ? (
        orders.length === 0 ? (
          <div className="rounded-xl p-12 bg-[#111116] border border-white/10 text-center text-sm text-zinc-400">
            You have not placed any orders yet.
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((ord) => (
              <div key={ord.id} className="rounded-xl p-5 bg-[#111116] border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="font-mono-tabular font-semibold text-white">{ord.orderCode}</span>
                    <span className="text-cyan-300">{ord.orderStatus}</span>
                    <span className="text-zinc-400">Payment: {ord.paymentStatus}</span>
                  </div>
                  <p className="text-sm font-medium text-white">{ord.productTitle}</p>
                  {ord.deliveryInfo && (
                    <div className="mt-2 p-3 rounded-lg bg-cyan-500/10 border border-cyan-400/30 text-xs text-cyan-100 whitespace-pre-line">
                      <strong className="block text-cyan-300 mb-1">Delivery Details</strong>
                      {ord.deliveryInfo}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="font-mono-tabular text-base font-semibold text-white">
                    {formatInr(ord.amountInr)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onTrackOrder(ord.orderCode)}
                    className="px-3.5 py-2 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/15 text-white"
                  >
                    Track
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : tab === 'packs' ? (
        packs.length === 0 ? (
          <div className="rounded-xl p-12 bg-[#111116] border border-white/10 text-center text-sm text-zinc-400">
            No verified sensitivity packs unlocked yet. Downloads appear here after payment verification.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {packs.map((pack) => (
              <div key={`${pack.id}-${pack.orderCode}`} className="rounded-xl p-6 bg-[#111116] border border-white/10 space-y-4">
                <div>
                  <p className="text-xs text-cyan-300 font-mono-tabular">{pack.orderCode}</p>
                  <h3 className="font-display text-lg font-semibold text-white mt-1">{pack.name}</h3>
                  <p className="text-xs text-zinc-400 mt-1">{pack.deviceCompatibility} · {pack.dpiInfo}</p>
                </div>
                <div className="grid grid-cols-3 gap-2 text-xs font-mono-tabular text-center">
                  <div className="p-2 rounded bg-[#16161f]">GEN: {pack.generalSens}</div>
                  <div className="p-2 rounded bg-[#16161f]">RD: {pack.redDotSens}</div>
                  <div className="p-2 rounded bg-[#16161f]">2X: {pack.scope2xSens}</div>
                  <div className="p-2 rounded bg-[#16161f]">4X: {pack.scope4xSens}</div>
                  <div className="p-2 rounded bg-[#16161f]">SNP: {pack.sniperScopeSens}</div>
                  <div className="p-2 rounded bg-[#16161f]">FL: {pack.freeLookSens}</div>
                </div>
                {pack.hasDownloadFile && (
                  <button
                    type="button"
                    onClick={() => handleDownloadPack(pack)}
                    className="w-full py-2.5 px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-zinc-950 font-semibold text-xs inline-flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download File</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )
      ) : tab === 'requests' ? (
        requests.length === 0 ? (
          <div className="rounded-xl p-12 bg-[#111116] border border-white/10 text-center text-sm text-zinc-400">
            You have not submitted any FF ID selling requests yet.
          </div>
        ) : (
          <div className="space-y-4">
            {requests.map((req) => (
              <div key={req.id} className="rounded-xl p-5 bg-[#111116] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-mono-tabular font-semibold text-white">{req.requestCode}</span>
                    <span className="text-violet-300 font-semibold">{req.status}</span>
                  </div>
                  <p className="text-sm text-zinc-200 line-clamp-1">{req.description}</p>
                  {req.adminNotes && <p className="text-xs text-zinc-400">Admin note: {req.adminNotes}</p>}
                </div>
                <div className="text-sm font-mono-tabular text-white shrink-0">
                  Lv.{req.accountLevel} · {formatInr(req.expectedPriceInr)}
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <form onSubmit={handleSaveProfile} className="max-w-lg rounded-xl p-6 bg-[#111116] border border-white/10 space-y-4">
          <h2 className="font-display text-lg font-semibold text-white">Profile Settings</h2>
          <div>
            <label htmlFor="prof-name" className="block text-xs font-medium text-zinc-300 mb-1.5">Display Name</label>
            <input
              id="prof-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white"
            />
          </div>
          <div>
            <label htmlFor="prof-phone" className="block text-xs font-medium text-zinc-300 mb-1.5">WhatsApp Number</label>
            <input
              id="prof-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      )}
    </main>
  );
}
