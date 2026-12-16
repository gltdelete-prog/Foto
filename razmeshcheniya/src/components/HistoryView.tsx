import { Copy, Trash2 } from 'lucide-react';
import { useApp } from '../context';
import { capitalize, formatDots, weekdayName } from '../dates';
import { summarize } from '../model';
import { pluralPlaces, pluralRu } from '../report';

export function HistoryView() {
  const { days, date, dirty, openDay, copySavedDay, askDeleteDay } = useApp();
  const records = Object.values(days).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  if (records.length === 0) {
    return (
      <div className="empty page-empty">
        <h2>История пуста</h2>
        <p>Сохраните день на вкладке «Заполнение», и он появится здесь.</p>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-intro">
        <h2>История</h2>
        <p>Все даты хранятся только на этом устройстве.</p>
      </div>
      <ul className="list single">
        {records.map((record) => {
          const stats = summarize(record.placements);
          const editing = record.date === date && dirty;
          return (
            <li key={record.date}>
              <article className="card history-card">
                <header className="card-head">
                  <div>
                    <h3>{formatDots(record.date)}</h3>
                    <p className="muted">{capitalize(weekdayName(record.date))}</p>
                  </div>
                  {editing ? <span className="chip warn">Есть правки</span> : null}
                </header>
                <p className="history-stats">
                  <b>{stats.stores}</b> {pluralRu(stats.stores, 'магазин', 'магазина', 'магазинов')}
                  <span>·</span>
                  <b className="c-big">{stats.big}</b> {pluralRu(stats.big, 'большое', 'больших', 'больших')}
                  <span>·</span>
                  <b className="c-small">{stats.small}</b> {pluralRu(stats.small, 'маленькое', 'маленьких', 'маленьких')}
                  <span>·</span>
                  <b className="c-places">{stats.total}</b> {pluralPlaces(stats.total)}
                </p>
                <div className="row-actions">
                  <button type="button" className="btn btn-secondary" onClick={() => openDay(record.date)}>
                    Открыть
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={() => void copySavedDay(record.date)}>
                    <Copy size={16} />
                    Копировать
                  </button>
                  <button type="button" className="btn btn-danger" onClick={() => askDeleteDay(record.date)}>
                    <Trash2 size={16} />
                    Удалить
                  </button>
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
