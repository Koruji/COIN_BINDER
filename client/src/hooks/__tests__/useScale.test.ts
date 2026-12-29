import { scaleFor } from "../useScale";

describe("scaleFor", () => {
  it.each([
    ["a small phone", 320, 0.85],
    ["a folded phone", 340, 340 / 390],
    ["the reference phone", 390, 1],
    ["a large phone", 412, 412 / 390],
    ["the largest phone", 599, 1.1],
    ["the smallest wide screen", 600, 1],
    ["an unfolded phone", 700, 1],
    ["a phone held sideways", 915, 1],
    ["the largest wide screen", 1023, 1],
    ["the smallest computer", 1024, 1.4],
    ["a computer", 1920, 1.4],
  ])("scales %s (%i)", (_name, width, scale) => {
    expect(scaleFor(width)).toBeCloseTo(scale);
  });
});
