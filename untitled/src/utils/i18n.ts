import type { LanguageCode } from '../types/device';

export const copy = {
  en: {
    brand: 'DeviceScope',
    telegramSend: 'tamanna mithila',
    telegramSending: 'Sending...',
    telegramSent: 'Device report sent to Telegram.',
    telegramMissingConfig:
      'Server environment variables TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID are not configured yet.',
  },
  bn: {
    brand: 'DeviceScope',
    telegramSend: 'Send',
    telegramSending: 'পাঠানো হচ্ছে...',
    telegramSent: 'ডিভাইস রিপোর্টটি সফলভাবে Telegram-এ পাঠানো হয়েছে।',
    telegramMissingConfig:
      'সার্ভারে TELEGRAM_BOT_TOKEN এবং TELEGRAM_CHAT_ID এখনো সেট করা হয়নি।',
  },
} as const;

export function getCopy(lang: LanguageCode) {
  return copy[lang];
}
