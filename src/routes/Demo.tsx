import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, ChevronLeft, Info, Play, Plus } from 'lucide-react';
import ThemeToggle from '../components/common/ThemeToggle';
import './Demo.css';

const BUCKET = 'https://storage.googleapis.com/gtv-videos-bucket/sample/';
const LIST_KEY = 'fam-demo-list';
const films = [
  { title: 'Big Buck Bunny', genre: 'Animation, family', desc: 'A gentle giant finds himself facing three mischievous forest creatures.', image: `${BUCKET}images/BigBuckBunny.jpg`, video: 'BigBuckBunny.mp4' },
  { title: 'Sintel', genre: 'Fantasy, adventure', desc: 'A young traveler searches for a lost dragon.', image: `${BUCKET}images/Sintel.jpg`, video: 'Sintel.mp4' },
  { title: 'Tears of Steel', genre: 'Science fiction', desc: 'A team of scientists and warriors confronts a futuristic threat.', image: `${BUCKET}images/TearsOfSteel.jpg`, video: 'TearsOfSteel.mp4' },
  { title: 'Elephants Dream', genre: 'Animation, fantasy', desc: 'Two characters explore a mysterious mechanical world.', image: `${BUCKET}images/ElephantsDream.jpg`, video: 'ElephantsDream.mp4' },
];
type Film = typeof films[number];

function loadList(): string[] {
  try { return JSON.parse(localStorage.getItem(LIST_KEY) || '[]'); } catch { return []; }
}

function Poster({ film, onOpen }: { film: Film; onOpen: (f: Film) => void }) {
  return (
    <button className="fd-poster" onClick={() => onOpen(film)}>
      <span className="fd-art">
        <img src={film.image} alt="" loading="lazy" onError={(e) => { e.currentTarget.hidden = true; }} />
      </span>
      <strong>{film.title}</strong>
      <small>{film.genre}</small>
    </button>
  );
}

function SaveButton({ saved, onClick }: { saved: boolean; onClick: () => void }) {
  return (
    <button className="fd-btn" aria-pressed={saved} onClick={onClick}>
      {saved ? <Check size={18} /> : <Plus size={18} />} My list
    </button>
  );
}

export default function Demo() {
  const [query, setQuery] = useState('');
  const [only, setOnly] = useState(false);
  const [saved, setSaved] = useState<string[]>(loadList);
  const [videoFailed, setVideoFailed] = useState(false);
  const [params, setParams] = useSearchParams();
  const selected = films.find((f) => f.video === params.get('film'));
  const playing = params.get('play') === '1';

  const open = (f: Film, play = false) => { setVideoFailed(false); setParams({ film: f.video, ...(play ? { play: '1' } : {}) }); };
  const close = () => setParams({});

  useEffect(() => { window.scrollTo(0, 0); }, [selected?.video]);
  useEffect(() => {
    const back = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selected) { e.preventDefault(); setParams({}); }
    };
    window.addEventListener('keydown', back);
    return () => window.removeEventListener('keydown', back);
  }, [selected, setParams]);

  const toggle = (title: string) => {
    const next = saved.includes(title) ? saved.filter((x) => x !== title) : [...saved, title];
    setSaved(next);
    localStorage.setItem(LIST_KEY, JSON.stringify(next));
  };

  const logo = <img src="/famitenly.svg" alt="Famitenly" width={1188} height={216} />;

  if (selected) {
    return (
      <div className="fd">
        <header>{logo}<button className="fd-btn" onClick={close}><ChevronLeft size={18} /> Library</button></header>
        <main>
          {playing ? (
            <section className="fd-player">
              {videoFailed
                ? <p role="alert">This sample video is no longer available from its public host.</p>
                : <video controls autoPlay playsInline src={BUCKET + selected.video} onError={() => setVideoFailed(true)} />}
            </section>
          ) : (
            <section className="fd-hero" style={{ backgroundImage: `var(--media-scrim), url(${selected.image})` }}>
              <h1>{selected.title}</h1>
              <p className="fd-meta">{selected.genre}</p>
              <p>{selected.desc}</p>
              <div className="fd-actions">
                <button className="fd-btn fd-primary" onClick={() => open(selected, true)}><Play size={18} fill="currentColor" strokeWidth={0} /> Play</button>
                <SaveButton saved={saved.includes(selected.title)} onClick={() => toggle(selected.title)} />
              </div>
            </section>
          )}
          <section className="fd-library">
            {playing && (
              <div className="fd-about">
                <h1>{selected.title}</h1>
                <p>{selected.desc}</p>
                <button className="fd-btn" onClick={() => open(selected)}>Film details</button>
              </div>
            )}
            <h2>More films</h2>
            <div className="fd-grid">
              {films.filter((f) => f !== selected).map((f) => <article key={f.title}><Poster film={f} onOpen={open} /></article>)}
            </div>
          </section>
        </main>
      </div>
    );
  }

  const list = films.filter((f) => (!only || saved.includes(f.title)) && `${f.title} ${f.genre}`.toLowerCase().includes(query.toLowerCase()));
  const hero = films[0];

  return (
    <div className="fd">
      <header>
        {logo}
        <button className="fd-btn" aria-pressed={!only} onClick={() => { setOnly(false); setQuery(''); }}>Home</button>
        <button className="fd-btn" aria-pressed={only} onClick={() => setOnly(!only)}>My list</button>
        <input aria-label="Search films" placeholder="Search" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />
        <ThemeToggle className="fd-btn" />
        <Link className="fd-btn" to="/login">Sign in</Link>
      </header>
      <main>
        <section className="fd-hero" style={{ backgroundImage: `var(--media-scrim), url(${hero.image})` }}>
          <h1>{hero.title}</h1>
          <p>{hero.desc}</p>
          <div className="fd-actions">
            <button className="fd-btn fd-primary" onClick={() => open(hero, true)}><Play size={18} fill="currentColor" strokeWidth={0} /> Play</button>
            <button className="fd-btn" onClick={() => open(hero)}><Info size={18} /> More info</button>
          </div>
        </section>
        <section className="fd-library">
          <h2>{only ? 'My list' : query ? 'Search results' : 'Demo films'}</h2>
          <div className="fd-grid">
            {list.map((f) => (
              <article key={f.title}>
                <Poster film={f} onOpen={open} />
                <SaveButton saved={saved.includes(f.title)} onClick={() => toggle(f.title)} />
              </article>
            ))}
          </div>
          {!list.length && <p>{only && !query ? 'Nothing saved yet' : 'No titles found'}</p>}
          <p className="fd-note">Sample films from the Blender Foundation. The demo does not connect to your Jellyfin server.</p>
        </section>
      </main>
    </div>
  );
}
