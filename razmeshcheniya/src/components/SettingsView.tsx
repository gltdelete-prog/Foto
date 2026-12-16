import { Check, Download, Pencil, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useApp } from '../context';
import { matchesQuery, reindex } from '../model';

export function SettingsView() {
  const { stores, addStore, renameStore, askDeleteStore, exportBackup, importText } = useApp();
  const [name, setName] = useState('');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const ordered = useMemo(() => reindex(stores), [stores]);
  const visible = ordered.filter((store) => matchesQuery(store.name, query));

  const onAdd = (event: FormEvent) => {
    event.preventDefault();
    if (addStore(name)) {
      setName('');
      setQuery('');
    }
  };

  const startEdit = (id: string, current: string) => {
    setEditing(id);
    setDraft(current);
    setError(null);
  };

  const commitEdit = () => {
    if (!editing) return;
    const message = renameStore(editing, draft);
    if (message) {
      setError(message);
      return;
    }
    setEditing(null);
    setError(null);
  };

  return (
    <div className="page">
      <div className="page-intro">
        <h2>Настройки</h2>
        <p>Новые магазины сразу появляются в заполнении. Уже сохранённые дни хранят старые названия.</p>
      </div>

      <section className="panel">
        <h3>Резервная копия</h3>
        <p className="muted">Скачайте JSON, если смените телефон или очистите браузер. В файле справочник и вся история.</p>
        <div className="stack">
          <button type="button" className="btn btn-secondary" onClick={exportBackup}>
            <Download size={18} />
            Скачать копию
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => fileRef.current?.click()}>
            <Upload size={18} />
            Загрузить копию
          </button>
          <input
            ref={fileRef}
            className="file"
            type="file"
            accept="application/json,.json"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (!file) return;
              void file.text().then((text) => importText(text));
            }}
          />
        </div>
      </section>

      <form className="add-form" onSubmit={onAdd}>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Новый магазин"
          aria-label="Название магазина"
          maxLength={100}
          autoComplete="off"
        />
        <button type="submit" className="btn btn-primary add-btn">
          <Plus size={18} />
          Добавить
        </button>
      </form>

      <div className="search-sticky settings-search">
        <label className="search-box">
          <Search size={18} />
          <input
            type="text"
            placeholder="Найти в справочнике"
            value={query}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <p className="search-meta">{ordered.length} магазинов</p>
      </div>

      {ordered.length === 0 ? (
        <div className="empty">
          <p>Справочник пуст. Добавьте первый магазин.</p>
        </div>
      ) : visible.length === 0 ? (
        <div className="empty">
          <p>Ничего не найдено</p>
        </div>
      ) : (
        <ul className="list single">
          {visible.map((store) => (
            <li key={store.id}>
              <article className="card store-row">
                {editing === store.id ? (
                  <form
                    className="rename-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      commitEdit();
                    }}
                  >
                    <input
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      aria-label={`Новое название для ${store.name}`}
                      maxLength={100}
                      autoFocus
                    />
                    <button type="submit" className="icon-btn" aria-label="Сохранить название">
                      <Check size={18} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label="Отменить переименование"
                      onClick={() => {
                        setEditing(null);
                        setError(null);
                      }}
                    >
                      <X size={18} />
                    </button>
                    {error ? <p className="form-error">{error}</p> : null}
                  </form>
                ) : (
                  <>
                    <h3>{store.name}</h3>
                    <button type="button" className="icon-btn" aria-label={`Переименовать ${store.name}`} onClick={() => startEdit(store.id, store.name)}>
                      <Pencil size={18} />
                    </button>
                    <button type="button" className="icon-btn danger" aria-label={`Удалить ${store.name}`} onClick={() => askDeleteStore(store.id)}>
                      <Trash2 size={18} />
                    </button>
                  </>
                )}
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
