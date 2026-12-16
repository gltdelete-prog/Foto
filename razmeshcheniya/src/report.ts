export type ReportLine = {
  name: string;
  places?: number;
  big: number;
  small: number;
};

export function pluralRu(count: number, one: string, few: string, many: string): string {
  const abs = Math.abs(Math.trunc(count)) % 100;
  const last = abs % 10;
  if (abs >= 11 && abs <= 14) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}

export function pluralPlaces(count: number): string {
  return pluralRu(count, 'место', 'места', 'мест');
}

export function formatBreakdown(big: number, small: number): string {
  if (big > 0 && small > 0) return `${big}б и ${small}м`;
  if (big > 0) return `${big}б`;
  if (small > 0) return `${small}м`;
  return '';
}

export function formatDotsFromIso(iso: string): string {
  const [year, month, day] = iso.split('-');
  return `${day}.${month}.${year}`;
}

function resolvedPlaces(line: ReportLine): number {
  return typeof line.places === 'number' ? line.places : line.big + line.small;
}

export function formatReport(dateIso: string, lines: ReportLine[]): string {
  const header = `СПИСОК РАЗМЕЩЕНИЙ — ${formatDotsFromIso(dateIso)}`;
  const active = lines.filter((line) => resolvedPlaces(line) > 0 || line.big > 0 || line.small > 0);
  if (active.length === 0) return header;
  const body = active.map((line, index) => {
    const parts = [`${index + 1}. ${line.name}`];
    const places = resolvedPlaces(line);
    if (places > 0) parts.push(`${places} ${pluralPlaces(places)}`);
    const breakdown = formatBreakdown(line.big, line.small);
    if (breakdown) parts.push(breakdown);
    return parts.join(' — ');
  });
  return [header, '', ...body].join('\n');
}
