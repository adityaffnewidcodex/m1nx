import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2, Upload, Video } from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { uploadFileWithProgress } from '../../utils/upload';
import { formatInr } from '../../utils/marketplace';
import type { FFAccount } from '../../types/store';

interface AdminAccountsTabProps {
  accounts: FFAccount[];
  onRefresh: () => void;
}

const emptyForm = {
  title: '',
  description: '',
  priceInr: '',
  originalPriceInr: '',
  accountLevel: '70',
  charactersCount: '35',
  gunSkinsCount: '150',
  bundlesCount: '80',
  primeLevel: '0',
  yearsOld: '',
  rareItems: '',
  loginMethod: 'Google',
  status: 'Available' as 'Available' | 'Sold',
  featured: false,
  bestSeller: false,
  images: [] as string[],
  videoUrl: '',
};

export function AdminAccountsTab({ accounts, onRefresh }: AdminAccountsTabProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setError('');
    setShowForm(true);
  };

  const openEdit = (acc: FFAccount) => {
    setEditingId(acc.id);
    setForm({
      title: acc.title,
      description: acc.description,
      priceInr: String(acc.priceInr),
      originalPriceInr: acc.originalPriceInr ? String(acc.originalPriceInr) : '',
      accountLevel: String(acc.accountLevel),
      charactersCount: String(acc.charactersCount),
      gunSkinsCount: String(acc.gunSkinsCount),
      bundlesCount: String(acc.bundlesCount),
      primeLevel: String(acc.primeLevel ?? 0),
      yearsOld: acc.yearsOld || '',
      rareItems: acc.rareItems,
      loginMethod: acc.loginMethod,
      status: acc.status,
      featured: acc.featured,
      bestSeller: acc.bestSeller,
      images: acc.images || [],
      videoUrl: acc.videoUrl || '',
    });
    setError('');
    setShowForm(true);
  };

  const handleImages = async (fileList: FileList | null) => {
    if (!fileList) return;
    const files = Array.from(fileList).slice(0, Math.max(0, 10 - form.images.length));
    setError('');
    for (const file of files) {
      setUploadPct(0);
      try {
        const res = await uploadFileWithProgress('/api/uploads/media', file, setUploadPct, true);
        if (res.url) {
          setForm((prev) => ({ ...prev, images: [...prev.images, res.url!] }));
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Image upload failed.');
        break;
      }
    }
    setUploadPct(null);
  };

  const handleVideo = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 30 * 1024 * 1024) {
      setError('Video must be 30 MB or smaller.');
      return;
    }
    setError('');
    setUploadPct(0);
    try {
      const res = await uploadFileWithProgress('/api/uploads/media', file, setUploadPct, true);
      if (res.url) setForm((prev) => ({ ...prev, videoUrl: res.url! }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video upload failed.');
    } finally {
      setUploadPct(null);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        priceInr: Number(form.priceInr),
        originalPriceInr: form.originalPriceInr ? Number(form.originalPriceInr) : null,
        accountLevel: Number(form.accountLevel),
        charactersCount: Number(form.charactersCount),
        gunSkinsCount: Number(form.gunSkinsCount),
        bundlesCount: Number(form.bundlesCount),
        primeLevel: Math.max(0, Number(form.primeLevel) || 0),
        yearsOld: form.yearsOld.trim(),
        rareItems: form.rareItems.trim(),
        loginMethod: form.loginMethod.trim(),
        status: form.status,
        featured: form.featured,
        bestSeller: form.bestSeller,
        images: form.images,
        videoUrl: form.videoUrl || null,
      };
      const url = editingId ? `/api/admin/accounts/${editingId}` : '/api/admin/accounts';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await authFetch(url, { method, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save account.');
      setShowForm(false);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save FF ID.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: number) => {
    setError('');
    const res = await authFetch(`/api/admin/accounts/${id}`, { method: 'DELETE' });
    if (res.ok) onRefresh();
    else setError('Failed to delete listing.');
  };

  const toggleStatus = async (acc: FFAccount) => {
    const next = acc.status === 'Available' ? 'Sold' : 'Available';
    const res = await authFetch(`/api/admin/accounts/${acc.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) onRefresh();
  };

  const toggleFeatured = async (acc: FFAccount) => {
    const res = await authFetch(`/api/admin/accounts/${acc.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ featured: !acc.featured }),
    });
    if (res.ok) onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-xl font-bold text-white">FF ID Listings ({accounts.length})</h2>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>Add FF Account</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-lg px-4 py-3 bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {error}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSave} className="rounded-xl p-6 bg-[#111116] border border-violet-500/40 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-white">
              {editingId ? 'Edit FF Account' : 'Publish New FF Account'}
            </h3>
            <button type="button" onClick={() => setShowForm(false)} className="text-xs text-zinc-400 hover:text-white">
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              required
              placeholder="Product title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white"
            />
            <select
              value={form.loginMethod}
              onChange={(e) => setForm({ ...form, loginMethod: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white"
            >
              <option value="Google">Google</option>
              <option value="Facebook">Facebook</option>
              <option value="VK">VK</option>
              <option value="Apple">Apple</option>
              <option value="Twitter / X">Twitter / X</option>
            </select>
          </div>

          <textarea
            required
            rows={3}
            placeholder="Full account description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white"
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Price (₹)</label>
              <input type="number" required value={form.priceInr} onChange={(e) => setForm({ ...form, priceInr: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm font-mono-tabular text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">MRP (₹)</label>
              <input type="number" value={form.originalPriceInr} onChange={(e) => setForm({ ...form, originalPriceInr: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm font-mono-tabular text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Level</label>
              <input type="number" required value={form.accountLevel} onChange={(e) => setForm({ ...form, accountLevel: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm font-mono-tabular text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Characters</label>
              <input type="number" required value={form.charactersCount} onChange={(e) => setForm({ ...form, charactersCount: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm font-mono-tabular text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Gun Skins</label>
              <input type="number" required value={form.gunSkinsCount} onChange={(e) => setForm({ ...form, gunSkinsCount: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm font-mono-tabular text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Bundles</label>
              <input type="number" required value={form.bundlesCount} onChange={(e) => setForm({ ...form, bundlesCount: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm font-mono-tabular text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Prime Level</label>
              <input type="number" min={0} max={20} placeholder="e.g. 8" value={form.primeLevel} onChange={(e) => setForm({ ...form, primeLevel: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm font-mono-tabular text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Years Old</label>
              <input type="text" placeholder="e.g. 5 Years" value={form.yearsOld} onChange={(e) => setForm({ ...form, yearsOld: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
            </div>
          </div>

          <input
            placeholder="Rare items information (e.g. Draco AK Lv7, Hip Hop Bundle)"
            value={form.rareItems}
            onChange={(e) => setForm({ ...form, rareItems: e.target.value })}
            className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white"
          />

          <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-300">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.featured} onChange={(e) => setForm({ ...form, featured: e.target.checked })} />
              Featured Product
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form.bestSeller} onChange={(e) => setForm({ ...form, bestSeller: e.target.checked })} />
              Best Seller
            </label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as 'Available' | 'Sold' })}
              className="px-3 py-1.5 rounded bg-[#0b0b10] border border-white/10 text-white"
            >
              <option value="Available">Available</option>
              <option value="Sold">Sold</option>
            </select>
          </div>

          <div className="flex flex-wrap gap-3">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-xs text-zinc-200 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Images ({form.images.length}/10)</span>
              <input type="file" multiple accept="image/*" onChange={(e) => handleImages(e.target.files)} className="sr-only" />
            </label>
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-xs text-zinc-200 cursor-pointer">
              <Video className="w-3.5 h-3.5" />
              <span>{form.videoUrl ? 'Replace Video' : 'Upload Video (≤30MB)'}</span>
              <input type="file" accept="video/mp4,video/webm,video/quicktime" onChange={(e) => handleVideo(e.target.files?.[0])} className="sr-only" />
            </label>
          </div>

          {uploadPct !== null && (
            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div className="h-full bg-cyan-400" style={{ width: `${uploadPct}%` }} />
            </div>
          )}

          {form.images.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {form.images.map((url, idx) => (
                <div key={`${url}-${idx}`} className="relative w-16 h-12 rounded overflow-hidden border border-white/15">
                  <img src={url} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, images: p.images.filter((_, i) => i !== idx) }))}
                    aria-label="Remove image"
                    className="absolute top-0.5 right-0.5 p-0.5 rounded bg-black/80 text-red-300"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || uploadPct !== null}
            className="px-6 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold"
          >
            {busy ? 'Saving...' : editingId ? 'Save Account Changes' : 'Publish FF Account'}
          </button>
        </form>
      )}

      <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#111116]">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-white/10 text-xs text-zinc-400 bg-[#14141c]">
            <tr>
              <th className="py-3 px-4">Account</th>
              <th className="py-3 px-4">Level</th>
              <th className="py-3 px-4">Price</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Featured</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {accounts.map((acc) => (
              <tr key={acc.id}>
                <td className="py-3 px-4 font-medium text-white max-w-xs truncate">{acc.title}</td>
                <td className="py-3 px-4 font-mono-tabular text-zinc-300">
                  <div>Lv.{acc.accountLevel}</div>
                  {((acc.primeLevel ?? 0) > 0 || acc.yearsOld) && (
                    <div className="text-[11px] text-cyan-300/90 font-sans">
                      {(acc.primeLevel ?? 0) > 0 ? `Prime ${acc.primeLevel}` : ''}
                      {(acc.primeLevel ?? 0) > 0 && acc.yearsOld ? ' · ' : ''}
                      {acc.yearsOld || ''}
                    </div>
                  )}
                </td>
                <td className="py-3 px-4 font-mono-tabular text-white">{formatInr(acc.priceInr)}</td>
                <td className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleStatus(acc)}
                    className={`text-xs font-semibold underline underline-offset-4 ${
                      acc.status === 'Available' ? 'text-cyan-300' : 'text-red-400'
                    }`}
                  >
                    {acc.status}
                  </button>
                </td>
                <td className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleFeatured(acc)}
                    className={`text-xs font-medium ${acc.featured ? 'text-violet-300' : 'text-zinc-500'}`}
                  >
                    {acc.featured ? 'Featured' : 'Standard'}
                  </button>
                </td>
                <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                  <button type="button" onClick={() => openEdit(acc)} aria-label={`Edit ${acc.title}`} className="p-1.5 text-zinc-300 hover:text-white">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => handleDelete(acc.id)} aria-label={`Delete ${acc.title}`} className="p-1.5 text-red-400 hover:text-red-300">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
