import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import { LogIn, LogOut, ShieldCheck } from 'lucide-react';
import { AdminDashboardView } from './components/AdminDashboardView.tsx';
import { AppFooter } from './components/AppFooter.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LandingGuideAndFaq } from './components/HelpCenterSection.tsx';
import { KasirPosView } from './components/KasirPosView.tsx';
import { KioskMandiriView } from './components/KioskMandiriView.tsx';
import { WaliPortalView } from './components/WaliPortalView.tsx';
import {
  auth,
  db,
  handleFirestoreError,
  logOut,
  OperationType,
  signInWithGoogle,
} from './lib/firebase.ts';
import { formatIDR, getTodayDateKey } from './lib/crypto.ts';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  bootstrapUserSession,
  collectMonthlyServiceFees,
} from './lib/ledgerService.ts';
import {
  DEFAULT_PESANTREN_SETTINGS,
  SantriStatus,
  UserRole,
  type AppViewMode,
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
} from './types.ts';

function SantriPayApp() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userAccount, setUserAccount] = useState<UserAccount | null>(null);
  const [viewMode, setViewMode] = useState<AppViewMode>('admin');
  const [authError, setAuthError] = useState<string | null>(null);

  // Real-time Firestore collections
  const [santriList, setSantriList] = useState<SantriProfile[]>([]);
  const [cards, setCards] = useState<SantriCard[]>([]);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [transactions, setTransactions] = useState<LedgerTransaction[]>([]);
  const [topups, setTopups] = useState<TopupRecord[]>([]);
  const [settlements, setSettlements] = useState<SettlementRecord[]>([]);
  const [waNotifications, setWaNotifications] = useState<WaNotification[]>([]);
  const [serviceFees, setServiceFees] = useState<ServiceFeeRecord[]>([]);
  const [usersList, setUsersList] = useState<UserAccount[]>([]);
  const [pesantrenSettings, setPesantrenSettings] = useState<PesantrenSettings>(
    DEFAULT_PESANTREN_SETTINGS
  );
  const [santriLoaded, setSantriLoaded] = useState(false);
  const [serviceFeesLoaded, setServiceFeesLoaded] = useState(false);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [autoFeeNotice, setAutoFeeNotice] = useState<string | null>(null);
  const lastAutoAttemptRef = useRef<string>('');

  useEffect(() => {
    const unsubSettings = onSnapshot(
      doc(db, 'pesantren_settings', 'profile'),
      (snap) => {
        if (snap.exists()) {
          setPesantrenSettings({
            ...DEFAULT_PESANTREN_SETTINGS,
            ...(snap.data() as PesantrenSettings),
          });
        }
        setSettingsLoaded(true);
      },
      () => {
        // fallback cleanly to DEFAULT_PESANTREN_SETTINGS
        setSettingsLoaded(true);
      }
    );
    return unsubSettings;
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setUserAccount(null);
        setAuthReady(true);
        return;
      }
      try {
        const account = await bootstrapUserSession(user);
        setUserAccount(account);
        const emailLower = (user.email || '').toLowerCase();
        if (account.role === UserRole.ADMIN || emailLower === BOOTSTRAP_ADMIN_EMAIL) {
          setViewMode('admin');
        } else if (account.role === UserRole.KASIR) {
          setViewMode('kasir');
        } else {
          setViewMode('wali');
        }
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Gagal memuat profil pengguna.');
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const isAdmin = useMemo(() => {
    if (!firebaseUser || !userAccount) return false;
    return (
      userAccount.role === UserRole.ADMIN ||
      (firebaseUser.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL
    );
  }, [firebaseUser, userAccount]);

  const isStaff = useMemo(() => {
    if (!userAccount) return false;
    return isAdmin || userAccount.role === UserRole.KASIR;
  }, [isAdmin, userAccount]);

  useEffect(() => {
    if (!authReady || !firebaseUser || !userAccount) return;

    const userEmail = (firebaseUser.email || '').toLowerCase();
    const unsubscribers: Array<() => void> = [];

    if (isStaff) {
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'santri_profiles'), orderBy('fullName', 'asc'), limit(100)),
          (snap) => {
            setSantriList(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SantriProfile, 'id'>) })));
            setSantriLoaded(true);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'santri_profiles')
        )
      );

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'cards'), limit(150)),
          (snap) => {
            setCards(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SantriCard, 'id'>) })));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'cards')
        )
      );

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'merchants'), orderBy('merchantName', 'asc'), limit(50)),
          (snap) => {
            setMerchants(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Merchant, 'id'>) })));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'merchants')
        )
      );

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'catalog_items'), orderBy('name', 'asc'), limit(150)),
          (snap) => {
            setCatalogItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CatalogItem, 'id'>) })));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'catalog_items')
        )
      );

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(100)),
          (snap) => {
            setTransactions(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<LedgerTransaction, 'id'>) }))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'transactions')
        )
      );

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'topups'), orderBy('createdAt', 'desc'), limit(100)),
          (snap) => {
            setTopups(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TopupRecord, 'id'>) })));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'topups')
        )
      );

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'settlements'), orderBy('settledAt', 'desc'), limit(50)),
          (snap) => {
            setSettlements(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SettlementRecord, 'id'>) }))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'settlements')
        )
      );

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'wa_notifications'), orderBy('createdAt', 'desc'), limit(50)),
          (snap) => {
            setWaNotifications(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WaNotification, 'id'>) }))
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'wa_notifications')
        )
      );

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'service_fees'), orderBy('createdAt', 'desc'), limit(100)),
          (snap) => {
            setServiceFees(
              snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceFeeRecord, 'id'>) }))
            );
            setServiceFeesLoaded(true);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'service_fees')
        )
      );

      if (isAdmin) {
        unsubscribers.push(
          onSnapshot(
            query(collection(db, 'users'), limit(100)),
            (snap) => {
              setUsersList(
                snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserAccount, 'id'>) }))
              );
            },
            (err) => handleFirestoreError(err, OperationType.LIST, 'users')
          )
        );
      }
    } else {
      // Strictly scoped Wali queries
      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'santri_profiles'), where('waliEmail', '==', userEmail), limit(20)),
          (snap) => {
            setSantriList(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SantriProfile, 'id'>) })));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'santri_profiles/wali')
        )
      );

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'transactions'), where('waliEmail', '==', userEmail), limit(50)),
          (snap) => {
            const list = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<LedgerTransaction, 'id'>),
            }));
            list.sort(
              (a, b) =>
                (b.createdAt?.toMillis ? b.createdAt.toMillis() : 0) -
                (a.createdAt?.toMillis ? a.createdAt.toMillis() : 0)
            );
            setTransactions(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'transactions/wali')
        )
      );

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'topups'), where('waliEmail', '==', userEmail), limit(50)),
          (snap) => {
            const list = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<TopupRecord, 'id'>),
            }));
            list.sort(
              (a, b) =>
                (b.createdAt?.toMillis ? b.createdAt.toMillis() : 0) -
                (a.createdAt?.toMillis ? a.createdAt.toMillis() : 0)
            );
            setTopups(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'topups/wali')
        )
      );

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'wa_notifications'), where('waliEmail', '==', userEmail), limit(30)),
          (snap) => {
            const list = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<WaNotification, 'id'>),
            }));
            list.sort(
              (a, b) =>
                (b.createdAt?.toMillis ? b.createdAt.toMillis() : 0) -
                (a.createdAt?.toMillis ? a.createdAt.toMillis() : 0)
            );
            setWaNotifications(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'wa_notifications/wali')
        )
      );

      unsubscribers.push(
        onSnapshot(
          query(collection(db, 'service_fees'), where('waliEmail', '==', userEmail), limit(50)),
          (snap) => {
            const list = snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<ServiceFeeRecord, 'id'>),
            }));
            list.sort(
              (a, b) =>
                (b.createdAt?.toMillis ? b.createdAt.toMillis() : 0) -
                (a.createdAt?.toMillis ? a.createdAt.toMillis() : 0)
            );
            setServiceFees(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'service_fees/wali')
        )
      );
    }

    return () => {
      unsubscribers.forEach((unsub) => unsub());
    };
  }, [authReady, firebaseUser, userAccount, isStaff, isAdmin]);

  // Automatic monthly service fee collection for active santri when Admin opens the app
  useEffect(() => {
    if (
      !authReady ||
      !firebaseUser ||
      !isAdmin ||
      !santriLoaded ||
      !serviceFeesLoaded ||
      !settingsLoaded
    ) {
      return;
    }

    const enabled = pesantrenSettings.monthlyServiceFeeEnabled !== false;
    const autoCollect = pesantrenSettings.monthlyServiceFeeAutoCollect !== false;
    const feeAmount = Math.round(pesantrenSettings.monthlyServiceFee ?? 0);
    if (!enabled || !autoCollect || feeAmount <= 0) return;

    const todayKey = getTodayDateKey();
    const periodKey = todayKey.slice(0, 7);
    const currentDay = Number(todayKey.slice(8, 10)) || 1;
    const billingDay = Math.min(
      28,
      Math.max(1, Math.round(pesantrenSettings.monthlyServiceFeeBillingDay ?? 1))
    );

    if (currentDay < billingDay) return;

    const paidSet = new Set(
      serviceFees.filter((sf) => sf.periodKey === periodKey).map((sf) => sf.santriId)
    );
    const readyIds = santriList
      .filter(
        (s) =>
          s.status === SantriStatus.ACTIVE && !paidSet.has(s.id) && s.balance >= feeAmount
      )
      .map((s) => s.id);

    if (readyIds.length === 0) return;

    const attemptKey = `${periodKey}|${feeAmount}|${readyIds.join(',')}`;
    if (lastAutoAttemptRef.current === attemptKey) return;
    lastAutoAttemptRef.current = attemptKey;

    const adminEmail = (firebaseUser.email || '').toLowerCase();
    const note =
      pesantrenSettings.monthlyServiceFeeNote ||
      'Biaya layanan & pemeliharaan sistem SantriPay';

    void collectMonthlyServiceFees({
      periodKey,
      feeAmount,
      note,
      santriIds: readyIds,
      adminEmail,
    })
      .then((res) => {
        if (res.processedCount > 0) {
          setAutoFeeNotice(
            `Potongan otomatis biaya layanan (${periodKey}) selesai untuk ${res.processedCount} santri sebesar ${formatIDR(res.totalCollected)}.`
          );
        }
      })
      .catch(() => {
        // Silent retry guard allows next eligible change or manual collection
      });
  }, [
    authReady,
    firebaseUser,
    isAdmin,
    santriLoaded,
    serviceFeesLoaded,
    settingsLoaded,
    pesantrenSettings,
    santriList,
    serviceFees,
  ]);

  const handleLogin = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('popup-blocked')) {
        setAuthError('Popup login diblokir oleh browser. Izinkan popup untuk situs ini lalu coba masuk kembali.');
      } else if (msg.includes('popup-closed-by-user')) {
        setAuthError('Jendela pilih akun Google ditutup sebelum proses masuk selesai.');
      } else {
        setAuthError(msg || 'Login dibatalkan atau gagal.');
      }
    }
  };

  const waliChildren = useMemo(() => {
    const email = (firebaseUser?.email || '').toLowerCase();
    return santriList.filter((s) => s.waliEmail.toLowerCase() === email);
  }, [santriList, firebaseUser]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-600">Memuat sistem SantriPay...</div>
      </div>
    );
  }

  if (!firebaseUser || !userAccount) {
    return (
      <div className="min-h-screen bg-stone-50 flex flex-col">
        <header className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
            <span className="text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              SantriPay
            </span>
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
              <a href="#modul" className="hover:text-slate-900 whitespace-nowrap shrink-0">
                Modul Sistem
              </a>
              <a href="#alur-kerja" className="hover:text-slate-900 whitespace-nowrap shrink-0">
                Alur Kerja
              </a>
              <a href="#faq" className="hover:text-slate-900 whitespace-nowrap shrink-0">
                FAQ
              </a>
              <a href="#tos" className="hover:text-slate-900 whitespace-nowrap shrink-0">
                Ketentuan
              </a>
            </nav>
            <button
              type="button"
              onClick={handleLogin}
              className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-700 text-white text-sm font-medium rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              Masuk Sistem
            </button>
          </div>
        </header>

        <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-12 space-y-12">
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <h1 className="text-4xl lg:text-5xl font-bold text-slate-900 leading-tight text-balance">
                Ekosistem Transaksi Non-Tunai Pesantren yang Aman dan Terukur
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                Santri cukup bertransaksi dengan kartu QR terenkripsi dan PIN pribadi di kantin atau koperasi, sementara bendahara dan wali santri memantau seluruh arus kas secara real-time.
              </p>

              {authError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
                  {authError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={handleLogin}
                  className="inline-flex items-center gap-2.5 px-6 py-3 bg-emerald-700 text-white text-sm font-semibold rounded-lg hover:bg-emerald-800 transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  Masuk dengan Akun Google
                </button>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200 text-xs text-slate-600">
                <div>
                  <p className="font-semibold text-slate-900">Token QR Terenkripsi</p>
                  <p className="mt-0.5">Mencegah pemalsuan kartu dengan string acak server.</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900">Proteksi PIN 3x Salah</p>
                  <p className="mt-0.5">Kunci otomatis 5 menit & peringatan wali.</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900">Audit Double-Entry</p>
                  <p className="mt-0.5">Saldo sebelum & sesudah tercatat atomik.</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-100 h-full min-h-[340px]">
                <img
                  src="/src/assets/images/pesantren_hero_courtyard_1797217362761.jpg"
                  alt="Lingkungan Pondok Pesantren Modern"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </section>

          <section id="modul" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 pt-4 border-t border-slate-200">
            {[
              {
                title: '01. Admin & Bendahara',
                desc: 'Registrasi santri, cetak kartu QR, blokir/ganti kartu instan, top-up tunai loket, dan settlement omzet kantin.',
              },
              {
                title: '02. Kasir POS Kantin',
                desc: 'Scan kamera/USB barcode, verifikasi foto santri, keypad PIN layar sentuh, dan rekap penjualan harian.',
              },
              {
                title: '03. Kios Mandiri Santri',
                desc: 'Anjungan layar sentuh di asrama bagi santri untuk cek sisa saldo, limit harian, dan 5 mutasi terakhir.',
              },
              {
                title: '04. Portal Wali Santri',
                desc: 'Orang tua memantau jajan anak dari rumah, top-up Virtual Account, dan mengatur batas jajan harian.',
              },
            ].map((item) => (
              <div key={item.title} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
                <h2 className="text-base font-semibold text-slate-900">{item.title}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </section>
          <LandingGuideAndFaq pesantrenSettings={pesantrenSettings} />
        </main>
        <AppFooter pesantrenSettings={pesantrenSettings} />
      </div>
    );
  }

  const navItems: Array<{ id: AppViewMode; label: string }> = isAdmin
    ? [
        { id: 'admin', label: 'Bendahara' },
        { id: 'kasir', label: 'Kasir POS' },
        { id: 'kiosk', label: 'Kios Mandiri' },
        { id: 'wali', label: 'Portal Wali' },
      ]
    : isStaff
    ? [
        { id: 'kasir', label: 'Kasir POS' },
        { id: 'kiosk', label: 'Kios Mandiri' },
      ]
    : [{ id: 'wali', label: 'Portal Wali' }];

  return (
    <div className="min-h-screen bg-stone-50 flex flex-col">
      {/* Top Bar Contract: Zone 1 (Brand) — Zone 2 (4-5 Nav Links) — Zone 3 (1 Action) */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setViewMode(navItems[0].id)}
            className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            SantriPay
          </button>

          <nav className="flex items-center gap-5 sm:gap-7 overflow-x-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setViewMode(item.id)}
                className={`py-5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  viewMode === item.id
                    ? 'border-emerald-700 text-emerald-800'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden lg:inline-flex items-center gap-1.5 text-xs text-slate-600 whitespace-nowrap">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
              {userAccount.name} ({isAdmin ? 'Admin' : isStaff ? 'Kasir' : 'Wali'})
            </span>
            <button
              type="button"
              onClick={() => logOut()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6">
        {viewMode === 'admin' && isAdmin && (
          <AdminDashboardView
            adminEmail={(firebaseUser.email || '').toLowerCase()}
            santriList={santriList}
            cards={cards}
            merchants={merchants}
            catalogItems={catalogItems}
            transactions={transactions}
            topups={topups}
            settlements={settlements}
            waNotifications={waNotifications}
            serviceFees={serviceFees}
            usersList={usersList}
            pesantrenSettings={pesantrenSettings}
            autoFeeNotice={autoFeeNotice}
            onDismissAutoFeeNotice={() => setAutoFeeNotice(null)}
          />
        )}

        {viewMode === 'kasir' && isStaff && (
          <KasirPosView
            cashierEmail={(firebaseUser.email || '').toLowerCase()}
            merchants={merchants}
            catalogItems={catalogItems}
            santriList={santriList}
            transactions={transactions}
          />
        )}

        {viewMode === 'kiosk' && isStaff && (
          <KioskMandiriView
            santriList={santriList}
            transactions={transactions}
            topups={topups}
            serviceFees={serviceFees}
          />
        )}

        {viewMode === 'wali' && (
          <WaliPortalView
            userEmail={(firebaseUser.email || '').toLowerCase()}
            childrenSantri={waliChildren}
            transactions={transactions}
            topups={topups}
            waNotifications={waNotifications}
            serviceFees={serviceFees}
          />
        )}
      </main>
      <AppFooter pesantrenSettings={pesantrenSettings} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SantriPayApp />
    </ErrorBoundary>
  );
}
