import { useMemo, useState } from 'react';
import { useLab, go } from '../App.jsx';
import { uid } from '../util.js';
import { suggestKeywords, suggestions, tokens, folderTree, isGenericWord } from '../record.js';

export default function InventionForm({ id }) {
  const { lab, act, busy } = useLab();
  const existing = lab.inventions.find((i) => i.id === id);
  const [title, setTitle] = useState(existing?.title || '');
  const [summary, setSummary] = useState(existing?.summary || '');
  const [keywords, setKeywords] = useState(existing?.keywords || []);
  const [kwInput, setKwInput] = useState('');
  const [folders, setFolders] = useState(existing?.folders || []);
  const [started, setStarted] = useState(existing?.started || '');
  const [contributors, setContributors] = useState(existing?.contributors || []);
  const [newPerson, setNewPerson] = useState('');
  const [touchedKw, setTouchedKw] = useState(!!existing);

  // Until the person edits the keywords, they follow the title.
  const kws = touchedKw ? keywords : suggestKeywords(title);
  const kwKey = kws.join('|');
  const folderKey = folders.join('|');
  const preview = useMemo(
    () => suggestions({ ...lab, matches: {} }, { id: 'preview', keywords: kws, folders, started }, Infinity),
    [lab.files, kwKey, folderKey, started]
  );
  const tree = useMemo(() => folderTree(lab.files), [lab.files]);

  // Words that come up often in the lab's folder names make good keywords.
  const folderIdeas = useMemo(() => {
    const count = new Map();
    // Skip the top folder (usually the lab's own name) and words like "data" that every project has.
    for (const f of tree) if (f.depth > 1) for (const t of new Set(tokens(f.name))) if (t.length > 2 && !isGenericWord(t)) count.set(t, (count.get(t) || 0) + f.n);
    return [...count.entries()].filter(([t]) => !kws.includes(t)).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([t]) => t);
  }, [tree, kwKey]);

  const addKw = (k) => {
    const v = k.trim().toLowerCase();
    setKwInput('');
    if (!v || kws.includes(v)) return;
    setKeywords([...kws, v]);
    setTouchedKw(true);
  };
  const removeKw = (k) => {
    setKeywords(kws.filter((x) => x !== k));
    setTouchedKw(true);
  };
  const toggleFolder = (path, on) => setFolders(on ? [...folders, path] : folders.filter((f) => f !== path));

  const save = async (e) => {
    e.preventDefault();
    const typed = kwInput.trim().toLowerCase();
    const finalKws = typed && !kws.includes(typed) ? [...kws, typed] : kws;
    const extra = [];
    let people = contributors;
    if (newPerson.trim()) {
      const m = { id: uid('m_'), name: newPerson.trim(), email: '', role: 'member', status: 'active' };
      extra.push(m);
      people = [...people, m.id];
    }
    const inv = {
      ...(existing || { id: uid('inv_'), createdAt: new Date().toISOString() }),
      title: title.trim(),
      summary: summary.trim(),
      keywords: finalKws,
      folders,
      started,
      contributors: people,
    };
    await act((l) => {
      l.members.push(...extra);
      l.inventions = l.inventions.some((i) => i.id === inv.id) ? l.inventions.map((i) => (i.id === inv.id ? inv : i)) : [...l.inventions, inv];
      return l;
    }, existing ? `updated ${inv.title}` : `named a new invention: ${inv.title}`);
    go(existing ? `inv/${inv.id}` : lab.files.length ? 'digest' : 'connect');
  };

  const share = lab.files.length ? preview.length / lab.files.length : 0;

  return (
    <div className="page narrow">
      <div className="page-head">
        <h1>{existing ? 'Edit invention' : 'Name an invention'}</h1>
        <p className="muted">Rheo uses the keywords and folders to find the files that belong to it. You can change them any time.</p>
      </div>
      <form className="card form" onSubmit={save}>
        <label className="field">
          What do you call it?
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Sweat lactate patch" data-demo="Sweat lactate patch" autoFocus={!existing} />
        </label>
        <label className="field">
          <span>In a sentence, what is it? <span className="muted">(optional)</span></span>
          <textarea rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="A wearable patch that measures lactate in sweat continuously." data-demo="A wearable patch that measures lactate in sweat continuously." />
        </label>
        <div className="field">
          <label htmlFor="kw">Words Rheo should look for in file and folder names</label>
          <div className="chips">
            {kws.map((k) => (
              <span key={k} className="chip">
                {k}
                <button type="button" aria-label={`Remove ${k}`} onClick={() => removeKw(k)}>×</button>
              </span>
            ))}
            <input
              id="kw"
              className="chip-input"
              value={kwInput}
              onChange={(e) => setKwInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ',') {
                  e.preventDefault();
                  addKw(kwInput);
                }
              }}
              onBlur={() => addKw(kwInput)}
              placeholder={kws.length ? 'Add another' : 'Type a word and press Enter'}
            />
          </div>
          {folderIdeas.length > 0 && (
            <p className="small muted ideas">
              From your folder names:{' '}
              {folderIdeas.map((t) => (
                <button type="button" key={t} className="chip ghost" onClick={() => addKw(t)}>+ {t}</button>
              ))}
            </p>
          )}
        </div>
        {tree.length > 0 && (
          <details className="folders" open={folders.length > 0}>
            <summary>
              Or pick the folders that belong to it <span className="muted">({folders.length ? `${folders.length} picked` : 'optional'})</span>
            </summary>
            <p className="muted small">Useful when file names don't mention the project. Everything inside a picked folder is suggested.</p>
            <ul>
              {tree.slice(0, 120).map((f) => (
                <li key={f.path} style={{ paddingLeft: (f.depth - 1) * 18 }}>
                  <label className="check">
                    <input type="checkbox" checked={folders.includes(f.path)} onChange={(e) => toggleFolder(f.path, e.target.checked)} />
                    <span>{f.name} <span className="muted small">{f.n.toLocaleString()} file{f.n === 1 ? '' : 's'}</span></span>
                  </label>
                </li>
              ))}
            </ul>
            {tree.length > 120 && <p className="muted small">Showing the first 120 folders.</p>}
          </details>
        )}
        <label className="field">
          <span>Roughly when did the work start? <span className="muted">(optional)</span></span>
          <input type="date" value={started} onChange={(e) => setStarted(e.target.value)} style={{ maxWidth: 220 }} />
        </label>
        <fieldset className="field plain">
          <legend>Who worked on it?</legend>
          <div className="checks">
            {lab.members.map((m) => (
              <label key={m.id} className="check">
                <input type="checkbox" checked={contributors.includes(m.id)} onChange={(e) => setContributors(e.target.checked ? [...contributors, m.id] : contributors.filter((x) => x !== m.id))} />
                <span>{m.name}{m.status === 'left' ? <span className="muted"> (left)</span> : ''}</span>
              </label>
            ))}
          </div>
          <input value={newPerson} onChange={(e) => setNewPerson(e.target.value)} placeholder="Add someone else by name" aria-label="Add someone else by name" />
        </fieldset>
        <div className="preview" role="status">
          {lab.files.length === 0 ? (
            <p className="small amber">No files connected yet, so Rheo has nothing to search. You can save this and <a href="#/connect">connect files</a> next.</p>
          ) : (
            <>
              <p className="small">
                <b>{preview.length.toLocaleString()}</b> of {lab.files.length.toLocaleString()} files look like they belong to this
                {preview.length ? ': ' : '.'}
                {preview.slice(0, 3).map((s) => s.file.name).join(', ')}
                {preview.length > 3 ? '…' : ''}
              </p>
              {preview.length === 0 && (kws.length > 0 || folders.length > 0) && <p className="small amber">Nothing matches yet. Try a word from your folder names, or pick the folders above.</p>}
              {share > 0.6 && lab.files.length > 50 && <p className="small amber">That is more than half of everything. Remove a broad word so Rheo suggests only this project's files.</p>}
            </>
          )}
        </div>
        <div className="row end">
          <a className="btn quiet" href={existing ? `#/inv/${existing.id}` : '#/'}>Cancel</a>
          <button className="btn primary" disabled={busy || !title.trim()}>{existing ? 'Save' : lab.files.length ? 'Save and review matches' : 'Save'}</button>
        </div>
      </form>
    </div>
  );
}
