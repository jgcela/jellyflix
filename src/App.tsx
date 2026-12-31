import { useEffect, useState } from 'react';
import { RouterProvider } from 'react-router-dom';
import { router } from './router';

export default function App() {
  const [intro, setIntro] = useState(() => !sessionStorage.getItem('fam-intro-seen') && !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => { if (!intro) return; sessionStorage.setItem('fam-intro-seen', '1'); const timer = window.setTimeout(() => setIntro(false), 2600); return () => window.clearTimeout(timer); }, [intro]);
  useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLVideoElement)return;const nodes=Array.from(document.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input,[tabindex="0"]')).filter(n=>n.getClientRects().length>0);const active=document.activeElement as HTMLElement;if(!nodes.includes(active)){nodes[0]?.focus();e.preventDefault();return}const a=active.getBoundingClientRect();const x=a.left+a.width/2,y=a.top+a.height/2;const horizontal=e.key==='ArrowLeft'||e.key==='ArrowRight';const sign=e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1;let best:HTMLElement|undefined;let score=Infinity;for(const n of nodes){if(n===active)continue;const b=n.getBoundingClientRect();const dx=b.left+b.width/2-x,dy=b.top+b.height/2-y;const primary=(horizontal?dx:dy)*sign,secondary=Math.abs(horizontal?dy:dx);if(primary<=5)continue;const cost=primary+secondary*4;if(cost<score){score=cost;best=n}}if(best){e.preventDefault();best.focus({preventScroll:true});best.scrollIntoView({block:'nearest',inline:'nearest'})}};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler)},[]);
  return <><RouterProvider router={router} />{intro && <div className="fam-intro" aria-hidden="true"><img src="/famitenly.svg" alt="" /></div>}</>;
}
