import React, { useState } from 'react';
import {
  Globe,
  Instagram,
  Mail,
  MapPin,
  Phone,
  Scale,
  Youtube,
} from 'lucide-react';
import { HelpCenterModal } from './HelpCenterSection.tsx';

type HelpModalTab = 'guide' | 'faq' | 'tos' | 'privacy' | null;

export const AppFooter: React.FC = () => {
  const [helpTab, setHelpTab] = useState<HelpModalTab>(null);

  return (
    <>
      <footer className="bg-white border-t border-slate-200 mt-12 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {/* Kolom 1: Identitas Lembaga */}
            <div className="space-y-2.5">
              <p className="text-base font-bold tracking-tight text-slate-900">
                SantriPay · Pesantren Darussalam
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Sistem pengelolaan keuangan santri non-tunai terpadu untuk kantin, koperasi, anjungan kios mandiri, dan pemantauan wali santri.
              </p>
              <p className="text-xs text-slate-500 flex items-start gap-1.5 pt-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <span>Jl. Raya Pesantren No. 45, Kec. Sukorejo, Jawa Timur 67161</span>
              </p>
            </div>

            {/* Kolom 2: Legalitas, TOS & FAQ */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 text-emerald-700" />
                <span>Legalitas, TOS & Bantuan</span>
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-600">
                <li>Yayasan Pendidikan Islam Darussalam</li>
                <li className="font-mono text-[11px] text-slate-500">
                  Akta Notaris No. 14/2018 · AHU-0014829.AH.01.04
                </li>
                <li className="font-mono text-[11px] text-slate-500">
                  NSPP Kemenag RI: 510035150024
                </li>
              </ul>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => setHelpTab('guide')}
                  className="text-emerald-800 hover:underline font-medium cursor-pointer"
                >
                  Penjelasan Sistem
                </button>
                <button
                  type="button"
                  onClick={() => setHelpTab('faq')}
                  className="text-emerald-800 hover:underline font-medium cursor-pointer"
                >
                  FAQ
                </button>
                <button
                  type="button"
                  onClick={() => setHelpTab('tos')}
                  className="text-emerald-800 hover:underline font-medium cursor-pointer"
                >
                  Ketentuan (TOS)
                </button>
                <button
                  type="button"
                  onClick={() => setHelpTab('privacy')}
                  className="text-emerald-800 hover:underline font-medium cursor-pointer"
                >
                  Kebijakan Privasi
                </button>
              </div>
            </div>

            {/* Kolom 3: Kontak Person */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-900">
                Kontak Person Bendahara & Wali
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-600">
                <li className="font-medium text-slate-800">
                  Ust. Ahmad Mujib, S.E. (Kepala Keuangan)
                </li>
                <li>
                  <a
                    href="tel:+6281234567890"
                    className="inline-flex items-center gap-1.5 hover:text-emerald-800 transition-colors font-mono"
                  >
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    +62 812-3456-7890 (WA / Call)
                  </a>
                </li>
                <li>
                  <a
                    href="mailto:keuangan@pesantrendarussalam.id"
                    className="inline-flex items-center gap-1.5 hover:text-emerald-800 transition-colors"
                  >
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    keuangan@pesantrendarussalam.id
                  </a>
                </li>
                <li className="text-slate-500">
                  Layanan Loket: Senin–Sabtu, 07.30–16.00 WIB
                </li>
              </ul>
            </div>

            {/* Kolom 4: Media Sosial */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-900">Media Sosial Resmi</h3>
              <ul className="space-y-2 text-xs text-slate-600">
                <li>
                  <a
                    href="https://instagram.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 hover:text-emerald-800 transition-colors"
                  >
                    <Instagram className="w-3.5 h-3.5 text-slate-400" />
                    <span>Instagram · @pondokdarussalam.id</span>
                  </a>
                </li>
                <li>
                  <a
                    href="https://youtube.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 hover:text-emerald-800 transition-colors"
                  >
                    <Youtube className="w-3.5 h-3.5 text-slate-400" />
                    <span>YouTube · Darussalam Media Official</span>
                  </a>
                </li>
                <li>
                  <a
                    href="https://facebook.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 hover:text-emerald-800 transition-colors"
                  >
                    <Globe className="w-3.5 h-3.5 text-slate-400" />
                    <span>Portal Web · pesantrendarussalam.id</span>
                  </a>
                </li>
              </ul>
            </div>
          </div>

          {/* Copyright Bar */}
          <div className="pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
            <p>
              &copy; {new Date().getFullYear()} Pondok Pesantren Darussalam · SantriPay Cashless Ledger. Seluruh hak cipta dilindungi undang-undang.
            </p>
            <p className="text-slate-400">
              Audit Pencatatan Tertutup Internal Pondok
            </p>
          </div>
        </div>
      </footer>

      {helpTab && (
        <HelpCenterModal initialTab={helpTab} onClose={() => setHelpTab(null)} />
      )}
    </>
  );
};
