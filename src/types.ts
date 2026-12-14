import type { Timestamp } from 'firebase/firestore';

export enum UserRole {
  ADMIN = 'admin',
  KASIR = 'kasir',
  WALI = 'wali',
}

export enum SantriGender {
  PUTRA = 'putra',
  PUTRI = 'putri',
}

export enum SantriStatus {
  ACTIVE = 'active',
  GRADUATED = 'graduated',
  SUSPENDED = 'suspended',
}

export enum MerchantCategory {
  KANTIN = 'kantin',
  KOPERASI = 'koperasi',
  TOKO_KITAB = 'toko_kitab',
  LAUNDRY = 'laundry',
}

export enum TransactionStatus {
  SUCCESS = 'success',
  FAILED = 'failed',
  REFUNDED = 'refunded',
}

export enum TopupMethod {
  CASH_ADMIN = 'cash_admin',
  VA_TRANSFER = 'va_transfer',
}

export enum SettlementMethod {
  TUNAI = 'tunai',
  TRANSFER_BANK = 'transfer_bank',
}

export type AppViewMode = 'admin' | 'kasir' | 'kiosk' | 'wali';

export interface UserAccount {
  id: string;
  uid: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  merchantId?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SantriProfile {
  id: string;
  nis: string;
  fullName: string;
  gender: SantriGender;
  classRoom: string;
  photoUrl?: string;
  waliName: string;
  waliPhone: string;
  waliEmail: string;
  vaNumber: string;
  balance: number;
  dailyLimit: number;
  dailySpent: number;
  lastSpentDate: string;
  pinHash: string;
  pinLength: number;
  failedPinAttempts: number;
  lockedUntil: number;
  activeCardId: string;
  activeQrToken: string;
  status: SantriStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SantriCard {
  id: string;
  santriId: string;
  nis: string;
  qrToken: string;
  cardNumber: string;
  isActive: boolean;
  reasonDeactivated?: string;
  waliEmail: string;
  issuedAt?: Timestamp;
  deactivatedAt?: Timestamp | null;
}

export interface Merchant {
  id: string;
  merchantName: string;
  category: MerchantCategory;
  kasirName: string;
  kasirEmail: string;
  unsettledBalance: number;
  totalSettled: number;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CatalogItem {
  id: string;
  merchantId: string;
  name: string;
  price: number;
  stock: number;
  category: string;
  isAvailable: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LedgerTransaction {
  id: string;
  invoiceCode: string;
  santriId: string;
  santriName: string;
  nis: string;
  merchantId: string;
  merchantName: string;
  cardId: string;
  totalAmount: number;
  balanceBefore: number;
  balanceAfter: number;
  itemsSummary: string;
  status: TransactionStatus;
  cashierEmail: string;
  waliEmail: string;
  createdAt?: Timestamp;
}

export interface TopupRecord {
  id: string;
  santriId: string;
  santriName: string;
  nis: string;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  method: TopupMethod;
  referenceNo: string;
  processedByEmail: string;
  waliEmail: string;
  status: 'pending' | 'paid' | 'failed';
  createdAt?: Timestamp;
}

export interface SettlementRecord {
  id: string;
  merchantId: string;
  merchantName: string;
  adminEmail: string;
  amount: number;
  method: SettlementMethod;
  notes?: string;
  settledAt?: Timestamp;
}

export interface WaNotification {
  id: string;
  santriId: string;
  santriName: string;
  recipientPhone: string;
  waliEmail: string;
  eventType: 'purchase' | 'topup' | 'pin_lock' | 'card_replace' | 'service_fee';
  message: string;
  status: 'sent';
  createdAt?: Timestamp;
}

export interface ServiceFeeRecord {
  id: string;
  periodKey: string;
  santriId: string;
  santriName: string;
  nis: string;
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  note: string;
  processedByEmail: string;
  waliEmail: string;
  createdAt?: Timestamp;
}

export interface PesantrenSettings {
  schoolName: string;
  address: string;
  phone: string;
  email: string;
  contactPerson: string;
  legalNote: string;
  serviceHours: string;
  instagramHandle?: string;
  youtubeName?: string;
  websiteUrl?: string;
  monthlyServiceFee?: number;
  monthlyServiceFeeEnabled?: boolean;
  monthlyServiceFeeAutoCollect?: boolean;
  monthlyServiceFeeBillingDay?: number;
  monthlyServiceFeeNote?: string;
  updatedAt?: Timestamp;
}

export const DEFAULT_PESANTREN_SETTINGS: PesantrenSettings = {
  schoolName: 'YAYASAN PONDOK PESANTREN AL-HIDAYAH',
  address: 'Jl. Madrasah SK 21 Dusun Tri Mulya RT13/RW00, Kec. Rantau Rasau',
  phone: '08137736907',
  email: 'alhidayah.tjt@gmail.com',
  contactPerson: 'Bagian Keuangan & Bendahara Pondok',
  legalNote: 'Akta Notaris & Izin Operasional Yayasan Terdaftar Resmi',
  serviceHours: 'Senin–Sabtu, 07.30–16.00 WIB',
  instagramHandle: '@alhidayah.tjt',
  youtubeName: 'Al-Hidayah Media Official',
  websiteUrl: 'alhidayah-rantaurasau.id',
  monthlyServiceFee: 2000,
  monthlyServiceFeeEnabled: true,
  monthlyServiceFeeAutoCollect: true,
  monthlyServiceFeeBillingDay: 1,
  monthlyServiceFeeNote: 'Biaya layanan & pemeliharaan sistem SantriPay',
};
