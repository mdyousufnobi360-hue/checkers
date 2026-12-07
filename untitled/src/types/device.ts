export interface DeviceInfo {
  mobileBrand: string;
  mobileModel: string;
  deviceType: string;
  operatingSystem: string;
  osVersion: string;
  browserName: string;
  browserVersion: string;
  screenResolution: string;
  deviceLanguage: string;
  timeZone: string;
  viewportSize: string;
  pixelRatio: string;
  utcOffset: string;
  detectedAtIso: string;
}

export type LanguageCode = 'en' | 'bn';
