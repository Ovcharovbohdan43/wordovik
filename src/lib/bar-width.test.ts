import { barWidth } from "./bar-width";

it("keeps any progress visible and caps at 100%", () => {
  expect(barWidth(0, 100)).toBe(0);
  expect(barWidth(5, 0)).toBe(0);
  expect(barWidth(1, 2445)).toBe(1.5);
  expect(barWidth(50, 100)).toBe(50);
  expect(barWidth(120, 100)).toBe(100);
});
