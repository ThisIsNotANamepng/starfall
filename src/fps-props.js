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
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { merge, T, B, Cy } from './fps-world.js';
import { CELL, WALL_H, FLOOR, WALL, WINDOW, DOOR, LM } from './fps-levels.js';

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
const ROOMS = [['med', /med|infirm|sick|clinic|surg/], ['galley', /galley|mess|kitchen|canteen/], ['armory', /armory|barracks|arsenal|security|guard|checkpoint/], ['bridge', /bridge|helm|command|control|ready|tactical|interrogation/],
  ['quarters', /quarters|crew|bunk|resident|homes|cell|dorm/], ['engineering', /reactor|engineer|heat|forge|smelter|coolant|breaker|assembly|cradle|generator|power|gyro/], ['lab', /lab|science|record|archive|relay|mind|diadem|farm|algae|stacks/],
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
  const geoCache = new Map(), geo = (id, fn) => { let e = geoCache.get(id); if (!e) { const r = fn(P); e = { geo: merge(r.p), g: r.g, s: r.s || null }; geoCache.set(id, e); } return e; };
  const rot = (f, lx, lz) => [f.px + lx * Math.cos(f.ry) + lz * Math.sin(f.ry), f.pz - lx * Math.sin(f.ry) + lz * Math.cos(f.ry)];
  // place variant `id` on face f: one instance of its merged body + its glow boxes
  const sOf = new Map(), place = (id, fn, f) => { if (log) log.push(`${id}@${f.x},${f.y}${f.i}${f.j}`); const e = geo(id, fn); if (e.s) sOf.set(id, e.s); let a = items.get(id); if (!a) items.set(id, a = { geo: e.geo, at: [] }); a.at.push({ x: f.px, z: f.pz, ry: f.ry, c: cellLight(f.x, f.y).clone() });
    for (const [lx, ly, lz, w, h, d, k, ra = 0] of e.g) { const [wx, wz] = rot(f, lx, lz); glows.push({ x: wx, y: ly, z: wz, w, h, d, ry: f.ry + ra, k }); } };
  // landmark pieces use the same machinery with a free position/rotation (no face)
  const placeAt = (id, fn, x, z, ry, c, y = 0) => { const e = geo(id, fn); if (e.s) sOf.set(id, e.s); let a = items.get(id); if (!a) items.set(id, a = { geo: e.geo, at: [] }); a.at.push({ x, z, ry, y, c });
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
  // variants with `s` (scanned models) use them instead of the procedural stand-in when assets/props loaded; a late load swaps the stand-ins out
  let budget = 60000; /* scanned triangles per level: placements past it keep their procedural stand-in */
  const tri = (lib, s) => s.reduce((n, [sid]) => n + (lib[sid] || []).reduce((m, p) => m + (p.geo.index ? p.geo.index.count : p.geo.attributes.position.count) / 3, 0), 0);
  const scanAdd = (a, s, lib, own = a.at) => { const by = {}; for (const o of own) for (const [sid, lx, ly, lz, ry2] of s) { const c = Math.cos(o.ry), sn = Math.sin(o.ry); (by[sid] ||= []).push({ x: o.x + lx * c + lz * sn, y: (o.y || 0) + ly, z: o.z - lx * sn + lz * c, ry: o.ry + ry2, c: o.c }); }
    for (const [sid, list] of Object.entries(by)) for (const part of lib[sid] || []) { const m = new THREE.InstancedMesh(part.geo, part.mat.clone(), list.length); m.frustumCulled = false; m.receiveShadow = true;
      list.forEach((o, i) => { d.position.set(o.x, o.y, o.z); d.rotation.set(0, o.ry, 0); d.scale.set(1, 1, 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, o.c); }); g.add(m); } };
  const late = [];
  for (const [id, a] of items) { const s = sOf.get(id); let own = a.at; if (s && SCAN_LIB) { const k = Math.min(a.at.length, Math.max(0, Math.floor(budget / Math.max(1, tri(SCAN_LIB, s))))); budget -= k * tri(SCAN_LIB, s); scanAdd(a, s, SCAN_LIB, a.at.slice(0, k)); own = a.at.slice(k); if (!own.length) continue; }
    const m = new THREE.InstancedMesh(a.geo, kitM, own.length); m.frustumCulled = false; m.receiveShadow = true;
    own.forEach((o, i) => { d.position.set(o.x, o.y || 0, o.z); d.rotation.set(0, o.ry, 0); d.scale.set(1, 1, 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, o.c); }); g.add(m); tris += a.geo.attributes.position.count / 3 * own.length; if (s && !SCAN_LIB) late.push([m, a, s]); }
  if (late.length) loadScanProps().then(lib => { if (!lib) return; for (const [m, a, s] of late) { const k = Math.min(a.at.length, Math.max(0, Math.floor(budget / Math.max(1, tri(lib, s))))); budget -= k * tri(lib, s); if (!k) continue; g.remove(m); m.dispose(); scanAdd(a, s, lib, a.at.slice(0, k)); if (k < a.at.length) { const r = new THREE.InstancedMesh(a.geo, kitM, a.at.length - k); r.frustumCulled = false; r.receiveShadow = true; a.at.slice(k).forEach((o, i) => { d.position.set(o.x, o.y || 0, o.z); d.rotation.set(0, o.ry, 0); d.scale.set(1, 1, 1); d.updateMatrix(); r.setMatrixAt(i, d.matrix); r.setColorAt(i, o.c); }); g.add(r); } } });
  if (glows.length) { // big lit panels ('w' windows, 'o' furnace mouths) stay near the bloom threshold, small LEDs go well over it
    const m = new THREE.InstancedMesh(unit, glowMat, glows.length); m.frustumCulled = false;
    glows.forEach((o, i) => { const k = GL[o.k] || GL.a, s = o.k === 'w' || o.k === 'o' ? 1.05 : 2.2; d.position.set(o.x, o.y, o.z); d.rotation.set(0, o.ry, 0); d.scale.set(o.w, o.h, o.d); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, col.setRGB(k[0] * s, k[1] * s, k[2] * s).multiplyScalar(dim)); }); g.add(m); }
  g.userData.stats = { variants: items.size, instances: [...items.values()].reduce((s, a) => s + a.at.length, 0), glows: glows.length, signs: sg.length, tris: tris | 0 };
  console.log('[fps] props', JSON.stringify(g.userData.stats)); if (log) console.log('[fps] props placed', log.join(' '));
  return g;
}

// ------------------------------------------------------------------ grime decals
// ONE procedurally painted atlas (4x4 cells of 256 px, white = no effect) multiplied over the lit scene: leak streaks under conduits, rust, soot, hand smears, cracks and baseboard scuffs on walls;
// door-threshold wear, oil/water stains, wall-base dirt strips and (dusty themes) footprints on floors; soot over some ceiling lights. All positions come from `hash` (deterministic), all quads are
// merged into ONE mesh = one draw call, layer 1 (GTAO ignores it), toneMapped off so the white margin stays neutral on the forward tier, fog off. Visual only. ?decals=0 turns it off.
const mulb = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const DK = (r, g, b, a) => `rgba(${r},${g},${b},${a})`;
// cell painters: g = 2d context translated to the cell origin, rnd = seeded random
const DECAL_PAINT = {
  leak(g, rnd) { for (let n = 3 + (rnd() * 3 | 0); n--;) { const x = 36 + rnd() * 184, w = 3 + rnd() * 9, len = 90 + rnd() * 140, gr = g.createLinearGradient(0, 14, 0, 14 + len); gr.addColorStop(0, DK(60, 42, 28, .6)); gr.addColorStop(.6, DK(70, 50, 34, .3)); gr.addColorStop(1, DK(70, 50, 34, 0)); g.fillStyle = gr; g.fillRect(x, 14, w, len); g.fillStyle = DK(50, 34, 22, .35); g.beginPath(); g.ellipse(x + w / 2, 16, w * 1.6, 5, 0, 0, 7); g.fill(); } },
  leak2(g, rnd) { const gr = g.createLinearGradient(0, 10, 0, 240); gr.addColorStop(0, DK(80, 46, 24, .55)); gr.addColorStop(1, DK(80, 46, 24, 0)); g.fillStyle = gr; g.beginPath(); g.moveTo(90, 10); g.lineTo(166, 10); g.lineTo(200, 240); g.lineTo(56, 240); g.fill();
    for (let i = 0; i < 9; i++) { const x = 70 + rnd() * 116; g.strokeStyle = DK(40, 24, 12, .35); g.lineWidth = 1 + rnd() * 3; g.beginPath(); g.moveTo(x, 12); g.lineTo(x + (rnd() - .5) * 40, 120 + rnd() * 120); g.stroke(); } },
  scuff(g, rnd) { for (let i = 0; i < 9; i++) { const y = 60 + rnd() * 140, x0 = 10 + rnd() * 80; g.strokeStyle = DK(40, 36, 32, .2 + rnd() * .3); g.lineWidth = .8 + rnd() * 2.4; g.beginPath(); g.moveTo(x0, y); g.quadraticCurveTo(x0 + 70 + rnd() * 80, y + (rnd() - .5) * 50, x0 + 120 + rnd() * 110, y + (rnd() - .5) * 30); g.stroke(); } },
  soot(g, rnd) { g.save(); g.translate(128, 200); g.scale(1, 1.6); const gr = g.createRadialGradient(0, 0, 4, 0, 0, 100); gr.addColorStop(0, DK(16, 13, 11, .6)); gr.addColorStop(.5, DK(24, 20, 16, .3)); gr.addColorStop(1, DK(24, 20, 16, 0)); g.fillStyle = gr; g.fillRect(-110, -110, 220, 220); g.restore();
    for (let i = 0; i < 60; i++) { g.fillStyle = DK(20, 16, 12, .15 + rnd() * .2); g.beginPath(); g.arc(128 + (rnd() - .5) * 150, 40 + rnd() * 190, 1 + rnd() * 2.5, 0, 7); g.fill(); } },
  oil(g, rnd) { g.save(); g.shadowColor = DK(10, 8, 6, .6); g.shadowBlur = 14; g.fillStyle = DK(20, 16, 12, .62); g.beginPath(); const n = 14, r0 = 50 + rnd() * 40; for (let k = 0; k <= n; k++) { const a = k / n * 6.283, r = r0 * (.65 + rnd() * .55), x = 128 + Math.cos(a) * r * 1.2, y = 128 + Math.sin(a) * r; k ? g.lineTo(x, y) : g.moveTo(x, y); } g.fill(); g.restore();
    const gr = g.createRadialGradient(118, 118, 4, 128, 128, 80); gr.addColorStop(0, DK(60, 52, 70, .25)); gr.addColorStop(1, DK(0, 0, 0, 0)); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); },
  prints(g, rnd) { for (let i = 0; i < 6; i++) { const left = i % 2, x = 128 + (left ? -26 : 26) + (rnd() - .5) * 6, y = 32 + i * 38; g.save(); g.translate(x, y); g.rotate((rnd() - .5) * .35); g.fillStyle = DK(34, 28, 22, .5); g.beginPath(); g.ellipse(0, -9, 11, 17, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, 14, 9, 9, 0, 0, 7); g.fill(); g.fillStyle = DK(255, 255, 255, .2); for (let k = 0; k < 3; k++) g.fillRect(-8, -18 + k * 9, 16, 2); g.restore(); } },
  rust(g, rnd) { for (let i = 0; i < 7; i++) { const x = 40 + rnd() * 176, y = 30 + rnd() * 170, r = 22 + rnd() * 40, gr = g.createRadialGradient(x, y, 2, x, y, r); gr.addColorStop(0, DK(120, 56, 22, .55)); gr.addColorStop(1, DK(120, 56, 22, 0)); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    for (let i = 0; i < 6; i++) { const x = 40 + rnd() * 176; g.strokeStyle = DK(110, 50, 20, .3); g.lineWidth = 1 + rnd() * 2; g.beginPath(); g.moveTo(x, 30 + rnd() * 80); g.lineTo(x + (rnd() - .5) * 14, 140 + rnd() * 100); g.stroke(); } },
  smear(g, rnd) { g.lineCap = 'round'; for (let i = 0; i < 4; i++) { const x = 70 + i * 34 + rnd() * 10; g.strokeStyle = DK(36, 26, 18, .22 + rnd() * .12); g.lineWidth = 10 + rnd() * 8; g.beginPath(); g.moveTo(x, 40 + rnd() * 30); g.quadraticCurveTo(x + (rnd() - .5) * 30, 120, x + (rnd() - .5) * 20, 180 + rnd() * 50); g.stroke(); } },
  thresh(g, rnd) { const gr = g.createLinearGradient(0, 70, 0, 186); gr.addColorStop(0, DK(30, 26, 22, 0)); gr.addColorStop(.5, DK(30, 26, 22, .5)); gr.addColorStop(1, DK(30, 26, 22, 0)); g.fillStyle = gr; g.fillRect(8, 70, 240, 116);
    for (let i = 0; i < 12; i++) { const y = 88 + rnd() * 80; g.strokeStyle = DK(10, 10, 10, .2 + rnd() * .25); g.lineWidth = .8 + rnd() * 2.2; g.beginPath(); g.moveTo(10 + rnd() * 60, y); g.lineTo(150 + rnd() * 100, y + (rnd() - .5) * 8); g.stroke(); } },
  edge(g) { const gr = g.createLinearGradient(0, 250, 0, 130); gr.addColorStop(0, DK(14, 11, 8, .55)); gr.addColorStop(1, DK(14, 11, 8, 0)); g.fillStyle = gr; g.fillRect(0, 130, 256, 120); },
  puddle(g) { g.save(); g.translate(128, 128); g.scale(1.25, 1); const gr = g.createRadialGradient(0, 0, 10, 0, 0, 90); gr.addColorStop(0, DK(40, 46, 56, .35)); gr.addColorStop(.8, DK(30, 34, 42, .5)); gr.addColorStop(1, DK(20, 22, 26, 0)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 90, 0, 7); g.fill(); g.restore(); },
  crack(g, rnd) { g.strokeStyle = DK(8, 8, 8, .7); g.lineCap = 'round'; for (let b = 0; b < 3; b++) { let x = 128, y = 128, a = rnd() * 6.283; g.lineWidth = 1 + rnd() * 1.6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 8; k++) { a += (rnd() - .5) * .9; x += Math.cos(a) * 18; y += Math.sin(a) * 18; g.lineTo(x, y); } g.stroke(); } },
};
const DECAL_CELLS = ['leak', 'leak2', 'scuff', 'soot', 'oil', 'prints', 'rust', 'smear', 'thresh', 'edge', 'puddle', 'crack', 'leak', 'soot', 'scuff', 'rust']; // 12-15 = second variant of leak/soot/scuff/rust
const DC = {}; DECAL_CELLS.forEach((k, i) => { DC[k] ??= i; });
export function decalAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024);
  DECAL_CELLS.forEach((k, i) => { g.save(); g.translate((i % 4) * 256, (i >> 2) * 256); g.beginPath(); g.rect(8, 8, 240, 240); g.clip(); DECAL_PAINT[k](g, mulb(i * 7919 + 13)); g.restore(); });
  return c;
}
export function buildDecals(L, th, { faces, cx, hash, pipeFaces = [], aniso = 4 }) {
  if (typeof location !== 'undefined' && /[?&]decals=0/.test(location.search)) return null;
  const pos = [], uv = [], idx = []; let n = 0;
  const quad = (pts, cell) => { const u0 = (cell & 3) / 4, v1 = 1 - (cell >> 2) / 4, u1 = u0 + .25, v0 = v1 - .25; for (const p of pts) pos.push(p[0], p[1], p[2]); uv.push(u0, v0, u1, v0, u1, v1, u0, v1); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; };
  const wall = (f, lx, ly, w, h, cell) => { const c = Math.cos(f.ry), s = Math.sin(f.ry), P = (a, y) => [f.px + a * c + .012 * s, y, f.pz - a * s + .012 * c]; quad([P(lx - w / 2, ly - h / 2), P(lx + w / 2, ly - h / 2), P(lx + w / 2, ly + h / 2), P(lx - w / 2, ly + h / 2)], cell); };
  const flat = (x, z, w, d, a, cell, y = .006) => { const c = Math.cos(a), s = Math.sin(a), P = (lx, lz) => [x + lx * c + lz * s, y, z - lx * s + lz * c]; quad([P(-w / 2, d / 2), P(w / 2, d / 2), P(w / 2, -d / 2), P(-w / 2, -d / 2)], cell); };
  const hz = (a, b) => hash(a, b) / 4294967296, key = f => f.x + ',' + f.y + ',' + f.i + ',' + f.j, pk = new Set(pipeFaces.map(key)), dusty = ['sand', 'ash', 'luna', 'skyhook', 'ring'].includes(th.style);
  const dim = L.theme === 'dark' || L.theme === 'derelict' ? .6 : 1; // the dark missions stay dark: fewer stains
  for (const f of faces) { if (f.win || f.out) continue; const a = hz(f.x * 7 + f.i * 3 + 1, f.y * 13 + f.j * 5 + 11), b = hz(f.y * 3 + f.j + 5, f.x * 11 + f.i * 2 + 9), c = hz(f.x * 5 + f.j, f.y * 9 + f.i + 3), off = (b - .5) * 1.0;
    if (pk.has(key(f))) { if (a < .75) wall(f, off, 2.0 - c * .3, .9 + c * .5, 1.9 + c * .5, c < .4 ? DC.leak2 : c < .7 ? DC.leak : 12); }
    else if (a < .22 * dim) { const k = [DC.rust, 15, DC.smear, DC.soot, 13, DC.crack, DC.leak2][(b * 7) | 0], s = .8 + c * .6; wall(f, off, .8 + b * 1.6, s, s * (k === DC.crack ? 1 : 1.2), k); }
    if (c < .32 * dim) wall(f, (a - .5) * .6, .52, 1.5 + b * .4, .55, c < .16 ? DC.scuff : 14);
    if (b < .4 * dim) flat(f.px - f.i * .32, f.pz - f.j * .32, CELL, .64, Math.atan2(f.i, f.j), DC.edge); }
  for (const o of L.doors) { const spanX = !(L.get(o.x - 1, o.y) === FLOOR && L.get(o.x + 1, o.y) === FLOOR); flat(cx(o.x), cx(o.y), CELL * 1.05, 1.5, spanX ? Math.PI / 2 : 0, DC.thresh); }
  for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) { if (L.get(x, y) !== FLOOR) continue; const a = hz(x * 17 + 3, y * 29 + 7), b = hz(y * 5 + 1, x * 23 + 2);
    if (a < .018 * dim) flat(cx(x) + (b - .5) * .8, cx(y) + (a * 55 % 1 - .5) * .4, 1.2 + b * 1.1, 1.2 + b * 1.1, b * 6.28, a < .009 ? DC.oil : DC.puddle);
    else if (dusty && a > .96 && !L.out[x + y * L.w]) flat(cx(x), cx(y), 1.5, 1.5, b * 6.28, DC.prints); }
  if (!th.noCeil) L.lights.forEach((l, i) => { if (!L.out[l.x + l.y * L.w] && hz(l.x * 3 + i, l.y * 7 + 1) < .25 * dim) flat(cx(l.x), cx(l.y), 2.6, 2.6, hz(i, 5) * 6.28, DC.soot, WALL_H - .01); });
  if (!n) return null;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
  const tex = new THREE.CanvasTexture(decalAtlas()); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = aniso;
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.layers.set(1); m.frustumCulled = false; m.name = 'decals'; m.userData.count = n / 4; return m;
}

// ------------------------------------------------------------------ scanned props (Poly Haven, CC0, assets/props/<dir>/*.gltf, see assets/LICENSE.md)
// loadScanProps() -> Promise<lib|null>; lib[id] = [{geo, mat}] with the model recentred (x/z centre, y = 0 on the floor) at its real size (metres). Started at import time, so it is normally
// done before the first level is built; entries that carry `s` use it instead of their procedural stand-in `p`, and if the assets arrive late the stand-ins are swapped for them.
// Any failure: one `[fps] WARN scan props` line, lib = null, the procedural stand-ins stay.
const SCAN_DEFS = { barrel1: ['barrel_01', 'Barrel_01_1k.gltf'], barrel3: ['barrel_03', 'barrel_03_1k.gltf'], ammo: ['ammo_box', 'ammo_box_1k.gltf'], propane: ['propane_tank', 'propane_tank_1k.gltf'], utility: ['utility_box_01', 'utility_box_01_1k.gltf'],
  toolbox: ['metal_toolbox', 'metal_toolbox_1k.gltf'], ext: ['korean_fire_extinguisher_01', 'korean_fire_extinguisher_01_1k.gltf'] };
let SCAN_LIB = null, SCAN_P = null;
export function loadScanProps(base = new URL('../assets/props/', import.meta.url).href) {
  return SCAN_P ||= (async () => {
    const lib = {}, fails = [];
    await Promise.all(Object.entries(SCAN_DEFS).map(async ([id, [dir, file]]) => { try {
      const gltf = await new GLTFLoader().loadAsync(base + dir + '/' + file); gltf.scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(gltf.scene), c = box.getCenter(new THREE.Vector3()), fix = new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z), by = new Map();
      gltf.scene.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); g.applyMatrix4(fix); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); (by.get(o.material) || by.set(o.material, []).get(o.material)).push(g); });
      lib[id] = [...by].map(([mat, gs]) => ({ geo: gs.length > 1 ? mergeGeometries(gs) || gs[0] : gs[0], mat }));
    } catch (e) { fails.push(id + ': ' + (e && e.message || e)); } }));
    if (fails.length) console.warn('[fps] WARN scan props: ' + fails.join('; '));
    return SCAN_LIB = fails.length ? null : lib; /* all or nothing: a variant with a missing model would place nothing (no stand-in either) */
  })();
}
if (typeof document !== 'undefined' && !/[?&]scanprops=0/.test(location.search)) loadScanProps();

// ------------------------------------------------------------------ extra dressing (face frame like KITS): scanned stand-ins first, then plain generics
const SC = {
  barrels: P => ({ p: [cy(.28, .88, -.6, .44, .32, P.body, .4, .7), cy(.28, .88, 0, .44, .34, P.red, .4, .7), cy(.28, .88, .6, .44, .32, P.body, .4, .7)], g: [], s: [['barrel1', -.6, 0, .32, 0], ['barrel3', 0, 0, .34, 1.3], ['barrel1', .6, 0, .32, 2.2]] }),
  propane: P => ({ p: [cy(.17, .55, -.3, .275, .3, P.white, .4, .6), cy(.17, .55, .2, .275, .3, P.white, .4, .6), b(.9, .03, .05, -.05, .4, .1, P.metal, .3, 1)], g: [], s: [['propane', -.3, 0, .3, 0], ['propane', .2, 0, .3, 1]] }),
  bench: P => ({ p: [b(1.4, .05, .5, 0, .8, .3, P.body2, .5, .5), ...[-.65, .65].flatMap(x => [b(.05, .8, .05, x, .4, .1, P.metal, .4, .9), b(.05, .8, .05, x, .4, .5, P.metal, .4, .9)]), b(.4, .17, .32, -.3, .9, .3, P.red, .5, .7), b(.26, .18, .09, .25, .9, .3, P.dark), b(.26, .18, .09, .5, .9, .35, P.dark)], g: [],
    s: [['toolbox', -.3, .825, .3, .2], ['ammo', .25, .825, .3, 1.57], ['ammo', .5, .825, .36, 1.4]] }),
  cabinet: P => ({ p: [b(.52, 1.12, .43, 0, .56, .24, P.body, .5, .7), b(.44, .5, .01, 0, .8, .46, P.dark, .5, .5)], g: [[.12, 1.0, .46, .04, .04, .01, 'g']], s: [['utility', 0, 0, .24, 0]] }),
  ext: P => ({ p: [cy(.1, .5, .3, 1.1, .13, P.red, .4, .5), b(.3, .04, .06, .3, 1.15, .06, P.dark)], g: [], s: [['ext', .3, .86, .2, 0]] }),
};
const MORE = [
  P => ({ p: [b(.5, 1.9, .45, -.3, .95, .23, P.body, .45, .8), b(.5, 1.9, .45, .3, .95, .23, P.body2, .45, .8), ...[-.3, .3].flatMap(x => [b(.34, .05, .01, x, 1.55, .46, P.dark, .5, .5), b(.34, .05, .01, x, 1.45, .46, P.dark, .5, .5), b(.34, .05, .01, x, 1.35, .46, P.dark, .5, .5), b(.04, .2, .03, x + .17, 1.0, .47, P.metal, .3, 1)])], g: [] }),
  P => ({ p: [b(1.1, .7, .03, 0, 1.6, .015, P.dark, .6, .2), b(1.16, .04, .04, 0, 1.97, .02, P.metal, .4, .8), b(.3, .4, .01, -.3, 1.62, .035, P.white, .9, 0), b(.3, .4, .01, .1, 1.58, .035, P.yellow, .9, 0), b(.22, .3, .01, .4, 1.6, .035, P.white, .9, 0)], g: [] }),
  P => ({ p: [cy(.06, 1.9, 0, 1.0, .14, P.metal, .35, 1, Math.PI / 2), cy(.05, .7, -.5, .65, .14, P.metal, .35, 1), cy(.05, .7, .5, .65, .14, P.metal, .35, 1), ...[-.5, .5].map(x => [new THREE.TorusGeometry(.1, .015, 5, 10), T(x, 1.15, .14), P.red, .4, .6])], g: [] }),
  P => ({ p: [b(1.95, .42, .45, 0, 2.55, .24, P.body2, .5, .7), ...[-.75, -.25, .25, .75].map(x => b(.06, .46, .5, x, 2.55, .24, P.dark, .5, .8))], g: [] }),
  P => ({ p: [b(.8, 1.2, .28, 0, 1.2, .14, P.body, .5, .7), b(.76, 1.16, .02, 0, 1.2, .29, P.dark, .5, .5), b(.12, .14, .01, .25, 1.5, .3, P.yellow, .5, .2), b(.5, .02, .01, -.1, 1.0, .3, P.metal, .4, 1)], g: [[-.25, 1.7, .3, .04, .04, .01, 'g']] }),
  P => ({ p: [b(1.9, .04, .06, 0, 2.78, .07, P.metal, .4, .9), ...[-.6, 0, .6].map(x => [new THREE.TorusGeometry(.32, .025, 5, 10, Math.PI), T(x, 2.76, .08, 0, 0, Math.PI), P.dark, .6, .3])], g: [] }),
  P => ({ p: [b(1.9, .05, .05, 0, .38, .06, P.metal, .4, 1), b(.18, .2, .1, -.5, .38, .08, P.dark), b(.18, .2, .1, .6, .38, .08, P.dark), b(.04, .38, .04, -.5, .19, .06, P.metal, .4, 1)], g: [] }),
  P => ({ p: [b(.7, .5, .5, -.4, .25, .35, P.body, .6, .5), b(.6, .4, .45, .35, .2, .34, P.body2, .6, .5), b(.5, .35, .4, -.35, .67, .34, P.body2, .6, .5, 0, .15), b(.72, .05, .02, -.4, .3, .61, P.trim, .5, .5)], g: [] }),
];
GENERIC.push(...Object.values(SC), ...MORE); KITS.cargo.push(SC.barrels, SC.propane, SC.bench); KITS.engineering.push(SC.cabinet, SC.bench, SC.barrels); KITS.armory.push(SC.bench, SC.ext); KITS.galley.push(SC.propane, SC.ext); KITS.med.push(SC.ext);

// ------------------------------------------------------------------ structure: overhead beams / ducts / cable trays over big halls, floor grates and hatches (merged, visual only, never on doors)
export function buildStructure(L, th, { cx, cellLight, hash, kitM }) {
  if (typeof location !== 'undefined' && /[?&]structure=0/.test(location.search)) return null;
  const g = new THREE.Group(), W = L.w, H = L.h, has = (x, y) => { const t = L.get(x, y); return t !== 0 && t !== WALL && t !== WINDOW && t !== DOOR && t !== LM && !L.out[x + y * W]; }, noCeil = !!th.noCeil;
  const nav = th.navy ? 0x1d2f52 : 0x4a5058, steel = 0x6e757d, hang = x => [cy(.018, .5, x, WALL_H - .27, .2, 0x2c3036, .5, .8), cy(.018, .5, x, WALL_H - .27, -.2, 0x2c3036, .5, .8)];
  const GEO = {
    beam: merge([b(CELL + .02, .05, .34, 0, WALL_H - .025, 0, steel, .45, .9), b(CELL + .02, .3, .06, 0, WALL_H - .2, 0, nav, .5, .8), b(CELL + .02, .05, .34, 0, WALL_H - .375, 0, steel, .45, .9), b(.08, .34, .3, .5, WALL_H - .2, 0, 0x3a4048, .5, .9), b(.08, .34, .3, -.5, WALL_H - .2, 0, 0x3a4048, .5, .9)]),
    duct: merge([b(CELL + .02, .42, .56, 0, WALL_H - .75, 0, 0x8d949b, .45, .8), b(.07, .46, .6, .97, WALL_H - .75, 0, 0x5b626a, .5, .8), b(.07, .46, .6, -.97, WALL_H - .75, 0, 0x5b626a, .5, .8), ...hang(-.6), ...hang(.6)]),
    tray: merge([b(CELL + .02, .025, .5, 0, WALL_H - .6, 0, steel, .5, .9), b(CELL + .02, .1, .025, 0, WALL_H - .55, .25, steel, .5, .9), b(CELL + .02, .1, .025, 0, WALL_H - .55, -.25, steel, .5, .9), cy(.035, CELL + .02, 0, WALL_H - .56, -.12, 0x1a1c20, .5, .5, Math.PI / 2), cy(.03, CELL + .02, 0, WALL_H - .56, 0, 0xb0302a, .5, .5, Math.PI / 2), cy(.03, CELL + .02, 0, WALL_H - .56, .12, 0xd2a820, .5, .5, Math.PI / 2), ...hang(-.6), ...hang(.6)]),
    grate: merge([b(.95, .02, .65, 0, .01, 0, 0x15171a, .6, .5), ...Array.from({ length: 7 }, (_, i) => b(.9, .026, .045, 0, .02, -.27 + i * .09, steel, .4, .9)), b(1, .03, .04, 0, .015, .34, 0x3a4048, .5, .9), b(1, .03, .04, 0, .015, -.34, 0x3a4048, .5, .9), b(.04, .03, .7, .49, .015, 0, 0x3a4048, .5, .9), b(.04, .03, .7, -.49, .015, 0, 0x3a4048, .5, .9)]),
    hatch: merge([b(1, .025, 1, 0, .0125, 0, 0x4d535b, .5, .8), b(.84, .02, .84, 0, .03, 0, 0x6a7078, .45, .85), [new THREE.TorusGeometry(.07, .012, 5, 10), T(0, .045, 0, Math.PI / 2), 0x9aa0a8, .3, 1], ...[[-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4]].map(([x, z]) => b(.05, .03, .05, x, .03, z, 0x9aa0a8, .3, 1))]),
  };
  const lit = L.lights.filter(l => !L.out[l.x + l.y * W]), runs = { beam: [], duct: [], tray: [], grate: [], hatch: [] }, occ = new Set();
  if (!noCeil) {
    const big = (x, y) => { let n = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (has(x + i, y + j)) n++; return n >= 36; };
    const scan = (alongX, seed) => { const A = alongX ? W : H, B2 = alongX ? H : W;
      for (let r = 0; r < B2; r++) { if (hash(r * 5 + seed, seed + 7) % 3) continue; let a = 0;
        while (a < A) { const at = i => alongX ? [i, r] : [r, i]; if (!(has(...at(a)) && big(...at(a)))) { a++; continue; } let e = a; while (e + 1 < A && has(...at(e + 1)) && big(...at(e + 1))) e++;
          const [x0, y0] = at(a), [x1, y1] = at(e); if (e - a >= 4 && !lit.some(l => l.x >= Math.min(x0, x1) - 1 && l.x <= Math.max(x0, x1) + 1 && l.y >= Math.min(y0, y1) - 1 && l.y <= Math.max(y0, y1) + 1 && (alongX ? Math.abs(l.y - r) <= 1 : Math.abs(l.x - r) <= 1))) {
            const kind = ['beam', 'duct', 'tray'][hash(a * 3 + r, r * 7 + seed) % 3]; for (let i = a; i <= e; i++) { const [x, y] = at(i); if (!alongX && occ.has(x + y * W)) continue; if (alongX) occ.add(x + y * W); runs[kind].push({ x: cx(x), z: cx(y), ry: alongX ? 0 : Math.PI / 2, c: cellLight(x, y) }); } }
          a = e + 1; } } };
    scan(true, 1); scan(false, 2);
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (L.get(x, y) !== FLOOR || L.out[x + y * W] && (th.style === 'ice' || th.style === 'sand')) continue; /* no deck grates on open ground */ const h = hash(x * 11 + 5, y * 19 + 3);
    if (h % 31 === 0) runs.grate.push({ x: cx(x) + ((h >>> 8) % 5 - 2) * .1, z: cx(y), ry: (h >>> 4) % 2 * Math.PI / 2, c: cellLight(x, y) }); else if (h % 47 === 1) runs.hatch.push({ x: cx(x), z: cx(y) + ((h >>> 8) % 5 - 2) * .1, ry: ((h >>> 4) % 4) * Math.PI / 2, c: cellLight(x, y) }); }
  const d = new THREE.Object3D(); let tris = 0, inst = 0;
  for (const [k, list] of Object.entries(runs)) { if (!list.length) continue; const m = new THREE.InstancedMesh(GEO[k], kitM, list.length); m.frustumCulled = false; m.receiveShadow = true;
    list.forEach((o, i) => { d.position.set(o.x, 0, o.z); d.rotation.set(0, o.ry, 0); d.scale.set(1, 1, 1); d.updateMatrix(); m.setMatrixAt(i, d.matrix); m.setColorAt(i, o.c); }); g.add(m); tris += (GEO[k].index ? GEO[k].index.count : GEO[k].attributes.position.count) / 3 * list.length; inst += list.length; }
  g.userData.stats = { beam: runs.beam.length, duct: runs.duct.length, tray: runs.tray.length, grate: runs.grate.length, hatch: runs.hatch.length, tris: tris | 0 };
  console.log('[fps] structure', JSON.stringify(g.userData.stats)); return g.children.length ? g : null;
}
