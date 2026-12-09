// Reading a lab's files. Rheo reads names, folders, sizes, dates and (from Microsoft 365) authors and links.
// It never opens or uploads a file's contents.

import { CONFIG } from './config.js';
import { isJunk, uid } from './util.js';
import { MAX_FILES } from './store.js';

function fileRecord({ sourceId, path, size, modified, created, author, webUrl }) {
  const parts = path.split('/').filter(Boolean);
  const name = parts.pop() || path;
  const dot = name.lastIndexOf('.');
  return {
    id: uid('f_'),
    sourceId,
    path,
    name,
    folder: parts.join(' / '),
    ext: dot > 0 ? name.slice(dot + 1).toLowerCase() : '',
    size: size || 0,
    modified: modified || null,
    created: created || null,
    author: author || null,
    webUrl: webUrl || null,
  };
}

// From <input type="file" webkitdirectory>: works for any folder on the computer,
// including OneDrive, SharePoint, Google Drive or Box folders synced to it.
export function readPickedFolder(fileList, sourceId, room = MAX_FILES) {
  const out = [];
  let skipped = 0;
  for (const f of fileList) {
    const path = f.webkitRelativePath || f.name;
    if (isJunk(path)) continue;
    if (out.length >= room) {
      skipped++;
      continue;
    }
    out.push(fileRecord({ sourceId, path, size: f.size, modified: new Date(f.lastModified).toISOString() }));
  }
  const root = (fileList[0]?.webkitRelativePath || '').split('/')[0] || 'Folder';
  return { root, files: out, skipped };
}

// ---------- Microsoft 365 ----------

let msal;
async function msalApp() {
  if (msal) return msal;
  const { PublicClientApplication } = await import('@azure/msal-browser');
  msal = new PublicClientApplication({
    auth: {
      clientId: CONFIG.msClientId,
      authority: 'https://login.microsoftonline.com/common',
      redirectUri: new URL('auth.html', location.origin + location.pathname).href,
    },
    cache: { cacheLocation: 'sessionStorage' },
  });
  await msal.initialize();
  return msal;
}

const SCOPES = ['User.Read', 'Files.Read.All'];

// Load the sign-in library ahead of the click, so the browser doesn't treat the sign-in window as a blocked popup.
export const msWarm = () => msalApp().catch(() => {});

export async function msToken() {
  const app = await msalApp();
  let account = app.getAllAccounts()[0];
  if (!account) {
    const res = await app.loginPopup({ scopes: SCOPES, prompt: 'select_account' });
    account = res.account;
  }
  try {
    return (await app.acquireTokenSilent({ scopes: SCOPES, account })).accessToken;
  } catch {
    return (await app.acquireTokenPopup({ scopes: SCOPES, account })).accessToken;
  }
}

async function graph(token, url) {
  const res = await fetch(url.startsWith('http') ? url : `https://graph.microsoft.com/v1.0${url}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Microsoft 365 said ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

const SELECT = '$select=id,name,size,folder,file,lastModifiedDateTime,createdDateTime,createdBy,lastModifiedBy,webUrl,parentReference,remoteItem';

// Folders at the top of the person's OneDrive and the folders shared with them (SharePoint / lab drives).
export async function msListRoots(token) {
  const [mine, shared] = await Promise.all([
    graph(token, `/me/drive/root/children?${SELECT}&$top=200`),
    graph(token, `/me/drive/sharedWithMe?$top=200`).catch(() => ({ value: [] })),
  ]);
  const rows = [];
  for (const it of mine.value) if (it.folder) rows.push({ label: `OneDrive / ${it.name}`, driveId: it.parentReference.driveId, itemId: it.id, name: it.name });
  for (const it of shared.value) {
    const r = it.remoteItem;
    if (r?.folder) rows.push({ label: `Shared with me / ${it.name}`, driveId: r.parentReference.driveId, itemId: r.id, name: it.name });
  }
  return rows;
}

// Walk a folder (breadth first, up to `max` files) and return file metadata only.
export async function msReadFolder(token, root, sourceId, max = MAX_FILES, onProgress) {
  const out = [];
  const queue = [{ driveId: root.driveId, itemId: root.itemId, path: root.name }];
  while (queue.length && out.length < max) {
    const { driveId, itemId, path } = queue.shift();
    let url = `/drives/${driveId}/items/${itemId}/children?${SELECT}&$top=200`;
    while (url && out.length < max) {
      const page = await graph(token, url);
      for (const it of page.value) {
        const p = `${path}/${it.name}`;
        if (it.folder) queue.push({ driveId, itemId: it.id, path: p });
        else if (!isJunk(p))
          out.push(
            fileRecord({
              sourceId,
              path: p,
              size: it.size,
              modified: it.lastModifiedDateTime,
              created: it.createdDateTime,
              author: it.createdBy?.user?.displayName || it.lastModifiedBy?.user?.displayName,
              webUrl: it.webUrl,
            })
          );
      }
      url = page['@odata.nextLink'];
      onProgress?.(out.length);
    }
  }
  return out;
}

// ---------- Sample folder for people trying Rheo without their own lab files ----------

// [path, date, size]. A small biomedical engineering lab with two ideas in it and a few planted gaps.
export const SAMPLE = [
  ['Ideas/2025-09 whiteboard - lactate sweat patch sketch.jpg', '2025-09-12', 812000],
  ['Ideas/Microneedle sweat sensor concept - Jamie notes.docx', '2025-09-19', 41000],
  ['Ideas/Hydrogel wound dressing brainstorm.docx', '2024-02-03', 38000],
  ['Sweat patch/Protocols/Electrode printing protocol v2.docx', '2026-01-14', 56000],
  ['Sweat patch/Protocols/Lactate calibration SOP.pdf', '2026-02-02', 210000],
  ['Sweat patch/Data/2026-02-20 calibration run 1.csv', '2026-02-20', 18000],
  ['Sweat patch/Data/2026-03-04 calibration run 2.csv', '2026-03-04', 19000],
  ['Sweat patch/Data/2026-04-11 on-body trial Jamie.xlsx', '2026-04-11', 87000],
  ['Sweat patch/Data/2026-05-02 on-body trial Priya.xlsx', '2026-05-02', 91000],
  ['Sweat patch/Analysis/lactate_fit.py', '2026-05-06', 6000],
  ['Sweat patch/Figures/Fig2 sensitivity curve.png', '2026-05-09', 140000],
  ['Sweat patch/CAD/patch housing rev C.stl', '2026-03-22', 1200000],
  ['Sweat patch/BMES 2026 abstract - sweat lactate patch.docx', '2026-06-30', 29000],
  ['Hydrogel/Protocols/siRNA hydrogel crosslinking protocol.docx', '2024-05-10', 47000],
  ['Hydrogel/Data/Release kinetics day 1-14.xlsx', '2024-08-22', 120000],
  ['Hydrogel/Data/Mouse wound closure imaging.tif', '2025-01-30', 9800000],
  ['Hydrogel/Figures/Release curve.png', '2024-09-01', 98000],
  ['Hydrogel/Thesis chapter 3 - hydrogel delivery (Priya).pdf', '2026-04-28', 2300000],
  ['Admin/Grants/NIH R21 sweat sensing - specific aims.docx', '2025-11-15', 52000],
  ['Admin/Grants/NIH R01 wound healing progress report 2025.pdf', '2025-06-01', 640000],
  ['Admin/Agreements/MTA - Acme polymers PEDOT ink.pdf', '2026-01-05', 330000],
  ['Admin/Lab meeting schedule.xlsx', '2026-08-30', 15000],
  ['Admin/Safety training records.pdf', '2026-01-08', 400000],
  ['Reading/Wearable sensors review 2023.pdf', '2025-10-02', 1900000],
];

export const SAMPLE_PEOPLE = ['Jamie Chen', 'Priya Raman'];

export function sampleFiles(sourceId) {
  return SAMPLE.map(([path, date, size]) =>
    fileRecord({ sourceId, path: `Sample lab/${path}`, size, modified: new Date(date + 'T15:00:00Z').toISOString() })
  );
}

// The same sample as a real zip (with the original dates), so someone can unzip it and connect it as a folder.
export async function sampleZip() {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (const [path, date] of SAMPLE) {
    zip.file(`Sample lab/${path}`, `Placeholder for "${path.split('/').pop()}". Rheo reads only names, folders and dates.\n`, {
      date: new Date(date + 'T15:00:00Z'),
    });
  }
  return zip.generateAsync({ type: 'blob' });
}
