import { sendLink } from './message.js';

/**
 * Hand the message to WhatsApp, SMS or the phone's share sheet.
 * Returns 'opened' | 'shared' | 'cancelled' | 'copied' | 'failed'.
 * The share sheet needs the tap that started it, so call this without
 * waiting on slow work first when the channel is 'share'.
 */
export async function deliver({ channel, phone, text }, { nav = globalThis.navigator, go = url => { location.href = url; } } = {}) {
  if (channel === 'share') {
    if (nav?.share) {
      try {
        await nav.share({ text });
        return 'shared';
      } catch (e) {
        if (e?.name === 'AbortError') return 'cancelled';
      }
    }
    try {
      await nav.clipboard.writeText(text);
      return 'copied';
    } catch {
      return 'failed';
    }
  }
  go(sendLink(channel, phone, text));
  return 'opened';
}
