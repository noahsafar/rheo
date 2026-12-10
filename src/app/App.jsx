import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { store } from './store.js';
import { SHARED } from './config.js';
import Welcome from './views/Welcome.jsx';
import Home from './views/Home.jsx';
import Connect from './views/Connect.jsx';
import InventionForm from './views/InventionForm.jsx';
import Digest from './views/Digest.jsx';
import Invention from './views/Invention.jsx';
import Disclose from './views/Disclose.jsx';
import WorkLog from './views/WorkLog.jsx';
import Jobs from './views/Jobs.jsx';
import LabPage from './views/LabPage.jsx';
import Plan from './views/Plan.jsx';
import { allSuggestions } from './record.js';

const Ctx = createContext(null);
export const useLab = () => useContext(Ctx);

const readHash = () => location.hash.replace(/^#\/?/, '');

function useHash() {
  const [hash, setHash] = useState(readHash());
  useEffect(() => {
    const on = () => {
      setHash(readHash());
      window.scrollTo(0, 0);
    };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return hash;
}

export const go = (path) => {
  location.hash = '/' + path;
};

const LAST_LAB = 'rheo-last-lab';

// Stripe can only send people back to a plain URL, so "?paid=1" before the # is moved into the app's own route.
if (/[?&]paid=1/.test(location.search)) {
  history.replaceState(null, '', location.pathname + '#/plan?paid=1');
}

export default function App() {
  const [me, setMe] = useState(undefined);
  const [lab, setLab] = useState(null);
  const [labs, setLabs] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const hash = useHash();
  const [route, ...params] = hash.split('?')[0].split('/');

  const loadLabs = useCallback(async (user) => {
    if (!user) return;
    const list = await store.listLabs();
    setLabs(list);
    const want = localStorage.getItem(LAST_LAB);
    const pick = list.find((l) => l.id === want) || list[0];
    setLab(pick ? await store.getLab(pick.id) : null);
  }, []);

  useEffect(() => {
    store
      .session()
      .then(async (user) => {
        await loadLabs(user);
        setMe(user || null);
      })
      .catch((e) => {
        setError(e.message);
        setMe(null);
      });
  }, [loadLabs]);

  // In a shared lab, pick up colleagues' changes every 20 seconds.
  const version = lab?._version;
  useEffect(() => {
    if (!SHARED || !lab?.id) return;
    const t = setInterval(async () => {
      if (document.hidden) return;
      const v = await store.version(lab.id).catch(() => version);
      if (v && v !== version) setLab((await store.getLab(lab.id).catch(() => null)) || lab);
    }, 20000);
    return () => clearInterval(t);
  }, [lab?.id, version]);

  const act = useCallback(
    async (fn, note) => {
      if (!lab) return;
      setBusy(true);
      setError('');
      try {
        const next = await store.update(lab.id, (l) => {
          const out = fn(l) || l;
          if (note) out.activity = [{ at: new Date().toISOString(), by: me.id, text: note }, ...(out.activity || [])].slice(0, 200);
          return out;
        });
        setLab(next);
        return next;
      } catch (e) {
        setError(e.message || 'That change could not be saved.');
        throw e;
      } finally {
        setBusy(false);
      }
    },
    [lab?.id, me?.id]
  );

  const meMember = lab?.members.find((m) => m.id === me?.id);
  const isPI = !SHARED || meMember?.role === 'pi';

  // What this person may see: in a shared lab, "Only me" entries stay with their author
  // and "Me and the PI" entries with the author and the PI. Everything computed from the lab uses this view.
  const view = useMemo(() => {
    if (!lab || !SHARED) return lab;
    return {
      ...lab,
      entries: (lab.entries || []).filter((e) => e.author === me?.id || e.visibility === 'lab' || (e.visibility === 'pi' && isPI)),
    };
  }, [lab, me?.id, isPI]);

  const pending = useMemo(() => (view ? allSuggestions(view).length : 0), [view?.files, view?.inventions, view?.matches]);

  const openLab = async (id) => {
    localStorage.setItem(LAST_LAB, id);
    setLab(await store.getLab(id));
    setLabs(await store.listLabs());
    go('');
  };

  const signedIn = async (user) => {
    await loadLabs(user);
    setMe(user);
  };

  const signOut = async () => {
    await store.signOut();
    setMe(null);
    setLab(null);
    setLabs([]);
    go('');
  };

  if (me === undefined) return <div className="loading">Loading Rheo…</div>;
  if (!me || !lab || route === 'labs')
    return <Welcome me={me} labs={labs} current={lab} onSignedIn={signedIn} onOpen={openLab} onSignOut={signOut} error={error} />;

  let viewEl;
  switch (route) {
    case 'connect':
      viewEl = <Connect />;
      break;
    case 'new':
      viewEl = <InventionForm key="new" />;
      break;
    case 'edit':
      viewEl = <InventionForm key={params[0]} id={params[0]} />;
      break;
    case 'digest':
      viewEl = <Digest />;
      break;
    case 'inv':
      viewEl = <Invention key={params[0]} id={params[0]} />;
      break;
    case 'disclose':
      viewEl = <Disclose key={params[0]} id={params[0]} />;
      break;
    case 'log':
      viewEl = <WorkLog />;
      break;
    case 'jobs':
      viewEl = <Jobs />;
      break;
    case 'lab':
      viewEl = <LabPage />;
      break;
    case 'plan':
      viewEl = <Plan />;
      break;
    default:
      viewEl = <Home />;
  }

  const nav = [
    ['', 'Home'],
    ['connect', 'Files'],
    ['digest', pending ? `Confirm (${pending > 99 ? '99+' : pending})` : 'Confirm'],
    ['log', 'Work log'],
    ['jobs', 'Jobs'],
    ['lab', 'Lab'],
  ];
  const active = { new: '', edit: '', inv: '', disclose: '', plan: 'lab' }[route] ?? route;

  return (
    <Ctx.Provider value={{ lab: view, me, isPI, act, busy, setError, shared: SHARED, pending }}>
      <a className="skip" href="#main">Skip to content</a>
      <header className="top">
        <a className="brand" href="#/">
          <Logo /> Rheo
        </a>
        <nav aria-label="Main">
          {nav.map(([r, label]) => (
            <a key={r} href={`#/${r}`} className={active === r ? 'on' : ''} aria-current={active === r ? 'page' : undefined}>
              {label}
            </a>
          ))}
        </nav>
        <div className="who">
          <a href="#/labs" title="Switch lab">{lab.name}</a>
          <span className="muted"> · {me.name}</span>
        </div>
      </header>
      {error && (
        <div className="banner error" role="alert">
          {error} <button className="link" onClick={() => setError('')}>Dismiss</button>
        </div>
      )}
      <main id="main">{viewEl}</main>
      <footer className="foot">
        <span>
          {SHARED ? 'Saved to your lab. Everyone in the lab sees the same record.' : 'Saved in this browser.'} Rheo keeps file names, folders and dates, never file contents.
        </span>
        <span>
          <a href="#/plan">Founding lab pilot</a> · <a href="./prototype.html">Design prototype</a> · <button className="link" onClick={signOut}>Sign out</button>
        </span>
      </footer>
    </Ctx.Provider>
  );
}

export function Logo({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2 5c6 0 8 7 20 7M2 12h20M2 19c6 0 8-7 20-7" fill="none" stroke="var(--stain)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
