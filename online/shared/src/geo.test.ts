import { describe, expect, it } from "vitest";
import { formatDistance, haversineKm } from "./geo.ts";

const paris = { lat: 48.8566, lon: 2.3522 };
const lyon = { lat: 45.764, lon: 4.8357 };
const vichy = { lat: 46.1275, lon: 3.4258 };
const clermont = { lat: 45.7772, lon: 3.087 };

describe("haversineKm", () => {
  it("0 for the same point", () => {
    expect(haversineKm(paris, paris)).toBe(0);
  });
  it("gives the correct distances at bird's eye view", () => {
    expect(haversineKm(paris, lyon)).toBeCloseTo(392, -1);
    expect(haversineKm(vichy, clermont)).toBeCloseTo(47, -1);
  });
  it("is symmetric", () => {
    expect(haversineKm(lyon, paris)).toBeCloseTo(haversineKm(paris, lyon), 9);
  });
});

describe("formatDistance", () => {
  it("chooses the right unit", () => {
    expect(formatDistance(0.85)).toBe("850 m");
    expect(formatDistance(3.24)).toBe("3,2 km");
    expect(formatDistance(391.7)).toBe("392 km");
  });
});
