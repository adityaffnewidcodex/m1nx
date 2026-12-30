import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Home,
  ShoppingBag,
  Repeat,
  Crosshair,
  Gem,
  Headphones,
  ShieldCheck,
  User,
  Menu,
  X,
  ClipboardList,
} from 'lucide-react';
import { BrandLogo } from './BrandMark';
import type { CurrentUser, SiteSettings } from '../types/store';

export type PageRoute =
  | { page: 'home' }
  | { page: 'accounts' }
  | { page: 'account-detail'; idOrSlug: string }
  | { page: 'sensitivity' }
  | { page: 'sensitivity-detail'; idOrSlug: string }
  | { page: 'diamonds' }
  | { page: 'sell' }
  | { page: 'track'; initialCode?: string }
  | { page: 'support' }
  | { page: 'dashboard'; tab?: string }
  | { page: 'admin'; tab?: string }
  | { page: 'legal'; doc: 'terms' | 'privacy' };

interface NavbarProps {
  route: PageRoute;
  onNavigate: (next: PageRoute) => void;
  settings: SiteSettings;
  user: CurrentUser | null;
  passcodeAdmin: boolean;
  onOpenAuth: () => void;
}

export function Navbar({ route, onNavigate, settings, user, passcodeAdmin, onOpenAuth }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const mobileOpenRef = useRef(mobileOpen);
  const notifOpenRef = useRef(notifOpen);
  mobileOpenRef.current = mobileOpen;
  notifOpenRef.current = notifOpen;

  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const st = (event.state || {}) as Record<string, unknown>;
      const menu = st['m1nxMenu'];
      if (mobileOpenRef.current && menu !== 'mobile') {
        setMobileOpen(false);
      }
      if (notifOpenRef.current && menu !== 'notif') {
        setNotifOpen(false);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const toggleMobileMenu = () => {
    if (mobileOpen) {
      const st = (window.history.state || {}) as Record<string, unknown>;
      setMobileOpen(false);
      if (st['m1nxMenu'] === 'mobile') window.history.back();
    } else {
      setNotifOpen(false);
      window.history.pushState(
        { m1nxRoute: route, m1nxMenu: 'mobile' },
        '',
        window.location.hash || '#/'
      );
      setMobileOpen(true);
    }
  };

  const toggleNotif = () => {
    if (notifOpen) {
      const st = (window.history.state || {}) as Record<string, unknown>;
      setNotifOpen(false);
      if (st['m1nxMenu'] === 'notif') window.history.back();
    } else {
      setMobileOpen(false);
      window.history.pushState(
        { m1nxRoute: route, m1nxMenu: 'notif' },
        '',
        window.location.hash || '#/'
      );
      setNotifOpen(true);
    }
  };

  const navItems: Array<{ label: string; icon: typeof Home; target: PageRoute; active: boolean }> = [
    { label: 'Home', icon: Home, target: { page: 'home' }, active: route.page === 'home' },
    {
      label: 'Buy ID',
      icon: ShoppingBag,
      target: { page: 'accounts' },
      active: route.page === 'accounts' || route.page === 'account-detail',
    },
    { label: 'Sell ID', icon: Repeat, target: { page: 'sell' }, active: route.page === 'sell' },
    {
      label: 'Sensitivity',
      icon: Crosshair,
      target: { page: 'sensitivity' },
      active: route.page === 'sensitivity' || route.page === 'sensitivity-detail',
    },
    {
      label: 'Diamonds',
      icon: Gem,
      target: { page: 'diamonds' },
      active: route.page === 'diamonds',
    },
    {
      label: 'Orders',
      icon: ClipboardList,
      target: user ? { page: 'dashboard', tab: 'orders' } : { page: 'track' },
      active: route.page === 'track' || route.page === 'dashboard',
    },
    { label: 'Support', icon: Headphones, target: { page: 'support' }, active: route.page === 'support' },
    { label: 'Admin', icon: ShieldCheck, target: { page: 'admin' }, active: route.page === 'admin' },
  ];

  const handleNav = (target: PageRoute) => {
    setMobileOpen(false);
    setNotifOpen(false);
    onNavigate(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="sticky top-0 z-40">
      <header className="glass-panel relative">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-7 h-[66px] sm:h-[68px] flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Brand Logo */}
          <button
            type="button"
            onClick={() => handleNav({ page: 'home' })}
            className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 rounded-lg shrink-0"
          >
            <BrandLogo name={settings.siteName} logoUrl={settings.logoUrl} />
          </button>

          {/* Center: Angled Gaming Nav Strip */}
          <nav
            aria-label="Primary"
            className="hidden lg:flex items-center gap-1 xl:gap-2 px-3 py-1.5 rounded-xl bg-[#16082c]/85 border border-purple-500/30 shadow-[0_0_24px_-10px_rgba(168,85,247,0.75)]"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleNav(item.target)}
                  className={`relative inline-flex items-center gap-1.5 px-2 xl:px-3 py-2 rounded-lg text-[12.5px] xl:text-[13px] font-semibold whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-400 ${
                    item.active
                      ? 'text-yellow-300 bg-yellow-400/10'
                      : 'text-zinc-200 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 shrink-0 ${
                      item.active ? 'text-yellow-400' : 'text-purple-300'
                    }`}
                  />
                  <span>{item.label}</span>
                  {item.active && (
                    <span
                      className="absolute left-2 right-2 -bottom-1.5 h-[2.5px] rounded-full bg-gradient-to-r from-yellow-400 via-amber-300 to-yellow-400 shadow-[0_0_10px_rgba(250,204,21,0.95)]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Bell + Gold Login / Register */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0 relative">
            <div className="relative">
              <button
                type="button"
                onClick={toggleNotif}
                aria-label="Store announcements"
                className="relative p-2 rounded-lg bg-[#190932] hover:bg-[#240d47] border border-purple-500/35 text-zinc-100 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {settings.announcementEnabled && settings.announcementText && (
                  <span
                    className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-[#190932] rgb-pulse"
                    aria-hidden="true"
                  />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl portal-panel z-50">
                  <div className="portal-panel-inner p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-yellow-300 uppercase tracking-wider">Store Updates</span>
                      <button
                        type="button"
                        onClick={toggleNotif}
                        className="text-zinc-400 hover:text-white"
                        aria-label="Close announcements"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-zinc-200 leading-relaxed">
                      {settings.announcementText || 'New verified Free Fire IDs and sensitivity packs available daily.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleNav({ page: 'accounts' })}
                      className="w-full py-2 rounded-lg text-xs btn-gold"
                    >
                      Browse Latest Drops
                    </button>
                  </div>
                </div>
              )}
            </div>

            {passcodeAdmin || user?.role === 'admin' ? (
              <button
                type="button"
                onClick={() => handleNav({ page: 'admin' })}
                className="btn-gold inline-flex items-center gap-1.5 px-3 sm:px-5 py-2 sm:py-2.5 rounded-lg text-xs sm:text-[13px] whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span className="sm:hidden">Admin</span>
                <span className="hidden sm:inline">Admin Panel</span>
              </button>
            ) : user ? (
              <button
                type="button"
                onClick={() => handleNav({ page: 'dashboard' })}
                className="btn-gold inline-flex items-center gap-1.5 px-3 sm:px-5 py-2 sm:py-2.5 rounded-lg text-xs sm:text-[13px] whitespace-nowrap shrink-0"
              >
                <User className="w-4 h-4 shrink-0" />
                <span className="sm:hidden">Account</span>
                <span className="hidden sm:inline">My Account</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenAuth}
                className="btn-gold inline-flex items-center gap-1.5 px-3 sm:px-5 py-2 sm:py-2.5 rounded-lg text-xs sm:text-[13px] whitespace-nowrap shrink-0"
              >
                <User className="w-4 h-4 shrink-0" />
                <span className="sm:hidden">Login</span>
                <span className="hidden sm:inline">Login / Register</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleMobileMenu}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="lg:hidden p-2 rounded-lg bg-[#190932] border border-purple-500/40 text-zinc-100 hover:text-yellow-300"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-purple-500/30 bg-[#0d041d] px-4 py-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleNav(item.target)}
                  className={`w-full flex items-center gap-2.5 text-left px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
                    item.active
                      ? 'bg-yellow-400/15 text-yellow-300 border border-yellow-400/30'
                      : 'text-zinc-200 hover:bg-purple-500/15 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}
        <div className="rgb-beam-line" aria-hidden="true" />
      </header>
    </div>
  );
}
