import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  QrCode,
  Share2,
  Smartphone,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { GameMode } from '../types/game';

export const SHARED_APP_URL =
  'https://ais-pre-mqpav7jam54illucilom2h-586693736255.europe-west2.run.app';

type UrlSource = 'current' | 'shared' | 'custom';

interface BuildShareUrlOptions {
  source: UrlSource;
  customUrl: string;
  includeNames: boolean;
  playerXName: string;
  playerOName: string;
  mode: GameMode;
}

export function isRestrictedPreviewUrl(url: string): boolean {
  return url.includes('ais-dev-') || url.includes('ais-pre-');
}

export function normalizeUrlInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function buildShareUrl({
  source,
  customUrl,
  includeNames,
  playerXName,
  playerOName,
  mode,
}: BuildShareUrlOptions): string {
  let rawBase =
    source === 'shared'
      ? SHARED_APP_URL
      : source === 'custom'
        ? normalizeUrlInput(customUrl) || SHARED_APP_URL
        : typeof window !== 'undefined'
          ? window.location.origin
          : SHARED_APP_URL;

  const base = rawBase.replace(/\/+$/, '');
  if (!includeNames) return base;

  const params = new URLSearchParams();
  if (playerXName.trim()) params.set('px', playerXName.trim());
  if (playerOName.trim()) params.set('po', playerOName.trim());
  params.set('mode', mode);
  return `${base}/?${params.toString()}`;
}

function downloadQrSvgAsPng(svgElement: SVGSVGElement | null, filename = 'tic-tac-toe-qr.png') {
  if (!svgElement) return;
  const serializer = new XMLSerializer();
  const svgString = serializer.serializeToString(svgElement);
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  const img = new Image();
  img.onload = () => {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, size, size);
      ctx.drawImage(img, 0, 0, size, size);
      const pngUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
    URL.revokeObjectURL(url);
  };
  img.src = url;
}

interface ShareQRContentProps {
  playerXName: string;
  playerOName: string;
  mode: GameMode;
  compact?: boolean;
  onExpandModal?: () => void;
}

export function ShareQRCard({
  playerXName,
  playerOName,
  mode,
  onExpandModal,
}: ShareQRContentProps) {
  const [urlSource, setUrlSource] = useState<UrlSource>('current');
  const [customUrl, setCustomUrl] = useState('');
  const [includeNames, setIncludeNames] = useState(true);
  const [copied, setCopied] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const shareUrl = useMemo(
    () =>
      buildShareUrl({
        source: urlSource,
        customUrl,
        includeNames,
        playerXName,
        playerOName,
        mode,
      }),
    [urlSource, customUrl, includeNames, playerXName, playerOName, mode]
  );

  const isPreviewRestricted = isRestrictedPreviewUrl(shareUrl);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || !navigator.share) return;
    try {
      await navigator.share({
        title: 'Tic-Tac-Toe Sheets Ledger',
        text: 'Scan or open this link to play Tic-Tac-Toe (X and O)!',
        url: shareUrl,
      });
    } catch {
      // User cancelled native share
    }
  };

  const supportsNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <section
      id="share"
      aria-label="Share game with QR code"
      className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-sm"
    >
      <div className="flex flex-col items-start gap-6 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          {/* Crisp scannable QR code frame */}
          <div className="shrink-0 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
            <QRCodeSVG
              ref={svgRef}
              value={shareUrl}
              size={152}
              level="M"
              marginSize={2}
              bgColor="#FFFFFF"
              fgColor="#0F172A"
              title="QR code to open Tic-Tac-Toe on your phone"
            />
          </div>

          <div className="min-w-0 max-w-xl">
            <div className="flex items-center gap-2 text-slate-900">
              <Smartphone className="h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold">
                Play on Phone &amp; Share QR Code
              </h2>
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Point your phone camera at this QR code to open the game in your mobile
              browser, or paste your published URL below.
            </p>

            {/* Controls: Link target & include names */}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setUrlSource('current')}
                  className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    urlSource === 'current'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Current URL
                </button>
                <button
                  type="button"
                  onClick={() => setUrlSource('shared')}
                  className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    urlSource === 'shared'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Shared Link
                </button>
                <button
                  type="button"
                  onClick={() => setUrlSource('custom')}
                  className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    urlSource === 'custom'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Custom URL
                </button>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={includeNames}
                  onChange={(e) => setIncludeNames(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>Include player names</span>
              </label>
            </div>

            {urlSource === 'custom' && (
              <div className="mt-3">
                <label htmlFor="custom-share-url" className="sr-only">
                  Published or custom app URL
                </label>
                <input
                  id="custom-share-url"
                  type="url"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="https://your-published-app-url..."
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
                />
              </div>
            )}

            <p className="mt-3 truncate rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700">
              {shareUrl}
            </p>

            {isPreviewRestricted && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2.5 text-xs leading-relaxed text-amber-950">
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                  aria-hidden="true"
                />
                <span>
                  This is a private AI Studio preview URL. Opening it on a phone without
                  publishing the app or signing into the same Google account will show a{' '}
                  <strong className="font-semibold">403</strong> error. Publish your app to
                  get a public link, then open that published link or paste it under Custom
                  URL.
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Share Action Buttons */}
        <div className="flex w-full flex-wrap items-center gap-2.5 md:w-auto md:flex-col md:items-stretch">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 whitespace-nowrap shrink-0"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{copied ? 'Link Copied' : 'Copy Game Link'}</span>
          </button>

          <button
            type="button"
            onClick={() => downloadQrSvgAsPng(svgRef.current)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download QR</span>
          </button>

          {supportsNativeShare && (
            <button
              type="button"
              onClick={handleNativeShare}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span>Share</span>
            </button>
          )}

          {onExpandModal && (
            <button
              type="button"
              onClick={onExpandModal}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-blue-600 whitespace-nowrap shrink-0"
            >
              <QrCode className="h-4 w-4" aria-hidden="true" />
              <span>Enlarge QR Code</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

interface ShareQRModalProps {
  open: boolean;
  playerXName: string;
  playerOName: string;
  mode: GameMode;
  onClose: () => void;
}

export function ShareQRModal({
  open,
  playerXName,
  playerOName,
  mode,
  onClose,
}: ShareQRModalProps) {
  const [urlSource, setUrlSource] = useState<UrlSource>('current');
  const [customUrl, setCustomUrl] = useState('');
  const [includeNames, setIncludeNames] = useState(true);
  const [copied, setCopied] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const shareUrl = useMemo(
    () =>
      buildShareUrl({
        source: urlSource,
        customUrl,
        includeNames,
        playerXName,
        playerOName,
        mode,
      }),
    [urlSource, customUrl, includeNames, playerXName, playerOName, mode]
  );

  const isPreviewRestricted = isRestrictedPreviewUrl(shareUrl);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="qr-modal-title"
              className="font-display text-xl font-bold text-slate-900"
            >
              Scan to Play on Phone
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Open your phone camera and scan this QR code to launch the game.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR share dialog"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 flex justify-center rounded-xl border border-slate-200 bg-slate-50 p-5">
          <div className="rounded-xl bg-white p-3 shadow-xs">
            <QRCodeSVG
              ref={svgRef}
              value={shareUrl}
              size={220}
              level="M"
              marginSize={2}
              bgColor="#FFFFFF"
              fgColor="#0F172A"
              title="QR code to share Tic-Tac-Toe game"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setUrlSource('current')}
              className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                urlSource === 'current'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Current URL
            </button>
            <button
              type="button"
              onClick={() => setUrlSource('shared')}
              className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                urlSource === 'shared'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Shared
            </button>
            <button
              type="button"
              onClick={() => setUrlSource('custom')}
              className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                urlSource === 'custom'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Custom
            </button>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={includeNames}
              onChange={(e) => setIncludeNames(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            <span>Include names</span>
          </label>
        </div>

        {urlSource === 'custom' && (
          <input
            type="url"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="https://your-published-app-url..."
            aria-label="Custom app URL"
            className="mt-3 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
          />
        )}

        <p className="mt-3 truncate rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700">
          {shareUrl}
        </p>

        {isPreviewRestricted && (
          <p className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-[11px] leading-relaxed text-amber-950">
            Private preview links return a 403 on phones until the app is published or the
            phone is signed into your Google account. Publish the app for a public QR link.
          </p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{copied ? 'Copied' : 'Copy Link'}</span>
          </button>
          <button
            type="button"
            onClick={() => downloadQrSvgAsPng(svgRef.current)}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Save PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
}
