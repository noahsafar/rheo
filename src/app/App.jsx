import { createContext, useCallback, useContext, useEffect, useState } from 'react';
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
import LabPage from './views/LabPage.jsx';
import Plan from './views/Plan.jsx';
import { pendingCount } from './record.js';

const Ctx = createContext(null);
export const useLab = () => useContext(Ctx);

function useHash() {
  const [hash, setHash] = useState(location.hash.replace(/^#\/?/, ''));
  useEffect(() => {
    const on = () => {
      setHash(location.hash.replace(/^#\/?/, ''));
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
    if (pick) setLab(await store.getLab(pick.id));
  }, []);

  useEffect(() => {
    // Stripe sends people back with ?paid=1 after checkout.
    store
      .session()
      .then(async (user) => {
        setMe(user || null);
        await loadLabs(user);
      })
      .catch((e) => {
        setError(e.message);
        setMe(null);
      });
  }, [loadLabs]);

  // In a shared lab, pick up colleagues' changes every 20 seconds.
  useEffect(() => {
    if (!SHARED || !lab?.id) return;
    const t = setInterval(async () => {
      if (document.hidden) return;
      const fresh = await store.getLab(lab.id).catch(() => null);
      if (fresh && fresh.updatedAt !== lab.updatedAt) setLab(fresh);
    }, 20000);
    return () => clearInterval(t);
  }, [lab?.id, lab?.updatedAt]);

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
        setError(e.message);
        throw e;
      } finally {
        setBusy(false);
      }
    },
    [lab, me]
  );

  const openLab = async (id) => {
    localStorage.setItem(LAST_LAB, id);
    setLab(await store.getLab(id));
    setLabs(await store.listLabs());
    go('');
  };

  const signedIn = async (user) => {
    setMe(user);
    await loadLabs(user);
  };

  const signOut = async () => {
    await store.signOut();
    setMe(null);
    setLab(null);
    setLabs([]);
  };

  if (me === undefined) return <div className="loading">Loading Rheo…</div>;
  if (!me || !lab || route === 'labs')
    return <Welcome me={me} labs={labs} onSignedIn={signedIn} onOpen={openLab} onSignOut={signOut} error={error} />;

  const meMember = lab.members.find((m) => m.id === me.id);
  const isPI = !SHARED || meMember?.role === 'pi';
  const pending = lab.inventions.reduce((n, inv) => n + pendingCount(lab, inv), 0);

  let view;
  switch (route) {
    case 'connect':
      view = <Connect />;
      break;
    case 'new':
      view = <InventionForm />;
      break;
    case 'edit':
      view = <InventionForm id={params[0]} />;
      break;
    case 'digest':
      view = <Digest />;
      break;
    case 'inv':
      view = <Invention id={params[0]} />;
      break;
    case 'disclose':
      view = <Disclose id={params[0]} />;
      break;
    case 'log':
      view = <WorkLog />;
      break;
    case 'lab':
      view = <LabPage />;
      break;
    case 'plan':
      view = <Plan />;
      break;
    default:
      view = <Home />;
  }

  const nav = [
    ['', 'Home'],
    ['connect', 'Files'],
    ['digest', pending ? `Confirm (${pending})` : 'Confirm'],
    ['log', 'Work log'],
    ['lab', 'Lab'],
  ];

  return (
    <Ctx.Provider value={{ lab, me, isPI, act, busy, setError, shared: SHARED }}>
      <header className="top">
        <a className="brand" href="#/">
          <Logo /> Rheo
        </a>
        <nav>
          {nav.map(([r, label]) => (
            <a key={r} href={`#/${r}`} className={route === r || (r === '' && !route) ? 'on' : ''}>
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
      <main>{view}</main>
      <footer className="foot">
        <span>
          {SHARED ? 'Saved to your lab. Everyone in the lab sees the same record.' : 'Saved in this browser.'} Rheo stores file names, folders and dates, never file contents.
        </span>
        <span>
          <a href="#/plan">Plan</a> · <a href="./prototype.html">Design prototype</a> · <button className="link" onClick={signOut}>Sign out</button>
        </span>
      </footer>
    </Ctx.Provider>
  );
}

export function Logo() {
  return (
    <svg width="22" height="22" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="var(--stain)" />
      <path d="M7 21c4-8 7 2 11-6s5-4 7-4" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}
