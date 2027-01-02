import { render, act } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
vi.mock('hls.js', () => ({ default: class { static isSupported() { return false; } destroy() {} } }));
import { useVideoEngine } from './useVideoEngine';

function Probe({ src }: { src: string }) {
  const eng = useVideoEngine({ src, isHls: false, startSeconds: 0, onError: () => {} });
  return <video ref={eng.videoRef} data-testid="v" data-paused={eng.state.paused} />;
}

test('attaches progressive src to the video element', () => {
  const { getByTestId } = render(<Probe src="http://x/stream.mp4" />);
  const v = getByTestId('v') as HTMLVideoElement;
  expect(v.getAttribute('src')).toBe('http://x/stream.mp4');
});

test('togglePlay + seekBy operate on the element', () => {
  let eng: ReturnType<typeof useVideoEngine> | null = null;
  function P() { eng = useVideoEngine({ src: 'http://x/a.mp4', isHls: false, startSeconds: 0, onError: () => {} }); return <video ref={eng.videoRef} />; }
  render(<P />);
  const v = document.querySelector('video')!;
  Object.defineProperty(v, 'duration', { value: 100, configurable: true });
  act(() => eng!.seek(30));
  expect(v.currentTime).toBe(30);
  act(() => eng!.seekBy(10));
  expect(v.currentTime).toBe(40);
});

test('native HLS resumes after metadata and retries a seek not accepted until canplay', () => {
  let eng: ReturnType<typeof useVideoEngine> | null = null;
  function P({ src, start }: { src: string; start: number }) {
    eng = useVideoEngine({ src, isHls: true, startSeconds: start, onError: () => {} });
    return <video ref={eng.videoRef} />;
  }
  const { rerender } = render(<P src="http://x/master.m3u8" start={300} />);
  const v = document.querySelector('video')!;
  let current = 0, ready = false;
  Object.defineProperty(v, 'currentTime', { configurable: true, get: () => current, set: (value: number) => { if (ready) current = value; } });
  act(() => v.dispatchEvent(new Event('loadedmetadata')));
  expect(current).toBe(0);
  expect(eng!.getPosition()).toBe(300);
  ready = true;
  act(() => v.dispatchEvent(new Event('canplay')));
  expect(current).toBe(300);
  act(() => v.dispatchEvent(new Event('seeked')));
  act(() => eng!.seekBy(10));
  expect(current).toBe(310);
  act(() => v.dispatchEvent(new Event('seeked')));
  rerender(<P src="http://x/new.m3u8" start={310} />);
  current = 0;
  act(() => v.dispatchEvent(new Event('loadedmetadata')));
  expect(current).toBe(310);
});
