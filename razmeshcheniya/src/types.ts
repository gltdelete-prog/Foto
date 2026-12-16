export type View = 'fill' | 'history' | 'settings';

export type Store = {
  id: string;
  name: string;
  order: number;
};

export type Placement = {
  storeId: string;
  storeName: string;
  big: number;
  small: number;
};

export type DayRecord = {
  date: string;
  savedAt: string;
  placements: Placement[];
};

export type Counts = Record<string, { big: number; small: number }>;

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
  big: number;
  small: number;
  orphan: boolean;
};

export const ZERO = { big: 0, small: 0 } as const;

export const MAX_COUNT = 999;
