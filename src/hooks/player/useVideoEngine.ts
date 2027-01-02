import React, { useCallback, useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';

export type EngineState = {
  paused: boolean; currentTime: number; duration: number; bufferedEnd: number;
  volume: number; muted: boolean; waiting: boolean; stallCount: number;
  // HTMLMediaElement.readyState: 4 = HAVE_ENOUGH_DATA (playing or user-paused),
  // < 3 = not enough buffered to play forward (stalling / reloading). This is how we
  // tell "buffering" apart from "the user paused" (which keeps readyState at 4).
  readyState: number;
};

export type VideoEngine = {
  videoRef: React.RefObject<HTMLVideoElement>;
  state: EngineState;
  play(): void; pause(): void; togglePlay(): void;
  seek(s: number): void; seekBy(delta: number): void; getPosition(): number;
  setVolume(v: number): void; toggleMute(): void; requestFullscreen(): void;
};

const INITIAL: EngineState = {
  paused: true, currentTime: 0, duration: 0, bufferedEnd: 0,
  volume: 1, muted: false, waiting: false, stallCount: 0, readyState: 0,
};

export function useVideoEngine(opts: { src: string; isHls: boolean; startSeconds: number; onError: (msg: string) => void }): VideoEngine {
  const { src, isHls, startSeconds, onError } = opts;
  const videoRef = useRef<HTMLVideoElement>(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const [state, setState] = useState<EngineState>(INITIAL);
  const pendingSeek = useRef<number | null>(null);
  const wantsPlayback = useRef(true);
  const getPosition = useCallback(() => pendingSeek.current ?? videoRef.current?.currentTime ?? 0, []);
  const trySeek = useCallback(() => {
    const video = videoRef.current;
    const target = pendingSeek.current;
    if (!video || target === null) return;
    try {
      const duration = video.duration;
      video.currentTime = Number.isFinite(duration) && duration > 0 ? Math.min(duration, target) : target;
    } catch { /* native TV may not seek until metadata/canplay */ }
  }, []);

  // Source attach + hls lifecycle
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    pendingSeek.current = startSeconds > 0 ? startSeconds : null;
    video.autoplay = wantsPlayback.current;
    // Register before attaching the source. Native HLS (Tizen/Safari) needs
    // the same resume seek as progressive video; wait until it can accept it.
    const onReady = () => {
      if (pendingSeek.current !== null) trySeek();
      if (!wantsPlayback.current && !video.paused) video.pause();
    };
    const confirmSeek = () => {
      const target = pendingSeek.current;
      if (target !== null && Math.abs(video.currentTime - target) < 1.5) pendingSeek.current = null;
    };
    const readyEvents = ['loadedmetadata', 'loadeddata', 'canplay', 'playing'] as const;
    readyEvents.forEach(e => video.addEventListener(e, onReady));
    video.addEventListener('seeked', confirmSeek);
    video.addEventListener('timeupdate', confirmSeek);
    let hls: Hls | undefined;
    const tv = /Tizen|SMART-TV/i.test(navigator.userAgent) || !!(window as Window & { tizen?: unknown }).tizen;
    const nativeHls = tv && !!video.canPlayType('application/vnd.apple.mpegurl');
    if (isHls && !nativeHls && Hls.isSupported()) {
      hls = new Hls({ startPosition: startSeconds > 0 ? startSeconds : -1 });
      hls.loadSource(src);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_e, data) => {
        if (!data.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) hls!.startLoad();
        else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) hls!.recoverMediaError();
        else { hls!.destroy(); onErrorRef.current('Playback failed'); }
      });
    } else {
      video.src = src;
    }
    return () => {
      readyEvents.forEach(e => video.removeEventListener(e, onReady));
      video.removeEventListener('seeked', confirmSeek);
      video.removeEventListener('timeupdate', confirmSeek);
      hls?.destroy();
    };
  }, [src, isHls, startSeconds, trySeek]);

  // State sync
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const sync = () => setState((s) => ({
      ...s,
      paused: video.paused,
      currentTime: getPosition(),
      duration: Number.isFinite(video.duration) ? video.duration : 0,
      bufferedEnd: video.buffered.length ? video.buffered.end(video.buffered.length - 1) : 0,
      volume: video.volume, muted: video.muted, readyState: video.readyState,
    }));
    const onWaiting = () => setState((s) => ({ ...s, waiting: true, stallCount: s.stallCount + 1 }));
    const onPlaying = () => setState((s) => ({ ...s, waiting: false }));
    const evts = ['timeupdate', 'durationchange', 'progress', 'play', 'pause', 'volumechange',
      'waiting', 'playing', 'canplay', 'canplaythrough', 'loadeddata', 'emptied', 'seeking', 'seeked'] as const;
    evts.forEach((e) => video.addEventListener(e, sync));
    video.addEventListener('waiting', onWaiting);
    video.addEventListener('stalled', onWaiting);
    video.addEventListener('playing', onPlaying);
    sync();
    return () => {
      evts.forEach((e) => video.removeEventListener(e, sync));
      video.removeEventListener('waiting', onWaiting);
      video.removeEventListener('stalled', onWaiting);
      video.removeEventListener('playing', onPlaying);
    };
  }, [src, getPosition]);

  const play = useCallback(() => { wantsPlayback.current = true; const v = videoRef.current; if (v) { v.autoplay = true; void v.play()?.catch(() => {}); } }, []);
  const pause = useCallback(() => { wantsPlayback.current = false; const v = videoRef.current; if (v) { v.autoplay = false; v.pause(); } }, []);
  const togglePlay = useCallback(() => { const v = videoRef.current; if (v?.paused) play(); else pause(); }, [play, pause]);
  const seek = useCallback((s: number) => {
    const v = videoRef.current;
    if (!v || !Number.isFinite(s)) return;
    const duration = v.duration;
    pendingSeek.current = Math.max(0, Number.isFinite(duration) && duration > 0 ? Math.min(duration, s) : s);
    trySeek();
    setState(old => ({ ...old, currentTime: getPosition() }));
  }, [trySeek, getPosition]);
  const seekBy = useCallback((d: number) => seek(getPosition() + d), [seek, getPosition]);
  const setVolume = useCallback((val: number) => { const v = videoRef.current; if (v) { v.volume = Math.max(0, Math.min(1, val)); v.muted = val === 0; } }, []);
  const toggleMute = useCallback(() => { const v = videoRef.current; if (v) v.muted = !v.muted; }, []);
  const requestFullscreen = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (document.fullscreenElement) { void document.exitFullscreen().catch(() => {}); return; }
    // Tizen requires requestFullscreen on document.documentElement; fall back to wrapper or video
    const target = (document.documentElement as HTMLElement & { requestFullscreen?: () => Promise<void> }).requestFullscreen
      ? document.documentElement
      : (v.parentElement ?? v);
    void (target as HTMLElement).requestFullscreen?.().catch(() => {});
  }, []);

  return { videoRef: videoRef as React.RefObject<HTMLVideoElement>, state, play, pause, togglePlay, seek, seekBy, getPosition, setVolume, toggleMute, requestFullscreen };
}
