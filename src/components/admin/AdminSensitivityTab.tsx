import { useState, type FormEvent } from 'react';
import { FileText, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { authFetch } from '../../lib/firebase';
import { uploadFileWithProgress } from '../../utils/upload';
import { SENSITIVITY_CATEGORIES, calculateDiscountedPrice, formatInr } from '../../utils/marketplace';
import type { SensitivityProduct } from '../../types/store';

interface AdminSensitivityTabProps {
  products: SensitivityProduct[];
  onRefresh: () => void;
}

const emptyPack = {
  name: '',
  category: SENSITIVITY_CATEGORIES[0] as string,
  imageUrl: '/src/assets/images/sensitivity_pack_cover_1798516994455.jpg',
  description: '',
  deviceCompatibility: 'Android (4GB–12GB RAM)',
  dpiInfo: '600 DPI',
  generalSens: '100',
  redDotSens: '95',
  scope2xSens: '86',
  scope4xSens: '78',
  sniperScopeSens: '62',
  freeLookSens: '80',
  priceInr: '199',
  discountPercent: '0',
  status: 'Available' as 'Available' | 'Out of Stock',
  featured: false,
  bestSeller: false,
  downloadFileUrl: '',
  downloadFileName: '',
  downloadContentType: '',
};

export function AdminSensitivityTab({ products, onRefresh }: AdminSensitivityTabProps) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyPack);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyPack);
    setError('');
    setShowForm(true);
  };

  const openEdit = (p: SensitivityProduct & { downloadFileUrl?: string | null; downloadContentType?: string | null }) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      category: p.category,
      imageUrl: p.imageUrl,
      description: p.description,
      deviceCompatibility: p.deviceCompatibility,
      dpiInfo: p.dpiInfo,
      generalSens: String(p.generalSens),
      redDotSens: String(p.redDotSens),
      scope2xSens: String(p.scope2xSens),
      scope4xSens: String(p.scope4xSens),
      sniperScopeSens: String(p.sniperScopeSens),
      freeLookSens: String(p.freeLookSens),
      priceInr: String(p.priceInr),
      discountPercent: String(p.discountPercent),
      status: p.status,
      featured: p.featured,
      bestSeller: p.bestSeller,
      downloadFileUrl: p.downloadFileUrl || '',
      downloadFileName: p.downloadFileName || '',
      downloadContentType: p.downloadContentType || '',
    });
    setError('');
    setShowForm(true);
  };

  const handleCoverUpload = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setUploadPct(0);
    try {
      const res = await uploadFileWithProgress('/api/uploads/media', file, setUploadPct, true);
      if (res.url) setForm((prev) => ({ ...prev, imageUrl: res.url! }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cover upload failed.');
    } finally {
      setUploadPct(null);
    }
  };

  const handlePackFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setUploadPct(0);
    try {
      const res = await uploadFileWithProgress('/api/uploads/sensitivity-file', file, setUploadPct, true);
      if (res.fileKey) {
        setForm((prev) => ({
          ...prev,
          downloadFileUrl: res.fileKey!,
          downloadFileName: res.fileName || file.name,
          downloadContentType: res.contentType || 'application/octet-stream',
        }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Downloadable file upload failed.');
    } finally {
      setUploadPct(null);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload = {
        name: form.name.trim(),
        category: form.category,
        imageUrl: form.imageUrl,
        description: form.description.trim(),
        deviceCompatibility: form.deviceCompatibility.trim(),
        dpiInfo: form.dpiInfo.trim(),
        generalSens: Number(form.generalSens),
        redDotSens: Number(form.redDotSens),
        scope2xSens: Number(form.scope2xSens),
        scope4xSens: Number(form.scope4xSens),
        sniperScopeSens: Number(form.sniperScopeSens),
        freeLookSens: Number(form.freeLookSens),
        priceInr: Number(form.priceInr),
        discountPercent: Number(form.discountPercent),
        status: form.status,
        featured: form.featured,
        bestSeller: form.bestSeller,
        downloadFileUrl: form.downloadFileUrl || null,
        downloadFileName: form.downloadFileName || null,
        downloadContentType: form.downloadContentType || null,
      };
      const res = await authFetch(editingId ? `/api/admin/sensitivity/${editingId}` : '/api/admin/sensitivity', {
        method: editingId ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save pack.');
      setShowForm(false);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save sensitivity pack.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (id: number) => {
    const res = await authFetch(`/api/admin/sensitivity/${id}`, { method: 'DELETE' });
    if (res.ok) onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="font-display text-xl font-bold text-white">Sensitivity Packs ({products.length})</h2>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>Add Sensitivity Pack</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-lg px-4 py-3 bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {error}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSave} className="rounded-xl p-6 bg-[#111116] border border-blue-500/40 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-white">
              {editingId ? 'Edit Sensitivity Pack' : 'Create Sensitivity Pack'}
            </h3>
            <button type="button" onClick={() => setShowForm(false)} className="text-xs text-zinc-400 hover:text-white">
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input required placeholder="Pack name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white">
              {SENSITIVITY_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input required placeholder="Device compatibility" value={form.deviceCompatibility} onChange={(e) => setForm({ ...form, deviceCompatibility: e.target.value })} className="px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
            <input required placeholder="DPI info (e.g. 680 - 720 DPI)" value={form.dpiInfo} onChange={(e) => setForm({ ...form, dpiInfo: e.target.value })} className="px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />
          </div>

          <textarea required rows={3} placeholder="Pack description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3.5 py-2.5 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white" />

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
            {[
              ['generalSens', 'General'],
              ['redDotSens', 'Red Dot'],
              ['scope2xSens', '2X Scope'],
              ['scope4xSens', '4X Scope'],
              ['sniperScopeSens', 'Sniper'],
              ['freeLookSens', 'Free Look'],
            ].map(([key, label]) => (
              <div key={key}>
                <label className="block text-[11px] text-zinc-400 mb-1">{label}</label>
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={form[key as keyof typeof form] as string}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm font-mono-tabular text-white"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Price (₹)</label>
              <input type="number" required value={form.priceInr} onChange={(e) => setForm({ ...form, priceInr: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm font-mono-tabular text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Discount (%)</label>
              <input type="number" min={0} max={95} value={form.discountPercent} onChange={(e) => setForm({ ...form, discountPercent: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm font-mono-tabular text-white" />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Availability</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as 'Available' | 'Out of Stock' })} className="w-full px-3 py-2 rounded-lg bg-[#0b0b10] border border-white/10 text-sm text-white">
                <option value="Available">Available</option>
                <option value="Out of Stock">Out of Stock</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-xs text-zinc-200 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Cover Image</span>
              <input type="file" accept="image/*" onChange={(e) => handleCoverUpload(e.target.files?.[0])} className="sr-only" />
            </label>
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-400/30 text-xs text-cyan-200 cursor-pointer">
              <FileText className="w-3.5 h-3.5" />
              <span>{form.downloadFileName || 'Upload Downloadable File (PDF/TXT/Image)'}</span>
              <input type="file" accept=".pdf,.txt,image/png,image/jpeg,image/webp" onChange={(e) => handlePackFileUpload(e.target.files?.[0])} className="sr-only" />
            </label>
          </div>

          {uploadPct !== null && (
            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div className="h-full bg-cyan-400" style={{ width: `${uploadPct}%` }} />
            </div>
          )}

          <button type="submit" disabled={busy || uploadPct !== null} className="px-6 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">
            {busy ? 'Saving...' : editingId ? 'Save Pack' : 'Create Pack'}
          </button>
        </form>
      )}

      <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#111116]">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-white/10 text-xs text-zinc-400 bg-[#14141c]">
            <tr>
              <th className="py-3 px-4">Pack Name</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Price</th>
              <th className="py-3 px-4">File</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {products.map((p) => (
              <tr key={p.id}>
                <td className="py-3 px-4 font-medium text-white max-w-xs truncate">{p.name}</td>
                <td className="py-3 px-4 text-xs text-zinc-400">{p.category}</td>
                <td className="py-3 px-4 font-mono-tabular text-white">
                  {formatInr(calculateDiscountedPrice(p.priceInr, p.discountPercent))}
                </td>
                <td className="py-3 px-4 text-xs text-cyan-300">
                  {p.downloadFileName ? 'Attached' : 'None'}
                </td>
                <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                  <button type="button" onClick={() => openEdit(p)} aria-label={`Edit ${p.name}`} className="p-1.5 text-zinc-300 hover:text-white">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button type="button" onClick={() => handleDelete(p.id)} aria-label={`Delete ${p.name}`} className="p-1.5 text-red-400 hover:text-red-300">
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
