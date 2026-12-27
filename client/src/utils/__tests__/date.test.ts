import { formatDay } from "../date";

describe("formatDay", () => {
  it.each([
    ["2026-12-27T12:00:00Z", "27 décembre 2026"],
    ["2027-02-01T12:00:00Z", "1er février 2027"],
    ["2027-08-09T12:00:00Z", "9 août 2027"],
  ])("formats %s", (isoDate, expected) => {
    expect(formatDay(isoDate)).toBe(expected);
  });
});
