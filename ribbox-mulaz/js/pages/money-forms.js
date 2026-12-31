// Shared bits for money screens: snap a receipt photo, smart category field.
import { suggestCategory, CATEGORIES } from '../core/ledger.js';
import { esc } from '../core/util.js';

export function categoryField(value = '') {
  return `<div class="fld glow-edge smart"><label for="f_category">Category <span class="smart-tag">Auto</span></label>
    <select id="f_category" name="category" required>${CATEGORIES.map((c) => `<option${c === value ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select>
    <small id="cat-hint">Type a description and the system picks the category.</small></div>`;
}

export function wireSmartCategory(form) {
  const desc = form.elements.desc; const cat = form.elements.category; const hint = form.querySelector('#cat-hint');
  let touched = false;
  cat.addEventListener('change', () => { touched = true; });
  desc?.addEventListener('input', () => {
    const s = suggestCategory(desc.value);
    if (s && !touched) { cat.value = s; hint.textContent = `Picked “${s}” from the description. Change it if needed.`; }
  });
}

export function photoField() {
  return `<div class="fld full"><label for="f_photo">Photo of the receipt or bill</label><input id="f_photo" type="file" accept="image/*" capture="environment"><small>Optional. Kept on this device with the record.</small><img class="snap" hidden alt="Receipt photo"></div>`;
}

// Shrink the photo so it fits in device storage.
export function readPhoto(form) {
  const file = form.querySelector('#f_photo')?.files?.[0];
  if (!file) return Promise.resolve(null);
  return new Promise((res) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, 900 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', 0.6)); URL.revokeObjectURL(img.src);
    };
    img.onerror = () => res(null);
    img.src = URL.createObjectURL(file);
  });
}
