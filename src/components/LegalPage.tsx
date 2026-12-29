import { ArrowLeft } from 'lucide-react';
import type { SiteSettings } from '../types/store';

export function LegalPage({
  doc,
  settings,
  onBack,
}: {
  doc: 'terms' | 'privacy';
  settings: SiteSettings;
  onBack: () => void;
}) {
  const title = doc === 'terms' ? 'Terms & Conditions' : 'Privacy Policy';
  const body = doc === 'terms' ? settings.termsContent : settings.privacyContent;

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Store</span>
      </button>
      <div className="rounded-2xl p-8 bg-[#111116] border border-white/10 space-y-5">
        <h1 className="font-display text-3xl font-bold text-white">{title}</h1>
        <p className="text-sm text-zinc-300 leading-relaxed whitespace-pre-line">{body}</p>
        <p className="text-xs text-zinc-500 pt-4 border-t border-white/10">
          {settings.siteName} · Contact: {settings.contactEmail}
        </p>
      </div>
    </main>
  );
}
