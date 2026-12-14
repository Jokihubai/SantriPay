import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeViewProps {
  value: string;
  size?: number;
  className?: string;
}

export const QrCodeView: React.FC<QrCodeViewProps> = ({ value, size = 140, className = '' }) => {
  const [svgHtml, setSvgHtml] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setSvgHtml(url);
      })
      .catch((err) => {
        console.error('QR generation error:', err);
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!svgHtml) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`bg-slate-100 animate-pulse rounded border border-slate-200 flex items-center justify-center text-xs text-slate-400 ${className}`}
      >
        QR
      </div>
    );
  }

  return (
    <img
      src={svgHtml}
      alt={`Kode QR ${value}`}
      width={size}
      height={size}
      className={`rounded bg-white ${className}`}
      referrerPolicy="no-referrer"
    />
  );
};
