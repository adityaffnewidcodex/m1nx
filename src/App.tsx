import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, authFetch } from './lib/firebase';
import { Navbar, type PageRoute } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './components/HomePage';
import { MarketplacePage } from './components/MarketplacePage';
import { AccountDetailPage } from './components/AccountDetailPage';
import { SensitivityPage } from './components/SensitivityPage';
import { SensitivityDetailPage } from './components/SensitivityDetailPage';
import { DiamondsPage } from './components/DiamondsPage';
import { SellIdPage } from './components/SellIdPage';
import { TrackOrderPage } from './components/TrackOrderPage';
import { SupportPage } from './components/SupportPage';
import { AccountDashboardPage } from './components/AccountDashboardPage';
import { AdminDashboardPage } from './components/AdminDashboardPage';
import { LegalPage } from './components/LegalPage';
import { AuthModal } from './components/AuthModal';
import { CheckoutModal, type CheckoutTarget } from './components/CheckoutModal';
import { RgbBackdrop } from './components/RgbBackdrop';
import { hashToRoute, routeKey, routeToHash } from './utils/navigation';
import type { CurrentUser, FFAccount, ReviewItem, SensitivityProduct, SiteSettings } from './types/store';

const FALLBACK_SETTINGS: SiteSettings = {
  siteName: 'M1NX STORE',
  tagline: 'Verified Free Fire Accounts & Precision Sensitivity Packs',
  logoUrl: '/assets/aistudio/image_dddefef9.png',
  faviconUrl: '/assets/aistudio/image_dddefef9.png',
  announcementEnabled: true,
  announcementText: 'Manual UPI verification active · Instant access to purchased sensitivity packs once approved',
  rgbEffectsEnabled: true,
  primaryColor: '#a855f7',
  secondaryColor: '#d946ef',
  accentColor: '#facc15',
  heroTitle: 'Verified Free Fire IDs & Tournament Sensitivity',
  heroSubtitle: 'Acquire rare high-level accounts with verified ownership checks, sell your ID directly to our desk, and unlock precision-tuned DPI sensitivity configurations.',
  heroBannerUrl: '/src/assets/images/hero_gaming_vault_1798516992480.jpg',
  heroPrimaryCta: 'Browse FF IDs',
  heroSecondaryCta: 'Sensitivity Store',
  showFeaturedSection: true,
  showLatestSection: true,
  showSensitivitySection: true,
  showOffersSection: true,
  showReviewsSection: true,
  showFaqSection: true,
  specialOfferTitle: 'Season Bundle Savings',
  specialOfferSubtitle: 'Save up to 25% on pro-tuned sensitivity bundles paired with device DPI guides.',
  specialOfferDiscountLabel: 'Up to 25% Off',
  footerDescription: 'M1NX STORE is an independent Free Fire account exchange and sensitivity configuration storefront serving players across India.',
  contactEmail: 'support@m1nxstore.in',
  whatsappNumber: '+919876543210',
  whatsappChannelUrl: '',
  telegramUrl: 'https://t.me/m1nxstore',
  instagramUrl: 'https://instagram.com/m1nxstore',
  youtubeUrl: 'https://youtube.com/@m1nxstore',
  discordUrl: 'https://discord.gg/m1nxstore',
  supportHours: '10:00 AM – 11:00 PM IST Daily',
  upiId: 'm1nxstore@upi',
  upiPayeeName: 'M1NX STORE',
  upiQrImageUrl: '',
  razorpayEnabled: false,
  razorpayKeyId: '',
  termsContent: '',
  privacyContent: '',
  faqs: [],
};

export default function App() {
  const [route, setRoute] = useState<PageRoute>(() => hashToRoute(window.location.hash));
  const [settings, setSettings] = useState<SiteSettings>(FALLBACK_SETTINGS);
  const [accounts, setAccounts] = useState<FFAccount[]>([]);
  const [sensitivity, setSensitivity] = useState<SensitivityProduct[]>([]);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState('');
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [passcodeAdmin, setPasscodeAdmin] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [checkoutTarget, setCheckoutTarget] = useState<CheckoutTarget | null>(null);

  const routeRef = useRef<PageRoute>(route);
  const authOpenRef = useRef(authModalOpen);
  const checkoutRef = useRef<CheckoutTarget | null>(checkoutTarget);

  routeRef.current = route;
  authOpenRef.current = authModalOpen;
  checkoutRef.current = checkoutTarget;

  const navigate = useCallback((next: PageRoute, options?: { replace?: boolean }) => {
    const nextHash = routeToHash(next);
    const sameRoute = routeKey(next) === routeKey(routeRef.current);
    const currentState = (window.history.state || {}) as Record<string, unknown>;
    const shouldReplace =
      Boolean(options?.replace) ||
      Boolean(currentState['m1nxMenu']) ||
      Boolean(currentState['m1nxOverlay']);

    if (shouldReplace) {
      window.history.replaceState({ m1nxRoute: next }, '', nextHash);
    } else if (!sameRoute) {
      window.history.pushState({ m1nxRoute: next }, '', nextHash);
    }

    setRoute(next);
    setAuthModalOpen(false);
    setCheckoutTarget(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openAuthModal = useCallback(() => {
    if (!authOpenRef.current) {
      window.history.pushState(
        { m1nxRoute: routeRef.current, m1nxOverlay: 'auth' },
        '',
        routeToHash(routeRef.current)
      );
      setAuthModalOpen(true);
    }
  }, []);

  const closeAuthModal = useCallback(() => {
    const st = (window.history.state || {}) as Record<string, unknown>;
    setAuthModalOpen(false);
    if (st['m1nxOverlay'] === 'auth') {
      window.history.back();
    }
  }, []);

  const openCheckout = useCallback((target: CheckoutTarget) => {
    if (!checkoutRef.current) {
      window.history.pushState(
        { m1nxRoute: routeRef.current, m1nxOverlay: 'checkout' },
        '',
        routeToHash(routeRef.current)
      );
    }
    setCheckoutTarget(target);
  }, []);

  const closeCheckout = useCallback(() => {
    const st = (window.history.state || {}) as Record<string, unknown>;
    setCheckoutTarget(null);
    if (st['m1nxOverlay'] === 'checkout') {
      window.history.back();
    }
  }, []);

  useEffect(() => {
    const initialRoute = hashToRoute(window.location.hash);
    window.history.replaceState({ m1nxRoute: initialRoute }, '', routeToHash(initialRoute));

    const handlePopState = (event: PopStateEvent) => {
      const st = (event.state || {}) as Record<string, unknown>;
      const overlay = st['m1nxOverlay'];

      if (checkoutRef.current && overlay !== 'checkout') {
        setCheckoutTarget(null);
      }
      if (authOpenRef.current && overlay !== 'auth') {
        setAuthModalOpen(false);
      }

      if (st['m1nxMenu']) {
        return;
      }

      const nextRoute =
        st['m1nxRoute'] && typeof st['m1nxRoute'] === 'object'
          ? (st['m1nxRoute'] as PageRoute)
          : hashToRoute(window.location.hash);

      setRoute(nextRoute);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const loadStorefront = useCallback(async () => {
    setApiError('');
    try {
      const responses = await Promise.all([
        fetch('/api/settings'),
        fetch('/api/accounts'),
        fetch('/api/sensitivity'),
        fetch('/api/reviews'),
      ]);
      const [settingsRes, accRes, sensRes, revRes] = await Promise.all(
        responses.map(async (r) => {
          const text = await r.text();
          let parsed: Record<string, any> | null = null;
          if (text) {
            try {
              parsed = JSON.parse(text) as Record<string, any>;
            } catch {
              parsed = null;
            }
          }
          if (!r.ok) {
            const snippet = text.replace(/\s+/g, ' ').trim().slice(0, 140);
            throw new Error(
              parsed?.error || `API HTTP ${r.status}${snippet ? `: ${snippet}` : ''}`
            );
          }
          if (!parsed) {
            throw new Error(`API HTTP ${r.status}: Expected JSON response from /api.`);
          }
          return parsed;
        })
      );
      if (settingsRes.settings) setSettings(settingsRes.settings);
      if (Array.isArray(accRes.accounts)) setAccounts(accRes.accounts);
      if (Array.isArray(sensRes.products)) setSensitivity(sensRes.products);
      if (Array.isArray(revRes.reviews)) setReviews(revRes.reviews);
    } catch (err) {
      console.error('Storefront load failed:', err);
      const message = err instanceof Error ? err.message : '';
      setApiError(
        message ||
          'Store backend (/api) could not be reached on this host. Check your deployment logs and Environment Variables.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const syncMe = useCallback(async () => {
    try {
      const res = await authFetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    void loadStorefront();
  }, [loadStorefront]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        void syncMe();
      } else {
        setUser(null);
      }
    });
    return () => unsub();
  }, [syncMe]);

  useEffect(() => {
    document.title = `${settings.siteName} — Free Fire Accounts & Sensitivity Marketplace`;
  }, [settings.siteName]);

  return (
    <div className={`relative min-h-screen flex flex-col bg-[#080212] text-[#f8fafc] ${settings.rgbEffectsEnabled ? '' : 'rgb-disabled'}`}>
      <RgbBackdrop />
      <div className="relative z-10 flex flex-col min-h-screen">
        <Navbar
          route={route}
          onNavigate={navigate}
          settings={settings}
          user={user}
          passcodeAdmin={passcodeAdmin}
          onOpenAuth={openAuthModal}
        />

        {apiError && (
          <div
            role="alert"
            className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-4"
          >
            <div className="rounded-xl px-4 py-3 bg-red-500/15 border border-red-500/40 text-xs sm:text-sm text-red-200 font-medium">
              {apiError}
            </div>
          </div>
        )}

        <div key={route.page} className="flex-1 page-enter">
        {route.page === 'home' && (
          <HomePage
            settings={settings}
            accounts={accounts}
            sensitivity={sensitivity}
            reviews={reviews}
            loading={loading}
            onNavigate={navigate}
            onBuyAccount={(account) => openCheckout({ type: 'ff_account', account })}
            onBuySensitivity={(pack) => openCheckout({ type: 'sensitivity', sensitivity: pack })}
            onBuyDiamond={(diamond, playerUid) => openCheckout({ type: 'diamond', diamond, playerUid })}
          />
        )}

        {route.page === 'accounts' && (
          <MarketplacePage
            accounts={accounts}
            loading={loading}
            onSelect={(acc) => navigate({ page: 'account-detail', idOrSlug: acc.slug })}
            onOpenSell={() => navigate({ page: 'sell' })}
          />
        )}

        {route.page === 'account-detail' && (
          <AccountDetailPage
            idOrSlug={route.idOrSlug}
            settings={settings}
            onBack={() => navigate({ page: 'accounts' })}
            onSelectRelated={(acc) => navigate({ page: 'account-detail', idOrSlug: acc.slug })}
            onBuyNow={(account) => openCheckout({ type: 'ff_account', account })}
          />
        )}

        {route.page === 'sensitivity' && (
          <SensitivityPage
            products={sensitivity}
            loading={loading}
            onSelect={(pack) => navigate({ page: 'sensitivity-detail', idOrSlug: pack.slug })}
            onBuyNow={(pack) => openCheckout({ type: 'sensitivity', sensitivity: pack })}
          />
        )}

        {route.page === 'sensitivity-detail' && (
          <SensitivityDetailPage
            idOrSlug={route.idOrSlug}
            onBack={() => navigate({ page: 'sensitivity' })}
            onBuyNow={(pack) => openCheckout({ type: 'sensitivity', sensitivity: pack })}
            onOpenAuth={openAuthModal}
          />
        )}

        {route.page === 'diamonds' && (
          <DiamondsPage
            onBuyDiamond={(diamond, playerUid) =>
              openCheckout({ type: 'diamond', diamond, playerUid })
            }
          />
        )}

        {route.page === 'sell' && <SellIdPage user={user} />}

        {route.page === 'track' && <TrackOrderPage initialCode={route.initialCode} />}

        {route.page === 'support' && <SupportPage settings={settings} user={user} />}

        {route.page === 'dashboard' && user && (
          <AccountDashboardPage
            user={user}
            initialTab={route.tab}
            onUserUpdated={setUser}
            onTrackOrder={(code) => navigate({ page: 'track', initialCode: code })}
            onOpenAdmin={() => navigate({ page: 'admin' })}
            onSignedOut={() => {
              setUser(null);
              navigate({ page: 'home' });
            }}
          />
        )}

        {route.page === 'dashboard' && !user && (
          <TrackOrderPage />
        )}

        {route.page === 'admin' && (
          <AdminDashboardPage
            user={user}
            passcodeAdmin={passcodeAdmin}
            onPasscodeAdminChange={setPasscodeAdmin}
            settings={settings}
            onSettingsSaved={setSettings}
            onStorefrontChanged={loadStorefront}
            onOpenAuth={openAuthModal}
          />
        )}

        {route.page === 'legal' && (
          <LegalPage doc={route.doc} settings={settings} onBack={() => navigate({ page: 'home' })} />
        )}
      </div>

      <Footer settings={settings} onNavigate={navigate} />
      </div>

      {authModalOpen && (
        <AuthModal
          onClose={closeAuthModal}
          onSuccess={() => {
            void syncMe();
          }}
        />
      )}

      {checkoutTarget && (
        <CheckoutModal
          target={checkoutTarget}
          settings={settings}
          user={user}
          onClose={closeCheckout}
          onOrderCreated={(orderCode) => {
            navigate({ page: 'track', initialCode: orderCode }, { replace: true });
          }}
        />
      )}
    </div>
  );
}
