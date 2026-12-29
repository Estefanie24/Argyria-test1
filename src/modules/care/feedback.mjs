// Rehabilitation live feedback (Role 10), general-wellness pathway only.
// Runs on the device, frame by frame, on pose landmarks (MediaPipe 33-point layout, normalised x/y,
// y grows downward, plus visibility 0..1). No frame, image or landmark is stored.
//
// Colours mean: GREEN = moving within the guide, keep going; YELLOW = adjust (a form cue);
// RED = stop or ease off now (outside the safety guard). Low tracking => UNKNOWN (grey), never red.
// Every status also carries a text cue and an icon so colour is never the only signal.
//
// DRAFT CONTENT: the exercises and every threshold below are placeholders written by a non-clinician.
// They MUST be reviewed by a qualified professional before anyone outside testing uses them.

export const LM = Object.freeze({
  L_SHOULDER: 11, R_SHOULDER: 12, L_ELBOW: 13, R_ELBOW: 14, L_WRIST: 15, R_WRIST: 16,
  L_HIP: 23, R_HIP: 24, L_KNEE: 25, R_KNEE: 26, L_ANKLE: 27, R_ANKLE: 28, L_FOOT: 31, R_FOOT: 32,
});
export const MIN_VISIBILITY = 0.5;

export function angleDeg(a, b, c) { // angle ABC in degrees
  const v1x = a.x - b.x, v1y = a.y - b.y, v2x = c.x - b.x, v2y = c.y - b.y;
  const n = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (!n) return NaN;
  return (Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / n))) * 180) / Math.PI;
}
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, visibility: Math.min(a.visibility ?? 1, b.visibility ?? 1) });
// Lean of the trunk from vertical, degrees (0 = upright).
export function trunkLean(lm) {
  const s = mid(lm[LM.L_SHOULDER], lm[LM.R_SHOULDER]);
  const h = mid(lm[LM.L_HIP], lm[LM.R_HIP]);
  const dx = s.x - h.x, dy = h.y - s.y;
  return (Math.atan2(Math.abs(dx), Math.max(1e-6, dy)) * 180) / Math.PI;
}
const visible = (lm, idx) => idx.every((i) => lm[i] && (lm[i].visibility ?? 1) >= MIN_VISIBILITY);
const side = (s) => (s === 'left'
  ? { sh: LM.L_SHOULDER, el: LM.L_ELBOW, wr: LM.L_WRIST, hip: LM.L_HIP, knee: LM.L_KNEE, ank: LM.L_ANKLE, toe: LM.L_FOOT }
  : { sh: LM.R_SHOULDER, el: LM.R_ELBOW, wr: LM.R_WRIST, hip: LM.R_HIP, knee: LM.R_KNEE, ank: LM.R_ANKLE, toe: LM.R_FOOT });
const L = side('left'), Rt = side('right');
const TRUNK = [LM.L_SHOULDER, LM.R_SHOULDER, LM.L_HIP, LM.R_HIP];
const armAt = (lm, x) => angleDeg(lm[x.hip], lm[x.sh], lm[x.el]);
const elbowAt = (lm, x) => angleDeg(lm[x.sh], lm[x.el], lm[x.wr]);

// Each exercise: needs (landmarks), measure(lm) -> metrics, judge(metrics) -> {status, cue},
// rep: {metric, enter, exit, direction} for the rep counter (hysteresis).
// Exercise groups for the picker (v0.3.3)
export const EXERCISE_GROUPS = Object.freeze(['arms', 'legs', 'seated', 'floor']);

export const EXERCISES = Object.freeze({
  'side-arm-raise': {
    sides: true, group: 'arms', view: 'front', posture: 'stand',
    sim: (ph, x, sd) => ({ arms: { [sd]: { sh: 10 + ph * (80 + x * 50) } } }),
    needs: (s) => [s.sh, s.el, s.wr, s.hip, LM.L_SHOULDER, LM.R_SHOULDER, LM.L_HIP, LM.R_HIP],
    measure: (lm, s) => ({ arm: angleDeg(lm[s.hip], lm[s.sh], lm[s.el]), elbow: angleDeg(lm[s.sh], lm[s.el], lm[s.wr]), lean: trunkLean(lm) }),
    judge: (m) => {
      if (m.lean > 15) return { status: 'red', cue: 'cue.standTall' };
      if (m.arm > 120) return { status: 'red', cue: 'cue.armTooHigh' };
      if (m.arm > 100) return { status: 'yellow', cue: 'cue.armLower' };
      if (m.elbow < 150) return { status: 'yellow', cue: 'cue.armLong' };
      if (m.lean > 8) return { status: 'yellow', cue: 'cue.standTall' };
      return { status: 'green', cue: m.arm >= 70 ? 'cue.niceHeight' : 'cue.keepGoing' };
    },
    rep: { metric: 'arm', enter: 65, exit: 25, direction: 'up' },
  },
  'mini-squat': {
    sides: true, group: 'legs', view: 'side', posture: 'stand',
    sim: (ph, x) => { const k = ph * (45 + x * 50); return { lean: k * 0.35, legs: { left: { hip: k / 2, knee: k }, right: { hip: k / 2, knee: k } } }; },
    needs: (s) => [s.hip, s.knee, s.ank, LM.L_SHOULDER, LM.R_SHOULDER, LM.L_HIP, LM.R_HIP],
    measure: (lm, s) => ({ knee: angleDeg(lm[s.hip], lm[s.knee], lm[s.ank]), lean: trunkLean(lm) }),
    judge: (m) => {
      if (m.knee < 90) return { status: 'red', cue: 'cue.tooDeep' };
      if (m.lean > 50) return { status: 'red', cue: 'cue.chestUp' };
      if (m.knee < 110) return { status: 'yellow', cue: 'cue.noDeeper' };
      if (m.lean > 35) return { status: 'yellow', cue: 'cue.chestUp' };
      return { status: 'green', cue: m.knee <= 150 ? 'cue.niceDepth' : 'cue.keepGoing' };
    },
    rep: { metric: 'knee', enter: 150, exit: 165, direction: 'down' },
  },
  'standing-march': {
    sides: true, group: 'legs', view: 'side', posture: 'stand',
    sim: (ph, x, sd) => ({ lean: x * ph * 25, legs: { [sd]: { hip: ph * 60, knee: ph * 60 } } }),
    needs: (s) => [s.sh, s.hip, s.knee, LM.L_SHOULDER, LM.R_SHOULDER, LM.L_HIP, LM.R_HIP],
    measure: (lm, s) => ({ hip: angleDeg(lm[s.sh], lm[s.hip], lm[s.knee]), lean: trunkLean(lm) }),
    judge: (m) => {
      if (m.lean > 20) return { status: 'red', cue: 'cue.holdSupport' };
      if (m.hip < 75) return { status: 'yellow', cue: 'cue.kneeLower' };
      if (m.lean > 12) return { status: 'yellow', cue: 'cue.standTall' };
      return { status: 'green', cue: m.hip <= 135 ? 'cue.niceLift' : 'cue.keepGoing' };
    },
    rep: { metric: 'hip', enter: 135, exit: 160, direction: 'down' },
  },

  // ---------- v0.3.3: more exercises (DRAFT thresholds, as above) ----------
  'front-arm-raise': {
    sides: true, group: 'arms', view: 'side', posture: 'stand',
    needs: (s) => [s.sh, s.el, s.wr, s.hip, ...TRUNK],
    measure: (lm, s) => ({ arm: armAt(lm, s), elbow: elbowAt(lm, s), lean: trunkLean(lm) }),
    judge: (m) => {
      if (m.lean > 15) return { status: 'red', cue: 'cue.standTall' };
      if (m.arm > 120) return { status: 'red', cue: 'cue.armTooHigh' };
      if (m.arm > 100) return { status: 'yellow', cue: 'cue.armLower' };
      if (m.elbow < 150) return { status: 'yellow', cue: 'cue.armLong' };
      return { status: 'green', cue: m.arm >= 70 ? 'cue.niceHeight' : 'cue.keepGoing' };
    },
    rep: { metric: 'arm', enter: 65, exit: 25, direction: 'up' },
    sim: (ph, x, sd) => ({ arms: { [sd]: { sh: 10 + ph * (80 + x * 50) } } }),
  },
  'overhead-reach': {
    sides: false, group: 'arms', view: 'front', posture: 'stand',
    needs: () => [L.sh, L.el, L.wr, Rt.sh, Rt.el, Rt.wr, ...TRUNK],
    measure: (lm) => ({ arm: Math.min(armAt(lm, L), armAt(lm, Rt)), elbow: Math.min(elbowAt(lm, L), elbowAt(lm, Rt)), lean: trunkLean(lm) }),
    judge: (m) => {
      if (m.lean > 15) return { status: 'red', cue: 'cue.standTall' };
      if (m.elbow < 140) return { status: 'yellow', cue: 'cue.armLong' };
      if (m.lean > 8) return { status: 'yellow', cue: 'cue.standTall' };
      return { status: 'green', cue: m.arm >= 140 ? 'cue.niceReach' : 'cue.keepGoing' };
    },
    rep: { metric: 'arm', enter: 140, exit: 40, direction: 'up' },
    sim: (ph, x) => ({ lean: x * ph * 22, arms: { left: { sh: 10 + ph * 150 }, right: { sh: 10 + ph * 150 } } }),
  },
  'elbow-curl': {
    sides: true, group: 'arms', view: 'side', posture: 'stand',
    needs: (s) => [s.sh, s.el, s.wr, s.hip, ...TRUNK],
    measure: (lm, s) => ({ elbow: elbowAt(lm, s), upper: armAt(lm, s), lean: trunkLean(lm) }),
    judge: (m) => {
      if (m.lean > 15) return { status: 'red', cue: 'cue.standTall' };
      if (m.upper > 60) return { status: 'red', cue: 'cue.elbowIn' };
      if (m.upper > 30) return { status: 'yellow', cue: 'cue.elbowIn' };
      return { status: 'green', cue: m.elbow <= 70 ? 'cue.niceCurl' : 'cue.keepGoing' };
    },
    rep: { metric: 'elbow', enter: 70, exit: 150, direction: 'down' },
    sim: (ph, x, sd) => ({ arms: { [sd]: { sh: 5 + x * ph * 70, el: ph * 120 } } }),
  },
  'forward-punch': {
    sides: true, group: 'arms', view: 'side', posture: 'stand',
    needs: (s) => [s.sh, s.el, s.wr, s.hip, ...TRUNK],
    measure: (lm, s) => ({ elbow: elbowAt(lm, s), arm: armAt(lm, s), lean: trunkLean(lm) }),
    judge: (m) => {
      if (m.lean > 15) return { status: 'red', cue: 'cue.standTall' };
      if (m.arm > 115 || m.arm < 55) return { status: 'yellow', cue: 'cue.punchChest' };
      return { status: 'green', cue: m.elbow >= 150 ? 'cue.niceReach' : 'cue.keepGoing' };
    },
    rep: { metric: 'elbow', enter: 150, exit: 100, direction: 'up' },
    sim: (ph, x, sd) => ({ lean: x * ph * 22, arms: { [sd]: { sh: 85, el: 100 - ph * 95 } } }),
  },
  'wall-push-up': {
    sides: true, group: 'arms', view: 'side', posture: 'stand',
    needs: (s) => [s.sh, s.el, s.wr, s.hip, s.ank, ...TRUNK],
    measure: (lm, s) => ({ elbow: elbowAt(lm, s), line: angleDeg(lm[s.sh], lm[s.hip], lm[s.ank]) }),
    judge: (m) => {
      if (m.line < 150) return { status: 'red', cue: 'cue.bodyStraight' };
      if (m.elbow < 70) return { status: 'red', cue: 'cue.noLower' };
      if (m.line < 165) return { status: 'yellow', cue: 'cue.bodyStraight' };
      return { status: 'green', cue: m.elbow <= 120 ? 'cue.nicePush' : 'cue.keepGoing' };
    },
    rep: { metric: 'elbow', enter: 120, exit: 155, direction: 'down' },
    sim: (ph, x, sd) => ({ tilt: 14 + ph * 10, lean: x * ph * 38, arms: { [sd]: { sh: 72, el: ph * 80 } } }),
  },
  'side-bend': {
    sides: true, group: 'arms', view: 'front', posture: 'stand',
    needs: () => [...TRUNK],
    measure: (lm) => ({ lean: trunkLean(lm) }),
    judge: (m) => {
      if (m.lean > 35) return { status: 'red', cue: 'cue.comeUp' };
      if (m.lean > 25) return { status: 'yellow', cue: 'cue.noFurther' };
      return { status: 'green', cue: m.lean >= 15 ? 'cue.niceStretch' : 'cue.keepGoing' };
    },
    rep: { metric: 'lean', enter: 15, exit: 5, direction: 'up' },
    sim: (ph, x) => ({ lean: ph * (22 + x * 20) }),
  },
  'hamstring-curl': {
    sides: true, group: 'legs', view: 'side', posture: 'stand',
    needs: (s) => [s.sh, s.hip, s.knee, s.ank, ...TRUNK],
    measure: (lm, s) => ({ knee: angleDeg(lm[s.hip], lm[s.knee], lm[s.ank]), hip: angleDeg(lm[s.sh], lm[s.hip], lm[s.knee]), lean: trunkLean(lm) }),
    judge: (m) => {
      if (m.lean > 20) return { status: 'red', cue: 'cue.holdSupport' };
      if (m.hip < 150) return { status: 'yellow', cue: 'cue.kneeUnderHip' };
      if (m.lean > 12) return { status: 'yellow', cue: 'cue.standTall' };
      return { status: 'green', cue: m.knee <= 120 ? 'cue.niceLift' : 'cue.keepGoing' };
    },
    rep: { metric: 'knee', enter: 120, exit: 160, direction: 'down' },
    sim: (ph, x, sd) => ({ lean: x * ph * 25, legs: { [sd]: { hip: x * ph * 35, knee: ph * 85 } } }),
  },
  'heel-raise': {
    sides: false, group: 'legs', view: 'side', posture: 'stand',
    needs: () => [L.knee, L.ank, L.toe, ...TRUNK],
    measure: (lm) => ({ ankle: angleDeg(lm[L.knee], lm[L.ank], lm[L.toe]), lean: trunkLean(lm) }),
    judge: (m) => {
      if (m.lean > 20) return { status: 'red', cue: 'cue.holdSupport' };
      if (m.lean > 12) return { status: 'yellow', cue: 'cue.standTall' };
      return { status: 'green', cue: m.ankle >= 110 ? 'cue.niceRise' : 'cue.keepGoing' };
    },
    rep: { metric: 'ankle', enter: 110, exit: 97, direction: 'up' },
    sim: (ph, x) => ({ lean: x * ph * 25, foot: { left: ph * 30, right: ph * 30 } }),
  },
  'toe-raise': {
    sides: false, group: 'legs', view: 'side', posture: 'stand',
    needs: () => [L.knee, L.ank, L.toe, ...TRUNK],
    measure: (lm) => ({ ankle: angleDeg(lm[L.knee], lm[L.ank], lm[L.toe]), lean: trunkLean(lm) }),
    judge: (m) => {
      if (m.lean > 20) return { status: 'red', cue: 'cue.holdSupport' };
      if (m.lean > 12) return { status: 'yellow', cue: 'cue.standTall' };
      return { status: 'green', cue: m.ankle <= 80 ? 'cue.niceRise' : 'cue.keepGoing' };
    },
    rep: { metric: 'ankle', enter: 80, exit: 87, direction: 'down' },
    sim: (ph, x) => ({ lean: x * ph * 25, foot: { left: -ph * 20, right: -ph * 20 } }),
  },
  'side-leg-raise': {
    sides: true, group: 'legs', view: 'front', posture: 'stand',
    needs: (s) => [s.sh, s.hip, s.knee, ...TRUNK],
    measure: (lm, s) => ({ abd: 180 - angleDeg(lm[s.sh], lm[s.hip], lm[s.knee]), lean: trunkLean(lm) }),
    judge: (m) => {
      if (m.lean > 20) return { status: 'red', cue: 'cue.holdSupport' };
      if (m.abd > 45) return { status: 'red', cue: 'cue.legTooHigh' };
      if (m.abd > 35) return { status: 'yellow', cue: 'cue.legLess' };
      if (m.lean > 12) return { status: 'yellow', cue: 'cue.standTall' };
      return { status: 'green', cue: m.abd >= 20 ? 'cue.niceLift' : 'cue.keepGoing' };
    },
    rep: { metric: 'abd', enter: 20, exit: 8, direction: 'up' },
    sim: (ph, x, sd) => ({ legs: { [sd]: { hip: ph * (30 + x * 25) } } }),
  },
  'sit-to-stand': {
    sides: false, group: 'legs', view: 'side', posture: 'stand',
    needs: () => [L.sh, L.hip, L.knee, L.ank, ...TRUNK],
    measure: (lm) => ({ hip: angleDeg(lm[L.sh], lm[L.hip], lm[L.knee]), lean: trunkLean(lm) }),
    judge: (m) => {
      if (m.lean > 60) return { status: 'red', cue: 'cue.chestUp' };
      if (m.lean > 50) return { status: 'yellow', cue: 'cue.chestUp' };
      return { status: 'green', cue: m.hip >= 160 ? 'cue.niceStand' : 'cue.keepGoing' };
    },
    rep: { metric: 'hip', enter: 160, exit: 115, direction: 'up' },
    sim: (ph, x) => { const u = 1 - ph; return { lean: 10 * (1 - u) + (32 + x * 32) * Math.sin(Math.PI * u), legs: { left: { hip: 90 * (1 - u), knee: 90 * (1 - u) }, right: { hip: 90 * (1 - u), knee: 90 * (1 - u) } } }; },
  },
  'hip-hinge': {
    sides: false, group: 'legs', view: 'side', posture: 'stand',
    needs: () => [L.sh, L.hip, L.knee, L.ank, ...TRUNK],
    measure: (lm) => ({ lean: trunkLean(lm), knee: angleDeg(lm[L.hip], lm[L.knee], lm[L.ank]) }),
    judge: (m) => {
      if (m.lean > 60) return { status: 'red', cue: 'cue.comeUp' };
      if (m.lean > 50) return { status: 'yellow', cue: 'cue.noFurther' };
      if (m.knee < 140) return { status: 'yellow', cue: 'cue.kneesSoft' };
      return { status: 'green', cue: m.lean >= 30 ? 'cue.niceHinge' : 'cue.keepGoing' };
    },
    rep: { metric: 'lean', enter: 30, exit: 10, direction: 'up' },
    sim: (ph, x) => ({ lean: ph * (40 + x * 25), legs: { left: { hip: 8, knee: 16 }, right: { hip: 8, knee: 16 } } }),
  },
  'seated-arm-raise': {
    sides: true, group: 'seated', view: 'front', posture: 'sit',
    needs: (s) => [s.sh, s.el, s.wr, s.hip, ...TRUNK],
    measure: (lm, s) => ({ arm: armAt(lm, s), elbow: elbowAt(lm, s), lean: trunkLean(lm) }),
    judge: (m) => {
      if (m.lean > 15) return { status: 'red', cue: 'cue.sitTall' };
      if (m.arm > 120) return { status: 'red', cue: 'cue.armTooHigh' };
      if (m.arm > 100) return { status: 'yellow', cue: 'cue.armLower' };
      if (m.elbow < 150) return { status: 'yellow', cue: 'cue.armLong' };
      return { status: 'green', cue: m.arm >= 70 ? 'cue.niceHeight' : 'cue.keepGoing' };
    },
    rep: { metric: 'arm', enter: 65, exit: 25, direction: 'up' },
    sim: (ph, x, sd) => ({ arms: { [sd]: { sh: 10 + ph * (80 + x * 50) } } }),
  },
  'seated-overhead-reach': {
    sides: false, group: 'seated', view: 'front', posture: 'sit',
    needs: () => [L.sh, L.el, L.wr, Rt.sh, Rt.el, Rt.wr, ...TRUNK],
    measure: (lm) => ({ arm: Math.min(armAt(lm, L), armAt(lm, Rt)), elbow: Math.min(elbowAt(lm, L), elbowAt(lm, Rt)), lean: trunkLean(lm) }),
    judge: (m) => {
      if (m.lean > 15) return { status: 'red', cue: 'cue.sitTall' };
      if (m.elbow < 140) return { status: 'yellow', cue: 'cue.armLong' };
      return { status: 'green', cue: m.arm >= 140 ? 'cue.niceReach' : 'cue.keepGoing' };
    },
    rep: { metric: 'arm', enter: 140, exit: 40, direction: 'up' },
    sim: (ph, x) => ({ lean: x * ph * 22, arms: { left: { sh: 10 + ph * 150 }, right: { sh: 10 + ph * 150 } } }),
  },
  'seated-knee-extension': {
    sides: true, group: 'seated', view: 'side', posture: 'sit',
    needs: (s) => [s.sh, s.hip, s.knee, s.ank, ...TRUNK],
    measure: (lm, s) => ({ knee: angleDeg(lm[s.hip], lm[s.knee], lm[s.ank]), lean: trunkLean(lm) }),
    judge: (m) => {
      if (m.lean > 25) return { status: 'red', cue: 'cue.sitTall' };
      if (m.lean > 15) return { status: 'yellow', cue: 'cue.sitTall' };
      return { status: 'green', cue: m.knee >= 150 ? 'cue.niceExtend' : 'cue.keepGoing' };
    },
    rep: { metric: 'knee', enter: 150, exit: 110, direction: 'up' },
    sim: (ph, x, sd) => ({ lean: x * ph * 32, legs: { [sd]: { knee: 90 - ph * 75 } } }),
  },
  'seated-march': {
    sides: true, group: 'seated', view: 'side', posture: 'sit',
    needs: (s) => [s.sh, s.hip, s.knee, ...TRUNK],
    measure: (lm, s) => ({ hip: angleDeg(lm[s.sh], lm[s.hip], lm[s.knee]), lean: trunkLean(lm) }),
    judge: (m) => {
      if (m.lean > 25) return { status: 'red', cue: 'cue.sitTall' };
      if (m.hip < 55) return { status: 'yellow', cue: 'cue.kneeLower' };
      if (m.lean > 15) return { status: 'yellow', cue: 'cue.sitTall' };
      return { status: 'green', cue: m.hip <= 75 ? 'cue.niceLift' : 'cue.keepGoing' };
    },
    rep: { metric: 'hip', enter: 75, exit: 85, direction: 'down' },
    sim: (ph, x, sd) => ({ lean: x * ph * 32, legs: { [sd]: { hip: ph * 25, knee: 90 + ph * 25 } } }),
  },
  'seated-heel-raise': {
    sides: false, group: 'seated', view: 'side', posture: 'sit',
    needs: () => [L.knee, L.ank, L.toe, ...TRUNK],
    measure: (lm) => ({ ankle: angleDeg(lm[L.knee], lm[L.ank], lm[L.toe]), lean: trunkLean(lm) }),
    judge: (m) => {
      if (m.lean > 25) return { status: 'red', cue: 'cue.sitTall' };
      if (m.lean > 15) return { status: 'yellow', cue: 'cue.sitTall' };
      return { status: 'green', cue: m.ankle >= 108 ? 'cue.niceRise' : 'cue.keepGoing' };
    },
    rep: { metric: 'ankle', enter: 108, exit: 97, direction: 'up' },
    sim: (ph, x) => ({ lean: x * ph * 32, foot: { left: ph * 28, right: ph * 28 } }),
  },
  'glute-bridge': {
    sides: false, group: 'floor', view: 'side', posture: 'lie',
    needs: () => [L.sh, L.hip, L.knee, L.ank],
    measure: (lm) => ({ hip: angleDeg(lm[L.sh], lm[L.hip], lm[L.knee]) }),
    judge: (m) => {
      if (m.hip > 176) return { status: 'yellow', cue: 'cue.noHigher' };
      return { status: 'green', cue: m.hip >= 160 ? 'cue.niceBridge' : 'cue.keepGoing' };
    },
    rep: { metric: 'hip', enter: 160, exit: 140, direction: 'up' },
    sim: (ph, x) => ({ bridge: ph * (0.85 + x * 0.15) }),
  },
});

export function evaluateFrame(exerciseId, landmarks, { side: s = 'left' } = {}) {
  const ex = EXERCISES[exerciseId];
  if (!ex) throw new Error(`unknown exercise ${exerciseId}`);
  if (!landmarks || landmarks.length < 29) return { status: 'unknown', cue: 'cue.stepBack', metrics: null };
  const sd = side(s);
  if (!visible(landmarks, ex.needs(sd))) return { status: 'unknown', cue: 'cue.stepBack', metrics: null };
  const metrics = ex.measure(landmarks, sd);
  if (Object.values(metrics).some((v) => !Number.isFinite(v))) return { status: 'unknown', cue: 'cue.stepBack', metrics: null };
  return { ...ex.judge(metrics), metrics };
}

// Smoothing: RED shows immediately (safety first). Other changes need `hold` consecutive frames so
// the colour does not flicker. UNKNOWN needs `hold` frames too.
export function createSmoother({ hold = 3 } = {}) {
  let shown = { status: 'unknown', cue: 'cue.stepBack' };
  let cand = null, count = 0;
  return (r) => {
    if (r.status === 'red') { shown = r; cand = null; count = 0; return shown; }
    if (r.status === shown.status) { shown = r; cand = null; count = 0; return shown; }
    if (cand && cand.status === r.status) count += 1; else { cand = r; count = 1; }
    if (count >= hold) { shown = r; cand = null; count = 0; }
    return shown;
  };
}

// Rep counter with hysteresis. A rep counts only if no RED frame happened during it (a red rep is
// simply not counted; nothing is subtracted and nothing is shown as a failure).
export function createRepCounter(exerciseId) {
  const { rep } = EXERCISES[exerciseId];
  let phase = 'rest', reps = 0, hadRed = false;
  const inWork = (v) => (rep.direction === 'up' ? v >= rep.enter : v <= rep.enter);
  const atRest = (v) => (rep.direction === 'up' ? v <= rep.exit : v >= rep.exit);
  return {
    update(result) {
      if (!result.metrics) return reps;
      const v = result.metrics[rep.metric];
      if (result.status === 'red') hadRed = true;
      if (phase === 'rest' && inWork(v)) phase = 'work';
      else if (phase === 'work' && atRest(v)) { if (!hadRed) reps += 1; phase = 'rest'; hadRed = false; }
      return reps;
    },
    get reps() { return reps; },
  };
}

// Session summary: time share per status. Stored only with consent care.sessions.store.
export function createSessionStats() {
  const ms = { green: 0, yellow: 0, red: 0, unknown: 0 };
  let last = null;
  return {
    tick(status, t) { if (last) ms[last.status] += Math.max(0, Math.min(1000, t - last.t)); last = { status, t }; },
    resume() { last = null; }, // after a pause: the paused time is not counted
    summary() { const total = Object.values(ms).reduce((a, b) => a + b, 0); return { totalMs: total, ...ms }; },
  };
}
