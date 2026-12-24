// The robot hangs on the rope between the two links. Pointing at a side pulls the rope that way;
// choosing one makes him let go and jump to it, and then the link opens.
const stage = document.querySelector('.stage');
const swings = stage.querySelectorAll('.swing');
const bot = stage.querySelector('.bot');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const JUMP = 700; // ms from the click until the link opens

const parts = {};
bot.querySelectorAll('[data-r]').forEach((n) => { parts[n.dataset.r] = n; });
const place = (name, value) => parts[name].setAttribute('transform', value);

// n = near arm or leg, f = far one, l = leg; cam and lamp switch the camera and headlamp on
const POSES = {
  hang:  { lean: 0,  head: -6,  nx: 0,    ny: 41,   fx: 0,  fy: -140, lnx: -16,  lny: 206, lfx: 14, lfy: 161, cam: 0, lamp: 1 },
  photo: { lean: 6,  head: 2,   nx: 26,   ny: -104, fx: 0,  fy: -170, lnx: -16,  lny: 206, lfx: 14, lfy: 161, cam: 1, lamp: 0 },
  leap:  { lean: 8,  head: -10, nx: -40,  ny: -200, fx: 40, fy: -150, lnx: -150, lny: 200, lfx: 14, lfy: 170, cam: 0, lamp: 1 },
  fall:  { lean: -6, head: 12,  nx: -170, ny: -170, fx: 30, fy: -180, lnx: -130, lny: 210, lfx: 0,  lfy: 190, cam: 0, lamp: 1 },
};

const pose = { ...POSES.hang, turn: 1 };
let look = '', jump = null, angle = 0, spin = 0, last = 0, raf = 0;

// Two equal bones; the joint is solved so hands and feet land where the pose puts them.
function limb(name, a, b, len, bend) {
  let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
  const max = len * 2 - 2;
  if (d > max) { dx *= max / d; dy *= max / d; d = max; }
  const end = [a[0] + dx, a[1] + dy], h = Math.sqrt(len * len - d * d / 4) * bend;
  const joint = [a[0] + dx / 2 - dy / d * h, a[1] + dy / 2 + dx / d * h];
  parts[name].querySelectorAll('path').forEach((n) => n.setAttribute('d', 'M' + a + 'L' + joint + 'L' + end));
  const cap = parts[name].querySelector('circle');
  cap.setAttribute('cx', joint[0]);
  cap.setAttribute('cy', joint[1]);
  return end;
}

function draw(t) {
  const p = pose, r = p.lean * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  const at = (x, y) => [-75 + (x + 75) * c - (y - 72) * s, 72 + (x + 75) * s + (y - 72) * c];
  const turn = Math.abs(p.turn) < 0.12 ? (p.turn < 0 ? -0.12 : 0.12) : p.turn;
  place('turn', 'scale(' + turn + ' 1)');
  place('body', 'rotate(' + p.lean + ' -75 72)');
  place('head', 'translate(-80 -77) rotate(' + (p.head + Math.sin(t / 900) * 1.5) + ')');
  place('antenna', 'rotate(' + Math.sin(t / 230) * 4 + ' -62 -108)');
  place('eyes', 'translate(0 -66) scale(1 ' + (t % 3700 < 130 ? 0.12 : 1) + ') translate(0 66)');
  parts.flare.setAttribute('opacity', p.lamp);
  parts.lens.setAttribute('fill', p.lamp > 0.5 ? '#fffdf6' : '#1d0190');
  const farHand = limb('armFar', at(-66, -54), [p.fx, p.fy], 88, -1);
  const nearHand = limb('armNear', at(-94, -38), [p.nx, p.ny], 88, p.nx < -150 ? 1 : -1);
  const farFoot = limb('legFar', [-66, 72], [p.lfx, p.lfy], 99, -1);
  const nearFoot = limb('legNear', [-84, 72], [p.lnx, p.lny], 99, -1);
  place('handFar', 'translate(' + farHand + ')');
  place('handNear', 'translate(' + nearHand + ')');
  place('bootFar', 'translate(' + (farFoot[0] + 6) + ' ' + (farFoot[1] + 14) + ')');
  place('bootNear', 'translate(' + (nearFoot[0] + 6) + ' ' + (nearFoot[1] + 14) + ')');
  place('camera', 'translate(' + (nearHand[0] + 32) + ' ' + (nearHand[1] - 26) + ') scale(' + Math.max(0.001, p.cam) + ')');
  const flash = t % 2600;
  parts.snap.setAttribute('opacity', p.cam > 0.9 && flash < 160 ? 1 - flash / 160 : 0);
}

const phone = () => stage.clientWidth < stage.clientHeight * 0.9;

// Where the robot is, seconds after letting go. On a phone Portfolio is above him, so he goes up the rope.
function flight(s) {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (phone()) return jump.side === 'left' ? [0, -h * 1.9 * s * s] : [0, h * (2.6 * s * s - 0.5 * s)];
  return [(jump.side === 'left' ? -1 : 1) * w * 0.36 * s, h * (2.5 * s * s - 0.6 * s)];
}

function step(t) {
  const ms = Math.min(50, t - (last || t)), dt = ms / 1000;
  last = t;
  let mode = look === 'right' ? 'photo' : 'hang';
  if (jump) {
    jump.start ??= t;
    const s = (t - jump.start) / 1000, [x, y] = flight(s);
    bot.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    if (!(phone() && jump.side === 'left')) mode = s < 0.2 ? 'leap' : 'fall';
  }
  const ease = 1 - Math.exp(-ms / 45);
  for (const key in POSES[mode]) pose[key] += (POSES[mode][key] - pose[key]) * ease;
  pose.turn += ((look === 'left' ? -1 : 1) - pose.turn) * (1 - Math.exp(-ms / 70));

  // the rope is a pendulum: letting go lets it swing back
  const goal = jump ? 0 : look === 'left' ? 5 : look === 'right' ? -5 : Math.sin(t / 1300) * 1.6;
  spin += ((goal - angle) * 30 - spin * 3.2) * dt;
  angle += spin * dt;
  swings.forEach((n) => { n.style.transform = 'rotate(' + angle.toFixed(3) + 'deg)'; });
  draw(t);
  raf = requestAnimationFrame(step);
}

function still() {
  Object.assign(pose, POSES[look === 'right' ? 'photo' : 'hang'], { turn: look === 'left' ? -1 : 1 });
  swings.forEach((n) => { n.style.transform = ''; });
  draw(200); // a moment when the eyes are open
}

function setLook(side) {
  if (jump) return;
  look = side;
  stage.dataset.look = side;
  if (calm.matches) still();
}

function start() {
  cancelAnimationFrame(raf);
  last = angle = spin = 0;
  if (calm.matches) still(); else raf = requestAnimationFrame(step);
}

stage.querySelectorAll('.side').forEach((link) => {
  const side = link.dataset.side;
  link.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') setLook(side); });
  link.addEventListener('pointerleave', () => setLook(''));
  link.addEventListener('focus', () => setLook(side));
  link.addEventListener('blur', () => setLook(''));
  link.addEventListener('click', (e) => {
    // new-tab clicks and reduced motion open the link as normal
    if (calm.matches || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (jump) return;
    setLook(side);
    jump = { side };
    stage.dataset.go = side;
    setTimeout(() => { location.href = link.href; }, JUMP);
  });
});

// Coming back with the browser's back button can restore the page mid-jump.
addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  jump = null;
  delete stage.dataset.go;
  bot.style.transform = '';
  document.activeElement?.blur();
  setLook('');
  start();
});

calm.addEventListener('change', start);
draw(200);
start();
