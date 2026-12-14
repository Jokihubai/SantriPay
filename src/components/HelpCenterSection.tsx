import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Download, FileText, HelpCircle, ShieldCheck, X } from 'lucide-react';
import panduanMarkdown from '../../PANDUAN_PENGGUNAAN.md?raw';
import { DEFAULT_PESANTREN_SETTINGS, type PesantrenSettings } from '../types.ts';

const downloadUserGuide = () => {
  const blob = new Blob([panduanMarkdown], { type: 'text/markdown;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'PANDUAN_PENGGUNAAN_SANTRIPAY.md';
  a.click();
  URL.revokeObjectURL(url);
};

export const FAQ_ITEMS = [
  {
    q: 'Apakah santri harus membawa ponsel untuk bertransaksi di kantin?',
    a: 'Tidak. Santri tidak diperkenankan memegang ponsel di lingkungan pesantren. Seluruh transaksi belanja maupun pengecekan saldo dilakukan memakai Kartu Fisik (PVC + QR Code terenkripsi) dan PIN pribadi 4–6 digit.',
  },
  {
    q: 'Bagaimana jika kartu santri hilang atau dipinjam tanpa izin?',
    a: 'Setiap pembayaran wajib memasukkan PIN 4–6 digit serta verifikasi foto santri di layar kasir. Jika kartu hilang, Bendahara Pondok dapat memblokir kartu lama secara instan dan menerbitkan kartu baru; seluruh sisa saldo otomatis berpindah ke kartu baru.',
  },
  {
    q: 'Apa yang terjadi jika PIN salah dimasukkan 3 kali berturut-turut?',
    a: 'Sistem keamanan otomatis mengunci kartu selama 5 menit untuk mencegah percobaan paksa (brute-force) dan mengirimkan notifikasi peringatan ke dashboard Admin serta WhatsApp Wali Santri.',
  },
  {
    q: 'Bagaimana cara orang tua mengisi saldo dan membatasi jajan anak?',
    a: 'Wali santri dapat menitipkan uang tunai di loket keuangan pondok saat menjenguk atau melakukan transfer ke nomor Virtual Account santri melalui Portal Wali. Di portal yang sama, orang tua juga dapat mengatur batas maksimal jajan harian anak.',
  },
  {
    q: 'Apakah kode QR pada kartu bisa dipalsukan dengan mencetak ulang NIS?',
    a: 'Tidak. Kode QR pada kartu tidak menyimpan NIS polos maupun angka saldo mentah, melainkan string token acak terenkripsi (format SNT-...) yang hanya dikenali oleh server aplikasi pondok.',
  },
  {
    q: 'Bagaimana jika koneksi internet pondok sempat terputus saat jam istirahat?',
    a: 'Aplikasi Kasir POS dilengkapi antrean lokal sementara (Mode Offline). Kasir tetap dapat memverifikasi PIN santri secara lokal, mencatat transaksi, lalu menyinkronkannya ke buku besar begitu koneksi kembali pulih.',
  },
  {
    q: 'Apakah ada biaya layanan bulanan untuk kartu SantriPay?',
    a: 'Pondok dapat menetapkan biaya layanan pemeliharaan sistem bulanan serta jadwal potong otomatis (tanggal 1–28) melalui pengaturan Admin Bendahara. Jika aktif, pemotongan diproses otomatis satu kali per bulan bagi santri aktif dengan saldo mencukupi, dan tercatat transparan di Portal Wali serta Kios Mandiri.',
  },
];

export const getTosArticles = (schoolName: string) => [
  {
    title: 'Pasal 1 · Ruang Lingkup Penggunaan Tertutup (Closed-Loop)',
    body: `Kartu SantriPay merupakan instrumen transaksi internal ${schoolName} yang hanya berlaku untuk pembayaran di unit usaha resmi pondok (Kantin Putra/Putri, Koperasi Pondok, Toko Kitab, dan Jasa Laundry) serta tidak dapat diuangkan secara langsung oleh santri.`,
  },
  {
    title: 'Pasal 2 · Pengelolaan Dana Mengendap & Pencairan Merchant',
    body: 'Seluruh dana top-up dari wali santri dicatat sebagai dana titipan santri (floating fund) dengan prinsip pembukuan berpasangan (double-entry ledger). Pengelola kantin atau unit usaha menerima pencairan omzet melalui mekanisme settlement resmi oleh Bendahara Pondok.',
  },
  {
    title: 'Pasal 3 · Keamanan Kartu, PIN, & Pemblokiran',
    body: 'Santri dan wali berkewajiban menjaga kerahasiaan PIN transaksi. Pondok berhak mengunci kartu sementara setelah 3 kali kesalahan PIN berturut-turut dan menonaktifkan kartu secara permanen apabila dilaporkan hilang atau santri telah lulus/boyong.',
  },
  {
    title: 'Pasal 4 · Limit Belanja Harian, Biaya Layanan, & Koreksi (Refund)',
    body: 'Sistem otomatis menolak transaksi melebihi saldo atau batas harian. Admin Bendahara dapat menetapkan serta menagihkan biaya layanan bulanan secara transparan satu kali per periode dengan bukti mutasi dan notifikasi ke Wali Santri, serta berwenang memproses refund jika terjadi kesalahan input kasir.',
  },
  {
    title: 'Pasal 5 · Privasi & Perlindungan Data',
    body: 'Data pribadi santri (NIS, foto, kelas/asrama) dan data wali santri (email, nomor WhatsApp) hanya digunakan untuk operasional pendidikan dan keuangan pesantren, serta tidak dibagikan kepada pihak ketiga di luar kepentingan layanan gateway notifikasi resmi pondok.',
  },
];

interface LandingGuideAndFaqProps {
  pesantrenSettings?: PesantrenSettings;
}

export const LandingGuideAndFaq: React.FC<LandingGuideAndFaqProps> = ({
  pesantrenSettings = DEFAULT_PESANTREN_SETTINGS,
}) => {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const tosArticles = getTosArticles(pesantrenSettings.schoolName);

  return (
    <div className="space-y-12 pt-4">
      {/* Penjelasan Alur Sistem End-to-End */}
      <section id="alur-kerja" className="space-y-6 pt-8 border-t border-slate-200">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <h2 className="text-2xl font-bold text-slate-900 text-balance">
              Penjelasan Alur Operasional Sistem
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Seluruh transaksi dirancang untuk menjaga kemandirian santri tanpa memegang uang tunai maupun ponsel di lingkungan pesantren.
            </p>
          </div>
          <button
            type="button"
            onClick={downloadUserGuide}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-800 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-700" />
            Unduh Panduan Lengkap (.md)
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
            <p className="text-xs font-mono font-semibold text-emerald-700">Tahap 01 · Pengisian Saldo</p>
            <h3 className="text-base font-semibold text-slate-900">Top-Up Tunai & Virtual Account</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Wali santri menyetor uang tunai di loket keuangan saat menjenguk atau mentransfer ke nomor Virtual Account santri dari rumah. Saldo langsung bertambah dan bukti transaksi terkirim ke WhatsApp wali.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
            <p className="text-xs font-mono font-semibold text-emerald-700">Tahap 02 · Belanja di Kantin</p>
            <h3 className="text-base font-semibold text-slate-900">Scan Kartu QR & Verifikasi PIN</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Kasir memilih barang atau menginput total belanja lalu memindai QR kartu santri. Layar menampilkan foto santri, kecukupan saldo, dan sisa limit harian sebelum santri mengetik PIN pribadi.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2.5">
            <p className="text-xs font-mono font-semibold text-emerald-700">Tahap 03 · Kios & Settlement</p>
            <h3 className="text-base font-semibold text-slate-900">Cek Mutasi Mandiri & Pencairan</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Santri dapat memindai kartu di Kios Mandiri asrama untuk melihat sisa saldo dan 5 transaksi terakhir. Di akhir periode, Bendahara mencairkan omzet digital kantin sehingga saldo merchant kembali Rp 0.
            </p>
          </div>
        </div>
      </section>

      {/* FAQ Interaktif & Ringkasan TOS */}
      <section id="faq" className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-8 border-t border-slate-200">
        <div className="lg:col-span-7 space-y-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold text-slate-900">
              Pertanyaan Umum (FAQ)
            </h2>
            <p className="text-sm text-slate-600">
              Jawaban atas pertanyaan yang paling sering diajukan oleh wali santri, pengelola kantin, dan pengurus asrama.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaqIdx === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <span className="text-sm font-semibold text-slate-900">{item.q}</span>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-slate-600 leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Terms of Service (TOS) */}
        <div id="tos" className="lg:col-span-5 space-y-4">
          <div className="space-y-1">
            <h2 className="text-2xl font-bold text-slate-900">
              Ketentuan Layanan (TOS)
            </h2>
            <p className="text-sm text-slate-600">
              Aturan penggunaan kartu cashless dan pengelolaan dana di lingkungan {pesantrenSettings.schoolName}.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            {tosArticles.map((art) => (
              <div key={art.title} className="space-y-1">
                <h3 className="text-xs font-semibold text-slate-900">{art.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{art.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

interface HelpCenterModalProps {
  initialTab: 'guide' | 'faq' | 'tos' | 'privacy';
  pesantrenSettings?: PesantrenSettings;
  onClose: () => void;
}

export const HelpCenterModal: React.FC<HelpCenterModalProps> = ({
  initialTab,
  pesantrenSettings = DEFAULT_PESANTREN_SETTINGS,
  onClose,
}) => {
  const [tab, setTab] = useState<'guide' | 'faq' | 'tos' | 'privacy'>(initialTab);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const tosArticles = getTosArticles(pesantrenSettings.schoolName);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full p-6 space-y-5 my-8 max-h-[88vh] flex flex-col">
        <div className="flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2 text-slate-900">
            {tab === 'faq' ? (
              <HelpCircle className="w-5 h-5 text-emerald-700" />
            ) : tab === 'privacy' ? (
              <ShieldCheck className="w-5 h-5 text-emerald-700" />
            ) : (
              <FileText className="w-5 h-5 text-emerald-700" />
            )}
            <h3 className="text-lg font-semibold">Pusat Informasi, TOS & FAQ SantriPay</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
          {[
            { id: 'guide', label: 'Penjelasan Sistem' },
            { id: 'faq', label: 'FAQ' },
            { id: 'tos', label: 'Syarat & Ketentuan (TOS)' },
            { id: 'privacy', label: 'Kebijakan Privasi' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === item.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="overflow-y-auto pr-1 space-y-4 text-sm text-slate-600">
          {tab === 'guide' && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                <h4 className="font-semibold text-slate-900">1. Identitas & Keamanan Kartu Santri</h4>
                <p className="text-xs leading-relaxed">
                  Kartu fisik PVC memuat Nama, NIS, Foto, Kelas/Asrama, Nomor Kartu, serta QR Code terenkripsi (format token acak SNT-...). Setiap transaksi di kasir wajib diverifikasi dengan PIN 4–6 digit.
                </p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                <h4 className="font-semibold text-slate-900">2. Alur Top-Up & Limit Belanja Harian</h4>
                <p className="text-xs leading-relaxed">
                  Pengisian saldo dapat dilakukan secara tunai di loket Bendahara atau jarak jauh melalui Virtual Account di Portal Wali. Orang tua maupun Bendahara dapat mengatur batas maksimal jajan harian per santri atau per jenjang.
                </p>
              </div>
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5">
                <h4 className="font-semibold text-slate-900">3. Kios Mandiri & Pencairan Dana Kantin</h4>
                <p className="text-xs leading-relaxed">
                  Santri dapat mengecek sisa saldo dan 5 transaksi terakhir di layar Kios Mandiri asrama/kantin. Pada akhir hari atau pekan, Bendahara mencairkan saldo omzet unit usaha melalui menu Settlement agar saldo belum dicairkan kembali Rp 0.
                </p>
              </div>
            </div>
          )}

          {tab === 'faq' && (
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
              {FAQ_ITEMS.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(open ? null : idx)}
                      className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="text-xs font-semibold text-slate-900">{item.q}</span>
                      {open ? (
                        <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                      )}
                    </button>
                    {open && (
                      <p className="px-4 pb-3 text-xs text-slate-600 leading-relaxed">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'tos' && (
            <div className="space-y-3">
              {tosArticles.map((art) => (
                <div key={art.title} className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                  <h4 className="text-xs font-semibold text-slate-900">{art.title}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">{art.body}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'privacy' && (
            <div className="space-y-3 text-xs leading-relaxed">
              <p>
                Seluruh data identitas santri (NIS, foto, kelas/asrama), data wali santri, serta mutasi transaksi non-tunai dikelola secara internal oleh Bagian Keuangan {pesantrenSettings.schoolName}.
              </p>
              <p>
                Token QR pada kartu fisik dienkripsi dengan string acak tanpa menyimpan data saldo atau PIN mentah. PIN transaksi disimpan menggunakan hash satu arah dan hanya digunakan saat verifikasi pembayaran di kasir atau anjungan kios.
              </p>
              <p>
                Wali santri hanya dapat mengakses rincian transaksi putra/putri yang terdaftar atas email resminya sesuai kebijakan akses berbasis peran.
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 shrink-0">
          <button
            type="button"
            onClick={downloadUserGuide}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium rounded-lg hover:bg-emerald-100 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh Buku Panduan Lengkap (.md)
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 text-white text-xs font-medium rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
