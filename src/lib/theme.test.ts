import { beforeEach, expect, test } from 'vitest';
import { saveTheme, storedTheme } from './theme';

beforeEach(() => localStorage.clear());

test('defaults to Noche and honours a saved choice', () => {
  expect(storedTheme()).toBe('noche');
  saveTheme('blanco');
  expect(storedTheme()).toBe('blanco');
  expect(document.documentElement.dataset.theme).toBe('blanco');
});
