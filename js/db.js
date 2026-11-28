'use strict';

const DB_NAME = 'einkaufsliste';
const DB_VERSION = 1;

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

  upsertProduct: (name, unitPrice) =>
    withStore('products', 'readwrite', async (s) => {
      const nameLower = name.trim().toLowerCase();
      const existing = await reqAsPromise(s.get(nameLower));
      if (existing) {
        if (unitPrice !== null && unitPrice !== undefined) existing.unitPrice = unitPrice;
        s.put(existing);
      } else {
        s.put({ nameLower, name: name.trim(), unitPrice: unitPrice ?? null });
      }
    }),
};

window.DB = DB;
