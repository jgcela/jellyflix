import { useCallback, useEffect, useRef, useState } from 'react';
import type { MediaSourceInfo } from '@jellyfin/sdk/lib/generated-client';
import { useApi } from '../useApi';
import { getDeviceId } from '../../lib/jellyfin/device';
import { useItem } from '../api/useItem';
import { fetchPlaybackInfo, resolvePlayableItem, resolveStreamUrl, stopEncoding, type NegotiateParams } from '../../lib/jellyfin/playback';
import { getAudioTracks, getSubtitleTracks, defaultAudioIndex, defaultSubtitleIndex, type AudioTrack, type SubtitleTrack } from '../../lib/jellyfin/mediaStreams';
import { measureBandwidth } from '../../lib/jellyfin/bitrate';

export type SessionStream = { url: string; isHls: boolean; startSeconds: number };
export type PlaybackSession = {
  stream: SessionStream | null; error: string | null; notice?: string | null;
  playId: string; playSessionId: string;
  audioTracks: AudioTrack[]; subtitleTracks: SubtitleTrack[];
  audioIndex?: number; subtitleIndex?: number; mediaSource: MediaSourceInfo | null;
  bandwidth: number; currentBitrate: number; isTranscoding: boolean;
  positionBaseSeconds: number;
  setAudioTrack(index: number): Promise<void>;
  setSubtitleTrack(index: number | null): Promise<void>;
  renegotiate(p: NegotiateParams & { position: number }): Promise<void>;
};

export function usePlaybackSession(rawItemId: string, getPosition: () => number): PlaybackSession {
  const { api, session } = useApi();
  const { userId, serverUrl, accessToken } = session;
  const { data: item } = useItem(rawItemId);
  const [stream, setStream] = useState<SessionStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [mediaSource, setMediaSource] = useState<MediaSourceInfo | null>(null);
  const [audioIndex, setAudioIndex] = useState<number | undefined>();
  const [subtitleIndex, setSubtitleIndex] = useState<number | undefined>();
  const [bandwidth, setBandwidth] = useState(0);
  const [currentBitrate, setCurrentBitrate] = useState(0);
  const [positionBaseSeconds, setPositionBaseSeconds] = useState(0);
  const playRef = useRef<{ playId: string; playSessionId: string }>({ playId: '', playSessionId: '' });
  const msIdRef = useRef<string | undefined>(undefined);
  const startedFor = useRef<string | null>(null);
  const negId = useRef(0);
  const epoch = useRef(0);
  const negotiationBusy = useRef(0);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const forcedTrackStream = useRef(false);
  const bitrateRef = useRef(0);
  const itemRef = useRef(item);
  itemRef.current = item;
  // Current audio selection, mirrored for renegotiate's stable closure. A bitrate-only
  // renegotiation (automatic ABR shift) omits audioStreamIndex; without carrying the
  // current selection forward, the server would rebuild the stream with the default
  // audio and silently undo the user's track choice.
  const audioIndexRef = useRef<number | undefined>(undefined);
  audioIndexRef.current = audioIndex;
  // Same for the subtitle selection — but only a burned-in (Encode) subtitle must be carried
  // across a bitrate-only renegotiation. External subs render client-side (a <track>) and
  // survive the stream swap on their own, so re-sending their index would wrongly burn them in.
  const subtitleIndexRef = useRef<number | undefined>(undefined);
  subtitleIndexRef.current = subtitleIndex;
  const mediaSourceRef = useRef<MediaSourceInfo | null>(null);
  mediaSourceRef.current = mediaSource;

  const apply = useCallback((ms: MediaSourceInfo, playSessionId: string, playId: string, position: number, selection?: NegotiateParams) => {
    const resolved = resolveStreamUrl(serverUrl, accessToken, playId, ms, getDeviceId(), selection);
    playRef.current = { playId, playSessionId };
    msIdRef.current = ms.Id ?? undefined;
    mediaSourceRef.current = ms;
    setMediaSource(ms);
    setStream({ ...resolved, startSeconds: position });
    // Absolute timeline for both HLS and direct: the client seeks to `position`
    // (hls.js `startPosition` for transcodes; a loadedmetadata seek for direct), so
    // currentTime is absolute and there is no offset to add. Matches jellyfin-web, which
    // keeps transcodingOffsetTicks=0 for HLS and seeks the element to the resume point.
    // (Jellyfin's HLS manifest is absolute/full-duration; playing from 0 without a seek
    // was restarting transcoded episodes from the beginning.)
    // ponytail: positionBaseSeconds is now always 0 — kept as a field only to avoid
    // churning Watch/ABR/VideoPlayer; drop it in a later cleanup if nothing needs it.
    setPositionBaseSeconds(0);
  }, [serverUrl, accessToken]);

  // initial negotiate, once per rawItemId, after item load
  useEffect(() => {
    const initialItem = itemRef.current;
    if (!initialItem?.Id || startedFor.current === rawItemId) return;
    startedFor.current = rawItemId; // claim synchronously, before any await; released in cleanup (StrictMode-safe)
    let active = true; setError(null); setNotice(null); forcedTrackStream.current = false;
    (async () => {
      const bw = await measureBandwidth(api);
      setBandwidth(bw);
      setCurrentBitrate(bw);
      const { id: playId, startTicks } = await resolvePlayableItem(api, userId, initialItem);
      // Negotiate original quality first; a short bandwidth probe must not force 4K transcoding.
      const originalBitrate = Math.max(120_000_000, bw);
      const { mediaSource: ms, playSessionId } = await fetchPlaybackInfo(api, userId, playId, { startTicks, maxBitrate: originalBitrate });
      if (active) { bitrateRef.current = originalBitrate; setCurrentBitrate(originalBitrate); }
      if (!active) return;
      audioIndexRef.current = defaultAudioIndex(ms);
      subtitleIndexRef.current = defaultSubtitleIndex(ms);
      setAudioIndex(audioIndexRef.current);
      setSubtitleIndex(subtitleIndexRef.current);
      apply(ms, playSessionId, playId, startTicks / 10_000_000);
    })().catch((e: unknown) => { if (active) setError(e instanceof Error ? e.message : 'This title can\'t be played right now.'); });
    // Release the claim on cleanup (not just `active`): under React 18 StrictMode
    // (mount -> setup, cleanup, setup) the first run's async work is discarded via
    // `active = false`, and without releasing the claim here the second setup would
    // early-return above and apply() would never run, leaving playback stuck on
    // "Preparing...". Production (no StrictMode double-invoke) still negotiates once.
    return () => { active = false; startedFor.current = null; ++negId.current; ++epoch.current; };
  }, [item?.Id, rawItemId, api, userId, apply]);

  // Carry the current burned-in subtitle through a renegotiation that doesn't name one
  // (e.g. an ABR bitrate shift). External subs are client-side, so leave them out.
  const preservedSubtitleIndex = useCallback((): number | undefined => {
    const idx = subtitleIndexRef.current;
    if (idx == null || !mediaSourceRef.current) return undefined;
    const cur = getSubtitleTracks(mediaSourceRef.current).find((t) => t.index === idx);
    return cur && cur.deliveryMethod !== 'External' ? idx : undefined;
  }, []);

  const perform = useCallback(async (p: NegotiateParams & { position: number }, manual: boolean): Promise<boolean> => {
    if (!playRef.current.playSessionId) {
      if (manual) setNotice('Playback session unavailable.');
      return false;
    }
    if (!manual && negotiationBusy.current > 0) return false;
    negotiationBusy.current++;
    const requestedEpoch = epoch.current;
    const run = async () => {
      if (requestedEpoch !== epoch.current) return false;
      const myId = ++negId.current;
      const { playId, playSessionId } = playRef.current;
      const forceTrackStream = p.forceTrackStream || forcedTrackStream.current;
      const audioStreamIndex = p.audioStreamIndex ?? audioIndexRef.current;
      const subtitleStreamIndex = p.subtitleStreamIndex ?? preservedSubtitleIndex() ?? (forceTrackStream ? -1 : undefined);
      const params: NegotiateParams = {
        startTicks: Math.round(Math.max(0, p.position) * 10_000_000),
        maxBitrate: p.maxBitrate ?? (bitrateRef.current || undefined),
        audioStreamIndex, subtitleStreamIndex, mediaSourceId: msIdRef.current,
        ...(forceTrackStream ? { forceTrackStream: true } : {}),
      };
      try {
        const { mediaSource: ms, playSessionId: nps } = await fetchPlaybackInfo(api, userId, playId, params);
        if (myId !== negId.current || requestedEpoch !== epoch.current) return false;
        // Validate/resolve the new source before stopping the previous one.
        apply(ms, nps, playId, p.position, params);
        forcedTrackStream.current = !!forceTrackStream;
        if (p.maxBitrate !== undefined) { bitrateRef.current = p.maxBitrate; setCurrentBitrate(p.maxBitrate); }
        if (p.audioStreamIndex !== undefined) {
          audioIndexRef.current = p.audioStreamIndex;
          setAudioIndex(p.audioStreamIndex);
        }
        if (p.subtitleStreamIndex !== undefined) {
          const value = p.subtitleStreamIndex >= 0 ? p.subtitleStreamIndex : undefined;
          subtitleIndexRef.current = value;
          setSubtitleIndex(value);
        }
        if (playSessionId !== nps) void stopEncoding(api, getDeviceId(), playSessionId);
        setNotice(null);
        return true;
      } catch (e) {
        if (myId === negId.current && manual) setNotice(e instanceof Error ? e.message : 'Could not change playback track.');
        return false;
      }
    };
    const task = queue.current.then(run, run);
    queue.current = task;
    try { return await task; } finally { negotiationBusy.current--; }
  }, [api, userId, apply, preservedSubtitleIndex]);

  const renegotiate = useCallback(async (p: NegotiateParams & { position: number }) => {
    await perform(p, false);
  }, [perform]);

  const setAudioTrack = useCallback(async (index: number) => {
    if (index === audioIndexRef.current && negotiationBusy.current === 0) return;
    setNotice('Changing audio…');
    await perform({ audioStreamIndex: index, forceTrackStream: true, position: getPosition() }, true);
  }, [perform, getPosition]);

  const setSubtitleTrack = useCallback(async (index: number | null) => {
    const target = index == null ? undefined : getSubtitleTracks(mediaSourceRef.current ?? {}).find(t => t.index === index);
    const current = preservedSubtitleIndex();
    if (index == null && current == null || target?.deliveryMethod === 'External' && current == null) {
      const value = index ?? undefined;
      subtitleIndexRef.current = value;
      setSubtitleIndex(value);
      setNotice(null);
      return;
    }
    // Turning off burned-in subtitles or replacing them with external ones
    // requires a new stream without the old burned image.
    setNotice('Changing subtitles…');
    const external = target?.deliveryMethod === 'External';
    const ok = await perform({ subtitleStreamIndex: external ? -1 : index ?? -1, forceTrackStream: true, position: getPosition() }, true);
    if (ok && external) {
      subtitleIndexRef.current = index ?? undefined;
      setSubtitleIndex(index ?? undefined);
    }
  }, [perform, getPosition, preservedSubtitleIndex]);

  return {
    stream, error, notice, playId: playRef.current.playId, playSessionId: playRef.current.playSessionId,
    audioTracks: mediaSource ? getAudioTracks(mediaSource) : [],
    subtitleTracks: mediaSource ? getSubtitleTracks(mediaSource) : [],
    audioIndex, subtitleIndex, mediaSource, bandwidth, currentBitrate, isTranscoding: stream?.isHls ?? false,
    positionBaseSeconds,
    setAudioTrack, setSubtitleTrack, renegotiate,
  };
}
