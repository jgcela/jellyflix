import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { saveTheme, storedTheme, type Theme } from '../../lib/theme';

export default function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useState<Theme>(storedTheme);
  const next: Theme = theme === 'noche' ? 'blanco' : 'noche';
  const label = next === 'noche' ? 'Switch to dark theme' : 'Switch to light theme';
  return (
    <button type="button" className={className} aria-label={label} title={label}
      onClick={() => { saveTheme(next); setTheme(next); }}>
      {next === 'noche' ? <Moon size={18} /> : <Sun size={18} />}
    </button>
  );
}
