/** Two-letter avatar initials from the display name, falling back to the email. */
export function initials(name: string, email: string): string {
  const source = name.trim() || email;
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  return (parts.length > 1 ? parts[0]![0]! + parts[1]![0]! : source.slice(0, 2)).toUpperCase();
}
