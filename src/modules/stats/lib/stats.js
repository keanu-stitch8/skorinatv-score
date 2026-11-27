/**
 * Rows of the /stats preview graphic, in screen order, by catalog layer. A row whose layer the
 * stats source does not serve is left out. Broadcasts use the GT title, which can bind any layer.
 */
export const statRows = [
  { layer: 'PenguasaanBola', label: 'Penguasaan Bola', kind: 'split' },
  { layer: 'Tembakan', label: 'Tembakan' },
  { layer: 'TepatSasaran', label: 'Tembakan Tepat Sasaran' },
  { layer: 'Penyelamatan', label: 'Penyelamatan' },
  { layer: 'SepakPojok', label: 'Tendangan Sudut' },
  { layer: 'Pelanggaran', label: 'Pelanggaran' },
  { layer: 'Umpan', label: 'Umpan (suks.)', detail: 'UmpanSukses' },
  { layer: 'Tekel', label: 'Tekel' },
  { layer: 'KartuKuning', label: 'Kartu Kuning', icon: 'yellow' },
  { layer: 'KartuMerah', label: 'Kartu Merah', icon: 'red' },
];
