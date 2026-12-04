import { describe, expect, test, vi } from 'vitest';
import { deliver } from './share.js';

const text = 'On my way';

describe('deliver', () => {
  test('WhatsApp and SMS open a link', async () => {
    const go = vi.fn();
    expect(await deliver({ channel: 'whatsapp', phone: '+1 201 555 0123', text }, { go })).toBe('opened');
    expect(go).toHaveBeenCalledWith('https://wa.me/12015550123?text=On%20my%20way');
  });

  test('share uses the share sheet', async () => {
    const nav = { share: vi.fn().mockResolvedValue(undefined) };
    expect(await deliver({ channel: 'share', text }, { nav })).toBe('shared');
    expect(nav.share).toHaveBeenCalledWith({ text });
  });

  test('closing the share sheet is not an error', async () => {
    const nav = { share: vi.fn().mockRejectedValue(Object.assign(new Error('x'), { name: 'AbortError' })) };
    expect(await deliver({ channel: 'share', text }, { nav })).toBe('cancelled');
  });

  test('without a share sheet the text is copied', async () => {
    const nav = { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } };
    expect(await deliver({ channel: 'share', text }, { nav })).toBe('copied');
    expect(nav.clipboard.writeText).toHaveBeenCalledWith(text);
  });

  test('nothing available reports failure', async () => {
    expect(await deliver({ channel: 'share', text }, { nav: {} })).toBe('failed');
  });
});
