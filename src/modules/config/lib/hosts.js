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

/**
 * Validates the live reaction hosts of a match. Empty rows are dropped; no hosts at all is valid.
 * @returns {{value: Array<{name: string, ig: string}>} | {errors: Record<string, string>}}
 */
export function parseHosts(input) {
  if (input !== undefined && !Array.isArray(input)) return { errors: { hosts: 'Data host tidak valid.' } };
  const rows = input ?? [];
  if (rows.length > maxHosts) return { errors: { hosts: 'Maksimal 4 host.' } };

  const hosts = Array.from({ length: maxHosts }, (_, i) => ({ name: clean(rows[i]?.name), ig: cleanIg(rows[i]?.ig) }));
  if (hosts.every((host) => !host.name && !host.ig)) return { value: [] };

  const errors = {};
  hosts.forEach((host, i) => {
    const n = i + 1;
    if (i >= requiredHosts && !host.name && !host.ig) return;
    if (!host.name) errors[`hosts.${i}.name`] = `Nama host ${n} wajib diisi.`;
    else if (host.name.length > 24) errors[`hosts.${i}.name`] = `Nama host ${n} maksimal 24 karakter.`;
    if (!host.ig) errors[`hosts.${i}.ig`] = `IG host ${n} wajib diisi.`;
    else if (!igPattern.test(host.ig)) {
      errors[`hosts.${i}.ig`] = `IG host ${n} hanya boleh huruf, angka, titik, dan garis bawah (maksimal 30).`;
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
