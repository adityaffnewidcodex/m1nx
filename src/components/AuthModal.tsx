import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  loginWithEmail,
  resetPasswordByEmail,
  signUpWithEmail,
} from '../lib/firebase';

interface AuthModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export function AuthModal({ onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (mode === 'reset') {
        await resetPasswordByEmail(email);
        setNotice('If an account exists for that email, a password reset link has been sent.');
      } else if (mode === 'register') {
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters.');
        }
        await signUpWithEmail(name, email, password);
        onSuccess();
        onClose();
      } else {
        await loginWithEmail(email, password);
        onSuccess();
        onClose();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Authentication failed.';
      if (message.includes('auth/operation-not-allowed')) {
        setError('Email/Password sign-in is not yet enabled in Firebase Authentication.');
      } else {
        setError(message.replace(/^Firebase:\s*/i, ''));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Account sign in"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#111116] border border-white/15 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <h2 className="font-display text-lg font-semibold text-white">
            {mode === 'login' ? 'Sign In' : mode === 'register' ? 'Create Account' : 'Reset Password'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div role="alert" className="rounded-lg px-3.5 py-2.5 bg-red-500/10 border border-red-500/30 text-xs text-red-300">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-lg px-3.5 py-2.5 bg-cyan-500/10 border border-cyan-400/30 text-xs text-cyan-200">
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-xs font-medium text-zinc-300 mb-1.5">Full Name</label>
                <input
                  id="auth-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-xs font-medium text-zinc-300 mb-1.5">Email</label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
              />
            </div>

            {mode !== 'reset' && (
              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-zinc-300 mb-1.5">Password</label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white focus:outline-none focus:border-violet-500"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 px-4 rounded-lg btn-gold disabled:opacity-50 text-sm transition-all"
            >
              {busy
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                ? 'Create Account'
                : 'Send Reset Link'}
            </button>
          </form>

          <div className="flex items-center justify-between text-xs text-zinc-400 pt-1">
            {mode === 'login' ? (
              <>
                <button type="button" onClick={() => { setMode('register'); setError(''); }} className="hover:text-white">
                  Create account
                </button>
                <button type="button" onClick={() => { setMode('reset'); setError(''); }} className="hover:text-white">
                  Forgot password?
                </button>
              </>
            ) : (
              <button type="button" onClick={() => { setMode('login'); setError(''); setNotice(''); }} className="hover:text-white">
                Back to Sign In
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
