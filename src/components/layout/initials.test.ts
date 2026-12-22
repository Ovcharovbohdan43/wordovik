import { initials } from "./initials";

describe("initials", () => {
  it("uses first letters of two name parts", () => expect(initials("Анна Петрова", "a@x.io")).toBe("АП"));
  it("uses the first two letters of a single name", () => expect(initials("Анна", "a@x.io")).toBe("АН"));
  it("falls back to the email", () => expect(initials("  ", "john.doe@x.io")).toBe("JD"));
});
