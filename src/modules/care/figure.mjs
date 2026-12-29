// Synthetic 2D body (v0.3.3) for the demonstration figure and Test mode. Returns 33 landmarks in the
// MediaPipe layout ({x, y, visibility}, normalised, y down). Joint angles are in degrees.
//
// Directions: an angle of 0 points straight down. Positive angles point "forward" in side view (+x)
// and "outward" from the body in front view (left side -x, right side +x).
//   view:    'front' | 'side'
//   posture: 'stand' | 'sit' | 'lie' (lie = on the back, side view, knees bent: glute bridge)
//   lean:    trunk tilt (front view: towards the active side; side view: forward)
//   tilt:    whole straight body leaning forward from the ankles (side view, wall push-up)
//   arms / legs: { left: { sh, el } | { hip, knee }, right: ... } ; el / knee = flexion (0 = straight)
//   foot:    { left, right } foot pitch: + heel up (heel raise), - toes up (toe raise)
//   bridge:  0..1 hip lift when lying
const R = (d) => (d * Math.PI) / 180;
const SEG = { trunk: 0.27, upper: 0.15, fore: 0.13, thigh: 0.2, shin: 0.2, foot: 0.07, heel: 0.025, neck: 0.1 };
const IDX = {
  left: { sh: 11, el: 13, wr: 15, hip: 23, knee: 25, ank: 27, heel: 29, toe: 31, ear: 7 },
  right: { sh: 12, el: 14, wr: 16, hip: 24, knee: 26, ank: 28, heel: 30, toe: 32, ear: 8 },
};

export function bodyFigure(o = {}) {
  const view = o.view ?? 'front', posture = o.posture ?? 'stand', active = o.side ?? 'left';
  const P = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.99 }));
  const set = (i, p) => { P[i] = { x: p.x, y: p.y, visibility: 0.99 }; };
  const add = (p, len, ang, sgn) => ({ x: p.x + sgn * len * Math.sin(R(ang)), y: p.y + len * Math.cos(R(ang)) });
  const sgnOf = (s) => (view === 'side' ? 1 : s === 'left' ? -1 : 1);
  const arm = (s) => ({ sh: 8, el: 0, ...(o.arms?.[s] ?? {}) });
  const leg = (s) => ({ hip: 0, knee: (o.posture ?? 'stand') === 'sit' ? 90 : 0, ...(o.legs?.[s] ?? {}) });

  if (posture === 'lie') return lying(o, P, set);

  const hw = view === 'side' ? 0.015 : 0.08, sw = view === 'side' ? 0.015 : 0.06;
  const pelvis = posture === 'sit' ? { x: 0.42, y: 0.62 } : { x: 0.5, y: 0.5 };
  const lean = o.lean ?? 0;
  const leanSgn = view === 'side' ? 1 : sgnOf(active);
  const shC = { x: pelvis.x + leanSgn * SEG.trunk * Math.sin(R(lean)), y: pelvis.y - SEG.trunk * Math.cos(R(lean)) };
  for (const s of ['left', 'right']) {
    const I = IDX[s], off = s === 'left' ? -1 : 1, sg = sgnOf(s);
    const hip = { x: pelvis.x + off * hw, y: pelvis.y };
    const sh = { x: shC.x + off * sw, y: shC.y };
    set(I.hip, hip); set(I.sh, sh);
    // arm
    const a = arm(s);
    const el = add(sh, SEG.upper, a.sh, sg);
    set(I.el, el); set(I.wr, add(el, SEG.fore, a.sh + a.el, sg));
    // leg
    const l = leg(s);
    let knee, ank;
    if (posture === 'sit' && view === 'front') { // thighs point at the camera: drawn short
      knee = { x: hip.x + off * 0.01, y: hip.y + 0.06 };
      ank = add(knee, SEG.shin, 0, sg);
    } else {
      const th = posture === 'sit' ? 90 + l.hip : l.hip; // seated: thigh forward, level
      knee = add(hip, SEG.thigh, th, sg);
      ank = add(knee, SEG.shin, th - l.knee, sg); // the shin folds back from the thigh
    }
    set(I.knee, knee); set(I.ank, ank);
    // foot: side view points forward; pitch tilts it (heel up = toe below the ankle)
    const p = o.foot?.[s] ?? 0;
    if (view === 'side') {
      set(I.toe, { x: ank.x + SEG.foot * Math.cos(R(p)), y: ank.y + SEG.foot * Math.sin(R(p)) });
      set(I.heel, { x: ank.x - SEG.heel * Math.cos(R(p)), y: ank.y - SEG.heel * Math.sin(R(p)) });
    } else {
      set(I.toe, { x: ank.x + off * 0.012, y: ank.y + 0.02 }); set(I.heel, { x: ank.x, y: ank.y + 0.008 });
    }
  }
  // head
  const nose = { x: shC.x + leanSgn * SEG.neck * Math.sin(R(lean)) + (view === 'side' ? 0.02 : 0), y: shC.y - SEG.neck * Math.cos(R(lean)) };
  set(0, nose); set(7, { x: nose.x - (view === 'side' ? 0.005 : 0.03), y: nose.y + 0.005 }); set(8, { x: nose.x + (view === 'side' ? -0.005 : 0.03), y: nose.y + 0.005 });
  // whole-body tilt from the ankles (side view), then stand on the floor
  if (o.tilt) {
    const pv = P[IDX.left.ank], c = Math.cos(R(o.tilt)), sn = Math.sin(R(o.tilt));
    for (const q of P) { const dx = q.x - pv.x, dy = q.y - pv.y; q.x = pv.x + dx * c - dy * sn; q.y = pv.y + dx * sn + dy * c; }
  }
  if (posture === 'stand') {
    const low = Math.max(...[27, 28, 29, 30, 31, 32].map((i) => P[i].y));
    for (const q of P) q.y += 0.92 - low;
  }
  return P;
}

// On the back, knees bent, feet on the floor; bridge 0..1 lifts the hips.
function lying(o, P, set) {
  const b = Math.max(0, Math.min(1, o.bridge ?? 0));
  const floor = 0.86;
  const sh = { x: 0.26, y: floor - 0.02 };
  const hip = { x: 0.26 + 0.27 * Math.cos(R(b * 20)), y: floor - 0.02 - 0.27 * Math.sin(R(b * 20)) };
  const ank = { x: 0.78, y: floor };
  // knee: two-link from hip to ankle, knee above
  const dx = ank.x - hip.x, dy = ank.y - hip.y, d = Math.min(Math.hypot(dx, dy), SEG.thigh + SEG.shin - 1e-3);
  const a = Math.acos((SEG.thigh ** 2 + d ** 2 - SEG.shin ** 2) / (2 * SEG.thigh * d));
  const base = Math.atan2(dy, dx) - a;
  const knee = { x: hip.x + SEG.thigh * Math.cos(base), y: hip.y + SEG.thigh * Math.sin(base) };
  for (const s of ['left', 'right']) {
    const I = IDX[s], z = s === 'left' ? -0.006 : 0.006;
    set(I.sh, { x: sh.x, y: sh.y + z }); set(I.hip, { x: hip.x, y: hip.y + z }); set(I.knee, { x: knee.x, y: knee.y + z });
    set(I.ank, { x: ank.x, y: ank.y + z }); set(I.toe, { x: ank.x + 0.06, y: floor + z }); set(I.heel, { x: ank.x - 0.02, y: floor + z });
    set(I.el, { x: sh.x + 0.13, y: floor - 0.01 + z }); set(I.wr, { x: sh.x + 0.25, y: floor + z });
  }
  set(0, { x: sh.x - 0.1, y: floor - 0.05 }); set(7, { x: sh.x - 0.09, y: floor - 0.04 }); set(8, { x: sh.x - 0.09, y: floor - 0.04 });
  return P;
}
