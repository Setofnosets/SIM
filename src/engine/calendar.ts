export const SEASONS = ["Spring", "Summer", "Autumn", "Winter"] as const;
export type SeasonName = (typeof SEASONS)[number];

export const MONTHS = [
  "Blossom",
  "Rainwake",
  "Verdant",
  "Suncrest",
  "Highamber",
  "Cidermoon",
  "Harvest",
  "Copperleaf",
  "Fogtide",
  "Hearthglow",
  "Frostveil",
  "Thawreach",
] as const;

export const WEEKDAYS = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const;

export interface FestivalDef {
  id: string;
  name: string;
  monthIndex: number; // 1..12
  dayOfMonth: number; // 1..30
}

export const ANCHOR_FESTIVALS: readonly FestivalDef[] = [
  { id: "blossom_trials", name: "Blossom Trials", monthIndex: 1, dayOfMonth: 15 },
  { id: "lantern_tide", name: "Lantern Tide Festival", monthIndex: 5, dayOfMonth: 20 },
  { id: "harvest_concord", name: "Harvest Concord", monthIndex: 7, dayOfMonth: 28 },
  { id: "frosthearth_eve", name: "Frosthearth Eve", monthIndex: 10, dayOfMonth: 25 },
];

export interface CalendarDate {
  absoluteDay: number;
  yearPC: number;
  dayOfYear: number; // 1..360
  seasonIndex: number; // 0..3
  season: SeasonName;
  monthIndex: number; // 1..12
  monthName: string;
  dayOfMonth: number; // 1..30
  weekdayIndex: number; // 0=Mon .. 6=Sun
  weekday: (typeof WEEKDAYS)[number];
  isWeekend: boolean;
  festival: FestivalDef | null;
}

export function getCalendarDate(
  absoluteDay: number,
  startYearPC = 22,
): CalendarDate {
  const safeDay = Math.max(1, Math.floor(absoluteDay));
  const zeroBased = safeDay - 1;
  const yearOffset = Math.floor(zeroBased / 360);
  const dayOfYearZero = zeroBased % 360;
  const monthZero = Math.floor(dayOfYearZero / 30);
  const seasonIndex = Math.floor(monthZero / 3);
  const dayOfMonth = (dayOfYearZero % 30) + 1;
  const weekdayIndex = zeroBased % 7;

  const monthIndex = monthZero + 1;
  const season = SEASONS[seasonIndex] ?? "Spring";
  const monthName = MONTHS[monthZero] ?? "Blossom";
  const weekday = WEEKDAYS[weekdayIndex] ?? "Mon";
  const festival =
    ANCHOR_FESTIVALS.find(
      (f) => f.monthIndex === monthIndex && f.dayOfMonth === dayOfMonth,
    ) ?? null;

  return {
    absoluteDay: safeDay,
    yearPC: startYearPC + yearOffset,
    dayOfYear: dayOfYearZero + 1,
    seasonIndex,
    season,
    monthIndex,
    monthName,
    dayOfMonth,
    weekdayIndex,
    weekday,
    isWeekend: weekdayIndex >= 5,
    festival,
  };
}

export function formatCalendarDate(date: CalendarDate): string {
  const base = `Y${date.yearPC} PC ${date.season} (${date.monthName} M${date.monthIndex}) D${date.dayOfMonth} [${date.weekday}]`;
  return date.festival ? `${base} — ${date.festival.name}` : base;
}
