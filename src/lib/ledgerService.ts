import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase.ts';
import {
  formatIDR,
  generateCardNumber,
  generateQrToken,
  generateReferenceCode,
  getTodayDateKey,
  hashPin,
  verifyPin,
} from './crypto.ts';
import {
  MerchantCategory,
  SantriGender,
  SantriStatus,
  SettlementMethod,
  TopupMethod,
  TransactionStatus,
  UserRole,
  type CatalogItem,
  type Merchant,
  type PesantrenSettings,
  type SantriCard,
  type SantriProfile,
  type UserAccount,
} from '../types.ts';

export const BOOTSTRAP_ADMIN_EMAIL = 'mujib110588@gmail.com';

export async function bootstrapUserSession(user: User): Promise<UserAccount> {
  const uid = user.uid;
  const email = (user.email || '').toLowerCase();
  const displayName = user.displayName || email.split('@')[0] || 'Pengguna';

  if (email === BOOTSTRAP_ADMIN_EMAIL) {
    try {
      const adminRef = doc(db, 'admins', uid);
      const adminSnap = await getDoc(adminRef);
      if (!adminSnap.exists()) {
        await setDoc(adminRef, {
          uid,
          email,
          createdAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `admins/${uid}`);
    }
  }

  const userRef = doc(db, 'users', uid);
  try {
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const existingData = userSnap.data() as Omit<UserAccount, 'id'>;
      if (email === BOOTSTRAP_ADMIN_EMAIL && existingData.role !== UserRole.ADMIN) {
        await updateDoc(userRef, {
          role: UserRole.ADMIN,
          updatedAt: serverTimestamp(),
        });
        return { id: userSnap.id, ...existingData, role: UserRole.ADMIN };
      }
      return { id: userSnap.id, ...existingData };
    }

    const assignedRole = email === BOOTSTRAP_ADMIN_EMAIL ? UserRole.ADMIN : UserRole.WALI;
    const payload = {
      uid,
      name: displayName.slice(0, 120),
      email: email.slice(0, 160),
      phone: '081200000000',
      role: assignedRole,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(userRef, payload);
    const createdSnap = await getDoc(userRef);
    return { id: createdSnap.id, ...(createdSnap.data() as Omit<UserAccount, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function seedDemoPesantrenData(adminEmail: string): Promise<boolean> {
  try {
    const existingSantri = await getDocs(query(collection(db, 'santri_profiles'), limit(1)));
    if (!existingSantri.empty) {
      return false;
    }

    const today = getTodayDateKey();
    const batch1 = writeBatch(db);

    const demoSantri = [
      {
        nis: '20260101',
        fullName: 'Ahmad Fauzan Hakim',
        gender: SantriGender.PUTRA,
        classRoom: 'XI IPA 1 · Asrama Al-Farabi',
        photoUrl: '/src/assets/images/santri_ahmad_portrait_1797217360943.jpg',
        waliName: 'H. Abdul Hakim',
        waliPhone: '081234567801',
        waliEmail: adminEmail,
        vaNumber: '881020260101',
        balance: 145000,
        dailyLimit: 25000,
        dailySpent: 8000,
        pin: '123456',
      },
      {
        nis: '20260102',
        fullName: 'Fatimah Az-Zahra',
        gender: SantriGender.PUTRI,
        classRoom: 'XII IPS 2 · Asrama Khadijah',
        photoUrl: '/src/assets/images/santri_fatimah_portrait_1797217361173.jpg',
        waliName: 'Hj. Siti Aminah',
        waliPhone: '081234567802',
        waliEmail: adminEmail,
        vaNumber: '881020260102',
        balance: 92000,
        dailyLimit: 20000,
        dailySpent: 0,
        pin: '123456',
      },
      {
        nis: '20260103',
        fullName: 'Muhammad Zaki Mubarak',
        gender: SantriGender.PUTRA,
        classRoom: 'VIII B · Asrama Ibnu Sina',
        photoUrl: '/src/assets/images/santri_zaki_portrait_1797217364340.jpg',
        waliName: 'Ust. Ridwan Kamil',
        waliPhone: '081234567803',
        waliEmail: 'wali.zaki@pesantren.id',
        vaNumber: '881020260103',
        balance: 60000,
        dailyLimit: 15000,
        dailySpent: 5000,
        pin: '123456',
      },
      {
        nis: '20260104',
        fullName: 'Aisyah Humaira',
        gender: SantriGender.PUTRI,
        classRoom: 'IX A · Asrama Aisyah',
        photoUrl: '/src/assets/images/santri_aisyah_portrait_1797217363422.jpg',
        waliName: 'Ibu Nurul Hidayah',
        waliPhone: '081234567804',
        waliEmail: 'wali.aisyah@pesantren.id',
        vaNumber: '881020260104',
        balance: 185000,
        dailyLimit: 30000,
        dailySpent: 0,
        pin: '123456',
      },
    ];

    const createdSantriRefs: Array<{
      santriId: string;
      cardId: string;
      data: (typeof demoSantri)[number];
    }> = [];

    for (const s of demoSantri) {
      const santriRef = doc(collection(db, 'santri_profiles'));
      const cardRef = doc(collection(db, 'cards'));
      const qrToken = generateQrToken();
      const cardNumber = generateCardNumber(s.nis);
      const pinHash = await hashPin(s.pin, s.nis);

      batch1.set(santriRef, {
        nis: s.nis,
        fullName: s.fullName,
        gender: s.gender,
        classRoom: s.classRoom,
        photoUrl: s.photoUrl,
        waliName: s.waliName,
        waliPhone: s.waliPhone,
        waliEmail: s.waliEmail,
        vaNumber: s.vaNumber,
        balance: s.balance,
        dailyLimit: s.dailyLimit,
        dailySpent: s.dailySpent,
        lastSpentDate: today,
        pinHash,
        pinLength: s.pin.length,
        failedPinAttempts: 0,
        lockedUntil: 0,
        activeCardId: cardRef.id,
        activeQrToken: qrToken,
        status: SantriStatus.ACTIVE,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch1.set(cardRef, {
        santriId: santriRef.id,
        nis: s.nis,
        qrToken,
        cardNumber,
        isActive: true,
        waliEmail: s.waliEmail,
        issuedAt: serverTimestamp(),
      });

      createdSantriRefs.push({ santriId: santriRef.id, cardId: cardRef.id, data: s });
    }

    const demoMerchants = [
      {
        merchantName: 'Kantin Putra Al-Mizan',
        category: MerchantCategory.KANTIN,
        kasirName: 'Kang Hendra',
        kasirEmail: 'kantin.putra@pesantren.id',
        unsettledBalance: 128000,
        totalSettled: 1450000,
      },
      {
        merchantName: 'Koperasi Pondok Al-Hidayah',
        category: MerchantCategory.KOPERASI,
        kasirName: 'Mbak Sari',
        kasirEmail: 'koperasi@pesantren.id',
        unsettledBalance: 84000,
        totalSettled: 980000,
      },
      {
        merchantName: 'Toko Kitab & Laundry',
        category: MerchantCategory.TOKO_KITAB,
        kasirName: 'Ust. Salman',
        kasirEmail: 'kitab.laundry@pesantren.id',
        unsettledBalance: 55000,
        totalSettled: 620000,
      },
    ];

    const createdMerchantRefs: Array<{ id: string; merchantName: string }> = [];
    for (const m of demoMerchants) {
      const mRef = doc(collection(db, 'merchants'));
      batch1.set(mRef, {
        ...m,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      createdMerchantRefs.push({ id: mRef.id, merchantName: m.merchantName });
    }

    const demoCatalog = [
      { merchantIdx: 0, name: 'Nasi Ayam Geprek', price: 10000, stock: 45, category: 'Makanan Berat' },
      { merchantIdx: 0, name: 'Soto Ayam Santri', price: 8000, stock: 30, category: 'Makanan Berat' },
      { merchantIdx: 0, name: 'Teh Manis Hangat / Es', price: 3000, stock: 80, category: 'Minuman' },
      { merchantIdx: 1, name: 'Buku Tulis Koperasi (Pack)', price: 15000, stock: 25, category: 'ATK' },
      { merchantIdx: 1, name: 'Susu UHT Kotak 250ml', price: 6000, stock: 50, category: 'Minuman' },
      { merchantIdx: 2, name: 'Kitab Safinatun Najah', price: 18000, stock: 20, category: 'Kitab' },
      { merchantIdx: 2, name: 'Paket Laundry 3 Kg', price: 15000, stock: 99, category: 'Jasa Laundry' },
    ];

    for (const item of demoCatalog) {
      const itemRef = doc(collection(db, 'catalog_items'));
      const mInfo = createdMerchantRefs[item.merchantIdx];
      batch1.set(itemRef, {
        merchantId: mInfo.id,
        name: item.name,
        price: item.price,
        stock: item.stock,
        category: item.category,
        isAvailable: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch1.commit();

    const batch2 = writeBatch(db);
    const firstSantri = createdSantriRefs[0];
    const thirdSantri = createdSantriRefs[2];
    const kantinPutra = createdMerchantRefs[0];
    const koperasi = createdMerchantRefs[1];

    const tx1Ref = doc(collection(db, 'transactions'));
    batch2.set(tx1Ref, {
      invoiceCode: generateReferenceCode('INV'),
      santriId: firstSantri.santriId,
      santriName: firstSantri.data.fullName,
      nis: firstSantri.data.nis,
      merchantId: kantinPutra.id,
      merchantName: kantinPutra.merchantName,
      cardId: firstSantri.cardId,
      totalAmount: 8000,
      balanceBefore: 153000,
      balanceAfter: 145000,
      itemsSummary: 'Soto Ayam Santri (1x)',
      status: TransactionStatus.SUCCESS,
      cashierEmail: adminEmail,
      waliEmail: firstSantri.data.waliEmail,
      createdAt: serverTimestamp(),
    });

    const tx2Ref = doc(collection(db, 'transactions'));
    batch2.set(tx2Ref, {
      invoiceCode: generateReferenceCode('INV'),
      santriId: thirdSantri.santriId,
      santriName: thirdSantri.data.fullName,
      nis: thirdSantri.data.nis,
      merchantId: koperasi.id,
      merchantName: koperasi.merchantName,
      cardId: thirdSantri.cardId,
      totalAmount: 5000,
      balanceBefore: 65000,
      balanceAfter: 60000,
      itemsSummary: 'Roti Bakar & Air Mineral',
      status: TransactionStatus.SUCCESS,
      cashierEmail: adminEmail,
      waliEmail: thirdSantri.data.waliEmail,
      createdAt: serverTimestamp(),
    });

    const topup1Ref = doc(collection(db, 'topups'));
    batch2.set(topup1Ref, {
      santriId: firstSantri.santriId,
      santriName: firstSantri.data.fullName,
      nis: firstSantri.data.nis,
      amount: 100000,
      balanceBefore: 53000,
      balanceAfter: 153000,
      method: TopupMethod.VA_TRANSFER,
      referenceNo: generateReferenceCode('TOP'),
      processedByEmail: adminEmail,
      waliEmail: firstSantri.data.waliEmail,
      status: 'paid',
      createdAt: serverTimestamp(),
    });

    const wa1Ref = doc(collection(db, 'wa_notifications'));
    batch2.set(wa1Ref, {
      santriId: firstSantri.santriId,
      santriName: firstSantri.data.fullName,
      recipientPhone: firstSantri.data.waliPhone,
      waliEmail: firstSantri.data.waliEmail,
      eventType: 'purchase',
      message: `[SantriPay] Ananda ${firstSantri.data.fullName} berbelanja di ${kantinPutra.merchantName} sebesar Rp 8.000. Sisa saldo: Rp 145.000.`,
      status: 'sent',
      createdAt: serverTimestamp(),
    });

    await batch2.commit();
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seedDemoPesantrenData');
  }
}

export async function registerSantriWithCard(input: {
  nis: string;
  fullName: string;
  gender: SantriGender;
  classRoom: string;
  photoUrl?: string;
  waliName: string;
  waliPhone: string;
  waliEmail: string;
  initialBalance: number;
  dailyLimit: number;
  pin: string;
  adminEmail: string;
}): Promise<{ santriId: string; cardId: string; qrToken: string; cardNumber: string }> {
  try {
    const cleanNis = input.nis.trim();
    const santriRef = doc(collection(db, 'santri_profiles'));
    const cardRef = doc(collection(db, 'cards'));
    const qrToken = generateQrToken();
    const cardNumber = generateCardNumber(cleanNis);
    const pinHash = await hashPin(input.pin, cleanNis);
    const today = getTodayDateKey();
    const vaNumber = `8810${cleanNis.replace(/[^0-9]/g, '').padStart(8, '0').slice(0, 12)}`;

    const batch = writeBatch(db);
    batch.set(santriRef, {
      nis: cleanNis,
      fullName: input.fullName.trim().slice(0, 120),
      gender: input.gender,
      classRoom: input.classRoom.trim().slice(0, 80),
      photoUrl: (input.photoUrl || '').trim().slice(0, 500),
      waliName: input.waliName.trim().slice(0, 120),
      waliPhone: input.waliPhone.trim().slice(0, 32),
      waliEmail: input.waliEmail.trim().toLowerCase().slice(0, 160),
      vaNumber,
      balance: Math.max(0, Math.round(input.initialBalance)),
      dailyLimit: Math.max(0, Math.round(input.dailyLimit)),
      dailySpent: 0,
      lastSpentDate: today,
      pinHash,
      pinLength: input.pin.trim().length,
      failedPinAttempts: 0,
      lockedUntil: 0,
      activeCardId: cardRef.id,
      activeQrToken: qrToken,
      status: SantriStatus.ACTIVE,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(cardRef, {
      santriId: santriRef.id,
      nis: cleanNis,
      qrToken,
      cardNumber,
      isActive: true,
      waliEmail: input.waliEmail.trim().toLowerCase().slice(0, 160),
      issuedAt: serverTimestamp(),
    });

    await batch.commit();

    if (input.initialBalance > 0) {
      const topupRef = doc(collection(db, 'topups'));
      await setDoc(topupRef, {
        santriId: santriRef.id,
        santriName: input.fullName.trim().slice(0, 120),
        nis: cleanNis,
        amount: Math.round(input.initialBalance),
        balanceBefore: 0,
        balanceAfter: Math.round(input.initialBalance),
        method: TopupMethod.CASH_ADMIN,
        referenceNo: generateReferenceCode('TOP'),
        processedByEmail: input.adminEmail,
        waliEmail: input.waliEmail.trim().toLowerCase().slice(0, 160),
        status: 'paid',
        createdAt: serverTimestamp(),
      });
    }

    return { santriId: santriRef.id, cardId: cardRef.id, qrToken, cardNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'santri_profiles');
  }
}

export async function replaceSantriCard(
  santri: SantriProfile,
  reason: string
): Promise<{ newCardId: string; newQrToken: string; newCardNumber: string }> {
  try {
    const newCardRef = doc(collection(db, 'cards'));
    const newQrToken = generateQrToken();
    const newCardNumber = generateCardNumber(santri.nis);
    const waRef = doc(collection(db, 'wa_notifications'));

    await runTransaction(db, async (tx) => {
      const santriRef = doc(db, 'santri_profiles', santri.id);
      const santriSnap = await tx.get(santriRef);
      if (!santriSnap.exists()) {
        throw new Error('Data santri tidak ditemukan.');
      }
      const current = santriSnap.data() as SantriProfile;
      const oldCardRef = current.activeCardId ? doc(db, 'cards', current.activeCardId) : null;
      const oldCardSnap = oldCardRef ? await tx.get(oldCardRef) : null;

      if (oldCardRef && oldCardSnap?.exists()) {
        tx.update(oldCardRef, {
          isActive: false,
          reasonDeactivated: reason.trim().slice(0, 120) || 'Kartu hilang / diganti admin',
          deactivatedAt: serverTimestamp(),
        });
      }

      tx.set(newCardRef, {
        santriId: santri.id,
        nis: current.nis,
        qrToken: newQrToken,
        cardNumber: newCardNumber,
        isActive: true,
        waliEmail: current.waliEmail,
        issuedAt: serverTimestamp(),
      });

      tx.update(santriRef, {
        activeCardId: newCardRef.id,
        activeQrToken: newQrToken,
        failedPinAttempts: 0,
        lockedUntil: 0,
        updatedAt: serverTimestamp(),
      });

      tx.set(waRef, {
        santriId: santri.id,
        santriName: current.fullName,
        recipientPhone: current.waliPhone,
        waliEmail: current.waliEmail,
        eventType: 'card_replace',
        message: `[SantriPay] Kartu lama Ananda ${current.fullName} telah diblokir (${reason}). Kartu baru ${newCardNumber} aktif dengan saldo tetap ${formatIDR(current.balance)}.`,
        status: 'sent',
        createdAt: serverTimestamp(),
      });
    });

    return { newCardId: newCardRef.id, newQrToken, newCardNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `santri_profiles/${santri.id}`);
  }
}

export async function processTopup(input: {
  santriId: string;
  amount: number;
  method: TopupMethod;
  processedByEmail: string;
}): Promise<{ referenceNo: string; balanceAfter: number }> {
  const cleanAmount = Math.round(input.amount);
  if (cleanAmount <= 0) {
    throw new Error('Nominal top-up harus lebih dari Rp 0.');
  }

  const referenceNo = generateReferenceCode('TOP');
  const topupRef = doc(collection(db, 'topups'));
  const waRef = doc(collection(db, 'wa_notifications'));

  try {
    const result = await runTransaction(db, async (tx) => {
      const santriRef = doc(db, 'santri_profiles', input.santriId);
      const santriSnap = await tx.get(santriRef);
      if (!santriSnap.exists()) {
        throw new Error('Santri tidak ditemukan.');
      }
      const santriData = santriSnap.data() as SantriProfile;
      const balanceBefore = santriData.balance;
      const balanceAfter = balanceBefore + cleanAmount;

      tx.update(santriRef, {
        balance: balanceAfter,
        updatedAt: serverTimestamp(),
      });

      tx.set(topupRef, {
        santriId: input.santriId,
        santriName: santriData.fullName,
        nis: santriData.nis,
        amount: cleanAmount,
        balanceBefore,
        balanceAfter,
        method: input.method,
        referenceNo,
        processedByEmail: input.processedByEmail.slice(0, 160),
        waliEmail: santriData.waliEmail,
        status: 'paid',
        createdAt: serverTimestamp(),
      });

      const methodLabel = input.method === TopupMethod.CASH_ADMIN ? 'Loket Tunai Pondok' : 'Virtual Account';
      tx.set(waRef, {
        santriId: input.santriId,
        santriName: santriData.fullName,
        recipientPhone: santriData.waliPhone,
        waliEmail: santriData.waliEmail,
        eventType: 'topup',
        message: `[SantriPay] Top-up ${methodLabel} untuk Ananda ${santriData.fullName} sebesar ${formatIDR(cleanAmount)} berhasil. Saldo kini ${formatIDR(balanceAfter)}. Ref: ${referenceNo}`,
        status: 'sent',
        createdAt: serverTimestamp(),
      });

      return { referenceNo, balanceAfter };
    });

    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `topups/${input.santriId}`);
  }
}

export type PosPurchaseResult =
  | {
      ok: true;
      invoiceCode: string;
      balanceBefore: number;
      balanceAfter: number;
      totalAmount: number;
    }
  | {
      ok: false;
      reason:
        | 'CARD_INACTIVE'
        | 'SANTRI_INACTIVE'
        | 'LOCKED'
        | 'LOCKED_NOW'
        | 'WRONG_PIN'
        | 'LIMIT_EXCEEDED'
        | 'INSUFFICIENT_BALANCE';
      message: string;
      attemptsLeft?: number;
      lockedUntil?: number;
    };

export async function processPosPurchase(input: {
  santriId: string;
  cardId: string;
  merchantId: string;
  totalAmount: number;
  itemsSummary: string;
  pin: string;
  cashierEmail: string;
  cartItems?: Array<{ itemId: string; qty: number }>;
}): Promise<PosPurchaseResult> {
  const cleanAmount = Math.round(input.totalAmount);
  if (cleanAmount <= 0) {
    throw new Error('Total belanja harus lebih dari Rp 0.');
  }

  const today = getTodayDateKey();
  const invoiceCode = generateReferenceCode('INV');
  const txRef = doc(collection(db, 'transactions'));
  const waRef = doc(collection(db, 'wa_notifications'));

  try {
    const result = await runTransaction(db, async (tx): Promise<PosPurchaseResult> => {
      const santriRef = doc(db, 'santri_profiles', input.santriId);
      const cardRef = doc(db, 'cards', input.cardId);
      const merchantRef = doc(db, 'merchants', input.merchantId);

      const [santriSnap, cardSnap, merchantSnap] = await Promise.all([
        tx.get(santriRef),
        tx.get(cardRef),
        tx.get(merchantRef),
      ]);

      const catalogRefs = (input.cartItems || []).map((c) => ({
        ref: doc(db, 'catalog_items', c.itemId),
        qty: c.qty,
      }));
      const catalogSnaps = await Promise.all(catalogRefs.map((c) => tx.get(c.ref)));

      if (!santriSnap.exists() || !cardSnap.exists() || !merchantSnap.exists()) {
        throw new Error('Data santri, kartu, atau merchant tidak valid.');
      }

      const santri = santriSnap.data() as SantriProfile;
      const card = cardSnap.data() as SantriCard;
      const merchant = merchantSnap.data() as Merchant;

      if (!card.isActive || santri.activeCardId !== cardSnap.id) {
        return {
          ok: false,
          reason: 'CARD_INACTIVE',
          message: 'Kartu ini sudah diblokir atau tidak aktif. Harap gunakan kartu terbaru.',
        };
      }

      if (santri.status !== SantriStatus.ACTIVE) {
        return {
          ok: false,
          reason: 'SANTRI_INACTIVE',
          message: `Status akun santri sedang ${santri.status}. Hubungi Bendahara Pondok.`,
        };
      }

      const now = Date.now();
      if (santri.lockedUntil && santri.lockedUntil > now) {
        const minsLeft = Math.ceil((santri.lockedUntil - now) / 60000);
        return {
          ok: false,
          reason: 'LOCKED',
          lockedUntil: santri.lockedUntil,
          message: `Kartu terkunci sementara akibat salah PIN 3x. Coba lagi dalam ${minsLeft} menit atau reset oleh Admin.`,
        };
      }

      const pinMatches = await verifyPin(input.pin, santri.nis, santri.pinHash);
      if (!pinMatches) {
        const previousAttempts = santri.lockedUntil > 0 && santri.lockedUntil <= now ? 0 : santri.failedPinAttempts || 0;
        const nextAttempts = previousAttempts + 1;

        if (nextAttempts >= 3) {
          const lockUntilMs = now + 5 * 60 * 1000;
          tx.update(santriRef, {
            failedPinAttempts: 3,
            lockedUntil: lockUntilMs,
            updatedAt: serverTimestamp(),
          });
          tx.set(waRef, {
            santriId: input.santriId,
            santriName: santri.fullName,
            recipientPhone: santri.waliPhone,
            waliEmail: santri.waliEmail,
            eventType: 'pin_lock',
            message: `[PERINGATAN SantriPay] Kartu Ananda ${santri.fullName} terkunci 5 menit karena salah memasukkan PIN 3 kali berturut-turut di ${merchant.merchantName}.`,
            status: 'sent',
            createdAt: serverTimestamp(),
          });
          return {
            ok: false,
            reason: 'LOCKED_NOW',
            attemptsLeft: 0,
            lockedUntil: lockUntilMs,
            message: 'PIN salah 3 kali! Kartu dikunci selama 5 menit dan notifikasi peringatan dikirim ke Admin & Wali.',
          };
        }

        tx.update(santriRef, {
          failedPinAttempts: nextAttempts,
          lockedUntil: 0,
          updatedAt: serverTimestamp(),
        });

        return {
          ok: false,
          reason: 'WRONG_PIN',
          attemptsLeft: 3 - nextAttempts,
          message: `PIN transaksi salah. Sisa percobaan: ${3 - nextAttempts} kali.`,
        };
      }

      const effectiveSpent = santri.lastSpentDate === today ? santri.dailySpent : 0;
      const remainingLimit = Math.max(0, santri.dailyLimit - effectiveSpent);

      if (effectiveSpent + cleanAmount > santri.dailyLimit) {
        return {
          ok: false,
          reason: 'LIMIT_EXCEEDED',
          message: `Melebihi limit belanja harian. Sisa limit hari ini: ${formatIDR(remainingLimit)}.`,
        };
      }

      if (santri.balance < cleanAmount) {
        return {
          ok: false,
          reason: 'INSUFFICIENT_BALANCE',
          message: `Saldo tidak mencukupi. Saldo aktif santri: ${formatIDR(santri.balance)}.`,
        };
      }

      const balanceBefore = santri.balance;
      const balanceAfter = balanceBefore - cleanAmount;

      tx.update(santriRef, {
        balance: balanceAfter,
        dailySpent: effectiveSpent + cleanAmount,
        lastSpentDate: today,
        failedPinAttempts: 0,
        lockedUntil: 0,
        updatedAt: serverTimestamp(),
      });

      tx.update(merchantRef, {
        unsettledBalance: merchant.unsettledBalance + cleanAmount,
        updatedAt: serverTimestamp(),
      });

      catalogSnaps.forEach((snap, idx) => {
        if (snap.exists()) {
          const item = snap.data() as CatalogItem;
          const nextStock = Math.max(0, item.stock - catalogRefs[idx].qty);
          tx.update(catalogRefs[idx].ref, {
            stock: nextStock,
            updatedAt: serverTimestamp(),
          });
        }
      });

      tx.set(txRef, {
        invoiceCode,
        santriId: input.santriId,
        santriName: santri.fullName,
        nis: santri.nis,
        merchantId: input.merchantId,
        merchantName: merchant.merchantName,
        cardId: input.cardId,
        totalAmount: cleanAmount,
        balanceBefore,
        balanceAfter,
        itemsSummary: input.itemsSummary.trim().slice(0, 240) || 'Belanja POS',
        status: TransactionStatus.SUCCESS,
        cashierEmail: input.cashierEmail.slice(0, 160),
        waliEmail: santri.waliEmail,
        createdAt: serverTimestamp(),
      });

      tx.set(waRef, {
        santriId: input.santriId,
        santriName: santri.fullName,
        recipientPhone: santri.waliPhone,
        waliEmail: santri.waliEmail,
        eventType: 'purchase',
        message: `[SantriPay] Ananda ${santri.fullName} berbelanja di ${merchant.merchantName} (${input.itemsSummary.slice(0, 80)}) senilai ${formatIDR(cleanAmount)}. Sisa saldo: ${formatIDR(balanceAfter)}.`,
        status: 'sent',
        createdAt: serverTimestamp(),
      });

      return {
        ok: true,
        invoiceCode,
        balanceBefore,
        balanceAfter,
        totalAmount: cleanAmount,
      };
    });

    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `transactions/${input.santriId}`);
  }
}

export async function processMerchantSettlement(input: {
  merchantId: string;
  adminEmail: string;
  method: SettlementMethod;
  notes?: string;
}): Promise<{ settledAmount: number }> {
  const settlementRef = doc(collection(db, 'settlements'));

  try {
    const settledAmount = await runTransaction(db, async (tx) => {
      const mRef = doc(db, 'merchants', input.merchantId);
      const mSnap = await tx.get(mRef);
      if (!mSnap.exists()) {
        throw new Error('Unit usaha merchant tidak ditemukan.');
      }
      const merchant = mSnap.data() as Merchant;
      const amount = Math.round(merchant.unsettledBalance);
      if (amount <= 0) {
        throw new Error('Tidak ada saldo belum dicairkan pada merchant ini.');
      }

      tx.update(mRef, {
        unsettledBalance: 0,
        totalSettled: (merchant.totalSettled || 0) + amount,
        updatedAt: serverTimestamp(),
      });

      tx.set(settlementRef, {
        merchantId: input.merchantId,
        merchantName: merchant.merchantName,
        adminEmail: input.adminEmail.slice(0, 160),
        amount,
        method: input.method,
        notes: (input.notes || 'Pencairan omzet kantin').trim().slice(0, 240),
        settledAt: serverTimestamp(),
      });

      return amount;
    });

    return { settledAmount };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `settlements/${input.merchantId}`);
  }
}

export async function updateSantriDailyLimit(santriId: string, newLimit: number): Promise<void> {
  const cleanLimit = Math.max(0, Math.round(newLimit));
  try {
    await updateDoc(doc(db, 'santri_profiles', santriId), {
      dailyLimit: cleanLimit,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `santri_profiles/${santriId}`);
  }
}

export async function unlockSantriPinLock(santriId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'santri_profiles', santriId), {
      failedPinAttempts: 0,
      lockedUntil: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `santri_profiles/${santriId}`);
  }
}

export async function bulkUpdateDailyLimit(
  santriIds: string[],
  newLimit: number
): Promise<number> {
  const cleanLimit = Math.max(0, Math.round(newLimit));
  if (santriIds.length === 0) return 0;
  try {
    const batch = writeBatch(db);
    santriIds.forEach((id) => {
      batch.update(doc(db, 'santri_profiles', id), {
        dailyLimit: cleanLimit,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    return santriIds.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'santri_profiles/bulkLimit');
  }
}

export async function resetSantriPin(
  santriId: string,
  nis: string,
  newPin: string
): Promise<void> {
  const cleanPin = newPin.trim();
  if (!/^\d{4,6}$/.test(cleanPin)) {
    throw new Error('PIN harus terdiri dari 4 sampai 6 digit angka.');
  }
  try {
    const pinHash = await hashPin(cleanPin, nis);
    await updateDoc(doc(db, 'santri_profiles', santriId), {
      pinHash,
      pinLength: cleanPin.length,
      failedPinAttempts: 0,
      lockedUntil: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `santri_profiles/${santriId}/pin`);
  }
}

export async function refundTransaction(txId: string): Promise<void> {
  try {
    await runTransaction(db, async (tx) => {
      const txRef = doc(db, 'transactions', txId);
      const txSnap = await tx.get(txRef);
      if (!txSnap.exists()) {
        throw new Error('Transaksi tidak ditemukan.');
      }
      const txData = txSnap.data() as {
        santriId: string;
        merchantId: string;
        totalAmount: number;
        status: string;
      };
      if (txData.status === TransactionStatus.REFUNDED) {
        throw new Error('Transaksi ini sudah di-refund sebelumnya.');
      }

      const santriRef = doc(db, 'santri_profiles', txData.santriId);
      const merchantRef = doc(db, 'merchants', txData.merchantId);
      const [santriSnap, merchantSnap] = await Promise.all([
        tx.get(santriRef),
        tx.get(merchantRef),
      ]);

      tx.update(txRef, { status: TransactionStatus.REFUNDED });

      if (santriSnap.exists()) {
        const s = santriSnap.data() as SantriProfile;
        tx.update(santriRef, {
          balance: s.balance + txData.totalAmount,
          updatedAt: serverTimestamp(),
        });
      }

      if (merchantSnap.exists()) {
        const m = merchantSnap.data() as Merchant;
        tx.update(merchantRef, {
          unsettledBalance: Math.max(0, m.unsettledBalance - txData.totalAmount),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `transactions/${txId}/refund`);
  }
}

export async function createMerchant(input: {
  merchantName: string;
  category: MerchantCategory;
  kasirName: string;
  kasirEmail: string;
}): Promise<void> {
  try {
    const mRef = doc(collection(db, 'merchants'));
    await setDoc(mRef, {
      merchantName: input.merchantName.trim().slice(0, 120),
      category: input.category,
      kasirName: input.kasirName.trim().slice(0, 120),
      kasirEmail: input.kasirEmail.trim().toLowerCase().slice(0, 160),
      unsettledBalance: 0,
      totalSettled: 0,
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'merchants');
  }
}

export async function createCatalogItem(input: {
  merchantId: string;
  name: string;
  price: number;
  stock: number;
  category: string;
}): Promise<void> {
  try {
    const itemRef = doc(collection(db, 'catalog_items'));
    await setDoc(itemRef, {
      merchantId: input.merchantId,
      name: input.name.trim().slice(0, 100),
      price: Math.max(100, Math.round(input.price)),
      stock: Math.max(0, Math.round(input.stock)),
      category: input.category.trim().slice(0, 60) || 'Umum',
      isAvailable: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'catalog_items');
  }
}

export async function updateUserRoleByAdmin(
  userId: string,
  role: UserRole,
  merchantId?: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', userId), {
      role,
      ...(merchantId !== undefined ? { merchantId } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${userId}`);
  }
}

export async function findSantriByQrToken(token: string): Promise<{
  santri: SantriProfile;
  card: SantriCard;
} | null> {
  const clean = token.trim();
  if (!clean) return null;
  try {
    const cardsSnap = await getDocs(
      query(collection(db, 'cards'), where('qrToken', '==', clean), limit(1))
    );
    if (cardsSnap.empty) return null;
    const cardDoc = cardsSnap.docs[0];
    const card = { id: cardDoc.id, ...(cardDoc.data() as Omit<SantriCard, 'id'>) };
    const santriSnap = await getDoc(doc(db, 'santri_profiles', card.santriId));
    if (!santriSnap.exists()) return null;
    const santri = { id: santriSnap.id, ...(santriSnap.data() as Omit<SantriProfile, 'id'>) };
    return { santri, card };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'cards/findByToken');
  }
}

export async function syncVerifiedOfflinePurchase(input: {
  santriId: string;
  cardId: string;
  merchantId: string;
  totalAmount: number;
  itemsSummary: string;
  cashierEmail: string;
  offlineRef: string;
  cartItems?: Array<{ itemId: string; qty: number }>;
}): Promise<{ invoiceCode: string }> {
  const cleanAmount = Math.round(input.totalAmount);
  const today = getTodayDateKey();
  const invoiceCode = input.offlineRef;
  const txRef = doc(collection(db, 'transactions'));
  const waRef = doc(collection(db, 'wa_notifications'));

  try {
    await runTransaction(db, async (tx) => {
      const santriRef = doc(db, 'santri_profiles', input.santriId);
      const merchantRef = doc(db, 'merchants', input.merchantId);
      const [santriSnap, merchantSnap] = await Promise.all([
        tx.get(santriRef),
        tx.get(merchantRef),
      ]);
      if (!santriSnap.exists() || !merchantSnap.exists()) {
        throw new Error('Data santri atau merchant tidak ditemukan saat sinkronisasi.');
      }
      const santri = santriSnap.data() as SantriProfile;
      const merchant = merchantSnap.data() as Merchant;

      if (santri.balance < cleanAmount) {
        throw new Error(`Saldo ${santri.fullName} tidak mencukupi saat sinkronisasi (${formatIDR(santri.balance)}).`);
      }

      const effectiveSpent = santri.lastSpentDate === today ? santri.dailySpent : 0;
      const balanceBefore = santri.balance;
      const balanceAfter = balanceBefore - cleanAmount;

      tx.update(santriRef, {
        balance: balanceAfter,
        dailySpent: effectiveSpent + cleanAmount,
        lastSpentDate: today,
        updatedAt: serverTimestamp(),
      });

      tx.update(merchantRef, {
        unsettledBalance: merchant.unsettledBalance + cleanAmount,
        updatedAt: serverTimestamp(),
      });

      tx.set(txRef, {
        invoiceCode,
        santriId: input.santriId,
        santriName: santri.fullName,
        nis: santri.nis,
        merchantId: input.merchantId,
        merchantName: merchant.merchantName,
        cardId: input.cardId,
        totalAmount: cleanAmount,
        balanceBefore,
        balanceAfter,
        itemsSummary: `${input.itemsSummary.slice(0, 200)} (Sync Offline)`,
        status: TransactionStatus.SUCCESS,
        cashierEmail: input.cashierEmail.slice(0, 160),
        waliEmail: santri.waliEmail,
        createdAt: serverTimestamp(),
      });

      tx.set(waRef, {
        santriId: input.santriId,
        santriName: santri.fullName,
        recipientPhone: santri.waliPhone,
        waliEmail: santri.waliEmail,
        eventType: 'purchase',
        message: `[SantriPay] Transaksi offline ${merchant.merchantName} Ananda ${santri.fullName} senilai ${formatIDR(cleanAmount)} telah tersinkron. Sisa saldo: ${formatIDR(balanceAfter)}.`,
        status: 'sent',
        createdAt: serverTimestamp(),
      });
    });

    return { invoiceCode };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `transactions/sync/${input.santriId}`);
  }
}

export async function savePesantrenSettings(
  input: Omit<PesantrenSettings, 'updatedAt'>
): Promise<void> {
  const schoolName = input.schoolName.trim().slice(0, 160);
  const address = input.address.trim().slice(0, 300);
  const phone = input.phone.trim().slice(0, 32);
  const email = input.email.trim().slice(0, 160);
  const contactPerson = input.contactPerson.trim().slice(0, 120);
  const legalNote = input.legalNote.trim().slice(0, 200);
  const serviceHours = input.serviceHours.trim().slice(0, 120);

  if (schoolName.length < 2 || address.length < 4 || phone.length < 4 || email.length < 3) {
    throw new Error('Nama pesantren, alamat, nomor HP, dan email wajib diisi dengan benar.');
  }

  const payload: Record<string, unknown> = {
    schoolName,
    address,
    phone,
    email,
    contactPerson: contactPerson || 'Bendahara Pondok',
    legalNote: legalNote || 'Yayasan Terdaftar Resmi',
    serviceHours: serviceHours || 'Senin–Sabtu, 07.30–16.00 WIB',
    updatedAt: serverTimestamp(),
  };

  if (input.instagramHandle !== undefined) {
    payload.instagramHandle = input.instagramHandle.trim().slice(0, 100);
  }
  if (input.youtubeName !== undefined) {
    payload.youtubeName = input.youtubeName.trim().slice(0, 120);
  }
  if (input.websiteUrl !== undefined) {
    payload.websiteUrl = input.websiteUrl.trim().slice(0, 160);
  }
  if (input.monthlyServiceFee !== undefined) {
    const cleanFee = Math.max(0, Math.round(Number(input.monthlyServiceFee) || 0));
    payload.monthlyServiceFee = cleanFee;
  }
  if (input.monthlyServiceFeeEnabled !== undefined) {
    payload.monthlyServiceFeeEnabled = Boolean(input.monthlyServiceFeeEnabled);
  }
  if (input.monthlyServiceFeeAutoCollect !== undefined) {
    payload.monthlyServiceFeeAutoCollect = Boolean(input.monthlyServiceFeeAutoCollect);
  }
  if (input.monthlyServiceFeeBillingDay !== undefined) {
    const cleanDay = Math.min(28, Math.max(1, Math.round(Number(input.monthlyServiceFeeBillingDay) || 1)));
    payload.monthlyServiceFeeBillingDay = cleanDay;
  }
  if (input.monthlyServiceFeeNote !== undefined) {
    payload.monthlyServiceFeeNote =
      input.monthlyServiceFeeNote.trim().slice(0, 120) ||
      'Biaya layanan & pemeliharaan sistem SantriPay';
  }

  try {
    await setDoc(doc(db, 'pesantren_settings', 'profile'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'pesantren_settings/profile');
  }
}

export async function collectMonthlyServiceFees(input: {
  periodKey: string;
  feeAmount: number;
  note: string;
  santriIds: string[];
  adminEmail: string;
}): Promise<{
  processedCount: number;
  skippedAlreadyPaid: number;
  skippedInsufficientBalance: number;
  skippedInactive: number;
  totalCollected: number;
}> {
  const cleanPeriod = input.periodKey.trim();
  if (!/^\d{4}-\d{2}$/.test(cleanPeriod)) {
    throw new Error('Format periode bulan tidak valid (harus YYYY-MM).');
  }
  const cleanAmount = Math.round(input.feeAmount);
  if (cleanAmount <= 0) {
    throw new Error('Nominal biaya layanan harus lebih besar dari Rp 0.');
  }
  const cleanNote =
    input.note.trim().slice(0, 120) || 'Biaya layanan & pemeliharaan sistem SantriPay';
  const cleanAdminEmail = input.adminEmail.trim().toLowerCase().slice(0, 160);

  let processedCount = 0;
  let skippedAlreadyPaid = 0;
  let skippedInsufficientBalance = 0;
  let skippedInactive = 0;
  let totalCollected = 0;

  try {
    for (const santriId of input.santriIds) {
      const feeDocId = `${cleanPeriod}_${santriId}`;
      const outcome = await runTransaction(db, async (tx) => {
        const feeRef = doc(db, 'service_fees', feeDocId);
        const santriRef = doc(db, 'santri_profiles', santriId);
        const [feeSnap, santriSnap] = await Promise.all([tx.get(feeRef), tx.get(santriRef)]);

        if (feeSnap.exists()) {
          return 'already_paid' as const;
        }
        if (!santriSnap.exists()) {
          return 'inactive' as const;
        }

        const santri = santriSnap.data() as SantriProfile;
        if (santri.status !== SantriStatus.ACTIVE) {
          return 'inactive' as const;
        }
        if (santri.balance < cleanAmount) {
          return 'insufficient' as const;
        }

        const balanceBefore = santri.balance;
        const balanceAfter = balanceBefore - cleanAmount;
        const waRef = doc(collection(db, 'wa_notifications'));

        tx.update(santriRef, {
          balance: balanceAfter,
          updatedAt: serverTimestamp(),
        });

        tx.set(feeRef, {
          periodKey: cleanPeriod,
          santriId,
          santriName: santri.fullName.slice(0, 120),
          nis: santri.nis.slice(0, 32),
          amount: cleanAmount,
          balanceBefore,
          balanceAfter,
          note: cleanNote,
          processedByEmail: cleanAdminEmail,
          waliEmail: santri.waliEmail.slice(0, 160),
          createdAt: serverTimestamp(),
        });

        tx.set(waRef, {
          santriId,
          santriName: santri.fullName.slice(0, 120),
          recipientPhone: santri.waliPhone.slice(0, 32),
          waliEmail: santri.waliEmail.slice(0, 160),
          eventType: 'service_fee',
          message: `[SantriPay] Biaya layanan bulanan (${cleanPeriod} - ${cleanNote}) sebesar ${formatIDR(cleanAmount)} untuk Ananda ${santri.fullName} telah dipotong. Sisa saldo: ${formatIDR(balanceAfter)}.`.slice(
            0,
            500
          ),
          status: 'sent',
          createdAt: serverTimestamp(),
        });

        return 'paid' as const;
      });

      if (outcome === 'paid') {
        processedCount += 1;
        totalCollected += cleanAmount;
      } else if (outcome === 'already_paid') {
        skippedAlreadyPaid += 1;
      } else if (outcome === 'insufficient') {
        skippedInsufficientBalance += 1;
      } else {
        skippedInactive += 1;
      }
    }

    return {
      processedCount,
      skippedAlreadyPaid,
      skippedInsufficientBalance,
      skippedInactive,
      totalCollected,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `service_fees/${cleanPeriod}`);
  }
}

export async function updateMerchantName(
  merchantId: string,
  merchantName: string
): Promise<void> {
  const cleanName = merchantName.trim().slice(0, 120);
  if (cleanName.length < 2) {
    throw new Error('Nama merchant minimal 2 karakter.');
  }
  try {
    await updateDoc(doc(db, 'merchants', merchantId), {
      merchantName: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `merchants/${merchantId}`);
  }
}



