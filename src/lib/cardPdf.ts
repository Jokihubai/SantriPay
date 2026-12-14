import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import { formatIDR } from './crypto.ts';
import {
  DEFAULT_PESANTREN_SETTINGS,
  type PesantrenSettings,
  type SantriCard,
  type SantriProfile,
} from '../types.ts';

const CARD_W = 85.6;
const CARD_H = 54;
const GAP_X = 8;
const PAGE_W = 210;
const START_X = (PAGE_W - (CARD_W * 2 + GAP_X)) / 2;

async function loadImageAsDataUrl(url?: string): Promise<string | null> {
  if (!url) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const w = 180;
        const h = 220;
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
        const drawW = img.naturalWidth * scale;
        const drawH = img.naturalHeight * scale;
        const offsetX = (w - drawW) / 2;
        const offsetY = (h - drawH) / 2;
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

async function drawSantriCardPair(
  pdf: jsPDF,
  santri: SantriProfile,
  card: SantriCard | undefined,
  settings: PesantrenSettings,
  y: number
) {
  const frontX = START_X;
  const backX = START_X + CARD_W + GAP_X;

  const [photoDataUrl, qrDataUrl] = await Promise.all([
    loadImageAsDataUrl(santri.photoUrl),
    QRCode.toDataURL(santri.activeQrToken, {
      width: 320,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    }),
  ]);

  // Dashed cut guides around both CR80 faces
  pdf.setDrawColor(148, 163, 184);
  pdf.setLineWidth(0.25);
  pdf.setLineDashPattern([1.5, 1.5], 0);
  pdf.roundedRect(frontX - 0.8, y - 0.8, CARD_W + 1.6, CARD_H + 1.6, 3.2, 3.2, 'S');
  pdf.roundedRect(backX - 0.8, y - 0.8, CARD_W + 1.6, CARD_H + 1.6, 3.2, 3.2, 'S');
  pdf.setLineDashPattern([], 0);

  // ================= FRONT FACE =================
  pdf.setFillColor(6, 78, 59);
  pdf.roundedRect(frontX, y, CARD_W, CARD_H, 3, 3, 'F');

  // Subtle dark footer band
  pdf.setFillColor(2, 44, 34);
  pdf.rect(frontX, y + CARD_H - 9, CARD_W, 9, 'F');

  // Top Header: School Name + Card Number
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(6.8);
  pdf.setTextColor(167, 243, 208);
  const schoolLines = pdf.splitTextToSize(settings.schoolName, 54) as string[];
  pdf.text(schoolLines.slice(0, 2), frontX + 4.5, y + 5.2);

  pdf.setFont('courier', 'normal');
  pdf.setFontSize(6.8);
  pdf.setTextColor(167, 243, 208);
  pdf.text(card?.cardNumber || 'SP-ACTIVE', frontX + CARD_W - 4.5, y + 5.2, { align: 'right' });

  const subY = schoolLines.length > 1 ? y + 10.6 : y + 8.6;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(255, 255, 255);
  pdf.text('Kartu Santri Cashless', frontX + 4.5, subY);

  // Photo box
  const photoX = frontX + 4.5;
  const photoY = y + 14.5;
  const photoW = 18;
  const photoH = 22.5;
  if (photoDataUrl) {
    pdf.addImage(photoDataUrl, 'JPEG', photoX, photoY, photoW, photoH);
    pdf.setDrawColor(255, 255, 255);
    pdf.setLineWidth(0.35);
    pdf.rect(photoX, photoY, photoW, photoH, 'S');
  } else {
    pdf.setFillColor(241, 245, 249);
    pdf.roundedRect(photoX, photoY, photoW, photoH, 1.5, 1.5, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11);
    pdf.setTextColor(51, 65, 85);
    pdf.text(santri.fullName.slice(0, 2).toUpperCase(), photoX + photoW / 2, photoY + 13, {
      align: 'center',
    });
  }

  // Student Details
  const infoX = photoX + photoW + 4;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10.5);
  pdf.setTextColor(255, 255, 255);
  const nameLines = pdf.splitTextToSize(santri.fullName, 54) as string[];
  pdf.text(nameLines.slice(0, 2), infoX, photoY + 5);

  const nisY = nameLines.length > 1 ? photoY + 13.5 : photoY + 10.5;
  pdf.setFont('courier', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(209, 250, 229);
  pdf.text(`NIS: ${santri.nis}`, infoX, nisY);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.6);
  pdf.setTextColor(167, 243, 208);
  const classLines = pdf.splitTextToSize(santri.classRoom, 54) as string[];
  pdf.text(classLines.slice(0, 2), infoX, nisY + 4.4);

  // Bottom bar
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.4);
  pdf.setTextColor(236, 253, 245);
  pdf.text(santri.gender === 'putra' ? 'Asrama Putra' : 'Asrama Putri', frontX + 4.5, y + CARD_H - 3.3);
  pdf.setFont('courier', 'normal');
  pdf.text(`VA: ${santri.vaNumber}`, frontX + CARD_W - 4.5, y + CARD_H - 3.3, { align: 'right' });

  // ================= BACK FACE =================
  pdf.setFillColor(255, 255, 255);
  pdf.setDrawColor(203, 213, 225);
  pdf.setLineWidth(0.35);
  pdf.roundedRect(backX, y, CARD_W, CARD_H, 3, 3, 'FD');

  // Top labels
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7);
  pdf.setTextColor(100, 116, 139);
  pdf.text('TOKEN QR TERENKRIPSI', backX + 4.5, y + 6);

  pdf.setFont('courier', 'bold');
  pdf.setFontSize(7);
  pdf.setTextColor(
    card?.isActive === false ? 185 : 4,
    card?.isActive === false ? 28 : 120,
    card?.isActive === false ? 28 : 87
  );
  pdf.text(card?.isActive === false ? 'NONAKTIF' : 'AKTIF', backX + CARD_W - 4.5, y + 6, {
    align: 'right',
  });

  // QR Image
  const qrSize = 27;
  const qrX = backX + 4.5;
  const qrY = y + 10.5;
  pdf.setDrawColor(226, 232, 240);
  pdf.setLineWidth(0.3);
  pdf.roundedRect(qrX - 0.8, qrY - 0.8, qrSize + 1.6, qrSize + 1.6, 1.5, 1.5, 'S');
  pdf.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);

  // Back side security info
  const backInfoX = qrX + qrSize + 4.5;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.8);
  pdf.setTextColor(30, 41, 59);
  const pinHintLines = pdf.splitTextToSize(
    `Wajib PIN ${santri.pinLength} Digit saat Transaksi`,
    45
  ) as string[];
  pdf.text(pinHintLines, backInfoX, qrY + 4.5);

  pdf.setFont('courier', 'normal');
  pdf.setFontSize(6.6);
  pdf.setTextColor(100, 116, 139);
  const tokenLines = pdf.splitTextToSize(santri.activeQrToken, 44) as string[];
  pdf.text(tokenLines.slice(0, 3), backInfoX, qrY + 12.5);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.2);
  pdf.setTextColor(71, 85, 105);
  pdf.text('Limit Harian:', backInfoX, qrY + 23.5);
  pdf.setFont('courier', 'bold');
  pdf.setTextColor(15, 23, 42);
  pdf.text(formatIDR(santri.dailyLimit), backInfoX, qrY + 27.2);

  // Footer note
  pdf.setDrawColor(241, 245, 249);
  pdf.line(backX + 4.5, y + CARD_H - 9.5, backX + CARD_W - 4.5, y + CARD_H - 9.5);
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6.2);
  pdf.setTextColor(100, 116, 139);
  const noteText = `Jika ditemukan, kembalikan ke Bendahara ${settings.schoolName} (${settings.phone}).`;
  const noteLines = pdf.splitTextToSize(noteText, CARD_W - 9) as string[];
  pdf.text(noteLines.slice(0, 2), backX + 4.5, y + CARD_H - 6.2);
}

function drawPageHeader(pdf: jsPDF, settings: PesantrenSettings, subtitle: string) {
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(11);
  pdf.setTextColor(15, 23, 42);
  pdf.text(settings.schoolName, START_X, 14);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8.5);
  pdf.setTextColor(71, 85, 105);
  pdf.text(subtitle, START_X, 19);

  pdf.setDrawColor(226, 232, 240);
  pdf.setLineWidth(0.3);
  pdf.line(START_X, 22, PAGE_W - START_X, 22);
}

export async function exportSingleSantriCardPdf(
  santri: SantriProfile,
  card: SantriCard | undefined,
  settings: PesantrenSettings = DEFAULT_PESANTREN_SETTINGS
): Promise<void> {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  drawPageHeader(
    pdf,
    settings,
    `Lembar Cetak Kartu PVC SantriPay (Ukuran Standar CR80: 85.6 × 54 mm) — ${santri.fullName} (NIS ${santri.nis})`
  );

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(100, 116, 139);
  pdf.text('SISI DEPAN KARTU', START_X, 28);
  pdf.text('SISI BELAKANG (QR TERENKRIPSI)', START_X + CARD_W + GAP_X, 28);

  await drawSantriCardPair(pdf, santri, card, settings, 31);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    'Petunjuk Cetak: Cetak pada skala 100% (Actual Size), potong mengikuti garis putus-putus, lalu laminating/tempel pada kartu PVC.',
    START_X,
    93
  );

  const safeName = santri.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  pdf.save(`kartu-santri-${santri.nis}-${safeName}.pdf`);
}

export async function exportBulkSantriCardsPdf(
  santriList: SantriProfile[],
  cards: SantriCard[],
  settings: PesantrenSettings = DEFAULT_PESANTREN_SETTINGS
): Promise<void> {
  if (santriList.length === 0) {
    throw new Error('Tidak ada data santri untuk dicetak ke PDF.');
  }
  const cardById = new Map(cards.map((c) => [c.id, c]));
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const perPage = 4;
  for (let i = 0; i < santriList.length; i++) {
    const slot = i % perPage;
    if (i > 0 && slot === 0) {
      pdf.addPage();
    }
    if (slot === 0) {
      const pageNum = Math.floor(i / perPage) + 1;
      const totalPages = Math.ceil(santriList.length / perPage);
      drawPageHeader(
        pdf,
        settings,
        `Cetak Massal Kartu PVC SantriPay (${santriList.length} Santri) — Halaman ${pageNum}/${totalPages}`
      );
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.5);
      pdf.setTextColor(100, 116, 139);
      pdf.text('SISI DEPAN', START_X, 27);
      pdf.text('SISI BELAKANG (QR)', START_X + CARD_W + GAP_X, 27);
    }

    const y = 30 + slot * (CARD_H + 10);
    const s = santriList[i];
    await drawSantriCardPair(pdf, s, cardById.get(s.activeCardId), settings, y);
  }

  pdf.save(`kartu-santripay-massal-${santriList.length}-santri.pdf`);
}
