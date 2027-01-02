import type { Api } from '@jellyfin/sdk';
import { getMediaInfoApi } from '@jellyfin/sdk/lib/utils/api/media-info-api';
import { getTvShowsApi } from '@jellyfin/sdk/lib/utils/api/tv-shows-api';
import type { BaseItemDto, MediaSourceInfo } from '@jellyfin/sdk/lib/generated-client';
import { buildDeviceProfile } from './deviceProfile';

export type NegotiateParams = {
  startTicks?: number;
  maxBitrate?: number;
  audioStreamIndex?: number;
  subtitleStreamIndex?: number;
  // The server only applies AudioStreamIndex/SubtitleStreamIndex when the request also
  // identifies the media source; without it, it silently rebuilds the stream with the
  // default tracks (so audio/subtitle switching no-ops). Pass the current source's Id.
  mediaSourceId?: string;
  // Static direct playback cannot select a non-default audio or burned subtitle.
  forceTrackStream?: boolean;
};

/**
 * Resolves the item that should actually be played. Movies/episodes play themselves;
 * a Series has no MediaSources, so we resolve to a playable episode: prefer the
 * series' next-up episode, falling back to the first episode of its first season.
 */
export async function resolvePlayableItem(
  api: Api, userId: string, item: BaseItemDto,
): Promise<{ id: string; startTicks: number }> {
  if (item.Type !== 'Series') {
    return { id: item.Id ?? '', startTicks: item.UserData?.PlaybackPositionTicks ?? 0 };
  }
  const seriesId = item.Id;
  if (!seriesId) throw new Error('Series has no id');

  const { data: nextUpData } = await getTvShowsApi(api).getNextUp({ userId, seriesId, limit: 1 });
  const nextUp = nextUpData.Items?.[0];
  if (nextUp?.Id) {
    return { id: nextUp.Id, startTicks: nextUp.UserData?.PlaybackPositionTicks ?? 0 };
  }

  const { data: seasonsData } = await getTvShowsApi(api).getSeasons({ seriesId, userId });
  const firstSeason = seasonsData.Items?.[0];
  if (!firstSeason?.Id) throw new Error('No playable episode found for series');

  const { data: episodesData } = await getTvShowsApi(api).getEpisodes({ seriesId, userId, seasonId: firstSeason.Id });
  const firstEpisode = episodesData.Items?.[0];
  if (!firstEpisode?.Id) throw new Error('No playable episode found for series');

  return { id: firstEpisode.Id, startTicks: firstEpisode.UserData?.PlaybackPositionTicks ?? 0 };
}

export async function fetchPlaybackInfo(
  api: Api, userId: string, itemId: string, params: NegotiateParams = {},
): Promise<{ mediaSource: MediaSourceInfo; playSessionId: string }> {
  const { data } = await getMediaInfoApi(api).getPostedPlaybackInfo({
    itemId,
    playbackInfoDto: {
      UserId: userId,
      DeviceProfile: buildDeviceProfile(params.maxBitrate),
      StartTimeTicks: params.startTicks ?? 0,
      MaxStreamingBitrate: params.maxBitrate ?? 120_000_000,
      AudioStreamIndex: params.audioStreamIndex,
      SubtitleStreamIndex: params.subtitleStreamIndex,
      MediaSourceId: params.mediaSourceId,
      AutoOpenLiveStream: true,
      ...(params.forceTrackStream ? {
        EnableDirectPlay: false, EnableDirectStream: false, EnableTranscoding: true,
        AllowVideoStreamCopy: true, AllowAudioStreamCopy: true,
      } : {}),
    },
  });
  const mediaSource = data.MediaSources?.[0];
  if (!mediaSource) throw new Error('No playable media source');
  return { mediaSource, playSessionId: data.PlaySessionId ?? '' };
}

export function resolveStreamUrl(
  serverUrl: string, token: string, itemId: string, ms: MediaSourceInfo, deviceId: string, selection?: Pick<NegotiateParams, 'forceTrackStream' | 'audioStreamIndex' | 'subtitleStreamIndex'>,
): { url: string; isHls: boolean } {
  if (selection?.forceTrackStream) {
    if (!ms.TranscodingUrl) throw new Error('Jellyfin did not provide a stream for the selected track.');
    const [path, raw = ''] = ms.TranscodingUrl.split('?');
    const q = new URLSearchParams(raw);
    // Preserve Jellyfin's negotiated encoding parameters and session ID, but
    // explicitly apply the requested stream indexes to the actual media URL.
    const setIndex = (name: string, index?: number) => {
      if (index === undefined) return;
      Array.from(q.keys()).filter(k => k.toLowerCase() === name.toLowerCase()).forEach(k => q.delete(k));
      q.set(name, String(index));
    };
    setIndex('AudioStreamIndex', selection.audioStreamIndex);
    setIndex('SubtitleStreamIndex', selection.subtitleStreamIndex);
    if (!Array.from(q.keys()).some(k => k.toLowerCase() === 'api_key')) q.set('api_key', token);
    return { url: `${serverUrl}${path}?${q.toString()}`, isHls: ms.TranscodingSubProtocol === 'hls' || /\.m3u8$/i.test(path) };
  }
  if (ms.SupportsDirectPlay || (ms.SupportsDirectStream && !ms.TranscodingUrl)) {
    const container = (ms.Container ?? 'mp4').split(',')[0];
    const q = new URLSearchParams({ Static: 'true', mediaSourceId: ms.Id ?? itemId, deviceId, api_key: token });
    return { url: `${serverUrl}/Videos/${itemId}/stream.${container}?${q.toString()}`, isHls: false };
  }
  if (ms.TranscodingUrl) {
    return { url: `${serverUrl}${ms.TranscodingUrl}`, isHls: ms.TranscodingSubProtocol === 'hls' || /\.m3u8(?:\?|$)/i.test(ms.TranscodingUrl) };
  }
  throw new Error('No streamable URL for media source');
}

export async function stopEncoding(api: Api, deviceId: string, playSessionId: string): Promise<void> {
  if (!playSessionId) return;
  try {
    await api.axiosInstance.delete(`${api.basePath}/Videos/ActiveEncodings`, { params: { deviceId, playSessionId, api_key: api.accessToken } });
  } catch { /* best-effort */ }
}
