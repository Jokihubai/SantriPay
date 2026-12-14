import React, { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CreditCard, Shield, SlidersHorizontal, Wallet } from 'lucide-react';
import { formatDateTimeID, formatIDR, getTodayDateKey } from '../lib/crypto.ts';
import { processTopup, updateSantriDailyLimit } from '../lib/ledgerService.ts';
import {
  TopupMethod,
  type LedgerTransaction,
  type SantriProfile,
  type ServiceFeeRecord,
  type TopupRecord,
  type WaNotification,
} from '../types.ts';

interface WaliPortalViewProps {
  userEmail: string;
  childrenSantri: SantriProfile[];
  transactions: LedgerTransaction[];
  topups: TopupRecord[];
  waNotifications: WaNotification[];
  serviceFees?: ServiceFeeRecord[];
}

export const WaliPortalView: React.FC<WaliPortalViewProps> = ({
  userEmail,
  childrenSantri,
  transactions,
  topups,
  waNotifications,
  serviceFees = [],
}) => {
  const [selectedId, setSelectedId] = useState<string>(childrenSantri[0]?.id || '');
  const activeChild = useMemo(
    () => childrenSantri.find((c) => c.id === selectedId) || childrenSantri[0] || null,
    [childrenSantri, selectedId]
  );

  const [limitValue, setLimitValue] = useState<string>('');
  const [topupAmount, setTopupAmount] = useState<string>('100000');
  const [savingLimit, setSavingLimit] = useState(false);
  const [processingVa, setProcessingVa] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const today = getTodayDateKey();

  const childTx = useMemo(
    () => transactions.filter((t) => t.santriId === activeChild?.id),
    [transactions, activeChild]
  );

  const childTopups = useMemo(
    () => topups.filter((tp) => tp.santriId === activeChild?.id),
    [topups, activeChild]
  );

  const childWa = useMemo(
    () => waNotifications.filter((w) => w.santriId === activeChild?.id),
    [waNotifications, activeChild]
  );

  const childServiceFees = useMemo(
    () => serviceFees.filter((sf) => sf.santriId === activeChild?.id),
    [serviceFees, activeChild]
  );

  if (!activeChild) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <Shield className="w-8 h-8 text-slate-400 mx-auto" />
        <h3 className="text-base font-semibold text-slate-900">
          Belum Ada Santri Terhubung ke Akun Wali ({userEmail})
        </h3>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Hubungi Admin Bendahara Pondok untuk menautkan email Anda pada profil putra/putri Anda, atau muat data contoh dari Dashboard Admin.
        </p>
      </div>
    );
  }

  const spentToday = activeChild.lastSpentDate === today ? activeChild.dailySpent : 0;
  const limitPct =
    activeChild.dailyLimit > 0
      ? Math.min(100, Math.round((spentToday / activeChild.dailyLimit) * 100))
      : 0;

  const handleSaveLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(limitValue || activeChild.dailyLimit);
    if (!Number.isFinite(numeric) || numeric < 0) return;
    setSavingLimit(true);
    try {
      await updateSantriDailyLimit(activeChild.id, numeric);
      setFeedback(`Batas belanja harian ${activeChild.fullName} diperbarui menjadi ${formatIDR(numeric)}.`);
      setLimitValue('');
    } finally {
      setSavingLimit(false);
    }
  };

  const handleVaTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(topupAmount);
    if (!Number.isFinite(numeric) || numeric < 10000) return;
    setProcessingVa(true);
    try {
      const res = await processTopup({
        santriId: activeChild.id,
        amount: numeric,
        method: TopupMethod.VA_TRANSFER,
        processedByEmail: userEmail,
      });
      setFeedback(
        `Pembayaran Virtual Account (${res.referenceNo}) diterima. Saldo ananda kini ${formatIDR(res.balanceAfter)}.`
      );
    } finally {
      setProcessingVa(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Child Selector */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-xl bg-slate-100 overflow-hidden border border-slate-200 shrink-0">
            {activeChild.photoUrl ? (
              <img
                src={activeChild.photoUrl}
                alt={activeChild.fullName}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center font-bold text-slate-600">
                {activeChild.fullName.slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">{activeChild.fullName}</h2>
            <p className="text-xs text-slate-500">
              <span className="font-mono">NIS {activeChild.nis}</span> · {activeChild.classRoom} · VA{' '}
              <span className="font-mono">{activeChild.vaNumber}</span>
            </p>
          </div>
        </div>

        {childrenSantri.length > 1 && (
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {childrenSantri.map((child) => (
              <button
                key={child.id}
                type="button"
                onClick={() => {
                  setSelectedId(child.id);
                  setLimitValue('');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                  child.id === activeChild.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {child.fullName.split(' ')[0]}
              </button>
            ))}
          </div>
        )}
      </div>

      {feedback && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm font-medium text-emerald-900">
          {feedback}
        </div>
      )}

      {/* Balance, Daily Limit Control & Remote VA Topup */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Balance Card & Limit Control */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span>Saldo Kartu Ananda</span>
              <Wallet className="w-4 h-4 text-emerald-700" />
            </div>
            <p className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {formatIDR(activeChild.balance)}
            </p>
          </div>

          <div className="space-y-2 pt-3 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600">Pemakaian Hari Ini</span>
              <span className="font-mono font-semibold text-slate-900">
                {formatIDR(spentToday)} / {formatIDR(activeChild.dailyLimit)}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-emerald-700 transition-all"
                style={{ width: `${limitPct}%` }}
              />
            </div>
          </div>

          <form onSubmit={handleSaveLimit} className="space-y-3 pt-3 border-t border-slate-100">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-700" />
              <span>Atur Batas Jajan Harian Anak</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[15000, 20000, 25000, 35000].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setLimitValue(String(val))}
                  className="px-2.5 py-1 text-xs font-mono bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
                >
                  {formatIDR(val)}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="number"
                min={0}
                step={1000}
                value={limitValue || String(activeChild.dailyLimit)}
                onChange={(e) => setLimitValue(e.target.value)}
                className="flex-1 px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg"
              />
              <button
                type="submit"
                disabled={savingLimit}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
              >
                {savingLimit ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>

        {/* Remote Top-Up via Virtual Account */}
        <form
          onSubmit={handleVaTopup}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">Top-Up Virtual Account</h3>
              <CreditCard className="w-4 h-4 text-emerald-700" />
            </div>
            <p className="text-xs text-slate-500">
              Transfer dari rumah ke Virtual Account santri. Saldo otomatis bertambah dalam hitungan detik.
            </p>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-[11px] text-slate-500">Nomor VA Santri (BSI / Mandiri Syariah)</p>
              <p className="text-lg font-mono font-bold text-slate-900 tracking-wide">
                {activeChild.vaNumber}
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nominal Transfer (min. Rp 10.000)
              </label>
              <input
                type="number"
                min={10000}
                step={5000}
                value={topupAmount}
                onChange={(e) => setTopupAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {[50000, 100000, 200000, 500000].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setTopupAmount(String(v))}
                    className="px-2.5 py-1 text-xs font-mono bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
                  >
                    {formatIDR(v)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={processingVa}
            className="w-full py-2.5 px-4 bg-emerald-700 text-white text-sm font-medium rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
          >
            {processingVa ? 'Memverifikasi Pembayaran...' : 'Bayar Sekarang via Virtual Account'}
          </button>
        </form>

        {/* WhatsApp Alerts Feed */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="p-4 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">Notifikasi WhatsApp Terakhir</h3>
          </div>
          <div className="divide-y divide-slate-100 overflow-y-auto max-h-80">
            {childWa.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">Belum ada notifikasi.</p>
            ) : (
              childWa.slice(0, 8).map((wa) => (
                <div key={wa.id} className="p-3.5 space-y-1">
                  <p className="text-xs text-slate-700 leading-relaxed">{wa.message}</p>
                  <p className="text-[11px] text-slate-400">{formatDateTimeID(wa.createdAt)}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Spending & Top-up History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center gap-2">
            <ArrowUpRight className="w-4 h-4 text-slate-600" />
            <h3 className="text-sm font-semibold text-slate-900">Riwayat Jajan & Belanja Anak</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {childTx.length === 0 ? (
              <p className="p-6 text-sm text-slate-500 text-center">Belum ada transaksi belanja.</p>
            ) : (
              childTx.slice(0, 10).map((t) => (
                <div key={t.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{t.merchantName}</p>
                    <p className="text-xs text-slate-500">
                      {t.itemsSummary} · {formatDateTimeID(t.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-mono font-semibold text-red-700">
                      -{formatIDR(t.totalAmount)}
                    </p>
                    <p className="text-xs font-mono text-slate-400">
                      Sisa {formatIDR(t.balanceAfter)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center gap-2">
            <ArrowDownLeft className="w-4 h-4 text-emerald-700" />
            <h3 className="text-sm font-semibold text-slate-900">Riwayat Pengisian Saldo</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {childTopups.length === 0 ? (
              <p className="p-6 text-sm text-slate-500 text-center">Belum ada riwayat top-up.</p>
            ) : (
              childTopups.slice(0, 10).map((tp) => (
                <div key={tp.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {tp.method === TopupMethod.CASH_ADMIN ? 'Tunai Loket Pondok' : 'Transfer Virtual Account'}
                    </p>
                    <p className="text-xs text-slate-500">
                      Ref {tp.referenceNo} · {formatDateTimeID(tp.createdAt)}
                    </p>
                  </div>
                  <p className="text-sm font-mono font-semibold text-emerald-700">
                    +{formatIDR(tp.amount)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Monthly Service Fee Audit */}
      {childServiceFees.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Riwayat Biaya Layanan Bulanan Sistem
            </h3>
            <span className="text-xs text-slate-500">
              Ditetapkan & diproses oleh Bendahara Pondok
            </span>
          </div>
          <div className="divide-y divide-slate-100">
            {childServiceFees.slice(0, 12).map((sf) => (
              <div key={sf.id} className="p-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Periode {sf.periodKey} · {sf.note}
                  </p>
                  <p className="text-xs text-slate-500">{formatDateTimeID(sf.createdAt)}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-mono tabular-nums font-semibold text-red-700">
                    -{formatIDR(sf.amount)}
                  </p>
                  <p className="text-xs font-mono text-slate-400">
                    Sisa {formatIDR(sf.balanceAfter)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
