import { Search, X } from 'lucide-react';
import { memo, useMemo, useState } from 'react';
import { useApp } from '../context';
import { matchesQuery } from '../model';
import type { CountField, Entry } from '../types';
import { CalendarBar } from './CalendarBar';
import { Stepper } from './Stepper';

const StoreCard = memo(function StoreCard({
  entry,
  onAdjust,
}: {
  entry: Entry;
  onAdjust: (id: string, field: CountField, delta: number) => void;
}) {
  const filled = entry.places > 0 || entry.big > 0 || entry.small > 0;
  const pill = entry.places > 0 ? entry.places : entry.big + entry.small;
  return (
    <article className={filled ? 'card active' : 'card'} data-store={entry.name}>
      <header className="card-head">
        <h3>{entry.name}</h3>
        {pill > 0 ? <span className="pill">{pill}</span> : null}
      </header>
      {entry.orphan ? <p className="orphan-note">Нет в справочнике, в этом дне останется</p> : null}
      <div className="lane places">
        <div className="lane-title">
          <span className="badge">№</span>
          <span>Места</span>
        </div>
        <Stepper value={entry.places} label={`${entry.name}, места`} onChange={(delta) => onAdjust(entry.id, 'places', delta)} />
      </div>
      <div className="lane big">
        <div className="lane-title">
          <span className="badge">Б</span>
          <span>Большие</span>
        </div>
        <Stepper value={entry.big} label={`${entry.name}, большие`} onChange={(delta) => onAdjust(entry.id, 'big', delta)} />
      </div>
      <div className="lane small">
        <div className="lane-title">
          <span className="badge">М</span>
          <span>Маленькие</span>
        </div>
        <Stepper value={entry.small} label={`${entry.name}, маленькие`} onChange={(delta) => onAdjust(entry.id, 'small', delta)} />
      </div>
    </article>
  );
});

export function FillView() {
  const { entries, adjust, setView } = useApp();
  const [query, setQuery] = useState('');
  const visible = useMemo(() => entries.filter((entry) => matchesQuery(entry.name, query)), [entries, query]);
  const directory = visible.filter((entry) => !entry.orphan);
  const orphans = visible.filter((entry) => entry.orphan);
  const searching = query.trim().length > 0;

  return (
    <>
      <CalendarBar />
      <div className="search-sticky">
        <label className="search-box">
          <Search size={18} />
          <input
            type="text"
            inputMode="search"
            enterKeyHint="search"
            placeholder="Поиск магазина"
            value={query}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query ? (
            <button type="button" className="clear" aria-label="Очистить поиск" onClick={() => setQuery('')}>
              <X size={16} />
            </button>
          ) : null}
        </label>
        {searching ? (
          <p className="search-meta">
            Найдено {visible.length} из {entries.length}. Итог внизу считается по всем магазинам.
          </p>
        ) : null}
      </div>

      {entries.length === 0 ? (
        <div className="empty">
          <p>В справочнике пока нет магазинов.</p>
          <button type="button" className="btn btn-secondary" onClick={() => setView('settings')}>
            Добавить магазин
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div className="empty">
          <p>Ничего не найдено</p>
          <button type="button" className="btn btn-secondary" onClick={() => setQuery('')}>
            Сбросить поиск
          </button>
        </div>
      ) : (
        <ul className="list">
          {directory.map((entry) => (
            <li key={entry.id}>
              <StoreCard entry={entry} onAdjust={adjust} />
            </li>
          ))}
          {orphans.length > 0 ? <li className="section-label">Нет в справочнике</li> : null}
          {orphans.map((entry) => (
            <li key={entry.id}>
              <StoreCard entry={entry} onAdjust={adjust} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
