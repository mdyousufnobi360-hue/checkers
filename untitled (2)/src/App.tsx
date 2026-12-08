import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import type { DeviceInfo, LanguageCode } from './types/device';
import { detectDeviceAsync, detectDeviceSync } from './utils/deviceDetection';
import { getCopy } from './utils/i18n';

const FEATURED_IMAGE_PATH = '/assets/og-preview.jpg';

export default function App() {
  const lang: LanguageCode = 'en';
  const t = getCopy(lang);

  const [device, setDevice] = useState<DeviceInfo>(() => detectDeviceSync());
  const [imageError, setImageError] = useState(false);
  const [telegramConfigured, setTelegramConfigured] = useState<boolean | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void detectDeviceAsync().then((enriched) => {
      if (!cancelled) {
        setDevice(enriched);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/telegram/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { configured?: boolean } | null) => {
        if (!cancelled && data && typeof data.configured === 'boolean') {
          setTelegramConfigured(data.configured);
        }
      })
      .catch(() => {
        if (!cancelled) setTelegramConfigured(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSendTelegram = async () => {
    if (sending) return;
    setSending(true);
    setSendError(null);

    try {
      const response = await fetch('/api/telegram/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consentConfirmed: true,
          device: {
            mobileBrand: device.mobileBrand,
            mobileModel: device.mobileModel,
            deviceType: device.deviceType,
            operatingSystem: device.operatingSystem,
            osVersion: device.osVersion,
            browserName: device.browserName,
            browserVersion: device.browserVersion,
            screenResolution: device.screenResolution,
            deviceLanguage: device.deviceLanguage,
            timeZone: device.timeZone,
          },
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setSendError(data.error || 'Failed to send report.');
        return;
      }
    } catch {
      setSendError('Network error while sending.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 flex flex-col">
      <main className="flex-1 max-w-5xl w-full mx-auto px-3 py-3 sm:px-6 sm:py-8 flex flex-col items-center justify-center">
        <section className="max-w-md w-full max-h-[calc(100dvh-1.5rem)] sm:max-h-[calc(100dvh-4rem)] flex flex-col bg-white border border-slate-200/90 rounded-2xl shadow-sm overflow-hidden">
          <div className="min-h-0 flex-1 w-full bg-[#f5ecd8] flex items-center justify-center overflow-hidden">
            {imageError ? (
              <div className="w-full aspect-[3/4] max-h-[calc(100dvh-11.5rem)] flex flex-col items-center justify-center gap-2 text-slate-400 p-6">
                <ImageOff className="w-8 h-8" />
                <span className="text-xs">Image unavailable</span>
              </div>
            ) : (
              <img
                src={FEATURED_IMAGE_PATH}
                alt="Promotional fashion banner"
                width={900}
                height={1200}
                loading="eager"
                decoding="async"
                fetchPriority="high"
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="w-full h-auto max-h-[calc(100dvh-11.5rem)] sm:max-h-[calc(100dvh-14rem)] object-contain block"
              />
            )}
          </div>

          <div className="shrink-0 p-3.5 sm:p-5 space-y-2.5 sm:space-y-3 border-t border-slate-100 bg-white">
            {telegramConfigured === false && (
              <div className="bg-amber-50 border border-amber-200 text-amber-800 px-3 py-2 rounded-lg text-[11px] sm:text-xs">
                {t.telegramMissingConfig}
              </div>
            )}

            <button
              type="button"
              disabled={sending}
              onClick={() => void handleSendTelegram()}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:py-3 text-sm font-semibold bg-sky-600 hover:bg-sky-500 disabled:opacity-85 text-white rounded-xl transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
            >
              {t.telegramSend}
            </button>

            <p className="text-[11px] sm:text-xs text-slate-500 text-center leading-snug sm:leading-relaxed">
              ১২.১২ মেগা ক্যাম্পেইন উপলক্ষে ব্ল্যাক অ্যান্ড হোয়াইট নিয়ে এলো বছরের সবচেয়ে বড় ধামাকা—সব পণ্যে ফ্ল্যাট ৭১% ছাড়!
অফারটি সীমিত সময়ের জন্য। তাই দেরি না করে আপনার পছন্দের ফ্যাশন আইটেমটি দ্রুত অর্ডার করে ফেলুন।
            </p>

            {sendError && (
              <div
                role="status"
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-sm bg-rose-50 border border-rose-200 text-rose-700"
              >
                <span>{sendError}</span>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
