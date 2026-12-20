import { describe, expect, it } from "vitest";
import { buildTimeline, validateConfig } from "./calculator";
import { recalculateFromStage, recommendedTempForWindow } from "./liveReschedule";
import { defaultConfig } from "./styles";
import { catalog } from "../data/catalog";

const HOUR = 3600000;

describe("live reschedule when a stage is early or late", () => {
  const base = {
    ...defaultConfig(),
    planMode: "date" as const,
    bakeAt: "2026-11-14T20:00",
    bulkHours: 2,
    coldHours: 18,
    proofHours: 4,
    roomTemp: 22,
    fridgeTemp: 4,
  };
  const stages = buildTimeline(base, catalog);
  const atOf = (id: string) => new Date(stages.find((s) => s.id === id)!.at).getTime();

  it("compensates late fridge entry by shortening final proof while keeping dinner time", () => {
    const plan = recalculateFromStage(base, "cold", atOf("cold") + 1.5 * HOUR, catalog)!;
    expect(plan.status).toBe("late");
    const keep = plan.options.find((o) => o.id === "keep")!;
    expect(keep).toBeDefined();
    expect(validateConfig(keep.config)).toEqual([]);
    expect(keep.config.bakeAt).toBe(base.bakeAt);
    expect(keep.config.bulkHours).toBeCloseTo(3.5, 2);
    expect(keep.config.proofHours).toBeLessThan(base.proofHours);
  });

  it("compensates early fridge entry by extending final proof while keeping dinner time", () => {
    const plan = recalculateFromStage(base, "cold", atOf("cold") - 1 * HOUR, catalog)!;
    expect(plan.status).toBe("early");
    const keep = plan.options.find((o) => o.id === "keep")!;
    expect(keep).toBeDefined();
    expect(validateConfig(keep.config)).toEqual([]);
    expect(keep.config.bakeAt).toBe(base.bakeAt);
    expect(keep.config.bulkHours).toBeCloseTo(1, 2);
    expect(keep.config.proofHours).toBeGreaterThan(base.proofHours);
  });

  it("suggests a warmer room temperature when taking dough out of the fridge late while keeping dinner", () => {
    const plan = recalculateFromStage(base, "proof", atOf("proof") + 1 * HOUR, catalog)!;
    expect(plan.status).toBe("late");
    const keep = plan.options.find((o) => o.id === "keep")!;
    const shift = plan.options.find((o) => o.id === "shift")!;
    expect(keep).toBeDefined();
    expect(shift).toBeDefined();
    expect(validateConfig(keep.config)).toEqual([]);
    expect(validateConfig(shift.config)).toEqual([]);
    expect(keep.config.proofHours).toBeCloseTo(3, 2);
    expect(keep.tempHint).toBeTruthy();
    expect(new Date(shift.config.bakeAt).getTime()).toBeGreaterThan(new Date(base.bakeAt).getTime());
  });

  it("rebalances fridge and warm time when mixing starts late", () => {
    const plan = recalculateFromStage(base, "mix", atOf("mix") + 2 * HOUR, catalog)!;
    expect(plan.status).toBe("late");
    const keep = plan.options.find((o) => o.id === "keep")!;
    const shift = plan.options.find((o) => o.id === "shift")!;
    expect(keep.config.bakeAt).toBe(base.bakeAt);
    expect(keep.config.coldHours).toBeLessThan(base.coldHours);
    expect(new Date(shift.config.bakeAt).getTime()).toBe(new Date(base.bakeAt).getTime() + 2 * HOUR);
  });

  it("computes physically consistent target temperatures via Q10", () => {
    // 4 equivalent hours in 3 real hours requires ~26 °C (since 2^((26-22)/10) ≈ 1.32)
    const tWarm = recommendedTempForWindow(4, 3)!;
    expect(tWarm).toBeGreaterThanOrEqual(25.5);
    expect(tWarm).toBeLessThanOrEqual(26.5);
    // 4 equivalent hours in 5.5 real hours requires ~17.5 °C
    const tCool = recommendedTempForWindow(4, 5.5)!;
    expect(tCool).toBeGreaterThanOrEqual(17);
    expect(tCool).toBeLessThanOrEqual(18);
  });
});
