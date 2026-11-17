// Menu shell: picks a mode, hands a full-screen root to src/fps.js or src/fleet.js, returns to menu when it resolves.
import { CODEX, ACTS } from './lore.js';
const menu = document.getElementById('menu'), game = document.getElementById('game');
const save = {
  get unlocked() { try { return +localStorage.sfcUnlocked2 /* 24-mission campaign; old key held 12-mission progress */ || 0 } catch { return 0 } },
  set unlocked(v) { try { localStorage.sfcUnlocked2 = v } catch {} },
  get textScale() { try { return Math.min(1.6, Math.max(.8, +localStorage.sfcTextScale || 1)) } catch { return 1 } },
  set textScale(v) { try { localStorage.sfcTextScale = v } catch {} },
};
const applyTextScale = v => document.documentElement.style.setProperty('--ui', v);
applyTextScale(save.textScale);
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild };
const DIFF = '<option value=0>Cadet<option value=1 selected>Officer<option value=2>Admiral';

function screen(title, build) {
  menu.replaceChildren(h(`<h2>${title}</h2>`));
  const p = h('<div class=panel></div>'); menu.append(p); build(p);
  if (title) { const b = h('<button>← Back</button>'); b.onclick = home; p.append(b) }
  p.querySelector('button')?.focus();
}
function fail(what, e) {
  console.error(e); document.getElementById('err')?.remove();
  const missing = /dynamically imported|Importing a module/i.test(String(e));
  menu.append(h(`<div id=err>${missing ? what + ' is not installed yet (module still under construction).' : what + ' failed: ' + String(e?.stack || e).replace(/</g, '&lt;')}</div>`));
}
function btn(p, label, sub, fn, disabled) {
  const b = h(`<button ${disabled ? 'disabled' : ''}>${label}${sub ? `<small>${sub}</small>` : ''}</button>`);
  b.onclick = async () => { try { await fn() } catch (e) { fail(label, e) } }; p.append(b); return b;
}

async function play(file, opts, after) {
  menu.style.display = 'none';
  let res = { won: false };
  try { res = await (await import(file)).start(game, opts) || res }
  catch (e) { var err = e }
  game.replaceChildren(); document.exitPointerLock?.();
  menu.style.display = '';
  await after?.(res);
  if (err) fail(file, err);
}

function home() {
  menu.replaceChildren(h('<h1>STARFALL<small><b>CONCORD</b> · SURVEY FLEET · CSV MERIDIAN</small></h1>'));
  const p = h('<div class=panel></div>'); menu.append(p);
  btn(p, 'CAMPAIGN', 'First-person story missions against the Vharek Dominion', campaign);
  btn(p, 'SKIRMISH', 'First-person team battle with CPU squadmates and enemies', skirmish);
  btn(p, 'FLEET COMMAND', 'Command starships in tactical fleet battles', fleet);
  btn(p, 'SETTINGS', 'Text size', settings);
  btn(p, 'CODEX', 'The Starfall, the Concord, the Dominion — the world so far', codex);
  p.querySelector('button').focus();
  menu.append(h('<div id=tele><span>KESSAR DRIFT · T+300Y STARFALL</span><span>ALL SYSTEMS NOMINAL</span></div>'));
}

async function campaign() {
  const { CAMPAIGN } = await import('./fps.js');
  screen('CAMPAIGN', p => CAMPAIGN.forEach((m, i) => {
    if (m.act != null && m.act !== CAMPAIGN[i - 1]?.act) p.append(h(`<h3>${ACTS[m.act]}</h3>`));
    btn(p, `${i + 1}. ${m.name}${m.place ? ` <small>${m.place}</small>` : ''}`, m.brief, () => play('./fps.js', { mode: 'campaign', level: i }, r => {
      if (r.won) save.unlocked = Math.max(save.unlocked, i + 1);
      campaign();
    }), i > save.unlocked);
  }));
}

function settings() {
  screen('SETTINGS', p => {
    const v = Math.round(save.textScale * 100);
    p.append(h(`<label>Text size <span style="white-space:nowrap"><input id=ts type=range min=80 max=160 step=5 value=${v} aria-label="Text size"> <output>${v}%</output></span></label>`));
    const r = p.querySelector('#ts');
    r.oninput = () => { r.nextElementSibling.value = r.value + '%'; save.textScale = r.value / 100; applyTextScale(r.value / 100); };
  });
}

function codex() {
  screen('CODEX', p => {
    const open = CODEX.filter(c => c.after == null || save.unlocked > c.after);
    open.forEach(c => p.append(h(`<details><summary>${c.title}</summary><p>${c.text}</p></details>`)));
    if (open.length < CODEX.length) p.append(h(`<label>${CODEX.length - open.length} entries locked — advance the campaign</label>`));
  });
}

async function skirmish() {
  const { MAPS } = await import('./fps.js');
  screen('SKIRMISH', p => {
    p.append(h(`<label>Arena <select id=map>${MAPS.map(m => `<option value="${m.id}">${m.name}`).join('')}</select></label>`),
      h('<label>CPU teammates <input id=allies type=number min=0 max=8 value=3></label>'),
      h('<label>CPU enemies <input id=enemies type=number min=1 max=12 value=4></label>'),
      h(`<label>Difficulty <select id=diff>${DIFF}</select></label>`),
      h('<label>Score limit <input id=score type=number min=5 max=100 step=5 value=20></label>'));
    const v = id => p.querySelector('#' + id).value, n = (id, lo, hi) => Math.min(hi, Math.max(lo, +v(id) || lo));
    btn(p, 'DEPLOY', '', () => play('./fps.js', { mode: 'skirmish', map: v('map'), allies: n('allies', 0, 8),
      enemies: n('enemies', 1, 12), difficulty: +v('diff'), scoreLimit: n('score', 5, 100) }, skirmish));
  });
}

async function fleet() {
  const { SHIP_TYPES } = await import('./fleet.js');
  const sides = [['player', 'Your command'], ['allies', 'Allied CPU'], ['enemy', 'Enemy CPU']];
  screen('FLEET COMMAND', p => {
    p.append(h(`<table><tr><th>Class</th>${sides.map(s => `<th>${s[1]}</th>`).join('')}</tr>${SHIP_TYPES.map((t, i) =>
      `<tr><td>${t.name} <small>${t.role || ''}</small><br><small>${t.desc || ''}</small></td>${sides.map(([s]) =>
        `<td><input type=number min=0 max=6 data-side=${s} data-id="${t.id}" value=${s == 'allies' ? 0 : i < 3 ? 1 : 0}></td>`).join('')}</tr>`).join('')}</table>`),
      h(`<label>Difficulty <select id=diff>${DIFF}</select></label>`));
    btn(p, 'ENGAGE', '', () => {
      const o = { player: [], allies: [], enemy: [], difficulty: +p.querySelector('#diff').value };
      p.querySelectorAll('td input').forEach(i => { for (let k = Math.min(6, Math.max(0, +i.value | 0)); k--;) o[i.dataset.side].push(i.dataset.id) });
      if (!o.player.length || !o.enemy.length) return alert('You and the enemy each need at least one ship.');
      play('./fleet.js', o, fleet);
    });
  });
}

home();
