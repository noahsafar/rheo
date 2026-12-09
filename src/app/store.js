// Where a lab is saved.
// Without Supabase settings, everything is kept in this browser (localStorage).
// With them, labs live in Supabase so a PI and their lab members share one record,
// and every change is applied to the latest saved copy so two people don't overwrite each other.

import { CONFIG, SHARED } from './config.js';

const LOCAL_KEY = 'rheo-app-v1';
import { uid } from './util.js';
export { uid };

export function emptyLab({ name, institution, me }) {
  return {
    id: uid('lab_'),
    name,
    institution: institution || 'Yale University',
    createdAt: new Date().toISOString(),
    joinCode: Math.random().toString(36).slice(2, 8).toUpperCase(),
    members: [{ id: me.id, name: me.name, email: me.email || '', role: 'pi', status: 'active' }],
    sources: [], // { id, kind: 'folder'|'onedrive'|'sample', label, connectedBy, at, count }
    files: [], // { id, sourceId, path, name, folder, ext, size, modified, created, author, webUrl }
    inventions: [], // { id, title, summary, keywords, started, contributors, createdAt }
    matches: {}, // invId -> fileId -> { status: 'confirmed'|'skipped', req, owner, by, at }
    answers: {}, // invId -> disclosure answers
    entries: [], // { id, author, date, did, result, worked, type, invention, visibility, createdAt }
    exports: [], // { invId, at, by }
    digests: {}, // invId -> ISO date the digest was last cleared
    plan: { status: 'free' }, // 'free' | 'checkout' | 'paid'
    activity: [], // short audit trail: { at, by, text }
  };
}

// ---------- local ----------

function readLocal() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY)) || { me: null, labs: {}, current: null };
  } catch {
    return { me: null, labs: {}, current: null };
  }
}
function writeLocal(db) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(db));
}

const local = {
  shared: false,
  async session() {
    return readLocal().me;
  },
  async signIn({ name, email }) {
    const db = readLocal();
    db.me = db.me || { id: uid('u_'), name, email };
    db.me.name = name;
    db.me.email = email;
    writeLocal(db);
    return db.me;
  },
  async signOut() {
    const db = readLocal();
    db.me = null;
    writeLocal(db);
  },
  async listLabs() {
    return Object.values(readLocal().labs).map((l) => ({ id: l.id, name: l.name }));
  },
  async createLab(fields, me) {
    const db = readLocal();
    const lab = emptyLab({ ...fields, me });
    db.labs[lab.id] = lab;
    writeLocal(db);
    return lab;
  },
  async getLab(id) {
    return readLocal().labs[id] || null;
  },
  async update(id, fn) {
    const db = readLocal();
    const next = fn(structuredClone(db.labs[id]));
    next.updatedAt = new Date().toISOString();
    db.labs[id] = next;
    writeLocal(db);
    return next;
  },
  async deleteLab(id) {
    const db = readLocal();
    delete db.labs[id];
    writeLocal(db);
  },
  async joinLab() {
    throw new Error('Joining a lab needs shared labs to be turned on.');
  },
};

// ---------- Supabase ----------

let clientPromise;
function client() {
  clientPromise ||= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey, { auth: { persistSession: true, detectSessionInUrl: true } })
  );
  return clientPromise;
}

const meFrom = (user) =>
  user && {
    id: user.id,
    email: user.email,
    name: user.user_metadata?.name || user.email?.split('@')[0] || 'You',
  };

const remote = {
  shared: true,
  async session() {
    const sb = await client();
    const { data } = await sb.auth.getSession();
    return meFrom(data.session?.user);
  },
  async sendLink(email, name) {
    const sb = await client();
    const { error } = await sb.auth.signInWithOtp({
      email,
      options: { data: name ? { name } : undefined, emailRedirectTo: location.origin + location.pathname },
    });
    if (error) throw error;
  },
  async signInPassword(email, password) {
    const sb = await client();
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return meFrom(data.user);
  },
  async signOut() {
    const sb = await client();
    await sb.auth.signOut();
  },
  async listLabs() {
    const sb = await client();
    const { data, error } = await sb.from('labs').select('id, name').order('created_at');
    if (error) throw error;
    return data;
  },
  async createLab(fields, me) {
    const sb = await client();
    const lab = emptyLab({ ...fields, me });
    const { data, error } = await sb.rpc('create_lab', { p_name: lab.name, p_join_code: lab.joinCode, p_data: lab });
    if (error) throw error;
    lab.id = data;
    return lab;
  },
  async getLab(id) {
    const sb = await client();
    const { data, error } = await sb.from('labs').select('id, data, updated_at').eq('id', id).maybeSingle();
    if (error) throw error;
    return data && { ...data.data, id: data.id, _version: data.updated_at };
  },
  // Apply fn to the newest saved copy; retry if someone else saved in between.
  async update(id, fn) {
    const sb = await client();
    for (let attempt = 0; attempt < 5; attempt++) {
      const current = await remote.getLab(id);
      const { _version, ...plain } = current;
      const next = fn(structuredClone(plain));
      const stamp = new Date().toISOString();
      next.updatedAt = stamp;
      const { data, error } = await sb
        .from('labs')
        .update({ data: next, name: next.name, updated_at: stamp })
        .eq('id', id)
        .eq('updated_at', _version)
        .select('id');
      if (error) throw error;
      if (data.length) return { ...next, _version: stamp };
    }
    throw new Error('Someone else is editing this lab right now. Try again in a moment.');
  },
  async deleteLab(id) {
    const sb = await client();
    await sb.from('labs').delete().eq('id', id);
  },
  async joinLab(code, me) {
    const sb = await client();
    const { data, error } = await sb.rpc('join_lab', { p_code: code.trim().toUpperCase(), p_name: me.name, p_email: me.email });
    if (error) throw error;
    if (!data) throw new Error('No lab has that code. Check it with your PI.');
    return data;
  },
};

export const store = SHARED ? remote : local;
