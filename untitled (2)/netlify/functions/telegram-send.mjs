function sanitizeField(value, maxLen = 120) {
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/[\r\n\t]+/g, ' ').trim();
  if (!cleaned || cleaned.length > maxLen) return null;
  return cleaned;
}

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Method not allowed' }),
    };
  }

  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();

  if (!token || !chatId) {
    return {
      statusCode: 503,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        error:
          'Telegram bot secrets are not configured. Add TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Netlify Environment Variables.',
      }),
    };
  }

  let body = null;
  try {
    body = event.body ? JSON.parse(event.body) : null;
  } catch {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Invalid JSON body.' }),
    };
  }

  if (!body || typeof body !== 'object' || body.consentConfirmed !== true) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        error: 'Explicit user consent is required before sending device information.',
      }),
    };
  }

  const device = body.device;
  if (!device || typeof device !== 'object') {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Invalid device payload.' }),
    };
  }

  const mobileBrand = sanitizeField(device.mobileBrand, 80);
  const mobileModel = sanitizeField(device.mobileModel, 100);
  const deviceType = sanitizeField(device.deviceType, 40);
  const operatingSystem = sanitizeField(device.operatingSystem, 60);
  const osVersion = sanitizeField(device.osVersion, 60);
  const browserName = sanitizeField(device.browserName, 60);
  const browserVersion = sanitizeField(device.browserVersion, 60);
  const screenResolution = sanitizeField(device.screenResolution, 60);
  const deviceLanguage = sanitizeField(device.deviceLanguage, 80);
  const timeZone = sanitizeField(device.timeZone, 80);

  if (
    !mobileBrand ||
    !mobileModel ||
    !deviceType ||
    !operatingSystem ||
    !osVersion ||
    !browserName ||
    !browserVersion ||
    !screenResolution ||
    !deviceLanguage ||
    !timeZone
  ) {
    return {
      statusCode: 400,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Incomplete or invalid device specification fields.' }),
    };
  }

  const messageText = [
    'Black & White — Verified Device Report',
    `Time: ${new Date().toISOString()}`,
    '',
    `Mobile Brand: ${mobileBrand}`,
    `Mobile Model: ${mobileModel}`,
    `Device Type: ${deviceType}`,
    `Operating System: ${operatingSystem}`,
    `OS Version: ${osVersion}`,
    `Browser Name: ${browserName}`,
    `Browser Version: ${browserVersion}`,
    `Screen Resolution: ${screenResolution}`,
    `Device Language: ${deviceLanguage}`,
    `Time Zone: ${timeZone}`,
  ].join('\n');

  try {
    const telegramResponse = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: messageText,
      }),
    });

    if (!telegramResponse.ok) {
      const tgError = await telegramResponse.json().catch(() => null);
      const reason = tgError?.description ? ` (${tgError.description})` : '';
      return {
        statusCode: 502,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          error: `Telegram API rejected the message${reason}. Ensure you tapped Start on your bot and verify TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID.`,
        }),
      };
    }

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ok: true }),
    };
  } catch {
    return {
      statusCode: 502,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Failed to connect to Telegram API.' }),
    };
  }
}
