/** Percent width for a progress bar: any progress at all stays visible as a sliver, never an empty track. */
export function barWidth(value: number, total: number, minPct = 1.5): number {
  if (!total || value <= 0) return 0;
  return Math.min(100, Math.max(minPct, (value / total) * 100));
}
