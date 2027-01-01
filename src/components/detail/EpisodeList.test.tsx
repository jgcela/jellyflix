import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';

const ep = { Id: 'e1', Name: 'Pilot', IndexNumber: 1, Overview: 'First one', UserData: {} };
vi.mock('../../hooks/useApi', () => ({ useApi: () => ({ api: {} }) }));
vi.mock('../../hooks/api/useSeasons', () => ({ useSeasons: () => ({ data: [{ Id: 's1', Name: 'Season 1' }] }) }));
vi.mock('../../hooks/api/useEpisodes', () => ({ useEpisodes: () => ({ data: [ep] }) }));
vi.mock('../../lib/jellyfin/images', () => ({ getCardImageUrl: () => null }));
import EpisodeList from './EpisodeList';

test('play and details are separate buttons, never nested', async () => {
  const onPlay = vi.fn();
  const onSelect = vi.fn();
  const { container } = render(<EpisodeList seriesId="x" onPlay={onPlay} onSelect={onSelect} />);
  expect(container.querySelector('button button')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Play Pilot' }));
  expect(onPlay).toHaveBeenCalledWith(ep);
  expect(onSelect).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: /first one/i }));
  expect(onSelect).toHaveBeenCalledWith('e1');
});
