'use strict';

const DB_NAME = 'einkaufsliste';
const DB_VERSION = 2;

const DEFAULT_CATEGORIES = [
  'Brot',
  'Cerealien',
  'Fisch',
  'Fleischtheke',
  'Getränke',
  'Hygiene',
  'Kühlregal',
  'Milchprodukte',
  'SB-Fleisch',
  'Tee und Kaffee',
  'Tierbedarf',
];

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('lists')) {
        const lists = db.createObjectStore('lists', { keyPath: 'id' });
        lists.createIndex('createdAt', 'createdAt');
      }
      if (!db.objectStoreNames.contains('items')) {
        const items = db.createObjectStore('items', { keyPath: 'id' });
        items.createIndex('listId', 'listId');
      }
      if (!db.objectStoreNames.contains('products')) {
        const products = db.createObjectStore('products', { keyPath: 'nameLower' });
        products.createIndex('nameLower', 'nameLower');
      }
      if (!db.objectStoreNames.contains('categories')) {
        const categories = db.createObjectStore('categories', { keyPath: 'nameLower' });
        categories.createIndex('nameLower', 'nameLower');
        for (const name of DEFAULT_CATEGORIES) {
          categories.put({ nameLower: name.toLowerCase(), name });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function reqAsPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore(store, mode, fn) {
  const db = await openDB();
  try {
    return await new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      let value;
      t.oncomplete = () => resolve(value);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
      Promise.resolve(fn(t.objectStore(store)))
        .then((v) => { value = v; })
        .catch(reject);
    });
  } finally {
    db.close();
  }
}

const DB = {
  getLists: () =>
    withStore('lists', 'readonly', (s) => reqAsPromise(s.getAll())),

  addList: (list) =>
    withStore('lists', 'readwrite', (s) => { s.add(list); }),

  putList: (list) =>
    withStore('lists', 'readwrite', (s) => { s.put(list); }),

  deleteList: (listId) =>
    withStore('lists', 'readwrite', (s) => { s.delete(listId); }).then(() =>
      withStore('items', 'readwrite', (s) =>
        new Promise((resolve, reject) => {
          const cursorReq = s.index('listId').openCursor(IDBKeyRange.only(listId));
          cursorReq.onsuccess = () => {
            const cursor = cursorReq.result;
            if (cursor) { cursor.delete(); cursor.continue(); } else { resolve(); }
          };
          cursorReq.onerror = () => reject(cursorReq.error);
        })
      )
    ),

  getItems: (listId) =>
    withStore('items', 'readonly', (s) =>
      reqAsPromise(s.index('listId').getAll(listId))
    ),

  addItem: (item) => withStore('items', 'readwrite', (s) => { s.add(item); }),

  putItem: (item) => withStore('items', 'readwrite', (s) => { s.put(item); }),

  deleteItem: (id) => withStore('items', 'readwrite', (s) => { s.delete(id); }),

  suggestProducts: (prefix) =>
    withStore('products', 'readonly', (s) =>
      reqAsPromise(s.index('nameLower').getAll(IDBKeyRange.bound(prefix, prefix + '\uffff')))
    ),

  getProducts: () =>
    withStore('products', 'readonly', (s) => reqAsPromise(s.getAll())),

  setProductImage: (name, image) =>
    withStore('products', 'readwrite', async (s) => {
      const nameLower = name.trim().toLowerCase();
      const existing = await reqAsPromise(s.get(nameLower));
      if (existing) {
        if (image) existing.image = image;
        else delete existing.image;
        s.put(existing);
      } else {
        const record = { nameLower, name: name.trim(), unitPrice: null, category: null, priceType: 'piece' };
        if (image) record.image = image;
        s.put(record);
      }
    }),

  upsertProduct: (name, unitPrice, category, priceType) =>
    withStore('products', 'readwrite', async (s) => {
      const nameLower = name.trim().toLowerCase();
      const existing = await reqAsPromise(s.get(nameLower));
      if (existing) {
        if (unitPrice !== null && unitPrice !== undefined) existing.unitPrice = unitPrice;
        if (category) existing.category = category;
        if (priceType) existing.priceType = priceType;
        s.put(existing);
      } else {
        s.put({
          nameLower,
          name: name.trim(),
          unitPrice: unitPrice ?? null,
          category: category || null,
          priceType: priceType || 'piece',
        });
      }
    }),

  getCategories: () =>
    withStore('categories', 'readonly', (s) => reqAsPromise(s.getAll())),

  addCategory: (name) =>
    withStore('categories', 'readwrite', (s) => {
      s.put({ nameLower: name.trim().toLowerCase(), name: name.trim() });
    }),
};

window.DB = DB;
