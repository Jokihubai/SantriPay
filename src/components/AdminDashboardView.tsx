import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CreditCard,
  Download,
  KeyRound,
  LockOpen,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Store,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { formatDateTimeID, formatIDR, getTodayDateKey } from '../lib/crypto.ts';
import {
  bulkUpdateDailyLimit,
  createCatalogItem,
  createMerchant,
  processMerchantSettlement,
  processTopup,
  refundTransaction,
  registerSantriWithCard,
  replaceSantriCard,
  resetSantriPin,
  seedDemoPesantrenData,
  unlockSantriPinLock,
  updateSantriDailyLimit,
  updateUserRoleByAdmin,
} from '../lib/ledgerService.ts';
import { SantriCardPreviewModal } from './SantriCardPreviewModal.tsx';
import {
  MerchantCategory,
  SantriGender,
  SettlementMethod,
  TopupMethod,
  UserRole,
  type CatalogItem,
  type LedgerTransaction,
  type Merchant,
  type SantriCard,
  type SantriProfile,
  type SettlementRecord,
  type TopupRecord,
  type UserAccount,
  type WaNotification,
} from '../types.ts';

interface AdminDashboardViewProps {
  adminEmail: string;
  santriList: SantriProfile[];
  cards: SantriCard[];
  merchants: Merchant[];
  catalogItems: CatalogItem[];
  transactions: LedgerTransaction[];
  topups: TopupRecord[];
  settlements: SettlementRecord[];
  waNotifications: WaNotification[];
  usersList: UserAccount[];
}

type AdminTab = 'audit' | 'santri' | 'topup' | 'merchant' | 'akses';

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  adminEmail,
  santriList,
  cards,
  merchants,
  catalogItems,
  transactions,
  topups,
  settlements,
  waNotifications,
  usersList,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('audit');
  const [seeding, setSeeding] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Santri search & modal states
  const [santriSearch, setSantriSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState<'all' | 'putra' | 'putri'>('all');
  const [previewSantri, setPreviewSantri] = useState<SantriProfile | null>(null);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [limitEditTarget, setLimitEditTarget] = useState<SantriProfile | null>(null);
  const [limitInput, setLimitInput] = useState('25000');
  const [showBulkLimitModal, setShowBulkLimitModal] = useState(false);
  const [bulkScope, setBulkScope] = useState<'all' | 'putra' | 'putri' | 'mts' | 'ma'>('all');
  const [bulkLimitInput, setBulkLimitInput] = useState('20000');
  const [pinResetTarget, setPinResetTarget] = useState<SantriProfile | null>(null);
  const [newPinInput, setNewPinInput] = useState('');
  const [auditMerchantFilter, setAuditMerchantFilter] = useState<string>('all');

  // Register form
  const [regForm, setRegForm] = useState({
    nis: '',
    fullName: '',
    gender: SantriGender.PUTRA,
    classRoom: '',
    waliName: '',
    waliPhone: '',
    waliEmail: adminEmail,
    initialBalance: '50000',
    dailyLimit: '20000',
    pin: '123456',
  });
  const [submittingReg, setSubmittingReg] = useState(false);

  // Topup form
  const [topupSantriId, setTopupSantriId] = useState('');
  const [topupAmount, setTopupAmount] = useState('50000');
  const [topupMethod, setTopupMethod] = useState<TopupMethod>(TopupMethod.CASH_ADMIN);
  const [submittingTopup, setSubmittingTopup] = useState(false);

  // Merchant & catalog forms
  const [showMerchantModal, setShowMerchantModal] = useState(false);
  const [merchantForm, setMerchantForm] = useState({
    merchantName: '',
    category: MerchantCategory.KANTIN,
    kasirName: '',
    kasirEmail: '',
  });
  const [settlementTarget, setSettlementTarget] = useState<Merchant | null>(null);
  const [settlementMethod, setSettlementMethod] = useState<SettlementMethod>(SettlementMethod.TUNAI);
  const [settlementNotes, setSettlementNotes] = useState('Pencairan omzet kantin periode berjalan');
  const [submittingSettlement, setSubmittingSettlement] = useState(false);

  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [catalogForm, setCatalogForm] = useState({
    merchantId: '',
    name: '',
    price: '10000',
    stock: '30',
    category: 'Makanan',
  });

  const today = getTodayDateKey();

  const kpis = useMemo(() => {
    const floatingFund = santriList.reduce((acc, s) => acc + (s.balance || 0), 0);
    const totalTopupIn = topups
      .filter((t) => t.status === 'paid')
      .reduce((acc, t) => acc + (t.amount || 0), 0);
    const totalSpendOut = transactions
      .filter((t) => t.status === 'success')
      .reduce((acc, t) => acc + (t.totalAmount || 0), 0);
    const totalUnsettled = merchants.reduce((acc, m) => acc + (m.unsettledBalance || 0), 0);
    return { floatingFund, totalTopupIn, totalSpendOut, totalUnsettled };
  }, [santriList, topups, transactions, merchants]);

  const filteredSantri = useMemo(() => {
    const q = santriSearch.trim().toLowerCase();
    return santriList.filter((s) => {
      if (genderFilter !== 'all' && s.gender !== genderFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.classRoom.toLowerCase().includes(q)
      );
    });
  }, [santriList, santriSearch, genderFilter]);

  const cardById = useMemo(() => {
    const map = new Map<string, SantriCard>();
    cards.forEach((c) => map.set(c.id, c));
    return map;
  }, [cards]);

  const notify = (type: 'ok' | 'err', text: string) => {
    setBannerMessage({ type, text });
    setTimeout(() => setBannerMessage(null), 6000);
  };

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      const seeded = await seedDemoPesantrenData(adminEmail);
      if (seeded) {
        notify('ok', 'Data awal pesantren (4 santri, kartu QR terenkripsi, 3 merchant, & katalog) berhasil dibuat.');
      } else {
        notify('err', 'Data santri sudah tersedia di database.');
      }
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal membuat data contoh.');
    } finally {
      setSeeding(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4,6}$/.test(regForm.pin.trim())) {
      notify('err', 'PIN keamanan harus terdiri dari 4 sampai 6 digit angka.');
      return;
    }
    setSubmittingReg(true);
    try {
      const res = await registerSantriWithCard({
        nis: regForm.nis,
        fullName: regForm.fullName,
        gender: regForm.gender,
        classRoom: regForm.classRoom,
        waliName: regForm.waliName,
        waliPhone: regForm.waliPhone,
        waliEmail: regForm.waliEmail,
        initialBalance: Number(regForm.initialBalance) || 0,
        dailyLimit: Number(regForm.dailyLimit) || 20000,
        pin: regForm.pin.trim(),
        adminEmail,
      });
      setShowRegisterModal(false);
      setRegForm({
        nis: '',
        fullName: '',
        gender: SantriGender.PUTRA,
        classRoom: '',
        waliName: '',
        waliPhone: '',
        waliEmail: adminEmail,
        initialBalance: '50000',
        dailyLimit: '20000',
        pin: '123456',
      });
      notify('ok', `Santri terdaftar dengan kartu ${res.cardNumber} dan token QR terenkripsi.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal mendaftarkan santri.');
    } finally {
      setSubmittingReg(false);
    }
  };

  const handleReplaceCard = async (santri: SantriProfile, reason: string) => {
    const res = await replaceSantriCard(santri, reason);
    notify(
      'ok',
      `Kartu lama ${santri.fullName} diblokir. Kartu baru ${res.newCardNumber} aktif dan saldo ${formatIDR(santri.balance)} aman.`
    );
    setPreviewSantri(null);
  };

  const handleTopupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = topupSantriId || santriList[0]?.id;
    if (!targetId) {
      notify('err', 'Pilih santri tujuan top-up terlebih dahulu.');
      return;
    }
    setSubmittingTopup(true);
    try {
      const res = await processTopup({
        santriId: targetId,
        amount: Number(topupAmount),
        method: topupMethod,
        processedByEmail: adminEmail,
      });
      notify(
        'ok',
        `Top-up berhasil (Ref: ${res.referenceNo}). Saldo akhir santri menjadi ${formatIDR(res.balanceAfter)} & bukti WA terkirim.`
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Top-up gagal.');
    } finally {
      setSubmittingTopup(false);
    }
  };

  const handleCreateMerchant = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createMerchant(merchantForm);
      setShowMerchantModal(false);
      setMerchantForm({
        merchantName: '',
        category: MerchantCategory.KANTIN,
        kasirName: '',
        kasirEmail: '',
      });
      notify('ok', 'Unit usaha merchant berhasil didaftarkan.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal menambah merchant.');
    }
  };

  const handleConfirmSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settlementTarget) return;
    setSubmittingSettlement(true);
    try {
      const res = await processMerchantSettlement({
        merchantId: settlementTarget.id,
        adminEmail,
        method: settlementMethod,
        notes: settlementNotes,
      });
      setSettlementTarget(null);
      notify(
        'ok',
        `Pencairan dana ${formatIDR(res.settledAmount)} untuk ${settlementTarget.merchantName} selesai. Saldo belum dicairkan kembali Rp 0.`
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal memproses settlement.');
    } finally {
      setSubmittingSettlement(false);
    }
  };

  const handleCreateCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    const mId = catalogForm.merchantId || merchants[0]?.id;
    if (!mId) return;
    try {
      await createCatalogItem({
        merchantId: mId,
        name: catalogForm.name,
        price: Number(catalogForm.price),
        stock: Number(catalogForm.stock),
        category: catalogForm.category,
      });
      setShowCatalogModal(false);
      setCatalogForm({ merchantId: '', name: '', price: '10000', stock: '30', category: 'Makanan' });
      notify('ok', 'Produk baru ditambahkan ke katalog kasir POS.');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal menambah produk.');
    }
  };

  const handleSaveLimit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!limitEditTarget) return;
    try {
      await updateSantriDailyLimit(limitEditTarget.id, Number(limitInput));
      notify('ok', `Limit harian ${limitEditTarget.fullName} diperbarui menjadi ${formatIDR(Number(limitInput))}.`);
      setLimitEditTarget(null);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal memperbarui limit.');
    }
  };

  const handleBulkLimitSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const matchedIds = santriList
      .filter((s) => {
        if (bulkScope === 'putra') return s.gender === SantriGender.PUTRA;
        if (bulkScope === 'putri') return s.gender === SantriGender.PUTRI;
        if (bulkScope === 'mts') return /^(VII|VIII|IX)\b/i.test(s.classRoom);
        if (bulkScope === 'ma') return /^(X|XI|XII)\b/i.test(s.classRoom);
        return true;
      })
      .map((s) => s.id);
    if (matchedIds.length === 0) {
      notify('err', 'Tidak ada santri yang sesuai dengan kriteria jenjang/asrama tersebut.');
      return;
    }
    try {
      const count = await bulkUpdateDailyLimit(matchedIds, Number(bulkLimitInput));
      setShowBulkLimitModal(false);
      notify('ok', `Limit harian untuk ${count} santri diperbarui menjadi ${formatIDR(Number(bulkLimitInput))}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal memperbarui limit massal.');
    }
  };

  const handleResetPinSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinResetTarget) return;
    try {
      await resetSantriPin(pinResetTarget.id, pinResetTarget.nis, newPinInput);
      notify('ok', `PIN transaksi ${pinResetTarget.fullName} berhasil direset dan kartu dibuka.`);
      setPinResetTarget(null);
      setNewPinInput('');
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal mereset PIN.');
    }
  };

  const handleRefundTx = async (tx: LedgerTransaction) => {
    try {
      await refundTransaction(tx.id);
      notify('ok', `Transaksi ${tx.invoiceCode} di-refund. Saldo ${formatIDR(tx.totalAmount)} dikembalikan ke ${tx.santriName}.`);
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal memproses refund.');
    }
  };

  const handleExportCsv = () => {
    const header = ['Invoice,Waktu,Santri,NIS,Merchant,Nominal,Saldo Sebelum,Saldo Sesudah,Status'];
    const rows = transactions.map((t) =>
      [
        t.invoiceCode,
        formatDateTimeID(t.createdAt),
        `"${t.santriName}"`,
        t.nis,
        `"${t.merchantName}"`,
        t.totalAmount,
        t.balanceBefore,
        t.balanceAfter,
        t.status,
      ].join(',')
    );
    const blob = new Blob([[...header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit-santripay-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {[
            { id: 'audit', label: 'Audit & Arus Kas' },
            { id: 'santri', label: 'Santri & Kartu QR' },
            { id: 'topup', label: 'Top-Up Saldo' },
            { id: 'merchant', label: 'Merchant & Pencairan' },
            { id: 'akses', label: 'Akun & Peran' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as AdminTab)}
              className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {santriList.length === 0 && (
            <button
              type="button"
              onClick={handleSeedDemo}
              disabled={seeding}
              className="px-4 py-2 bg-emerald-700 text-white text-sm font-medium rounded-lg hover:bg-emerald-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {seeding ? 'Menyiapkan Data...' : 'Muat Data Contoh Pesantren'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowRegisterModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Registrasi Santri
          </button>
        </div>
      </div>

      {bannerMessage && (
        <div
          className={`p-3.5 rounded-lg border text-sm font-medium ${
            bannerMessage.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {bannerMessage.text}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Dana Mengendap</span>
            <Wallet className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatIDR(kpis.floatingFund)}
          </p>
          <p className="text-xs text-slate-500">{santriList.length} akun santri aktif</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Arus Masuk (Top-Up)</span>
            <ArrowDownLeft className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatIDR(kpis.totalTopupIn)}
          </p>
          <p className="text-xs text-slate-500">{topups.length} transaksi isi ulang</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Arus Keluar (Belanja)</span>
            <ArrowUpRight className="w-4 h-4 text-slate-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {formatIDR(kpis.totalSpendOut)}
          </p>
          <p className="text-xs text-slate-500">{transactions.length} transaksi kantin</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Belum Dicairkan Merchant</span>
            <Store className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-amber-700 font-mono tabular-nums">
            {formatIDR(kpis.totalUnsettled)}
          </p>
          <p className="text-xs text-slate-500">{merchants.length} unit usaha pondok</p>
        </div>
      </div>

      {/* TAB 1: AUDIT & LEDGER */}
      {activeTab === 'audit' && (
        <div className="space-y-6">
          {merchants.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Rekap Transaksi Real-Time per Unit Usaha / Kantin
                </h2>
                <span className="text-xs text-slate-500">Klik unit untuk memfilter buku besar</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {merchants.map((m) => {
                  const mTxs = transactions.filter(
                    (t) => t.merchantId === m.id && t.status === 'success'
                  );
                  const mVolume = mTxs.reduce((acc, t) => acc + t.totalAmount, 0);
                  const active = auditMerchantFilter === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setAuditMerchantFilter(active ? 'all' : m.id)}
                      className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-emerald-700 bg-emerald-50/50'
                          : 'border-slate-200 hover:border-slate-300 bg-slate-50/40'
                      }`}
                    >
                      <p className="text-sm font-semibold text-slate-900 truncate">{m.merchantName}</p>
                      <p className="text-lg font-bold font-mono tabular-nums text-emerald-700 mt-1">
                        {formatIDR(mVolume)}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {mTxs.length} transaksi sukses · Belum cair {formatIDR(m.unsettledBalance)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Buku Besar Transaksi Belanja (Double-Entry Ledger)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Mencatat posisi saldo sebelum & sesudah transaksi secara real-time untuk audit bendahara.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={auditMerchantFilter}
                    onChange={(e) => setAuditMerchantFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg cursor-pointer"
                  >
                    <option value="all">Semua Merchant</option>
                    {merchants.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.merchantName}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    disabled={transactions.length === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium rounded-lg disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Ekspor CSV
                  </button>
                </div>
              </div>

              {transactions.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <p className="text-sm text-slate-600">
                    Belum ada transaksi belanja yang tercatat.
                  </p>
                  {santriList.length === 0 && (
                    <button
                      type="button"
                      onClick={handleSeedDemo}
                      disabled={seeding}
                      className="px-4 py-2 bg-emerald-700 text-white text-sm font-medium rounded-lg hover:bg-emerald-800 cursor-pointer"
                    >
                      Muat Data Contoh Pesantren
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                        <th className="py-2.5 px-4">Invoice & Waktu</th>
                        <th className="py-2.5 px-4">Santri</th>
                        <th className="py-2.5 px-4">Merchant & Item</th>
                        <th className="py-2.5 px-4 text-right">Nominal</th>
                        <th className="py-2.5 px-4 text-right">Saldo Akhir</th>
                        <th className="py-2.5 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {transactions
                        .filter((t) => auditMerchantFilter === 'all' || t.merchantId === auditMerchantFilter)
                        .slice(0, 25)
                        .map((tx) => (
                          <tr key={tx.id} className="hover:bg-slate-50/60">
                            <td className="py-3 px-4">
                              <p className="font-mono text-xs font-medium text-slate-900">
                                {tx.invoiceCode}
                              </p>
                              <p className="text-xs text-slate-500">{formatDateTimeID(tx.createdAt)}</p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-slate-900">{tx.santriName}</p>
                              <p className="text-xs font-mono text-slate-500">NIS {tx.nis}</p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-slate-800">{tx.merchantName}</p>
                              <p className="text-xs text-slate-500 truncate max-w-[200px]">
                                {tx.itemsSummary}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                              <span className={tx.status === 'refunded' ? 'line-through text-slate-400' : 'text-red-700'}>
                                -{formatIDR(tx.totalAmount)}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                              <p>{formatIDR(tx.balanceAfter)}</p>
                              <p className="text-[11px] text-slate-400">
                                {tx.status === 'refunded' ? 'Dikembalikan' : `dari ${formatIDR(tx.balanceBefore)}`}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right">
                              {tx.status === 'success' ? (
                                <button
                                  type="button"
                                  onClick={() => handleRefundTx(tx)}
                                  title="Batalkan & kembalikan saldo santri"
                                  className="inline-flex items-center gap-1 px-2 py-1 text-xs text-slate-600 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  Refund
                                </button>
                              ) : (
                                <span className="text-xs text-amber-700 font-medium">Refunded</span>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

          {/* WhatsApp Gateway Log */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="p-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Log Notifikasi WhatsApp Wali
              </h2>
              <p className="text-xs text-slate-500">
                Bukti belanja, top-up, penggantian kartu, & peringatan PIN otomatis.
              </p>
            </div>
            <div className="divide-y divide-slate-100 overflow-y-auto max-h-[480px]">
              {waNotifications.length === 0 ? (
                <p className="p-6 text-sm text-slate-500 text-center">
                  Belum ada log notifikasi terkirim.
                </p>
              ) : (
                waNotifications.slice(0, 15).map((wa) => (
                  <div key={wa.id} className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-medium text-slate-800">{wa.santriName}</span>
                      <span>{formatDateTimeID(wa.createdAt)}</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{wa.message}</p>
                    <p className="text-[11px] font-mono text-slate-400">
                      Tujuan: {wa.recipientPhone} · {wa.eventType}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
        </div>
      )}

      {/* TAB 2: SANTRI & KARTU QR */}
      {activeTab === 'santri' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={santriSearch}
                onChange={(e) => setSantriSearch(e.target.value)}
                placeholder="Cari nama santri, NIS, atau asrama..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowBulkLimitModal(true)}
                disabled={santriList.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-200 bg-white text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Atur Limit Massal
              </button>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(['all', 'putra', 'putri'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGenderFilter(g)}
                    className={`px-3 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                      genderFilter === g ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {g === 'all' ? 'Semua' : `Santri ${g}`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Santri & Kelas/Asrama</th>
                  <th className="py-2.5 px-4">Wali & VA</th>
                  <th className="py-2.5 px-4 text-right">Saldo Aktif</th>
                  <th className="py-2.5 px-4 text-right">Limit Harian</th>
                  <th className="py-2.5 px-4">Kartu & Keamanan</th>
                  <th className="py-2.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredSantri.map((s) => {
                  const isLocked = s.lockedUntil > Date.now();
                  const spentToday = s.lastSpentDate === today ? s.dailySpent : 0;
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-slate-100 overflow-hidden border border-slate-200 shrink-0">
                            {s.photoUrl ? (
                              <img
                                src={s.photoUrl}
                                alt={s.fullName}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-xs font-bold text-slate-500">
                                {s.fullName.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900">{s.fullName}</p>
                            <p className="text-xs text-slate-500">
                              <span className="font-mono">NIS {s.nis}</span> · {s.classRoom}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-slate-800">{s.waliName}</p>
                        <p className="text-xs font-mono text-slate-500">VA {s.vaNumber}</p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatIDR(s.balance)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        <p className="text-slate-900">{formatIDR(s.dailyLimit)}</p>
                        <p className="text-xs text-slate-500">Terpakai: {formatIDR(spentToday)}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="text-xs font-mono text-slate-700">
                          {cardById.get(s.activeCardId)?.cardNumber || 'SP-AKTIF'}
                        </p>
                        <p className={`text-xs font-medium ${isLocked ? 'text-red-700' : 'text-emerald-700'}`}>
                          {isLocked ? 'PIN Terkunci (3x Salah)' : `PIN ${s.pinLength} Digit Aktif`}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          {isLocked && (
                            <button
                              type="button"
                              onClick={() => unlockSantriPinLock(s.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-red-50 text-red-700 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
                            >
                              <LockOpen className="w-3.5 h-3.5" />
                              Buka PIN
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setPinResetTarget(s);
                              setNewPinInput('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
                            title="Reset PIN santri"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            PIN
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setLimitEditTarget(s);
                              setLimitInput(String(s.dailyLimit));
                            }}
                            className="px-2.5 py-1.5 text-xs font-medium border border-slate-200 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
                          >
                            Limit
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewSantri(s)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-700 text-white rounded-lg hover:bg-emerald-800 cursor-pointer"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            Kartu QR
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: TOP-UP SALDO */}
      {activeTab === 'topup' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleTopupSubmit}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 h-fit"
          >
            <div>
              <h2 className="text-base font-semibold text-slate-900">Isi Ulang Saldo Santri</h2>
              <p className="text-xs text-slate-500">
                Catat setoran tunai loket pondok atau verifikasi transfer Virtual Account wali.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Pilih Santri</label>
              <select
                value={topupSantriId || santriList[0]?.id || ''}
                onChange={(e) => setTopupSantriId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              >
                {santriList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} (NIS {s.nis}) — Saldo {formatIDR(s.balance)}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Metode Pembayaran</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTopupMethod(TopupMethod.CASH_ADMIN)}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border cursor-pointer ${
                    topupMethod === TopupMethod.CASH_ADMIN
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  Tunai Loket Pondok
                </button>
                <button
                  type="button"
                  onClick={() => setTopupMethod(TopupMethod.VA_TRANSFER)}
                  className={`py-2 px-3 text-xs font-medium rounded-lg border cursor-pointer ${
                    topupMethod === TopupMethod.VA_TRANSFER
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-slate-700 border-slate-200'
                  }`}
                >
                  Transfer Virtual Account
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">Nominal Top-Up (Rp)</label>
              <input
                type="number"
                min={1000}
                step={1000}
                value={topupAmount}
                onChange={(e) => setTopupAmount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                required
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[20000, 50000, 100000, 250000].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setTopupAmount(String(val))}
                    className="px-2.5 py-1 text-xs font-mono bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
                  >
                    {formatIDR(val)}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={submittingTopup || santriList.length === 0}
              className="w-full py-2.5 px-4 bg-emerald-700 text-white text-sm font-medium rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
            >
              {submittingTopup ? 'Memproses...' : 'Proses Top-Up & Kirim Bukti WA'}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Riwayat Top-Up Saldo</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Ref & Waktu</th>
                    <th className="py-2.5 px-4">Santri</th>
                    <th className="py-2.5 px-4">Metode</th>
                    <th className="py-2.5 px-4 text-right">Nominal</th>
                    <th className="py-2.5 px-4 text-right">Saldo Akhir</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {topups.map((tp) => (
                    <tr key={tp.id}>
                      <td className="py-3 px-4">
                        <p className="font-mono text-xs font-medium text-slate-900">
                          {tp.referenceNo}
                        </p>
                        <p className="text-xs text-slate-500">{formatDateTimeID(tp.createdAt)}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900">{tp.santriName}</p>
                        <p className="text-xs font-mono text-slate-500">NIS {tp.nis}</p>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        {tp.method === TopupMethod.CASH_ADMIN ? 'Tunai Loket Pondok' : 'Virtual Account'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">
                        +{formatIDR(tp.amount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {formatIDR(tp.balanceAfter)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: MERCHANT & SETTLEMENT */}
      {activeTab === 'merchant' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Unit Usaha Pondok & Pencairan Dana (Settlement)
              </h2>
              <p className="text-xs text-slate-500">
                Verifikasi omzet digital kantin sebelum menyerahkan uang tunai/transfer agar saldo merchant kembali Rp 0.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowCatalogModal(true)}
                disabled={merchants.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 bg-white text-slate-800 text-sm font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Tambah Produk POS
              </button>
              <button
                type="button"
                onClick={() => setShowMerchantModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 text-white text-sm font-medium rounded-lg hover:bg-emerald-800 cursor-pointer"
              >
                <Store className="w-4 h-4" />
                Daftar Merchant Baru
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {merchants.map((m) => (
              <div
                key={m.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-1">
                  <p className="text-xs text-slate-500 capitalize">
                    {m.category.replace('_', ' ')} · Kasir: {m.kasirName}
                  </p>
                  <h3 className="text-base font-semibold text-slate-900">{m.merchantName}</h3>
                  <p className="text-xs font-mono text-slate-500">{m.kasirEmail}</p>
                </div>

                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">Belum Dicairkan</span>
                    <span className="font-mono tabular-nums font-bold text-amber-700">
                      {formatIDR(m.unsettledBalance)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Total Sudah Dicairkan</span>
                    <span className="font-mono tabular-nums">{formatIDR(m.totalSettled)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={m.unsettledBalance <= 0}
                  onClick={() => setSettlementTarget(m)}
                  className="w-full py-2 px-4 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  Cairkan Dana (Settlement)
                </button>
              </div>
            ))}
          </div>

          {/* Settlement History & Catalog Summary */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900">Riwayat Pencairan Dana Kantin</h3>
              </div>
              <div className="divide-y divide-slate-100">
                {settlements.length === 0 ? (
                  <p className="p-6 text-sm text-slate-500 text-center">Belum ada riwayat settlement.</p>
                ) : (
                  settlements.map((st) => (
                    <div key={st.id} className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{st.merchantName}</p>
                        <p className="text-xs text-slate-500">
                          {st.method === SettlementMethod.TUNAI ? 'Tunai' : 'Transfer Bank'} · {formatDateTimeID(st.settledAt)}
                        </p>
                      </div>
                      <p className="font-mono tabular-nums font-semibold text-emerald-700">
                        {formatIDR(st.amount)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-slate-200">
                <h3 className="text-sm font-semibold text-slate-900">
                  Katalog Produk POS ({catalogItems.length} item)
                </h3>
              </div>
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {catalogItems.map((item) => (
                  <div key={item.id} className="p-3.5 flex items-center justify-between gap-3 text-sm">
                    <div>
                      <p className="font-medium text-slate-900">{item.name}</p>
                      <p className="text-xs text-slate-500">
                        {item.category} · Stok: <span className="font-mono">{item.stock}</span>
                      </p>
                    </div>
                    <p className="font-mono tabular-nums font-medium text-slate-900">
                      {formatIDR(item.price)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: AKSES PENGGUNA */}
      {activeTab === 'akses' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center gap-3">
            <Users className="w-5 h-5 text-emerald-700" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Manajemen Peran Akun Operasional (RBAC)
              </h2>
              <p className="text-xs text-slate-500">
                Tentukan apakah akun pengguna login sebagai Admin Bendahara, Kasir Kantin, atau Wali Santri.
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Nama & Email</th>
                  <th className="py-2.5 px-4">Peran Saat Ini</th>
                  <th className="py-2.5 px-4 text-right">Ubah Peran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {usersList.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{u.name}</p>
                      <p className="text-xs font-mono text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-3 px-4 capitalize font-medium text-slate-800">{u.role}</td>
                    <td className="py-3 px-4 text-right">
                      <select
                        value={u.role}
                        onChange={(e) => updateUserRoleByAdmin(u.id, e.target.value as UserRole)}
                        className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg cursor-pointer"
                      >
                        <option value={UserRole.ADMIN}>Admin / Bendahara</option>
                        <option value={UserRole.KASIR}>Kasir Kantin / Kios</option>
                        <option value={UserRole.WALI}>Wali Santri</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Preview & Replace Kartu QR */}
      {previewSantri && (
        <SantriCardPreviewModal
          santri={previewSantri}
          activeCard={cardById.get(previewSantri.activeCardId)}
          onClose={() => setPreviewSantri(null)}
          onReplaceCard={handleReplaceCard}
          canManage
        />
      )}

      {/* Modal: Registrasi Santri Baru */}
      {showRegisterModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleRegisterSubmit}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 my-8"
          >
            <h3 className="text-lg font-semibold text-slate-900">Registrasi Santri & Kartu QR Baru</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">NIS</label>
                <input
                  required
                  value={regForm.nis}
                  onChange={(e) => setRegForm({ ...regForm, nis: e.target.value })}
                  placeholder="20260105"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Gender / Asrama</label>
                <select
                  value={regForm.gender}
                  onChange={(e) => setRegForm({ ...regForm, gender: e.target.value as SantriGender })}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                >
                  <option value={SantriGender.PUTRA}>Putra</option>
                  <option value={SantriGender.PUTRI}>Putri</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap Santri</label>
                <input
                  required
                  value={regForm.fullName}
                  onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })}
                  placeholder="Misal: Ahmad Zidan"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Kelas & Asrama</label>
                <input
                  required
                  value={regForm.classRoom}
                  onChange={(e) => setRegForm({ ...regForm, classRoom: e.target.value })}
                  placeholder="X IPA 2 · Asrama Al-Ghazali"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Wali Santri</label>
                <input
                  required
                  value={regForm.waliName}
                  onChange={(e) => setRegForm({ ...regForm, waliName: e.target.value })}
                  placeholder="Bpk. Hendro"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">No. WhatsApp Wali</label>
                <input
                  required
                  value={regForm.waliPhone}
                  onChange={(e) => setRegForm({ ...regForm, waliPhone: e.target.value })}
                  placeholder="081234567890"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Email Akun Portal Wali</label>
                <input
                  required
                  type="email"
                  value={regForm.waliEmail}
                  onChange={(e) => setRegForm({ ...regForm, waliEmail: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Saldo Awal (Rp)</label>
                <input
                  required
                  type="number"
                  min={0}
                  value={regForm.initialBalance}
                  onChange={(e) => setRegForm({ ...regForm, initialBalance: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Limit Harian (Rp)</label>
                <input
                  required
                  type="number"
                  min={0}
                  value={regForm.dailyLimit}
                  onChange={(e) => setRegForm({ ...regForm, dailyLimit: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  PIN Keamanan Transaksi (4–6 digit angka)
                </label>
                <input
                  required
                  type="password"
                  pattern="\d{4,6}"
                  maxLength={6}
                  value={regForm.pin}
                  onChange={(e) => setRegForm({ ...regForm, pin: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowRegisterModal(false)}
                className="px-4 py-2 text-sm text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submittingReg}
                className="px-4 py-2 bg-emerald-700 text-white text-sm font-medium rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
              >
                {submittingReg ? 'Menyimpan...' : 'Simpan & Cetak QR'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Atur Limit */}
      {limitEditTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveLimit}
            className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-5 space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-900">
              Atur Limit Harian — {limitEditTarget.fullName}
            </h3>
            <input
              type="number"
              min={0}
              step={1000}
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              required
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLimitEditTarget(null)}
                className="px-3 py-1.5 text-sm text-slate-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-emerald-700 text-white text-sm font-medium rounded-lg cursor-pointer"
              >
                Simpan Limit
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Merchant Baru */}
      {showMerchantModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateMerchant}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-semibold text-slate-900">Tambah Unit Usaha Merchant</h3>
            <div className="space-y-3">
              <input
                required
                placeholder="Nama Kantin / Koperasi"
                value={merchantForm.merchantName}
                onChange={(e) => setMerchantForm({ ...merchantForm, merchantName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <select
                value={merchantForm.category}
                onChange={(e) =>
                  setMerchantForm({ ...merchantForm, category: e.target.value as MerchantCategory })
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              >
                <option value={MerchantCategory.KANTIN}>Kantin</option>
                <option value={MerchantCategory.KOPERASI}>Koperasi</option>
                <option value={MerchantCategory.TOKO_KITAB}>Toko Kitab</option>
                <option value={MerchantCategory.LAUNDRY}>Laundry</option>
              </select>
              <input
                required
                placeholder="Nama Penanggung Jawab Kasir"
                value={merchantForm.kasirName}
                onChange={(e) => setMerchantForm({ ...merchantForm, kasirName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <input
                required
                type="email"
                placeholder="Email Kasir"
                value={merchantForm.kasirEmail}
                onChange={(e) => setMerchantForm({ ...merchantForm, kasirEmail: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowMerchantModal(false)}
                className="px-3 py-2 text-sm text-slate-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-700 text-white text-sm font-medium rounded-lg cursor-pointer"
              >
                Simpan Merchant
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Produk Katalog Baru */}
      {showCatalogModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateCatalog}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-semibold text-slate-900">Tambah Produk Katalog POS</h3>
            <div className="space-y-3">
              <select
                value={catalogForm.merchantId || merchants[0]?.id || ''}
                onChange={(e) => setCatalogForm({ ...catalogForm, merchantId: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              >
                {merchants.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.merchantName}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Nama Produk (misal: Nasi Goreng Santri)"
                value={catalogForm.name}
                onChange={(e) => setCatalogForm({ ...catalogForm, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  type="number"
                  min={500}
                  placeholder="Harga (Rp)"
                  value={catalogForm.price}
                  onChange={(e) => setCatalogForm({ ...catalogForm, price: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
                <input
                  required
                  type="number"
                  min={0}
                  placeholder="Stok"
                  value={catalogForm.stock}
                  onChange={(e) => setCatalogForm({ ...catalogForm, stock: e.target.value })}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                />
              </div>
              <input
                required
                placeholder="Kategori (Makanan, Minuman, ATK, Kitab)"
                value={catalogForm.category}
                onChange={(e) => setCatalogForm({ ...catalogForm, category: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCatalogModal(false)}
                className="px-3 py-2 text-sm text-slate-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-700 text-white text-sm font-medium rounded-lg cursor-pointer"
              >
                Simpan Produk
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Settlement Pencairan Dana */}
      {settlementTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmSettlement}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-semibold text-slate-900">
              Pencairan Dana — {settlementTarget.merchantName}
            </h3>
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200">
              <p className="text-xs text-slate-500">Total Omzet Siap Dicairkan</p>
              <p className="text-2xl font-bold font-mono text-emerald-700 mt-0.5">
                {formatIDR(settlementTarget.unsettledBalance)}
              </p>
            </div>
            <div className="space-y-3">
              <select
                value={settlementMethod}
                onChange={(e) => setSettlementMethod(e.target.value as SettlementMethod)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              >
                <option value={SettlementMethod.TUNAI}>Serahkan Uang Tunai</option>
                <option value={SettlementMethod.TRANSFER_BANK}>Transfer Rekening Pengelola</option>
              </select>
              <input
                value={settlementNotes}
                onChange={(e) => setSettlementNotes(e.target.value)}
                placeholder="Catatan pencairan"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSettlementTarget(null)}
                className="px-3 py-2 text-sm text-slate-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submittingSettlement}
                className="px-4 py-2 bg-emerald-700 text-white text-sm font-medium rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
              >
                {submittingSettlement ? 'Memproses...' : 'Tandai Sudah Dicairkan'}
              </button>
            </div>
          </form>
        </div>
      )}
      {/* Modal: Atur Limit Massal per Jenjang/Asrama */}
      {showBulkLimitModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleBulkLimitSave}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-semibold text-slate-900">
              Atur Limit Belanja Harian Massal
            </h3>
            <p className="text-xs text-slate-500">
              Terapkan batas belanja harian serentak berdasarkan jenjang pendidikan atau asrama.
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Target Jenjang / Asrama
                </label>
                <select
                  value={bulkScope}
                  onChange={(e) => setBulkScope(e.target.value as typeof bulkScope)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                >
                  <option value="all">Seluruh Santri ({santriList.length} santri)</option>
                  <option value="mts">Jenjang MTs / SMP (Kelas VII–IX)</option>
                  <option value="ma">Jenjang MA / SMA (Kelas X–XII)</option>
                  <option value="putra">Asrama Putra</option>
                  <option value="putri">Asrama Putri</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Limit Belanja Harian Baru (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={bulkLimitInput}
                  onChange={(e) => setBulkLimitInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
                  required
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBulkLimitModal(false)}
                className="px-3 py-2 text-sm text-slate-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-700 text-white text-sm font-medium rounded-lg cursor-pointer"
              >
                Terapkan Limit Massal
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Reset PIN Santri */}
      {pinResetTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleResetPinSave}
            className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-5 space-y-4"
          >
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Reset PIN — {pinResetTarget.fullName}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Masukkan 4–6 digit PIN baru. Kunci salah PIN juga akan otomatis dibuka.
              </p>
            </div>
            <input
              type="password"
              pattern="\d{4,6}"
              maxLength={6}
              placeholder="PIN baru (4-6 angka)"
              value={newPinInput}
              onChange={(e) => setNewPinInput(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg"
              required
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPinResetTarget(null)}
                className="px-3 py-1.5 text-sm text-slate-600 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-emerald-700 text-white text-sm font-medium rounded-lg cursor-pointer"
              >
                Simpan PIN Baru
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
