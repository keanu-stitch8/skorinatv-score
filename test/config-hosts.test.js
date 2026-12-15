import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterHosts, hostRoster, parseHost, parseHosts } from '../src/modules/config/lib/hosts.js';

const four = [
  { name: ' NAP ', ig: '@nanatakgentar' },
  { name: 'Saldy', ig: 'saldy.soerianata' },
  { name: 'Edkur', ig: 'edi.kurnia' },
  { name: 'Gilbran', ig: 'gibonrs' },
];

test('a single host profile accepts an Instagram link and requires both fields', () => {
  assert.deepEqual(parseHost({ name: ' NAP ', ig: 'https://www.instagram.com/Nap_1/?abc' }), { value: { name: 'NAP', ig: 'Nap_1' } });
  assert.deepEqual(Object.keys(parseHost({ name: '  ', ig: '@' }).errors), ['name', 'ig']);
  assert.deepEqual(Object.keys(parseHost({ name: 'x'.repeat(25), ig: 'not valid' }).errors), ['name', 'ig']);
  assert.deepEqual(filterHosts(four, ' @SALDY. '), [four[1]]);
  assert.deepEqual(filterHosts(four, 'edK'), [four[2]]);
});

test('no hosts is valid', () => {
  assert.deepEqual(parseHosts([]), { value: [] });
  assert.deepEqual(parseHosts(undefined), { value: [] });
  assert.deepEqual(parseHosts(Array(4).fill({ name: ' ', ig: '' })), { value: [] });
});

test('keeps three or four hosts in order, trimmed and without "@"', () => {
  assert.deepEqual(parseHosts(four.slice(0, 3)), {
    value: [
      { name: 'NAP', ig: 'nanatakgentar' },
      { name: 'Saldy', ig: 'saldy.soerianata' },
      { name: 'Edkur', ig: 'edi.kurnia' },
    ],
  });
  assert.deepEqual(parseHosts(four).value.map((host) => host.name), ['NAP', 'Saldy', 'Edkur', 'Gilbran']);
  assert.equal(parseHosts([...four.slice(0, 3), { name: '', ig: '' }]).value.length, 3);
});

test('host 4 needs both name and IG once either is filled in', () => {
  assert.deepEqual(parseHosts([...four.slice(0, 3), { name: 'Gilbran', ig: '' }]).errors, { 'hosts.3.ig': 'IG host 4 wajib diisi.' });
  assert.deepEqual(parseHosts([...four.slice(0, 3), { name: '', ig: 'gibonrs' }]).errors, { 'hosts.3.name': 'Nama host 4 wajib diisi.' });
});

test('hosts 1–3 are required once any host is filled in', () => {
  const { errors } = parseHosts([four[0], { name: '', ig: '' }, four[2]]);
  assert.deepEqual(errors, { 'hosts.1.name': 'Nama host 2 wajib diisi.', 'hosts.1.ig': 'IG host 2 wajib diisi.' });
});

test('reads IG handles from links', () => {
  const igs = ['@nanatakgentar', 'https://www.instagram.com/saldy.soerianata/', 'instagram.com/edi.kurnia?igsh=x'];
  const { value } = parseHosts(igs.map((ig, i) => ({ name: `Host ${i + 1}`, ig })));
  assert.deepEqual(value.map((host) => host.ig), ['nanatakgentar', 'saldy.soerianata', 'edi.kurnia']);
});

test('rejects bad IG handles and long names', () => {
  for (const ig of ['nana takgentar', 'nana-gentar', 'a'.repeat(31)]) {
    assert.match(parseHosts([{ ...four[0], ig }, ...four.slice(1, 3)]).errors['hosts.0.ig'], /huruf, angka, titik/);
  }
  assert.equal(
    parseHosts([{ ...four[0], name: 'x'.repeat(25) }, ...four.slice(1, 3)]).errors['hosts.0.name'],
    'Nama host 1 maksimal 24 karakter.',
  );
});

test('rejects more than four rows and non-arrays', () => {
  assert.deepEqual(parseHosts([...four, four[0]]).errors, { hosts: 'Maksimal 4 host.' });
  assert.deepEqual(parseHosts('x').errors, { hosts: 'Data host tidak valid.' });
});

test('the host roster lists every saved host once, by IG, sorted by name', () => {
  const matches = [
    { hosts: [{ name: 'Saldy', ig: 'saldy.soerianata' }, { name: 'NAP', ig: 'nanatakgentar' }] },
    { hosts: [{ name: 'Nap', ig: 'NanaTakGentar' }, { name: 'Edkur', ig: 'edi.kurnia' }] },
    { hosts: [] },
    {},
  ];
  assert.deepEqual(hostRoster(matches), [
    { name: 'Edkur', ig: 'edi.kurnia' },
    { name: 'Nap', ig: 'NanaTakGentar' },
    { name: 'Saldy', ig: 'saldy.soerianata' },
  ]);
  assert.deepEqual(hostRoster(undefined), []);
});
