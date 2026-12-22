/**
 * The Excluded site matcher. An Excluded site is a hostname; it also excludes every subdomain of it,
 * so `google.com` excludes `docs.google.com` but not `notgoogle.com`.
 */

/** Whether `hostname` is excluded by `sites`: listed itself, or a subdomain of a listed hostname. */
export function isExcluded(hostname: string, sites: readonly string[]): boolean {
  const host = cleanHostname(hostname);
  return sites.some((site) => covers(site, host));
}

/**
 * Turns what the user enters (a hostname, or a URL) into the hostname to store: lowercase, with the
 * scheme, credentials, port, path, a leading `*.` and a trailing dot stripped. Undefined if it is not a hostname.
 */
export function normaliseSite(input: string): string | undefined {
  let text = input.trim();
  if (text === "") return undefined;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) text = `http://${text}`;
  let hostname: string;
  try {
    hostname = new URL(text).hostname;
  } catch {
    return undefined;
  }
  hostname = cleanHostname(hostname.replace(/^\*\./, ""));
  return isHostname(hostname) ? hostname : undefined;
}

/**
 * The toolbar icon's toggle. A hostname that is not excluded is added. An excluded one is included
 * again: every listed hostname that excludes it is removed.
 */
export function toggleExcludedSite(sites: readonly string[], hostname: string): string[] {
  const host = cleanHostname(hostname);
  if (isExcluded(host, sites)) return sites.filter((site) => !covers(site, host));
  return [...sites, host];
}

function covers(site: string, host: string): boolean {
  return host === site || host.endsWith(`.${site}`);
}

function cleanHostname(hostname: string): string {
  return hostname.toLowerCase().replace(/\.$/, "");
}

/** Dot-separated labels of letters, digits and hyphens (IPv4 addresses included), or a bracketed IPv6 address. */
function isHostname(hostname: string): boolean {
  return /^[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(hostname) || /^\[[0-9a-f:.]+\]$/.test(hostname);
}
