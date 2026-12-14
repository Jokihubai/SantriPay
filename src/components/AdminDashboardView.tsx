import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  Calendar,
  CreditCard,
  Download,
  FileDown,
  KeyRound,
  LockOpen,
  Plus,
  Receipt,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Store,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { exportBulkSantriCardsPdf } from '../lib/cardPdf.ts';
import { formatDateTimeID, formatIDR, getTodayDateKey } from '../lib/crypto.ts';
import {
  bulkUpdateDailyLimit,
  collectMonthlyServiceFees,
  createCatalogItem,
  createMerchant,
  processMerchantSettlement,
  processTopup,
  refundTransaction,
  registerSantriWithCard,
  replaceSantriCard,
  resetSantriPin,
  savePesantrenSettings,
  seedDemoPesantrenData,
  unlockSantriPinLock,
  updateMerchantName,
  updateSantriDailyLimit,
  updateUserRoleByAdmin,
} from '../lib/ledgerService.ts';
import { SantriCardPreviewModal } from './SantriCardPreviewModal.tsx';
import {
  DEFAULT_PESANTREN_SETTINGS,
  MerchantCategory,
  SantriGender,
  SantriStatus,
  SettlementMethod,
  TopupMethod,
  UserRole,
  type CatalogItem,
  type LedgerTransaction,
  type Merchant,
  type PesantrenSettings,
  type SantriCard,
  type SantriProfile,
  type ServiceFeeRecord,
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
  serviceFees: ServiceFeeRecord[];
  usersList: UserAccount[];
  pesantrenSettings?: PesantrenSettings;
  autoFeeNotice?: string | null;
  onDismissAutoFeeNotice?: () => void;
}

type AdminTab = 'audit' | 'santri' | 'topup' | 'layanan' | 'merchant' | 'akses' | 'profil';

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
  serviceFees,
  usersList,
  pesantrenSettings = DEFAULT_PESANTREN_SETTINGS,
  autoFeeNotice = null,
  onDismissAutoFeeNotice,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('audit');
  const [seeding, setSeeding] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [profileForm, setProfileForm] = useState({
    schoolName: pesantrenSettings.schoolName,
    address: pesantrenSettings.address,
    phone: pesantrenSettings.phone,
    email: pesantrenSettings.email,
    contactPerson: pesantrenSettings.contactPerson,
    legalNote: pesantrenSettings.legalNote,
    serviceHours: pesantrenSettings.serviceHours,
    instagramHandle: pesantrenSettings.instagramHandle || '',
    youtubeName: pesantrenSettings.youtubeName || '',
    websiteUrl: pesantrenSettings.websiteUrl || '',
    monthlyServiceFee: pesantrenSettings.monthlyServiceFee ?? 2000,
    monthlyServiceFeeEnabled: pesantrenSettings.monthlyServiceFeeEnabled ?? true,
    monthlyServiceFeeAutoCollect: pesantrenSettings.monthlyServiceFeeAutoCollect ?? true,
    monthlyServiceFeeBillingDay: pesantrenSettings.monthlyServiceFeeBillingDay ?? 1,
    monthlyServiceFeeNote:
      pesantrenSettings.monthlyServiceFeeNote || 'Biaya layanan & pemeliharaan sistem SantriPay',
  });
  const [savingProfile, setSavingProfile] = useState(false);

  const [feePeriod, setFeePeriod] = useState(() => getTodayDateKey().slice(0, 7));
  const [feeAmountInput, setFeeAmountInput] = useState(
    String(pesantrenSettings.monthlyServiceFee ?? 2000)
  );
  const [feeEnabledInput, setFeeEnabledInput] = useState(
    pesantrenSettings.monthlyServiceFeeEnabled ?? true
  );
  const [feeAutoCollectInput, setFeeAutoCollectInput] = useState(
    pesantrenSettings.monthlyServiceFeeAutoCollect ?? true
  );
  const [feeBillingDayInput, setFeeBillingDayInput] = useState(
    String(pesantrenSettings.monthlyServiceFeeBillingDay ?? 1)
  );
  const [feeNoteInput, setFeeNoteInput] = useState(
    pesantrenSettings.monthlyServiceFeeNote || 'Biaya layanan & pemeliharaan sistem SantriPay'
  );
  const [savingFeeConfig, setSavingFeeConfig] = useState(false);
  const [collectingFees, setCollectingFees] = useState(false);

  useEffect(() => {
    setProfileForm({
      schoolName: pesantrenSettings.schoolName,
      address: pesantrenSettings.address,
      phone: pesantrenSettings.phone,
      email: pesantrenSettings.email,
      contactPerson: pesantrenSettings.contactPerson,
      legalNote: pesantrenSettings.legalNote,
      serviceHours: pesantrenSettings.serviceHours,
      instagramHandle: pesantrenSettings.instagramHandle || '',
      youtubeName: pesantrenSettings.youtubeName || '',
      websiteUrl: pesantrenSettings.websiteUrl || '',
      monthlyServiceFee: pesantrenSettings.monthlyServiceFee ?? 2000,
      monthlyServiceFeeEnabled: pesantrenSettings.monthlyServiceFeeEnabled ?? true,
      monthlyServiceFeeAutoCollect: pesantrenSettings.monthlyServiceFeeAutoCollect ?? true,
      monthlyServiceFeeBillingDay: pesantrenSettings.monthlyServiceFeeBillingDay ?? 1,
      monthlyServiceFeeNote:
        pesantrenSettings.monthlyServiceFeeNote || 'Biaya layanan & pemeliharaan sistem SantriPay',
    });
    setFeeAmountInput(String(pesantrenSettings.monthlyServiceFee ?? 2000));
    setFeeEnabledInput(pesantrenSettings.monthlyServiceFeeEnabled ?? true);
    setFeeAutoCollectInput(pesantrenSettings.monthlyServiceFeeAutoCollect ?? true);
    setFeeBillingDayInput(String(pesantrenSettings.monthlyServiceFeeBillingDay ?? 1));
    setFeeNoteInput(
      pesantrenSettings.monthlyServiceFeeNote || 'Biaya layanan & pemeliharaan sistem SantriPay'
    );
  }, [pesantrenSettings]);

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
  const [auditTopupMethodFilter, setAuditTopupMethodFilter] = useState<'all' | TopupMethod>('all');
  const [auditStartDate, setAuditStartDate] = useState<string>('');
  const [auditEndDate, setAuditEndDate] = useState<string>('');
  const [topupStartDate, setTopupStartDate] = useState<string>('');
  const [topupEndDate, setTopupEndDate] = useState<string>('');
  const [topupMethodFilter, setTopupMethodFilter] = useState<'all' | TopupMethod>('all');
  const [exportingBulkPdf, setExportingBulkPdf] = useState(false);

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

  const shiftDateKey = (baseDateKey: string, deltaDays: number): string => {
    const [y, m, d] = baseDateKey.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
    const yy = dt.getFullYear();
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const dd = String(dt.getDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  };

  const monthStartDateKey = `${today.slice(0, 8)}01`;
  const sevenDaysAgoDateKey = shiftDateKey(today, -6);

  const getDatePreset = (start: string, end: string) => {
    if (!start && !end) return 'all';
    if (start === today && end === today) return 'today';
    if (start === sevenDaysAgoDateKey && end === today) return '7days';
    if (start === monthStartDateKey && end === today) return 'month';
    return 'custom';
  };

  const activeDatePreset = useMemo(
    () => getDatePreset(auditStartDate, auditEndDate),
    [auditStartDate, auditEndDate, today, sevenDaysAgoDateKey, monthStartDateKey]
  );

  const activeTopupDatePreset = useMemo(
    () => getDatePreset(topupStartDate, topupEndDate),
    [topupStartDate, topupEndDate, today, sevenDaysAgoDateKey, monthStartDateKey]
  );

  const applyAuditDatePreset = (preset: 'today' | '7days' | 'month' | 'all') => {
    if (preset === 'all') {
      setAuditStartDate('');
      setAuditEndDate('');
    } else if (preset === 'today') {
      setAuditStartDate(today);
      setAuditEndDate(today);
    } else if (preset === '7days') {
      setAuditStartDate(sevenDaysAgoDateKey);
      setAuditEndDate(today);
    } else {
      setAuditStartDate(monthStartDateKey);
      setAuditEndDate(today);
    }
  };

  const applyTopupDatePreset = (preset: 'today' | '7days' | 'month' | 'all') => {
    if (preset === 'all') {
      setTopupStartDate('');
      setTopupEndDate('');
    } else if (preset === 'today') {
      setTopupStartDate(today);
      setTopupEndDate(today);
    } else if (preset === '7days') {
      setTopupStartDate(sevenDaysAgoDateKey);
      setTopupEndDate(today);
    } else {
      setTopupStartDate(monthStartDateKey);
      setTopupEndDate(today);
    }
  };

  const buildDateWindow = (rawStart: string, rawEnd: string) => {
    const parseBoundary = (dateStr: string, endOfDay: boolean): number | null => {
      if (!dateStr) return null;
      const parts = dateStr.split('-').map(Number);
      if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
      const [y, m, d] = parts;
      return new Date(
        y,
        m - 1,
        d,
        endOfDay ? 23 : 0,
        endOfDay ? 59 : 0,
        endOfDay ? 59 : 0,
        endOfDay ? 999 : 0
      ).getTime();
    };

    const normalizedStart = rawStart && rawEnd && rawStart > rawEnd ? rawEnd : rawStart;
    const normalizedEnd = rawStart && rawEnd && rawStart > rawEnd ? rawStart : rawEnd;

    const startMs = parseBoundary(normalizedStart, false);
    const endMs = parseBoundary(normalizedEnd, true);

    const toMillis = (ts?: Date | { toDate?: () => Date; toMillis?: () => number } | null): number | null => {
      if (!ts) return null;
      if (ts instanceof Date) return ts.getTime();
      if (typeof ts.toMillis === 'function') return ts.toMillis();
      if (typeof ts.toDate === 'function') return ts.toDate().getTime();
      return null;
    };

    const inRange = (ts?: Date | { toDate?: () => Date; toMillis?: () => number } | null): boolean => {
      if (startMs === null && endMs === null) return true;
      const ms = toMillis(ts);
      if (ms === null) return false;
      if (startMs !== null && ms < startMs) return false;
      if (endMs !== null && ms > endMs) return false;
      return true;
    };

    const formatShortDate = (dateStr: string) => {
      const [y, m, d] = dateStr.split('-').map(Number);
      return new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(new Date(y, m - 1, d));
    };

    let periodLabel = 'Semua Periode';
    if (normalizedStart && normalizedEnd) {
      periodLabel =
        normalizedStart === normalizedEnd
          ? formatShortDate(normalizedStart)
          : `${formatShortDate(normalizedStart)} – ${formatShortDate(normalizedEnd)}`;
    } else if (normalizedStart) {
      periodLabel = `Mulai ${formatShortDate(normalizedStart)}`;
    } else if (normalizedEnd) {
      periodLabel = `Sampai ${formatShortDate(normalizedEnd)}`;
    }

    return { normalizedStart, normalizedEnd, periodLabel, inRange };
  };

  const auditRecap = useMemo(() => {
    const { normalizedStart, normalizedEnd, periodLabel, inRange } = buildDateWindow(
      auditStartDate,
      auditEndDate
    );

    const rangeTransactions = transactions.filter((t) => inRange(t.createdAt));
    const filteredTransactions = rangeTransactions.filter(
      (t) => auditMerchantFilter === 'all' || t.merchantId === auditMerchantFilter
    );
    const successTransactions = filteredTransactions.filter((t) => t.status === 'success');
    const refundedTransactions = filteredTransactions.filter((t) => t.status === 'refunded');

    const spendTotal = successTransactions.reduce((acc, t) => acc + (t.totalAmount || 0), 0);
    const refundTotal = refundedTransactions.reduce((acc, t) => acc + (t.totalAmount || 0), 0);

    const rangeTopups = topups.filter((t) => t.status === 'paid' && inRange(t.createdAt));
    const filteredTopups = rangeTopups.filter(
      (t) => auditTopupMethodFilter === 'all' || t.method === auditTopupMethodFilter
    );
    const topupTotal = rangeTopups.reduce((acc, t) => acc + (t.amount || 0), 0);
    const topupTunaiList = rangeTopups.filter((t) => t.method === TopupMethod.CASH_ADMIN);
    const topupVaList = rangeTopups.filter((t) => t.method !== TopupMethod.CASH_ADMIN);
    const topupTunai = topupTunaiList.reduce((acc, t) => acc + (t.amount || 0), 0);
    const topupVa = topupVaList.reduce((acc, t) => acc + (t.amount || 0), 0);

    const rangeServiceFees = serviceFees.filter((sf) => inRange(sf.createdAt));
    const serviceFeeTotal = rangeServiceFees.reduce((acc, sf) => acc + (sf.amount || 0), 0);

    const rangeSettlements = settlements.filter(
      (s) =>
        inRange(s.settledAt) &&
        (auditMerchantFilter === 'all' || s.merchantId === auditMerchantFilter)
    );
    const settlementTotal = rangeSettlements.reduce((acc, s) => acc + (s.amount || 0), 0);

    const netCashflow = topupTotal - spendTotal - serviceFeeTotal;

    return {
      normalizedStart,
      normalizedEnd,
      periodLabel,
      rangeTransactions,
      filteredTransactions,
      spendCount: successTransactions.length,
      spendTotal,
      refundCount: refundedTransactions.length,
      refundTotal,
      rangeTopups,
      filteredTopups,
      topupCount: rangeTopups.length,
      topupTotal,
      topupTunai,
      topupTunaiCount: topupTunaiList.length,
      topupVa,
      topupVaCount: topupVaList.length,
      serviceFeeCount: rangeServiceFees.length,
      serviceFeeTotal,
      settlementCount: rangeSettlements.length,
      settlementTotal,
      netCashflow,
    };
  }, [
    auditStartDate,
    auditEndDate,
    auditMerchantFilter,
    auditTopupMethodFilter,
    transactions,
    topups,
    serviceFees,
    settlements,
  ]);

  const topupRecap = useMemo(() => {
    const { normalizedStart, normalizedEnd, periodLabel, inRange } = buildDateWindow(
      topupStartDate,
      topupEndDate
    );

    const rangeTopups = topups.filter((t) => t.status === 'paid' && inRange(t.createdAt));
    const filteredTopups = rangeTopups.filter(
      (t) => topupMethodFilter === 'all' || t.method === topupMethodFilter
    );
    const tunaiList = rangeTopups.filter((t) => t.method === TopupMethod.CASH_ADMIN);
    const vaList = rangeTopups.filter((t) => t.method !== TopupMethod.CASH_ADMIN);

    const totalAmount = rangeTopups.reduce((acc, t) => acc + (t.amount || 0), 0);
    const tunaiAmount = tunaiList.reduce((acc, t) => acc + (t.amount || 0), 0);
    const vaAmount = vaList.reduce((acc, t) => acc + (t.amount || 0), 0);
    const filteredAmount = filteredTopups.reduce((acc, t) => acc + (t.amount || 0), 0);

    return {
      normalizedStart,
      normalizedEnd,
      periodLabel,
      rangeTopups,
      filteredTopups,
      totalCount: rangeTopups.length,
      totalAmount,
      tunaiCount: tunaiList.length,
      tunaiAmount,
      vaCount: vaList.length,
      vaAmount,
      filteredAmount,
    };
  }, [topupStartDate, topupEndDate, topupMethodFilter, topups]);

  const kpis = useMemo(() => {
    const floatingFund = santriList.reduce((acc, s) => acc + (s.balance || 0), 0);
    const totalTopupIn = topups
      .filter((t) => t.status === 'paid')
      .reduce((acc, t) => acc + (t.amount || 0), 0);
    const totalSpendOut = transactions
      .filter((t) => t.status === 'success')
      .reduce((acc, t) => acc + (t.totalAmount || 0), 0);
    const totalUnsettled = merchants.reduce((acc, m) => acc + (m.unsettledBalance || 0), 0);
    const totalServiceFees = serviceFees.reduce((acc, sf) => acc + (sf.amount || 0), 0);
    return { floatingFund, totalTopupIn, totalSpendOut, totalUnsettled, totalServiceFees };
  }, [santriList, topups, transactions, merchants, serviceFees]);

  const serviceFeeStats = useMemo(() => {
    const feeNum = Math.max(0, Math.round(Number(feeAmountInput) || 0));
    const paidSet = new Set(
      serviceFees.filter((sf) => sf.periodKey === feePeriod).map((sf) => sf.santriId)
    );
    const activeSantri = santriList.filter((s) => s.status === SantriStatus.ACTIVE);
    const alreadyPaidCount = activeSantri.filter((s) => paidSet.has(s.id)).length;
    const readySantri = activeSantri.filter((s) => !paidSet.has(s.id) && s.balance >= feeNum);
    const insufficientSantri = activeSantri.filter((s) => !paidSet.has(s.id) && s.balance < feeNum);
    const periodCollected = serviceFees
      .filter((sf) => sf.periodKey === feePeriod)
      .reduce((acc, sf) => acc + (sf.amount || 0), 0);

    return {
      feeNum,
      paidSet,
      activeSantri,
      alreadyPaidCount,
      readySantri,
      insufficientSantri,
      periodCollected,
    };
  }, [serviceFees, santriList, feePeriod, feeAmountInput]);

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
    const header = ['Invoice,Waktu,Santri,NIS,Merchant,Item,Nominal,Saldo Sebelum,Saldo Sesudah,Status'];
    const rows = auditRecap.filteredTransactions.map((t) =>
      [
        t.invoiceCode,
        `"${formatDateTimeID(t.createdAt)}"`,
        `"${(t.santriName || '').replace(/"/g, '""')}"`,
        t.nis,
        `"${(t.merchantName || '').replace(/"/g, '""')}"`,
        `"${(t.itemsSummary || '').replace(/"/g, '""')}"`,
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
    const rangeSlug =
      auditRecap.normalizedStart || auditRecap.normalizedEnd
        ? `${auditRecap.normalizedStart || 'awal'}-sd-${auditRecap.normalizedEnd || 'akhir'}`
        : today;
    a.download = `audit-santripay-${rangeSlug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportTopupsCsv = (
    rowsData: TopupRecord[],
    startStr: string,
    endStr: string
  ) => {
    const header = ['Referensi,Waktu,Santri,NIS,Metode,Nominal,Saldo Sebelum,Saldo Sesudah,Petugas,Status'];
    const rows = rowsData.map((t) =>
      [
        t.referenceNo,
        `"${formatDateTimeID(t.createdAt)}"`,
        `"${(t.santriName || '').replace(/"/g, '""')}"`,
        t.nis,
        t.method === TopupMethod.CASH_ADMIN ? 'Tunai Loket Pondok' : 'Transfer Virtual Account',
        t.amount,
        t.balanceBefore,
        t.balanceAfter,
        `"${(t.processedByEmail || '').replace(/"/g, '""')}"`,
        t.status,
      ].join(',')
    );
    const blob = new Blob([[...header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const rangeSlug =
      startStr || endStr ? `${startStr || 'awal'}-sd-${endStr || 'akhir'}` : today;
    a.download = `rekap-topup-santripay-${rangeSlug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportAuditRecapCsv = () => {
    const selectedMerchantName =
      auditMerchantFilter === 'all'
        ? 'Semua Merchant'
        : merchants.find((m) => m.id === auditMerchantFilter)?.merchantName || 'Merchant';

    const lines: string[] = [
      'Komponen Rekap Audit,Keterangan,Jumlah Transaksi,Nominal (IDR)',
      `"Periode Audit","${auditRecap.periodLabel}",,`,
      `"Filter Merchant","${selectedMerchantName.replace(/"/g, '""')}",,`,
      `"Top-Up Masuk (Paid)","Tunai & Virtual Account",${auditRecap.topupCount},${auditRecap.topupTotal}`,
      `"  - Top-Up Tunai Bendahara","Setoran tunai lokal",${auditRecap.topupTunaiCount},${auditRecap.topupTunai}`,
      `"  - Top-Up Virtual Account","Transfer bank / VA",${auditRecap.topupVaCount},${auditRecap.topupVa}`,
      `"Belanja Kantin Sukses","${selectedMerchantName.replace(/"/g, '""')}",${auditRecap.spendCount},${auditRecap.spendTotal}`,
      `"Transaksi Refund","Saldo dikembalikan ke santri",${auditRecap.refundCount},${auditRecap.refundTotal}`,
      `"Biaya Layanan Bulanan","Potongan administrasi santri",${auditRecap.serviceFeeCount},${auditRecap.serviceFeeTotal}`,
      `"Pencairan Merchant (Settlement)","${selectedMerchantName.replace(/"/g, '""')}",${auditRecap.settlementCount},${auditRecap.settlementTotal}`,
      `"Selisih Arus Kas Periode","Top-Up Masuk - Belanja - Biaya Layanan",,${auditRecap.netCashflow}`,
      '',
      'Rekap per Unit Usaha,Transaksi Sukses,Omzet Periode (IDR),Saldo Belum Cair Saat Ini (IDR)',
      ...merchants.map((m) => {
        const mTxs = auditRecap.rangeTransactions.filter(
          (t) => t.merchantId === m.id && t.status === 'success'
        );
        const mVol = mTxs.reduce((acc, t) => acc + (t.totalAmount || 0), 0);
        return `"${m.merchantName.replace(/"/g, '""')}",${mTxs.length},${mVol},${m.unsettledBalance || 0}`;
      }),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const rangeSlug =
      auditRecap.normalizedStart || auditRecap.normalizedEnd
        ? `${auditRecap.normalizedStart || 'awal'}-sd-${auditRecap.normalizedEnd || 'akhir'}`
        : today;
    a.download = `rekap-audit-santripay-${rangeSlug}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveServiceFeeConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericFee = Math.max(0, Math.round(Number(feeAmountInput) || 0));
    const billingDay = Math.min(28, Math.max(1, Math.round(Number(feeBillingDayInput) || 1)));
    setSavingFeeConfig(true);
    try {
      await savePesantrenSettings({
        ...profileForm,
        monthlyServiceFee: numericFee,
        monthlyServiceFeeEnabled: feeEnabledInput,
        monthlyServiceFeeAutoCollect: feeAutoCollectInput,
        monthlyServiceFeeBillingDay: billingDay,
        monthlyServiceFeeNote:
          feeNoteInput.trim().slice(0, 120) || 'Biaya layanan & pemeliharaan sistem SantriPay',
      });
      notify(
        'ok',
        feeEnabledInput
          ? `Biaya layanan ${formatIDR(numericFee)}/bulan disimpan (${
              feeAutoCollectInput ? `potong otomatis mulai tanggal ${billingDay}` : 'penagihan manual'
            }).`
          : 'Biaya layanan bulanan dinonaktifkan.'
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal menyimpan pengaturan biaya layanan.');
    } finally {
      setSavingFeeConfig(false);
    }
  };

  const handleCollectServiceFees = async (targetIds: string[]) => {
    const numericFee = Math.max(0, Math.round(Number(feeAmountInput) || 0));
    if (!feeEnabledInput) {
      notify('err', 'Aktifkan terlebih dahulu status Biaya Layanan Bulanan sebelum menagih.');
      return;
    }
    if (numericFee <= 0) {
      notify('err', 'Nominal biaya layanan harus lebih besar dari Rp 0.');
      return;
    }
    if (targetIds.length === 0) {
      notify('err', 'Tidak ada santri yang memenuhi syarat penagihan untuk periode ini.');
      return;
    }
    setCollectingFees(true);
    try {
      const res = await collectMonthlyServiceFees({
        periodKey: feePeriod,
        feeAmount: numericFee,
        note: feeNoteInput,
        santriIds: targetIds,
        adminEmail,
      });
      notify(
        'ok',
        `Penagihan periode ${feePeriod} selesai: ${res.processedCount} santri dipotong (${formatIDR(
          res.totalCollected
        )}), ${res.skippedAlreadyPaid} sudah lunas bulan ini, ${res.skippedInsufficientBalance} saldo belum cukup.`
      );
    } catch (err) {
      notify('err', err instanceof Error ? err.message : 'Gagal memproses biaya layanan bulanan.');
    } finally {
      setCollectingFees(false);
    }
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
            { id: 'layanan', label: 'Biaya Layanan' },
            { id: 'merchant', label: 'Merchant & Pencairan' },
            { id: 'akses', label: 'Akun & Peran' },
            { id: 'profil', label: 'Profil Pesantren' },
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

      {autoFeeNotice && (
        <div className="p-3.5 rounded-lg border bg-emerald-50 border-emerald-200 text-emerald-900 text-sm font-medium flex items-center justify-between gap-4">
          <span>{autoFeeNotice}</span>
          {onDismissAutoFeeNotice && (
            <button
              type="button"
              onClick={onDismissAutoFeeNotice}
              className="text-xs font-semibold text-emerald-800 hover:underline shrink-0 cursor-pointer"
            >
              Tutup
            </button>
          )}
        </div>
      )}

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
          <p className="text-xs text-slate-500">
            {transactions.length} belanja · Layanan: {formatIDR(kpis.totalServiceFees)}
          </p>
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
          {/* Date-Configurable Audit Recap */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Rekap Audit Keuangan per Periode Tanggal
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Atur rentang tanggal untuk merekap arus masuk, belanja kantin, biaya layanan, dan pencairan merchant.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportAuditRecapCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium rounded-lg cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                Ekspor Rekap CSV
              </button>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3 pt-1 border-t border-slate-100">
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Dari Tanggal
                  </label>
                  <div className="relative">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="date"
                      value={auditStartDate}
                      max={auditEndDate || undefined}
                      onChange={(e) => setAuditStartDate(e.target.value)}
                      className="pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Sampai Tanggal
                  </label>
                  <div className="relative">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="date"
                      value={auditEndDate}
                      min={auditStartDate || undefined}
                      onChange={(e) => setAuditEndDate(e.target.value)}
                      className="pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'today' as const, label: 'Hari Ini' },
                  { id: '7days' as const, label: '7 Hari Terakhir' },
                  { id: 'month' as const, label: 'Bulan Ini' },
                  { id: 'all' as const, label: 'Semua Periode' },
                ].map((preset) => {
                  const isActive = activeDatePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyAuditDatePreset(preset.id)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50">
                <p className="text-xs font-medium text-slate-500">Top-Up Masuk</p>
                <p className="text-lg font-bold font-mono tabular-nums text-emerald-700 mt-1">
                  {formatIDR(auditRecap.topupTotal)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {auditRecap.topupCount} top-up · Tunai {formatIDR(auditRecap.topupTunai)} · VA {formatIDR(auditRecap.topupVa)}
                </p>
              </div>

              <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50">
                <p className="text-xs font-medium text-slate-500">
                  Belanja Kantin{auditMerchantFilter !== 'all' ? ' (Filter)' : ''}
                </p>
                <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {formatIDR(auditRecap.spendTotal)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {auditRecap.spendCount} transaksi sukses
                  {auditRecap.refundCount > 0
                    ? ` · ${auditRecap.refundCount} refund (${formatIDR(auditRecap.refundTotal)})`
                    : ''}
                </p>
              </div>

              <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50">
                <p className="text-xs font-medium text-slate-500">Biaya Layanan Bulanan</p>
                <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {formatIDR(auditRecap.serviceFeeTotal)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {auditRecap.serviceFeeCount} potongan saldo santri
                </p>
              </div>

              <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50">
                <p className="text-xs font-medium text-slate-500">Pencairan & Arus Bersih</p>
                <p className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {formatIDR(auditRecap.settlementTotal)}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {auditRecap.settlementCount} pencairan · Arus bersih{' '}
                  <span
                    className={`font-semibold ${
                      auditRecap.netCashflow >= 0 ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {auditRecap.netCashflow >= 0 ? '+' : ''}
                    {formatIDR(auditRecap.netCashflow)}
                  </span>
                </p>
              </div>
            </div>
          </div>

          {merchants.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-900">
                  Rekap Transaksi per Unit Usaha / Kantin ({auditRecap.periodLabel})
                </h2>
                <span className="text-xs text-slate-500">Klik unit untuk memfilter buku besar</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {merchants.map((m) => {
                  const mTxs = auditRecap.rangeTransactions.filter(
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
                    Menampilkan {auditRecap.filteredTransactions.length} transaksi · Periode {auditRecap.periodLabel}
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
                    disabled={auditRecap.filteredTransactions.length === 0}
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
              ) : auditRecap.filteredTransactions.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <p className="text-sm text-slate-600">
                    Tidak ada transaksi belanja pada periode atau filter merchant yang dipilih.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      applyAuditDatePreset('all');
                      setAuditMerchantFilter('all');
                    }}
                    className="px-3.5 py-1.5 border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium rounded-lg cursor-pointer"
                  >
                    Tampilkan Semua Periode
                  </button>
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
                      {auditRecap.filteredTransactions.slice(0, 100).map((tx) => (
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

          {/* Rekap & Rincian Top-Up Saldo dalam Periode Audit */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Rekap Top-Up Saldo Masuk ({auditRecap.periodLabel})
                </h2>
                <p className="text-xs text-slate-500">
                  Menampilkan {auditRecap.filteredTopups.length} transaksi top-up · Total{' '}
                  {formatIDR(
                    auditRecap.filteredTopups.reduce((acc, t) => acc + (t.amount || 0), 0)
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={auditTopupMethodFilter}
                  onChange={(e) =>
                    setAuditTopupMethodFilter(e.target.value as 'all' | TopupMethod)
                  }
                  className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg cursor-pointer"
                >
                  <option value="all">Semua Metode</option>
                  <option value={TopupMethod.CASH_ADMIN}>Tunai Loket Pondok</option>
                  <option value={TopupMethod.VA_TRANSFER}>Transfer Virtual Account</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    handleExportTopupsCsv(
                      auditRecap.filteredTopups,
                      auditRecap.normalizedStart,
                      auditRecap.normalizedEnd
                    )
                  }
                  disabled={auditRecap.filteredTopups.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium rounded-lg disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Ekspor CSV Top-Up
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 border-b border-slate-100 bg-slate-50/40">
              <div className="p-3 rounded-lg border border-slate-200 bg-white">
                <p className="text-xs text-slate-500">Total Top-Up Periode</p>
                <p className="text-base font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                  {formatIDR(auditRecap.topupTotal)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {auditRecap.topupCount} transaksi masuk
                </p>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-white">
                <p className="text-xs text-slate-500">Tunai Loket Pondok</p>
                <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {formatIDR(auditRecap.topupTunai)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {auditRecap.topupTunaiCount} transaksi tunai
                </p>
              </div>
              <div className="p-3 rounded-lg border border-slate-200 bg-white">
                <p className="text-xs text-slate-500">Transfer Virtual Account</p>
                <p className="text-base font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  {formatIDR(auditRecap.topupVa)}
                </p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {auditRecap.topupVaCount} transfer VA
                </p>
              </div>
            </div>

            {auditRecap.filteredTopups.length === 0 ? (
              <div className="p-8 text-center space-y-2.5">
                <p className="text-sm text-slate-600">
                  Tidak ada transaksi top-up pada periode atau metode yang dipilih.
                </p>
                {(auditStartDate || auditEndDate || auditTopupMethodFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      applyAuditDatePreset('all');
                      setAuditTopupMethodFilter('all');
                    }}
                    className="px-3 py-1.5 border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium rounded-lg cursor-pointer"
                  >
                    Tampilkan Semua Periode
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-4">Ref & Waktu</th>
                      <th className="py-2.5 px-4">Santri</th>
                      <th className="py-2.5 px-4">Metode</th>
                      <th className="py-2.5 px-4">Petugas</th>
                      <th className="py-2.5 px-4 text-right">Nominal</th>
                      <th className="py-2.5 px-4 text-right">Saldo Akhir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {auditRecap.filteredTopups.slice(0, 100).map((tp) => (
                      <tr key={tp.id} className="hover:bg-slate-50/60">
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
                          {tp.method === TopupMethod.CASH_ADMIN
                            ? 'Tunai Loket Pondok'
                            : 'Virtual Account'}
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-500 truncate max-w-[160px]">
                          {tp.processedByEmail || '-'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">
                          +{formatIDR(tp.amount)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          <p>{formatIDR(tp.balanceAfter)}</p>
                          <p className="text-[11px] text-slate-400">
                            dari {formatIDR(tp.balanceBefore)}
                          </p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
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
                disabled={filteredSantri.length === 0 || exportingBulkPdf}
                onClick={async () => {
                  setExportingBulkPdf(true);
                  try {
                    await exportBulkSantriCardsPdf(filteredSantri, cards, pesantrenSettings);
                    notify('ok', `File PDF berisi ${filteredSantri.length} kartu santri siap cetak (CR80) berhasil diunduh.`);
                  } catch (err) {
                    notify('err', err instanceof Error ? err.message : 'Gagal membuat file PDF kartu.');
                  } finally {
                    setExportingBulkPdf(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg hover:bg-emerald-100 disabled:opacity-50 cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5" />
                {exportingBulkPdf ? 'Membuat PDF...' : `Cetak PDF (${filteredSantri.length})`}
              </button>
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

          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
            <div className="p-4 border-b border-slate-200 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Rekap & Riwayat Top-Up Saldo
                  </h2>
                  <p className="text-xs text-slate-500">
                    Menampilkan {topupRecap.filteredTopups.length} transaksi · Periode {topupRecap.periodLabel}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={topupMethodFilter}
                    onChange={(e) =>
                      setTopupMethodFilter(e.target.value as 'all' | TopupMethod)
                    }
                    className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg cursor-pointer"
                  >
                    <option value="all">Semua Metode</option>
                    <option value={TopupMethod.CASH_ADMIN}>Tunai Loket Pondok</option>
                    <option value={TopupMethod.VA_TRANSFER}>Transfer Virtual Account</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      handleExportTopupsCsv(
                        topupRecap.filteredTopups,
                        topupRecap.normalizedStart,
                        topupRecap.normalizedEnd
                      )
                    }
                    disabled={topupRecap.filteredTopups.length === 0}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium rounded-lg disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Ekspor CSV
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-end justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap items-end gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Dari Tanggal
                    </label>
                    <input
                      type="date"
                      value={topupStartDate}
                      max={topupEndDate || undefined}
                      onChange={(e) => setTopupStartDate(e.target.value)}
                      className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Sampai Tanggal
                    </label>
                    <input
                      type="date"
                      value={topupEndDate}
                      min={topupStartDate || undefined}
                      onChange={(e) => setTopupEndDate(e.target.value)}
                      className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'today' as const, label: 'Hari Ini' },
                    { id: '7days' as const, label: '7 Hari' },
                    { id: 'month' as const, label: 'Bulan Ini' },
                    { id: 'all' as const, label: 'Semua' },
                  ].map((preset) => {
                    const isActive = activeTopupDatePreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => applyTopupDatePreset(preset.id)}
                        className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                  <p className="text-[11px] text-slate-500">Total Top-Up Periode</p>
                  <p className="text-sm font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                    {formatIDR(topupRecap.totalAmount)}
                  </p>
                  <p className="text-[11px] text-slate-500">{topupRecap.totalCount} transaksi</p>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                  <p className="text-[11px] text-slate-500">Tunai Loket Pondok</p>
                  <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                    {formatIDR(topupRecap.tunaiAmount)}
                  </p>
                  <p className="text-[11px] text-slate-500">{topupRecap.tunaiCount} transaksi</p>
                </div>
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/50">
                  <p className="text-[11px] text-slate-500">Transfer Virtual Account</p>
                  <p className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                    {formatIDR(topupRecap.vaAmount)}
                  </p>
                  <p className="text-[11px] text-slate-500">{topupRecap.vaCount} transaksi</p>
                </div>
              </div>
            </div>

            {topupRecap.filteredTopups.length === 0 ? (
              <div className="p-10 text-center space-y-2.5">
                <p className="text-sm text-slate-600">
                  Tidak ada transaksi top-up pada periode atau metode yang dipilih.
                </p>
                {(topupStartDate || topupEndDate || topupMethodFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      applyTopupDatePreset('all');
                      setTopupMethodFilter('all');
                    }}
                    className="px-3.5 py-1.5 border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-medium rounded-lg cursor-pointer"
                  >
                    Tampilkan Semua Periode
                  </button>
                )}
              </div>
            ) : (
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
                    {topupRecap.filteredTopups.map((tp) => (
                      <tr key={tp.id} className="hover:bg-slate-50/60">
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
            )}
          </div>
        </div>
      )}

      {/* TAB 4: BIAYA LAYANAN BULANAN */}
      {activeTab === 'layanan' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Form Pengaturan Tarif Biaya Layanan */}
            <form
              onSubmit={handleSaveServiceFeeConfig}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 h-fit"
            >
              <div className="flex items-start gap-3 border-b border-slate-100 pb-3">
                <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                  <Receipt className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Pengaturan Biaya Layanan
                  </h2>
                  <p className="text-xs text-slate-500">
                    Atur nominal potongan bulanan per santri aktif.
                  </p>
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                <div>
                  <p className="text-xs font-semibold text-slate-900">Status Biaya Layanan</p>
                  <p className="text-[11px] text-slate-500">
                    {feeEnabledInput ? 'Aktif — berlaku per bulan' : 'Nonaktif — tidak ditagih'}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={feeEnabledInput}
                  onChange={(e) => setFeeEnabledInput(e.target.checked)}
                  className="w-4 h-4 accent-emerald-700 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 rounded-lg bg-emerald-50/70 border border-emerald-200 cursor-pointer">
                <div>
                  <p className="text-xs font-semibold text-emerald-950">
                    Potong Otomatis Setiap Bulan
                  </p>
                  <p className="text-[11px] text-emerald-800">
                    {feeAutoCollectInput
                      ? 'Saldo santri otomatis terpotong saat memasuki tanggal tagih'
                      : 'Manual — hanya dipotong saat tombol Tagih ditekan'}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={feeAutoCollectInput}
                  onChange={(e) => setFeeAutoCollectInput(e.target.checked)}
                  className="w-4 h-4 accent-emerald-700 cursor-pointer"
                />
              </label>

              {feeAutoCollectInput && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700">
                    Tanggal Mulai Potong Otomatis (1–28)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={28}
                    value={feeBillingDayInput}
                    onChange={(e) => setFeeBillingDayInput(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white"
                    required
                  />
                  <p className="text-[11px] text-slate-500">
                    Mulai tanggal {feeBillingDayInput || 1} tiap bulan, santri aktif dengan saldo cukup otomatis dipotong 1x per bulan (termasuk saat top-up susulan).
                  </p>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Nominal Biaya per Bulan (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={feeAmountInput}
                  onChange={(e) => setFeeAmountInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white"
                  required
                />
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[0, 1000, 2000, 3000, 5000, 10000].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setFeeAmountInput(String(val))}
                      className="px-2 py-1 text-xs font-mono bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
                    >
                      {val === 0 ? 'Gratis' : formatIDR(val)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Keterangan Potongan (tampil di mutasi wali)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={feeNoteInput}
                  onChange={(e) => setFeeNoteInput(e.target.value)}
                  placeholder="Biaya layanan & pemeliharaan sistem SantriPay"
                  className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={savingFeeConfig}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {savingFeeConfig ? 'Menyimpan...' : 'Simpan Pengaturan Biaya'}
              </button>
            </form>

            {/* Panel Penagihan Periode Bulanan */}
            <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Proses & Jadwal Biaya Layanan Bulanan
                  </h2>
                  <p className="text-xs text-slate-500">
                    {feeAutoCollectInput
                      ? `Mode otomatis aktif (mulai tgl ${feeBillingDayInput || 1}/bulan). Sistem mencegah potongan ganda pada bulan yang sama.`
                      : 'Mode manual aktif. Gunakan tombol Tagih untuk memotong saldo santri yang siap.'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-slate-500" />
                  <input
                    type="month"
                    value={feePeriod}
                    onChange={(e) => setFeePeriod(e.target.value)}
                    className="px-3 py-1.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-[11px] text-slate-500">Sudah Lunas ({feePeriod})</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-emerald-700">
                    {serviceFeeStats.alreadyPaidCount} santri
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-[11px] text-slate-500">Siap Ditagih</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-slate-900">
                    {serviceFeeStats.readySantri.length} santri
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-[11px] text-slate-500">Saldo Kurang</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-amber-700">
                    {serviceFeeStats.insufficientSantri.length} santri
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                  <p className="text-[11px] text-emerald-800">Terkumpul ({feePeriod})</p>
                  <p className="text-lg font-bold font-mono tabular-nums text-emerald-950">
                    {formatIDR(serviceFeeStats.periodCollected)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-600 space-y-0.5">
                  <p className="font-semibold text-slate-900">
                    Estimasi Potongan Masal: {serviceFeeStats.readySantri.length} ×{' '}
                    {formatIDR(serviceFeeStats.feeNum)} ={' '}
                    <span className="font-mono text-emerald-700">
                      {formatIDR(serviceFeeStats.readySantri.length * serviceFeeStats.feeNum)}
                    </span>
                  </p>
                  <p>
                    Bukti potongan biaya layanan langsung tercatat di Portal Wali, Kios Mandiri, dan Log WhatsApp.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={
                    collectingFees ||
                    !feeEnabledInput ||
                    serviceFeeStats.feeNum <= 0 ||
                    serviceFeeStats.readySantri.length === 0
                  }
                  onClick={() =>
                    handleCollectServiceFees(serviceFeeStats.readySantri.map((s) => s.id))
                  }
                  className="px-4 py-2.5 bg-emerald-700 text-white text-sm font-medium rounded-lg hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {collectingFees
                    ? 'Memproses Potongan...'
                    : `Tagih Semua (${serviceFeeStats.readySantri.length} Santri)`}
                </button>
              </div>

              {/* Status Santri pada Periode Terpilih */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                  Status Biaya Layanan Santri Aktif — Periode {feePeriod}
                </div>
                <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                  {serviceFeeStats.activeSantri.length === 0 ? (
                    <p className="p-6 text-sm text-slate-500 text-center">Belum ada santri aktif.</p>
                  ) : (
                    serviceFeeStats.activeSantri.map((s) => {
                      const alreadyPaid = serviceFeeStats.paidSet.has(s.id);
                      const canPay = !alreadyPaid && s.balance >= serviceFeeStats.feeNum;
                      return (
                        <div key={s.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm">
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate">{s.fullName}</p>
                            <p className="text-xs text-slate-500 font-mono">
                              NIS {s.nis} · Saldo {formatIDR(s.balance)}
                            </p>
                          </div>
                          {alreadyPaid ? (
                            <span className="text-xs font-medium text-emerald-700 shrink-0">
                              Lunas {feePeriod}
                            </span>
                          ) : canPay ? (
                            <button
                              type="button"
                              disabled={collectingFees || !feeEnabledInput || serviceFeeStats.feeNum <= 0}
                              onClick={() => handleCollectServiceFees([s.id])}
                              className="px-3 py-1 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:opacity-40 shrink-0 cursor-pointer"
                            >
                              Tagih {formatIDR(serviceFeeStats.feeNum)}
                            </button>
                          ) : (
                            <span className="text-xs font-medium text-amber-700 shrink-0">
                              Saldo Belum Cukup
                            </span>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Riwayat Audit Biaya Layanan */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Riwayat Potongan Biaya Layanan Bulanan
                </h3>
                <p className="text-xs text-slate-500">
                  Total akumulasi biaya layanan terkumpul: {formatIDR(kpis.totalServiceFees)}
                </p>
              </div>
            </div>
            {serviceFees.length === 0 ? (
              <p className="p-8 text-sm text-slate-500 text-center">
                Belum ada riwayat penagihan biaya layanan bulanan.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-4">Periode & Waktu</th>
                      <th className="py-2.5 px-4">Santri</th>
                      <th className="py-2.5 px-4">Keterangan</th>
                      <th className="py-2.5 px-4 text-right">Potongan</th>
                      <th className="py-2.5 px-4 text-right">Saldo Akhir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {serviceFees.slice(0, 50).map((sf) => (
                      <tr key={sf.id} className="hover:bg-slate-50/60">
                        <td className="py-3 px-4">
                          <p className="font-mono text-xs font-semibold text-slate-900">
                            {sf.periodKey}
                          </p>
                          <p className="text-xs text-slate-500">{formatDateTimeID(sf.createdAt)}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">{sf.santriName}</p>
                          <p className="text-xs font-mono text-slate-500">NIS {sf.nis}</p>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-600">{sf.note}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-red-700">
                          -{formatIDR(sf.amount)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          <p>{formatIDR(sf.balanceAfter)}</p>
                          <p className="text-[11px] text-slate-400">
                            dari {formatIDR(sf.balanceBefore)}
                          </p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: MERCHANT & SETTLEMENT */}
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
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-slate-900">{m.merchantName}</h3>
                      {/darussalam/i.test(m.merchantName) && (
                        <button
                          type="button"
                          onClick={async () => {
                            const updated = m.merchantName.replace(/darussalam/gi, 'Al-Hidayah');
                            await updateMerchantName(m.id, updated);
                            notify('ok', `Nama merchant diperbarui menjadi ${updated}.`);
                          }}
                          className="px-2 py-1 text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200 rounded hover:bg-amber-100 shrink-0 cursor-pointer"
                        >
                          Ubah ke Al-Hidayah
                        </button>
                      )}
                    </div>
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

      {/* TAB 6: PROFIL PESANTREN */}
      {activeTab === 'profil' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSavingProfile(true);
            try {
              await savePesantrenSettings(profileForm);
              notify('ok', 'Profil pesantren berhasil disimpan dan langsung diperbarui di kartu santri, footer, dan ketentuan sistem.');
            } catch (err) {
              notify('err', err instanceof Error ? err.message : 'Gagal menyimpan profil pesantren.');
            } finally {
              setSavingProfile(false);
            }
          }}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-6 max-w-3xl"
        >
          <div className="flex items-start gap-3 border-b border-slate-100 pb-4">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Pengaturan Identitas & Kontak Pesantren
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ubah manual nama yayasan/pesantren, alamat, nomor HP, dan email resmi. Perubahan otomatis tampil di kartu QR santri, footer, dan dokumen ketentuan layanan.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Yayasan / Pondok Pesantren
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={160}
                value={profileForm.schoolName}
                onChange={(e) => setProfileForm({ ...profileForm, schoolName: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alamat Lengkap Pesantren
              </label>
              <textarea
                required
                rows={2}
                minLength={4}
                maxLength={300}
                value={profileForm.address}
                onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nomor HP / WhatsApp Bendahara
              </label>
              <input
                type="text"
                required
                minLength={4}
                maxLength={32}
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email Resmi Pesantren
              </label>
              <input
                type="email"
                required
                maxLength={160}
                value={profileForm.email}
                onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                className="w-full px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kontak Person / Bagian Keuangan
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={profileForm.contactPerson}
                onChange={(e) => setProfileForm({ ...profileForm, contactPerson: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Jam Layanan Loket
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={profileForm.serviceHours}
                onChange={(e) => setProfileForm({ ...profileForm, serviceHours: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Catatan Legalitas / Akta / NSPP
              </label>
              <input
                type="text"
                required
                maxLength={200}
                value={profileForm.legalNote}
                onChange={(e) => setProfileForm({ ...profileForm, legalNote: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Instagram Resmi
              </label>
              <input
                type="text"
                maxLength={100}
                value={profileForm.instagramHandle}
                onChange={(e) => setProfileForm({ ...profileForm, instagramHandle: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Channel YouTube
              </label>
              <input
                type="text"
                maxLength={120}
                value={profileForm.youtubeName}
                onChange={(e) => setProfileForm({ ...profileForm, youtubeName: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Website / Portal Resmi
              </label>
              <input
                type="text"
                maxLength={160}
                value={profileForm.websiteUrl}
                onChange={(e) => setProfileForm({ ...profileForm, websiteUrl: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white"
              />
            </div>

            <div className="sm:col-span-2 pt-3 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-900 mb-3">
                Pengaturan Biaya Layanan Bulanan (Bisa Diatur Admin)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profileForm.monthlyServiceFeeEnabled}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        monthlyServiceFeeEnabled: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-emerald-700 cursor-pointer"
                  />
                  <span className="text-xs font-medium text-slate-800">Aktifkan Biaya Bulanan</span>
                </label>
                <label className="flex items-center gap-2.5 p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={profileForm.monthlyServiceFeeAutoCollect}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        monthlyServiceFeeAutoCollect: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-emerald-700 cursor-pointer"
                  />
                  <span className="text-xs font-medium text-emerald-950">Potong Otomatis Tiap Bulan</span>
                </label>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Nominal (Rp / Bulan)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={profileForm.monthlyServiceFee}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        monthlyServiceFee: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full px-3 py-1.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Tanggal Potong Otomatis (1–28)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={28}
                    value={profileForm.monthlyServiceFeeBillingDay}
                    onChange={(e) =>
                      setProfileForm({
                        ...profileForm,
                        monthlyServiceFeeBillingDay: Math.min(
                          28,
                          Math.max(1, Number(e.target.value) || 1)
                        ),
                      })
                    }
                    className="w-full px-3 py-1.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Keterangan Biaya
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={profileForm.monthlyServiceFeeNote}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, monthlyServiceFeeNote: e.target.value })
                    }
                    className="w-full px-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() =>
                setProfileForm({
                  schoolName: DEFAULT_PESANTREN_SETTINGS.schoolName,
                  address: DEFAULT_PESANTREN_SETTINGS.address,
                  phone: DEFAULT_PESANTREN_SETTINGS.phone,
                  email: DEFAULT_PESANTREN_SETTINGS.email,
                  contactPerson: DEFAULT_PESANTREN_SETTINGS.contactPerson,
                  legalNote: DEFAULT_PESANTREN_SETTINGS.legalNote,
                  serviceHours: DEFAULT_PESANTREN_SETTINGS.serviceHours,
                  instagramHandle: DEFAULT_PESANTREN_SETTINGS.instagramHandle || '',
                  youtubeName: DEFAULT_PESANTREN_SETTINGS.youtubeName || '',
                  websiteUrl: DEFAULT_PESANTREN_SETTINGS.websiteUrl || '',
                  monthlyServiceFee: DEFAULT_PESANTREN_SETTINGS.monthlyServiceFee ?? 2000,
                  monthlyServiceFeeEnabled: DEFAULT_PESANTREN_SETTINGS.monthlyServiceFeeEnabled ?? true,
                  monthlyServiceFeeAutoCollect:
                    DEFAULT_PESANTREN_SETTINGS.monthlyServiceFeeAutoCollect ?? true,
                  monthlyServiceFeeBillingDay:
                    DEFAULT_PESANTREN_SETTINGS.monthlyServiceFeeBillingDay ?? 1,
                  monthlyServiceFeeNote:
                    DEFAULT_PESANTREN_SETTINGS.monthlyServiceFeeNote ||
                    'Biaya layanan & pemeliharaan sistem SantriPay',
                })
              }
              className="px-3.5 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Isi Default Al-Hidayah
            </button>
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-700 text-white text-sm font-medium rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {savingProfile ? 'Menyimpan...' : 'Simpan Profil Pesantren'}
            </button>
          </div>
        </form>
      )}

      {/* Modal: Preview & Replace Kartu QR */}
      {previewSantri && (
        <SantriCardPreviewModal
          santri={previewSantri}
          activeCard={cardById.get(previewSantri.activeCardId)}
          pesantrenSettings={pesantrenSettings}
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
