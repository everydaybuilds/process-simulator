// Repair bench: the eight hands-on jobs from the shifts, to practise without a clock.
import { gloss } from './plain.js';
import { still } from './scenes.js';
export const BENCH = [
  { id: 'flange', g: 'bolts', tag: 'E-201', n: 'Tighten a flange', w: 'When a joint leaks', y: 'Working across the flange squeezes the gasket evenly. Go round in a circle and one side stays loose, and leaks.' },
  { id: 'belt', g: 'press', tag: 'E-203', n: 'Refit a fan belt', w: 'When a cooler fan stops', y: 'Too loose and the belt slips and burns. Too tight and it wears out the bearings.' },
  { id: 'level', g: 'calib', tag: 'V-101', n: 'Set up a level meter', w: 'When the screen and the sight glass disagree', y: 'Zero puts the bottom right, span puts the top right. Get both and every reading in between is right too.' },
  { id: 'stem', g: 'rhythm', tag: 'LV-101', n: 'Free a stuck valve', w: 'When a valve ignores its controller', y: 'Rust grips the stem. Small moves back and forth free it without bending anything.' },
  { id: 'wash', g: 'balance', tag: 'E-201', n: 'Wash an exchanger', w: 'When the oil leaves cooler than it should', y: 'You need enough flow to lift the dirt off, but not so much that it damages the tubes.' },
  { id: 'strainer', g: 'seq', tag: 'P-401A', n: 'Clean a pump strainer', w: 'When a pump rattles like gravel', y: 'The order keeps you safe: first the flow, then the power, then the pressure. Your lock comes off last.' },
  { id: 'motor', g: 'seq', tag: 'K-901A', n: 'Reset a motor', w: 'When a motor stops on overload', y: 'Lock it, prove it is dead, test it, and only then reset it. Resetting first can burn out a damaged motor.' },
  { id: 'plate', g: 'seq', tag: 'K-302', n: 'Change a compressor valve', w: 'When a compressor runs hot', y: 'Three things can hurt you: gas, power and movement. You take them away one at a time before you open it.' }];
export const benchPics = root => root.querySelectorAll('.bn8 button').forEach((b, i) => b.querySelector('.thm').append(still(BENCH[i].g, BENCH[i].tag)));
const star = q => q >= .9 ? 3 : q >= .65 ? 2 : q > 0 ? 1 : 0, stars = (n, c = '') => `<span class="stars ${c}" aria-label="${n} of 3 stars">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
export const benchLabel = s => { const n = BENCH.filter(b => s[b.id]).length; return n ? `${n} of ${BENCH.length}` : 'New'; };
export const benchList = s => `<div class="mh"><h2>Repair bench</h2><button data-act="menu">Back to menu</button></div><p>The same jobs you get on a shift, with nobody waiting. Try each one until it feels easy.</p><div class="tl bn8">${BENCH.map((b, i) => `<button data-bench="${i}"><i class="thm"></i><b>${b.n}</b><span>${b.w}</span><em>${s[b.id] ? stars(star(s[b.id]), 's') : 'Not tried yet'}</em></button>`).join('')}</div>`;
export const benchDone = (i, q, s) => { const b = BENCH[i], nx = BENCH.findIndex(k => !s[k.id]); return `<h2>${b.n}</h2>${stars(star(q))}<p>${q >= .9 ? 'Perfect work' : q >= .65 ? 'Good job' : q >= .4 ? 'It will hold' : 'Rough, but done'}, ${Math.round(q * 100)}%.</p><p>${gloss(b.y, 1)}</p><div class="row">${nx >= 0 ? `<button class="pri" data-bench="${nx}">Next: ${b.n === BENCH[nx].n ? '' : BENCH[nx].n.charAt(0).toLowerCase() + BENCH[nx].n.slice(1)}</button>` : ''}<button ${nx < 0 ? 'class="pri"' : ''} data-bench="${i}">Do it again</button><button data-act="bench">Repair bench</button></div>`; };
export const benchAll = s => BENCH.every(b => s[b.id] >= .8);
