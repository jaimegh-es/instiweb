export interface CalendarMonthGroup<T> {
  monthKey: string; // YYYY-MM
  year: number;
  month: number; // 1..12
  label: string; // e.g. "Diciembre 2026"
  shortMonth: string; // e.g. "DIC"
  weeks: Array<Array<{ day: number | null; dateStr: string | null; hasItem: boolean }>>;
  items: Array<T & { dayNum: number; dateStr: string }>;
}

const MONTH_NAMES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

const SHORT_MONTHS = [
  "ENE", "FEB", "MAR", "ABR", "MAY", "JUN",
  "JUL", "AGO", "SEP", "OCT", "NOV", "DIC",
];

export function groupCalendarByMonth<T extends { fecha: string }>(
  items: T[]
): CalendarMonthGroup<T>[] {
  const byMonth = new Map<string, Array<T & { dayNum: number; dateStr: string }>>();

  for (const item of items) {
    if (!item.fecha || !/^\d{4}-\d{2}-\d{2}$/.test(item.fecha)) continue;
    const monthKey = item.fecha.slice(0, 7);
    const dayNum = Number(item.fecha.slice(8, 10));
    if (!byMonth.has(monthKey)) {
      byMonth.set(monthKey, []);
    }
    byMonth.get(monthKey)!.push({ ...item, dayNum, dateStr: item.fecha });
  }

  const sortedKeys = Array.from(byMonth.keys()).sort();

  return sortedKeys.map((monthKey) => {
    const [yearStr, monthStr] = monthKey.split("-");
    const year = Number(yearStr);
    const month = Number(monthStr);
    const monthItems = byMonth.get(monthKey)!.sort((a, b) => a.dayNum - b.dayNum);
    const activeDays = new Set(monthItems.map((i) => i.dayNum));

    const daysInMonth = new Date(year, month, 0).getDate();
    const firstDayJs = new Date(year, month - 1, 1).getDay(); // 0=Sun..6=Sat
    const startOffset = firstDayJs === 0 ? 6 : firstDayJs - 1; // 0=Mon..6=Sun

    const cells: Array<{ day: number | null; dateStr: string | null; hasItem: boolean }> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ day: null, dateStr: null, hasItem: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${monthKey}-${String(d).padStart(2, "0")}`;
      cells.push({ day: d, dateStr, hasItem: activeDays.has(d) });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ day: null, dateStr: null, hasItem: false });
    }

    const weeks: Array<typeof cells> = [];
    for (let i = 0; i < cells.length; i += 7) {
      weeks.push(cells.slice(i, i + 7));
    }

    return {
      monthKey,
      year,
      month,
      label: `${MONTH_NAMES[month - 1]} ${year}`,
      shortMonth: SHORT_MONTHS[month - 1],
      weeks,
      items: monthItems,
    };
  });
}

export function pickDisplayMonths<T>(
  groups: CalendarMonthGroup<T>[],
  showAll: boolean,
  limit = 2
): { visible: CalendarMonthGroup<T>[]; hasMore: boolean; totalMonths: number } {
  if (showAll || groups.length <= limit) {
    return { visible: groups, hasMore: false, totalMonths: groups.length };
  }

  const currentMonthKey = new Date().toISOString().slice(0, 7);
  const upcomingIdx = groups.findIndex((g) => g.monthKey >= currentMonthKey);

  let visible: CalendarMonthGroup<T>[];
  if (upcomingIdx >= 0) {
    visible = groups.slice(upcomingIdx, upcomingIdx + limit);
    if (visible.length < limit && groups.length >= limit) {
      visible = groups.slice(groups.length - limit);
    }
  } else {
    visible = groups.slice(groups.length - limit);
  }

  return { visible, hasMore: groups.length > visible.length, totalMonths: groups.length };
}
