import React, { useState } from 'react';
import { FileDown, Printer, RefreshCw, ShieldAlert, X } from 'lucide-react';
import { QrCodeView } from './QrCodeView.tsx';
import { exportSingleSantriCardPdf } from '../lib/cardPdf.ts';
import { formatIDR } from '../lib/crypto.ts';
import {
  DEFAULT_PESANTREN_SETTINGS,
  type PesantrenSettings,
  type SantriCard,
  type SantriProfile,
} from '../types.ts';

interface SantriCardPreviewModalProps {
  santri: SantriProfile;
  activeCard?: SantriCard;
  schoolName?: string;
  pesantrenSettings?: PesantrenSettings;
  onClose: () => void;
  onReplaceCard?: (santri: SantriProfile, reason: string) => Promise<void>;
  canManage?: boolean;
}

export const SantriCardPreviewModal: React.FC<SantriCardPreviewModalProps> = ({
  santri,
  activeCard,
  schoolName,
  pesantrenSettings = DEFAULT_PESANTREN_SETTINGS,
  onClose,
  onReplaceCard,
  canManage = false,
}) => {
  const [reason, setReason] = useState('Kartu fisik hilang');
  const [replacing, setReplacing] = useState(false);
  const [showReplaceForm, setShowReplaceForm] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  const effectiveSettings: PesantrenSettings = schoolName
    ? { ...pesantrenSettings, schoolName }
    : pesantrenSettings;

  const handleDownloadPdf = async () => {
    setPdfError(null);
    setExportingPdf(true);
    try {
      await exportSingleSantriCardPdf(santri, activeCard, effectiveSettings);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : 'Gagal membuat file PDF kartu.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleReplace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onReplaceCard) return;
    setReplacing(true);
    try {
      await onReplaceCard(santri, reason);
      setShowReplaceForm(false);
    } finally {
      setReplacing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full p-6 space-y-6 my-8">
        <div className="flex items-center justify-between gap-4 no-print">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">
              Kartu Identitas & Pembayaran Santri
            </h3>
            <p className="text-sm text-slate-500">
              QR Code berisi token acak terenkripsi — bukan NIS atau nominal saldo mentah.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Printable PVC Card Mockup (Front & Back) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 print:grid-cols-2">
          {/* Card Front */}
          <div className="rounded-xl border border-slate-200 bg-gradient-to-br from-emerald-900 via-emerald-800 to-slate-900 text-white p-5 flex flex-col justify-between min-h-[228px]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-emerald-200 tracking-wide leading-snug">
                  {effectiveSettings.schoolName}
                </p>
                <p className="text-sm font-semibold text-white">Kartu Santri Cashless</p>
              </div>
              <span className="text-xs font-mono text-emerald-200 tabular-nums">
                {activeCard?.cardNumber || 'SP-ACTIVE'}
              </span>
            </div>

            <div className="flex items-center gap-4 my-3">
              <div className="w-16 h-20 rounded-lg bg-slate-100 overflow-hidden border border-white/20 shrink-0">
                {santri.photoUrl ? (
                  <img
                    src={santri.photoUrl}
                    alt={santri.fullName}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-700 font-bold text-lg">
                    {santri.fullName.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-base font-bold text-white leading-snug truncate">
                  {santri.fullName}
                </p>
                <p className="text-xs font-mono text-emerald-100 tabular-nums">
                  NIS: {santri.nis}
                </p>
                <p className="text-xs text-emerald-200 truncate">{santri.classRoom}</p>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs text-emerald-100/90 border-t border-white/15 pt-2.5">
              <span>{santri.gender === 'putra' ? 'Asrama Putra' : 'Asrama Putri'}</span>
              <span className="font-mono">VA: {santri.vaNumber}</span>
            </div>
          </div>

          {/* Card Back (Encrypted QR) */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between min-h-[228px]">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Token QR Terenkripsi</span>
              <span className="font-mono text-slate-700">
                {activeCard?.isActive === false ? 'NONAKTIF' : 'AKTIF'}
              </span>
            </div>

            <div className="flex items-center gap-4 my-2">
              <div className="p-2 border border-slate-200 rounded-lg bg-white shrink-0">
                <QrCodeView value={santri.activeQrToken} size={108} />
              </div>
              <div className="min-w-0 space-y-1.5">
                <p className="text-xs font-medium text-slate-700">
                  Wajib PIN {santri.pinLength} Digit saat Transaksi
                </p>
                <p className="text-xs font-mono text-slate-500 break-all">
                  {santri.activeQrToken}
                </p>
                <p className="text-xs text-slate-500">
                  Limit Harian: <span className="font-mono font-medium text-slate-800">{formatIDR(santri.dailyLimit)}</span>
                </p>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 border-t border-slate-100 pt-2">
              Jika kartu ini ditemukan, harap kembalikan ke Kantor Bendahara Pondok.
            </p>
          </div>
        </div>

        {/* Instant Card Replacement Workflow */}
        {canManage && showReplaceForm && (
          <form
            onSubmit={handleReplace}
            className="p-4 rounded-lg bg-amber-50 border border-amber-200 space-y-3 no-print"
          >
            <div className="flex items-start gap-2.5 text-amber-900">
              <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold">Blokir Kartu Lama & Terbitkan Kartu Baru</p>
                <p className="text-xs text-amber-800 mt-0.5">
                  Token QR lama langsung dinonaktifkan agar tidak bisa disalahgunakan. Saldo sebesar{' '}
                  <strong className="font-mono">{formatIDR(santri.balance)}</strong> otomatis berpindah ke kartu baru.
                </p>
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                maxLength={120}
                placeholder="Alasan penggantian (misal: Kartu hilang di masjid)"
                className="flex-1 px-3 py-2 text-sm bg-white border border-amber-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600"
              />
              <button
                type="submit"
                disabled={replacing}
                className="px-4 py-2 bg-amber-700 text-white text-sm font-medium rounded-lg hover:bg-amber-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {replacing ? 'Memproses...' : 'Konfirmasi Ganti Kartu'}
              </button>
              <button
                type="button"
                onClick={() => setShowReplaceForm(false)}
                className="px-3 py-2 text-sm text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Batal
              </button>
            </div>
          </form>
        )}

        {pdfError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 no-print">
            {pdfError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 no-print">
          {canManage && onReplaceCard ? (
            <button
              type="button"
              onClick={() => setShowReplaceForm((p) => !p)}
              className="inline-flex items-center gap-2 px-4 py-2 border border-amber-300 text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-lg text-sm font-medium transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Blokir / Ganti Kartu Baru
            </button>
          ) : (
            <div />
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-3.5 py-2 border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 rounded-lg text-sm font-medium transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print Browser
            </button>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-700 text-white hover:bg-emerald-800 rounded-lg text-sm font-medium transition-colors disabled:opacity-60 cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              {exportingPdf ? 'Membuat PDF...' : 'Unduh Kartu PDF'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
