import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client';

/** One name per library everywhere: nav, page heading and home rows. */
export function viewLabel(view: BaseItemDto): string {
  if (view.CollectionType === 'movies') return 'Movies';
  if (view.CollectionType === 'tvshows') return 'TV Shows';
  return view.Name ?? 'Library';
}
