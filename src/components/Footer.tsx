import { Mail, MessageCircle } from 'lucide-react';
import { BrandLogo } from './BrandMark';
import { formatWhatsAppUrl, isSafeExternalUrl } from '../utils/marketplace';
import type { PageRoute } from './Navbar';
import type { SiteSettings } from '../types/store';

interface FooterProps {
  settings: SiteSettings;
  onNavigate: (next: PageRoute) => void;
}

export function Footer({ settings, onNavigate }: FooterProps) {
  const go = (target: PageRoute) => {
    onNavigate(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const whatsappChannelHref = isSafeExternalUrl(settings.whatsappChannelUrl)
    ? settings.whatsappChannelUrl!
    : formatWhatsAppUrl(settings.whatsappNumber, `Hi ${settings.siteName}, please share your WhatsApp Channel link!`);

  const socials = [
    { label: 'Instagram', url: settings.instagramUrl },
    { label: 'YouTube', url: settings.youtubeUrl },
    { label: 'Discord', url: settings.discordUrl },
    { label: 'WhatsApp Channel', url: whatsappChannelHref },
  ].filter((s) => isSafeExternalUrl(s.url));

  return (
    <footer className="relative bg-[#090214]/95 backdrop-blur-md mt-16">
      <div className="rgb-beam-line" aria-hidden="true" />
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-7 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        <div className="space-y-4">
          <BrandLogo name={settings.siteName} logoUrl={settings.logoUrl} />
          <p className="text-sm text-zinc-400 leading-relaxed max-w-xs">
            {settings.footerDescription}
          </p>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold text-white mb-4">Marketplace</h3>
          <ul className="space-y-2.5 text-sm text-zinc-400">
            <li>
              <button type="button" onClick={() => go({ page: 'accounts' })} className="hover:text-white transition-colors">
                Free Fire IDs
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go({ page: 'sensitivity' })} className="hover:text-white transition-colors">
                Sensitivity Store
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go({ page: 'diamonds' })} className="hover:text-white transition-colors">
                Free Fire Diamonds
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go({ page: 'sell' })} className="hover:text-white transition-colors">
                Sell Your ID
              </button>
            </li>
            <li>
              <button type="button" onClick={() => go({ page: 'track' })} className="hover:text-white transition-colors">
                Track Order
              </button>
            </li>
          </ul>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold text-white mb-4">Support</h3>
          <ul className="space-y-2.5 text-sm text-zinc-400">
            <li>
              <a
                href={formatWhatsAppUrl(settings.whatsappNumber, `Hi ${settings.siteName}, I need assistance.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 hover:text-white transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-cyan-400" />
                <span>WhatsApp Support</span>
              </a>
            </li>
            <li>
              <a
                href={whatsappChannelHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 hover:text-white transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-emerald-400" />
                <span>WhatsApp Channel</span>
              </a>
            </li>
            <li>
              <a
                href={`mailto:${settings.contactEmail}`}
                className="inline-flex items-center gap-2 hover:text-white transition-colors"
              >
                <Mail className="w-4 h-4 text-violet-400" />
                <span>{settings.contactEmail}</span>
              </a>
            </li>
            <li className="text-xs text-zinc-500 pt-1">{settings.supportHours}</li>
          </ul>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold text-white mb-4">Community & Policies</h3>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-zinc-400 mb-5">
            {socials.map((s) => (
              <a
                key={s.label}
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors underline underline-offset-4 decoration-white/15 hover:decoration-violet-400"
              >
                {s.label}
              </a>
            ))}
          </div>
          <div className="space-y-2 text-xs text-zinc-400">
            <div>
              <button type="button" onClick={() => go({ page: 'legal', doc: 'terms' })} className="hover:text-white transition-colors">
                Terms & Conditions
              </button>
            </div>
            <div>
              <button type="button" onClick={() => go({ page: 'legal', doc: 'privacy' })} className="hover:text-white transition-colors">
                Privacy Policy
              </button>
            </div>
            <div>
              <button type="button" onClick={() => go({ page: 'admin' })} className="hover:text-cyan-300 text-zinc-400 transition-colors">
                Admin Panel
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-white/5 py-5 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-500">
        <span>© {new Date().getFullYear()} {settings.siteName}. All rights reserved.</span>
        <span>Verified Indian Gaming Marketplace · Payments in INR (₹)</span>
      </div>
    </footer>
  );
}
