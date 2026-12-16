import { describe, expect, it } from "vitest";
import { buildAnnualRewind, isRewindAvailable, isRewindPromptSeason, rewindThroughDate } from "./annualRewind";
import { getConsistencyProgress } from "./streak";

describe("Rewind 2026", () => {
  it("starts on December 16 in São Paulo and keeps the finished year accessible", () => {
    expect(isRewindAvailable(new Date("2026-12-16T02:59:59Z"))).toBe(false);
    expect(isRewindPromptSeason(new Date("2026-12-16T03:00:00Z"))).toBe(true);
    const afterCampaign = new Date("2027-02-01T03:00:00Z");
    expect(isRewindPromptSeason(afterCampaign)).toBe(false);
    expect(isRewindAvailable(afterCampaign)).toBe(true);
    expect(rewindThroughDate(afterCampaign)).toBe("2026-12-31");
  });

  it("counts unique days, the longest consecutive run and the most frequent modality by day", () => {
    const recap = buildAnnualRewind({
      dates: ["2025-12-31", "2026-01-01", "2026-01-02", "2026-01-03", "2026-12-14"],
      workouts: [
        { date: "2026-01-01", types: ["Corrida"] },
        { date: "2026-01-01", types: ["Running", "run"] },
        { date: "2026-01-02", types: ["Musculação"] },
        { date: "2026-12-15", types: ["Strength Training"] },
        { date: "2026-12-16", types: ["Musculação", "Outro"] },
        { date: "2026-12-17", types: ["Running"] },
      ],
    }, "2026-12-16");
    expect(recap).toMatchObject({
      trainedDays: 6,
      longestStreak: 3,
      favorite: { sportId: "strength" },
      workoutsThisWeek: 3,
      workoutsThisMonth: 3,
      workoutsThisYear: 6,
    });
    const progress = getConsistencyProgress(recap, recap.asOf);
    expect(progress.week).toBeCloseTo(3 / 7 * 100);
    expect(progress.month).toBeCloseTo(3 / 31 * 100);
    expect(progress.year).toBeCloseTo(6 / 365 * 100);
  });

  it("preserves custom labels and handles a year without training data", () => {
    const empty = buildAnnualRewind({ dates: [], workouts: [] }, "2026-12-31");
    expect(empty).toMatchObject({ trainedDays: 0, longestStreak: 0, favorite: null });
    const custom = buildAnnualRewind({
      dates: [],
      workouts: [{ date: "2026-12-31", types: ["Capoeira"] }],
    }, "2026-12-31");
    expect(custom.favorite?.name).toBe("Capoeira");
  });
});
