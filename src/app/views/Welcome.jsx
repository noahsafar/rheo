import { useState } from 'react';
import { store, uid } from '../store.js';
import { SHARED } from '../config.js';
import { Logo } from '../App.jsx';
import { sampleFiles, SAMPLE_PEOPLE } from '../sources.js';
import { sampleEntries, SAMPLE_PROFILES } from '../sampleLog.js';

export default function Welcome({ me, labs, current, onSignedIn, onOpen, onSignOut, error }) {
  return (
    <div className="welcome">
      <div className="welcome-hero">
        <div className="brand big">
          <Logo size={30} /> Rheo
        </div>
        <h1>The invention record that builds itself while your lab works.</h1>
        <p className="lede">
          Point Rheo at your lab's folders. It reads file names, folders and dates, never the contents. It suggests which files belong to each invention, and you confirm them in a five-minute weekly check. When it's time to disclose, you answer a few plain questions and download a package for Yale Ventures.
        </p>
        <ol className="steps-mini">
          <li><b>Connect a folder.</b> Any folder on your computer, including a synced OneDrive.</li>
          <li><b>Name an invention.</b> Rheo finds the files that belong to it.</li>
          <li><b>Confirm what Rheo found.</b> Nothing joins the record without a person.</li>
          <li><b>Answer the questions and export.</b> A disclosure package, with every gap named.</li>
        </ol>
        <p className="small muted">Built by The Versatilists at Yale. <a href="./prototype.html">See the design prototype</a></p>
      </div>
      <div className="welcome-card">
        {error && <div className="banner error" role="alert">{error}</div>}
        {!me ? <SignIn onSignedIn={onSignedIn} /> : <Labs me={me} labs={labs} current={current} onOpen={onOpen} onSignOut={onSignOut} />}
      </div>
    </div>
  );
}

function SignIn({ onSignedIn }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState('new'); // 'new' | 'back'
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [working, setWorking] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setNote('');
    setWorking(true);
    try {
      if (!SHARED) return await onSignedIn(await store.signIn({ name: name.trim(), email: email.trim() }));
      if (mode === 'back') return await onSignedIn(await store.signInPassword(email.trim(), password));
      const user = await store.signUp({ name: name.trim(), email: email.trim(), password });
      if (user) await onSignedIn(user);
      else {
        setNote('Almost there. Open the confirmation email we just sent you, then sign in here.');
        setMode('back');
      }
    } catch (x) {
      setErr(x.message);
    } finally {
      setWorking(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <h2>{!SHARED ? 'Start' : mode === 'new' ? 'Create your account' : 'Sign in'}</h2>
      {(!SHARED || mode === 'new') && (
        <label className="field">
          Your name
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Mandy Chen" data-demo="Mandy Chen" autoComplete="name" autoFocus />
        </label>
      )}
      <label className="field">
        <span>Email {!SHARED && <span className="muted">(optional, used to address your digest)</span>}</span>
        <input required={SHARED} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@yale.edu" autoComplete="email" />
      </label>
      {SHARED && (
        <label className="field">
          <span>Password {mode === 'new' && <span className="muted">(at least 8 characters)</span>}</span>
          <input required type="password" minLength={mode === 'new' ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'new' ? 'new-password' : 'current-password'} />
        </label>
      )}
      {note && <p className="small">{note}</p>}
      {err && <p className="error-text" role="alert">{err}</p>}
      <button className="btn primary wide" disabled={working}>{!SHARED ? 'Continue' : mode === 'new' ? 'Create account' : 'Sign in'}</button>
      {SHARED && (
        <button type="button" className="link small" onClick={() => { setMode(mode === 'new' ? 'back' : 'new'); setErr(''); }}>
          {mode === 'new' ? 'I already have an account' : 'Create a new account'}
        </button>
      )}
      {!SHARED && <p className="small muted">No password needed. Your lab is saved in this browser on this computer.</p>}
    </form>
  );
}

function Labs({ me, labs, current, onOpen, onSignOut }) {
  const [name, setName] = useState('');
  const [inst, setInst] = useState('Yale University');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [working, setWorking] = useState(false);

  const create = async (fields, extra) => {
    setWorking(true);
    setErr('');
    try {
      let lab = await store.createLab(fields, me);
      if (extra) lab = await store.update(lab.id, extra);
      await onOpen(lab.id);
    } catch (x) {
      setErr(x.message);
      setWorking(false);
    }
  };

  const sample = (l) => {
    const sourceId = uid('s_');
    const files = sampleFiles(sourceId);
    l.sources.push({ id: sourceId, kind: 'sample', label: 'Sample lab folder', connectedBy: me.id, at: new Date().toISOString(), count: files.length });
    l.files.push(...files);
    for (const n of SAMPLE_PEOPLE) l.members.push({ id: uid('m_'), name: n, email: '', role: 'member', status: n === 'Priya Raman' ? 'left' : 'active', ...SAMPLE_PROFILES[n] });
    l.entries.push(...sampleEntries((name) => l.members.find((m) => m.name === name).id));
    return l;
  };

  return (
    <div className="labs">
      <p className="muted small">
        Signed in as {me.name}{me.email ? ` (${me.email})` : ''}. <button className="link small" onClick={onSignOut}>Sign out</button>
      </p>
      {labs.length > 0 && (
        <div>
          <h2>Your labs</h2>
          <ul className="lab-list">
            {labs.map((l) => (
              <li key={l.id}>
                <button className="btn wide" onClick={() => onOpen(l.id)}>
                  {l.name}
                  {current?.id === l.id && <span className="muted small"> · open now</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          create({ name: name.trim(), institution: inst.trim() });
        }}
      >
        <h2>{labs.length ? 'Set up another lab' : 'Set up your lab'}</h2>
        <label className="field">
          Lab name
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Chen Lab" data-demo="Chen Lab" autoFocus={!labs.length} />
        </label>
        <label className="field">
          Institution
          <input value={inst} onChange={(e) => setInst(e.target.value)} />
        </label>
        <button className="btn primary wide" disabled={working}>Create lab</button>
      </form>
      {SHARED && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setErr('');
            try {
              await onOpen(await store.joinLab(code, me));
            } catch (x) {
              setErr(x.message);
            }
          }}
        >
          <h2>Join your lab</h2>
          <p className="muted small">Your PI can find the lab code on the Lab page.</p>
          <div className="row">
            <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="Lab code" aria-label="Lab code" style={{ flex: 1 }} />
            <button className="btn">Join</button>
          </div>
        </form>
      )}
      <div className="try">
        <p className="small muted">Just looking, or no lab files on this computer?</p>
        <button className="btn wide" disabled={working} onClick={() => create({ name: 'Sample lab', institution: 'Yale University' }, sample)}>
          Try Rheo on a sample lab folder
        </button>
      </div>
      {err && <p className="error-text" role="alert">{err}</p>}
    </div>
  );
}
