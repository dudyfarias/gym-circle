import { findSportByName, getGymCircleDateKey, normalizeSportSearchText } from "@gym-circle/core/domain";
import type { GymCircleClient } from "@gym-circle/core/services";
import { getMondayOfWeek } from "./streak";

export const REWIND_YEAR = 2026;
export const REWIND_ID = "announcement.rewind-2026";
export const GYM_CIRCLE_INSTAGRAM = "gymcircleapp";
export const GYM_CIRCLE_INSTAGRAM_URL = `https://www.instagram.com/${GYM_CIRCLE_INSTAGRAM}/`;
const REWIND_START = "2026-12-16";
const REWIND_PROMPT_END = "2027-02-01";
const YEAR_START = "2026-01-01";
const YEAR_END = "2026-12-31";
const DAY_MS = 86_400_000;

export function isRewindAvailable(now: Date) {
  return getGymCircleDateKey(now) >= REWIND_START;
}

export function isRewindPromptSeason(now: Date) {
  const day = getGymCircleDateKey(now);
  return day >= REWIND_START && day < REWIND_PROMPT_END;
}

export function rewindThroughDate(now: Date) {
  return [getGymCircleDateKey(now), YEAR_END].sort()[0];
}

type Workout = { date: string; types: (string | null | undefined)[] };
export type RewindHistory = { dates: string[]; workouts: Workout[] };

export function buildAnnualRewind(history: RewindHistory, through: string) {
  const isInPeriod = (date: string) => date >= YEAR_START && date <= through && date <= YEAR_END;
  const days = new Set(history.dates.filter(isInPeriod));
  const types = new Map<string, { name: string; sportId: string | undefined; dates: Set<string> }>();
  for (const workout of history.workouts) {
    if (!isInPeriod(workout.date)) continue;
    days.add(workout.date);
    for (const raw of workout.types) {
      const name = raw?.trim();
      if (!name) continue;
      const sport = findSportByName(name);
      if (sport?.id === "other") continue;
      const key = sport?.id ?? normalizeSportSearchText(name);
      if (!key) continue;
      const entry = types.get(key) ?? { name, sportId: sport?.id, dates: new Set<string>() };
      entry.dates.add(workout.date);
      types.set(key, entry);
    }
  }

  const sorted = [...days].sort();
  let longestStreak = 0;
  let current = 0;
  let previous = Number.NaN;
  for (const date of sorted) {
    const timestamp = Date.parse(date);
    current = timestamp - previous === DAY_MS ? current + 1 : 1;
    longestStreak = Math.max(longestStreak, current);
    previous = timestamp;
  }

  // Anchor the rings to the recap's last day, even when reopened next year.
  const asOf = new Date(`${through}T12:00:00`);
  const monday = getMondayOfWeek(asOf);
  const mondayKey = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`;
  const favorite = [...types.values()].sort(
    (a, b) => b.dates.size - a.dates.size || a.name.localeCompare(b.name, "pt-BR"),
  )[0];

  return {
    trainedDays: days.size,
    longestStreak,
    favorite: favorite ? { name: favorite.name, sportId: favorite.sportId } : null,
    asOf,
    workoutsThisWeek: sorted.filter((day) => day >= mondayKey).length,
    workoutsThisMonth: sorted.filter((day) => day.startsWith(through.slice(0, 7))).length,
    workoutsThisYear: days.size,
  };
}

const PAGE_SIZE = 250;

async function readHistory<T>(
  readPage: (start: number, end: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let start = 0; ; start += PAGE_SIZE) {
    const { data, error } = await readPage(start, start + PAGE_SIZE - 1);
    if (error) throw error;
    if (!data?.length) return rows;
    rows.push(...data);
    if (data.length < PAGE_SIZE) return rows;
  }
}

export async function loadAnnualRewindHistory(
  client: GymCircleClient,
  userId: string,
  through: string,
  signal: AbortSignal,
): Promise<RewindHistory> {
  const [days, posts, activities] = await Promise.all([
    readHistory((from, to) => client.from("user_activity_days")
      .select("activity_date")
      .eq("user_id", userId).gte("activity_date", YEAR_START).lte("activity_date", through)
      .order("activity_date").order("id").range(from, to).abortSignal(signal)),
    readHistory((from, to) => client.from("posts")
      .select("workout_date,workout_type,workout_types")
      .eq("user_id", userId).gte("workout_date", YEAR_START).lte("workout_date", through)
      .order("workout_date").order("id").range(from, to).abortSignal(signal)),
    readHistory((from, to) => client.from("activities")
      .select("workout_date,activity_type,workout_types")
      .eq("user_id", userId).gte("workout_date", YEAR_START).lte("workout_date", through)
      .order("workout_date").order("id").range(from, to).abortSignal(signal)),
  ]);

  return {
    dates: days.map((day) => day.activity_date),
    workouts: [
      ...posts.map((row) => ({
        date: row.workout_date,
        types: row.workout_types?.length ? row.workout_types : [row.workout_type],
      })),
      ...activities.map((row) => ({
        date: row.workout_date,
        types: row.workout_types?.length ? row.workout_types : [row.activity_type],
      })),
    ],
  };
}
