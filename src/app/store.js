// Where a lab is saved.
// Without Supabase settings, everything is kept in this browser (IndexedDB, which holds far more than localStorage).
// With them, labs live in Supabase so a PI and their lab members share one record,
// and every change is applied to the latest saved copy so two people don't overwrite each other.

import { CONFIG, SHARED } from './config.js';
import { uid } from './util.js';
export { uid };

// How many files one lab can hold. A shared lab is saved as one document, so it gets a lower limit.
export const MAX_FILES = SHARED ? 5000 : 20000;

export function emptyLab({ name, institution, me }) {
  return {
    id: uid('lab_'),
    name,
    institution: institution || 'Yale University',
    createdAt: new Date().toISOString(),
    joinCode: Math.random().toString(36).slice(2, 8).toUpperCase(),
    members: [{ id: me.id, name: me.name, email: me.email || '', role: 'pi', status: 'active' }], // plus position, department, since (for job materials)
    sources: [], // { id, kind: 'folder'|'onedrive'|'sample', label, connectedBy, at, count, ref? }
    files: [], // { id, sourceId, path, name, folder, ext, size, modified, created, author, webUrl }
    inventions: [], // { id, title, summary, keywords, folders, started, contributors, createdAt }
    matches: {}, // invId -> fileId -> { status: 'confirmed'|'skipped', req, owner, by, at }
    answers: {}, // invId -> disclosure answers
    entries: [], // { id, author, date, did, result, process, next, worked, type, invention, visibility, createdAt }
    exports: [], // { invId, at, by, score }
    plan: { status: 'free' }, // 'free' | 'checkout' | 'paid'
    activity: [], // short audit trail: { at, by, text }
  };
}

// ---------- this browser ----------

const LEGACY_KEY = 'rheo-app-v1'; // first builds kept everything in localStorage

let dbPromise;
function db() {
  dbPromise ||= new Promise((resolve, reject) => {
    const req = indexedDB.open('rheo', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).then(async (d) => {
    // Move anything saved by an earlier build across, once.
    try {
      const old = JSON.parse(localStorage.getItem(LEGACY_KEY) || 'null');
      if (old) {
        if (old.me) await idb(d, 'readwrite', (s) => s.put(old.me, 'me'));
        for (const lab of Object.values(old.labs || {})) await idb(d, 'readwrite', (s) => s.put(lab, `lab:${lab.id}`));
        localStorage.removeItem(LEGACY_KEY);
      }
    } catch {
      /* nothing to migrate */
    }
    return d;
  });
  return dbPromise;
}
function idb(d, mode, fn) {
  return new Promise((resolve, reject) => {
    const tx = d.transaction('kv', mode);
    const req = fn(tx.objectStore('kv'));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('This browser would not save the change. It may be out of space.'));
  });
}
const kv = {
  get: async (k) => idb(await db(), 'readonly', (s) => s.get(k)),
  set: async (k, v) => idb(await db(), 'readwrite', (s) => s.put(v, k)),
  del: async (k) => idb(await db(), 'readwrite', (s) => s.delete(k)),
  all: async () => idb(await db(), 'readonly', (s) => s.getAll(IDBKeyRange.bound('lab:', 'lab:￿'))),
};

const local = {
  shared: false,
  async session() {
    const me = await kv.get('me');
    return me && !me.signedOut ? me : null;
  },
  // The same browser keeps the same person id across sign-outs, so their labs and entries stay theirs.
  async signIn({ name, email }) {
    const me = { id: (await kv.get('me'))?.id || uid('u_'), name, email };
    await kv.set('me', me);
    return me;
  },
  async signOut() {
    const me = await kv.get('me');
    if (me) await kv.set('me', { ...me, signedOut: true });
  },
  async listLabs() {
    return (await kv.all()).sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || '')).map((l) => ({ id: l.id, name: l.name }));
  },
  async createLab(fields, me) {
    const lab = emptyLab({ ...fields, me });
    await kv.set(`lab:${lab.id}`, lab);
    return lab;
  },
  async getLab(id) {
    return (await kv.get(`lab:${id}`)) || null;
  },
  async version(id) {
    return (await local.getLab(id))?.updatedAt;
  },
  async update(id, fn) {
    const current = await local.getLab(id);
    if (!current) throw new Error('That lab is no longer saved in this browser.');
    const next = fn(structuredClone(current)) || current;
    next.updatedAt = new Date().toISOString();
    await kv.set(`lab:${id}`, next);
    return next;
  },
  async deleteLab(id) {
    await kv.del(`lab:${id}`);
  },
  async joinLab() {
    throw new Error('Joining a lab needs shared labs to be turned on.');
  },
};

// ---------- Supabase ----------

let clientPromise;
function client() {
  clientPromise ||= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey, { auth: { persistSession: true, detectSessionInUrl: false } })
  );
  return clientPromise;
}

const meFrom = (user) =>
  user && {
    id: user.id,
    email: user.email,
    name: user.user_metadata?.name || user.email?.split('@')[0] || 'You',
  };

const friendly = (error) => {
  const m = error?.message || String(error);
  if (/invalid login credentials/i.test(m)) return new Error('That email and password do not match an account.');
  if (/already registered/i.test(m)) return new Error('That email already has an account. Sign in instead.');
  if (/failed to fetch|networkerror/i.test(m)) return new Error('Could not reach the server. Check your connection and try again.');
  return new Error(m);
};

const remote = {
  shared: true,
  async session() {
    const sb = await client();
    const { data } = await sb.auth.getSession();
    return meFrom(data.session?.user) || null;
  },
  // Returns the signed-in person, or null when the project still asks people to confirm their email first.
  async signUp({ name, email, password }) {
    const sb = await client();
    const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name } } });
    if (error) throw friendly(error);
    return data.session ? meFrom(data.user) : null;
  },
  async signInPassword(email, password) {
    const sb = await client();
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw friendly(error);
    return meFrom(data.user);
  },
  async signOut() {
    const sb = await client();
    await sb.auth.signOut();
  },
  async listLabs() {
    const sb = await client();
    const { data, error } = await sb.from('labs').select('id, name').order('created_at');
    if (error) throw friendly(error);
    return data;
  },
  async createLab(fields, me) {
    const sb = await client();
    const lab = emptyLab({ ...fields, me });
    const { data, error } = await sb.rpc('create_lab', { p_name: lab.name, p_join_code: lab.joinCode, p_data: lab });
    if (error) throw friendly(error);
    return remote.getLab(data);
  },
  async getLab(id) {
    const sb = await client();
    const { data, error } = await sb.from('labs').select('id, data, updated_at').eq('id', id).maybeSingle();
    if (error) throw friendly(error);
    return data && { ...data.data, id: data.id, _version: data.updated_at };
  },
  async version(id) {
    const sb = await client();
    const { data } = await sb.from('labs').select('updated_at').eq('id', id).maybeSingle();
    return data?.updated_at;
  },
  // Apply fn to the newest saved copy; retry if someone else saved in between.
  async update(id, fn) {
    const sb = await client();
    for (let attempt = 0; attempt < 5; attempt++) {
      const current = await remote.getLab(id);
      if (!current) throw new Error('You no longer have access to this lab.');
      const { _version, ...plain } = current;
      const next = fn(structuredClone(plain)) || plain;
      const stamp = new Date().toISOString();
      next.updatedAt = stamp;
      const { data, error } = await sb
        .from('labs')
        .update({ data: next, name: next.name, updated_at: stamp })
        .eq('id', id)
        .eq('updated_at', _version)
        .select('id');
      if (error) throw friendly(error);
      if (data.length) return { ...next, _version: stamp };
    }
    throw new Error('Someone else is editing this lab right now. Try again in a moment.');
  },
  async deleteLab(id) {
    const sb = await client();
    const { error } = await sb.from('labs').delete().eq('id', id);
    if (error) throw friendly(error);
  },
  async joinLab(code, me) {
    const sb = await client();
    const { data, error } = await sb.rpc('join_lab', { p_code: code.trim().toUpperCase(), p_name: me.name, p_email: me.email });
    if (error) throw friendly(error);
    if (!data) throw new Error('No lab has that code. Check it with your PI.');
    return data;
  },
};

export const store = SHARED ? remote : local;
