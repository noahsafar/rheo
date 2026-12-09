import { useRef, useState } from 'react';
import { useLab } from '../App.jsx';
import { CONFIG } from '../config.js';
import { uid, downloadBlob } from '../util.js';
import { readPickedFolder, msToken, msListRoots, msReadFolder, sampleFiles, sampleZip } from '../sources.js';
import { fmtDate } from '../record.js';

export default function Connect() {
  const { lab, me, act, busy } = useLab();
  const input = useRef(null);
  const [ms, setMs] = useState(null); // { token, roots }
  const [msMsg, setMsMsg] = useState('');
  const [progress, setProgress] = useState('');

  // Re-connecting the same folder replaces its earlier listing, so dates and new files stay current.
  const addSource = (src, files) =>
    act((l) => {
      const old = l.sources.find((s) => s.kind === src.kind && s.label === src.label);
      const id = old?.id || uid('s_');
      if (old) {
        const keep = new Map(l.files.filter((f) => f.sourceId === id).map((f) => [f.path, f.id]));
        files.forEach((f) => keep.has(f.path) && (f.id = keep.get(f.path)));
        l.files = l.files.filter((f) => f.sourceId !== id);
      }
      files.forEach((f) => (f.sourceId = id));
      l.files.push(...files);
      const rec = { ...src, id, connectedBy: me.id, at: new Date().toISOString(), count: files.length };
      l.sources = old ? l.sources.map((s) => (s.id === id ? rec : s)) : [...l.sources, rec];
      return l;
    }, `connected ${src.label} (${files.length} files)`);

  const onPick = async (e) => {
    const list = e.target.files;
    if (!list?.length) return;
    const { root, files } = readPickedFolder(list, 'tmp');
    e.target.value = '';
    await addSource({ kind: 'folder', label: root }, files);
  };

  const connectMs = async () => {
    setMsMsg('');
    try {
      const token = await msToken();
      setMs({ token, roots: await msListRoots(token) });
    } catch (x) {
      setMsMsg(x.message);
    }
  };

  const readMs = async (root) => {
    try {
      setProgress('Reading…');
      const files = await msReadFolder(ms.token, root, 'tmp', 3000, (n) => setProgress(`Read ${n} files…`));
      await addSource({ kind: 'onedrive', label: root.label }, files);
      setProgress('');
      setMs(null);
    } catch (x) {
      setProgress('');
      setMsMsg(x.message);
    }
  };

  const remove = (s) =>
    act((l) => {
      l.files = l.files.filter((f) => f.sourceId !== s.id);
      l.sources = l.sources.filter((x) => x.id !== s.id);
      return l;
    }, `disconnected ${s.label}`);

  return (
    <div className="page">
      <div className="page-head">
        <h1>Your lab's files</h1>
        <p className="muted">Rheo reads file names, folders, sizes, dates and authors. It never opens, copies or uploads a file.</p>
      </div>

      <div className="source-grid">
        <section className="card">
          <h2>A folder on this computer</h2>
          <p className="muted small">Works with any OneDrive, SharePoint, Google Drive or Box folder synced to your computer, or a plain folder. Your browser lists the files; nothing is uploaded.</p>
          <input ref={input} type="file" webkitdirectory="" directory="" multiple hidden onChange={onPick} />
          <button className="btn primary" disabled={busy} onClick={() => input.current.click()}>
            Choose a folder
          </button>
        </section>

        <section className="card">
          <h2>Microsoft 365</h2>
          <p className="muted small">Sign in with your Microsoft account, then pick a OneDrive or SharePoint folder. Read-only. Adds each file's author and a link back to it.</p>
          {CONFIG.msClientId ? (
            <button className="btn" onClick={connectMs} disabled={busy}>Sign in to Microsoft 365</button>
          ) : (
            <p className="small amber">Microsoft sign-in isn't switched on for this copy of Rheo yet. Use "Choose a folder" on your synced OneDrive folder in the meantime.</p>
          )}
          {msMsg && <p className="error-text small">{msMsg}</p>}
          {progress && <p className="small">{progress}</p>}
          {ms && (
            <div className="ms-roots">
              <p className="small">Pick the folder that holds your lab's work:</p>
              {ms.roots.length === 0 && <p className="muted small">No folders found.</p>}
              <ul>
                {ms.roots.map((r) => (
                  <li key={r.itemId}>
                    <button className="link" onClick={() => readMs(r)}>{r.label}</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="card">
          <h2>Sample lab folder</h2>
          <p className="muted small">No lab files handy? Add a small sample folder with two projects in it, or download it as a zip to unzip and connect like a real folder.</p>
          <div className="row">
            <button className="btn" disabled={busy || lab.sources.some((s) => s.kind === 'sample')} onClick={() => addSource({ kind: 'sample', label: 'Sample lab folder' }, sampleFiles('tmp'))}>
              Add sample files
            </button>
            <button className="link small" onClick={async () => downloadBlob('Sample lab.zip', await sampleZip())}>Download zip</button>
          </div>
        </section>
      </div>

      <section>
        <h2>What Rheo can see</h2>
        {lab.sources.length === 0 ? (
          <p className="muted">Nothing connected yet.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Source</th>
                <th>Files</th>
                <th>Connected</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {lab.sources.map((s) => (
                <tr key={s.id}>
                  <td>
                    <b>{s.label}</b>
                    <div className="muted small">{{ folder: 'Folder on a computer', onedrive: 'Microsoft 365', sample: 'Sample' }[s.kind]}</div>
                  </td>
                  <td>{lab.files.filter((f) => f.sourceId === s.id).length.toLocaleString()}</td>
                  <td className="small">
                    {fmtDate(s.at)} by {lab.members.find((m) => m.id === s.connectedBy)?.name || 'someone'}
                  </td>
                  <td>
                    <button className="link small" onClick={() => remove(s)}>Disconnect</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {lab.sources.length > 0 && <p className="muted small">To pick up new files, choose the same folder again. Disconnecting removes its file list from Rheo; confirmed records from it stay listed in packages you already exported.</p>}
      </section>

      {lab.files.length > 0 && lab.inventions.length === 0 && (
        <div className="callout">
          <p>Files connected. Next, name an invention so Rheo knows what to look for.</p>
          <a className="btn primary" href="#/new">Name an invention</a>
        </div>
      )}
    </div>
  );
}
