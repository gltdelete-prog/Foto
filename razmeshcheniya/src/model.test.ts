import { describe, expect, it } from 'vitest';
import { addDays, isIsoDate, weekOf } from './dates';
import {
  addStore,
  baselineCounts,
  buildDayRecord,
  countsEqual,
  entriesFor,
  freshData,
  removeStore,
  renameStore,
  sanitizePersisted,
  summarize,
} from './model';
import { SEED_NAMES, seedStores } from './seed';
import { STORAGE_KEY, loadPersisted, parseBackup, setStorageBackend, writeStorage, type KeyValueStorage } from './storage';
import type { DayRecord } from './types';

function memory(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe('dates', () => {
  it('переходит через границы месяца и високос', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
    expect(isIsoDate('2026-02-31')).toBe(false);
    expect(isIsoDate('2026-12-16')).toBe(true);
  });

  it('начинает неделю с понедельника', () => {
    expect(weekOf('2026-12-16')).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
    ]);
  });
});

describe('stores', () => {
  it('создаёт начальный справочник без повторов', () => {
    const stores = seedStores();
    expect(stores).toHaveLength(46);
    expect(stores.map((store) => store.name)).toEqual([...SEED_NAMES]);
    expect(new Set(stores.map((store) => store.id)).size).toBe(46);
  });

  it('не даёт добавить магазин с тем же названием', () => {
    const result = addStore(seedStores(), '  лахта   центр ');
    expect(result.error).toBe('Такой магазин уже есть');
    const created = addStore(seedStores(), '  Новый   Молл ');
    expect(created.error).toBeUndefined();
    expect(created.stores.at(-1)?.name).toBe('Новый Молл');
  });

  it('переименование не меняет уже сохранённое название', () => {
    const stores = seedStores();
    const first = stores[0];
    expect(first).toBeDefined();
    if (!first) return;
    const day: DayRecord = {
      date: '2026-12-16',
      savedAt: '2026-12-16T08:00:00.000Z',
      placements: [{ storeId: first.id, storeName: first.name, big: 1, small: 0 }],
    };
    const renamed = renameStore(stores, first.id, 'Другое имя');
    expect(renamed.stores.find((store) => store.id === first.id)?.name).toBe('Другое имя');
    expect(day.placements[0]?.storeName).toBe('Лахта Центр');
    expect(stores[0]?.name).toBe('Лахта Центр');
  });

  it('удаление убирает магазин из справочника и оставляет его в истории', () => {
    const stores = seedStores();
    const first = stores[0];
    expect(first).toBeDefined();
    if (!first) return;
    const previous: DayRecord = {
      date: '2026-12-16',
      savedAt: '2026-12-16T08:00:00.000Z',
      placements: [
        { storeId: first.id, storeName: first.name, big: 2, small: 1 },
        { storeId: 'gone', storeName: 'Старый магазин', big: 1, small: 0 },
      ],
    };
    const remaining = removeStore(stores, first.id);
    expect(remaining.some((store) => store.id === first.id)).toBe(false);
    const counts = baselineCounts(remaining, previous);
    const record = buildDayRecord('2026-12-16', remaining, counts, previous, '2026-12-16T12:00:00.000Z');
    expect(record.placements.find((item) => item.storeId === 'gone')?.storeName).toBe('Старый магазин');
    expect(record.placements.find((item) => item.storeId === first.id)?.storeName).toBe('Лахта Центр');

    counts.gone = { places: 0, big: 0, small: 0 };
    const cleared = buildDayRecord('2026-12-16', remaining, counts, previous, '2026-12-16T12:00:00.000Z');
    expect(cleared.placements.find((item) => item.storeId === 'gone')).toBeUndefined();
  });
});

describe('counts', () => {
  it('считает статистику и считает день изменённым только при разнице', () => {
    const stats = summarize([
      { places: 3, big: 2, small: 1 },
      { places: 0, big: 0, small: 0 },
      { places: 1, big: 0, small: 1 },
    ]);
    expect(stats).toEqual({ big: 2, small: 2, total: 4, stores: 2 });
    expect(summarize([{ places: 5, big: 1, small: 1 }]).total).toBe(5);
    expect(countsEqual({ a: { places: 0, big: 1, small: 0 } }, { a: { places: 0, big: 1, small: 0 } })).toBe(true);
    expect(countsEqual({ a: { places: 1, big: 0, small: 0 } }, { a: { places: 0, big: 0, small: 0 } })).toBe(false);
    expect(countsEqual({ a: { places: 0, big: 0, small: 0 } }, {})).toBe(true);
  });

  it('показывает удалённый магазин в дне, но не в справочнике', () => {
    const stores = seedStores().slice(1);
    const day: DayRecord = {
      date: '2026-12-16',
      savedAt: '2026-12-16T08:00:00.000Z',
      placements: [{ storeId: 'seed-01', storeName: 'Лахта Центр', big: 1, small: 2 }],
    };
    const entries = entriesFor(stores, day, baselineCounts(stores, day));
    const orphan = entries.find((entry) => entry.id === 'seed-01');
    expect(orphan).toMatchObject({ name: 'Лахта Центр', places: 3, big: 1, small: 2, orphan: true });
    expect(entries[0]?.orphan).toBe(false);
  });
});

describe('storage', () => {
  it('сохраняет и читает данные, а при порче восстанавливает копию', () => {
    const store = memory();
    setStorageBackend(store);
    try {
    const loaded = loadPersisted();
    expect(loaded.source).toBe('seed');
    expect(loaded.data.stores).toHaveLength(46);
    const saved = {
      ...loaded.data,
      days: {
        '2026-12-16': {
          date: '2026-12-16',
          savedAt: '2026-12-16T08:00:00.000Z',
          placements: [{ storeId: 'seed-01', storeName: 'Лахта Центр', big: 2, small: 0 }],
        },
      },
    };
    expect(writeStorage(saved)).toBe(true);
    expect(
      writeStorage({
        ...saved,
        days: {
          ...saved.days,
          '2026-12-16': {
            date: '2026-12-16',
            savedAt: '2026-12-16T09:00:00.000Z',
            placements: [{ storeId: 'seed-01', storeName: 'Лахта Центр', big: 2, small: 0 }],
          },
        },
      }),
    ).toBe(true);
    store.setItem(STORAGE_KEY, '{broken');
    const restored = loadPersisted();
    expect(restored.source).toBe('backup');
    expect(restored.data.days['2026-12-16']?.placements[0]?.big).toBe(2);
    } finally {
      setStorageBackend(null);
    }
  });

  it('принимает резервную копию и отклоняет мусор', () => {
    const parsed = parseBackup(JSON.stringify(freshData()));
    expect('data' in parsed).toBe(true);
    expect(parseBackup('не json')).toEqual({ error: 'Файл не является JSON' });
    expect(parseBackup('{"foo":1}')).toEqual({ error: 'В файле нет справочника магазинов и истории' });
    const dirty = sanitizePersisted({
      stores: [
        { id: 'a', name: '  Альфа  ', order: 1 },
        { id: 'a', name: 'Дубль id', order: 2 },
        { id: 'b', name: 'альфа', order: 0 },
      ],
      days: {
        '2026-02-31': { placements: [] },
        '2026-12-16': {
          placements: [{ storeId: 'a', storeName: 'Альфа', big: -5, small: 2.8 }],
        },
      },
    });
    expect(dirty?.stores.map((store) => store.name)).toEqual(['Альфа']);
    expect(dirty?.days['2026-02-31']).toBeUndefined();
    expect(dirty?.days['2026-12-16']?.placements[0]).toMatchObject({ places: 2, big: 0, small: 2 });
    const withPlaces = sanitizePersisted({
      stores: [{ id: 'a', name: 'Альфа', order: 0 }],
      days: {
        '2026-12-17': {
          placements: [{ storeId: 'a', storeName: 'Альфа', places: 4, big: 1, small: 1 }],
        },
      },
    });
    expect(withPlaces?.days['2026-12-17']?.placements[0]).toMatchObject({ places: 4, big: 1, small: 1 });
  });
});
