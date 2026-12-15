export const maxHosts = 4;
/** Hosts 1–3 are required once any host is filled in; host 4 is optional. */
const requiredHosts = 3;
const igPattern = /^[A-Za-z0-9._]{1,30}$/;

const clean = (value) => (typeof value === 'string' ? value.trim() : '');

/** "@x", "instagram.com/x/", "https://www.instagram.com/x?igsh=…" → "x". */
function cleanIg(value) {
  return clean(value)
    .replace(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i, '')
    .replace(/[/?#].*$/, '')
    .replace(/^@/, '');
}

const normalizeHost = (input) => ({ name: clean(input?.name), ig: cleanIg(input?.ig) });

function hostErrors({ name, ig }, label) {
  const errors = {};
  if (!name) errors.name = `Nama ${label} wajib diisi.`;
  else if (name.length > 24) errors.name = `Nama ${label} maksimal 24 karakter.`;
  if (!ig) errors.ig = `IG ${label} wajib diisi.`;
  else if (!igPattern.test(ig)) errors.ig = `IG ${label} hanya boleh huruf, angka, titik, dan garis bawah (maksimal 30).`;
  return errors;
}

/** A directory entry uses the same overlay constraints as one camera. */
export function parseHost(input) {
  const value = normalizeHost(input);
  const errors = hostErrors(value, 'host');
  return Object.keys(errors).length ? { errors } : { value };
}

/**
 * Validates the live reaction hosts of a match. Empty rows are dropped; no hosts at all is valid.
 * @returns {{value: Array<{name: string, ig: string}>} | {errors: Record<string, string>}}
 */
export function parseHosts(input) {
  if (input !== undefined && !Array.isArray(input)) return { errors: { hosts: 'Data host tidak valid.' } };
  const rows = input ?? [];
  if (rows.length > maxHosts) return { errors: { hosts: 'Maksimal 4 host.' } };

  const hosts = Array.from({ length: maxHosts }, (_, i) => normalizeHost(rows[i]));
  if (hosts.every((host) => !host.name && !host.ig)) return { value: [] };

  const errors = {};
  hosts.forEach((host, i) => {
    if (i >= requiredHosts && !host.name && !host.ig) return;
    for (const [field, message] of Object.entries(hostErrors(host, `host ${i + 1}`))) {
      errors[`hosts.${i}.${field}`] = message;
    }
  });
  if (Object.keys(errors).length) return { errors };
  return { value: hosts.filter((host) => host.name) };
}

/**
 * Every host saved on any match, once per IG (case ignored), for the host picker. A later match in the list
 * (the stores list by kickoff) wins, so a corrected name replaces the old one. Sorted by name.
 * @returns {Array<{name: string, ig: string}>}
 */
export function hostRoster(matches) {
  const byIg = new Map();
  for (const match of matches ?? []) {
    for (const host of match.hosts ?? []) byIg.set(host.ig.toLowerCase(), host);
  }
  return [...byIg.values()].sort((a, b) => a.name.localeCompare(b.name, 'id'));
}

/** Adding a camera remembers a new IG, but reordering the existing cameras must not restore deleted profiles. */
export function addedHosts(previous, hosts) {
  const known = new Set(previous.map((host) => host.ig.toLowerCase()));
  return hostRoster([{ hosts }]).filter((host) => !known.has(host.ig.toLowerCase()));
}

export function filterHosts(hosts, search) {
  const query = search.trim().toLowerCase();
  return hosts.filter(({ name, ig }) => name.toLowerCase().includes(query) || `@${ig.toLowerCase()}`.includes(query));
}
