import { describe, expect, it } from 'vitest';
import { pluralPlaces, formatReport } from './report';

describe('pluralPlaces', () => {
  it('склоняет место, места и мест', () => {
    expect(pluralPlaces(0)).toBe('мест');
    expect(pluralPlaces(1)).toBe('место');
    expect(pluralPlaces(2)).toBe('места');
    expect(pluralPlaces(3)).toBe('места');
    expect(pluralPlaces(4)).toBe('места');
    expect(pluralPlaces(5)).toBe('мест');
    expect(pluralPlaces(11)).toBe('мест');
    expect(pluralPlaces(12)).toBe('мест');
    expect(pluralPlaces(14)).toBe('мест');
    expect(pluralPlaces(21)).toBe('место');
    expect(pluralPlaces(22)).toBe('места');
    expect(pluralPlaces(25)).toBe('мест');
    expect(pluralPlaces(101)).toBe('место');
    expect(pluralPlaces(104)).toBe('места');
    expect(pluralPlaces(111)).toBe('мест');
  });
});

describe('formatReport', () => {
  it('собирает список точно в нужном формате', () => {
    const text = formatReport('2026-12-16', [
      { name: 'ИМ Центр', big: 2, small: 1 },
      { name: 'Гранд Каньон', big: 2, small: 1 },
      { name: 'Ривер Хаус', big: 2, small: 0 },
      { name: 'ОКЕЙ Пулково', big: 0, small: 1 },
      { name: 'Лахта Центр', big: 1, small: 0 },
      { name: 'Пустой', big: 0, small: 0 },
    ]);

    expect(text).toBe(`СПИСОК РАЗМЕЩЕНИЙ — 16.12.2026

1. ИМ Центр — 3 места — 2б и 1м
2. Гранд Каньон — 3 места — 2б и 1м
3. Ривер Хаус — 2 места — 2б
4. ОКЕЙ Пулково — 1 место — 1м
5. Лахта Центр — 1 место — 1б`);
  });

  it('пишет только тот тип мест, который есть', () => {
    expect(formatReport('2026-12-01', [{ name: 'Лео Молл', big: 0, small: 1 }])).toContain('Лео Молл — 1 место — 1м');
    expect(formatReport('2026-12-01', [{ name: 'Ривер Хаус', big: 2, small: 0 }])).toContain('Ривер Хаус — 2 места — 2б');
    expect(formatReport('2026-12-01', [{ name: 'ОКЕЙ 42', big: 1, small: 0 }])).toContain('ОКЕЙ 42 — 1 место — 1б');
  });

  it('оставляет только заголовок, если размещений нет', () => {
    expect(formatReport('2026-03-05', [])).toBe('СПИСОК РАЗМЕЩЕНИЙ — 05.03.2026');
  });

  it('берёт количество мест из отдельного счётчика', () => {
    const text = formatReport('2026-12-16', [
      { name: 'ИМ Центр', places: 5, big: 2, small: 1 },
      { name: 'Гранд Каньон', places: 2, big: 0, small: 0 },
      { name: 'Ривер Хаус', places: 0, big: 2, small: 0 },
      { name: 'Пустой', places: 0, big: 0, small: 0 },
    ]);

    expect(text).toBe(`СПИСОК РАЗМЕЩЕНИЙ — 16.12.2026

1. ИМ Центр — 5 мест — 2б и 1м
2. Гранд Каньон — 2 места
3. Ривер Хаус — 2б`);
  });
});
