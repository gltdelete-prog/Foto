import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { copyText } from './clipboard';
import { addDays, formatDots, isIsoDate, todayIso } from './dates';
import {
  addStore as addStoreToList,
  baselineCounts,
  isActiveCount,
  buildDayRecord,
  countsEqual,
  entriesFor,
  overlayDraft,
  removeStore,
  renameStore as renameStoreInList,
  summarize,
} from './model';
import { formatReport } from './report';
import { loadPersisted, parseBackup, writeStorage } from './storage';
import { ZERO, type CountField, type Counts, type DayRecord, type Entry, type Persisted, type Stats, type Store, type View } from './types';

export type ToastTone = 'ok' | 'err';

export type ToastState = {
  id: number;
  tone: ToastTone;
  text: string;
};

export type ModalState =
  | { kind: 'unsaved'; from: string; to: string; nextView?: View }
  | { kind: 'delete-day'; date: string }
  | { kind: 'delete-store'; id: string; name: string; unsavedOnly: boolean }
  | { kind: 'import'; data: Persisted; storeCount: number; dayCount: number }
  | { kind: 'copy'; text: string };

type AppContextValue = {
  view: View;
  setView: (view: View) => void;
  date: string;
  today: string;
  dirty: boolean;
  busy: boolean;
  stores: Store[];
  days: Record<string, DayRecord>;
  entries: Entry[];
  stats: Stats;
  toast: ToastState | null;
  modal: ModalState | null;
  requestDate: (iso: string, nextView?: View) => void;
  adjust: (id: string, field: CountField, delta: number) => void;
  save: (copy: boolean) => Promise<void>;
  openDay: (iso: string) => void;
  copySavedDay: (iso: string) => Promise<void>;
  askDeleteDay: (iso: string) => void;
  askDeleteStore: (id: string) => void;
  addStore: (name: string) => boolean;
  renameStore: (id: string, name: string) => string | null;
  exportBackup: () => void;
  importText: (text: string) => void;
  dismissToast: () => void;
  cancelModal: () => void;
  confirmDeleteDay: () => void;
  confirmDeleteStore: () => void;
  confirmImport: () => void;
  resolveUnsaved: (action: 'save' | 'discard') => void;
  copyAgain: () => Promise<void>;
};

const AppContext = createContext<AppContextValue | null>(null);

function sessionFrom(data: Persisted, today: string) {
  const date = data.draft && isIsoDate(data.draft.date) ? data.draft.date : today;
  const base = baselineCounts(data.stores, data.days[date]);
  const counts = data.draft?.date === date ? overlayDraft(base, data.draft.counts, data.stores) : base;
  return { date, counts };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const boot = useState(() => loadPersisted())[0];
  const initial = useState(() => sessionFrom(boot.data, todayIso()))[0];
  const [data, setData] = useState<Persisted>(boot.data);
  const [date, setDate] = useState(initial.date);
  const [counts, setCounts] = useState<Counts>(initial.counts);
  const [view, setView] = useState<View>('fill');
  const [today, setToday] = useState(() => todayIso());
  const [toast, setToast] = useState<ToastState | null>(null);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [busy, setBusy] = useState(false);
  const toastId = useRef(0);
  const warnedStorage = useRef(false);
  const bootWarned = useRef(false);

  const dataRef = useRef(data);
  const dateRef = useRef(date);
  const countsRef = useRef(counts);
  const viewRef = useRef(view);
  const modalRef = useRef(modal);
  const busyRef = useRef(false);
  dataRef.current = data;
  dateRef.current = date;
  countsRef.current = counts;
  viewRef.current = view;
  modalRef.current = modal;

  const baseline = useMemo(
    () => baselineCounts(data.stores, data.days[date]),
    [data.stores, data.days, date],
  );
  const dirty = useMemo(() => !countsEqual(counts, baseline), [counts, baseline]);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  const entries = useMemo(
    () => entriesFor(data.stores, data.days[date], counts),
    [data.stores, data.days, date, counts],
  );
  const stats = useMemo(() => summarize(entries), [entries]);

  const notify = useCallback((tone: ToastTone, text: string) => {
    toastId.current += 1;
    setToast({ id: toastId.current, tone, text });
  }, []);

  const notifyStorageFailure = useCallback(() => {
    if (warnedStorage.current) return;
    warnedStorage.current = true;
    notify('err', 'Браузер не сохраняет данные. Проверьте, что сайт может хранить данные на устройстве.');
  }, [notify]);

  const persist = useCallback(
    (next: Persisted) => {
      dataRef.current = next;
      setData(next);
      const ok = writeStorage(next);
      if (!ok) notifyStorageFailure();
      return ok;
    },
    [notifyStorageFailure],
  );

  useEffect(() => {
    if (boot.warning && !bootWarned.current) {
      bootWarned.current = true;
      notify('err', boot.warning);
    }
  }, [boot.warning, notify]);

  useEffect(() => {
    const next: Persisted = {
      ...dataRef.current,
      draft: { date, counts },
    };
    dataRef.current = next;
    const ok = writeStorage(next);
    if (!ok) notifyStorageFailure();
  }, [date, counts, notifyStorageFailure]);

  useEffect(() => {
    document.title = `Размещения — ${formatDots(date)}`;
  }, [date]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = todayIso();
      setToday((prev) => (prev === next ? prev : next));
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const onBefore = (event: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBefore);
    return () => window.removeEventListener('beforeunload', onBefore);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const applyDate = useCallback((to: string) => {
    const nextCounts = baselineCounts(dataRef.current.stores, dataRef.current.days[to]);
    setDate(to);
    setCounts(nextCounts);
  }, []);

  const persistDay = useCallback(() => {
    const currentDate = dateRef.current;
    const record = buildDayRecord(
      currentDate,
      dataRef.current.stores,
      countsRef.current,
      dataRef.current.days[currentDate],
      new Date().toISOString(),
    );
    const next: Persisted = {
      ...dataRef.current,
      days: { ...dataRef.current.days, [currentDate]: record },
      draft: { date: currentDate, counts: countsRef.current },
    };
    const ok = persist(next);
    return { ok, record, date: currentDate };
  }, [persist]);

  const requestDate = useCallback(
    (iso: string, nextView?: View) => {
      if (!isIsoDate(iso)) return;
      if (iso === dateRef.current) {
        if (nextView) setView(nextView);
        return;
      }
      if (dirtyRef.current) {
        setModal({ kind: 'unsaved', from: dateRef.current, to: iso, nextView });
        return;
      }
      applyDate(iso);
      if (nextView) setView(nextView);
    },
    [applyDate],
  );

  const adjust = useCallback((id: string, field: CountField, delta: number) => {
    setCounts((prev) => {
      const current = prev[id] ?? { ...ZERO };
      const nextValue = Math.max(0, Math.min(999, current[field] + delta));
      if (nextValue === current[field]) return prev;
      return { ...prev, [id]: { ...current, [field]: nextValue } };
    });
  }, []);

  const save = useCallback(
    async (copy: boolean) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      try {
        const saved = persistDay();
        if (!saved.ok) {
          notify('err', 'Не удалось сохранить');
          return;
        }
        if (!copy) {
          notify('ok', 'Сохранено');
          return;
        }
        const lines = saved.record.placements.map((item) => ({
          name: item.storeName,
          places: item.places,
          big: item.big,
          small: item.small,
        }));
        const text = formatReport(saved.date, lines);
        const copied = await copyText(text);
        const active = lines.some((line) => isActiveCount(line));
        if (copied) {
          notify('ok', active ? 'Сохранено и скопировано' : 'Сохранено. Размещений нет — скопирован заголовок');
        } else {
          setModal({ kind: 'copy', text });
        }
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [notify, persistDay],
  );

  const copySavedDay = useCallback(
    async (iso: string) => {
      const day = dataRef.current.days[iso];
      if (!day) {
        notify('err', 'Запись не найдена');
        return;
      }
      const text = formatReport(
        iso,
        day.placements.map((item) => ({
          name: item.storeName,
          places: item.places,
          big: item.big,
          small: item.small,
        })),
      );
      const copied = await copyText(text);
      if (copied) notify('ok', 'Скопировано');
      else setModal({ kind: 'copy', text });
    },
    [notify],
  );

  const copyAgain = useCallback(async () => {
    if (modal?.kind !== 'copy') return;
    const copied = await copyText(modal.text);
    if (copied) {
      setModal(null);
      notify('ok', 'Скопировано');
    }
  }, [modal, notify]);

  const addStore = useCallback(
    (name: string) => {
      const result = addStoreToList(dataRef.current.stores, name);
      if (result.error || result.stores === dataRef.current.stores) {
        notify('err', result.error ?? 'Не удалось добавить магазин');
        return false;
      }
      const created = result.stores[result.stores.length - 1];
      const nextCounts = created
        ? { ...countsRef.current, [created.id]: { ...ZERO } }
        : countsRef.current;
      countsRef.current = nextCounts;
      setCounts(nextCounts);
      persist({
        ...dataRef.current,
        stores: result.stores,
        draft: { date: dateRef.current, counts: nextCounts },
      });
      notify('ok', 'Магазин добавлен');
      return true;
    },
    [notify, persist],
  );

  const renameStore = useCallback(
    (id: string, name: string) => {
      const result = renameStoreInList(dataRef.current.stores, id, name);
      if (result.error) return result.error;
      persist({
        ...dataRef.current,
        stores: result.stores,
        draft: { date: dateRef.current, counts: countsRef.current },
      });
      return null;
    },
    [persist],
  );

  const confirmDeleteStore = useCallback(() => {
    if (modal?.kind !== 'delete-store') return;
    const nextCounts = { ...countsRef.current };
    const savedToday = dataRef.current.days[dateRef.current]?.placements.some((item) => item.storeId === modal.id);
    if (!savedToday) delete nextCounts[modal.id];
    countsRef.current = nextCounts;
    setCounts(nextCounts);
    persist({
      ...dataRef.current,
      stores: removeStore(dataRef.current.stores, modal.id),
      draft: { date: dateRef.current, counts: nextCounts },
    });
    setModal(null);
    notify('ok', 'Магазин удалён из справочника');
  }, [modal, notify, persist]);

  const confirmDeleteDay = useCallback(() => {
    if (modal?.kind !== 'delete-day') return;
    const days = { ...dataRef.current.days };
    delete days[modal.date];
    persist({
      ...dataRef.current,
      days,
      draft: { date: dateRef.current, counts: countsRef.current },
    });
    setModal(null);
    notify('ok', 'Запись удалена');
  }, [modal, notify, persist]);

  const confirmImport = useCallback(() => {
    if (modal?.kind !== 'import') return;
    const imported = modal.data;
    const nextDate = imported.draft && isIsoDate(imported.draft.date) ? imported.draft.date : dateRef.current;
    const base = baselineCounts(imported.stores, imported.days[nextDate]);
    const nextCounts =
      imported.draft?.date === nextDate ? overlayDraft(base, imported.draft.counts, imported.stores) : base;
    countsRef.current = nextCounts;
    setDate(nextDate);
    setCounts(nextCounts);
    persist({ ...imported, draft: { date: nextDate, counts: nextCounts } });
    setModal(null);
    setView('fill');
    notify('ok', 'Копия загружена');
  }, [modal, notify, persist]);

  const resolveUnsaved = useCallback(
    (action: 'save' | 'discard') => {
      const current = modalRef.current;
      if (!current || current.kind !== 'unsaved') return;
      if (action === 'save') {
        const saved = persistDay();
        if (!saved.ok) {
          notify('err', 'Не удалось сохранить');
          return;
        }
      }
      setModal(null);
      applyDate(current.to);
      if (current.nextView) setView(current.nextView);
    },
    [applyDate, notify, persistDay],
  );

  const cancelModal = useCallback(() => setModal(null), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (modalRef.current) {
        if (event.key === 'Escape') {
          event.preventDefault();
          setModal(null);
        }
        return;
      }
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) return;
      if (viewRef.current !== 'fill') return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        requestDate(addDays(dateRef.current, -1));
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        requestDate(addDays(dateRef.current, 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [requestDate]);

  const value = useMemo<AppContextValue>(
    () => ({
      view,
      setView,
      date,
      today,
      dirty,
      busy,
      stores: data.stores,
      days: data.days,
      entries,
      stats,
      toast,
      modal,
      requestDate,
      adjust,
      save,
      openDay: (iso: string) => requestDate(iso, 'fill'),
      copySavedDay,
      askDeleteDay: (iso: string) => setModal({ kind: 'delete-day', date: iso }),
      askDeleteStore: (id: string) => {
        const store = dataRef.current.stores.find((item) => item.id === id);
        if (!store) return;
        const current = countsRef.current[id] ?? { ...ZERO };
        const savedToday = dataRef.current.days[dateRef.current]?.placements.some((item) => item.storeId === id);
        setModal({
          kind: 'delete-store',
          id,
          name: store.name,
          unsavedOnly: isActiveCount(current) && !savedToday,
        });
      },
      addStore,
      renameStore,
      exportBackup: () => {
        const payload: Persisted = {
          ...dataRef.current,
          draft: { date: dateRef.current, counts: countsRef.current },
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `razmeshcheniya-${todayIso()}.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        notify('ok', 'Файл копии скачан');
      },
      importText: (text: string) => {
        const parsed = parseBackup(text);
        if ('error' in parsed) {
          notify('err', parsed.error);
          return;
        }
        setModal({
          kind: 'import',
          data: parsed.data,
          storeCount: parsed.data.stores.length,
          dayCount: Object.keys(parsed.data.days).length,
        });
      },
      dismissToast: () => setToast(null),
      cancelModal,
      confirmDeleteDay,
      confirmDeleteStore,
      confirmImport,
      resolveUnsaved,
      copyAgain,
    }),
    [
      view,
      date,
      today,
      dirty,
      busy,
      data.stores,
      data.days,
      entries,
      stats,
      toast,
      modal,
      requestDate,
      adjust,
      save,
      copySavedDay,
      addStore,
      renameStore,
      notify,
      cancelModal,
      confirmDeleteDay,
      confirmDeleteStore,
      confirmImport,
      resolveUnsaved,
      copyAgain,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used within AppProvider');
  return value;
}
