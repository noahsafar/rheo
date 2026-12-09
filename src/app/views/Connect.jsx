import { useEffect, useRef, useState } from 'react';
import { useLab } from '../App.jsx';
import { CONFIG } from '../config.js';
import { MAX_FILES } from '../store.js';
import { uid, downloadBlob } from '../util.js';
import { readPickedFolder, msToken, msWarm, msListRoots, msReadFolder, sampleFiles, sampleZip } from '../sources.js';
import { fmtDate } from '../record.js';

export default function Connect() {
  const { lab, me, act, busy, shared } = useLab();
  const input = useRef(null);
  const [ms, setMs] = useState(null); // { token, roots }
  const [msMsg, setMsMsg] = useState('');
  const [progress, setProgress] = useState('');
  const [notice, setNotice] = useState(null); // { tone, text }
  const [open, setOpen] = useState(null); // source id whose files are listed

  useEffect(() => {
    if (CONFIG.msClientId) msWarm();
  }, []);

  // Connecting the same folder again replaces its earlier listing and keeps what was already confirmed.
  const addSource = async (src, files, skipped = 0) => {
    let added = 0;
    await act((l) => {
      const old = l.sources.find((s) => s.kind === src.kind && s.label === src.label);
      const id = old?.id || uid('s_');
      const before = new Map(l.files.filter((f) => f.sourceId === id).map((f) => [f.path, f.id]));
      const others = l.files.filter((f) => f.sourceId !== id);
      const room = Math.max(0, MAX_FILES - others.length);
      if (files.length > room) {
        skipped += files.length - room;
        files = files.slice(0, room);
      }
      for (const f of files) {
        f.sourceId = id;
        if (before.has(f.path)) f.id = before.get(f.path);
        else added++;
      }
      l.files = [...others, ...files];
      const rec = { ...src, id, connectedBy: me.id, at: new Date().toISOString(), count: files.length };
      l.sources = old ? l.sources.map((s) => (s.id === id ? rec : s)) : [...l.sources, rec];
      return l;
    }, `connected ${src.label} (${files.length.toLocaleString()} files)`);
    const dates = files.map((f) => f.modified).filter(Boolean).sort();
    setNotice({
      tone: skipped ? 'warn' : 'ok',
      text:
        `Read ${files.length.toLocaleString()} file${files.length === 1 ? '' : 's'} from ${src.label}` +
        (dates.length ? `, dated ${fmtDate(dates[0])} to ${fmtDate(dates[dates.length - 1])}` : '') +
        (added && added !== files.length ? ` (${added.toLocaleString()} new since last time)` : '') +
        '.' +
        (skipped ? ` ${skipped.toLocaleString()} more were left out because a lab holds up to ${MAX_FILES.toLocaleString()} files. Choose the folder for one project instead of the whole drive.` : ''),
    });
  };

  const onPick = async (e) => {
    const list = e.target.files;
    if (!list?.length) return;
    const { root, files, skipped } = readPickedFolder(list, 'tmp');
    e.target.value = '';
    if (!files.length) return setNotice({ tone: 'warn', text: `No files found in ${root}.` });
    await addSource({ kind: 'folder', label: root }, files, skipped);
  };

  const connectMs = async () => {
    setMsMsg('');
    try {
      const token = await msToken();
      setMs({ token, roots: await msListRoots(token) });
    } catch (x) {
      setMsMsg(/user_cancelled|popup_window_error/.test(x.errorCode || '') ? 'Sign-in was closed before it finished. Try again, and allow the pop-up if your browser asks.' : x.message);
    }
  };

  const readMs = async (root, token = ms?.token) => {
    try {
      setProgress('Reading…');
      const files = await msReadFolder(token, root, 'tmp', MAX_FILES, (n) => setProgress(`Read ${n.toLocaleString()} files…`));
      await addSource({ kind: 'onedrive', label: root.label, ref: { driveId: root.driveId, itemId: root.itemId, name: root.name, label: root.label } }, files);
      setMs(null);
    } catch (x) {
      setMsMsg(x.message);
    } finally {
      setProgress('');
    }
  };

  const refreshMs = async (s) => {
    setMsMsg('');
    try {
      await readMs(s.ref, await msToken());
    } catch (x) {
      setMsMsg(x.message);
    }
  };

  const remove = (s) => {
    if (!confirm(`Disconnect ${s.label}? Rheo forgets its file list, and records confirmed from it leave your inventions. Your files are not touched.`)) return;
    act((l) => {
      l.files = l.files.filter((f) => f.sourceId !== s.id);
      l.sources = l.sources.filter((x) => x.id !== s.id);
      return l;
    }, `disconnected ${s.label}`);
  };

  return (
    <div className="page">
      <div className="page-head">
        <h1>Your lab's files</h1>
        <p className="muted">
          Rheo reads file names, folders, sizes, dates and authors. It never opens, copies or uploads what is inside a file.
          {shared ? ' The list of names and dates is saved to your lab so everyone in it sees the same record.' : ' The list stays in this browser.'}
        </p>
      </div>

      {notice && (
        <div className={`callout ${notice.tone === 'ok' ? 'done' : 'warnbox'}`} role="status">
          <p>{notice.text}</p>
          {lab.inventions.length === 0 ? (
            <a className="btn primary" href="#/new">Next: name an invention</a>
          ) : (
            <a className="btn primary" href="#/digest">See what Rheo found</a>
          )}
        </div>
      )}

      <div className="source-grid">
        <section className="card">
          <h2>A folder on this computer</h2>
          <p className="muted small">
            Any folder works, including a OneDrive, SharePoint, Google Drive, Dropbox or Box folder synced to this computer. Pick the folder that holds one project, or the whole lab.
          </p>
          <input ref={input} type="file" webkitdirectory="" directory="" multiple hidden onChange={onPick} data-testid="folder-input" />
          <button className="btn primary" disabled={busy} onClick={() => input.current.click()}>
            Choose a folder
          </button>
          <p className="muted small">
            Your browser will ask whether to "upload" the folder. That is its wording for letting this page see the list of files. No file contents leave your computer.
          </p>
        </section>

        <section className="card">
          <h2>Microsoft 365</h2>
          <p className="muted small">Sign in with your Microsoft account and pick a OneDrive folder or one shared with you. Read-only. Adds each file's author and a link back to it.</p>
          {CONFIG.msClientId ? (
            <button className="btn" onClick={connectMs} disabled={busy || !!progress}>Sign in to Microsoft 365</button>
          ) : (
            <p className="small amber">Microsoft sign-in is not switched on yet. Until it is, use "Choose a folder" on your synced OneDrive folder. It reads the same files.</p>
          )}
          {msMsg && <p className="error-text small" role="alert">{msMsg}</p>}
          {progress && <p className="small" role="status">{progress}</p>}
          {ms && !progress && (
            <div className="ms-roots">
              <p className="small">Pick the folder that holds your lab's work:</p>
              {ms.roots.length === 0 && <p className="muted small">No folders found in this account.</p>}
              <ul>
                {ms.roots.map((r) => (
                  <li key={r.driveId + r.itemId}>
                    <button className="link" onClick={() => readMs(r)}>{r.label}</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section className="card">
          <h2>Sample lab folder</h2>
          <p className="muted small">No lab files on this computer? Add a small made-up lab with two projects in it. Or download it as a zip, unzip it, and connect it with "Choose a folder" like a real one.</p>
          <div className="row">
            <button className="btn" disabled={busy || lab.sources.some((s) => s.kind === 'sample')} onClick={() => addSource({ kind: 'sample', label: 'Sample lab folder' }, sampleFiles('tmp'))}>
              {lab.sources.some((s) => s.kind === 'sample') ? 'Sample added' : 'Add sample files'}
            </button>
            <button className="link small" onClick={async () => downloadBlob('Sample lab.zip', await sampleZip())}>Download as a zip</button>
          </div>
        </section>
      </div>

      <section>
        <h2>What Rheo can see</h2>
        {lab.sources.length === 0 ? (
          <p className="muted">Nothing connected yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Source</th>
                  <th>Files</th>
                  <th>Connected</th>
                  <th><span className="sr">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {lab.sources.map((s) => {
                  const files = lab.files.filter((f) => f.sourceId === s.id);
                  return (
                    <tr key={s.id}>
                      <td>
                        <b>{s.label}</b>
                        <div className="muted small">{{ folder: 'Folder on a computer', onedrive: 'Microsoft 365', sample: 'Made-up sample' }[s.kind]}</div>
                        {open === s.id && (
                          <ul className="file-peek">
                            {files.slice(0, 40).map((f) => (
                              <li key={f.id}>
                                {f.path} <span className="muted">· {fmtDate(f.modified)}</span>
                              </li>
                            ))}
                            {files.length > 40 && <li className="muted">and {(files.length - 40).toLocaleString()} more</li>}
                          </ul>
                        )}
                      </td>
                      <td>{files.length.toLocaleString()}</td>
                      <td className="small">
                        {fmtDate(s.at)} by {lab.members.find((m) => m.id === s.connectedBy)?.name || 'someone'}
                      </td>
                      <td className="actions">
                        <button className="link small" onClick={() => setOpen(open === s.id ? null : s.id)}>{open === s.id ? 'Hide files' : 'See files'}</button>
                        {s.kind === 'folder' && <button className="link small" onClick={() => input.current.click()}>Check for new files</button>}
                        {s.kind === 'onedrive' && s.ref && CONFIG.msClientId && <button className="link small" disabled={!!progress} onClick={() => refreshMs(s)}>Check for new files</button>}
                        <button className="link small" disabled={busy} onClick={() => remove(s)}>Disconnect</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {lab.sources.some((s) => s.kind === 'folder') && (
          <p className="muted small">To pick up new files from a folder on your computer, choose the same folder again. Rheo keeps everything you already confirmed.</p>
        )}
      </section>
    </div>
  );
}
