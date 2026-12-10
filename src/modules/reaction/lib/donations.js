const maxDonations = 20;
const maxTexts = 20;
const maxTextLength = 200;
const rupiah = new Intl.NumberFormat('id-ID');

/** @typedef {{id: string, donator: string, amount: number, currency: string}} Donation */
/** @typedef {{texts: string[], noAmount: boolean}} TickerSettings */
/** @typedef {{configured: boolean, donations: Donation[]} & TickerSettings} DonationFeed */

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

/** @returns {TickerSettings} */
export function toTickerSettings(json) {
  const texts = [];
  const data = json?.data;
  if (typeof data?.text1 !== 'string') return { texts, noAmount: false };

  for (const item of data.text1.split('|')) {
    const text = item.trim().slice(0, maxTextLength).trimEnd();
    if (!text) continue;

    texts.push(text);
    if (texts.length === maxTexts) break;
  }

  return { texts, noAmount: data.no_amount === true };
}

/** @param {Donation} donation */
export function formatDonation({ donator, amount, currency }, { noAmount = false } = {}) {
  const name = donator.trim().replace(/\s+/g, ' ').toUpperCase();
  if (noAmount) return name;

  const code = currency.toUpperCase();
  const value = code === 'IDR' ? `Rp${rupiah.format(amount)}` : `${code} ${amount}`;
  return `${name}  ${value}`;
}
