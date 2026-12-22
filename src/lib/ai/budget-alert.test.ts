import { crossedLevel } from "./budget-alert";

it("fires once when a request crosses 80% and 100% of the budget", () => {
  expect(crossedLevel(7, 7.9, 10)).toBeNull();
  expect(crossedLevel(7.9, 8, 10)).toBe(0.8);
  expect(crossedLevel(8, 9, 10)).toBeNull();
  expect(crossedLevel(9.9, 10.1, 10)).toBe(1);
  expect(crossedLevel(5, 11, 10)).toBe(1);
  expect(crossedLevel(10.1, 11, 10)).toBeNull();
});
