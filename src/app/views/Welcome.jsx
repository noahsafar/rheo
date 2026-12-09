import { useState } from 'react';
import { store, uid } from '../store.js';
import { SHARED } from '../config.js';
import { Logo } from '../App.jsx';
import { sampleFiles, SAMPLE_PEOPLE } from '../sources.js';

export default function Welcome({ me, labs, onSignedIn, onOpen, onSignOut, error }) {
  return (
    <div className="welcome">
      <div className="welcome-hero">
        <div className="brand big">
          <Logo /> Rheo
        </div>
        <h1>The invention record that builds itself while your lab works.</h1>
        <p className="lede">
          Point Rheo at your lab's folders. It reads file names, folders and dates (never the contents), suggests which files belong to each invention, and you confirm them in a five-minute weekly check. When it's time to disclose, you answer a few plain questions and download a package for Yale Ventures.
        </p>
        <ol className="steps-mini">
          <li>Connect a folder</li>
          <li>Name an invention</li>
          <li>Confirm what Rheo found</li>
          <li>Answer the questions and export</li>
        </ol>
      </div>
      <div className="welcome-card">
        {error && <div className="banner error">{error}</div>}
        {!me ? <SignIn onSignedIn={onSignedIn} /> : <Labs me={me} labs={labs} onOpen={onOpen} onSignOut={onSignOut} />}
      </div>
    </div>
  );
}

function SignIn({ onSignedIn }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');
  const [usePw, setUsePw] = useState(false);

  if (!SHARED) {
    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          onSignedIn(await store.signIn({ name: name.trim(), email: email.trim() }));
        }}
      >
        <h2>Start</h2>
        <label className="field">
          Your name
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Elena Marsh" autoFocus />
        </label>
        <label className="field">
          Email <span className="muted">(optional, used for your digest)</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@yale.edu" />
        </label>
        <button className="btn primary wide">Continue</button>
      </form>
    );
  }

  if (sent)
    return (
      <div>
        <h2>Check your email</h2>
        <p>We sent a sign-in link to {email}. Open it on this device to continue.</p>
        <button className="link" onClick={() => setSent(false)}>Use a different email</button>
      </div>
    );

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setErr('');
        try {
          if (usePw) onSignedIn(await store.signInPassword(email.trim(), password));
          else {
            await store.sendLink(email.trim(), name.trim());
            setSent(true);
          }
        } catch (x) {
          setErr(x.message);
        }
      }}
    >
      <h2>Sign in</h2>
      {!usePw && (
        <label className="field">
          Your name
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Elena Marsh" />
        </label>
      )}
      <label className="field">
        Email
        <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@yale.edu" />
      </label>
      {usePw && (
        <label className="field">
          Password
          <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
      )}
      {err && <p className="error-text">{err}</p>}
      <button className="btn primary wide">{usePw ? 'Sign in' : 'Email me a sign-in link'}</button>
      <button type="button" className="link small" onClick={() => setUsePw(!usePw)}>
        {usePw ? 'Use an email link instead' : 'I have a test login'}
      </button>
    </form>
  );
}

function Labs({ me, labs, onOpen, onSignOut }) {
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
    } finally {
      setWorking(false);
    }
  };

  const sample = (l) => {
    const sourceId = uid('s_');
    l.sources.push({ id: sourceId, kind: 'sample', label: 'Sample lab folder', connectedBy: me.id, at: new Date().toISOString() });
    l.files.push(...sampleFiles(sourceId));
    for (const n of SAMPLE_PEOPLE) l.members.push({ id: uid('m_'), name: n, email: '', role: 'member', status: n === 'Priya Raman' ? 'left' : 'active' });
    return l;
  };

  return (
    <div>
      <p className="muted">Signed in as {me.name}{me.email ? ` (${me.email})` : ''}. <button className="link" onClick={onSignOut}>Sign out</button></p>
      {labs.length > 0 && (
        <>
          <h2>Your labs</h2>
          <ul className="lab-list">
            {labs.map((l) => (
              <li key={l.id}>
                <button className="btn wide" onClick={() => onOpen(l.id)}>{l.name}</button>
              </li>
            ))}
          </ul>
        </>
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
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Marsh Lab" />
        </label>
        <label className="field">
          Institution
          <input value={inst} onChange={(e) => setInst(e.target.value)} />
        </label>
        <button className="btn primary wide" disabled={working}>Create lab</button>
      </form>
      {SHARED && (
        <form
          className="join"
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
          <p className="muted small">Your PI can find the code on the Lab page.</p>
          <div className="row">
            <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="Lab code" />
            <button className="btn">Join</button>
          </div>
        </form>
      )}
      <div className="try">
        <p className="small muted">No lab files handy?</p>
        <button className="btn quiet wide" disabled={working} onClick={() => create({ name: 'Sample lab', institution: 'Yale University' }, sample)}>
          Try Rheo on a sample lab folder
        </button>
      </div>
      {err && <p className="error-text">{err}</p>}
    </div>
  );
}
