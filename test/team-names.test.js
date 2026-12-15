import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitTeamNames, nameLayouts, teamName, teamNameBaselines } from '../src/modules/stats/lib/stats-layout.js';
import { names } from '../src/modules/score/lib/score-layout.js';

// Widths at 44 px: 25 px a character, as Montserrat ExtraBold capitals roughly are.
const width = (text) => text.length * 25;

test('both names keep the full size when they fit on one line', () => {
  const fit = fitTeamNames({ home: 'PERSIB', away: 'PERSIJA' }, width, teamName);
  assert.deepEqual(fit, { size: 44, lines: { home: ['PERSIB'], away: ['PERSIJA'] } });
});

test('a long name shrinks both names alike, down to the floor', () => {
  const fit = fitTeamNames({ home: 'PERSIB BANDUNG', away: 'DEWA UNITED BANTEN' }, width, teamName);
  // 450 px at 44 → 39 px puts it in 400.
  assert.equal(fit.size, 39);
  assert.deepEqual(fit.lines, { home: ['PERSIB BANDUNG'], away: ['DEWA UNITED BANTEN'] });
});

test('a name too long at the floor breaks over two even lines at the shared size', () => {
  const fit = fitTeamNames({ home: 'PERSIB BANDUNG', away: 'JOHOR DARUL TAKZIM FOOTBALL CLUB' }, width, teamName);
  assert.equal(fit.size, teamName.minSize);
  assert.deepEqual(fit.lines.home, ['PERSIB BANDUNG']);
  assert.deepEqual(fit.lines.away, ['JOHOR DARUL TAKZIM', 'FOOTBALL CLUB']);
});

test('the shared size drops below the floor only when two lines are still too wide', () => {
  const fit = fitTeamNames({ home: 'A', away: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ' }, width, teamName);
  // One word of 650 px at 44 → 27 px.
  assert.equal(fit.size, 27);
  assert.deepEqual(fit.lines.away, ['ABCDEFGHIJKLMNOPQRSTUVWXYZ']);
});

test('nameLayouts offers one line and each two-line split', () => {
  assert.deepEqual(nameLayouts(' Johor  Darul Takzim '), [['Johor Darul Takzim'], ['Johor', 'Darul Takzim'], ['Johor Darul', 'Takzim']]);
});

test('team name lines are centred on the score boxes', () => {
  const [one] = teamNameBaselines(1, 44, teamName);
  assert.ok(Math.abs(one - 0.7 * 44 / 2 - teamName.centreY) < 1e-9);
  const [first, second] = teamNameBaselines(2, 40, teamName);
  assert.ok(Math.abs((first + second) / 2 - 0.7 * 40 / 2 - teamName.centreY) < 1e-9);
});

test('on /score a second line goes above, the last staying on the baseline', () => {
  const [first, second] = teamNameBaselines(2, 40, names);
  assert.equal(second, names.baseline);
  assert.ok(Math.abs(second - first - names.lineHeight * 40) < 1e-9);
  assert.deepEqual(teamNameBaselines(1, 44, names), [names.baseline]);
});
