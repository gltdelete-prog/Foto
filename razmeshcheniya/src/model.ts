import { isIsoDate } from './dates';
import { seedStores } from './seed';
import {
  MAX_COUNT,
  ZERO,
  type CountTriple,
  type Counts,
  type DayRecord,
  type Entry,
  type Persisted,
  type Placement,
  type Stats,
  type Store,
} from './types';

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function clampCount(value: unknown): number {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number)) return 0;
  return Math.max(0, Math.min(MAX_COUNT, Math.trunc(number)));
}

export function readCount(
  source: { places?: unknown; big?: unknown; small?: unknown } | undefined,
  legacySum = false,
): CountTriple {
  const big = clampCount(source?.big ?? 0);
  const small = clampCount(source?.small ?? 0);
  const places =
    source && typeof source.places === 'number'
      ? clampCount(source.places)
      : legacySum
        ? Math.min(MAX_COUNT, big + small)
        : 0;
  return { places, big, small };
}

export function isActiveCount(value: { places?: number; big?: number; small?: number } | undefined): boolean {
  if (!value) return false;
  return (value.places ?? 0) > 0 || (value.big ?? 0) > 0 || (value.small ?? 0) > 0;
}

export function normalizeName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export function sameName(a: string, b: string): boolean {
  return normalizeName(a).toLocaleLowerCase('ru-RU') === normalizeName(b).toLocaleLowerCase('ru-RU');
}

export function matchesQuery(name: string, query: string): boolean {
  const needle = query.trim().toLocaleLowerCase('ru-RU');
  if (!needle) return true;
  return name.toLocaleLowerCase('ru-RU').includes(needle);
}

export function reindex(stores: Store[]): Store[] {
  return [...stores]
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'ru'))
    .map((store, index) => ({ ...store, order: index }));
}

export function freshData(): Persisted {
  return { version: 1, stores: seedStores(), days: {}, draft: null };
}

export function addStore(stores: Store[], name: string): { stores: Store[]; error?: string } {
  const nextName = normalizeName(name);
  if (!nextName) return { stores, error: 'Введите название' };
  if (stores.some((store) => sameName(store.name, nextName))) {
    return { stores, error: 'Такой магазин уже есть' };
  }
  return {
    stores: reindex([...stores, { id: createId(), name: nextName, order: stores.length }]),
  };
}

export function renameStore(stores: Store[], id: string, name: string): { stores: Store[]; error?: string } {
  const nextName = normalizeName(name);
  if (!nextName) return { stores, error: 'Введите название' };
  if (stores.some((store) => store.id !== id && sameName(store.name, nextName))) {
    return { stores, error: 'Такой магазин уже есть' };
  }
  if (!stores.some((store) => store.id === id)) return { stores, error: 'Магазин не найден' };
  return {
    stores: stores.map((store) => (store.id === id ? { ...store, name: nextName } : store)),
  };
}

export function removeStore(stores: Store[], id: string): Store[] {
  return reindex(stores.filter((store) => store.id !== id));
}

export function baselineCounts(stores: Store[], day: DayRecord | undefined): Counts {
  const counts: Counts = {};
  const saved = new Map((day?.placements ?? []).map((placement) => [placement.storeId, placement]));
  for (const store of stores) {
    counts[store.id] = readCount(saved.get(store.id), true);
  }
  const ids = new Set(stores.map((store) => store.id));
  for (const placement of day?.placements ?? []) {
    if (ids.has(placement.storeId)) continue;
    counts[placement.storeId] = readCount(placement, true);
  }
  return counts;
}

export function countsEqual(a: Counts, b: Counts): boolean {
  const ids = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const id of ids) {
    const left = a[id] ?? ZERO;
    const right = b[id] ?? ZERO;
    if ((left.places ?? 0) !== (right.places ?? 0) || left.big !== right.big || left.small !== right.small) return false;
  }
  return true;
}

export function overlayDraft(base: Counts, draft: Counts | undefined, stores: Store[]): Counts {
  if (!draft) return base;
  const next: Counts = { ...base };
  const known = new Set([...Object.keys(base), ...stores.map((store) => store.id)]);
  for (const [id, value] of Object.entries(draft)) {
    if (!known.has(id)) continue;
    next[id] = readCount(value, true);
  }
  return next;
}

export function entriesFor(stores: Store[], day: DayRecord | undefined, counts: Counts): Entry[] {
  const saved = new Map((day?.placements ?? []).map((placement) => [placement.storeId, placement]));
  const list: Entry[] = reindex(stores).map((store) => {
    const value = counts[store.id] ?? readCount(saved.get(store.id), true);
    return {
      id: store.id,
      name: store.name,
      ...value,
      orphan: false,
    };
  });
  const ids = new Set(stores.map((store) => store.id));
  for (const placement of day?.placements ?? []) {
    if (ids.has(placement.storeId)) continue;
    const value = counts[placement.storeId] ?? readCount(placement, true);
    if (!isActiveCount(readCount(placement, true)) && !isActiveCount(value)) continue;
    list.push({
      id: placement.storeId,
      name: placement.storeName,
      ...value,
      orphan: true,
    });
  }
  return list;
}

export function summarize(entries: Array<{ places?: number; big: number; small: number }>): Stats {
  let places = 0;
  let big = 0;
  let small = 0;
  let stores = 0;
  for (const entry of entries) {
    const count = entry.places ?? 0;
    places += count;
    big += entry.big;
    small += entry.small;
    if (count > 0 || entry.big > 0 || entry.small > 0) stores += 1;
  }
  return { big, small, total: places, stores };
}

export function buildDayRecord(
  date: string,
  stores: Store[],
  counts: Counts,
  previous: DayRecord | undefined,
  savedAt: string,
): DayRecord {
  const placements: Placement[] = reindex(stores).map((store) => ({
    storeId: store.id,
    storeName: store.name,
    ...readCount(counts[store.id]),
  }));
  const ids = new Set(stores.map((store) => store.id));
  for (const placement of previous?.placements ?? []) {
    if (ids.has(placement.storeId)) continue;
    const next = counts[placement.storeId]
      ? readCount(counts[placement.storeId], true)
      : readCount(placement, true);
    if (!isActiveCount(next)) continue;
    placements.push({
      storeId: placement.storeId,
      storeName: placement.storeName,
      ...next,
    });
  }
  return { date, savedAt, placements };
}

export function sanitizePersisted(input: unknown): Persisted | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const root = input as Record<string, unknown>;
  const hasStores = Array.isArray(root.stores);
  const hasDays = !!root.days && typeof root.days === 'object' && !Array.isArray(root.days);
  if (!hasStores && !hasDays) return null;

  const seenIds = new Set<string>();
  const seenNames = new Set<string>();
  const stores: Store[] = [];
  if (hasStores) {
    for (const item of root.stores as unknown[]) {
      if (!item || typeof item !== 'object') continue;
      const row = item as Record<string, unknown>;
      if (typeof row.id !== 'string' || typeof row.name !== 'string') continue;
      const id = row.id.trim();
      const name = normalizeName(row.name);
      if (!id || !name || seenIds.has(id)) continue;
      const nameKey = name.toLocaleLowerCase('ru-RU');
      if (seenNames.has(nameKey)) continue;
      seenIds.add(id);
      seenNames.add(nameKey);
      const order = typeof row.order === 'number' && Number.isFinite(row.order) ? row.order : stores.length;
      stores.push({ id, name, order });
    }
  }

  const days: Record<string, DayRecord> = {};
  if (hasDays) {
    for (const [key, value] of Object.entries(root.days as Record<string, unknown>)) {
      if (!isIsoDate(key) || !value || typeof value !== 'object') continue;
      const row = value as Record<string, unknown>;
      const rawPlacements = Array.isArray(row.placements) ? row.placements : [];
      const placements: Placement[] = [];
      const seenPlacement = new Set<string>();
      for (const item of rawPlacements) {
        if (!item || typeof item !== 'object') continue;
        const placement = item as Record<string, unknown>;
        if (typeof placement.storeId !== 'string' || typeof placement.storeName !== 'string') continue;
        const storeId = placement.storeId.trim();
        const storeName = normalizeName(placement.storeName);
        if (!storeId || !storeName || seenPlacement.has(storeId)) continue;
        seenPlacement.add(storeId);
        placements.push({
          storeId,
          storeName,
          ...readCount(placement, typeof placement.places !== 'number'),
        });
      }
      days[key] = {
        date: key,
        savedAt: typeof row.savedAt === 'string' ? row.savedAt : new Date(0).toISOString(),
        placements,
      };
    }
  }

  let draft: Persisted['draft'] = null;
  if (root.draft && typeof root.draft === 'object' && !Array.isArray(root.draft)) {
    const row = root.draft as Record<string, unknown>;
    if (typeof row.date === 'string' && isIsoDate(row.date) && row.counts && typeof row.counts === 'object') {
      const counts: Counts = {};
      for (const [id, value] of Object.entries(row.counts as Record<string, unknown>)) {
        if (!value || typeof value !== 'object') continue;
        const pair = value as Record<string, unknown>;
        counts[id] = readCount(pair, typeof pair.places !== 'number');
      }
      draft = { date: row.date, counts };
    }
  }

  return { version: 1, stores: reindex(stores), days, draft };
}
