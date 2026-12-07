import { useEffect, useState } from 'react';
import { CheckCircle2, ImageOff, Send } from 'lucide-react';
import type { DeviceInfo, LanguageCode } from './types/device';
import { detectDeviceAsync, detectDeviceSync } from './utils/deviceDetection';
import { getCopy } from './utils/i18n';

const FEATURED_IMAGE_PATH = '/assets/banner.png';

export default function App() {
  const lang: LanguageCode = 'en';
  const t = getCopy(lang);

  const [device, setDevice] = useState<DeviceInfo>(() => detectDeviceSync());
  const [imageError, setImageError] = useState(false);
  const [telegramConfigured, setTelegramConfigured] = useState<boolean | null>(null);
  const [sending, setSending] = useState(false);
  const [sendStatus, setSendStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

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
    setSendStatus(null);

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
        setSendStatus({
          type: 'error',
          text: data.error || 'Failed to send report to Telegram.',
        });
        return;
      }

      setSendStatus({ type: 'success', text: t.telegramSent });
    } catch {
      setSendStatus({
        type: 'error',
        text: 'Network error while sending report to Telegram.',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F19] text-slate-100 flex flex-col">
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col items-center justify-center">
        <section className="max-w-xl w-full bg-[#111827] border border-slate-800/90 rounded-xl overflow-hidden">
          <div className="w-full bg-[#0D1322]">
            {imageError ? (
              <div className="aspect-[6/5] w-full flex flex-col items-center justify-center gap-2 text-slate-500 p-6">
                <ImageOff className="w-8 h-8" />
                <span className="text-xs">Image unavailable</span>
              </div>
            ) : (
              <img
                src={FEATURED_IMAGE_PATH}
                alt="Sunset shoreline banner"
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="w-full h-auto object-cover block"
              />
            )}
          </div>

          <div className="p-4 sm:p-5 space-y-3 border-t border-slate-800/80">
            {telegramConfigured === false && (
              <div className="bg-amber-950/30 border border-amber-900/60 text-amber-200 px-3.5 py-2.5 rounded-lg text-xs">
                {t.telegramMissingConfig}
              </div>
            )}

            <button
              type="button"
              disabled={sending}
              onClick={() => void handleSendTelegram()}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
              {sending ? t.telegramSending : t.telegramSend}
            </button>

            <p className="text-xs text-slate-400 text-center leading-relaxed">
              connect tamanna With Facebook
            </p>

            {sendStatus && (
              <div
                role="status"
                className={`flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-sm ${
                  sendStatus.type === 'success'
                    ? 'bg-emerald-950/50 border border-emerald-900/70 text-emerald-300'
                    : 'bg-rose-950/50 border border-rose-900/70 text-rose-200'
                }`}
              >
                {sendStatus.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                <span>{sendStatus.text}</span>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
