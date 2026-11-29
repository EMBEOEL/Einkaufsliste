'use strict';

const state = {
  lists: [],
  currentListId: null,
  items: [],
  categories: [],
  productImages: {},
};

const collator = new Intl.Collator('de', { sensitivity: 'base' });
const ADD_CATEGORY = '__add__';

const MIN_PREFIX = 3;
const APP_VERSION = '1.8.0';
const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2));

const fmt = (n) =>
  new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format(n || 0);

const isWeightItem = (item) => item.priceType === 'weight';

function itemTotal(item) {
  const price = Number(item.unitPrice || 0);
  const emptyQty = item.quantity === null || item.quantity === undefined || item.quantity === '';
  const qty = emptyQty ? (isWeightItem(item) ? 0 : 1) : Number(item.quantity);
  return isWeightItem(item) ? (price * qty) / 1000 : price * qty;
}

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- Listen ---------- */

async function loadLists() {
  state.lists = (await DB.getLists()).sort((a, b) => a.createdAt - b.createdAt);
  if (state.lists.length === 0) {
    const first = { id: uid(), name: 'Standard', createdAt: Date.now() };
    await DB.addList(first);
    state.lists = [first];
  }
  if (!state.lists.some((l) => l.id === state.currentListId)) {
    state.currentListId = state.lists[0].id;
    localStorage.setItem('currentListId', state.currentListId);
  }
  renderListPicker();
}

function renderListPicker() {
  const sel = document.getElementById('listSelect');
  sel.innerHTML = state.lists
    .map((l) => `<option value="${esc(l.id)}"${l.id === state.currentListId ? ' selected' : ''}>${esc(l.name)}</option>`)
    .join('');
}

async function switchList(id) {
  state.currentListId = id;
  localStorage.setItem('currentListId', id);
  renderListPicker();
  await loadItems();
  restoreDraft();
}

function promptDialog(titleText, value) {
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.innerHTML = `
      <form method="dialog">
        <strong>${esc(titleText)}</strong>
        <input type="text" value="${esc(value || '')}" required>
        <div class="actions">
          <button type="button" class="cancel">Abbrechen</button>
          <button type="submit" class="confirm">OK</button>
        </div>
      </form>`;
    document.body.appendChild(dlg);
    const input = dlg.querySelector('input');
    dlg.querySelector('.cancel').onclick = () => { dlg.close(); };
    dlg.querySelector('form').onsubmit = () => resolve(input.value.trim());
    dlg.addEventListener('close', () => { dlg.remove(); resolve(null); });
    dlg.showModal();
    input.focus();
    input.select();
  });
}

async function confirmDialog(titleText, confirmLabel = 'Löschen') {
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.innerHTML = `
      <form method="dialog">
        <strong>${esc(titleText)}</strong>
        <div class="actions">
          <button type="button" class="cancel" value="no">Abbrechen</button>
          <button type="submit" class="confirm" value="yes">${esc(confirmLabel)}</button>
        </div>
      </form>`;
    document.body.appendChild(dlg);
    dlg.querySelector('.cancel').onclick = () => { dlg.close('no'); };
    dlg.addEventListener('close', () => { dlg.remove(); resolve(dlg.returnValue === 'yes'); });
    dlg.showModal();
  });
}

async function newList() {
  const name = await promptDialog('Name der neuen Einkaufsliste:');
  if (!name) return;
  const list = { id: uid(), name, createdAt: Date.now() };
  await DB.addList(list);
  await loadLists();
  await switchList(list.id);
}

async function renameList() {
  const current = state.lists.find((l) => l.id === state.currentListId);
  if (!current) return;
  const name = await promptDialog('Liste umbenennen:', current.name);
  if (!name) return;
  current.name = name;
  await DB.putList(current);
  renderListPicker();
}

async function deleteList() {
  const current = state.lists.find((l) => l.id === state.currentListId);
  if (!current) return;
  if (!await confirmDialog(`Liste „${current.name}“ mit allen Artikeln löschen?`)) return;
  await DB.deleteList(current.id);
  state.currentListId = null;
  await loadLists();
  await loadItems();
}

async function loadProductImages() {
  const products = await DB.getProducts();
  state.productImages = {};
  for (const p of products) {
    if (p.image) state.productImages[p.nameLower] = p.image;
  }
}

/* ---------- Kategorien ---------- */

async function loadCategories() {
  state.categories = (await DB.getCategories())
    .map((c) => c.name)
    .sort(collator.compare);
}

function categoryOptions(selected) {
  return [
    `<option value=""${!selected ? ' selected' : ''}>– keine –</option>`,
    ...state.categories.map(
      (c) => `<option value="${esc(c)}"${c === selected ? ' selected' : ''}>${esc(c)}</option>`
    ),
    `<option value="${ADD_CATEGORY}">＋ Neue Kategorie …</option>`,
  ].join('');
}

async function handleCategoryChange(select) {
  if (select.value !== ADD_CATEGORY) return;
  const name = await promptDialog('Name der neuen Kategorie:');
  if (!name) {
    select.value = '';
    return;
  }
  if (state.categories.some((c) => c.toLowerCase() === name.toLowerCase())) {
    select.value = state.categories.find((c) => c.toLowerCase() === name.toLowerCase());
    return;
  }
  await DB.addCategory(name);
  await loadCategories();
  select.innerHTML = categoryOptions(name);
}

/* ---------- Artikel ---------- */

function sortItems(items) {
  const mode = localStorage.getItem('sortMode') || 'kategorie';
  return items.slice().sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (mode === 'alpha') return collator.compare(a.name, b.name);
    if (mode === 'kategorie') {
      const c = collator.compare(a.category || '\uffff', b.category || '\uffff');
      if (c !== 0) return c;
    }
    return a.createdAt - b.createdAt;
  });
}

async function loadItems() {
  state.items = await DB.getItems(state.currentListId);
  renderItems();
}

function renderItems() {
  const ul = document.getElementById('itemList');
  const hint = document.getElementById('emptyHint');
  hint.hidden = state.items.length > 0;
  ul.innerHTML = sortItems(state.items)
    .map((it) => {
      const weight = isWeightItem(it);
      const qtyText = weight
        ? it.quantity != null && it.quantity !== ''
          ? `${it.quantity} g`
          : '–'
        : (it.quantity ?? '');
      return `
      <li class="item${it.done ? ' done' : ''}" data-id="${esc(it.id)}">
        <button class="check" title="Gekauft abhaken">✓</button>
        <div class="cell name-cell">
          <span class="col-label">Produkt</span>
          <div class="name-row">
            ${state.productImages[it.name.toLowerCase()]
              ? `<img class="thumb" src="${state.productImages[it.name.toLowerCase()]}" alt="">`
              : ''}
            <span class="name" title="Zum Abhählen/Abwählen anklicken">${esc(it.name)}</span>
          </div>
          ${it.category ? `<span class="cat">${esc(it.category)}</span>` : ''}
        </div>
        <div class="cell">
          <span class="col-label">${weight ? 'Preis/kg' : 'Einzelpreis'}</span>
          <span class="price" title="Preis durch Anklicken bearbeiten">${fmt(it.unitPrice)}</span>
        </div>
        <div class="cell">
          <span class="col-label">${weight ? 'Gramm' : 'Menge'}</span>
          <span class="qty" title="Durch Anklicken bearbeiten">${qtyText}</span>
        </div>
        <div class="cell">
          <span class="col-label">Gesamt</span>
          <span class="total">${fmt(itemTotal(it))}</span>
        </div>
        <button class="edit" title="Artikel bearbeiten">✎</button>
        <button class="delete" title="Artikel löschen">✕</button>
      </li>`;
    })
    .join('');
  let sumDone = 0;
  let sumLeft = 0;
  for (const it of state.items) {
    if (it.done) sumDone += itemTotal(it);
    else sumLeft += itemTotal(it);
  }
  document.getElementById('totalSum').textContent = fmt(sumDone + sumLeft);
  document.getElementById('totalDone').textContent = fmt(sumDone);
  document.getElementById('totalLeft').textContent = fmt(sumLeft);
}

async function toggleDone(id) {
  const item = state.items.find((i) => i.id === id);
  if (!item) return;
  item.done = !item.done;
  await DB.putItem(item);
  renderItems();
}

async function deleteItem(id) {
  await DB.deleteItem(id);
  await loadItems();
}

function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 320;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function applyDialogMode(dlg, mode) {
  dlg.querySelector('[data-mode=piece]').classList.toggle('active', mode === 'piece');
  dlg.querySelector('[data-mode=weight]').classList.toggle('active', mode === 'weight');
  dlg.querySelector('.dlg-price-label').innerHTML =
    mode === 'weight' ? 'Kilopreis (€/kg) <span class="req">*</span>' : 'Einzelpreis (€) <span class="req">*</span>';
  dlg.querySelector('.dlg-qty-label').textContent = mode === 'weight' ? 'Gramm' : 'Menge';
  dlg.querySelector('[name=qty]').placeholder =
    mode === 'weight' ? 'z. B. 500' : 'leer = Einzelpreis';
}

function openEditDialog(id) {
  const item = state.items.find((i) => i.id === id);
  if (!item) return;
  const dlg = document.createElement('dialog');
  dlg.innerHTML = `
    <form method="dialog">
      <strong>Artikel bearbeiten</strong>
      <label>Produktname <span class="req">*</span>
        <input name="name" type="text" value="${esc(item.name)}" required>
      </label>
      <div class="mode-toggle dialog-mode">
        <button type="button" class="mode-btn" data-mode="piece">Stück</button>
        <button type="button" class="mode-btn" data-mode="weight">Gewicht (kg)</button>
      </div>
      <label><span class="dlg-price-label">Einzelpreis (€) <span class="req">*</span></span>
        <input name="price" type="number" min="0" step="0.01" inputmode="decimal" value="${item.unitPrice}" required>
      </label>
      <label><span class="dlg-qty-label">Menge</span>
        <input name="qty" type="number" min="0" step="any" inputmode="decimal" value="${item.quantity ?? ''}" placeholder="leer = Einzelpreis">
      </label>
      <label>Bild
        <span class="image-controls">
          <img class="dlg-thumb" hidden alt="">
          <input name="image" type="file" accept="image/*" capture="environment">
          <button type="button" class="remove-image" hidden>Bild entfernen</button>
        </span>
      </label>
      <label>Kategorie
        <select name="category"></select>
      </label>
      <div class="actions">
        <button type="button" class="cancel">Abbrechen</button>
        <button type="submit" class="confirm">Speichern</button>
      </div>
    </form>`;
  document.body.appendChild(dlg);
  let dlgMode = isWeightItem(item) ? 'weight' : 'piece';
  applyDialogMode(dlg, dlgMode);
  dlg.querySelectorAll('.mode-btn').forEach((btn) =>
    btn.addEventListener('click', () => {
      dlgMode = btn.dataset.mode;
      applyDialogMode(dlg, dlgMode);
    })
  );
  const catSelect = dlg.querySelector('select');
  catSelect.innerHTML = categoryOptions(item.category);
  catSelect.addEventListener('change', () => handleCategoryChange(catSelect));

  const imageInput = dlg.elements.image;
  const dlgThumb = dlg.querySelector('.dlg-thumb');
  const removeImageBtn = dlg.querySelector('.remove-image');
  let pendingImage = state.productImages[item.name.toLowerCase()] || null;
  if (pendingImage) {
    dlgThumb.src = pendingImage;
    dlgThumb.hidden = false;
    removeImageBtn.hidden = false;
  }
  imageInput.addEventListener('change', async () => {
    const file = imageInput.files && imageInput.files[0];
    if (!file) return;
    try {
      pendingImage = await compressImage(file);
      dlgThumb.src = pendingImage;
      dlgThumb.hidden = false;
      removeImageBtn.hidden = false;
    } catch (err) {
      showToast('⚠️ Bild konnte nicht geladen werden');
    }
  });
  removeImageBtn.addEventListener('click', () => {
    pendingImage = null;
    dlgThumb.hidden = true;
    removeImageBtn.hidden = true;
    imageInput.value = '';
  });

  dlg.querySelector('.cancel').onclick = () => dlg.close();
  dlg.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = dlg.elements.name.value.trim();
    const price = dlg.elements.price.value.trim();
    const qty = dlg.elements.qty.value.trim();
    if (!name || price === '' || Number(price) < 0) return;
    if (qty !== '' && Number(qty) < 0) return;
    if (dlgMode === 'weight' && (qty === '' || Number(qty) <= 0)) return;
    item.name = name;
    item.unitPrice = Number(price);
    item.quantity = qty === '' ? null : Number(qty);
    item.priceType = dlgMode;
    item.category = catSelect.value || null;
    await DB.putItem(item);
    await DB.upsertProduct(name, item.unitPrice, item.category, dlgMode);
    await DB.setProductImage(name, pendingImage);
    if (pendingImage) {
      state.productImages[name.toLowerCase()] = pendingImage;
    } else {
      delete state.productImages[name.toLowerCase()];
    }
    dlg.close();
    renderItems();
  });
  dlg.showModal();
  dlg.elements.name.focus();
}

function startInlineEdit(span, item, field, { min, step }) {
  if (span.querySelector('input')) return;
  const current = field === 'unitPrice' ? item.unitPrice : item.quantity;
  const input = document.createElement('input');
  input.type = 'number';
  input.min = min;
  input.step = step;
  input.inputMode = 'decimal';
  input.value = current ?? '';
  span.textContent = '';
  span.appendChild(input);
  input.focus();
  input.select();

  let cancelled = false;
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cancelled = true;
    if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); input.blur(); }
  });

  input.addEventListener('blur', async () => {
    if (cancelled) { renderItems(); return; }
    const raw = input.value.trim();
    if (field === 'unitPrice' && (raw === '' || Number(raw) < 0)) { renderItems(); return; }
    if (field === 'quantity' && raw !== '' && Number(raw) < 0) { renderItems(); return; }
    item[field] = raw === '' ? (field === 'quantity' ? null : Number(raw)) : Number(raw);
    await DB.putItem(item);
    if (field === 'unitPrice') await DB.upsertProduct(item.name, item.unitPrice);
    renderItems();
  });
}

/* ---------- Eingabe-Entwurf (automatisches Speichern) ---------- */

const draftKey = (listId) => 'draft:' + listId;

function saveDraft() {
  if (!state.currentListId) return;
  const draft = {
    name: document.getElementById('inputName').value,
    price: document.getElementById('inputPrice').value,
    qty: document.getElementById('inputQty').value,
    category: document.getElementById('inputCategory').value,
    priceType: formPriceType,
  };
  if (draft.name.trim() || draft.price || draft.qty || draft.category) {
    localStorage.setItem(draftKey(state.currentListId), JSON.stringify(draft));
  } else {
    localStorage.removeItem(draftKey(state.currentListId));
  }
}

function restoreDraft() {
  if (!state.currentListId) return;
  const raw = localStorage.getItem(draftKey(state.currentListId));
  if (!raw) return;
  try {
    const draft = JSON.parse(raw);
    setFormMode(draft.priceType || 'piece');
    document.getElementById('inputName').value = draft.name || '';
    document.getElementById('inputPrice').value = draft.price || '';
    document.getElementById('inputQty').value = draft.qty || '';
    if (draft.category && draft.category !== ADD_CATEGORY) {
      document.getElementById('inputCategory').value = draft.category;
    }
  } catch (err) {
    localStorage.removeItem(draftKey(state.currentListId));
  }
}

function clearDraft() {
  if (state.currentListId) localStorage.removeItem(draftKey(state.currentListId));
}

['input', 'change'].forEach((evt) => {
  ['inputName', 'inputPrice', 'inputQty', 'inputCategory'].forEach((id) => {
    document.getElementById(id).addEventListener(evt, saveDraft);
  });
});

/* ---------- Vorschläge ---------- */

async function showSuggestions() {
  const box = document.getElementById('suggestions');
  const nameInput = document.getElementById('inputName');
  const value = nameInput.value.trim();
  if (value.length < MIN_PREFIX) { box.hidden = true; box.innerHTML = ''; return; }
  const matches = (await DB.suggestProducts(value.slice(0, MIN_PREFIX).toLowerCase()))
    .filter((p) => p.nameLower.includes(value.toLowerCase()))
    .slice(0, 8);
  if (matches.length === 0) { box.hidden = true; box.innerHTML = ''; return; }
  box.innerHTML = matches
    .map(
      (p) => `<li data-name="${esc(p.name)}" data-price="${p.unitPrice ?? ''}" data-category="${esc(p.category || '')}" data-price-type="${esc(p.priceType || 'piece')}">
        <span>${esc(p.name)}${p.category ? ` <small class="sug-cat">${esc(p.category)}</small>` : ''}</span>
        <span class="price">${p.unitPrice != null ? fmt(p.unitPrice) + (p.priceType === 'weight' ? '/kg' : '') : '–'}</span>
      </li>`
    )
    .join('');
  box.hidden = false;
}

function hideSuggestions() {
  const box = document.getElementById('suggestions');
  box.hidden = true;
  box.innerHTML = '';
}

/* ---------- Artikel anlegen ---------- */

let formPriceType = 'piece';

function setFormMode(mode) {
  formPriceType = mode === 'weight' ? 'weight' : 'piece';
  document.getElementById('modePiece').classList.toggle('active', formPriceType === 'piece');
  document.getElementById('modeWeight').classList.toggle('active', formPriceType === 'weight');
  document.getElementById('priceLabel').innerHTML =
    formPriceType === 'weight' ? 'Kilopreis (€/kg) <span class="req">*</span>' : 'Einzelpreis (€) <span class="req">*</span>';
  document.getElementById('qtyLabel').textContent = formPriceType === 'weight' ? 'Gramm' : 'Menge';
  document.getElementById('inputQty').placeholder = formPriceType === 'weight' ? 'z. B. 500' : '1';
}

document.getElementById('modePiece').addEventListener('click', () => { setFormMode('piece'); saveDraft(); });
document.getElementById('modeWeight').addEventListener('click', () => { setFormMode('weight'); saveDraft(); });

async function submitItem(e) {
  e.preventDefault();
  const nameInput = document.getElementById('inputName');
  const priceInput = document.getElementById('inputPrice');
  const qtyInput = document.getElementById('inputQty');
  const catSelect = document.getElementById('inputCategory');
  const name = nameInput.value.trim();
  const price = priceInput.value.trim();
  const qty = qtyInput.value.trim();
  if (!name || price === '' || Number(price) < 0) return;
  if (formPriceType === 'weight' && (qty === '' || Number(qty) <= 0)) {
    showToast('Bitte Grammzahl angeben');
    return;
  }
  const category = catSelect.value === ADD_CATEGORY ? null : catSelect.value || null;

  const existing = state.items.find((i) => i.name.toLowerCase() === name.toLowerCase());
  if (existing) {
    existing.unitPrice = Number(price);
    existing.priceType = formPriceType;
    if (qty !== '') existing.quantity = Number(qty);
    if (category) existing.category = category;
    await DB.putItem(existing);
    await DB.upsertProduct(name, existing.unitPrice, existing.category, existing.priceType);
  } else {
    const item = {
      id: uid(),
      listId: state.currentListId,
      name,
      unitPrice: Number(price),
      quantity: qty === '' ? null : Number(qty),
      priceType: formPriceType,
      category,
      done: false,
      createdAt: Date.now(),
    };
    await DB.addItem(item);
    await DB.upsertProduct(name, item.unitPrice, item.category, item.priceType);
  }
  nameInput.value = '';
  priceInput.value = '';
  qtyInput.value = '';
  clearDraft();
  hideSuggestions();
  nameInput.focus();
  await loadItems();
}

async function openInfoDialog() {
  const [lists, itemCounts] = await Promise.all([DB.getLists(), Promise.all(state.lists.map((l) => DB.getItems(l.id)))]);
  const totalItems = itemCounts.reduce((n, items) => n + items.length, 0);
  const dlg = document.createElement('dialog');
  dlg.innerHTML = `
    <form method="dialog">
      <strong>🛒 Einkaufsliste</strong>
      <p class="info-line">Version <strong>${APP_VERSION}</strong></p>
      <p class="info-line">${lists.length} Liste(n) · ${totalItems} Artikel gespeichert</p>
      <p class="info-line muted">Alle Daten liegen lokal in diesem Gerät (IndexedDB) – offline nutzbar.</p>
      <div class="actions">
        <button type="submit" class="confirm">Schließen</button>
      </div>
    </form>`;
  document.body.appendChild(dlg);
  dlg.addEventListener('close', () => dlg.remove());
  dlg.showModal();
}

/* ---------- Event-Handler ---------- */

document.getElementById('itemForm').addEventListener('submit', submitItem);
document.getElementById('inputName').addEventListener('input', showSuggestions);
document.getElementById('inputName').addEventListener('blur', () => setTimeout(hideSuggestions, 150));
document.getElementById('inputPrice').addEventListener('blur', () => {
  const p = document.getElementById('inputPrice');
  if (p.value !== '') p.value = Number(p.value).toFixed(2);
});

document.getElementById('suggestions').addEventListener('mousedown', (e) => {
  const li = e.target.closest('li');
  if (!li) return;
  e.preventDefault();
  document.getElementById('inputName').value = li.dataset.name;
  setFormMode(li.dataset.priceType || 'piece');
  if (li.dataset.price !== '') {
    document.getElementById('inputPrice').value = Number(li.dataset.price).toFixed(2);
  }
  document.getElementById('inputQty').value = '';
  const catSelect = document.getElementById('inputCategory');
  catSelect.value = li.dataset.category || '';
  hideSuggestions();
  saveDraft();
});

document.getElementById('itemList').addEventListener('click', (e) => {
  const li = e.target.closest('li.item');
  if (!li) return;
  const id = li.dataset.id;
  const item = state.items.find((i) => i.id === id);
  if (!item) return;
  if (e.target.closest('.check') || e.target.closest('.name')) {
    toggleDone(id);
  } else if (e.target.closest('.delete')) {
    deleteItem(id);
  } else if (e.target.closest('.edit')) {
    openEditDialog(id);
  } else if (e.target.closest('.price')) {
    startInlineEdit(e.target.closest('.price'), item, 'unitPrice', { min: 0, step: 0.01 });
  } else if (e.target.closest('.qty')) {
    startInlineEdit(e.target.closest('.qty'), item, 'quantity', { min: 0, step: 'any' });
  }
});

document.getElementById('listSelect').addEventListener('change', (e) => switchList(e.target.value));
document.getElementById('btnNewList').addEventListener('click', newList);
document.getElementById('btnRenameList').addEventListener('click', renameList);
document.getElementById('btnDeleteList').addEventListener('click', deleteList);
document.getElementById('btnInfo').addEventListener('click', openInfoDialog);

document.getElementById('btnExport').addEventListener('click', exportDatabase);

document.getElementById('inputCategory').addEventListener('change', (e) =>
  handleCategoryChange(e.target)
);

const sortSelect = document.getElementById('sortSelect');
sortSelect.value = localStorage.getItem('sortMode') || 'kategorie';
sortSelect.addEventListener('change', () => {
  localStorage.setItem('sortMode', sortSelect.value);
  renderItems();
});

document.getElementById('footerVersion').textContent = `Version ${APP_VERSION}`;

/* ---------- Update ---------- */

const updateBtn = document.getElementById('btnUpdate');

function showUpdateStatus(text) {
  updateBtn.textContent = text;
  updateBtn.title = text;
}

function showToast(text) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = text;
  document.body.appendChild(t);
  setTimeout(() => t.classList.add('show'), 10);
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 400);
  }, 4000);
}

async function fetchRemoteVersion() {
  try {
    const res = await fetch('manifest.json?ts=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()).version || null;
  } catch (err) {
    return null;
  }
}

async function updateServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return;
  if (reg.waiting) reg.waiting.postMessage('SKIP_WAITING');
  await reg.update().catch(() => {});
  if (reg.installing) {
    await new Promise((resolve) => {
      reg.installing.addEventListener('statechange', (e) => {
        if (e.target.state === 'activated' || e.target.state === 'redundant') resolve();
      });
    });
  }
}

function resetUpdateBtn() {
  updateBtn.disabled = false;
  showUpdateStatus('🔄 Update');
}

function navigateToUpdate(version) {
  sessionStorage.setItem('justUpdated', version);
  location.replace('./index.html?v=' + encodeURIComponent(version) + '&ts=' + Date.now());
}

async function clearOldCaches() {
  try {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
  } catch (err) {
    /* Navigation lädt ohnehin network-first */
  }
}

updateBtn.addEventListener('click', async () => {
  updateBtn.disabled = true;
  showUpdateStatus('⏳ …');
  const remoteVersion = await fetchRemoteVersion();
  if (!remoteVersion) {
    showUpdateStatus('⚠️ offline');
    setTimeout(resetUpdateBtn, 3000);
    return;
  }
  if (remoteVersion === APP_VERSION) {
    await updateServiceWorker();
    showUpdateStatus('✓ aktuell');
    setTimeout(resetUpdateBtn, 3000);
    return;
  }
  await updateServiceWorker();
  await clearOldCaches();
  navigateToUpdate(remoteVersion);
});

async function autoUpdateCheck() {
  try {
    const remoteVersion = await fetchRemoteVersion();
    if (!remoteVersion || remoteVersion === APP_VERSION) return;
    if (sessionStorage.getItem('autoUpdated:' + remoteVersion)) return;
    sessionStorage.setItem('autoUpdated:' + remoteVersion, '1');
    await updateServiceWorker();
    await clearOldCaches();
    navigateToUpdate(remoteVersion);
  } catch (err) {
    /* offline oder instabil – nächster Start versucht es wieder */
  }
}

setTimeout(autoUpdateCheck, 1500);

const justUpdated = sessionStorage.getItem('justUpdated');
if (justUpdated) {
  sessionStorage.removeItem('justUpdated');
  showToast(`✓ Aktualisiert auf Version ${justUpdated}`);
}

/* ---------- Export ---------- */

function csvCell(value) {
  const s = String(value ?? '');
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function buildProductsCsv(products) {
  const rows = products
    .slice()
    .sort((a, b) => collator.compare(a.name, b.name))
    .map((p) =>
      [
        p.name,
        p.unitPrice != null ? p.unitPrice.toFixed(2).replace('.', ',') : '',
        p.category || '',
        p.priceType === 'weight' ? 'kg' : 'Stück',
      ]
        .map(csvCell)
        .join(';')
    );
  return ['\ufeffName;Preis;Kategorie;Einheit', ...rows].join('\r\n');
}

function cleanupOldCloudData() {
  ['cloud:googleClientId', 'cloud:pcloudClientId', 'cloud:pcloudToken'].forEach((k) =>
    localStorage.removeItem(k)
  );
}

async function exportDatabase() {
  const products = await DB.getProducts();
  if (products.length === 0) {
    showToast('Noch keine Produkte in der Datenbank');
    return;
  }
  const csv = buildProductsCsv(products);
  const date = new Date().toISOString().slice(0, 10);
  const filename = `einkaufsliste-produkte-${date}.csv`;

  if (navigator.canShare && navigator.canShare({ files: [new File([csv], filename, { type: 'text/csv' })] })) {
    try {
      await navigator.share({
        files: [new File([csv], filename, { type: 'text/csv;charset=utf-8' })],
        title: 'Einkaufsliste-Backup',
        text: 'Backup der Produktdatenbank',
      });
      showToast('✓ Backup geteilt');
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  await saveCsvLocally(csv, filename);
}

/* ---------- Beenden ---------- */

document.getElementById('btnExit').addEventListener('click', async () => {
  if (!await confirmDialog('App beenden? Deine Eingaben sind gespeichert.', 'Beenden')) return;
  window.close();
  setTimeout(() => {
    const overlay = document.createElement('div');
    overlay.className = 'exit-overlay';
    overlay.innerHTML = `
      <div>
        <p class="exit-icon">🛒</p>
        <p><strong>Einkaufsliste beendet.</strong></p>
        <p>Du kannst diese Ansicht schließen oder die App über ihr Icon neu öffnen.</p>
      </div>`;
    overlay.addEventListener('click', () => overlay.remove());
    document.body.appendChild(overlay);
  }, 200);
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

/* ---------- Installation (PWA) ---------- */

const installBanner = document.getElementById('installBanner');
const installBtn = document.getElementById('btnInstall');
const iosHint = document.getElementById('iosHint');
let deferredInstallPrompt = null;
let appAlreadyInstalled = false;

async function detectInstalledApp() {
  try {
    if (navigator.getInstalledRelatedApps) {
      const apps = await navigator.getInstalledRelatedApps();
      if (apps.length > 0) appAlreadyInstalled = true;
    }
  } catch (err) {
    /* nicht unterstützt – untenstehende Checks genügen */
  }
  if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone) {
    appAlreadyInstalled = true;
  }
  if (localStorage.getItem('appInstalled') === '1') {
    appAlreadyInstalled = true;
  }
  if (appAlreadyInstalled) {
    installBanner.hidden = true;
    iosHint.hidden = true;
  }
}

detectInstalledApp();

window.addEventListener('beforeinstallprompt', async (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  await detectInstalledApp();
  if (!appAlreadyInstalled && localStorage.getItem('installDismissed') !== '1') {
    installBanner.hidden = false;
  }
  iosHint.hidden = true;
});

document.getElementById('installDismiss').addEventListener('click', () => {
  installBanner.hidden = true;
  localStorage.setItem('installDismissed', '1');
});

installBtn.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  const { outcome } = await deferredInstallPrompt.userChoice;
  if (outcome === 'accepted') installBtn.hidden = true;
  deferredInstallPrompt = null;
});

window.addEventListener('appinstalled', () => {
  installBanner.hidden = true;
  appAlreadyInstalled = true;
  localStorage.setItem('appInstalled', '1');
});

if (!window.matchMedia('(display-mode: standalone)').matches && !window.navigator.standalone) {
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (isIOS && !appAlreadyInstalled) iosHint.hidden = false;
}

state.currentListId = localStorage.getItem('currentListId');
cleanupOldCloudData();
loadCategories().then(() => {
  document.getElementById('inputCategory').innerHTML = categoryOptions('');
});
loadProductImages().then(() => loadLists()).then(loadItems).then(restoreDraft);
