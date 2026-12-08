import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, ImageUp, Keyboard, X } from 'lucide-react';

interface BarcodeScannerModalProps {
  lockedRollNumber?: string;
  scansToday: number;
  submitting: boolean;
  onClose: () => void;
  onVerifyRoll: (rollValue: string) => Promise<void>;
}

export function BarcodeScannerModal({
  lockedRollNumber,
  scansToday,
  submitting,
  onClose,
  onVerifyRoll,
}: BarcodeScannerModalProps) {
  const [mode, setMode] = useState<'camera' | 'image' | 'manual'>('camera');
  const [rollValue, setRollValue] = useState(lockedRollNumber || '');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [detectedText, setDetectedText] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const readerElementId = 'studysnap-barcode-reader';

  const stopCamera = async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
        instance.clear();
      } catch {
        // ignore teardown errors
      }
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (mode !== 'camera') {
      void stopCamera();
      return;
    }

    let mounted = true;
    const startScanner = async () => {
      setCameraError(null);
      try {
        const scanner = new Html5Qrcode(readerElementId);
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 260, height: 140 } },
          async (decodedText) => {
            if (!mounted) return;
            const cleaned = decodedText.trim().toUpperCase();
            setDetectedText(cleaned);
            setRollValue(cleaned);
            await stopCamera();
          },
          () => {
            // frame scan miss is normal
          },
        );
        if (mounted) setCameraActive(true);
      } catch (err) {
        if (!mounted) return;
        setCameraError(
          err instanceof Error
            ? `Camera unavailable (${err.message}). You can scan an ID photo or enter your roll number manually.`
            : 'Camera permission unavailable. Use ID Photo Scan or Manual Entry.',
        );
      }
    };

    void startScanner();
    return () => {
      mounted = false;
      void stopCamera();
    };
  }, [mode]);

  const handleImageScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);
    try {
      const scanner = new Html5Qrcode('studysnap-file-barcode-reader');
      const decoded = await scanner.scanFile(file, false);
      const cleaned = decoded.trim().toUpperCase();
      setDetectedText(cleaned);
      setRollValue(cleaned);
      scanner.clear();
    } catch {
      setCameraError('No barcode or QR code detected in that image. Try a sharper photo or enter your roll number.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rollValue.trim()) return;
    await stopCamera();
    await onVerifyRoll(rollValue);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#0B192C] dark:text-white">
              Campus ID Barcode Scanner
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Scans today: {scansToday}/2 · Up to 10 StudyTokens/day
            </p>
          </div>
          <button
            type="button"
            onClick={async () => {
              await stopCamera();
              onClose();
            }}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md cursor-pointer"
            aria-label="Close scanner"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-lg">
          <button
            type="button"
            onClick={() => setMode('camera')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              mode === 'camera' ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            Live Camera
          </button>
          <button
            type="button"
            onClick={() => setMode('image')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              mode === 'image' ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <ImageUp className="w-3.5 h-3.5" />
            Scan Photo
          </button>
          <button
            type="button"
            onClick={() => setMode('manual')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              mode === 'manual' ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" />
            Manual ID
          </button>
        </div>

        {mode === 'camera' && (
          <div className="space-y-2">
            <div
              id={readerElementId}
              className="w-full min-h-[220px] rounded-lg overflow-hidden bg-slate-950 border border-slate-200 dark:border-slate-800"
            />
            {cameraActive && (
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center">
                Align your college ID card barcode inside the frame.
              </p>
            )}
          </div>
        )}

        {mode === 'image' && (
          <div className="space-y-3">
            <div id="studysnap-file-barcode-reader" className="hidden" />
            <label className="block border border-dashed border-slate-300 dark:border-slate-700 rounded-lg p-6 text-center hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer">
              <ImageUp className="w-6 h-6 text-teal-700 dark:text-teal-400 mx-auto mb-2" />
              <span className="text-sm font-medium text-slate-800 dark:text-slate-100 block">
                Upload a photo of your Campus ID barcode
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">PNG, JPG, or WebP</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageScan}
                className="hidden"
              />
            </label>
          </div>
        )}

        {cameraError && (
          <p className="text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded-lg p-3">
            {cameraError}
          </p>
        )}

        {detectedText && (
          <p className="text-xs text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 rounded-lg p-3 font-mono">
            Barcode detected: {detectedText}
          </p>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
              Verified Roll Number / Barcode Value
            </label>
            <input
              type="text"
              value={rollValue}
              onChange={(e) => setRollValue(e.target.value)}
              placeholder="e.g., 23CS1048"
              required
              maxLength={40}
              className="w-full px-3.5 py-2 text-sm font-mono bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            {lockedRollNumber && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Locked to account ID: <span className="font-mono">{lockedRollNumber}</span>
              </p>
            )}
          </div>

          <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1 p-3 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
            <p>• First scan awards +5 StudyTokens and permanently binds your roll number.</p>
            <p>• Minimum 3-hour gap between scans (3–6h: +2.5 tokens · 6h+: +5 tokens).</p>
          </div>

          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={async () => {
                await stopCamera();
                onClose();
              }}
              className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || scansToday >= 2 || rollValue.trim().length < 4}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer"
            >
              {submitting ? 'Verifying...' : scansToday >= 2 ? 'Daily Limit Reached' : 'Claim Scan Reward'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
