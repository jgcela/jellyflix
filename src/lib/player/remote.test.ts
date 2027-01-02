import { expect, test, vi } from 'vitest';
import { playerKey, registerTizenPlaybackKeys } from './remote';

test('normalizes standard, Samsung and legacy TV events without user-agent detection', () => {
  for (const [key, keyCode, expected] of [
    ['ArrowDown', 40, 'ArrowDown'], ['Unidentified', 40, 'ArrowDown'],
    ['Unidentified', 10252, 'Toggle'], ['MediaPause', 19, 'Pause'],
    ['Unidentified', 415, 'Play'], ['Unidentified', 13, 'OK'],
    ['Unidentified', 461, 'Back'], ['Enter', 0, 'OK'],
  ] as const) {
    expect(playerKey({ key, keyCode } as KeyboardEvent)).toBe(expected);
  }
  expect(playerKey({ key: 'VolumeDown', keyCode: 447 } as KeyboardEvent)).toBeUndefined();
});

test('registers only supported Tizen media keys and unregisters on cleanup', () => {
  const registerKey = vi.fn(), unregisterKey = vi.fn();
  const device = { getSupportedKeys: () => [{ name: 'MediaPlayPause' }, { name: 'MediaPause' }, { name: 'VolumeUp' }], registerKey, unregisterKey };
  vi.stubGlobal('tizen', { tvinputdevice: device });
  try {
    const cleanup = registerTizenPlaybackKeys();
    expect(registerKey.mock.calls).toEqual([['MediaPause'], ['MediaPlayPause']]);
    cleanup();
    expect(unregisterKey.mock.calls).toEqual([['MediaPause'], ['MediaPlayPause']]);
  } finally { vi.unstubAllGlobals(); }
});
