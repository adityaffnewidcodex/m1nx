import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  ArrowRightLeft,
  BarChart3,
  Bell,
  Box,
  ChevronDown,
  ClipboardList,
  Crown,
  ExternalLink,
  Gift,
  Headphones,
  IndianRupee,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  PackagePlus,
  Repeat,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Tag,
  Trash2,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { auth, authFetch } from '../lib/firebase';
import { clearAdminSessionToken, getAdminSessionToken, setAdminSessionToken } from '../utils/adminSession';
import { DEFAULT_BRAND_LOGO } from './BrandMark';
import { AdminAccountsTab } from './admin/AdminAccountsTab';
import { AdminSensitivityTab } from './admin/AdminSensitivityTab';
import { AdminSettingsTab } from './admin/AdminSettingsTab';
import { MediaImage } from './MediaImage';
import { formatInr, formatWhatsAppUrl } from '../utils/marketplace';
import type {
  AdminOverviewStats,
  CurrentUser,
  FFAccount,
  OrderRecord,
  SellerRequest,
  SensitivityProduct,
  SiteSettings,
  SupportEnquiry,
} from '../types/store';

interface AdminDashboardPageProps {
  user: CurrentUser | null;
  passcodeAdmin: boolean;
  onPasscodeAdminChange: (unlocked: boolean) => void;
  settings: SiteSettings;
  onSettingsSaved: (next: SiteSettings) => void;
  onStorefrontChanged: () => void;
  onOpenAuth: () => void;
}

type AdminTab = 'overview' | 'accounts' | 'sensitivity' | 'orders' | 'requests' | 'enquiries' | 'settings';
type ChartRange = '7D' | '30D' | '90D';

export function AdminDashboardPage({
  user,
  passcodeAdmin,
  onPasscodeAdminChange,
  settings,
  onSettingsSaved,
  onStorefrontChanged,
}: AdminDashboardPageProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const sidebarOpenRef = useRef(sidebarOpen);
  sidebarOpenRef.current = sidebarOpen;

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const st = (event.state || {}) as Record<string, unknown>;
      if (sidebarOpenRef.current && st['m1nxMenu'] !== 'admin-sidebar') {
        setSidebarOpen(false);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const toggleSidebar = () => {
    if (sidebarOpen) {
      const st = (window.history.state || {}) as Record<string, unknown>;
      setSidebarOpen(false);
      if (st['m1nxMenu'] === 'admin-sidebar') window.history.back();
    } else {
      window.history.pushState(
        { ...(window.history.state || {}), m1nxMenu: 'admin-sidebar' },
        '',
        window.location.hash || '#/admin'
      );
      setSidebarOpen(true);
    }
  };
  const [chartRange, setChartRange] = useState<ChartRange>('7D');
  const [selectedPoint, setSelectedPoint] = useState<number | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const [stats, setStats] = useState<AdminOverviewStats | null>(null);
  const [accounts, setAccounts] = useState<FFAccount[]>([]);
  const [requests, setRequests] = useState<SellerRequest[]>([]);
  const [sensitivity, setSensitivity] = useState<SensitivityProduct[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [enquiries, setEnquiries] = useState<SupportEnquiry[]>([]);
  const [orderSearch, setOrderSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Passcode gate state
  const [statusLoading, setStatusLoading] = useState(true);
  const [passcodeConfigured, setPasscodeConfigured] = useState(true);
  const [managedByEnv, setManagedByEnv] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  // Change passcode state
  const [newPasscode, setNewPasscode] = useState('');
  const [passChangeMsg, setPassChangeMsg] = useState('');

  const isAuthorized = passcodeAdmin || user?.role === 'admin';
  const brandLogo = settings.logoUrl || DEFAULT_BRAND_LOGO;
  const heroCharLeft = '/assets/aistudio/images_86d9b212.jpg';
  const promoChar = '/assets/aistudio/images__1__551b05fb.jpg';

  useEffect(() => {
    let active = true;
    fetch('/api/admin/passcode/status')
      .then(async (r) => {
        const text = await r.text();
        let data: Record<string, any> = {};
        try {
          data = text ? (JSON.parse(text) as Record<string, any>) : {};
        } catch {
          const snippet = text.replace(/\s+/g, ' ').trim().slice(0, 140);
          throw new Error(`API HTTP ${r.status}${snippet ? `: ${snippet}` : ''}`);
        }
        if (!r.ok) {
          throw new Error(data.error || `API HTTP ${r.status}`);
        }
        return data;
      })
      .then((data) => {
        if (!active) return;
        setPasscodeConfigured(Boolean(data.configured));
        setManagedByEnv(Boolean(data.managedByEnv));
      })
      .catch((err) => {
        if (!active) return;
        setPasscodeConfigured(true);
        if (err instanceof Error && err.message) {
          setAuthError(err.message);
        }
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const loadAll = useCallback(async () => {
    if (!isAuthorized) return;
    setLoading(true);
    setError('');
    try {
      const [ovRes, accRes, reqRes, sensRes, ordRes, enqRes] = await Promise.all([
        authFetch('/api/admin/overview'),
        fetch('/api/accounts'),
        authFetch('/api/admin/seller-requests'),
        authFetch('/api/admin/sensitivity'),
        authFetch(`/api/admin/orders?search=${encodeURIComponent(orderSearch)}`),
        authFetch('/api/admin/enquiries'),
      ]);

      if (ovRes.status === 401) {
        clearAdminSessionToken();
        onPasscodeAdminChange(false);
        setAuthError('Admin session expired. Please enter your passcode again.');
        return;
      }

      const [ov, acc, req, sens, ord, enq] = await Promise.all([
        ovRes.json(),
        accRes.json(),
        reqRes.json(),
        sensRes.json(),
        ordRes.json(),
        enqRes.json(),
      ]);

      setStats(ov.stats || null);
      setAccounts(acc.accounts || []);
      setRequests(req.requests || []);
      setSensitivity(sens.products || []);
      setOrders(ord.orders || []);
      setEnquiries(enq.enquiries || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin data.');
    } finally {
      setLoading(false);
    }
  }, [isAuthorized, orderSearch, onPasscodeAdminChange]);

  useEffect(() => {
    if (isAuthorized) {
      void loadAll();
    }
  }, [isAuthorized, loadAll]);

  const readJsonSafe = async (res: Response): Promise<Record<string, any>> => {
    const text = await res.text();
    try {
      return text ? (JSON.parse(text) as Record<string, any>) : {};
    } catch {
      const snippet = text.replace(/\s+/g, ' ').trim().slice(0, 160);
      throw new Error(
        `API HTTP ${res.status}${snippet ? `: ${snippet}` : ' — Server returned a non-JSON response.'}`
      );
    }
  };

  const handlePasscodeSetup = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (passcodeInput.trim().length < 6) {
      setAuthError('Passcode must be at least 6 characters.');
      return;
    }
    if (passcodeInput.trim() !== confirmPasscode.trim()) {
      setAuthError('Passcodes do not match.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch('/api/admin/passcode/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = await readJsonSafe(res);
      if (!res.ok) throw new Error(data.error || 'Could not configure passcode.');
      setAdminSessionToken(data.token);
      setPasscodeConfigured(true);
      setPasscodeInput('');
      setConfirmPasscode('');
      onPasscodeAdminChange(true);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handlePasscodeLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (!passcodeInput.trim()) {
      setAuthError('Please enter your admin passcode.');
      return;
    }
    setAuthBusy(true);
    try {
      const res = await fetch('/api/admin/passcode/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = await readJsonSafe(res);
      if (!res.ok) throw new Error(data.error || 'Incorrect passcode.');
      setAdminSessionToken(data.token);
      setPasscodeInput('');
      onPasscodeAdminChange(true);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unlock failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLockAdmin = async () => {
    const token = getAdminSessionToken();
    if (token) {
      await fetch('/api/admin/passcode/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {});
    }
    clearAdminSessionToken();
    onPasscodeAdminChange(false);
    setNotice('');
    setError('');
  };

  const handleChangePasscode = async (e: FormEvent) => {
    e.preventDefault();
    setPassChangeMsg('');
    setError('');
    if (newPasscode.trim().length < 6) {
      setError('New passcode must be at least 6 characters.');
      return;
    }
    try {
      const res = await authFetch('/api/admin/passcode/change', {
        method: 'POST',
        body: JSON.stringify({ newPasscode: newPasscode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not change passcode.');
      setNewPasscode('');
      setPassChangeMsg('Admin passcode updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update passcode.');
    }
  };

  const refreshAndNotify = () => {
    void loadAll();
    onStorefrontChanged();
  };

  const handleDeleteQuickProduct = async (kind: 'ff_account' | 'sensitivity', id: number) => {
    setError('');
    setNotice('');
    const endpoint =
      kind === 'ff_account' ? `/api/admin/accounts/${id}` : `/api/admin/sensitivity/${id}`;
    const res = await authFetch(endpoint, { method: 'DELETE' });
    setConfirmDeleteKey(null);
    if (res.ok) {
      setNotice('Product deleted successfully.');
      refreshAndNotify();
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error || 'Could not delete product.');
    }
  };

  const handleRequestUpdate = async (id: number, status: SellerRequest['status'], adminNotes: string) => {
    setError('');
    setNotice('');
    const res = await authFetch(`/api/admin/seller-requests/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, adminNotes }),
    });
    if (res.ok) {
      setNotice('Seller request updated.');
      void loadAll();
    } else {
      setError('Failed to update seller request.');
    }
  };

  const handleConvertRequest = async (req: SellerRequest) => {
    setError('');
    setNotice('');
    const res = await authFetch(`/api/admin/seller-requests/${req.id}/convert`, {
      method: 'POST',
      body: JSON.stringify({ title: `Verified FF ID Lv.${req.accountLevel}`, priceInr: req.expectedPriceInr }),
    });
    const data = await res.json();
    if (res.ok) {
      setNotice(`Converted ${req.requestCode} into public listing "${data.account.title}".`);
      refreshAndNotify();
    } else {
      setError(data.error || 'Could not convert request.');
    }
  };

  const handleOrderUpdate = async (
    id: number,
    payload: Partial<Pick<OrderRecord, 'paymentStatus' | 'orderStatus' | 'deliveryInfo'>>
  ) => {
    setError('');
    setNotice('');
    const res = await authFetch(`/api/admin/orders/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setNotice('Order updated.');
      refreshAndNotify();
    } else {
      setError('Failed to update order.');
    }
  };

  const handleOpenProof = async (orderId: number) => {
    try {
      const token = getAdminSessionToken() || (await auth.currentUser?.getIdToken());
      if (!token) return;
      const res = await fetch(`/api/orders/${orderId}/proof`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    } catch {
      setError('Could not open payment proof.');
    }
  };

  const handleEnquiryUpdate = async (id: number, status: SupportEnquiry['status'], adminReply: string) => {
    const res = await authFetch(`/api/admin/enquiries/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, adminReply }),
    });
    if (res.ok) {
      setNotice('Enquiry updated.');
      void loadAll();
    }
  };

  // Real-data Sales Analytics series grouped by timeframe (7D / 30D / 90D)
  const chartData = useMemo(() => {
    const days = chartRange === '7D' ? 7 : chartRange === '30D' ? 30 : 90;
    const bucketCount = 7;
    const now = Date.now();
    const spanMs = days * 86400 * 1000;
    const bucketSize = spanMs / bucketCount;
    const buckets: Array<{ label: string; amount: number; count: number }> = [];

    for (let i = 0; i < bucketCount; i++) {
      const start = now - spanMs + i * bucketSize;
      const end = start + bucketSize;
      const dt = new Date(end);
      const label =
        chartRange === '7D'
          ? dt.toLocaleDateString('en-IN', { weekday: 'short' })
          : dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
      let amount = 0;
      let count = 0;
      for (const ord of orders) {
        const ts = new Date(ord.createdAt).getTime();
        if (ts >= start && ts <= end) {
          amount += ord.amountInr;
          count += 1;
        }
      }
      buckets.push({ label, amount, count });
    }
    return buckets;
  }, [orders, chartRange]);

  const maxChartVal = Math.max(100, ...chartData.map((b) => b.amount));
  const peakIdx = useMemo(() => {
    let idx = 0;
    chartData.forEach((b, i) => {
      if (b.amount > chartData[idx].amount) idx = i;
    });
    return idx;
  }, [chartData]);
  const activeIdx = selectedPoint !== null && selectedPoint < chartData.length ? selectedPoint : peakIdx;

  // Mixed Manage Products preview (up to 4 items from real DB)
  const previewProducts = useMemo(() => {
    const items: Array<{
      key: string;
      kind: 'ff_account' | 'sensitivity';
      id: number;
      title: string;
      priceInr: number;
      image: string;
      active: boolean;
    }> = [];
    accounts.slice(0, 2).forEach((a) =>
      items.push({
        key: `acc-${a.id}`,
        kind: 'ff_account',
        id: a.id,
        title: a.title,
        priceInr: a.priceInr,
        image: a.images[0] || promoChar,
        active: a.status === 'Available',
      })
    );
    sensitivity.slice(0, 2).forEach((s) =>
      items.push({
        key: `sens-${s.id}`,
        kind: 'sensitivity',
        id: s.id,
        title: s.name,
        priceInr: s.priceInr,
        image: s.imageUrl || promoChar,
        active: s.status === 'Available',
      })
    );
    return items.slice(0, 4);
  }, [accounts, sensitivity, promoChar]);

  const productThumbForOrder = (ord: OrderRecord) => {
    if (ord.productType === 'ff_account') {
      return accounts.find((a) => a.id === ord.productId)?.images[0] || promoChar;
    }
    return sensitivity.find((s) => s.id === ord.productId)?.imageUrl || promoChar;
  };

  const pendingBadgeCount = (stats?.pendingOrders || 0) + (stats?.openEnquiries || 0);

  if (!isAuthorized) {
    return (
      <main className="relative min-h-[75vh] flex items-center justify-center px-4 py-14 sm:py-20 overflow-hidden">
        <div className="hidden md:block absolute left-0 bottom-0 top-0 w-[26%] pointer-events-none overflow-hidden">
          <img
            src={heroCharLeft}
            alt=""
            className="w-full h-full object-cover object-[50%_14%] opacity-35 [mask-image:linear-gradient(to_right,black_45%,transparent_100%)]"
          />
        </div>
        <div className="hidden md:block absolute right-0 bottom-0 top-0 w-[26%] pointer-events-none overflow-hidden">
          <img
            src={promoChar}
            alt=""
            className="w-full h-full object-cover object-[50%_8%] opacity-35 [mask-image:linear-gradient(to_left,black_45%,transparent_100%)]"
          />
        </div>
        <div className="portal-panel-gold relative z-10 w-full max-w-md">
          <div className="portal-panel-inner p-7 sm:p-8 space-y-6">
            <div className="text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-white p-1 border-2 border-yellow-400 shadow-[0_0_24px_-4px_rgba(250,204,21,0.7)] mx-auto overflow-hidden">
                <img src={brandLogo} alt={settings.siteName} className="w-full h-full object-contain rounded-xl" />
              </div>
              <div>
                <h1 className="font-display text-2xl font-extrabold text-white">
                  {statusLoading
                    ? `${settings.siteName} Admin`
                    : passcodeConfigured
                    ? 'Admin Panel Login'
                    : 'Set Up Admin Passcode'}
                </h1>
                <p className="text-xs text-zinc-300 leading-relaxed mt-1.5">
                  {passcodeConfigured
                    ? `Enter your passcode to unlock the ${settings.siteName} command panel.`
                    : 'First-run setup: create your admin passcode once. It is securely hashed and stored on the server.'}
                </p>
              </div>
            </div>

            {statusLoading ? (
              <div className="h-28 rounded-xl skeleton-shimmer" />
            ) : (
              <form
                onSubmit={passcodeConfigured ? handlePasscodeLogin : handlePasscodeSetup}
                className="space-y-4"
              >
                {authError && (
                  <div role="alert" className="rounded-lg px-3.5 py-2.5 bg-red-500/15 border border-red-500/40 text-xs text-red-200">
                    {authError}
                  </div>
                )}

                <div>
                  <label htmlFor="admin-passcode" className="block text-xs font-semibold text-zinc-200 mb-1.5 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-yellow-400" />
                    <span>{passcodeConfigured ? 'Admin Passcode' : 'New Admin Passcode'}</span>
                  </label>
                  <input
                    id="admin-passcode"
                    type="password"
                    autoFocus
                    required
                    value={passcodeInput}
                    onChange={(e) => setPasscodeInput(e.target.value)}
                    placeholder={passcodeConfigured ? 'Enter passcode' : 'Minimum 6 characters'}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0318] border border-purple-500/40 text-sm font-mono-tabular text-white focus:outline-none focus:border-yellow-400"
                  />
                </div>

                {!passcodeConfigured && (
                  <div>
                    <label htmlFor="admin-passcode-confirm" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                      Confirm Admin Passcode
                    </label>
                    <input
                      id="admin-passcode-confirm"
                      type="password"
                      required
                      value={confirmPasscode}
                      onChange={(e) => setConfirmPasscode(e.target.value)}
                      placeholder="Re-enter passcode"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0318] border border-purple-500/40 text-sm font-mono-tabular text-white focus:outline-none focus:border-yellow-400"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="btn-gold w-full py-3 rounded-lg disabled:opacity-50 text-sm"
                >
                  {authBusy
                    ? 'Verifying...'
                    : passcodeConfigured
                    ? 'Unlock Admin Panel'
                    : 'Save Passcode & Open Admin'}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    );
  }

  const sidebarItems: Array<{ key: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
    { key: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'accounts', label: 'Manage IDs', icon: ShoppingBag },
    { key: 'sensitivity', label: 'Manage Sensitivity', icon: SlidersHorizontal },
    { key: 'orders', label: 'Manage Orders', icon: ClipboardList },
    { key: 'requests', label: 'Seller Requests', icon: Repeat },
    { key: 'enquiries', label: 'Support Tickets', icon: Headphones },
    { key: 'settings', label: 'Settings', icon: Settings },
  ];

  const selectTab = (next: AdminTab) => {
    setTab(next);
    if (sidebarOpen) {
      const st = (window.history.state || {}) as Record<string, unknown>;
      setSidebarOpen(false);
      if (st['m1nxMenu'] === 'admin-sidebar') {
        const cleaned = { ...st };
        delete cleaned['m1nxMenu'];
        window.history.replaceState(cleaned, '', window.location.hash || '#/admin');
      }
    }
  };

  // SVG chart coordinates (viewBox 460 x 150)
  const chartW = 460;
  const chartH = 120;
  const chartLeftPad = 40;
  const chartRightPad = 16;
  const chartUsableW = chartW - chartLeftPad - chartRightPad;
  const pts = chartData.map((b, i) => ({
    x: chartLeftPad + (i / (chartData.length - 1)) * chartUsableW,
    y: chartH - (b.amount / maxChartVal) * (chartH - 22) + 8,
    ...b,
  }));
  const lineD = `M ${pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ')}`;
  const areaD = `${lineD} L ${pts[pts.length - 1].x.toFixed(1)},${chartH + 10} L ${pts[0].x.toFixed(1)},${chartH + 10} Z`;
  const activePt = pts[activeIdx] || pts[0];

  const orderStatusBadge = (status: string) => {
    if (status === 'Completed' || status === 'Payment Verified') {
      return 'bg-emerald-500 text-white shadow-[0_0_10px_-2px_rgba(16,185,129,0.85)]';
    }
    if (status === 'Processing') {
      return 'bg-yellow-400 text-[#12081e] shadow-[0_0_10px_-2px_rgba(250,204,21,0.8)]';
    }
    if (status === 'Cancelled') {
      return 'bg-red-500 text-white';
    }
    return 'bg-sky-500 text-white';
  };

  const ticketBadge = (status: string) => {
    if (status === 'Closed') return 'bg-emerald-500 text-white';
    if (status === 'Replied') return 'bg-yellow-400 text-[#12081e]';
    return 'bg-red-500 text-white';
  };

  return (
    <main className="max-w-[1440px] mx-auto px-2.5 sm:px-4 lg:px-5 py-4 sm:py-5">
      <div className="portal-panel-purple">
        <div className="rounded-[calc(1rem-1.5px)] overflow-hidden bg-[#0a0216] grid grid-cols-1 lg:grid-cols-12 min-h-[760px]">
          {/* ===============================================================
              LEFT SIDEBAR (Exact Match to Reference Admin Panel Image)
              =============================================================== */}
          <aside
            className={`${
              sidebarOpen ? 'flex' : 'hidden'
            } lg:flex lg:col-span-2 flex-col justify-between bg-gradient-to-b from-[#170632] via-[#100424] to-[#1a0536] border-b lg:border-b-0 lg:border-r border-purple-500/40 p-3.5 gap-5`}
          >
            <div className="space-y-4">
              {/* Brand Block */}
              <div className="flex flex-col items-center text-center pt-1 pb-3 border-b border-purple-500/30">
                <div className="w-12 h-12 rounded-xl bg-white p-0.5 border-2 border-yellow-400 shadow-[0_0_18px_-2px_rgba(250,204,21,0.75)] overflow-hidden mb-2">
                  <img src={brandLogo} alt={settings.siteName} className="w-full h-full object-contain rounded-[8px]" />
                </div>
                <p className="font-display italic font-black text-base text-white leading-none tracking-tight">
                  {settings.siteName}
                </p>
                <p className="text-[10px] font-bold tracking-[0.2em] text-yellow-400 uppercase mt-1">
                  Admin Panel
                </p>
              </div>

              {/* Nav Items */}
              <nav aria-label="Admin sections" className="space-y-1">
                {sidebarItems.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => selectTab(item.key)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] font-bold whitespace-nowrap transition-all text-left ${
                        active
                          ? 'btn-gold shadow-[0_0_18px_-2px_rgba(250,204,21,0.75)]'
                          : 'text-zinc-200 hover:bg-purple-600/25 hover:text-yellow-300'
                      }`}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#12081e]' : 'text-purple-300'}`} />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}

                {passcodeAdmin && (
                  <button
                    type="button"
                    onClick={handleLockAdmin}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[13px] font-semibold text-red-300 hover:bg-red-500/15 hover:text-red-200 transition-colors text-left mt-2"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    <span>Logout</span>
                  </button>
                )}
              </nav>
            </div>

            {/* Bottom Sidebar Promo Card */}
            <div className="hidden lg:block relative rounded-xl overflow-hidden border border-purple-400/40 bg-[#140529] p-3 text-center">
              <div className="flex items-center justify-center gap-1.5 mb-2">
                <div className="w-14 h-20 rounded-lg overflow-hidden border border-yellow-400/50 shadow-[0_0_16px_-4px_rgba(250,204,21,0.65)]">
                  <MediaImage src={heroCharLeft} alt="" fallbackLabel="M1NX" className="w-full h-full object-cover object-[50%_14%]" />
                </div>
                <div className="w-14 h-20 rounded-lg overflow-hidden border border-purple-400/60 shadow-[0_0_16px_-4px_rgba(168,85,247,0.85)]">
                  <MediaImage src={promoChar} alt="" fallbackLabel="M1NX" className="w-full h-full object-cover object-[50%_8%]" />
                </div>
              </div>
              <p className="font-display italic font-extrabold text-sm text-white leading-tight">
                Grow Your<br />
                <span className="text-yellow-300">Business</span><br />
                with {settings.siteName}
              </p>
              <div className="mt-2.5 inline-flex items-center gap-1 px-3 py-1 rounded-md bg-yellow-400 text-[#12081e] text-[10px] font-black uppercase tracking-wide">
                <Crown className="w-3 h-3 fill-[#12081e]" />
                <span>{settings.siteName}</span>
              </div>
            </div>
          </aside>

          {/* ===============================================================
              RIGHT MAIN COMMAND WORKSPACE
              =============================================================== */}
          <div className="lg:col-span-10 flex flex-col min-w-0 bg-[#0c031c]">
            {/* Top Admin Bar */}
            <div className="h-14 px-4 sm:px-5 border-b border-purple-500/35 bg-[#120528]/95 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={toggleSidebar}
                  aria-label="Toggle admin sidebar"
                  className="lg:hidden p-1.5 rounded-lg bg-purple-900/40 border border-purple-500/40 text-white"
                >
                  {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                </button>
                <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-white whitespace-nowrap">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399] rgb-pulse" />
                  <span>Admin Online</span>
                </span>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => selectTab(stats?.pendingOrders ? 'orders' : 'enquiries')}
                  aria-label="Pending notifications"
                  className="relative p-2 rounded-lg bg-purple-950/80 hover:bg-purple-900 border border-purple-500/40 text-white transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  {pendingBadgeCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-black flex items-center justify-center">
                      {pendingBadgeCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => selectTab('settings')}
                  className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-purple-950/80 hover:bg-purple-900 border border-purple-400/50 text-xs font-bold text-white transition-colors"
                >
                  <span className="w-6 h-6 rounded-full bg-white p-0.5 overflow-hidden shrink-0">
                    <img src={brandLogo} alt="" className="w-full h-full object-contain rounded-full" />
                  </span>
                  <span className="hidden sm:inline">Admin</span>
                  <ChevronDown className="w-3.5 h-3.5 text-zinc-300 hidden sm:inline" />
                </button>
              </div>
            </div>

            {/* Alerts */}
            {error && (
              <div role="alert" className="mx-4 mt-4 rounded-lg px-4 py-2.5 bg-red-500/15 border border-red-500/40 text-xs text-red-200">
                {error}
              </div>
            )}
            {notice && (
              <div className="mx-4 mt-4 rounded-lg px-4 py-2.5 bg-emerald-500/15 border border-emerald-400/40 text-xs text-emerald-200">
                {notice}
              </div>
            )}

            {/* Main Content Body */}
            <div className="flex-1 p-3.5 sm:p-4 lg:p-5 space-y-4">
              {loading && tab === 'overview' ? (
                <div className="space-y-4">
                  <div className="h-32 rounded-xl skeleton-shimmer" />
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {[0, 1, 2, 3].map((i) => <div key={i} className="h-24 rounded-xl skeleton-shimmer" />)}
                  </div>
                </div>
              ) : tab === 'overview' && stats ? (
                <>
                  {/* Welcome Back Hero Banner */}
                  <div className="relative rounded-xl overflow-hidden border border-purple-400/45 hero-plasma px-5 py-5 sm:px-7 sm:py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-[0_0_28px_-10px_rgba(168,85,247,0.85)]">
                    <div className="hidden md:block absolute right-0 top-0 bottom-0 w-44 pointer-events-none overflow-hidden">
                      <MediaImage src={promoChar} alt="" fallbackLabel="" className="w-full h-full object-cover object-[50%_8%] opacity-45 [mask-image:linear-gradient(to_left,black_45%,transparent_100%)]" />
                    </div>
                    <div className="flex items-center gap-4 relative z-10">
                      <div className="hidden sm:block w-16 h-20 md:w-20 md:h-24 rounded-xl overflow-hidden border-2 border-yellow-400/75 shadow-[0_0_22px_-4px_rgba(250,204,21,0.75)] shrink-0">
                        <MediaImage src={heroCharLeft} alt="" fallbackLabel="Admin" className="w-full h-full object-cover object-[50%_14%]" />
                      </div>
                      <div>
                        <h1 className="font-display text-xl sm:text-2xl lg:text-[28px] font-black text-white leading-tight">
                          Welcome Back, <span className="text-yellow-300">Admin!</span>
                        </h1>
                        <p className="text-xs sm:text-sm text-zinc-200/90 mt-0.5">
                          Here&apos;s what&apos;s happening with your store today.
                        </p>
                      </div>
                    </div>

                    <div className="relative z-10 text-left sm:text-right">
                      <p className="font-display italic font-black text-2xl sm:text-3xl xl:text-4xl leading-none uppercase">
                        <span className="text-white">{settings.siteName.split(' ')[0]} </span>
                        <span className="text-gold-display">{settings.siteName.split(' ').slice(1).join(' ') || 'STORE'}</span>
                      </p>
                      <p className="text-[10px] sm:text-xs font-extrabold italic tracking-[0.2em] text-yellow-200 uppercase mt-1">
                        Bigger · Better · Stronger
                      </p>
                    </div>
                  </div>

                  {/* 4 Vibrant Neon Sparkline KPI Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
                    <div className="relative overflow-hidden rounded-xl p-4 bg-gradient-to-br from-[#3b0764] via-[#240542] to-[#120324] border border-purple-400/80 shadow-[0_0_20px_-6px_rgba(168,85,247,0.85)]">
                      <div className="flex items-center gap-3 relative z-10">
                        <span className="w-11 h-11 rounded-xl bg-purple-600/90 border border-purple-300/40 flex items-center justify-center text-white shrink-0">
                          <ShoppingCart className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-purple-200">Total Orders</p>
                          <p className="font-mono-tabular text-2xl font-black text-white leading-tight">{stats.totalOrders}</p>
                          <p className="text-[10px] font-bold text-emerald-300 mt-0.5">{stats.pendingOrders} pending</p>
                        </div>
                      </div>
                      <svg viewBox="0 0 120 32" className="absolute right-0 bottom-0 w-24 h-8 opacity-65 pointer-events-none" aria-hidden="true">
                        <path d="M0,26 Q25,18 45,22 T90,10 T120,4 L120,32 L0,32 Z" fill="rgba(192,132,252,0.35)" />
                        <path d="M0,26 Q25,18 45,22 T90,10 T120,4" fill="none" stroke="#c084fc" strokeWidth="2" />
                      </svg>
                    </div>

                    <div className="relative overflow-hidden rounded-xl p-4 bg-gradient-to-br from-[#064e3b] via-[#053528] to-[#081f1a] border border-emerald-400/80 shadow-[0_0_20px_-6px_rgba(16,185,129,0.75)]">
                      <div className="flex items-center gap-3 relative z-10">
                        <span className="w-11 h-11 rounded-xl bg-emerald-500/90 border border-emerald-200/40 flex items-center justify-center text-white shrink-0">
                          <Users className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-emerald-200">Total Users</p>
                          <p className="font-mono-tabular text-2xl font-black text-white leading-tight">{stats.totalCustomers}</p>
                          <p className="text-[10px] font-bold text-emerald-300 mt-0.5">{stats.availableAccounts} IDs live</p>
                        </div>
                      </div>
                      <svg viewBox="0 0 120 32" className="absolute right-0 bottom-0 w-24 h-8 opacity-65 pointer-events-none" aria-hidden="true">
                        <path d="M0,28 Q25,16 55,20 T95,12 T120,5 L120,32 L0,32 Z" fill="rgba(52,211,153,0.35)" />
                        <path d="M0,28 Q25,16 55,20 T95,12 T120,5" fill="none" stroke="#34d399" strokeWidth="2" />
                      </svg>
                    </div>

                    <div className="relative overflow-hidden rounded-xl p-4 bg-gradient-to-br from-[#78350f] via-[#451a03] to-[#1f0d05] border border-amber-400/85 shadow-[0_0_20px_-6px_rgba(245,158,11,0.8)]">
                      <div className="flex items-center gap-3 relative z-10">
                        <span className="w-11 h-11 rounded-xl bg-amber-500 border border-yellow-200/50 flex items-center justify-center text-white shrink-0">
                          <IndianRupee className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-amber-200">Total Earnings</p>
                          <p className="font-mono-tabular text-2xl font-black text-white leading-tight truncate">{formatInr(stats.verifiedRevenueInr)}</p>
                          <p className="text-[10px] font-bold text-yellow-300 mt-0.5">{formatInr(stats.pendingRevenueInr)} pending</p>
                        </div>
                      </div>
                      <svg viewBox="0 0 120 32" className="absolute right-0 bottom-0 w-24 h-8 opacity-65 pointer-events-none" aria-hidden="true">
                        <path d="M0,26 Q30,22 60,15 T120,4 L120,32 L0,32 Z" fill="rgba(251,191,36,0.35)" />
                        <path d="M0,26 Q30,22 60,15 T120,4" fill="none" stroke="#facc15" strokeWidth="2" />
                      </svg>
                    </div>

                    <div className="relative overflow-hidden rounded-xl p-4 bg-gradient-to-br from-[#0c4a6e] via-[#082f49] to-[#08192b] border border-sky-400/80 shadow-[0_0_20px_-6px_rgba(14,165,233,0.75)]">
                      <div className="flex items-center gap-3 relative z-10">
                        <span className="w-11 h-11 rounded-xl bg-sky-500/90 border border-sky-200/40 flex items-center justify-center text-white shrink-0">
                          <Headphones className="w-5 h-5" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold text-sky-200">Support Tickets</p>
                          <p className="font-mono-tabular text-2xl font-black text-white leading-tight">{stats.openEnquiries}</p>
                          <p className="text-[10px] font-bold text-sky-300 mt-0.5">{stats.pendingSellerRequests} sell requests</p>
                        </div>
                      </div>
                      <svg viewBox="0 0 120 32" className="absolute right-0 bottom-0 w-24 h-8 opacity-65 pointer-events-none" aria-hidden="true">
                        <path d="M0,27 Q25,22 50,18 T92,14 T120,6 L120,32 L0,32 Z" fill="rgba(56,189,248,0.35)" />
                        <path d="M0,27 Q25,22 50,18 T92,14 T120,6" fill="none" stroke="#38bdf8" strokeWidth="2" />
                      </svg>
                    </div>
                  </div>

                  {/* Middle Row: Sales Analytics + Recent Orders */}
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                    {/* Sales Analytics */}
                    <div className="xl:col-span-7 portal-panel-purple">
                      <div className="portal-panel-inner p-4 sm:p-5 h-full flex flex-col gap-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h2 className="font-display text-base font-extrabold text-white flex items-center gap-2">
                            <BarChart3 className="w-4 h-4 text-yellow-400" />
                            <span>Sales Analytics</span>
                          </h2>
                          <div className="inline-flex rounded-lg overflow-hidden border border-purple-500/40 bg-[#0b0318]">
                            {(['7D', '30D', '90D'] as const).map((r) => (
                              <button
                                key={r}
                                type="button"
                                onClick={() => {
                                  setChartRange(r);
                                  setSelectedPoint(null);
                                }}
                                className={`px-3 py-1 text-[11px] font-bold transition-colors ${
                                  chartRange === r ? 'bg-yellow-400 text-[#12081e]' : 'text-zinc-300 hover:text-white'
                                }`}
                              >
                                {r}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="relative flex-1 min-h-[168px]">
                          <svg viewBox={`0 0 ${chartW} 152`} className="w-full h-full overflow-visible" role="img" aria-label="Sales analytics chart">
                            <defs>
                              <linearGradient id="m1nxSalesArea" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#d946ef" stopOpacity="0.45" />
                                <stop offset="100%" stopColor="#7e22ce" stopOpacity="0.02" />
                              </linearGradient>
                            </defs>
                            {[0, 0.33, 0.66, 1].map((t, i) => {
                              const y = chartH - t * (chartH - 22) + 8;
                              const val = Math.round(t * maxChartVal);
                              return (
                                <g key={i}>
                                  <line x1={chartLeftPad} y1={y} x2={chartW - chartRightPad} y2={y} stroke="rgba(168,85,247,0.18)" />
                                  <text x={chartLeftPad - 6} y={y + 3} textAnchor="end" fill="#a1a1aa" fontSize="9" fontFamily="JetBrains Mono, monospace">
                                    {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
                                  </text>
                                </g>
                              );
                            })}
                            <path d={areaD} fill="url(#m1nxSalesArea)" />
                            <path d={lineD} fill="none" stroke="#e879f9" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
                            {pts.map((p, i) => {
                              const isActive = i === activeIdx;
                              return (
                                <g key={i} className="cursor-pointer" onClick={() => setSelectedPoint(i)} onMouseEnter={() => setSelectedPoint(i)}>
                                  <circle cx={p.x} cy={p.y} r="10" fill="transparent" />
                                  <circle
                                    cx={p.x}
                                    cy={p.y}
                                    r={isActive ? 5.5 : 4}
                                    fill={isActive ? '#facc15' : '#e879f9'}
                                    stroke="#fff"
                                    strokeWidth="1.5"
                                  />
                                  <text x={p.x} y="146" textAnchor="middle" fill="#e4e4e7" fontSize="10" fontWeight="600">
                                    {p.label}
                                  </text>
                                </g>
                              );
                            })}
                            {activePt && (
                              <g transform={`translate(${Math.min(Math.max(activePt.x - 42, chartLeftPad), chartW - 92)}, ${Math.max(activePt.y - 42, 0)})`}>
                                <rect width="84" height="32" rx="6" fill="#1e0a3c" stroke="#c084fc" strokeWidth="1" />
                                <text x="42" y="13" textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="800">
                                  {formatInr(activePt.amount)}
                                </text>
                                <text x="42" y="25" textAnchor="middle" fill="#d8b4fe" fontSize="8.5">
                                  {activePt.label} · {activePt.count} ord
                                </text>
                              </g>
                            )}
                          </svg>
                        </div>
                      </div>
                    </div>

                    {/* Recent Orders Table */}
                    <div className="xl:col-span-5 portal-panel-purple">
                      <div className="portal-panel-inner p-4 sm:p-5 h-full flex flex-col gap-3">
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-purple-500/25">
                          <h2 className="font-display text-base font-extrabold text-white flex items-center gap-2">
                            <ShoppingCart className="w-4 h-4 text-yellow-400" />
                            <span>Recent Orders</span>
                          </h2>
                          <button
                            type="button"
                            onClick={() => selectTab('orders')}
                            className="text-xs font-bold text-zinc-200 hover:text-yellow-300 inline-flex items-center gap-1"
                          >
                            <span>View All</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {orders.length === 0 ? (
                          <div className="flex-1 flex items-center justify-center py-8 text-xs text-zinc-400">
                            No orders recorded yet.
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="text-[10px] uppercase tracking-wider text-zinc-400 border-b border-purple-500/20">
                                  <th className="py-1.5 pr-2">Order ID</th>
                                  <th className="py-1.5 pr-2">Product</th>
                                  <th className="py-1.5 pr-2">Amount</th>
                                  <th className="py-1.5 text-right">Status</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-purple-500/15">
                                {orders.slice(0, 5).map((ord) => (
                                  <tr key={ord.id} className="hover:bg-purple-900/20 transition-colors">
                                    <td className="py-2 pr-2 font-mono-tabular font-semibold text-zinc-200 whitespace-nowrap">
                                      #{ord.orderCode.slice(-7)}
                                    </td>
                                    <td className="py-2 pr-2">
                                      <div className="flex items-center gap-2 min-w-[110px]">
                                        <img
                                          src={productThumbForOrder(ord)}
                                          alt=""
                                          className="w-7 h-5 rounded object-cover border border-purple-400/40 shrink-0"
                                        />
                                        <span className="truncate max-w-[115px] text-white font-semibold">
                                          {ord.productTitle}
                                        </span>
                                      </div>
                                    </td>
                                    <td className="py-2 pr-2 font-mono-tabular font-bold text-white whitespace-nowrap">
                                      {formatInr(ord.amountInr)}
                                    </td>
                                    <td className="py-2 text-right whitespace-nowrap">
                                      <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-extrabold ${orderStatusBadge(ord.orderStatus)}`}>
                                        {ord.orderStatus === 'Payment Verified' ? 'Verified' : ord.orderStatus === 'Order Received' ? 'Pending' : ord.orderStatus}
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Lower Row: Manage Products (4-card grid) + Support Tickets */}
                  <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
                    {/* Manage Products */}
                    <div className="xl:col-span-7 portal-panel-purple">
                      <div className="portal-panel-inner p-4 sm:p-5 h-full flex flex-col gap-3">
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-purple-500/25">
                          <h2 className="font-display text-base font-extrabold text-white flex items-center gap-2">
                            <Box className="w-4 h-4 text-yellow-400" />
                            <span>Manage Products</span>
                          </h2>
                          <button
                            type="button"
                            onClick={() => selectTab('accounts')}
                            className="text-xs font-bold text-zinc-200 hover:text-yellow-300 inline-flex items-center gap-1"
                          >
                            <span>View All</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {previewProducts.length === 0 ? (
                          <div className="py-8 text-center text-xs text-zinc-400">
                            No products added yet.
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                            {previewProducts.map((p) => {
                              const confirming = confirmDeleteKey === p.key;
                              return (
                                <div key={p.key} className="rounded-xl overflow-hidden bg-[#15072b] border border-purple-500/45 flex flex-col">
                                  <div className="aspect-[16/10] w-full overflow-hidden bg-[#0e041f]">
                                    <MediaImage src={p.image} alt={p.title} fallbackLabel={p.title} className="w-full h-full object-cover" />
                                  </div>
                                  <div className="p-2.5 flex flex-col flex-1 justify-between gap-2">
                                    <div>
                                      <p className="text-[11px] font-bold text-white truncate">{p.title}</p>
                                      <div className="flex items-center justify-between gap-1 mt-1">
                                        <span className="font-mono-tabular text-xs font-extrabold text-white">{formatInr(p.priceInr)}</span>
                                        <span className={`inline-flex items-center gap-1 text-[10px] font-bold ${p.active ? 'text-emerald-400' : 'text-red-400'}`}>
                                          <span className={`w-1.5 h-1.5 rounded-full ${p.active ? 'bg-emerald-400' : 'bg-red-400'}`} />
                                          {p.active ? 'Active' : 'Sold'}
                                        </span>
                                      </div>
                                    </div>
                                    {confirming ? (
                                      <div className="grid grid-cols-2 gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => void handleDeleteQuickProduct(p.kind, p.id)}
                                          className="py-1 rounded bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold"
                                        >
                                          Confirm
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteKey(null)}
                                          className="py-1 rounded bg-zinc-700 hover:bg-zinc-600 text-white text-[10px] font-bold"
                                        >
                                          Cancel
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="grid grid-cols-2 gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => selectTab(p.kind === 'ff_account' ? 'accounts' : 'sensitivity')}
                                          className="py-1 rounded bg-purple-600 hover:bg-purple-500 text-white text-[10px] font-bold transition-colors"
                                        >
                                          Edit
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteKey(p.key)}
                                          className="py-1 rounded bg-red-600 hover:bg-red-500 text-white text-[10px] font-bold transition-colors inline-flex items-center justify-center gap-0.5"
                                        >
                                          <Trash2 className="w-2.5 h-2.5" />
                                          <span>Delete</span>
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Support Tickets Table */}
                    <div className="xl:col-span-5 portal-panel-purple">
                      <div className="portal-panel-inner p-4 sm:p-5 h-full flex flex-col gap-3">
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-purple-500/25">
                          <h2 className="font-display text-base font-extrabold text-white flex items-center gap-2">
                            <Headphones className="w-4 h-4 text-yellow-400" />
                            <span>Support Tickets</span>
                          </h2>
                          <button
                            type="button"
                            onClick={() => selectTab('enquiries')}
                            className="text-xs font-bold text-zinc-200 hover:text-yellow-300 inline-flex items-center gap-1"
                          >
                            <span>View All</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {enquiries.length === 0 ? (
                          <div className="flex-1 flex items-center justify-center py-8 text-xs text-zinc-400">
                            No support tickets open right now.
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="text-[10px] uppercase tracking-wider text-zinc-400 border-b border-purple-500/20">
                                  <th className="py-1.5 pr-2">Ticket ID</th>
                                  <th className="py-1.5 pr-2">Issue</th>
                                  <th className="py-1.5 pr-2">User</th>
                                  <th className="py-1.5 text-right">Status</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-purple-500/15">
                                {enquiries.slice(0, 5).map((enq) => (
                                  <tr key={enq.id} className="hover:bg-purple-900/20 transition-colors">
                                    <td className="py-2 pr-2 font-mono-tabular font-semibold text-zinc-200 whitespace-nowrap">
                                      #{enq.ticketCode.slice(-6)}
                                    </td>
                                    <td className="py-2 pr-2 text-white font-semibold truncate max-w-[125px]">
                                      {enq.subject}
                                    </td>
                                    <td className="py-2 pr-2 text-zinc-300 truncate max-w-[85px]">
                                      {enq.name}
                                    </td>
                                    <td className="py-2 text-right whitespace-nowrap">
                                      <span className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-extrabold ${ticketBadge(enq.status)}`}>
                                        {enq.status === 'Replied' ? 'In Progress' : enq.status === 'Closed' ? 'Resolved' : 'Open'}
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              ) : tab === 'accounts' ? (
                <AdminAccountsTab accounts={accounts} onRefresh={refreshAndNotify} />
              ) : tab === 'sensitivity' ? (
                <AdminSensitivityTab products={sensitivity} onRefresh={refreshAndNotify} />
              ) : tab === 'requests' ? (
                <div className="space-y-4">
                  {requests.length === 0 ? (
                    <div className="rounded-xl p-10 bg-[#15072b] border border-purple-500/30 text-center text-sm text-zinc-300">
                      No seller requests submitted yet.
                    </div>
                  ) : (
                    requests.map((req) => (
                      <div key={req.id} className="rounded-xl p-5 bg-[#15072b] border border-purple-500/35 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div>
                            <p className="font-mono-tabular text-xs text-yellow-300">{req.requestCode} · Lv.{req.accountLevel}</p>
                            <h3 className="font-display text-lg font-bold text-white mt-0.5">{req.sellerName}</h3>
                            <p className="text-xs text-zinc-300">{req.email} · {req.whatsapp}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-mono-tabular text-lg font-bold text-white">{formatInr(req.expectedPriceInr)}</p>
                            <a
                              href={formatWhatsAppUrl(req.whatsapp, `Hi ${req.sellerName}, regarding your request ${req.requestCode} on ${settings.siteName}.`)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:underline mt-1"
                            >
                              <span>Contact on WhatsApp</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        </div>

                        <p className="text-sm text-zinc-200">{req.description}</p>
                        {req.images.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {req.images.map((img, i) => (
                              <a key={i} href={img} target="_blank" rel="noopener noreferrer" className="w-16 h-12 rounded overflow-hidden border border-purple-400/40">
                                <img src={img} alt="" className="w-full h-full object-cover" />
                              </a>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-purple-500/25">
                          <select
                            value={req.status}
                            onChange={(e) => handleRequestUpdate(req.id, e.target.value as SellerRequest['status'], req.adminNotes)}
                            className="px-3 py-2 rounded-lg bg-[#0b0318] border border-purple-500/40 text-xs text-white"
                          >
                            {['Pending', 'Under Review', 'Accepted', 'Rejected', 'Completed'].map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                          {req.convertedAccountId ? (
                            <span className="text-xs text-emerald-300 font-semibold">Converted to public listing</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleConvertRequest(req)}
                              className="btn-gold inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs"
                            >
                              <ArrowRightLeft className="w-3.5 h-3.5" />
                              <span>Convert to FF ID Listing</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : tab === 'orders' ? (
                <div className="space-y-4">
                  <div className="relative max-w-md">
                    <Search className="w-4 h-4 text-purple-300 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Search by Order ID, customer, or UTR..."
                      className="w-full pl-9 pr-4 py-2 rounded-lg bg-[#15072b] border border-purple-500/40 text-sm text-white"
                    />
                  </div>
                  {orders.length === 0 ? (
                    <div className="rounded-xl p-10 bg-[#15072b] border border-purple-500/30 text-center text-sm text-zinc-300">
                      No orders found.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {orders.map((ord) => (
                        <OrderAdminRow
                          key={ord.id}
                          order={ord}
                          onUpdate={handleOrderUpdate}
                          onOpenProof={handleOpenProof}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ) : tab === 'enquiries' ? (
                <div className="space-y-4">
                  {enquiries.length === 0 ? (
                    <div className="rounded-xl p-10 bg-[#15072b] border border-purple-500/30 text-center text-sm text-zinc-300">
                      No support enquiries yet.
                    </div>
                  ) : (
                    enquiries.map((enq) => (
                      <EnquiryAdminRow key={enq.id} enquiry={enq} onUpdate={handleEnquiryUpdate} />
                    ))
                  )}
                </div>
              ) : (
                <div className="space-y-6">
                  <AdminSettingsTab
                    settings={settings}
                    onSaved={(next) => {
                      onSettingsSaved(next);
                      onStorefrontChanged();
                    }}
                  />

                  <section className="max-w-4xl rounded-xl p-6 bg-[#15072b] border border-purple-500/35 space-y-4">
                    <h3 className="font-display text-base font-bold text-white">Admin Passcode Security</h3>
                    {managedByEnv ? (
                      <p className="text-xs text-zinc-300">
                        Your admin passcode is currently managed by the <span className="font-mono-tabular text-yellow-300">ADMIN_PASSCODE</span> server secret. Update it from Settings → Secrets to change it.
                      </p>
                    ) : (
                      <form onSubmit={handleChangePasscode} className="flex flex-col sm:flex-row gap-3">
                        <label htmlFor="new-admin-passcode" className="sr-only">New Admin Passcode</label>
                        <input
                          id="new-admin-passcode"
                          type="password"
                          value={newPasscode}
                          onChange={(e) => setNewPasscode(e.target.value)}
                          placeholder="Enter new passcode (min 6 characters)"
                          className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#0b0318] border border-purple-500/40 text-sm font-mono-tabular text-white"
                        />
                        <button type="submit" className="btn-gold px-5 py-2.5 rounded-lg text-xs shrink-0">
                          Update Passcode
                        </button>
                      </form>
                    )}
                    {passChangeMsg && <p className="text-xs text-emerald-300 font-semibold">{passChangeMsg}</p>}
                  </section>
                </div>
              )}
            </div>

            {/* Bottom Quick Actions Bar (Exact Match to Reference Bottom Strip) */}
            <div className="border-t border-purple-500/35 bg-[#120426] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
                <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold text-white mr-1">
                  <Zap className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                  <span>Quick Actions:</span>
                </span>
                <button
                  type="button"
                  onClick={() => selectTab('accounts')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-900/50 hover:bg-purple-800/70 border border-purple-400/55 text-xs font-bold text-white transition-colors"
                >
                  <PackagePlus className="w-3.5 h-3.5 text-purple-300" />
                  <span>Add New Product</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectTab('sensitivity')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-900/40 hover:bg-purple-800/60 border border-fuchsia-400/55 text-xs font-bold text-white transition-colors"
                >
                  <Gift className="w-3.5 h-3.5 text-yellow-400" />
                  <span>Create New Pack</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectTab('orders')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-950/50 hover:bg-amber-900/60 border border-yellow-400/60 text-xs font-bold text-white transition-colors"
                >
                  <Tag className="w-3.5 h-3.5 text-yellow-400" />
                  <span>Manage Orders</span>
                </button>
                <button
                  type="button"
                  onClick={() => selectTab('overview')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-900/40 hover:bg-purple-800/60 border border-yellow-400/45 text-xs font-bold text-white transition-colors"
                >
                  <BarChart3 className="w-3.5 h-3.5 text-yellow-400" />
                  <span>View Analytics</span>
                </button>
              </div>

              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-400/60">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <div className="leading-tight">
                  <p className="text-[10px] font-semibold text-zinc-300">Store Status:</p>
                  <p className="text-[11px] font-bold text-emerald-400">{accounts.length} IDs · {sensitivity.length} Packs</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

function OrderAdminRow({
  order,
  onUpdate,
  onOpenProof,
}: {
  order: OrderRecord;
  onUpdate: (id: number, payload: Partial<Pick<OrderRecord, 'paymentStatus' | 'orderStatus' | 'deliveryInfo'>>) => void;
  onOpenProof: (id: number) => void;
}) {
  const [deliveryInfo, setDeliveryInfo] = useState(order.deliveryInfo || '');

  return (
    <div className="rounded-xl p-5 bg-[#15072b] border border-purple-500/35 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono-tabular text-xs text-yellow-300">
            {order.orderCode} · UTR: {order.upiReference || 'N/A'}
          </p>
          <h3 className="font-display text-base font-bold text-white mt-0.5">{order.productTitle}</h3>
          <p className="text-xs text-zinc-300">{order.customerName} · {order.customerEmail} · {order.customerWhatsapp}</p>
        </div>
        <div className="text-right">
          <p className="font-mono-tabular text-lg font-extrabold text-white">{formatInr(order.amountInr)}</p>
          {order.hasPaymentProof && (
            <button type="button" onClick={() => onOpenProof(order.id)} className="text-xs text-cyan-300 hover:underline mt-1">
              View Payment Proof
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label className="block text-[11px] text-zinc-300 mb-1">Payment Status</label>
          <select
            value={order.paymentStatus}
            onChange={(e) => onUpdate(order.id, { paymentStatus: e.target.value as OrderRecord['paymentStatus'] })}
            className="w-full px-3 py-2 rounded-lg bg-[#0b0318] border border-purple-500/40 text-xs text-white"
          >
            {['Pending', 'Verified', 'Rejected', 'Refunded'].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-zinc-300 mb-1">Order Status</label>
          <select
            value={order.orderStatus}
            onChange={(e) => onUpdate(order.id, { orderStatus: e.target.value as OrderRecord['orderStatus'] })}
            className="w-full px-3 py-2 rounded-lg bg-[#0b0318] border border-purple-500/40 text-xs text-white"
          >
            {['Order Received', 'Payment Pending', 'Payment Verified', 'Processing', 'Completed', 'Cancelled'].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => onUpdate(order.id, { paymentStatus: 'Verified', orderStatus: 'Payment Verified' })}
            className="btn-gold flex-1 py-2 px-3 rounded-lg text-xs"
          >
            Verify Payment
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          value={deliveryInfo}
          onChange={(e) => setDeliveryInfo(e.target.value)}
          placeholder="Private delivery details (visible only to customer after verification)..."
          className="flex-1 px-3.5 py-2 rounded-lg bg-[#0b0318] border border-purple-500/35 text-xs text-white"
        />
        <button
          type="button"
          onClick={() => onUpdate(order.id, { deliveryInfo })}
          className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shrink-0"
        >
          Save Delivery Info
        </button>
      </div>
    </div>
  );
}

function EnquiryAdminRow({
  enquiry,
  onUpdate,
}: {
  enquiry: SupportEnquiry;
  onUpdate: (id: number, status: SupportEnquiry['status'], reply: string) => void;
}) {
  const [reply, setReply] = useState(enquiry.adminReply || '');
  return (
    <div className="rounded-xl p-5 bg-[#15072b] border border-purple-500/35 space-y-3">
      <div className="flex flex-wrap justify-between gap-2 text-xs">
        <span className="font-mono-tabular text-yellow-300">{enquiry.ticketCode} {enquiry.orderCode ? `· Order ${enquiry.orderCode}` : ''}</span>
        <span className="text-zinc-300 font-semibold">{enquiry.status}</span>
      </div>
      <div>
        <h3 className="text-sm font-bold text-white">{enquiry.subject}</h3>
        <p className="text-xs text-zinc-300">{enquiry.name} · {enquiry.email} {enquiry.whatsapp ? `· ${enquiry.whatsapp}` : ''}</p>
      </div>
      <p className="text-sm text-zinc-200">{enquiry.message}</p>
      <div className="flex flex-col sm:flex-row gap-2 pt-2">
        <input
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          placeholder="Internal note or reply..."
          className="flex-1 px-3.5 py-2 rounded-lg bg-[#0b0318] border border-purple-500/35 text-xs text-white"
        />
        <button
          type="button"
          onClick={() => onUpdate(enquiry.id, 'Replied', reply)}
          className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shrink-0"
        >
          Mark Replied
        </button>
        <button
          type="button"
          onClick={() => onUpdate(enquiry.id, 'Closed', reply)}
          className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shrink-0"
        >
          Resolve
        </button>
      </div>
    </div>
  );
}
