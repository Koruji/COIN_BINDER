import { FIELD_MARGIN, revealOffset } from "@/utils/keyboard";

const view = { height: 40, offset: 0, frameHeight: 300, contentHeight: 600 };

describe("revealOffset", () => {
  test("does not move when the field is already visible", () => {
    expect(revealOffset({ ...view, top: 100 })).toBe(0);
  });

  test("scrolls just enough to show a field hidden below", () => {
    expect(revealOffset({ ...view, top: 400 })).toBe(400 + 40 + FIELD_MARGIN - 300);
  });

  test("scrolls back up to a field hidden above", () => {
    expect(revealOffset({ ...view, top: 100, offset: 250 })).toBe(100 - FIELD_MARGIN);
  });

  test("never scrolls past the content", () => {
    expect(revealOffset({ ...view, top: 560 })).toBe(300);
    expect(revealOffset({ ...view, top: 0, contentHeight: 200 })).toBe(0);
  });

  test("goes to the end of a form when the field stays visible", () => {
    expect(revealOffset({ ...view, top: 450, toEnd: true })).toBe(300);
  });

  test("keeps the field visible instead of reaching the end", () => {
    expect(revealOffset({ ...view, top: 200, toEnd: true })).toBe(200 - FIELD_MARGIN);
  });
});
