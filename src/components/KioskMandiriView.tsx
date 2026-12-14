import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Delete, LogOut, ShieldCheck, Wallet } from 'lucide-react';
import { formatDateTimeID, formatIDR, getTodayDateKey, verifyPin } from '../lib/crypto.ts';
import { findSantriByQrToken } from '../lib/ledgerService.ts';
import { QrCameraScanner } from './QrCameraScanner.tsx';
import type {
  LedgerTransaction,
  SantriCard,
  SantriProfile,
  ServiceFeeRecord,
  TopupRecord,
} from '../types.ts';

interface KioskMandiriViewProps {
  santriList: SantriProfile[];
  transactions: LedgerTransaction[];
  topups: TopupRecord[];
  serviceFees?: ServiceFeeRecord[];
}

export const KioskMandiriView: React.FC<KioskMandiriViewProps> = ({
  santriList,
  transactions,
  topups,
  serviceFees = [],
}) => {
  const [scanned, setScanned] = useState<{ santri: SantriProfile; card: SantriCard } | null>(null);
  const [pinInput, setPinInput] = useState('');
  const [verified, setVerified] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(45);

  const today = getTodayDateKey();

  useEffect(() => {
    if (!verified) return;
    setSecondsLeft(45);
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setVerified(false);
          setScanned(null);
          setPinInput('');
          return 45;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [verified]);

  const handleScan = async (token: string) => {
    setErrorMsg(null);
    const found = await findSantriByQrToken(token);
    if (!found) {
      setErrorMsg('Kartu tidak terdaftar atau token QR tidak valid.');
      return;
    }
    if (!found.card.isActive || found.santri.activeCardId !== found.card.id) {
      setErrorMsg('Kartu ini sudah diblokir. Gunakan kartu terbaru dari Bendahara Pondok.');
      return;
    }
    setScanned(found);
    setPinInput('');
    setVerified(false);
  };

  const handleVerifyPin = async () => {
    if (!scanned) return;
    setErrorMsg(null);
    const ok = await verifyPin(pinInput, scanned.santri.nis, scanned.santri.pinHash);
    if (!ok) {
      setErrorMsg('PIN tidak cocok. Silakan periksa kembali PIN kartu Anda.');
      setPinInput('');
      return;
    }
    setVerified(true);
  };

  const handleReset = () => {
    setVerified(false);
    setScanned(null);
    setPinInput('');
    setErrorMsg(null);
  };

  const last5Mutasi = useMemo(() => {
    if (!scanned) return [];
    const txItems = transactions
      .filter((t) => t.santriId === scanned.santri.id)
      .map((t) => ({
        id: `tx-${t.id}`,
        type: 'out' as const,
        title: t.merchantName,
        subtitle: t.itemsSummary,
        amount: t.totalAmount,
        balanceAfter: t.balanceAfter,
        ts: t.createdAt?.toMillis ? t.createdAt.toMillis() : 0,
        createdAt: t.createdAt,
      }));
    const topItems = topups
      .filter((tp) => tp.santriId === scanned.santri.id)
      .map((tp) => ({
        id: `tp-${tp.id}`,
        type: 'in' as const,
        title: tp.method === 'cash_admin' ? 'Top-Up Tunai Pondok' : 'Top-Up Virtual Account',
        subtitle: `Ref: ${tp.referenceNo}`,
        amount: tp.amount,
        balanceAfter: tp.balanceAfter,
        ts: tp.createdAt?.toMillis ? tp.createdAt.toMillis() : 0,
        createdAt: tp.createdAt,
      }));
    const feeItems = serviceFees
      .filter((sf) => sf.santriId === scanned.santri.id)
      .map((sf) => ({
        id: `sf-${sf.id}`,
        type: 'out' as const,
        title: `Biaya Layanan (${sf.periodKey})`,
        subtitle: sf.note,
        amount: sf.amount,
        balanceAfter: sf.balanceAfter,
        ts: sf.createdAt?.toMillis ? sf.createdAt.toMillis() : 0,
        createdAt: sf.createdAt,
      }));
    return [...txItems, ...topItems, ...feeItems].sort((a, b) => b.ts - a.ts).slice(0, 5);
  }, [scanned, transactions, topups, serviceFees]);

  if (verified && scanned) {
    const liveSantri =
      santriList.find((s) => s.id === scanned.santri.id) || scanned.santri;
    const spentToday = liveSantri.lastSpentDate === today ? liveSantri.dailySpent : 0;
    const remLimit = Math.max(0, liveSantri.dailyLimit - spentToday);

    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-xl bg-slate-100 overflow-hidden border border-slate-200 shrink-0">
                {liveSantri.photoUrl ? (
                  <img
                    src={liveSantri.photoUrl}
                    alt={liveSantri.fullName}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-bold text-slate-600">
                    {liveSantri.fullName.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">{liveSantri.fullName}</h2>
                <p className="text-sm text-slate-500">
                  <span className="font-mono">NIS {liveSantri.nis}</span> · {liveSantri.classRoom}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Selesai ({secondsLeft}d)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
              <p className="text-xs font-medium text-emerald-800">Sisa Saldo Kartu</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-950 mt-1">
                {formatIDR(liveSantri.balance)}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-xs font-medium text-slate-600">Sisa Limit Belanja Hari Ini</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                {formatIDR(remLimit)}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Batas harian: {formatIDR(liveSantri.dailyLimit)}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-xs font-medium text-slate-600">Nomor Virtual Account Wali</p>
              <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                {liveSantri.vaNumber}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">Kartu {scanned.card.cardNumber}</p>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              5 Mutasi Transaksi Terakhir
            </h3>
            {last5Mutasi.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center border border-slate-100 rounded-lg">
                Belum ada riwayat transaksi pada kartu ini.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {last5Mutasi.map((m) => (
                  <div key={m.id} className="p-4 flex items-center justify-between gap-4 bg-white">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          m.type === 'in'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {m.type === 'in' ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{m.title}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {m.subtitle} · {formatDateTimeID(m.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`text-sm font-mono tabular-nums font-bold ${
                          m.type === 'in' ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {m.type === 'in' ? '+' : '-'}
                        {formatIDR(m.amount)}
                      </p>
                      <p className="text-xs font-mono text-slate-400">
                        Saldo {formatIDR(m.balanceAfter)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 text-center space-y-2">
        <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
          <Wallet className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">Anjungan Kios Mandiri Santri</h2>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Tempelkan atau pindai kartu Santri Anda untuk melihat sisa saldo, batas belanja harian, dan 5 mutasi terakhir.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900">
          {errorMsg}
        </div>
      )}

      {!scanned ? (
        <QrCameraScanner
          onScanToken={handleScan}
          santriList={santriList}
          title="Pindai Kartu di Kios Mandiri"
          subtitle="Scan QR kartu Anda untuk membuka rincian saldo pribadi."
        />
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 max-w-md mx-auto">
          <div className="flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-700" />
            <div>
              <p className="text-sm font-semibold text-slate-900">{scanned.santri.fullName}</p>
              <p className="text-xs text-slate-500">Masukkan PIN kartu untuk melihat saldo</p>
            </div>
          </div>

          <div className="h-12 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center gap-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <span
                key={idx}
                className={`w-3.5 h-3.5 rounded-full ${
                  idx < pinInput.length ? 'bg-emerald-700' : 'bg-slate-300'
                }`}
              />
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => pinInput.length < 6 && setPinInput((p) => p + d)}
                className="h-12 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-lg font-mono font-semibold text-slate-900 cursor-pointer"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={handleReset}
              className="h-12 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-600 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => pinInput.length < 6 && setPinInput((p) => p + '0')}
              className="h-12 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-lg font-mono font-semibold text-slate-900 cursor-pointer"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => setPinInput((p) => p.slice(0, -1))}
              className="h-12 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
            >
              <Delete className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            disabled={pinInput.length < 4}
            onClick={handleVerifyPin}
            className="w-full py-3 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
          >
            Buka Info Saldo (Demo PIN: 123456)
          </button>
        </div>
      )}
    </div>
  );
};
