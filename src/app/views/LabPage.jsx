import { useRef, useState } from 'react';
import { useLab, go } from '../App.jsx';
import { uid, downloadBlob, safeName } from '../util.js';
import { store } from '../store.js';

export default function LabPage() {
  const { lab, me, act, busy, isPI, shared, setError } = useLab();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [copied, setCopied] = useState(false);
  const fileIn = useRef(null);

  const add = async (e) => {
    e.preventDefault();
    await act((l) => {
      l.members.push({ id: uid('m_'), name: name.trim(), email: email.trim(), role: 'member', status: 'active' });
      return l;
    }, `added ${name.trim()} to the lab`);
    setName('');
    setEmail('');
  };
  const setStatus = (id, status) =>
    act((l) => {
      l.members = l.members.map((m) => (m.id === id ? { ...m, status } : m));
      return l;
    }, `marked ${lab.members.find((m) => m.id === id)?.name} as ${status === 'left' ? 'having left' : 'active'}`);

  const appUrl = location.origin + location.pathname;
  const invite = `Join ${lab.name} on Rheo: open ${appUrl}, create an account, and enter the lab code ${lab.joinCode}. Log what you do in a sentence and Rheo turns it into your lab meeting slides and your CV entry.`;

  return (
    <div className="page">
      <div className="page-head">
        <h1>{lab.name}</h1>
        <p className="muted">{lab.institution}</p>
      </div>

      {shared && (
        <section className="card">
          <h2>Invite your lab</h2>
          <p>Lab code: <b className="code">{lab.joinCode}</b></p>
          <p className="small muted">{invite}</p>
          <button className="btn small" onClick={() => { navigator.clipboard.writeText(invite); setCopied(true); }}>{copied ? 'Copied' : 'Copy invite'}</button>
        </section>
      )}

      <section className="card">
        <h2>People</h2>
        <table className="table">
          <thead><tr><th>Name</th><th>Role</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {lab.members.map((m) => (
              <tr key={m.id}>
                <td><b>{m.name}</b>{m.id === me.id && <span className="muted"> (you)</span>}<div className="muted small">{m.email}</div></td>
                <td>{m.role === 'pi' ? 'PI' : 'Member'}</td>
                <td>{m.status === 'left' ? <span className="tag gone">Left</span> : 'Active'}</td>
                <td>{isPI && m.role !== 'pi' && <button className="link small" disabled={busy} onClick={() => setStatus(m.id, m.status === 'left' ? 'active' : 'left')}>{m.status === 'left' ? 'Mark active' : 'Mark as left'}</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {isPI && (
          <form className="row add-person" onSubmit={add}>
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" />
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email (optional)" />
            <button className="btn" disabled={busy}>Add person</button>
          </form>
        )}
        <p className="small muted">Add people who have left too, so their work can be credited. {shared ? 'People who join with the code appear here on their own.' : ''}</p>
      </section>

      <section className="card">
        <h2>Plan</h2>
        <p>{lab.plan?.status === 'paid' ? 'Founding lab pilot. Thank you!' : 'Free while you try it.'} <a href="#/plan">See the founding lab pilot</a></p>
      </section>

      <section className="card">
        <h2>Your data</h2>
        <p className="small muted">Download everything Rheo holds for this lab: file names and dates, inventions, confirmations, answers and entries.</p>
        <div className="row">
          <button className="btn small" onClick={() => downloadBlob(`${safeName(lab.name)} - Rheo data.json`, new Blob([JSON.stringify(lab, null, 2)], { type: 'application/json' }))}>Download lab data</button>
          {!shared && (
            <>
              <input ref={fileIn} type="file" accept="application/json" hidden onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                e.target.value = '';
                let data;
                try {
                  data = JSON.parse(await f.text());
                } catch {
                  data = null;
                }
                if (!data?.members || !Array.isArray(data.files)) return setError('That file is not a Rheo lab download.');
                if (!confirm(`Replace everything in ${lab.name} with the contents of ${f.name}?`)) return;
                await act(() => ({ ...data, id: lab.id }), 'restored lab data from a file');
              }} />
              <button className="btn small quiet" onClick={() => fileIn.current.click()}>Restore from a file</button>
            </>
          )}
          {isPI && (
            <button className="btn small quiet danger" onClick={async () => {
              if (!confirm(`Delete ${lab.name} from Rheo? Your own files are not touched.`)) return;
              await store.deleteLab(lab.id);
              localStorage.removeItem('rheo-last-lab');
              go('labs');
              location.reload();
            }}>Delete lab</button>
          )}
        </div>
      </section>
    </div>
  );
}
