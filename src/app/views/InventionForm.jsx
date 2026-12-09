import { useMemo, useState } from 'react';
import { useLab, go } from '../App.jsx';
import { uid } from '../util.js';
import { suggestKeywords, suggestions, tokens } from '../record.js';

export default function InventionForm({ id }) {
  const { lab, act, busy } = useLab();
  const existing = lab.inventions.find((i) => i.id === id);
  const [title, setTitle] = useState(existing?.title || '');
  const [summary, setSummary] = useState(existing?.summary || '');
  const [keywords, setKeywords] = useState(existing?.keywords || []);
  const [kwInput, setKwInput] = useState('');
  const [started, setStarted] = useState(existing?.started || '');
  const [contributors, setContributors] = useState(existing?.contributors || []);
  const [newPerson, setNewPerson] = useState('');
  const [touchedKw, setTouchedKw] = useState(!!existing);

  const kws = touchedKw ? keywords : suggestKeywords(title, summary);
  const preview = useMemo(() => suggestions(lab, { id: id || 'preview', keywords: kws, started }, 999), [lab, kws.join('|'), started]);

  // Folder names that appear often make good keyword suggestions.
  const folderIdeas = useMemo(() => {
    const count = new Map();
    for (const f of lab.files) for (const t of tokens(f.folder)) count.set(t, (count.get(t) || 0) + 1);
    return [...count.entries()].filter(([t, n]) => n >= 2 && !kws.includes(t)).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([t]) => t);
  }, [lab.files, kws.join('|')]);

  const addKw = (k) => {
    const v = k.trim().toLowerCase();
    if (!v) return;
    setKeywords([...new Set([...kws, v])]);
    setTouchedKw(true);
    setKwInput('');
  };

  const save = async (e) => {
    e.preventDefault();
    let people = contributors;
    const extra = [];
    if (newPerson.trim()) {
      const m = { id: uid('m_'), name: newPerson.trim(), email: '', role: 'member', status: 'active' };
      extra.push(m);
      people = [...people, m.id];
    }
    const inv = { ...(existing || { id: uid('inv_'), createdAt: new Date().toISOString() }), title: title.trim(), summary: summary.trim(), keywords: kws, started, contributors: people };
    await act((l) => {
      l.members.push(...extra);
      l.inventions = existing ? l.inventions.map((i) => (i.id === inv.id ? inv : i)) : [...l.inventions, inv];
      return l;
    }, existing ? `updated ${inv.title}` : `named a new invention: ${inv.title}`);
    go(existing ? `inv/${inv.id}` : 'digest');
  };

  return (
    <div className="page narrow">
      <div className="page-head">
        <h1>{existing ? 'Edit invention' : 'Name an invention'}</h1>
        <p className="muted">Rheo uses the name and keywords to find the files that belong to it. You can change them any time.</p>
      </div>
      <form className="card form" onSubmit={save}>
        <label className="field">
          What do you call it?
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Sweat lactate patch" autoFocus />
        </label>
        <label className="field">
          In a sentence, what is it? <span className="muted">(optional)</span>
          <textarea rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="A wearable microneedle patch that measures lactate in sweat continuously." />
        </label>
        <div className="field">
          Keywords Rheo should look for in file and folder names
          <div className="chips">
            {kws.map((k) => (
              <span key={k} className="chip">
                {k}
                <button type="button" aria-label={`Remove ${k}`} onClick={() => { setKeywords(kws.filter((x) => x !== k)); setTouchedKw(true); }}>×</button>
              </span>
            ))}
            <input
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
              placeholder="Add a keyword"
            />
          </div>
          {folderIdeas.length > 0 && (
            <p className="small muted">
              Words from your folders:{' '}
              {folderIdeas.map((t) => (
                <button type="button" key={t} className="chip ghost" onClick={() => addKw(t)}>+ {t}</button>
              ))}
            </p>
          )}
        </div>
        <label className="field">
          Roughly when did the work start? <span className="muted">(optional)</span>
          <input type="date" value={started} onChange={(e) => setStarted(e.target.value)} />
        </label>
        <div className="field">
          Who worked on it?
          <div className="checks">
            {lab.members.map((m) => (
              <label key={m.id} className="check">
                <input type="checkbox" checked={contributors.includes(m.id)} onChange={(e) => setContributors(e.target.checked ? [...contributors, m.id] : contributors.filter((x) => x !== m.id))} />
                {m.name}
                {m.status === 'left' ? <span className="muted"> (left)</span> : ''}
              </label>
            ))}
          </div>
          <input value={newPerson} onChange={(e) => setNewPerson(e.target.value)} placeholder="Add someone else by name" />
        </div>
        <div className="preview">
          {lab.files.length === 0 ? (
            <p className="small amber">No files connected yet, so Rheo has nothing to search. <a href="#/connect">Connect files</a></p>
          ) : (
            <p className="small">
              <b>{preview.length}</b> of {lab.files.length.toLocaleString()} files look like they belong to this.{' '}
              {preview.slice(0, 3).map((s) => s.file.name).join(', ')}
              {preview.length > 3 ? '…' : ''}
            </p>
          )}
        </div>
        <div className="row end">
          <a className="btn quiet" href={existing ? `#/inv/${existing.id}` : '#/'}>Cancel</a>
          <button className="btn primary" disabled={busy || !title.trim()}>{existing ? 'Save' : 'Save and review matches'}</button>
        </div>
      </form>
    </div>
  );
}
