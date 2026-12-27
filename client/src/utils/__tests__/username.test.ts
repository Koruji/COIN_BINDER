import { validateUsername } from "../username";

describe("validateUsername", () => {
  it.each(["John", " John ", "é".repeat(30), "🪙".repeat(30)])("accepts %p", (username) => {
    expect(validateUsername(username)).toBeNull();
  });

  it.each(["", "   "])("rejects the empty username %p", (username) => {
    expect(validateUsername(username)).toBe("L’identifiant est obligatoire.");
  });

  it("rejects a username over 30 characters", () => {
    expect(validateUsername("a".repeat(31))).toBe(
      "L’identifiant ne doit pas dépasser 30 caractères.",
    );
  });
});
