import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../context';
import { isActiveCount } from '../model';
import {
  WEEK_HEADINGS,
  addDays,
  addMonths,
  capitalize,
  formatLong,
  formatMonthTitle,
  monthCells,
  weekOf,
  weekdayName,
  weekdayShort,
} from '../dates';

function dayMark(days: ReturnType<typeof useApp>['days'], iso: string) {
  const day = days[iso];
  if (!day) return 'none';
  return day.placements.some((item) => isActiveCount(item)) ? 'filled' : 'empty';
}

export function CalendarBar() {
  const { date, today, dirty, days, requestDate } = useApp();
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(date);
  const saved = Boolean(days[date]);

  useEffect(() => {
    setCursor(date);
  }, [date]);

  const week = weekOf(date);
  const cells = monthCells(cursor);

  return (
    <div className="calendar">
      <div className="datebar">
        <button type="button" className="arrow" aria-label="Предыдущий день" onClick={() => requestDate(addDays(date, -1))}>
          <ChevronLeft size={22} />
        </button>
        <div className="date-center">
          <h2>
            {capitalize(weekdayName(date))}, {formatLong(date)}
          </h2>
          {dirty ? <span className="chip warn">Не сохранено</span> : saved ? <span className="chip ok">Сохранено</span> : null}
        </div>
        <button type="button" className="arrow" aria-label="Следующий день" onClick={() => requestDate(addDays(date, 1))}>
          <ChevronRight size={22} />
        </button>
      </div>

      <div className="week" role="listbox" aria-label="Неделя">
        {week.map((iso) => {
          const mark = dayMark(days, iso);
          const selected = iso === date;
          return (
            <button
              key={iso}
              type="button"
              role="option"
              aria-selected={selected}
              className={['day', selected ? 'selected' : '', iso === today ? 'today' : ''].filter(Boolean).join(' ')}
              onClick={() => requestDate(iso)}
            >
              <small>{weekdayShort(iso)}</small>
              <strong>{Number(iso.slice(8))}</strong>
              <i className={mark === 'none' ? 'dot hidden' : `dot ${mark}`} />
            </button>
          );
        })}
      </div>

      <button type="button" className="calendar-toggle" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        {open ? 'Скрыть календарь' : 'Календарь'}
      </button>

      {open ? (
        <div className="month">
          <div className="month-nav">
            <button type="button" className="arrow" aria-label="Предыдущий месяц" onClick={() => setCursor((value) => addMonths(value, -1))}>
              <ChevronLeft size={20} />
            </button>
            <strong>{formatMonthTitle(cursor)}</strong>
            <button type="button" className="arrow" aria-label="Следующий месяц" onClick={() => setCursor((value) => addMonths(value, 1))}>
              <ChevronRight size={20} />
            </button>
          </div>
          <div className="month-grid" aria-hidden="true">
            {WEEK_HEADINGS.map((label) => (
              <span key={label} className="month-label">
                {label}
              </span>
            ))}
          </div>
          <div className="month-grid" role="grid" aria-label={formatMonthTitle(cursor)}>
            {cells.map((iso, index) =>
              iso ? (
                <button
                  key={iso}
                  type="button"
                  className={['day', iso === date ? 'selected' : '', iso === today ? 'today' : ''].filter(Boolean).join(' ')}
                  aria-pressed={iso === date}
                  onClick={() => requestDate(iso)}
                >
                  <strong>{Number(iso.slice(8))}</strong>
                  <i className={dayMark(days, iso) === 'none' ? 'dot hidden' : `dot ${dayMark(days, iso)}`} />
                </button>
              ) : (
                <span key={`empty-${index}`} className="day empty" />
              ),
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
