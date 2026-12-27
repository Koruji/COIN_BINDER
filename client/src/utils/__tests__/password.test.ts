import { isLongEnough, passwordStrength, validateNewPassword } from "../password";

const varied = (length: number) => "abcdefghij".repeat(13).slice(0, length);

describe("passwordStrength", () => {
  it.each([
    ["", 0, ""],
    [varied(1), 1, "Trop court"],
    [varied(11), 1, "Trop court"],
    [varied(12), 2, "Correct"],
    [varied(15), 2, "Correct"],
    [varied(16), 3, "Solide"],
    [varied(19), 3, "Solide"],
    [varied(20), 4, "Très solide"],
    [varied(128), 4, "Très solide"],
    [varied(129), 1, "Trop long"],
    ["a".repeat(30), 1, "Trop répétitif"],
    ["abcd".repeat(5), 1, "Trop répétitif"],
  ])("rates %p", (password, level, label) => {
    expect(passwordStrength(password)).toEqual({ level, label });
  });
});

describe("isLongEnough", () => {
  it("counts an emoji as one character", () => {
    expect(isLongEnough("🪙".repeat(11))).toBe(false);
    expect(isLongEnough("🪙".repeat(12))).toBe(true);
  });
});

describe("validateNewPassword", () => {
  it.each([varied(12), varied(128), "a".repeat(12)])("accepts %p", (password) => {
    expect(validateNewPassword(password, "im-a-password")).toBeNull();
  });

  it.each([
    [varied(11), /au moins 12/],
    [varied(129), /pas dépasser 128/],
    ["im-a-password", /différent/],
  ])("rejects %p", (password, message) => {
    expect(validateNewPassword(password, "im-a-password")).toMatch(message);
  });
});
