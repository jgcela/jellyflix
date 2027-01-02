export type PlayerKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight' |
  'OK' | 'Toggle' | 'Play' | 'Pause' | 'Rewind' | 'Forward' | 'Back' | 'Fullscreen';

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
  f: 'Fullscreen', F: 'Fullscreen',
};

export function playerKey(event: KeyboardEvent): PlayerKey | undefined {
  // Legacy TV browsers often emit Unidentified (or no key) with only a numeric code.
  const code = event.keyCode || event.which;
  const identifier = (event as KeyboardEvent & { keyIdentifier?: string }).keyIdentifier;
  return names[event.key] ?? (identifier ? names[identifier] : undefined) ?? codes[code] ??
    ((!event.key || event.key === 'Unidentified') && (code === 23 || code === 66) ? 'OK' : undefined);
}

export function isArrow(key: PlayerKey): key is Extract<PlayerKey, 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'> {
  return key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight';
}

type Arrow = Extract<PlayerKey, 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'>;
const controlSelector = 'button:not(:disabled), [role="slider"]';

// Do not use bounding boxes for TV navigation: the progress bar spans the
// screen and old TV engines do not reliably report geometry/focus.
export function playerRows(root: HTMLElement): HTMLElement[][] {
  return Array.from(root.querySelectorAll<HTMLElement>('[data-player-row]'))
    .map(row => Array.from(row.querySelectorAll<HTMLElement>(controlSelector))
      .filter(n => !n.closest('[role="dialog"]') && getComputedStyle(n).display !== 'none' && getComputedStyle(n).visibility !== 'hidden'))
    .filter(row => row.length > 0);
}

export function trackColumns(dialog: HTMLElement): HTMLElement[][] {
  return Array.from(dialog.querySelectorAll<HTMLElement>('[data-track-column]'))
    .map(col => Array.from(col.querySelectorAll<HTMLElement>('button:not(:disabled)')))
    .filter(col => col.length > 0);
}

export function rowTarget(rows: HTMLElement[][], active: HTMLElement, key: Arrow, lastBottom?: HTMLElement | null): HTMLElement {
  const r = rows.findIndex(row => row.includes(active));
  if (r < 0) return active;
  const i = rows[r].indexOf(active);
  if (key === 'ArrowLeft') return rows[r][Math.max(0, i - 1)];
  if (key === 'ArrowRight') return rows[r][Math.min(rows[r].length - 1, i + 1)];
  const next = rows[r + (key === 'ArrowUp' ? -1 : 1)];
  if (!next) return active;
  // Down from the progress bar always enters the bottom controls. Restore
  // the last bottom button if possible, otherwise land on its first button.
  return next.includes(lastBottom as HTMLElement) ? lastBottom! : next[Math.min(i, next.length - 1)];
}

export function trackTarget(columns: HTMLElement[][], active: HTMLElement, key: Arrow): HTMLElement {
  const c = columns.findIndex(col => col.includes(active));
  if (c < 0) return active;
  const i = columns[c].indexOf(active);
  if (key === 'ArrowUp') return columns[c][Math.max(0, i - 1)];
  if (key === 'ArrowDown') return columns[c][Math.min(columns[c].length - 1, i + 1)];
  const next = columns[c + (key === 'ArrowLeft' ? -1 : 1)];
  return next ? next[Math.min(i, next.length - 1)] : active;
}

export function focusControl(node: HTMLElement | undefined) {
  try { node?.focus({ preventScroll: true }); } catch { node?.focus(); }
  if (node?.closest('[role="dialog"]')) {
    try { node.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); } catch { /* older TV engine */ }
  }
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
