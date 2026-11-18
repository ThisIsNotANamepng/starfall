// EXPORTS (fps-props.js): buildProps(L, th, ctx) -> THREE.Group | null. Called once from buildWorld (fps-world.js), after the wall kit.
// Visual-only set dressing (the tile grid is never touched, so selfCheck/pathing/co-op determinism are unaffected; everything is hash-seeded, no Math.random):
//   1. room-type prop kits against wall faces, picked from the room's label (LAYOUTS[i].names): armory, bridge, med, galley, quarters, engineering, lab, cargo, office; other rooms and
//      the corridors between rooms (cells inside no label) get thin generic dressing (extinguisher, cable tray, handrail, risers, wear streaks);
//   2. one lit room-name sign per room (a single atlas texture, one merged mesh);
//   3. L.landmarks as set pieces by the kind of tile under them: VOID = freestanding (shuttle outside the windows), WALL = relief on the exposed faces of that block, LM = solid full-height piece filling
//      its m.w x m.w cells (the level build made them solid, fps-layouts.js solidLandmarks), other floor = the old low walk-through plate (landmark with no free spot).
// Props live in a face frame (x along the wall, y up, z out of the wall into the room, <= ~0.7 m deep). One InstancedMesh per variant actually used + one for emissive bits (the shared
// trims material, so setPower in buildWorld brightens them with everything else). ?props=0 on the page URL turns it all off (before/after shots).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { merge, T, B, Cy } from './fps-world.js';
import { CELL, FLOOR, WALL, LM } from './fps-levels.js';

const b = (w, h, d, x, y, z, c, r = .5, m = .7, rx = 0, ry = 0, rz = 0) => [B(w, h, d), T(x, y, z, rx, ry, rz), c, r, m];
const cy = (rad, h, x, y, z, c, r = .4, m = .8, rz = 0) => [Cy(rad, rad, h, 10), T(x, y, z, 0, 0, rz), c, r, m];
const cone = (rad, h, x, y, z, c, rx = 0, rz = 0) => [new THREE.ConeGeometry(rad, h, 6), T(x, y, z, rx, 0, rz), c, .25, .4];

// ------------------------------------------------------------------ kits: pal -> {p: merge parts, g: glow boxes [x,y,z,w,h,d,colourKey]} in the face frame
export const KITS = {
  armory: [
    P => ({ p: [b(1.8, 1.5, .06, 0, 1.45, .03, P.dark), b(1.8, .05, .2, 0, .72, .1, P.metal), b(1.8, .06, .02, 0, 2.17, .07, P.trim, .4, .6),
      ...[-.7, -.35, 0, .35, .7].flatMap((x, i) => [b(.06, .95, .05, x, 1.45, .1, P.dark, .4, .9), b(.09, .3, .07, x, 1.1 + (i % 2) * .05, .1, P.body2, .5, .6), b(.05, .2, .05, x + .05, 1.68, .08, P.metal, .3, 1)])], g: [[-.8, 2.0, .08, .05, .05, .02, 'g'], [.8, 2.0, .08, .05, .05, .02, 'g']] }),
    P => ({ p: [...[-.62, 0, .62].flatMap(x => [b(.58, 2.0, .5, x, 1, .25, P.body, .45, .8), b(.4, .05, .02, x, 1.6, .51, P.dark, .5, .5), b(.4, .05, .02, x, 1.45, .51, P.dark, .5, .5), b(.05, .3, .04, x + .2, 1.1, .52, P.metal, .3, 1), b(.5, .04, .02, x, 1.85, .51, P.trim, .4, .5)])], g: [[-.62, 2.05, .52, .08, .03, .01, 'g'], [0, 2.05, .52, .08, .03, .01, 'g'], [.62, 2.05, .52, .08, .03, .01, 'r']] }),
    P => ({ p: [b(.9, .45, .55, -.45, .225, .35, P.body2, .6, .5), b(.9, .45, .55, .5, .225, .35, P.body, .6, .5), b(.85, .45, .5, 0, .675, .35, P.body2, .6, .5, 0, .08), b(.5, .3, .4, -.5, .6, .35, P.dark, .6, .5, 0, -.1),
      b(.92, .06, .02, -.45, .3, .63, P.trim, .5, .5), b(.92, .06, .02, .5, .3, .63, P.trim, .5, .5), b(.4, .2, .3, .6, .55, .3, P.body, .6, .5)], g: [] }),
  ],
  bridge: [
    P => ({ p: [b(1.8, .85, .55, 0, .425, .3, P.dark, .45, .8), b(1.85, .08, .5, 0, .9, .3, P.body, .4, .8, -.3), b(1.85, .04, .04, 0, .96, .06, P.trim, .4, .6), b(1.7, .6, .05, 0, 1.55, .03, P.dark, .3, .8)],
      g: [[-.55, 1.55, .07, .5, .4, .01, 'w'], [0, 1.55, .07, .5, .4, .01, 'c'], [.55, 1.55, .07, .5, .4, .01, 'a'], [0, .93, .35, 1.4, .02, .22, 'c']] }),
    P => ({ p: [b(1.9, 1.1, .1, 0, 1.75, .05, P.dark, .3, .8), b(1.95, .05, .14, 0, 2.33, .07, P.trim, .4, .6), b(1.95, .05, .14, 0, 1.17, .07, P.trim, .4, .6), b(1.4, .7, .5, 0, .35, .3, P.body, .5, .7)],
      g: [[-.5, 1.85, .11, .8, .6, .01, 'c'], [.55, 1.95, .11, .5, .3, .01, 'a'], [.55, 1.55, .11, .5, .3, .01, 'g'], [0, .72, .3, 1.2, .02, .4, 'c']] }),
    P => ({ p: [b(1.5, .1, .8, 0, .95, .5, P.body, .4, .8), cy(.14, .9, 0, .45, .5, P.dark), b(.6, .06, .6, 0, .04, .5, P.dark), b(1.6, .1, .3, 0, .5, .15, P.body2, .5, .5)], g: [[0, 1.01, .5, 1.3, .02, .65, 'c'], [-.4, 1.04, .45, .12, .06, .12, 'a'], [.45, 1.04, .6, .12, .06, .12, 'r']] }),
  ],
  med: [
    P => ({ p: [b(1.4, .9, .45, -.2, .45, .3, P.white, .5, .3), b(1.45, .05, .5, -.2, .92, .3, P.metal, .3, .9), b(.5, .35, .1, .7, 1.55, .06, P.dark, .4, .6), b(.7, .5, .3, -.5, 1.85, .2, P.white, .5, .3), b(.04, 1.1, .04, .7, .55, .1, P.metal, .3, 1)],
      g: [[.7, 1.55, .12, .4, .25, .01, 'g'], [-.2, 1.2, .52, .1, .3, .01, 'g'], [-.2, 1.2, .52, .3, .1, .01, 'g']] }),
    P => ({ p: [b(1.8, .14, .7, 0, .55, .4, P.white, .6, .2), b(1.0, .16, .72, .45, .64, .4, P.cloth, .8, 0), b(.3, .1, .4, -.7, .68, .4, P.white, .8, 0), ...[[-.85, .2], [.85, .2], [-.85, .6], [.85, .6]].map(([x, z]) => cy(.03, .5, x, .25, z + .1, P.metal, .3, 1)),
      cy(.025, 1.8, -.95, .9, .12, P.metal, .3, 1), b(.4, .02, .02, -.85, 1.75, .12, P.metal, .3, 1), b(.12, .25, .02, -.75, 1.6, .12, P.white, .3, .2)], g: [[.6, 1.6, .07, .5, .3, .01, 'g']] }),
    P => ({ p: [...[-.9, .9].map(x => b(.05, 2.0, .4, x, 1, .22, P.metal, .4, .9)), ...[.2, .75, 1.3, 1.85].map(y => b(1.8, .04, .4, 0, y, .22, P.metal, .4, .9)),
      ...[[-.6, .35], [-.1, .35], [.5, .35], [-.4, .9], [.2, .9], [.65, .9], [-.5, 1.45], [.1, 1.45]].map(([x, y], i) => b(.34, .3, .28, x, y + .17, .22, i % 3 ? P.white : P.red, .6, .2))], g: [] }),
  ],
  galley: [
    P => ({ p: [b(1.9, .9, .6, 0, .45, .32, P.body2, .5, .6), b(1.95, .05, .64, 0, .92, .32, P.dark, .4, .8), b(.5, .04, .35, -.5, .95, .32, P.metal, .3, 1), cy(.02, .3, -.5, 1.1, .12, P.metal, .3, 1), cy(.16, .22, .3, 1.05, .35, P.metal, .3, 1), cy(.12, .16, .65, 1.02, .4, P.metal, .3, 1),
      b(1.7, .05, .1, 0, 2.0, .1, P.metal, .3, 1), ...[-.6, -.2, .3, .7].map(x => cy(.03, .3, x, 1.82, .1, P.dark))], g: [[.75, .8, .64, .1, .04, .01, 'a']] }),
    P => ({ p: [b(.9, 2.0, .65, -.5, 1, .34, P.body2, .5, .5), b(.04, .9, .04, -.15, 1.3, .68, P.metal, .3, 1), b(.04, .5, .04, -.15, .4, .68, P.metal, .3, 1), ...[.6, 1.1, 1.6].map(y => b(.8, .04, .3, .55, y, .16, P.metal, .4, .9)),
      ...[.15, .45, .75].flatMap((x, i) => [cy(.07, .2, .3 + x, .72, .16, [P.red, P.cloth, P.trim][i], .5, .2), cy(.07, .2, .3 + x, 1.22, .16, [P.cloth, P.white, P.red][i], .5, .2)])], g: [[-.5, 1.75, .68, .12, .04, .01, 'g']] }),
    P => ({ p: [b(1.5, .07, .6, 0, .78, .5, P.body2, .4, .5), ...[-.65, .65].map(x => cy(.04, .75, x, .38, .5, P.metal, .3, 1)), b(1.6, .05, .28, 0, .45, .14, P.dark, .6, .5), b(1.6, .3, .06, 0, .6, .04, P.dark, .6, .5)], g: [] }),
  ],
  quarters: [
    P => ({ p: [...[[-.9, .12], [.9, .12], [-.9, .66], [.9, .66]].map(([x, z]) => cy(.035, 1.9, x, .95, z, P.metal, .3, 1)), b(1.75, .12, .62, 0, .45, .4, P.cloth, .85, 0), b(1.75, .12, .62, 0, 1.3, .4, P.cloth, .85, 0), b(.4, .1, .4, -.65, .54, .4, P.white, .9, 0), b(.4, .1, .4, -.65, 1.39, .4, P.white, .9, 0),
      b(.04, .9, .04, .96, 1.0, .72, P.metal, .3, 1)], g: [[.5, 1.75, .1, .2, .03, .05, 'a']] }),
    P => ({ p: [...[-.7, -.15].map(x => b(.52, 1.9, .45, x, .95, .24, P.body, .45, .8)), b(.8, .06, .5, .55, .75, .3, P.body2, .5, .5), cy(.03, .7, .9, .38, .5, P.metal, .3, 1), b(.04, .04, .04, .55, .78, .5, P.dark), b(.3, .02, .2, .55, .8, .3, P.dark), b(.05, .35, .05, .35, .95, .2, P.metal, .3, 1)], g: [[.55, 1.2, .09, .4, .28, .01, 'c'], [.35, 1.13, .26, .06, .04, .06, 'a']] }),
    P => ({ p: [b(1.2, .06, .3, 0, 1.4, .17, P.body2, .5, .5), b(1.2, .06, .3, 0, 1.9, .17, P.body2, .5, .5), b(.3, .24, .22, -.3, 1.55, .17, P.cloth, .8, 0), b(.25, .3, .22, .15, 1.58, .17, P.red, .8, 0), b(1.0, .45, .55, 0, .225, .35, P.body, .6, .6), b(1.04, .05, .58, 0, .47, .35, P.trim, .5, .6)], g: [] }),
  ],
  engineering: [
    P => ({ p: [...[-.5, .5].flatMap(x => [cy(.34, 2.9, x, 1.45, .4, P.body2, .4, .8), cy(.37, .1, x, .6, .4, P.dark), cy(.37, .1, x, 1.5, .4, P.dark), cy(.37, .1, x, 2.4, .4, P.dark), cy(.2, .1, x, 2.95, .4, P.metal, .3, 1)]), b(.12, .12, .5, 0, 2.2, .3, P.metal, .3, 1)],
      g: [[-.5, 1.1, .75, .12, .12, .02, 'a'], [.5, 1.1, .75, .12, .12, .02, 'g']] }),
    P => ({ p: [cy(.16, 3.9, -.6, 1.95, .3, P.metal, .35, 1), cy(.1, 3.9, -.25, 1.95, .22, P.trim, .4, .9), cy(.12, 3.9, .3, 1.95, .26, P.body2, .4, 1), cy(.2, .08, -.6, 1.0, .3, P.dark), cy(.15, .08, -.25, 2.0, .22, P.dark), cy(.17, .08, .3, 0.6, .26, P.dark), cy(.2, .08, -.6, 3.0, .3, P.dark),
      b(.8, .06, .1, -.3, 1.0, .25, P.dark), b(.8, .06, .1, .1, 3.2, .25, P.dark), [new THREE.TorusGeometry(.14, .02, 5, 12), T(.3, 1.4, .43), P.red, .5, .6]], g: [[.3, 1.7, .4, .06, .06, .02, 'r']] }),
    P => ({ p: [b(1.7, 1.9, .5, 0, .95, .27, P.dark, .5, .8), b(1.6, .04, .02, 0, 1.5, .52, P.metal, .4, .9), b(.04, 1.8, .02, 0, .95, .52, P.metal, .4, .9), b(.5, .06, .02, -.5, 1.8, .52, P.trim, .4, .6)],
      g: [...[0, 1, 2, 3, 4].map(i => [-.7 + i * .12, 1.2, .52, .06, .06, .01, ['g', 'g', 'a', 'g', 'r'][i]]), ...[0, 1, 2, 3].map(i => [.2 + i * .15, .6, .52, .08, .08, .01, ['c', 'g', 'g', 'a'][i]])] }),
  ],
  cargo: [
    P => ({ p: [b(.9, .7, .8, -.5, .35, .45, P.body, .6, .5), b(.9, .7, .8, .5, .35, .45, P.body2, .6, .5, 0, .04), b(.9, .7, .8, 0, 1.05, .45, P.body, .6, .5, 0, -.06), b(.92, .08, .82, -.5, .4, .45, P.trim, .5, .5), b(.92, .08, .82, 0, 1.1, .45, P.trim, .5, .5)], g: [] }),
    P => ({ p: [...[[-.55, .3], [0, .33], [.55, .3]].flatMap(([x, z], i) => [cy(.27, .85, x, .43, z + .14, i === 1 ? P.trim : P.body, .5, .7), cy(.28, .05, x, .6, z + .14, P.dark), cy(.28, .05, x, .25, z + .14, P.dark)]), b(1.7, .1, .06, 0, 1.2, .04, P.metal, .4, .9)], g: [] }),
    P => ({ p: [...[-.9, .9].map(x => b(.05, 2.2, .45, x, 1.1, .24, P.metal, .4, .9)), ...[.3, 1.0, 1.7].map(y => b(1.8, .04, .45, 0, y, .24, P.metal, .4, .9)),
      ...[[-.5, .3], [.2, .3], [.6, .3], [-.3, 1.0], [.4, 1.0], [-.6, 1.7], [0, 1.7]].map(([x, y], i) => b(.5, .38, .35, x, y + .21, .26, i % 2 ? P.body : P.body2, .7, .3))], g: [] }),
    P => ({ p: [b(1.3, .12, 1.0, 0, .06, .55, P.dark, .8, .1), b(1.1, .08, .9, 0, .16, .55, P.dark, .8, .1), b(1.0, .8, .8, 0, .6, .55, P.body2, .7, .3), b(1.02, .8, .02, 0, .6, .96, P.trim, .6, .3)], g: [] }),
  ],
  lab: [
    P => ({ p: [b(1.9, .9, .6, 0, .45, .32, P.white, .5, .3), b(1.95, .05, .64, 0, .92, .32, P.dark, .3, .5), b(1.7, .6, .3, 0, 1.95, .17, P.white, .5, .3), ...[[-.6, .2], [.1, .25], [.7, .18]].map(([x, h], i) => cy(.07, h, x, .95 + h / 2, .3, [P.cloth, P.white, P.red][i], .3, .2)), b(.4, .25, .25, .5, 1.07, .45, P.dark, .4, .8)],
      g: [[0, 1.95, .33, 1.5, .4, .01, 'c'], [-.6, 1.05, .3, .08, .08, .08, 'g']] }),
    P => ({ p: [...[-.5, .5].flatMap(x => [cy(.32, .1, x, .12, .4, P.dark), cy(.32, .1, x, 1.58, .4, P.dark), cy(.31, 1.4, x, .85, .4, P.metal, .1, .3)]), b(1.8, .5, .3, 0, .3, .16, P.body, .5, .7)], g: [[-.5, .85, .4, .36, 1.2, .36, 'c'], [.5, .85, .4, .36, 1.2, .36, 'g']] }),
    P => ({ p: [...[-.45, .45].map(x => b(.8, 2.0, .6, x, 1, .32, P.dark, .5, .8)), ...[-.45, .45].map(x => b(.7, .02, .02, x, 1.7, .62, P.metal, .4, .9))], g: [...[0, 1, 2, 3, 4, 5].flatMap(i => [[-.65 + (i % 2) * .4 - .02, 1.5 - (i >> 1) * .4, .62, .08, .05, .01, i === 2 ? 'a' : 'g'], [.25 + (i % 2) * .4, 1.5 - (i >> 1) * .4, .62, .08, .05, .01, i === 4 ? 'r' : 'c']])] }),
  ],
  office: [
    P => ({ p: [b(1.6, .06, .7, 0, .75, .4, P.body2, .4, .5), b(.5, .7, .6, -.55, .38, .4, P.body, .5, .7), cy(.03, .7, .7, .38, .6, P.metal, .3, 1), b(.55, .38, .05, .2, 1.05, .2, P.dark, .4, .6), b(.04, .2, .04, .2, .85, .2, P.metal, .3, 1)], g: [[.2, 1.05, .23, .46, .3, .01, 'c']] }),
    P => ({ p: [...[-.62, 0, .62].map(x => b(.56, 1.4, .5, x, .7, .27, P.body, .5, .8)), ...[-.62, 0, .62].flatMap(x => [.3, .7, 1.1].map(y => b(.44, .02, .02, x, y, .53, P.dark))), b(1.9, .05, .54, 0, 1.42, .27, P.metal, .4, .9)], g: [] }),
  ],
};
// generic thin dressing, usable anywhere (kitless rooms, corridors): <= .3 m deep
export const GENERIC = [
  P => ({ p: [cy(.08, .5, .3, 1.15, .13, P.red, .4, .5), b(.12, .04, .1, .3, 1.42, .12, P.dark), b(.3, .02, .02, .3, 1.05, .08, P.metal), b(.28, .18, .02, -.35, 1.6, .02, P.dark)], g: [[-.35, 1.6, .04, .24, .12, .01, 'g']] }),
  P => ({ p: [b(1.95, .06, .3, 0, 2.55, .17, P.dark, .5, .8), ...[-.7, 0, .7].map(x => b(.05, .3, .26, x, 2.45, .15, P.metal, .4, .9)), ...[-.08, .02, .1].map((z, i) => cy(.03, 1.95, 0, 2.62, .17 + z, [P.trim, P.red, P.metal][i], .5, .6, Math.PI / 2))], g: [] }),
  P => ({ p: [b(1.95, .05, .07, 0, 1.0, .24, P.metal, .3, 1), ...[-.9, 0, .9].map(x => b(.04, .95, .04, x, .5, .24, P.metal, .3, 1)), b(1.95, .03, .05, 0, .55, .24, P.metal, .3, 1)], g: [] }),
  P => ({ p: [cy(.09, 3.9, -.5, 1.95, .14, P.metal, .35, 1), cy(.06, 3.9, -.25, 1.95, .12, P.trim, .4, .9), cy(.12, .06, -.5, .9, .14, P.dark), cy(.12, .06, -.5, 2.8, .14, P.dark), [new THREE.TorusGeometry(.1, .02, 5, 12), T(.3, 1.3, .08), P.red, .5, .6], cy(.015, .15, .3, 1.3, .08, P.metal, .3, 1)], g: [] }),
  P => ({ p: [b(.5, .7, .2, .2, 1.3, .1, P.dark, .5, .8), b(.54, .04, .22, .2, 1.67, .1, P.trim, .5, .6), cy(.03, .6, .2, 1.95, .06, P.metal, .4, 1), ...[-.7, -.5, -.3].map(x => b(.18, .02, .01, x, .05, .22, P.trim, .6, .2, 0, 0, .5))], g: [[.12, 1.4, .21, .05, .05, .01, 'a'], [.3, 1.4, .21, .05, .05, .01, 'g']] }),
  P => ({ p: [b(.14, 1.1, .012, -.4, 1.2, .006, P.wear, 1, 0), b(.08, .6, .012, .1, 1.5, .006, P.wear, 1, 0), b(.5, .35, .012, .45, .5, .006, P.wear, 1, 0), b(.9, .05, .012, 0, .08, .006, P.wear, 1, 0)], g: [] }),
];
// ------------------------------------------------------------------ landmark set pieces
const FAM = { hull: 'shuttle wreck lifeboat barge raider ejection antenna turret gun rail drill helm shelter', furnace: 'breach forge fire launchpit coolant reactor corevault conveyor',
  crystal: 'shard crown socket seal keystone diadem mind pylonstump cradle vrax', plaque: 'memorial inscription prayer speaker', pipes: 'algae market counting prison' };
const FAMILY = {}; for (const f in FAM) for (const k of FAM[f].split(' ')) FAMILY[k] = f;
const BIG = new Set('crown cradle launchpit seal coolant forge reactor corevault shuttle wreck barge raider'.split(' '));
// relief on one exposed wall face (face frame, <= .5 deep)
export const FACADE = {
  hull: P => ({ p: [b(1.95, 2.4, .2, 0, 1.6, .1, P.body2, .5, .7), b(1.95, .14, .24, 0, .45, .12, P.trim, .5, .5), b(1.95, .14, .24, 0, 2.85, .12, P.trim, .5, .5), ...[-.7, .7].map(x => b(.08, 2.4, .28, x, 1.6, .14, P.dark, .5, .8)), b(1.2, .5, .3, 0, 3.3, .17, P.body, .5, .7)],
    g: [-.55, 0, .55].map(x => [x, 1.9, .21, .32, .26, .01, 'w']) }),
  furnace: P => ({ p: [b(1.8, 1.8, .26, 0, 1.2, .13, P.dark, .6, .8), b(1.5, 1.4, .08, 0, 1.2, .3, P.dark, .5, .8), b(.5, 1.4, .3, 0, 3.0, .15, P.dark, .6, .8), cy(.14, 1.2, .6, 3.1, .2, P.metal, .4, 1)], g: [[0, 1.2, .35, 1.0, .8, .02, 'o'], [0, .55, .35, 1.4, .06, .02, 'a']] }),
  crystal: P => ({ p: [b(1.9, .5, .3, 0, .25, .15, P.body, .5, .6), cone(.28, 1.6, -.5, 1.0, .35, P.crys, -.35, 0), cone(.34, 2.2, .1, 1.4, .3, P.crys, -.2, .1), cone(.22, 1.3, .65, .85, .4, P.crys, -.5, -.15), cone(.18, .9, -.1, .65, .55, P.crys, -.7, 0)], g: [[0, .5, .31, 1.7, .04, .02, 'a']] }),
  plaque: P => ({ p: [b(1.4, 2.2, .14, 0, 1.4, .07, P.stone, .8, .1), b(1.5, .08, .2, 0, 2.55, .1, P.trim, .4, .8), b(1.5, .08, .2, 0, .28, .1, P.trim, .4, .8)], g: [-.5, -.15, .2, .55].map((y, i) => [0, 1.9 + y * 1.1 - 1, .15, 1.0 - i * .12, .04, .01, 'a']) }),
  pipes: P => ({ p: [...[-.6, 0, .6].map((x, i) => cy(.13 + i % 2 * .04, 3.9, x, 1.95, .24, i === 1 ? P.trim : P.metal, .4, 1)), b(1.9, .14, .14, 0, 1.3, .24, P.dark, .5, .8), b(1.9, .14, .14, 0, 2.7, .24, P.dark, .5, .8), [new THREE.TorusGeometry(.18, .025, 5, 14), T(.3, 1.9, .5), P.red, .5, .6]], g: [[-.3, 1.55, .38, .08, .08, .02, 'g'], [.3, 1.55, .38, .08, .08, .02, 'a']] }),
};
// low floor installation, <= .35 m high, centred on the landmark: plate + ring + family details
export function floorPiece(f, r, P) {
  const p = [[Cy(r, r, .08, 28), T(0, .04, 0), P.dark, .6, .8], [new THREE.TorusGeometry(r * .86, .035, 5, 32), T(0, .09, 0, Math.PI / 2), P.trim, .4, .7]], g = [];
  const ring = (n, key, w = .16, h = .03, rr = .72) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; g.push([Math.cos(a) * r * rr, .1, Math.sin(a) * r * rr, w, h, .07, key, -a - Math.PI / 2]); } };
  if (f === 'hull') { for (let i = 0; i < 4; i++) p.push(b(r * .8, .02, .16, 0, .09, 0, P.yellow, .6, .2, 0, i * Math.PI / 4)); ring(8, 'a'); }
  else if (f === 'furnace') { p.push([Cy(r * .7, r * .7, .05, 20), T(0, .1, 0), 0x0c0c0e, .9, .2]); for (let i = 0; i < 7; i++) g.push([Math.cos(i * 2.1) * r * .3, .13, Math.sin(i * 2.1) * r * .3, r * .7, .02, .07, 'o', -i * 2.1]); ring(6, 'r', .3, .04, .85); }
  else if (f === 'crystal') { ring(10, 'a', .3, .05, .62); for (let i = 0; i < 5; i++) p.push(cone(.1 + (i % 3) * .04, .3 + (i % 2) * .12, Math.cos(i * 1.26) * r * .35, .22, Math.sin(i * 1.26) * r * .35, P.crys)); }
  else if (f === 'plaque') { for (let i = 0; i < 5; i++) { const a = (i / 4 - .5) * 2.4; p.push(b(.5, .3, .14, Math.sin(a) * r * .7, .22, -Math.cos(a) * r * .7, P.stone, .8, .1, 0, -a), b(.4, .02, .08, Math.sin(a) * r * .7, .38, -Math.cos(a) * r * .7, P.trim, .4, .8, 0, -a)); } }
  else { p.push(b(r * 1.1, .05, r * 1.1, 0, .11, 0, P.body2, .5, .7), [Cy(r * .4, r * .4, .06, 14), T(0, .14, 0), P.metal, .3, 1]); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.push([x * r * .48, .15, z * r * .48, .06, .03, .06, 'g']); }
  return { p, g };
}
// SOLID floor landmark (tile LM): full-height piece filling a square of half-size s metres (1 cell = s .92, 3x3 cells = s 2.92) so what is seen is what collides; H stays under WALL_H (4)
export function solidPiece(f, s, P) {
  const q = 2 * s, H = 2.2 + .4 * s, p = [b(q, .45, q, 0, .225, 0, P.dark, .6, .8)], g = [];
  const sides = (y, w, h, key, d = s) => { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.push([Math.sin(a) * 2 * d, y, Math.cos(a) * 2 * d, w, h, .03, key, a]); } }; // a glow panel on each of the 4 faces; d is in units of q (box half-width = q*k/2 = s*k), hence 2*d
  if (f === 'hull') { p.push(b(q * .94, H * .5, q * .94, 0, .45 + H * .25, 0, P.body2, .5, .7), b(q * .62, H * .3, q * .62, 0, .45 + H * .5 + H * .15, 0, P.body, .5, .7), b(q * .97, .14, q * .97, 0, .75, 0, P.yellow, .6, .2), cy(.05 * s + .04, H * .55, s * .55, .45 + H * .5 + H * .27, s * .55, P.metal, .3, 1)); sides(.45 + H * .35, q * .5, .26, 'w', s * .475); sides(.45 + H * .5 + H * .15, q * .3, .18, 'a', s * .31 + .02); }
  else if (f === 'furnace') { p.push(b(q * .9, H * .62, q * .9, 0, .45 + H * .31, 0, P.dark, .6, .8), b(q * .96, .12, q * .96, 0, .45 + H * .62, 0, P.trim, .4, .7), cy(.12 * s + .1, H * .5, s * .45, .45 + H * .62 + H * .25, s * .45, P.metal, .4, 1), cy(.09 * s + .08, H * .4, -s * .45, .45 + H * .62 + H * .2, -s * .45, P.dark, .5, .8)); sides(.45 + H * .3, q * .5, H * .26, 'o', s * .45 + .02); sides(.62, q * .8, .05, 'r', s * .45 + .02); }
  else if (f === 'crystal') { p.push(b(q * .9, .3, q * .9, 0, .6, 0, P.body, .5, .6), cone(.3 * s + .12, H * 1.05, 0, .75 + H * .52, 0, P.crys, 0, 0), ...[[.55, .5], [-.5, .55], [.45, -.55], [-.55, -.45]].map(([x, z], i) => cone(.17 * s + .08, H * (.45 + i % 2 * .15), x * s, .75 + H * (.22 + i % 2 * .07), z * s, P.crys, z * .25, -x * .25))); sides(.5, q * .8, .06, 'a', s * .45 + .01); }
  else if (f === 'plaque') { p.push(b(q * .94, .5, q * .94, 0, .7, 0, P.stone, .8, .1), b(q * .2 + .3, H * .72, q * .66, 0, .95 + H * .36, 0, P.stone, .8, .1), b(q * .26 + .3, .1, q * .72, 0, .95 + H * .72, 0, P.trim, .4, .8), ...(s > 2 ? [-1, 1].map(x => cy(.3, H * .8, x * s * .7, .95 + H * .4, 0, P.stone, .8, .1)) : [])); for (const x of [-1, 1]) for (let i = 0; i < 4; i++) g.push([x * (q * .1 + .16), .95 + H * .55 - i * H * .13, 0, .03, .05, q * (.5 - i * .08), 'a']); }
  else { p.push(b(q * .82, H * .55, q * .82, 0, .45 + H * .275, 0, P.body, .5, .8), b(q * .9, .1, q * .9, 0, .45 + H * .55, 0, P.metal, .3, 1), ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => cy(.07 * s + .06, H * .85, x * s * .78, .45 + H * .42, z * s * .78, P.metal, .35, 1)), b(q * .9, .14, .14, 0, .45 + H * .8, 0, P.dark, .5, .8), [new THREE.TorusGeometry(.2 * s + .08, .03, 5, 14), T(0, .45 + H * .3, s * .42 + .02), P.red, .5, .6]); sides(.45 + H * .4, .12, .12, 'g', s * .41 + .02); sides(.45 + H * .2, .12, .12, 'a', s * .41 + .02); }
  return { p, g };
}
// freestanding shuttle (the ones outside the windows of mission 3)
export const shuttle = P => ({ p: [[Cy(1.1, 1.1, 8, 14), T(0, 0, 0, 0, 0, Math.PI / 2), P.body2, .4, .7], [new THREE.ConeGeometry(1.1, 2.2, 14), T(5.1, 0, 0, 0, 0, -Math.PI / 2), P.body2, .4, .7], b(2.2, .15, 6.5, -1, -.4, 0, P.body, .5, .7), b(1.6, 1.8, .15, -3.6, 1.2, 0, P.body, .5, .7), b(1.8, .3, 3, -3.7, .2, 0, P.body, .5, .7),
  ...[-1.5, 1.5].map(z => cy(.5, 1.6, -4.4, -.2, z, P.dark, .5, .8, Math.PI / 2)), b(8, .12, .02, 0, .1, 1.1, P.trim, .5, .5), b(8, .12, .02, 0, .1, -1.1, P.trim, .5, .5)],
  g: [...[0, 1, 2, 3, 4].flatMap(i => [[-2.4 + i * 1.2, .5, 1.06, .5, .3, .02, 'w'], [-2.4 + i * 1.2, .5, -1.06, .5, .3, .02, 'w']]), [-5.25, -.2, 1.5, .1, .6, .6, 'c'], [-5.25, -.2, -1.5, .1, .6, .6, 'c'], [5.6, 0, 0, .2, .3, .3, 'r']] });

// ------------------------------------------------------------------ build
const ROOMS = [['med', /med|infirm|sick|clinic|surg/], ['galley', /galley|mess|kitchen|canteen/], ['armory', /armory|barracks|arsenal|security|guard|checkpoint/], ['bridge', /bridge|helm|command|control|ready|tactical|interrogation|gallery/],
  ['quarters', /quarters|crew|bunk|resident|homes|cell|dorm/], ['engineering', /reactor|engineer|heat|forge|smelter|coolant|breaker|assembly|cradle|generator|power/], ['lab', /lab|science|record|archive|relay|mind|diadem|farm|algae|stacks/],
  ['cargo', /cargo|hold|bay|dock|hangar|berth|collar|airlock|clamp|yard|market|freight|spoke|departure|landing|boarding/], ['office', /office|counting|hall/]];
const kitFor = name => { const n = (name || '').toLowerCase(); for (const [k, re] of ROOMS) if (re.test(n)) return k; return null; };
const GL = { a: [1, .75, .3], r: [1, .15, .1], g: [.2, 1, .3], w: [.75, .9, 1], c: [.2, .8, 1], o: [1, .45, .08] };

export function palette(th) {
  const nv = th.navy, vh = ['iron', 'lattice', 'ring', 'ash'].includes(th.style), ea = th.style === 'earth';
  return { dark: 0x1a1c20, metal: 0x9aa0a8, white: 0xcfd3d6, red: 0xb0302a, yellow: 0xd2a820, wear: 0x0e0e10, stone: 0x6d6f6c, body: nv ? 0x23375f : vh ? 0x3d3737 : ea ? 0x6a4a2e : 0x4d535b, body2: nv ? 0x8d96a6 : vh ? 0x5d5252 : ea ? 0xcfc9bb : 0x8d949b,
    trim: nv ? 0xc9a227 : vh ? 0xa02820 : th.accent, cloth: nv ? 0x2f4678 : vh ? 0x6a2a24 : 0x56694a, crys: th.accent };
}

export function buildProps(L, th, { faces, cx, cellLight, hash, kitM, glowMat, dim, aniso = 4 }) {
  if (typeof location !== 'undefined' && /[?&]props=0/.test(location.search)) return null;
  const P = palette(th), log = typeof location !== 'undefined' && /[?&]props=log/.test(location.search) ? [] : null; // ?props=log prints every placement (kit@cellX,cellY wallDir)
  const unit = B(1, 1, 1), items = new Map(), glows = [], used = new Set(), key = (x, y) => x + y * L.w, g = new THREE.Group();
  // reserved: anything the game places in a cell keeps its surroundings free of props
  const res = new Set(), mark = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) res.add(key(x + i, y + j)); };
  for (const o of [...L.consoles, ...L.pads, ...L.pickups, ...L.props, ...L.ents, ...L.spawns[0], ...L.spawns[1], L.player, L.exit]) if (o) mark(Math.floor(o.x), Math.floor(o.y), 1);
  for (const o of L.doors) mark(o.x, o.y, 2);
  const facesAt = new Map(); for (const f of faces) facesAt.set(key(f.x, f.y), (facesAt.get(key(f.x, f.y)) || 0) + 1);
  const roomAt = (x, y) => { let best = null; for (const l of L.labels) if (Math.abs(x - l.x) <= l.w / 2 && Math.abs(y - l.y) <= l.h / 2 && (!best || l.w * l.h < best.w * best.h)) best = l; return best; };
  const geoCache = new Map(), geo = (id, fn) => { let e = geoCache.get(id); if (!e) { const r = fn(P); e = { geo: merge(r.p), g: r.g }; geoCache.set(id, e); } return e; };
  const rot = (f, lx, lz) => [f.px + lx * Math.cos(f.ry) + lz * Math.sin(f.ry), f.pz - lx * Math.sin(f.ry) + lz * Math.cos(f.ry)];
  // place variant `id` on face f: one instance of its merged body + its glow boxes
  const place = (id, fn, f) => { if (log) log.push(`${id}@${f.x},${f.y}${f.i}${f.j}`); const e = geo(id, fn); let a = items.get(id); if (!a) items.set(id, a = { geo: e.geo, at: [] }); a.at.push({ x: f.px, z: f.pz, ry: f.ry, c: cellLight(f.x, f.y).clone() });
    for (const [lx, ly, lz, w, h, d, k, ra = 0] of e.g) { const [wx, wz] = rot(f, lx, lz); glows.push({ x: wx, y: ly, z: wz, w, h, d, ry: f.ry + ra, k }); } };
  // landmark pieces use the same machinery with a free position/rotation (no face)
  const placeAt = (id, fn, x, z, ry, c, y = 0) => { const e = geo(id, fn); let a = items.get(id); if (!a) items.set(id, a = { geo: e.geo, at: [] }); a.at.push({ x, z, ry, y, c });
    for (const [lx, ly, lz, w, h, d, k, ra = 0] of e.g) glows.push({ x: x + lx * Math.cos(ry) + lz * Math.sin(ry), y: y + ly, z: z - lx * Math.sin(ry) + lz * Math.cos(ry), w, h, d, ry: ry + ra, k }); };
  const eligible = f => L.get(f.x, f.y) === FLOOR && !f.out && !f.win && L.get(f.x + f.i, f.y + f.j) === WALL && facesAt.get(key(f.x, f.y)) === 1 && !res.has(key(f.x, f.y)) && !used.has(key(f.x, f.y));
  // 1. landmarks
  for (const m of L.landmarks || []) {
    const fam = FAMILY[m.kind]; if (!fam) { console.warn('[fps] WARN props: unknown landmark kind', m.kind); continue; }
    const t = L.get(m.x, m.y), wx = cx(m.x), wz = cx(m.y), c = cellLight(m.x, m.y).clone().multiplyScalar(1.1);
    if (t === 0) placeAt(fam + '-void' + m.kind, shuttle, wx, wz, hash(m.x, m.y) % 4 * Math.PI / 2, c, 1.4 + (hash(m.y, m.x) % 2) * .4); // the only void landmark today is the shuttle pair outside mission 3; other kinds reuse the hull
    else if (t === WALL) for (const f of faces) { if (f.win || f.out || L.get(f.x, f.y) !== FLOOR || Math.max(Math.abs(f.x + f.i - m.x), Math.abs(f.y + f.j - m.y)) > 3 || res.has(key(f.x, f.y)) || used.has(key(f.x, f.y))) continue; used.add(key(f.x, f.y)); place('fac-' + fam, FACADE[fam], f); }
    else if (t === LM) placeAt('sol-' + fam + m.w, p => solidPiece(fam, m.w * CELL / 2 - .08, p), wx, wz, 0, c);
    else placeAt('flr-' + fam + (BIG.has(m.kind) ? 'L' : 'S'), p => floorPiece(fam, BIG.has(m.kind) ? 3.4 : 2.2, p), wx, wz, 0, c);
  }
  // 2. room kits, generic dressing, room-name signs
  const signs = new Map();
  for (const f of faces) { if (!eligible(f)) continue; const room = roomAt(f.x, f.y), h = hash(f.x * 31 + f.i, f.y * 17 + f.j) % 100, kit = room && kitFor(room.name);
    if (kit && h < 40) { const v = KITS[kit], i = hash(f.y, f.x) % v.length; used.add(key(f.x, f.y)); place(kit + i, v[i], f); }
    else if (h < (!room ? 14 : kit ? 52 : 26)) { const i = hash(f.x + 5, f.y + 9) % GENERIC.length; used.add(key(f.x, f.y)); place('gen' + i, GENERIC[i], f); }
    else if (room) (signs.get(room.name) || signs.set(room.name, []).get(room.name)).push(f); }
  // signs: one per room on a face that stayed free (text = the label), one merged mesh + one atlas
  const sg = [...signs].map(([n, fs]) => [n, fs[hash(fs.length, fs[0].x) % fs.length]]); if (log) for (const [n, f] of sg) log.push(`SIGN:${n.replace(/ /g, '_')}@${f.x},${f.y}${f.i}${f.j}`);
  let signMesh = null;
  if (sg.length && typeof document !== 'undefined') {
    const RH = 64, cvs = document.createElement('canvas'); cvs.width = 512; cvs.height = RH * sg.length; const q = cvs.getContext('2d');
    sg.forEach(([name], r) => { q.fillStyle = '#14171c'; q.fillRect(0, r * RH, 512, RH); q.fillStyle = '#' + P.trim.toString(16).padStart(6, '0'); q.fillRect(0, r * RH, 512, 4); q.fillRect(0, r * RH + RH - 4, 512, 4);
      q.fillStyle = '#f2f2f2'; q.font = '600 34px Helvetica,Arial,sans-serif'; q.textBaseline = 'middle'; q.textAlign = 'center'; const t = name.toUpperCase(); let s = 34; while (q.measureText(t).width > 470 && s > 14) q.font = `600 ${--s}px Helvetica,Arial,sans-serif`; q.fillText(t, 256, r * RH + RH / 2 + 2); });
    const tex = new THREE.CanvasTexture(cvs); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = aniso;
    const gs = sg.map(([, f], r) => { const pl = new THREE.PlaneGeometry(1.7, 1.7 * RH / 512), uv = pl.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (r + 1 - uv.getY(i)) / sg.length);
      pl.rotateY(f.ry); const [ox, oz] = rot(f, 0, .03); pl.translate(ox, 2.5, oz); return pl; });
    signMesh = new THREE.Mesh(mergeGeometries(gs), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1, 1, 1).multiplyScalar(Math.max(.35, dim)) })); g.add(signMesh); }
  // 3. flush into instanced meshes
  const d = new THREE.Object3D(), col = new THREE.Color(); let tris = 0;
  for (const [, a] of items) { const m = new THREE.InstancedMesh(a.geo, kitM, a.at.length); m.frustumCulled = false; m.receiveShadow = true;
    a.at.forEach((o, i) => { d.position.set(o.x, o.y || 0, o.z); d.rotation.set(0, o.ry, 0); d.scale.set(1, 1, 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, o.c); }); g.add(m); tris += a.geo.attributes.position.count / 3 * a.at.length; }
  if (glows.length) { // big lit panels ('w' windows, 'o' furnace mouths) stay near the bloom threshold, small LEDs go well over it
    const m = new THREE.InstancedMesh(unit, glowMat, glows.length); m.frustumCulled = false;
    glows.forEach((o, i) => { const k = GL[o.k] || GL.a, s = o.k === 'w' || o.k === 'o' ? 1.05 : 2.2; d.position.set(o.x, o.y, o.z); d.rotation.set(0, o.ry, 0); d.scale.set(o.w, o.h, o.d); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, col.setRGB(k[0] * s, k[1] * s, k[2] * s).multiplyScalar(dim)); }); g.add(m); }
  g.userData.stats = { variants: items.size, instances: [...items.values()].reduce((s, a) => s + a.at.length, 0), glows: glows.length, signs: sg.length, tris: tris | 0 };
  console.log('[fps] props', JSON.stringify(g.userData.stats)); if (log) console.log('[fps] props placed', log.join(' '));
  return g;
}
