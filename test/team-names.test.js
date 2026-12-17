import assert from 'node:assert/strict';
import { test } from 'node:test';
import { montserratBaseline, names } from '../src/modules/score/lib/score-layout.js';
import { montserratCap, teamNameBox } from '../src/modules/score/lib/team-names.js';
import { teamName } from '../src/modules/stats/lib/stats-layout.js';

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`);

/** Baselines of `count` lines placed in the box as flexbox would: centred, or at its end. */
function baselines(box, spec, count) {
  const line = spec.lineHeight * spec.fontSize;
  const start = box.justify === 'center' ? box.top + (box.height - count * line) / 2 : box.top + box.height - count * line;
  const inLine = line / 2 + (montserratBaseline - 0.5) * spec.fontSize;
  return Array.from({ length: count }, (_, index) => start + index * line + inLine);
}

test('the name box is maxWidth wide, centred on x, with room for two lines', () => {
  const box = teamNameBox(teamName, 300);
  assert.equal(box.left, 300 - teamName.maxWidth / 2);
  assert.equal(box.width, teamName.maxWidth);
  near(box.height, 2 * teamName.lineHeight * teamName.fontSize);
});

test('on /stats one line or two keep their capitals centred on the score boxes', () => {
  const box = teamNameBox(teamName, 300);
  const cap = (montserratCap * teamName.fontSize) / 2;
  const [one] = baselines(box, teamName, 1);
  near(one - cap, teamName.centreY);
  const [first, second] = baselines(box, teamName, 2);
  near((first + second) / 2 - cap, teamName.centreY);
});

test('on /score the last line stands on the baseline and a second goes above', () => {
  const box = teamNameBox(names, 360);
  const [one] = baselines(box, names, 1);
  near(one, names.baseline);
  const [first, second] = baselines(box, names, 2);
  near(second, names.baseline);
  near(second - first, names.lineHeight * names.fontSize);
});

test('on /bottom one team name line keeps the PSD cap top, and two lines share its middle', async () => {
  const { bebasCap, capTop, teamNameBox, text } = await import('../src/modules/reaction/lib/bottom-layout.js');
  const spec = text.teamName;
  const line = spec.lineHeight * spec.size;
  const capTopIn = (top) => top + ((spec.lineHeight - 1) / 2) * spec.size + capTop.bebas * spec.size;
  const home = teamNameBox('home');
  // Both names are centred on their anchors, as in the bottom PSD.
  assert.equal(home.left + home.width / 2, spec.x.home);
  const away = teamNameBox('away');
  assert.equal(away.left + away.width / 2, spec.x.away);
  near(capTopIn(home.top + line / 2), spec.y);
  const middle = (capTopIn(home.top) + capTopIn(home.top + line)) / 2 + (bebasCap * spec.size) / 2;
  near(middle, spec.y + (bebasCap * spec.size) / 2);
});
