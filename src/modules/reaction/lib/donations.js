const maxDonations = 20;
const rupiah = new Intl.NumberFormat('id-ID');

/** @typedef {{id: string, donator: string, amount: number, currency: string}} Donation */

/** @returns {Donation[]} */
export function toDonations(json) {
  const donations = [];
  if (!Array.isArray(json?.data)) return donations;

  for (const row of json.data) {
    const id = typeof row?.id === 'string' ? row.id.trim() : '';
    const donator = typeof row?.donator === 'string' ? row.donator.trim() : '';
    const currency = typeof row?.currency === 'string' ? row.currency.trim() : '';
    const amount = row?.amount;
    if (!id || !donator || !currency || !Number.isFinite(amount) || amount <= 0) continue;

    donations.push({ id, donator, amount, currency });
    if (donations.length === maxDonations) break;
  }

  return donations;
}

/** @param {Donation} donation */
export function formatDonation({ donator, amount, currency }) {
  const code = currency.toUpperCase();
  const value = code === 'IDR' ? `Rp${rupiah.format(amount)}` : `${code} ${amount}`;
  return `${donator.trim().replace(/\s+/g, ' ').toUpperCase()}  ${value}`;
}
