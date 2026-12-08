import type { DeviceInfo } from '../types/device';

export const NOT_AVAILABLE = 'Not Available';

interface NavigatorUABrandVersion {
  brand: string;
  version: string;
}

interface HighEntropyValues {
  brands?: NavigatorUABrandVersion[];
  fullVersionList?: NavigatorUABrandVersion[];
  mobile?: boolean;
  model?: string;
  platform?: string;
  platformVersion?: string;
  uaFullVersion?: string;
}

interface NavigatorUAData {
  brands?: NavigatorUABrandVersion[];
  mobile?: boolean;
  platform?: string;
  getHighEntropyValues?: (hints: string[]) => Promise<HighEntropyValues>;
}

interface ExtendedNavigator extends Navigator {
  userAgentData?: NavigatorUAData;
  brave?: { isBrave?: () => Promise<boolean> };
}

function inferBrandFromModel(model: string, ua: string): string {
  const combined = `${model} ${ua}`.trim();
  if (!combined) return NOT_AVAILABLE;

  if (/iphone|ipad|ipod/i.test(combined)) return 'Apple';
  if (/\bsm-[a-z0-9]+|samsung|galaxy/i.test(combined)) return 'Samsung';
  if (/\bpixel\b/i.test(combined)) return 'Google';
  if (/\bredmi\b|\bpoco\b|\bmi\s?\d|xiaomi|\b2[1-5]\d{5}[a-z0-9]*\b|\bm2\d{3}[a-z0-9]*\b/i.test(combined)) return 'Xiaomi';
  if (/\boneplus\b|\b(kb|le|ne|cph2\d{3}|in20\d{2}|hd19\d{2}|gm19\d{2})\b/i.test(combined)) {
    if (/\boneplus\b|\b(kb|le|in20|hd19|gm19)\b/i.test(combined)) return 'OnePlus';
  }
  if (/\boppo\b|\bcph\d{4}\b|\breno\b|\bfind\s?x\b/i.test(combined)) return 'Oppo';
  if (/\brealme\b|\brmx\d{4}\b/i.test(combined)) return 'Realme';
  if (/\bvivo\b|\bv2\d{3}[a-z]?\b|\biqoo\b/i.test(combined)) return 'Vivo';
  if (/\bhuawei\b|\bhonor\b|\b(ele|vog|lya|mar|ane|stk|jkm)-[a-z0-9]+\b/i.test(combined)) return 'Huawei';
  if (/\bmotorola\b|\bmoto\s?[a-z0-9]+|\bxt\d{4}\b/i.test(combined)) return 'Motorola';
  if (/\bnokia\b|\bta-\d{4}\b/i.test(combined)) return 'Nokia';
  if (/\bsony\b|\bxperia\b|\bxq-[a-z0-9]+\b/i.test(combined)) return 'Sony';
  if (/\basus\b|\brog\s?phone|\bzenfone\b/i.test(combined)) return 'ASUS';
  if (/\blenovo\b/i.test(combined)) return 'Lenovo';
  if (/\bnothing\b|\ba0\d{2}\b/i.test(combined)) return 'Nothing';
  if (/\btecno\b|\binfinix\b|\bitel\b/i.test(combined)) {
    if (/tecno/i.test(combined)) return 'Tecno';
    if (/infinix/i.test(combined)) return 'Infinix';
    return 'itel';
  }
  if (/\blg[-_]/i.test(combined)) return 'LG';
  if (/\bmacintosh\b|\bmac os\b/i.test(ua)) return 'Apple';

  return NOT_AVAILABLE;
}

function parseModelFromUserAgent(ua: string): string {
  if (/iphone/i.test(ua)) return 'iPhone';
  if (/ipad/i.test(ua)) return 'iPad';
  if (/ipod/i.test(ua)) return 'iPod Touch';

  // Typical Android UA: Mozilla/5.0 (Linux; Android 14; SM-S918B Build/...)
  const androidMatch = ua.match(/Android\s[^;)]+;\s*([^;)]+?)(?:\s+Build\/|\))/i);
  if (androidMatch?.[1]) {
    const raw = androidMatch[1].trim();
    if (raw && !/^wv$/i.test(raw) && !/^K$/i.test(raw) && !/^linux$/i.test(raw)) {
      return raw;
    }
  }

  return NOT_AVAILABLE;
}

function detectDeviceType(ua: string, isMobileHint?: boolean): string {
  if (/smart-tv|smarttv|googletv|appletv|hbbtv|pov_tv|netcast|webos|tizen/i.test(ua)) {
    return 'Smart TV';
  }
  const isIPadOS =
    typeof navigator !== 'undefined' &&
    /macintosh/i.test(ua) &&
    typeof navigator.maxTouchPoints === 'number' &&
    navigator.maxTouchPoints > 1;
  if (/ipad|tablet|playbook|silk/i.test(ua) || isIPadOS) {
    return 'Tablet';
  }
  if (/android/i.test(ua) && !/mobile/i.test(ua)) {
    return 'Tablet';
  }
  if (isMobileHint === true || /mobi|iphone|ipod|android.*mobile|windows phone|blackberry/i.test(ua)) {
    return 'Smartphone';
  }
  if (ua) {
    return 'Desktop';
  }
  return NOT_AVAILABLE;
}

function detectOS(ua: string, uaData?: HighEntropyValues | NavigatorUAData): { os: string; osVersion: string } {
  const platformHint = uaData?.platform?.toLowerCase() || '';
  const platformVersionHint = 'platformVersion' in (uaData || {}) ? (uaData as HighEntropyValues).platformVersion : undefined;

  // iPadOS masquerading as Mac
  const isIPadOS =
    typeof navigator !== 'undefined' &&
    /macintosh/i.test(ua) &&
    typeof navigator.maxTouchPoints === 'number' &&
    navigator.maxTouchPoints > 1;

  if (isIPadOS) {
    const verMatch = ua.match(/Version\/([\d._]+)/i);
    return { os: 'iPadOS', osVersion: verMatch?.[1] || NOT_AVAILABLE };
  }

  if (/iphone|ipad|ipod/i.test(ua) || platformHint === 'ios') {
    const match = ua.match(/OS\s([\d_]+)/i);
    return {
      os: /ipad/i.test(ua) ? 'iPadOS' : 'iOS',
      osVersion: match?.[1] ? match[1].replace(/_/g, '.') : platformVersionHint || NOT_AVAILABLE,
    };
  }

  if (/android/i.test(ua) || platformHint === 'android') {
    const match = ua.match(/Android\s([\d.]+)/i);
    const ver = platformVersionHint && platformVersionHint !== '' ? platformVersionHint : match?.[1];
    return {
      os: 'Android',
      osVersion: ver || NOT_AVAILABLE,
    };
  }

  if (/windows/i.test(ua) || platformHint === 'windows') {
    if (platformVersionHint) {
      const major = parseInt(platformVersionHint.split('.')[0] || '0', 10);
      if (major >= 13) return { os: 'Windows', osVersion: '11' };
      if (major >= 1) return { os: 'Windows', osVersion: '10' };
    }
    const ntMatch = ua.match(/Windows NT\s([\d.]+)/i);
    const ntMap: Record<string, string> = {
      '10.0': '10 / 11',
      '6.3': '8.1',
      '6.2': '8',
      '6.1': '7',
    };
    return {
      os: 'Windows',
      osVersion: ntMatch?.[1] ? ntMap[ntMatch[1]] || `NT ${ntMatch[1]}` : NOT_AVAILABLE,
    };
  }

  if (/cros/i.test(ua) || platformHint === 'chrome os' || platformHint === 'chromeos') {
    const match = ua.match(/CrOS\s+\S+\s+([\d.]+)/i);
    return { os: 'ChromeOS', osVersion: platformVersionHint || match?.[1] || NOT_AVAILABLE };
  }

  if (/macintosh|mac os x/i.test(ua) || platformHint === 'macos') {
    const match = ua.match(/Mac OS X\s([\d_]+)/i);
    const ver = platformVersionHint && platformVersionHint !== '' ? platformVersionHint : match?.[1]?.replace(/_/g, '.');
    return { os: 'macOS', osVersion: ver || NOT_AVAILABLE };
  }

  if (/linux/i.test(ua) || platformHint === 'linux') {
    if (/ubuntu/i.test(ua)) return { os: 'Ubuntu Linux', osVersion: NOT_AVAILABLE };
    if (/fedora/i.test(ua)) return { os: 'Fedora Linux', osVersion: NOT_AVAILABLE };
    return { os: 'Linux', osVersion: platformVersionHint || NOT_AVAILABLE };
  }

  return { os: NOT_AVAILABLE, osVersion: NOT_AVAILABLE };
}

function detectBrowser(
  ua: string,
  brands?: NavigatorUABrandVersion[],
  isBraveBrowser?: boolean
): { name: string; version: string } {
  const realBrand = (target: RegExp) =>
    brands?.find((b) => target.test(b.brand) && !/not.?a.?brand/i.test(b.brand));

  if (isBraveBrowser) {
    const chromium = realBrand(/chromium|chrome/i);
    const uaMatch = ua.match(/Chrome\/([\d.]+)/i);
    return { name: 'Brave', version: chromium?.version || uaMatch?.[1] || NOT_AVAILABLE };
  }

  const edgeBrand = realBrand(/edge/i);
  if (edgeBrand || /edg(?:e|a|ios)?\//i.test(ua)) {
    const match = ua.match(/Edg(?:e|A|iOS)?\/([\d.]+)/i);
    return { name: 'Microsoft Edge', version: edgeBrand?.version || match?.[1] || NOT_AVAILABLE };
  }

  const operaBrand = realBrand(/opera/i);
  if (operaBrand || /opr\/|opera/i.test(ua)) {
    const match = ua.match(/(?:OPR|Opera)\/([\d.]+)/i);
    return { name: 'Opera', version: operaBrand?.version || match?.[1] || NOT_AVAILABLE };
  }

  if (/samsungbrowser\//i.test(ua)) {
    const match = ua.match(/SamsungBrowser\/([\d.]+)/i);
    return { name: 'Samsung Internet', version: match?.[1] || NOT_AVAILABLE };
  }

  if (/vivaldi\//i.test(ua)) {
    const match = ua.match(/Vivaldi\/([\d.]+)/i);
    return { name: 'Vivaldi', version: match?.[1] || NOT_AVAILABLE };
  }

  if (/ucbrowser\//i.test(ua)) {
    const match = ua.match(/UCBrowser\/([\d.]+)/i);
    return { name: 'UC Browser', version: match?.[1] || NOT_AVAILABLE };
  }

  if (/firefox\/|fxios\//i.test(ua)) {
    const match = ua.match(/(?:Firefox|FxiOS)\/([\d.]+)/i);
    return { name: 'Mozilla Firefox', version: match?.[1] || NOT_AVAILABLE };
  }

  const chromeBrand = realBrand(/google chrome/i);
  if (chromeBrand || (/chrome\/|crios\//i.test(ua) && !/edg|opr|samsungbrowser/i.test(ua))) {
    const match = ua.match(/(?:Chrome|CriOS)\/([\d.]+)/i);
    return { name: 'Google Chrome', version: chromeBrand?.version || match?.[1] || NOT_AVAILABLE };
  }

  const chromiumBrand = realBrand(/chromium/i);
  if (chromiumBrand) {
    return { name: 'Chromium', version: chromiumBrand.version || NOT_AVAILABLE };
  }

  if (/safari\//i.test(ua) && !/chrome|crios|android/i.test(ua)) {
    const match = ua.match(/Version\/([\d.]+)/i);
    return { name: 'Apple Safari', version: match?.[1] || NOT_AVAILABLE };
  }

  return { name: NOT_AVAILABLE, version: NOT_AVAILABLE };
}

function formatUtcOffset(): string {
  try {
    const offsetMinutes = -new Date().getTimezoneOffset();
    const sign = offsetMinutes >= 0 ? '+' : '-';
    const abs = Math.abs(offsetMinutes);
    const hours = String(Math.floor(abs / 60)).padStart(2, '0');
    const mins = String(abs % 60).padStart(2, '0');
    return `UTC${sign}${hours}:${mins}`;
  } catch {
    return NOT_AVAILABLE;
  }
}

function formatLanguage(): string {
  try {
    const lang = navigator.language;
    if (!lang) return NOT_AVAILABLE;
    if (typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      const display = new Intl.DisplayNames(['en'], { type: 'language' });
      const friendly = display.of(lang);
      if (friendly && friendly.toLowerCase() !== lang.toLowerCase()) {
        return `${lang} (${friendly})`;
      }
    }
    return lang;
  } catch {
    return navigator.language || NOT_AVAILABLE;
  }
}

function formatTimeZone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return tz && tz.trim().length > 0 ? tz : NOT_AVAILABLE;
  } catch {
    return NOT_AVAILABLE;
  }
}

function formatScreenResolution(): string {
  try {
    if (typeof window === 'undefined' || !window.screen) return NOT_AVAILABLE;
    const { width, height } = window.screen;
    if (!width || !height) return NOT_AVAILABLE;
    return `${width} × ${height}`;
  } catch {
    return NOT_AVAILABLE;
  }
}

function buildDeviceInfo(
  ua: string,
  hints?: HighEntropyValues,
  isBraveBrowser?: boolean
): DeviceInfo {
  const extNav = (typeof navigator !== 'undefined' ? navigator : undefined) as ExtendedNavigator | undefined;
  const uaData = hints || extNav?.userAgentData;
  const deviceType = detectDeviceType(ua, uaData?.mobile);

  let mobileModel = hints?.model?.trim() || '';
  if (!mobileModel || mobileModel === 'K') {
    const parsedModel = parseModelFromUserAgent(ua);
    mobileModel = parsedModel !== NOT_AVAILABLE ? parsedModel : '';
  }

  const brandCandidate = inferBrandFromModel(mobileModel, ua);
  const mobileBrand =
    deviceType === 'Desktop' && brandCandidate === NOT_AVAILABLE
      ? NOT_AVAILABLE
      : brandCandidate;
  const finalModel =
    deviceType === 'Desktop' && !mobileModel
      ? NOT_AVAILABLE
      : mobileModel || NOT_AVAILABLE;

  const { os, osVersion } = detectOS(ua, uaData);
  const brandList = hints?.fullVersionList || uaData?.brands;
  const browser = detectBrowser(ua, brandList, isBraveBrowser);

  const viewportSize =
    typeof window !== 'undefined' && window.innerWidth && window.innerHeight
      ? `${window.innerWidth} × ${window.innerHeight}`
      : NOT_AVAILABLE;

  const pixelRatio =
    typeof window !== 'undefined' && window.devicePixelRatio
      ? `${window.devicePixelRatio}x`
      : NOT_AVAILABLE;

  return {
    mobileBrand,
    mobileModel: finalModel,
    deviceType,
    operatingSystem: os,
    osVersion,
    browserName: browser.name,
    browserVersion: browser.version,
    screenResolution: formatScreenResolution(),
    deviceLanguage: formatLanguage(),
    timeZone: formatTimeZone(),
    viewportSize,
    pixelRatio,
    utcOffset: formatUtcOffset(),
    detectedAtIso: new Date().toISOString(),
  };
}

export function detectDeviceSync(): DeviceInfo {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  return buildDeviceInfo(ua);
}

export async function detectDeviceAsync(): Promise<DeviceInfo> {
  const extNav = (typeof navigator !== 'undefined' ? navigator : undefined) as ExtendedNavigator | undefined;
  const ua = extNav?.userAgent || '';

  let hints: HighEntropyValues | undefined;
  let isBraveBrowser = false;

  try {
    if (extNav?.brave?.isBrave) {
      isBraveBrowser = await extNav.brave.isBrave();
    }
  } catch {
    isBraveBrowser = false;
  }

  try {
    if (extNav?.userAgentData?.getHighEntropyValues) {
      hints = await extNav.userAgentData.getHighEntropyValues([
        'brands',
        'fullVersionList',
        'mobile',
        'model',
        'platform',
        'platformVersion',
        'uaFullVersion',
      ]);
    }
  } catch {
    hints = undefined;
  }

  return buildDeviceInfo(ua, hints, isBraveBrowser);
}

export function clampString(value: string, maxLen: number, fallback = NOT_AVAILABLE): string {
  const trimmed = (value ?? '').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}
