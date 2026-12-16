// Almacenamiento en el propio móvil (IndexedDB).
const abrir = new Promise((ok, ko) => {
  const r = indexedDB.open('calidad', 1);
  r.onupgradeneeded = () => {
    r.result.createObjectStore('inspecciones', { keyPath: 'id' });
    r.result.createObjectStore('ajustes');
  };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => ko(r.error);
});

async function op(almacen, modo, fn) {
  const db = await abrir;
  return new Promise((ok, ko) => {
    const t = db.transaction(almacen, modo);
    const r = fn(t.objectStore(almacen));
    t.oncomplete = () => ok(r.result);
    t.onerror = t.onabort = () => ko(t.error);
  });
}

export const guardar = i => op('inspecciones', 'readwrite', s => s.put(i));
export const todas = () => op('inspecciones', 'readonly', s => s.getAll());
export const borrar = id => op('inspecciones', 'readwrite', s => s.delete(id));
export const leer = k => op('ajustes', 'readonly', s => s.get(k));
export const poner = (k, v) => op('ajustes', 'readwrite', s => s.put(v, k));
