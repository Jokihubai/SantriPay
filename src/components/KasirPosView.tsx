import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Delete,
  Minus,
  Plus,
  Receipt,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Store,
  WifiOff,
  X,
} from 'lucide-react';
import {
  formatDateTimeID,
  formatIDR,
  generateReferenceCode,
  getTodayDateKey,
  verifyPin,
} from '../lib/crypto.ts';
import {
  findSantriByQrToken,
  processPosPurchase,
  syncVerifiedOfflinePurchase,
} from '../lib/ledgerService.ts';
import { QrCameraScanner } from './QrCameraScanner.tsx';
import type {
  CatalogItem,
  LedgerTransaction,
  Merchant,
  SantriCard,
  SantriProfile,
} from '../types.ts';

interface KasirPosViewProps {
  cashierEmail: string;
  merchants: Merchant[];
  catalogItems: CatalogItem[];
  santriList: SantriProfile[];
  transactions: LedgerTransaction[];
}

interface CartEntry {
  item: CatalogItem;
  qty: number;
}

interface OfflineQueueEntry {
  offlineRef: string;
  santriId: string;
  santriName: string;
  cardId: string;
  merchantId: string;
  merchantName: string;
  totalAmount: number;
  itemsSummary: string;
  cashierEmail: string;
  queuedAt: string;
}

const OFFLINE_QUEUE_KEY = 'santripay_offline_queue';

export const KasirPosView: React.FC<KasirPosViewProps> = ({
  cashierEmail,
  merchants,
  catalogItems,
  santriList,
  transactions,
}) => {
  const [selectedMerchantId, setSelectedMerchantId] = useState<string>(merchants[0]?.id || '');
  const activeMerchant = useMemo(
    () => merchants.find((m) => m.id === selectedMerchantId) || merchants[0] || null,
    [merchants, selectedMerchantId]
  );

  // Screen 1: Mode & Amount
  const [inputMode, setInputMode] = useState<'catalog' | 'quick'>('catalog');
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [quickAmount, setQuickAmount] = useState<string>('');
  const [quickNote, setQuickNote] = useState<string>('Belanja Kantin');

  // Screen 2: Scanned Santri & PIN Modal
  const [scannedTarget, setScannedTarget] = useState<{
    santri: SantriProfile;
    card: SantriCard;
  } | null>(null);
  const [pinInput, setPinInput] = useState<string>('');
  const [scanError, setScanError] = useState<string | null>(null);
  const [txError, setTxError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [receipt, setReceipt] = useState<{
    invoiceCode: string;
    santriName: string;
    merchantName: string;
    totalAmount: number;
    balanceAfter: number;
    itemsSummary: string;
  } | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueEntry[]>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      return raw ? (JSON.parse(raw) as OfflineQueueEntry[]) : [];
    } catch {
      return [];
    }
  });
  const [syncingQueue, setSyncingQueue] = useState(false);

  const today = getTodayDateKey();

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(offlineQueue));
    } catch {
      // ignore storage quota errors
    }
  }, [offlineQueue]);

  const merchantCatalog = useMemo(
    () => catalogItems.filter((item) => item.merchantId === activeMerchant?.id && item.isAvailable),
    [catalogItems, activeMerchant]
  );

  const merchantTodayTransactions = useMemo(
    () => transactions.filter((t) => t.merchantId === activeMerchant?.id),
    [transactions, activeMerchant]
  );

  const todayOmzet = useMemo(
    () =>
      merchantTodayTransactions
        .filter((t) => {
          const d = t.createdAt?.toDate ? t.createdAt.toDate() : null;
          if (!d) return true;
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
            d.getDate()
          ).padStart(2, '0')}`;
          return key === today && t.status === 'success';
        })
        .reduce((acc, t) => acc + t.totalAmount, 0),
    [merchantTodayTransactions, today]
  );

  const totalAmount = useMemo(() => {
    if (inputMode === 'catalog') {
      return cart.reduce((acc, entry) => acc + entry.item.price * entry.qty, 0);
    }
    return Math.max(0, Number(quickAmount) || 0);
  }, [inputMode, cart, quickAmount]);

  const itemsSummary = useMemo(() => {
    if (inputMode === 'catalog') {
      return cart.map((c) => `${c.item.name} (${c.qty}x)`).join(', ');
    }
    return quickNote.trim() || 'Belanja Cepat POS';
  }, [inputMode, cart, quickNote]);

  const addToCart = (item: CatalogItem) => {
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.item.id === item.id);
      if (idx >= 0) {
        if (prev[idx].qty >= item.stock) return prev;
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + 1 };
        return copy;
      }
      if (item.stock <= 0) return prev;
      return [...prev, { item, qty: 1 }];
    });
  };

  const updateCartQty = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.item.id === itemId ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  };

  const handleScanToken = async (token: string) => {
    setScanError(null);
    setTxError(null);
    if (!activeMerchant) {
      setScanError('Pilih unit merchant terlebih dahulu.');
      return;
    }
    if (totalAmount <= 0) {
      setScanError('Masukkan nominal belanja atau pilih item produk terlebih dahulu.');
      return;
    }

    let found: { santri: SantriProfile; card: SantriCard } | null = null;
    if (isOnline) {
      found = await findSantriByQrToken(token);
    } else {
      const localSantri = santriList.find((s) => s.activeQrToken === token.trim());
      if (localSantri) {
        found = {
          santri: localSantri,
          card: {
            id: localSantri.activeCardId,
            santriId: localSantri.id,
            nis: localSantri.nis,
            qrToken: localSantri.activeQrToken,
            cardNumber: 'OFFLINE-CARD',
            isActive: true,
            waliEmail: localSantri.waliEmail,
          },
        };
      }
    }

    if (!found) {
      setScanError('Token QR tidak dikenali atau kartu tidak terdaftar.');
      return;
    }
    if (!found.card.isActive || found.santri.activeCardId !== found.card.id) {
      setScanError('Kartu ini sudah diblokir atau diganti dengan kartu baru.');
      return;
    }

    setPinInput('');
    setScannedTarget(found);
  };

  const handlePinKey = (digit: string) => {
    if (pinInput.length >= 6) return;
    setPinInput((p) => p + digit);
  };

  const handleSyncOfflineQueue = async () => {
    if (!isOnline || offlineQueue.length === 0 || syncingQueue) return;
    setSyncingQueue(true);
    setScanError(null);
    const remaining: OfflineQueueEntry[] = [];
    for (const entry of offlineQueue) {
      try {
        await syncVerifiedOfflinePurchase({
          santriId: entry.santriId,
          cardId: entry.cardId,
          merchantId: entry.merchantId,
          totalAmount: entry.totalAmount,
          itemsSummary: entry.itemsSummary,
          cashierEmail: entry.cashierEmail,
          offlineRef: entry.offlineRef,
        });
      } catch (err) {
        setScanError(
          err instanceof Error
            ? `Sebagian antrean gagal disinkronkan: ${err.message}`
            : 'Sebagian antrean gagal disinkronkan.'
        );
        remaining.push(entry);
      }
    }
    setOfflineQueue(remaining);
    setSyncingQueue(false);
  };

  const handlePinSubmit = async () => {
    if (!scannedTarget || !activeMerchant || isSubmitting) return;
    if (pinInput.length < 4) {
      setTxError('Masukkan minimal 4 digit PIN santri.');
      return;
    }

    setIsSubmitting(true);
    setTxError(null);
    try {
      if (!isOnline) {
        const pinOk = await verifyPin(
          pinInput,
          scannedTarget.santri.nis,
          scannedTarget.santri.pinHash
        );
        if (!pinOk) {
          setTxError('PIN salah (Mode Offline).');
          setPinInput('');
          return;
        }
        const effectiveSpent =
          scannedTarget.santri.lastSpentDate === today ? scannedTarget.santri.dailySpent : 0;
        if (effectiveSpent + totalAmount > scannedTarget.santri.dailyLimit) {
          setTxError('Melebihi limit belanja harian santri.');
          return;
        }
        if (scannedTarget.santri.balance < totalAmount) {
          setTxError('Saldo santri tidak mencukupi.');
          return;
        }
        const offlineRef = generateReferenceCode('INV');
        setOfflineQueue((prev) => [
          ...prev,
          {
            offlineRef,
            santriId: scannedTarget.santri.id,
            santriName: scannedTarget.santri.fullName,
            cardId: scannedTarget.card.id,
            merchantId: activeMerchant.id,
            merchantName: activeMerchant.merchantName,
            totalAmount,
            itemsSummary,
            cashierEmail,
            queuedAt: new Date().toISOString(),
          },
        ]);
        setReceipt({
          invoiceCode: `${offlineRef} (Antrean Offline)`,
          santriName: scannedTarget.santri.fullName,
          merchantName: activeMerchant.merchantName,
          totalAmount,
          balanceAfter: scannedTarget.santri.balance - totalAmount,
          itemsSummary,
        });
        setScannedTarget(null);
        setPinInput('');
        setCart([]);
        setQuickAmount('');
        return;
      }

      const res = await processPosPurchase({
        santriId: scannedTarget.santri.id,
        cardId: scannedTarget.card.id,
        merchantId: activeMerchant.id,
        totalAmount,
        itemsSummary,
        pin: pinInput,
        cashierEmail,
        cartItems:
          inputMode === 'catalog'
            ? cart.map((c) => ({ itemId: c.item.id, qty: c.qty }))
            : undefined,
      });

      if (!res.ok) {
        setTxError(res.message);
        setPinInput('');
        // Refresh local copy of santri if locked/attempts changed
        const refreshed = await findSantriByQrToken(scannedTarget.card.qrToken);
        if (refreshed) setScannedTarget(refreshed);
        return;
      }

      setReceipt({
        invoiceCode: res.invoiceCode,
        santriName: scannedTarget.santri.fullName,
        merchantName: activeMerchant.merchantName,
        totalAmount: res.totalAmount,
        balanceAfter: res.balanceAfter,
        itemsSummary,
      });
      setScannedTarget(null);
      setPinInput('');
      setCart([]);
      setQuickAmount('');
    } catch (err) {
      setTxError(err instanceof Error ? err.message : 'Transaksi gagal diproses.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (merchants.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
        <Store className="w-8 h-8 text-slate-400 mx-auto" />
        <h3 className="text-base font-semibold text-slate-900">Belum Ada Unit Merchant Kantin</h3>
        <p className="text-sm text-slate-500">
          Daftarkan Kantin atau Koperasi melalui Dashboard Admin terlebih dahulu (atau klik Muat Data Contoh).
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Merchant Selector & Cashier Shift Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <label className="block text-xs text-slate-500">Unit Usaha Aktif</label>
            <select
              value={activeMerchant?.id || ''}
              onChange={(e) => {
                setSelectedMerchantId(e.target.value);
                setCart([]);
              }}
              className="text-base font-semibold text-slate-900 bg-transparent focus:outline-none cursor-pointer"
            >
              {merchants.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.merchantName} ({m.kasirName})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-right">
          <div>
            <p className="text-xs text-slate-500">Omzet Hari Ini</p>
            <p className="text-lg font-bold font-mono tabular-nums text-slate-900">
              {formatIDR(todayOmzet)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Saldo Belum Dicairkan</p>
            <p className="text-lg font-bold font-mono tabular-nums text-emerald-700">
              {formatIDR(activeMerchant?.unsettledBalance || 0)}
            </p>
          </div>
        </div>
      </div>

      {(!isOnline || offlineQueue.length > 0) && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <WifiOff className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-amber-950">
                {!isOnline
                  ? 'Mode Offline Aktif — Transaksi Dicatat di Antrean Lokal'
                  : `${offlineQueue.length} Transaksi Offline Siap Disinkronkan`}
              </p>
              <p className="text-xs text-amber-800">
                Antrean tersimpan sementara di perangkat kasir ({offlineQueue.length} transaksi) dan akan diproses ke buku besar saat koneksi internet tersedia.
              </p>
            </div>
          </div>
          {isOnline && offlineQueue.length > 0 && (
            <button
              type="button"
              disabled={syncingQueue}
              onClick={handleSyncOfflineQueue}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-amber-700 text-white text-xs font-medium rounded-lg hover:bg-amber-800 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingQueue ? 'animate-spin' : ''}`} />
              {syncingQueue ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}
            </button>
          )}
        </div>
      )}

      {/* Receipt Confirmation Banner */}
      {receipt && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-base font-semibold text-emerald-950">
                Pembayaran Berhasil — {receipt.invoiceCode}
              </p>
              <p className="text-sm text-emerald-900">
                {receipt.santriName} membayar{' '}
                <strong className="font-mono">{formatIDR(receipt.totalAmount)}</strong> di{' '}
                {receipt.merchantName}. Sisa saldo santri:{' '}
                <strong className="font-mono">{formatIDR(receipt.balanceAfter)}</strong>.
              </p>
              <p className="text-xs text-emerald-700 mt-0.5">
                Item: {receipt.itemsSummary} · Notifikasi WhatsApp telah dikirim ke Wali Santri.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReceipt(null)}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-emerald-200 text-emerald-800 rounded-lg hover:bg-emerald-100 cursor-pointer"
          >
            Tutup Struk
          </button>
        </div>
      )}

      {/* Layar 1: Input Nominal & Scan QR */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: POS Input (Catalog or Quick Nominal) */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setInputMode('catalog')}
                className={`px-3.5 py-1.5 text-sm font-medium rounded-md cursor-pointer ${
                  inputMode === 'catalog' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Katalog Produk
              </button>
              <button
                type="button"
                onClick={() => setInputMode('quick')}
                className={`px-3.5 py-1.5 text-sm font-medium rounded-md cursor-pointer ${
                  inputMode === 'quick' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Input Nominal Cepat
              </button>
            </div>

            <div className="text-right">
              <p className="text-xs text-slate-500">Total Tagihan</p>
              <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700">
                {formatIDR(totalAmount)}
              </p>
            </div>
          </div>

          {inputMode === 'catalog' ? (
            <div className="space-y-4">
              {merchantCatalog.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  Belum ada item produk untuk merchant ini. Gunakan Mode Input Nominal Cepat atau tambahkan produk di Dashboard Admin.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {merchantCatalog.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={item.stock <= 0}
                      onClick={() => addToCart(item)}
                      className="p-3.5 rounded-lg border border-slate-200 hover:border-emerald-600 hover:bg-emerald-50/40 text-left transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                        <span className="text-xs font-mono text-slate-500 shrink-0">
                          Stok {item.stock}
                        </span>
                      </div>
                      <p className="text-sm font-mono font-bold text-emerald-700 mt-1">
                        {formatIDR(item.price)}
                      </p>
                    </button>
                  ))}
                </div>
              )}

              {cart.length > 0 && (
                <div className="pt-4 border-t border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <ShoppingBag className="w-3.5 h-3.5" />
                      Keranjang Belanja
                    </span>
                    <button
                      type="button"
                      onClick={() => setCart([])}
                      className="text-red-600 hover:underline cursor-pointer"
                    >
                      Kosongkan
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {cart.map((entry) => (
                      <div key={entry.item.id} className="py-2 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">
                            {entry.item.name}
                          </p>
                          <p className="text-xs font-mono text-slate-500">
                            {formatIDR(entry.item.price)} × {entry.qty}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateCartQty(entry.item.id, -1)}
                            className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 text-center text-sm font-mono font-semibold">
                            {entry.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(entry.item.id, 1)}
                            className="w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-100 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nominal Belanja (Rp)
                </label>
                <input
                  type="number"
                  min={500}
                  step={500}
                  value={quickAmount}
                  onChange={(e) => setQuickAmount(e.target.value)}
                  placeholder="Contoh: 12000"
                  className="w-full px-4 py-3 text-2xl font-mono font-bold bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <div className="flex flex-wrap gap-2 mt-2.5">
                  {[2000, 5000, 8000, 10000, 12000, 15000, 20000].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setQuickAmount(String(val))}
                      className="px-3 py-2 text-xs font-mono font-medium bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 border border-slate-200 rounded-lg cursor-pointer"
                    >
                      {formatIDR(val)}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Keterangan Singkat
                </label>
                <input
                  type="text"
                  value={quickNote}
                  onChange={(e) => setQuickNote(e.target.value)}
                  maxLength={120}
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                />
              </div>
            </div>
          )}
        </div>

        {/* Right: QR Scanner */}
        <div className="lg:col-span-5 space-y-4">
          {scanError && (
            <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-red-900">
              <AlertCircle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
              <span>{scanError}</span>
            </div>
          )}

          <QrCameraScanner
            onScanToken={handleScanToken}
            santriList={santriList}
            title="Scan QR Kartu Pembayaran"
            subtitle="Pastikan total tagihan sudah terisi sebelum memindai kartu santri."
          />
        </div>
      </div>

      {/* Daily POS Transaction History */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-slate-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              Riwayat Penjualan — {activeMerchant?.merchantName}
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            {merchantTodayTransactions.length} transaksi tercatat
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-4">Invoice & Waktu</th>
                <th className="py-2.5 px-4">Santri</th>
                <th className="py-2.5 px-4">Item</th>
                <th className="py-2.5 px-4 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {merchantTodayTransactions.slice(0, 15).map((tx) => (
                <tr key={tx.id}>
                  <td className="py-3 px-4">
                    <p className="font-mono text-xs font-medium text-slate-900">{tx.invoiceCode}</p>
                    <p className="text-xs text-slate-500">{formatDateTimeID(tx.createdAt)}</p>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-900">{tx.santriName}</p>
                    <p className="text-xs font-mono text-slate-500">NIS {tx.nis}</p>
                  </td>
                  <td className="py-3 px-4 text-slate-600">{tx.itemsSummary}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                    {formatIDR(tx.totalAmount)}
                  </td>
                </tr>
              ))}
              {merchantTodayTransactions.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-sm text-slate-500">
                    Belum ada transaksi penjualan pada unit merchant ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Layar 2: Konfirmasi Identitas & Input PIN Santri */}
      {scannedTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-5 my-8">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-emerald-800">
                <ShieldCheck className="w-5 h-5" />
                <h3 className="text-base font-semibold">Konfirmasi Identitas & PIN</h3>
              </div>
              <button
                type="button"
                onClick={() => setScannedTarget(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Visual Identity Verification */}
            <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <div className="w-16 h-16 rounded-xl bg-slate-200 overflow-hidden shrink-0 border border-slate-300">
                {scannedTarget.santri.photoUrl ? (
                  <img
                    src={scannedTarget.santri.photoUrl}
                    alt={scannedTarget.santri.fullName}
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center font-bold text-slate-600">
                    {scannedTarget.santri.fullName.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-base font-bold text-slate-900 truncate">
                  {scannedTarget.santri.fullName}
                </p>
                <p className="text-xs font-mono text-slate-600">
                  NIS {scannedTarget.santri.nis}
                </p>
                <p className="text-xs text-slate-500 truncate">
                  {scannedTarget.santri.classRoom}
                </p>
              </div>
            </div>

            {/* Balance & Limit Check */}
            {(() => {
              const s = scannedTarget.santri;
              const spentToday = s.lastSpentDate === today ? s.dailySpent : 0;
              const remLimit = Math.max(0, s.dailyLimit - spentToday);
              const enoughBalance = s.balance >= totalAmount;
              const enoughLimit = totalAmount <= remLimit;
              return (
                <div className="grid grid-cols-3 gap-2 text-center p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div>
                    <p className="text-[11px] text-slate-500">Tagihan</p>
                    <p className="text-sm font-mono font-bold text-slate-900">
                      {formatIDR(totalAmount)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Saldo Santri</p>
                    <p
                      className={`text-sm font-mono font-bold ${
                        enoughBalance ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {formatIDR(s.balance)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Sisa Limit Hari Ini</p>
                    <p
                      className={`text-sm font-mono font-bold ${
                        enoughLimit ? 'text-slate-900' : 'text-red-700'
                      }`}
                    >
                      {formatIDR(remLimit)}
                    </p>
                  </div>
                </div>
              );
            })()}

            {txError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                {txError}
              </div>
            )}

            {/* Touch PIN Keypad */}
            <div className="space-y-3">
              <div className="text-center">
                <p className="text-xs font-medium text-slate-600 mb-2">
                  Santri: Masukkan PIN Keamanan (4–6 digit) · Demo default: 123456
                </p>
                <div className="h-12 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center gap-3">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`w-3.5 h-3.5 rounded-full transition-colors ${
                        idx < pinInput.length ? 'bg-emerald-700' : 'bg-slate-300'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handlePinKey(d)}
                    className="h-12 rounded-lg bg-slate-50 hover:bg-slate-100 active:bg-slate-200 border border-slate-200 text-lg font-mono font-semibold text-slate-900 cursor-pointer"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setPinInput('')}
                  className="h-12 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-600 cursor-pointer"
                >
                  Hapus
                </button>
                <button
                  type="button"
                  onClick={() => handlePinKey('0')}
                  className="h-12 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-lg font-mono font-semibold text-slate-900 cursor-pointer"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={() => setPinInput((p) => p.slice(0, -1))}
                  className="h-12 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
                  aria-label="Backspace"
                >
                  <Delete className="w-5 h-5" />
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={isSubmitting || pinInput.length < 4}
              onClick={handlePinSubmit}
              className="w-full py-3 px-4 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? 'Memvalidasi Transaksi...' : `Bayar ${formatIDR(totalAmount)}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
