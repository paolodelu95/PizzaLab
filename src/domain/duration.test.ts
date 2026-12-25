import { describe, expect, it } from "vitest";
import { durationLabel, relativeDay, waitLabel } from "./duration";

describe("durationLabel", () => {
  it("sotto l’ora mostra solo i minuti", () => {
    expect(durationLabel(0.5)).toBe("30 min");
    expect(durationLabel(0.75)).toBe("45 min");
  });

  it("evita le frazioni di ora nei tempi brevi", () => {
    expect(durationLabel(1.33)).toBe("1 h 20 min");
    expect(durationLabel(2.25)).toBe("2 h 15 min");
  });

  it("omette i minuti quando l’ora è piena", () => {
    expect(durationLabel(1)).toBe("1 h");
    expect(durationLabel(3)).toBe("3 h");
  });

  it("sopra le sei ore restano le ore", () => {
    expect(durationLabel(24)).toBe("24 h");
    expect(durationLabel(28.5)).toBe("28,5 h");
  });

  it("regge valori vuoti o non validi", () => {
    expect(durationLabel(0)).toBe("0 min");
    expect(durationLabel(Number.NaN)).toBe("0 min");
  });
});

describe("waitLabel", () => {
  it("toglie i decimali alle attese lunghe", () => {
    expect(waitLabel(25.1)).toBe("25 h");
    expect(waitLabel(2.25)).toBe("2 h 15 min");
  });

  it("passa ai giorni dopo 48 ore", () => {
    expect(waitLabel(47.4)).toBe("47 h");
    expect(waitLabel(73)).toBe("3 giorni");
  });
});

describe("relativeDay", () => {
  it("conta i giorni di calendario, non le 24 ore", () => {
    const now = new Date(2026, 11, 25, 23, 0).getTime();
    expect(relativeDay(new Date(2026, 11, 25, 23, 30).toISOString(), now)).toBe("oggi");
    expect(relativeDay(new Date(2026, 11, 26, 0, 30).toISOString(), now)).toBe("domani");
    expect(relativeDay(new Date(2026, 11, 27, 9, 0).toISOString(), now)).toBe("domenica");
  });
});
