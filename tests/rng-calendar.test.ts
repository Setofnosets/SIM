import { describe, expect, it } from "vitest";
import { createRngStream, nextRng } from "../src/engine/rng.js";
import {
  formatCalendarDate,
  getCalendarDate,
} from "../src/engine/calendar.js";

describe("Mulberry32 PRNG", () => {
  it("produces identical deterministic sequences from same seed", () => {
    const a = createRngStream(12345);
    const b = createRngStream(12345);
    for (let i = 0; i < 25; i += 1) {
      const va = a.next();
      const vb = b.next();
      expect(va).toBe(vb);
      expect(va).toBeGreaterThanOrEqual(0);
      expect(va).toBeLessThan(1);
    }
  });

  it("diverges cleanly across different seeds", () => {
    expect(nextRng(1).value).not.toBe(nextRng(2).value);
  });
});

describe("360-day Calendar", () => {
  it("maps Day 1 to Y22 PC Spring Blossom M1 D1 [Mon]", () => {
    const d1 = getCalendarDate(1);
    expect(d1.yearPC).toBe(22);
    expect(d1.season).toBe("Spring");
    expect(d1.monthIndex).toBe(1);
    expect(d1.monthName).toBe("Blossom");
    expect(d1.dayOfMonth).toBe(1);
    expect(d1.weekday).toBe("Mon");
    expect(d1.isWeekend).toBe(false);
    expect(d1.festival).toBeNull();
  });

  it("identifies weekends and anchor festivals", () => {
    expect(getCalendarDate(6).isWeekend).toBe(true);
    expect(getCalendarDate(7).weekday).toBe("Sun");
    expect(getCalendarDate(15).festival?.name).toBe("Blossom Trials");
    expect(getCalendarDate(4 * 30 + 20).festival?.name).toBe("Lantern Tide Festival");
    expect(getCalendarDate(6 * 30 + 28).festival?.name).toBe("Harvest Concord");
    expect(getCalendarDate(9 * 30 + 25).festival?.name).toBe("Frosthearth Eve");
  });

  it("rolls cleanly into Year 23 PC on Day 361", () => {
    const d360 = getCalendarDate(360);
    expect(d360.yearPC).toBe(22);
    expect(d360.season).toBe("Winter");
    expect(d360.monthName).toBe("Thawreach");
    expect(d360.dayOfMonth).toBe(30);

    const d361 = getCalendarDate(361);
    expect(d361.yearPC).toBe(23);
    expect(d361.season).toBe("Spring");
    expect(d361.dayOfMonth).toBe(1);
    expect(formatCalendarDate(d361)).toContain("Y23 PC");
  });
});
