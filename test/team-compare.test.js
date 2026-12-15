import assert from 'node:assert/strict';
import test from 'node:test';
import { compareTeams } from '../src/modules/config/lib/team-match.js';
import { shortTeam } from '../src/modules/config/lib/match.js';

test('compareTeams checks each side, and spots a swapped order', () => {
  assert.equal(compareTeams('Persib Bandung', 'PSS Sleman', { home: 'PERSIB BANDUNG', away: 'PSS SLEMAN' }), 'match');
  assert.equal(compareTeams('Persib Bandung', "Johor Darul Ta'zim", { home: 'Persib', away: "Johor Darul Ta'zim FC" }), 'match');
  assert.equal(compareTeams('Persib Bandung', 'PSS Sleman', { home: 'PSS Sleman', away: 'Persib Bandung' }), 'swapped');
  assert.equal(compareTeams('Persib Bandung', 'PSS Sleman', { home: 'Persib Bandung', away: 'Arema FC' }), 'partial');
  assert.equal(compareTeams('Persib Bandung', 'PSS Sleman', { home: 'Bali United', away: 'Arema FC' }), 'none');
});

test('shortTeam gives the top bar a short name', () => {
  assert.equal(shortTeam('Persib Bandung'), 'Persib');
  assert.equal(shortTeam("Johor Darul Ta'zim"), 'JDT');
  assert.equal(shortTeam('PSS Sleman'), 'PSS');
  assert.equal(shortTeam('FC Seoul'), 'Seoul');
  assert.equal(shortTeam('Indonesia'), 'Indonesia');
});
