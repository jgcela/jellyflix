import { useState } from "react";
import TrackMenu from "./TrackMenu";
import { render, screen, fireEvent, act } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import ControlBar from './ControlBar';
import type { VideoEngine } from '../../hooks/player/useVideoEngine';

function makeEngine(over = {}) {
  return { videoRef: { current: null }, state: { paused: true, currentTime: 10, duration: 100, bufferedEnd: 20, volume: 1, muted: false, waiting: false, stallCount: 0 },
    play: vi.fn(), pause: vi.fn(), togglePlay: vi.fn(), seek: vi.fn(), seekBy: vi.fn(), setVolume: vi.fn(), toggleMute: vi.fn(), requestFullscreen: vi.fn(), ...over } as unknown as VideoEngine;
}

test('play/pause and skip buttons call the engine', () => {
  const engine = makeEngine();
  render(<ControlBar engine={engine} title="X" onBack={() => {}} onScrub={() => {}} onHover={() => {}} menuOpen={false} extras={null} />);
  fireEvent.click(screen.getAllByRole('button', { name: /play|pause/i })[0]);
  expect((engine as never as { togglePlay: () => void }).togglePlay).toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /forward/i }));
  expect((engine as never as { seekBy: (n: number) => void }).seekBy).toHaveBeenCalledWith(10);
});

test('while loading (duration 0, paused) shows Pause not Play, so autoplay start is obvious', () => {
  const engine = makeEngine({ state: { paused: true, currentTime: 0, duration: 0, bufferedEnd: 0, volume: 1, muted: false, waiting: false, stallCount: 0 } });
  render(<ControlBar engine={engine} title="X" onBack={() => {}} onScrub={() => {}} onHover={() => {}} menuOpen={false} extras={null} />);
  expect(screen.getAllByRole('button', { name: 'Pause' }).length).toBeGreaterThan(0);
  expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
});

test('paused on a ready video (duration > 0) shows Play', () => {
  const engine = makeEngine({ state: { paused: true, currentTime: 10, duration: 100, bufferedEnd: 20, volume: 1, muted: false, waiting: false, stallCount: 0 } });
  render(<ControlBar engine={engine} title="X" onBack={() => {}} onScrub={() => {}} onHover={() => {}} menuOpen={false} extras={null} />);
  expect(screen.getAllByRole('button', { name: 'Play' }).length).toBeGreaterThan(0);
});

test('loading shows a spinner and forces the Pause icon even while paused', () => {
  const engine = makeEngine({ state: { paused: true, currentTime: 30, duration: 100, bufferedEnd: 30, volume: 1, muted: false, waiting: false, stallCount: 0, readyState: 1 } });
  render(<ControlBar engine={engine} title="X" onBack={() => {}} onScrub={() => {}} onHover={() => {}} menuOpen={false} extras={null} loading />);
  expect(screen.getByRole('status', { name: /loading/i })).toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: 'Pause' }).length).toBeGreaterThan(0);
  expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
});

test('scrubber shows the resume position before the video has seeked (currentTime 0)', () => {
  const engine = makeEngine({ state: { paused: true, currentTime: 0, duration: 0, bufferedEnd: 0, volume: 1, muted: false, waiting: false, stallCount: 0, readyState: 0 } });
  render(<ControlBar engine={engine} title="X" onBack={() => {}} onScrub={() => {}} onHover={() => {}} menuOpen={false} extras={null} loading resumeSeconds={600} fallbackDuration={3600} />);
  const slider = screen.getByRole('slider', { name: 'Seek' });
  expect(slider).toHaveAttribute('aria-valuenow', '600');
  expect(slider).toHaveAttribute('aria-valuemax', '3600');
});

test('volume slider stays in the DOM (hover-reveal) and mute/fullscreen are reachable', () => {
  const engine = makeEngine();
  render(<ControlBar engine={engine} title="X" onBack={() => {}} onScrub={() => {}} onHover={() => {}} menuOpen={false} extras={null} />);
  expect(screen.getByRole('slider', { name: 'Volume' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /mute/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /fullscreen/i })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /rewind/i }));
  expect((engine as never as { seekBy: (n: number) => void }).seekBy).toHaveBeenCalledWith(-10);
});

test('remote D-pad navigates even without a TV user agent and does not change volume', () => {
  const engine = makeEngine();
  render(<ControlBar engine={engine} title="X" onBack={() => {}} onScrub={() => {}} onHover={() => {}} menuOpen={false} extras={null} />);
  const play = screen.getAllByRole('button', { name: 'Play' })[0];
  const seek = screen.getByRole('slider', { name: 'Seek' });
  const volume = screen.getByRole('slider', { name: 'Volume' });
  const rect = (x: number, y: number) => ({ x, y, left: x, right: x + 40, top: y, bottom: y + 40, width: 40, height: 40, toJSON: () => ({}) });
  vi.spyOn(play, 'getBoundingClientRect').mockReturnValue(rect(100, 100));
  vi.spyOn(seek, 'getBoundingClientRect').mockReturnValue(rect(100, 200));
  vi.spyOn(volume, 'getBoundingClientRect').mockReturnValue(rect(100, 300));
  play.focus();
  fireEvent.keyDown(play, { key: 'ArrowDown' });
  expect(seek).toHaveFocus();
  fireEvent.keyDown(seek, { key: 'ArrowDown' });
  expect(volume).toHaveFocus();
  fireEvent.keyDown(volume, { key: 'ArrowUp' });
  expect(seek).toHaveFocus();
  expect(engine.setVolume).not.toHaveBeenCalled();
});

test('OK activates the focused control once; remote media keys are explicit play and pause', () => {
  const engine = makeEngine();
  render(<ControlBar engine={engine} title="X" onBack={() => {}} onScrub={() => {}} onHover={() => {}} menuOpen={false} extras={null} />);
  const play = screen.getAllByRole('button', { name: 'Play' })[0];
  vi.spyOn(play, 'getBoundingClientRect').mockReturnValue({ width: 40, height: 40 } as DOMRect);
  play.focus();
  fireEvent.keyDown(play, { key: 'Unidentified', keyCode: 13 });
  fireEvent.keyDown(play, { key: 'Enter', repeat: true });
  expect(engine.togglePlay).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(play, { key: 'MediaPause' });
  fireEvent.keyDown(play, { key: 'Unidentified', keyCode: 415 });
  expect(engine.pause).toHaveBeenCalledTimes(1);
  expect(engine.play).toHaveBeenCalledTimes(1);
});

test('horizontal slider arrows adjust only their focused slider', () => {
  const engine = makeEngine();
  const onScrub = vi.fn();
  render(<ControlBar engine={engine} title="X" onBack={() => {}} onScrub={onScrub} onHover={() => {}} menuOpen={false} extras={null} />);
  const seek = screen.getByRole('slider', { name: 'Seek' });
  const volume = screen.getByRole('slider', { name: 'Volume' });
  for (const n of [seek, volume]) vi.spyOn(n, 'getBoundingClientRect').mockReturnValue({ width: 40, height: 40 } as DOMRect);
  seek.focus();
  fireEvent.keyDown(seek, { key: 'Enter' });
  fireEvent.keyDown(seek, { key: 'ArrowRight' });
  expect(onScrub).toHaveBeenCalledWith(20);
  expect(engine.seekBy).not.toHaveBeenCalled();
  volume.focus();
  fireEvent.keyDown(volume, { key: 'Enter' });
  fireEvent.keyDown(volume, { key: 'ArrowLeft' });
  expect(engine.setVolume).toHaveBeenCalledWith(0.95);
});

test('track dialog keeps arrow navigation inside, selects using OK and Back restores focus', () => {
  const engine = makeEngine();
  const onBack = vi.fn(), onAudio = vi.fn(), onSubtitle = vi.fn();
  function Player() {
    const [menuOpen, setMenuOpen] = useState(false);
    return <ControlBar engine={engine} title="X" onBack={onBack} onScrub={() => {}} onHover={() => {}} menuOpen={menuOpen}
      extras={<TrackMenu audioTracks={[{ index: 1, label: 'English', isDefault: true }, { index: 2, label: 'Spanish', isDefault: false }]}
        subtitleTracks={[{ index: 3, label: 'Spanish subs', isDefault: false, isForced: false }]} audioIndex={1} subtitleIndex={3}
        onOpenChange={setMenuOpen} onAudio={onAudio} onSubtitle={onSubtitle} />} />;
  }
  const rect = (x: number, y: number) => ({ x, y, left: x, right: x + 40, top: y, bottom: y + 40, width: 40, height: 40, toJSON: () => ({}) });
  render(<Player />);
  const toggle = screen.getByRole('button', { name: 'Audio and subtitles' });
  fireEvent.click(toggle);
  function setMenuRects() {
    for (const [name, x, y] of [['English', 0, 0], ['Spanish', 0, 50], ['Off', 100, 0], ['Spanish subs', 100, 50]] as const) {
      vi.spyOn(screen.getByRole('button', { name }), 'getBoundingClientRect').mockReturnValue(rect(x, y));
    }
  }
  setMenuRects();
  const english = screen.getByRole('button', { name: 'English' });
  const spanish = screen.getByRole('button', { name: 'Spanish' });
  expect(english).toHaveFocus();
  fireEvent.keyDown(english, { key: 'ArrowDown' });
  expect(spanish).toHaveFocus();
  fireEvent.keyDown(spanish, { key: 'Enter' });
  expect(onAudio).toHaveBeenCalledWith(2);
  expect(toggle).toHaveFocus();
  fireEvent.click(toggle);
  setMenuRects();
  fireEvent.keyDown(screen.getByRole('button', { name: 'English' }), { key: 'ArrowRight' });
  expect(screen.getByRole('button', { name: 'Off' })).toHaveFocus();
  fireEvent.keyDown(screen.getByRole('button', { name: 'Off' }), { key: 'Enter' });
  expect(onSubtitle).toHaveBeenCalledWith(null);
  fireEvent.click(toggle);
  fireEvent.keyDown(window, { key: 'Unidentified', keyCode: 10009 });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(toggle).toHaveFocus();
  expect(onBack).not.toHaveBeenCalled();
  fireEvent.keyDown(window, { key: 'BrowserBack' });
  expect(onBack).toHaveBeenCalledTimes(1);
  expect(engine.setVolume).not.toHaveBeenCalled();
});

test('OK pauses or resumes when the controls are hidden', () => {
  vi.useFakeTimers();
  try {
    const engine = makeEngine({ state: { paused: false, currentTime: 10, duration: 100, bufferedEnd: 20, volume: 1, muted: false, waiting: false, stallCount: 0, readyState: 4 } });
    render(<ControlBar engine={engine} title="X" onBack={() => {}} onScrub={() => {}} onHover={() => {}} menuOpen={false} extras={null} />);
    const mute = screen.getByRole('button', { name: 'Mute' });
    vi.spyOn(mute, 'getBoundingClientRect').mockReturnValue({ width: 40, height: 40 } as DOMRect);
    mute.focus();
    act(() => vi.advanceTimersByTime(3100));
    fireEvent.keyDown(mute, { key: 'Enter' });
    expect(engine.togglePlay).toHaveBeenCalledTimes(1);
    expect(engine.toggleMute).not.toHaveBeenCalled();
  } finally { vi.useRealTimers(); }
});
