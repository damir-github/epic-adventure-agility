/** A parsed `major.minor.patch` app version. Pre-release and build suffixes are ignored. */
export type Version = readonly [major: number, minor: number, patch: number];

const VERSION = /^(\d{1,6})\.(\d{1,6})(?:\.(\d{1,6}))?(?:[-+][0-9A-Za-z.-]*)?$/;

/** Parses `1.2`, `1.2.3` or `1.2.3-beta.1`; returns undefined for anything else. */
export function parseVersion(value: string): Version | undefined {
  const match = VERSION.exec(value.trim());
  if (!match) return undefined;
  return [Number(match[1]), Number(match[2]), Number(match[3] ?? 0)];
}

/** Negative if a < b, zero if equal, positive if a > b. */
export function compareVersions(a: Version, b: Version): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}
