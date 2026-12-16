export type View = 'fill' | 'history' | 'settings';

export type Store = {
  id: string;
  name: string;
  order: number;
};

export type CountField = 'places' | 'big' | 'small';

export type CountTriple = {
  places: number;
  big: number;
  small: number;
};

export type Placement = {
  storeId: string;
  storeName: string;
  places?: number;
  big: number;
  small: number;
};

export type DayRecord = {
  date: string;
  savedAt: string;
  placements: Placement[];
};

export type Counts = Record<string, CountTriple>;

export type Draft = {
  date: string;
  counts: Counts;
};

export type Persisted = {
  version: 1;
  stores: Store[];
  days: Record<string, DayRecord>;
  draft: Draft | null;
};

export type Stats = {
  big: number;
  small: number;
  total: number;
  stores: number;
};

export type Entry = {
  id: string;
  name: string;
  places: number;
  big: number;
  small: number;
  orphan: boolean;
};

export const ZERO: CountTriple = { places: 0, big: 0, small: 0 };

export const MAX_COUNT = 999;
