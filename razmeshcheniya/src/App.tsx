import { CalendarDays, Check, Copy, Save } from 'lucide-react';
import { FillView } from './components/FillView';
import { HistoryView } from './components/HistoryView';
import { ModalHost } from './components/ModalHost';
import { SettingsView } from './components/SettingsView';
import { AppProvider, useApp } from './context';
import { capitalize, formatLong, weekdayName } from './dates';
import { pluralPlaces, pluralRu } from './report';

function Shell() {
  const app = useApp();
  return (
    <div className={app.modal ? 'app modal-open' : 'app'}>
      <header className="header">
        <div className="brand-row">
          <div className="brand">
            <span className="logo" aria-hidden="true">
              <i className="logo-b" />
              <i className="logo-m" />
            </span>
            <div>
              <h1>Размещения</h1>
              <p>
                {capitalize(weekdayName(app.today))}, {formatLong(app.today)}
              </p>
            </div>
          </div>
          <button
            type="button"
            className={app.date === app.today ? 'today-btn' : 'today-btn attention'}
            onClick={() => app.requestDate(app.today)}
          >
            <CalendarDays size={18} />
            Сегодня
          </button>
        </div>
        <nav className="nav" aria-label="Разделы">
          <button type="button" aria-current={app.view === 'fill' ? 'page' : undefined} onClick={() => app.setView('fill')}>
            Заполнение
            {app.dirty ? <i className="nav-dot" /> : null}
          </button>
          <button type="button" aria-current={app.view === 'history' ? 'page' : undefined} onClick={() => app.setView('history')}>
            История
          </button>
          <button type="button" aria-current={app.view === 'settings' ? 'page' : undefined} onClick={() => app.setView('settings')}>
            Настройки
          </button>
        </nav>
      </header>

      <div className="body">
        <section className="pane" hidden={app.view !== 'fill'}>
          <FillView />
        </section>
        <section className="pane" hidden={app.view !== 'history'}>
          <HistoryView />
        </section>
        <section className="pane" hidden={app.view !== 'settings'}>
          <SettingsView />
        </section>
      </div>

      {app.view === 'fill' ? (
        <footer className="footer">
          <div className="stats" aria-live="polite">
            <span className="big">
              <b>{app.stats.big}</b> {pluralRu(app.stats.big, 'большое', 'больших', 'больших')}
            </span>
            <span className="small">
              <b>{app.stats.small}</b> {pluralRu(app.stats.small, 'маленькое', 'маленьких', 'маленьких')}
            </span>
            <span className="places">
              <b>{app.stats.total}</b> {pluralPlaces(app.stats.total)}
            </span>
            <span>
              <b>{app.stats.stores}</b> {pluralRu(app.stats.stores, 'магазин', 'магазина', 'магазинов')}
            </span>
          </div>
          <div className="actions">
            <button type="button" className="btn btn-secondary" disabled={app.busy} onClick={() => void app.save(false)}>
              <Save size={18} />
              Сохранить
            </button>
            <button type="button" className="btn btn-primary" disabled={app.busy} onClick={() => void app.save(true)}>
              <Copy size={18} />
              Сохранить и скопировать
            </button>
          </div>
        </footer>
      ) : null}

      {app.toast ? (
        <div className={`toast ${app.toast.tone}`} role="status">
          {app.toast.tone === 'ok' ? <Check size={18} /> : null}
          <span>{app.toast.text}</span>
        </div>
      ) : null}
      <ModalHost />
    </div>
  );
}

export function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
