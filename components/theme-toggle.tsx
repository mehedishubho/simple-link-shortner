// RED-phase stub: deliberately hollow so the failing tests fail on the
// planned behavior assertions (accessible name, cycle, persistence),
// not on module resolution. Replaced by the real implementation in GREEN.
export const ORDER = [] as unknown as readonly string[];

export function ThemeToggle() {
  return <button type="button" />;
}
