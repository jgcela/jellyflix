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

test('volume controls are absent and rewind/fullscreen are reachable', () => {
  const engine = makeEngine();
  render(<ControlBar engine={engine} title="X" onBack={() => {}} onScrub={() => {}} onHover={() => {}} menuOpen={false} extras={null} />);
  expect(screen.queryByRole('slider', { name: 'Volume' })).toBeNull();
  expect(screen.queryByRole('button', { name: /mute/i })).toBeNull();
  expect(screen.getByRole('button', { name: /fullscreen/i })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /rewind/i }));
  expect((engine as never as { seekBy: (n: number) => void }).seekBy).toHaveBeenCalledWith(-10);
});

test('remote D-pad navigates even without a TV user agent and does not change volume', () => {
  const engine = makeEngine();
  render(<ControlBar engine={engine} title="X" onBack={() => {}} onScrub={() => {}} onHover={() => {}} menuOpen={false} extras={null} />);
  const play = screen.getAllByRole('button', { name: 'Play' })[0];
  const seek = screen.getByRole('slider', { name: 'Seek' });
  const bottomPlay = screen.getAllByRole('button', { name: 'Play' })[1];
  play.focus();
  fireEvent.keyDown(play, { key: 'ArrowDown' });
  expect(seek).toHaveFocus();
  fireEvent.keyDown(seek, { key: 'ArrowDown' });
  expect(bottomPlay).toHaveFocus();
  fireEvent.keyDown(bottomPlay, { key: 'ArrowRight' });
  expect(screen.getByRole('button', { name: 'Rewind 10 seconds' })).toHaveFocus();
  fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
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
  seek.focus();
  fireEvent.keyDown(seek, { key: 'Enter' });
  fireEvent.keyDown(seek, { key: 'ArrowRight' });
  expect(onScrub).toHaveBeenCalledWith(20);
  expect(engine.seekBy).not.toHaveBeenCalled();
  fireEvent.keyDown(seek, { key: 'ArrowDown' });
  expect(screen.getAllByRole('button', { name: 'Play' })[1]).toHaveFocus();
  expect(engine.setVolume).not.toHaveBeenCalled();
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
  render(<Player />);
  const toggle = screen.getByRole('button', { name: 'Audio and subtitles' });
  const seek = screen.getByRole('slider', { name: 'Seek' });
  seek.focus();
  fireEvent.keyDown(seek, { key: 'ArrowDown' });
  expect(screen.getAllByRole('button', { name: 'Play' })[1]).toHaveFocus();
  for (let i = 0; i < 3; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(toggle).toHaveFocus();
  fireEvent.keyDown(toggle, { key: 'Enter' });
  const english = screen.getByRole('button', { name: 'English' });
  const spanish = screen.getByRole('button', { name: 'Spanish' });
  expect(english).toHaveFocus();
  fireEvent.keyDown(english, { key: 'ArrowDown' });
  expect(spanish).toHaveFocus();
  fireEvent.keyDown(spanish, { key: 'Enter' });
  expect(onAudio).toHaveBeenCalledWith(2);
  expect(toggle).toHaveFocus();
  fireEvent.click(toggle);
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
    const mute = screen.getByRole('button', { name: 'Fullscreen' });
    vi.spyOn(mute, 'getBoundingClientRect').mockReturnValue({ width: 40, height: 40 } as DOMRect);
    mute.focus();
    act(() => vi.advanceTimersByTime(3100));
    fireEvent.keyDown(mute, { key: 'Enter' });
    expect(engine.togglePlay).toHaveBeenCalledTimes(1);
    expect(engine.toggleMute).not.toHaveBeenCalled();
  } finally { vi.useRealTimers(); }
});

test('a TV focus loss after selecting a control does not break the D-pad route', () => {
  const engine = makeEngine();
  const onAudio = vi.fn();
  render(<ControlBar engine={engine} title="X" onBack={() => {}} onScrub={() => {}} onHover={() => {}} menuOpen={false}
    extras={<button onClick={onAudio} aria-label="Audio and subtitles">Tracks</button>} />);
  const seek = screen.getByRole('slider', { name: 'Seek' });
  seek.focus();
  fireEvent.keyDown(window, { key: 'Unidentified', keyCode: 40 });
  // Model a TV whose native focus moved off the selected DOM element.
  (document.activeElement as HTMLElement).blur();
  for (let i = 0; i < 3; i++) fireEvent.keyDown(window, { key: 'Unidentified', keyCode: 39 });
  expect(screen.getByRole('button', { name: 'Audio and subtitles' })).toHaveAttribute('data-remote-focused', 'true');
  (document.activeElement as HTMLElement).blur();
  fireEvent.keyDown(window, { key: 'Unidentified', keyCode: 13 });
  fireEvent.keyUp(window, { key: 'Unidentified', keyCode: 13 });
  expect(onAudio).toHaveBeenCalledTimes(1);
  expect(engine.setVolume).not.toHaveBeenCalled();
  expect(screen.getByText(/TV r2/)).toBeInTheDocument();
});
