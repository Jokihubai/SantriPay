import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CameraOff, QrCode, Search } from 'lucide-react';
import type { SantriProfile } from '../types.ts';

interface QrCameraScannerProps {
  onScanToken: (token: string) => void;
  santriList: SantriProfile[];
  title?: string;
  subtitle?: string;
}

export const QrCameraScanner: React.FC<QrCameraScannerProps> = ({
  onScanToken,
  santriList,
  title = 'Pindai Kartu Santri',
  subtitle = 'Gunakan kamera, 2D barcode scanner, atau tap kartu simulasi.',
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const lastScannedRef = useRef<{ token: string; ts: number }>({ token: '', ts: 0 });

  useEffect(() => {
    if (!cameraActive) return;
    let stream: MediaStream | null = null;
    let rafId = 0;
    let cancelled = false;

    const startCamera = async () => {
      try {
        setCameraError(null);
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const tick = () => {
          if (cancelled) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (ctx) {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(imageData.data, imageData.width, imageData.height, {
                inversionAttempts: 'dontInvert',
              });
              if (code?.data) {
                const now = Date.now();
                if (
                  code.data !== lastScannedRef.current.token ||
                  now - lastScannedRef.current.ts > 2000
                ) {
                  lastScannedRef.current = { token: code.data, ts: now };
                  setCameraActive(false);
                  onScanToken(code.data.trim());
                  return;
                }
              }
            }
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Kamera tidak tersedia atau izin kamera ditolak.';
        setCameraError(msg);
        setCameraActive(false);
      }
    };

    void startCamera();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [cameraActive, onScanToken]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    onScanToken(manualInput.trim());
    setManualInput('');
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <p className="text-sm text-slate-500">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setCameraActive((prev) => !prev)}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            cameraActive
              ? 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
              : 'bg-emerald-700 text-white hover:bg-emerald-800'
          }`}
        >
          {cameraActive ? <CameraOff className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
          {cameraActive ? 'Matikan Kamera' : 'Buka Kamera QR'}
        </button>
      </div>

      {cameraError && (
        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800">
          Kamera tidak aktif ({cameraError}). Gunakan input 2D Scanner atau pilih kartu santri di bawah.
        </div>
      )}

      {cameraActive && (
        <div className="relative overflow-hidden rounded-lg bg-slate-950 aspect-video max-h-64 flex items-center justify-center border border-slate-800">
          <video
            ref={videoRef}
            className="w-full h-full object-cover"
            playsInline
            muted
          />
          <canvas ref={canvasRef} className="hidden" />
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="w-44 h-44 border-2 border-emerald-400 rounded-lg shadow-sm" />
          </div>
        </div>
      )}

      <form onSubmit={handleManualSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="Tempel / scan token QR terenkripsi (misal: SNT-...)"
            className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:bg-white"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2.5 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Verifikasi Token
        </button>
      </form>

      {santriList.length > 0 && (
        <div className="pt-2 border-t border-slate-100">
          <p className="text-xs font-medium text-slate-500 mb-2">
            Simulasi Tap Kartu Fisik Santri (Uji Coba Cepat):
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {santriList.slice(0, 6).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onScanToken(s.activeQrToken)}
                className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-200 hover:border-emerald-600 hover:bg-emerald-50/40 text-left transition-colors cursor-pointer group"
              >
                <div className="w-9 h-9 rounded-lg bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                  {s.photoUrl ? (
                    <img
                      src={s.photoUrl}
                      alt={s.fullName}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs font-semibold text-slate-500">
                      {s.fullName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900 truncate group-hover:text-emerald-800">
                    {s.fullName}
                  </p>
                  <p className="text-xs text-slate-500 font-mono truncate">
                    NIS {s.nis} · {s.activeQrToken.slice(0, 12)}...
                  </p>
                </div>
                <QrCode className="w-4 h-4 text-slate-400 group-hover:text-emerald-700 shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
