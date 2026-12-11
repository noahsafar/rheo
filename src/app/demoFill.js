// Demo helper: press Tab in an empty box that has a data-demo value to fill it in.
// Press Tab again to move on as usual.
export function installDemoFill(doc = document) {
  doc.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target;
    const v = t && t.dataset && t.dataset.demo;
    if (!v || t.value) return;
    const proto = t.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(t, v);
    t.dispatchEvent(new Event('input', { bubbles: true }));
    e.preventDefault();
  });
}
