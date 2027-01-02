export type PlayerKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight' |
  'OK' | 'Toggle' | 'Play' | 'Pause' | 'Rewind' | 'Forward' | 'Back' | 'Fullscreen' | 'Mute';

const codes: Record<number, PlayerKey> = {
  13: 'OK', 19: 'Pause', 32: 'Toggle',
  37: 'ArrowLeft', 38: 'ArrowUp', 39: 'ArrowRight', 40: 'ArrowDown',
  27: 'Back', 461: 'Back', 10009: 'Back', 10182: 'Back',
  412: 'Rewind', 415: 'Play', 417: 'Forward', 10252: 'Toggle',
  179: 'Toggle', 227: 'Rewind', 228: 'Forward',
};

const names: Record<string, PlayerKey> = {
  ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight',
  Up: 'ArrowUp', Down: 'ArrowDown', Left: 'ArrowLeft', Right: 'ArrowRight',
  Enter: 'OK', Select: 'OK', Accept: 'OK', OK: 'OK',
  ' ': 'Toggle', Spacebar: 'Toggle', k: 'Toggle', K: 'Toggle',
  MediaPlay: 'Play', MediaPause: 'Pause', MediaPlayPause: 'Toggle',
  MediaFastForward: 'Forward', MediaRewind: 'Rewind',
  Escape: 'Back', Esc: 'Back', BrowserBack: 'Back', GoBack: 'Back', Back: 'Back', Return: 'Back',
  f: 'Fullscreen', F: 'Fullscreen', m: 'Mute', M: 'Mute',
};

export function playerKey(event: KeyboardEvent): PlayerKey | undefined {
  // Legacy TV browsers often emit Unidentified (or no key) with only a numeric code.
  return names[event.key] ?? codes[event.keyCode] ??
    ((!event.key || event.key === 'Unidentified') && (event.keyCode === 23 || event.keyCode === 66) ? 'OK' : undefined);
}

export function isArrow(key: PlayerKey): key is Extract<PlayerKey, 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'> {
  return key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight';
}

export function focusableControls(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>('button:not(:disabled), [role="slider"], input[type="range"]:not(:disabled)'))
    .filter(n => {
      const r = n.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(n).visibility !== 'hidden';
    });
}

export function directionalTarget(nodes: HTMLElement[], active: HTMLElement, key: 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'): HTMLElement | undefined {
  const a = active.getBoundingClientRect();
  const horizontal = key === 'ArrowLeft' || key === 'ArrowRight';
  const sign = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1;
  let best: HTMLElement | undefined;
  let score = Infinity;
  for (const n of nodes) {
    if (n === active) continue;
    const b = n.getBoundingClientRect();
    const dx = b.left + b.width / 2 - a.left - a.width / 2;
    const dy = b.top + b.height / 2 - a.top - a.height / 2;
    const primary = (horizontal ? dx : dy) * sign;
    const candidate = primary + Math.abs(horizontal ? dy : dx) * 3;
    if (primary > 2 && candidate < score) { best = n; score = candidate; }
  }
  return best;
}

export function focusControl(node: HTMLElement | undefined) {
  node?.focus({ preventScroll: true });
  node?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
}

// Packaged Samsung TV apps must opt into non-mandatory playback keys.
// Browser-hosted versions have no Tizen API and use DOM / Media Session.
export function registerTizenPlaybackKeys(): () => void {
  type InputDevice = {
    getSupportedKeys(): { name: string }[];
    registerKey(name: string): void;
    unregisterKey(name: string): void;
  };
  const device = (window as Window & { tizen?: { tvinputdevice?: InputDevice } }).tizen?.tvinputdevice;
  const registered: string[] = [];
  if (device) {
    try {
      const supported = new Set(device.getSupportedKeys().map(k => k.name));
      for (const key of ['MediaPlay', 'MediaPause', 'MediaPlayPause', 'MediaRewind', 'MediaFastForward']) {
        if (supported.has(key)) {
          try { device.registerKey(key); registered.push(key); } catch { /* unavailable */ }
        }
      }
    } catch { /* unavailable outside packaged TV apps */ }
  }
  return () => {
    for (const key of registered) {
      try { device?.unregisterKey(key); } catch { /* unavailable */ }
    }
  };
}
