/**
 * Un `idb-keyval` en memoria para los tests: jsdom no tiene IndexedDB. Como
 * la base de datos de verdad, guarda copias, no los mismos objetos (los
 * archivos sí son los mismos: no cambian), y un objeto que sale varias veces
 * en un valor sigue siendo uno solo en su copia.
 *
 * Se usa con `vi.mock("idb-keyval", () => import("<ruta>/test/idbKeyval"))`.
 */
type Key = readonly (string | number)[];

const copyValue = (value: unknown, copies = new Map<unknown, unknown>()) => {
  if (typeof value !== "object" || value === null || value instanceof Blob) {
    return value;
  }
  const known = copies.get(value);
  if (known) return known;
  if (ArrayBuffer.isView(value)) {
    const copy = (value as Float32Array).slice();
    copies.set(value, copy);
    return copy;
  }
  const copy: Record<string, unknown> | unknown[] = Array.isArray(value)
    ? []
    : {};
  copies.set(value, copy);
  for (const [key, item] of Object.entries(value)) {
    (copy as Record<string, unknown>)[key] = copyValue(item, copies);
  }
  return copy;
};

const records = new Map<string, unknown>();
let failure: Error | null = null;

/** Vacía la base de datos y quita el fallo. */
export const resetFakeDatabase = () => {
  records.clear();
  failure = null;
};

/** Desde ahora, escribir falla con `error` (null = vuelve a funcionar). */
export const failWrites = (error: Error | null) => {
  failure = error;
};

export const storedKeys = () =>
  [...records.keys()].map((key) => JSON.parse(key) as Key);

const write = (entries: readonly (readonly [Key, unknown])[]) => {
  if (failure) throw failure;
  for (const [key, value] of entries) {
    records.set(JSON.stringify(key), copyValue(value));
  }
};

export const createStore = () => null;
export const keys = async () => storedKeys();
export const get = async (key: Key) =>
  copyValue(records.get(JSON.stringify(key)));
export const getMany = async (wanted: readonly Key[]) =>
  Promise.all(wanted.map(get));
export const set = async (key: Key, value: unknown) => write([[key, value]]);
export const setMany = async (entries: readonly [Key, unknown][]) =>
  write(entries);
export const delMany = async (unwanted: readonly Key[]) => {
  for (const key of unwanted) records.delete(JSON.stringify(key));
};
export const del = async (key: Key) => delMany([key]);
