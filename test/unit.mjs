// Fast checks that need no browser: run with `npm test`.
import assert from 'node:assert/strict';
import { selfCheck as levels } from '../src/fps-levels.js';
import { selfCheck as arsenal } from '../story/arsenal-data.js';
import { WEAPONS, KINDS, damageParts } from '../src/fps-arsenal.js';

const L = levels();
assert.equal(L.missions, 24); assert.equal(L.maps, 6); assert.equal(L.distinctLayouts, 30);
assert.equal(arsenal(), true);

const hit = (w, kind, rear = false) => damageParts(WEAPONS[w].dmg ?? WEAPONS[w].damage, { K: KINDS[kind] }, WEAPONS[w], rear).hp;
const rifle = WEAPONS.rifle.dmg ?? WEAPONS.rifle.damage;
assert.equal(hit('rifle', 'brute'), rifle - KINDS.brute.armor, 'flat armor comes off each hit');
assert.ok(hit('rifle', 'walker') >= rifle * .25 - 1e-9, '25% of a hit always gets through');
assert.ok(hit('coil', 'walker') > hit('rifle', 'walker'), 'coil ignores armor');
assert.equal(hit('rifle', 'walker', true), rifle * 2, 'walker rear vent takes double and skips armor');
assert.equal(damageParts(10, { shield: 100 }, { shieldMult: 2 }).shield, 20, 'shield takes shieldMult x the hit');
console.log('unit ok', JSON.stringify(L));
