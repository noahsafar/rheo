export const uid = (p = '') => p + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

const JUNK = /(^|\/)(\.|~\$|thumbs\.db|desktop\.ini|__macosx|node_modules)/i;
export const isJunk = (path) => JUNK.test(path);

export function downloadBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export const safeName = (s) => (s || 'Rheo').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80);
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
