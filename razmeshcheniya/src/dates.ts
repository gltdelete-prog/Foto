const MONTHS_GEN = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

const MONTHS_NOM = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
];

const WEEKDAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];

const WEEKDAYS_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

export const WEEK_HEADINGS = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];

export function toIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayIso(now = new Date()): string {
  return toIso(now);
}

export function isIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function dateFromIso(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1);
}

export function addDays(iso: string, delta: number): string {
  const date = dateFromIso(iso);
  date.setDate(date.getDate() + delta);
  return toIso(date);
}

export function addMonths(iso: string, delta: number): string {
  const date = dateFromIso(iso);
  const day = date.getDate();
  const target = new Date(date.getFullYear(), date.getMonth() + delta, 1);
  const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(day, last));
  return toIso(target);
}

export function formatDots(iso: string): string {
  const [year, month, day] = iso.split('-');
  return `${day}.${month}.${year}`;
}

export function formatLong(iso: string): string {
  const date = dateFromIso(iso);
  const month = MONTHS_GEN[date.getMonth()] ?? '';
  return `${date.getDate()} ${month} ${date.getFullYear()}`;
}

export function formatMonthTitle(iso: string): string {
  const date = dateFromIso(iso);
  const month = MONTHS_NOM[date.getMonth()] ?? '';
  return `${month} ${date.getFullYear()}`;
}

export function weekdayName(iso: string): string {
  return WEEKDAYS[dateFromIso(iso).getDay()] ?? '';
}

export function weekdayShort(iso: string): string {
  return WEEKDAYS_SHORT[dateFromIso(iso).getDay()] ?? '';
}

export function capitalize(value: string): string {
  if (!value) return value;
  return value.charAt(0).toLocaleUpperCase('ru-RU') + value.slice(1);
}

export function weekOf(iso: string): string[] {
  const date = dateFromIso(iso);
  const mondayOffset = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - mondayOffset);
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(date);
    day.setDate(date.getDate() + index);
    return toIso(day);
  });
}

export function monthCells(iso: string): (string | null)[] {
  const date = dateFromIso(iso);
  const year = date.getFullYear();
  const month = date.getMonth();
  const first = new Date(year, month, 1);
  const shift = (first.getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: shift }, () => null);
  for (let day = 1; day <= count; day += 1) {
    cells.push(toIso(new Date(year, month, day)));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}
