import { useState, type FormEvent } from 'react';
import { CheckCircle2, Mail, MessageCircle } from 'lucide-react';
import { optionalAuthFetch } from '../lib/firebase';
import { formatWhatsAppUrl, isSafeExternalUrl, validateEmailAddress } from '../utils/marketplace';
import type { CurrentUser, SiteSettings } from '../types/store';

interface SupportPageProps {
  settings: SiteSettings;
  user: CurrentUser | null;
}

export function SupportPage({ settings, user }: SupportPageProps) {
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [whatsapp, setWhatsapp] = useState(user?.phone || '');
  const [orderCode, setOrderCode] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ticketCode, setTicketCode] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (name.trim().length < 2) return setError('Please enter your name.');
    if (!validateEmailAddress(email)) return setError('Please enter a valid email address.');
    if (subject.trim().length < 3) return setError('Please add a brief subject.');
    if (message.trim().length < 10) return setError('Please describe your question (minimum 10 characters).');

    setSubmitting(true);
    try {
      const res = await optionalAuthFetch('/api/support/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          whatsapp: whatsapp.trim(),
          orderCode: orderCode.trim(),
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit enquiry.');
      setTicketCode(data.enquiry.ticketCode);
      setOrderCode('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send support message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="mb-10 max-w-2xl">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-white">Customer Support</h1>
        <p className="text-sm text-zinc-400 mt-2">
          Reach our support team directly via WhatsApp, WhatsApp Channel, email, or submit an order-linked enquiry below. {settings.supportHours}.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-12">
        <a
          href={formatWhatsAppUrl(settings.whatsappNumber, `Hi ${settings.siteName} Support, I need help.`)}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-xl p-6 bg-[#111116] border border-white/10 hover:border-cyan-400/60 transition-colors space-y-2"
        >
          <MessageCircle className="w-6 h-6 text-cyan-400" />
          <h2 className="font-display text-base font-semibold text-white">WhatsApp Support</h2>
          <p className="text-xs text-zinc-400">Fastest replies for payment checks and account handover.</p>
          <p className="text-xs font-mono-tabular text-cyan-300 pt-1">{settings.whatsappNumber}</p>
        </a>

        <a
          href={
            isSafeExternalUrl(settings.whatsappChannelUrl)
              ? settings.whatsappChannelUrl!
              : formatWhatsAppUrl(settings.whatsappNumber, `Hi ${settings.siteName}, please share your WhatsApp Channel link!`)
          }
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-xl p-6 bg-[#111116] border border-white/10 hover:border-emerald-400/60 transition-colors space-y-2"
        >
          <MessageCircle className="w-6 h-6 text-emerald-400" />
          <h2 className="font-display text-base font-semibold text-white">WhatsApp Channel</h2>
          <p className="text-xs text-zinc-400">Official store updates, new stock alerts, and diamond deals.</p>
          <p className="text-xs text-emerald-300 pt-1 truncate">{settings.whatsappChannelUrl || 'Join Official Channel'}</p>
        </a>

        <a
          href={`mailto:${settings.contactEmail}`}
          className="rounded-xl p-6 bg-[#111116] border border-white/10 hover:border-violet-400/60 transition-colors space-y-2"
        >
          <Mail className="w-6 h-6 text-violet-400" />
          <h2 className="font-display text-base font-semibold text-white">Email Support</h2>
          <p className="text-xs text-zinc-400">Order documentation, refunds, and seller queries.</p>
          <p className="text-xs text-violet-300 pt-1 truncate">{settings.contactEmail}</p>
        </a>
      </div>

      <div className="max-w-3xl rounded-xl p-6 sm:p-8 bg-[#111116] border border-white/10">
        <h2 className="font-display text-xl font-bold text-white mb-6">Send an Enquiry</h2>

        {ticketCode && (
          <div className="mb-6 rounded-lg p-4 bg-cyan-500/10 border border-cyan-400/30 flex items-center gap-3 text-sm text-cyan-200">
            <CheckCircle2 className="w-5 h-5 text-cyan-400 shrink-0" />
            <span>
              Enquiry received. Reference ticket: <strong className="font-mono-tabular text-white">{ticketCode}</strong>
            </span>
          </div>
        )}

        {error && (
          <div role="alert" className="mb-5 rounded-lg px-4 py-3 bg-red-500/10 border border-red-500/30 text-sm text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sup-name" className="block text-xs font-medium text-zinc-300 mb-1.5">Name *</label>
              <input
                id="sup-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
              />
            </div>
            <div>
              <label htmlFor="sup-email" className="block text-xs font-medium text-zinc-300 mb-1.5">Email *</label>
              <input
                id="sup-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sup-whatsapp" className="block text-xs font-medium text-zinc-300 mb-1.5">WhatsApp (optional)</label>
              <input
                id="sup-whatsapp"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="+91 ..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
              />
            </div>
            <div>
              <label htmlFor="sup-order" className="block text-xs font-medium text-zinc-300 mb-1.5">Order ID (optional)</label>
              <input
                id="sup-order"
                value={orderCode}
                onChange={(e) => setOrderCode(e.target.value)}
                placeholder="M1NX-2026-..."
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm font-mono-tabular text-white focus:outline-none focus:border-violet-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="sup-subject" className="block text-xs font-medium text-zinc-300 mb-1.5">Subject *</label>
            <input
              id="sup-subject"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Payment check, delivery update, or seller inquiry"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
            />
          </div>

          <div>
            <label htmlFor="sup-message" className="block text-xs font-medium text-zinc-300 mb-1.5">Message *</label>
            <textarea
              id="sup-message"
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-7 py-3 rounded-lg text-sm font-semibold bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white transition-colors"
          >
            {submitting ? 'Sending...' : 'Submit Support Enquiry'}
          </button>
        </form>
      </div>
    </main>
  );
}
