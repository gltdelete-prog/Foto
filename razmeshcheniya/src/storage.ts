import { freshData, sanitizePersisted } from './model';
import type { Persisted } from './types';

export const STORAGE_KEY = 'razmeshcheniya.v1';
export const BACKUP_KEY = 'razmeshcheniya.v1.backup';

export type KeyValueStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

let backend: KeyValueStorage | null = null;

export function setStorageBackend(next: KeyValueStorage | null) {
  backend = next;
}

function db(): KeyValueStorage {
  if (backend) return backend;
  if (typeof localStorage !== 'undefined') return localStorage;
  throw new Error('localStorage is not available');
}

export type Loaded = {
  data: Persisted;
  warning?: string;
  source: 'seed' | 'storage' | 'backup';
};

function readKey(key: string): { status: 'missing' } | { status: 'ok'; data: Persisted } | { status: 'corrupt' } {
  let raw: string | null;
  try {
    raw = db().getItem(key);
  } catch {
    return { status: 'corrupt' };
  }
  if (raw === null) return { status: 'missing' };
  try {
    const data = sanitizePersisted(JSON.parse(raw));
    if (!data) return { status: 'corrupt' };
    return { status: 'ok', data };
  } catch {
    return { status: 'corrupt' };
  }
}

export function loadPersisted(): Loaded {
  const primary = readKey(STORAGE_KEY);
  if (primary.status === 'ok') return { data: primary.data, source: 'storage' };
  if (primary.status === 'missing') return { data: freshData(), source: 'seed' };
  const backup = readKey(BACKUP_KEY);
  if (backup.status === 'ok') {
    return {
      data: backup.data,
      source: 'backup',
      warning: 'Сохранённые данные повредились. Открыта предыдущая копия.',
    };
  }
  return {
    data: freshData(),
    source: 'seed',
    warning: 'Не удалось прочитать сохранённые данные. Создан начальный справочник.',
  };
}

export function writeStorage(data: Persisted): boolean {
  try {
    const raw = JSON.stringify(data);
    const current = db().getItem(STORAGE_KEY);
    if (current && current !== raw) db().setItem(BACKUP_KEY, current);
    db().setItem(STORAGE_KEY, raw);
    return true;
  } catch {
    return false;
  }
}

export function parseBackup(text: string): { data: Persisted } | { error: string } {
  if (text.length > 5_000_000) return { error: 'Файл слишком большой' };
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    return { error: 'Файл не является JSON' };
  }
  const data = sanitizePersisted(raw);
  if (!data) return { error: 'В файле нет справочника магазинов и истории' };
  return { data };
}
