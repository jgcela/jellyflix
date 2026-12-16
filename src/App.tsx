import { useEffect, useState } from 'react';
import { RouterProvider } from 'react-router-dom';
import { router } from './router';

export default function App() {
  const [intro, setIntro] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => { if (!intro) return; const timer = window.setTimeout(() => setIntro(false), 2600); return () => window.clearTimeout(timer); }, [intro]);
  return <><RouterProvider router={router} />{intro && <div className="fam-intro" aria-hidden="true"><img src="/famitenly.svg" alt="" /></div>}</>;
}
