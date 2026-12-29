/* Kyrosia shared sound (v0.3.1). One mute switch for the whole app ("ky-sound-muted"),
   the author's music tracks (MP3, loaded only when played) and synthesized ambiences reused
   from 3D Billiards Lab (amethyst, cosmic) plus a soft pulse and small effects.
   Everything is made on the device; nothing is downloaded from other sites.
   API: KySound.music(url) · KySound.ambient('amethyst'|'cosmic'|'pulse') · KySound.stop()
        KySound.chime() · KySound.bubble() · KySound.cue('start'|'rep'|'warn')
        KySound.muted() · KySound.setMuted(bool) · KySound.button() -> a mute toggle button */
(function () {
  'use strict';
  if (window.KySound) return;
  var KEY = 'ky-sound-muted';
  var AC = null, master = null, ambG = null, ambNodes = [], ambGen = 0, audioEl = null, current = null;
  var listeners = [];
  function store() { try { return window.localStorage; } catch (e) { return null; } }
  function muted() { var s = store(); return !!(s && s.getItem(KEY) === '1'); }
  function ctx() {
    if (AC) { if (AC.state === 'suspended') AC.resume(); return AC; }
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.gain.value = muted() ? 0 : 0.6; master.connect(AC.destination);
    } catch (e) { AC = null; }
    return AC;
  }
  function tn(f, d, type, vol, slide, delay) {
    if (!ctx()) return;
    var t = AC.currentTime + (delay || 0), o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, slide), t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || 0.2, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.05);
  }
  function osc(f, type, gain, det) {
    var o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.value = f; if (det) o.detune.value = det; g.gain.value = gain;
    o.connect(g); g.connect(ambG); o.start(); ambNodes.push(o);
  }
  function every(fn, a, b) { var id = ambGen; var loop = function () { if (id !== ambGen) return; fn(); setTimeout(loop, a + Math.random() * (b - a)); }; setTimeout(loop, a); }
  function stopAmbient() {
    ambGen++;
    if (ambG && AC) { var o = ambG, ns = ambNodes; o.gain.setValueAtTime(o.gain.value, AC.currentTime); o.gain.linearRampToValueAtTime(0, AC.currentTime + 0.5); setTimeout(function () { ns.forEach(function (n) { try { n.stop(); } catch (e) {} }); }, 700); }
    ambG = null; ambNodes = [];
  }
  function ambient(kind) {
    stopMusic(); stopAmbient(); current = { ambient: kind };
    if (!ctx()) return;
    ambG = AC.createGain(); ambG.gain.value = 0.5; ambG.connect(master);
    if (kind === 'amethyst') { // from 3D Billiards Lab
      [220, 330, 554].forEach(function (f, i) { osc(f, 'sine', 0.03, i * 4); });
      every(function () { var f = [1047, 1319, 1568, 1760, 2093][Math.random() * 5 | 0]; tn(f, 1.6, 'sine', 0.05); tn(f * 2, 1, 'sine', 0.015); }, 1500, 4500);
    } else if (kind === 'cosmic') { // from 3D Billiards Lab
      osc(55, 'triangle', 0.03); osc(55.7, 'triangle', 0.03); osc(110.3, 'sine', 0.02);
      every(function () { var f = 1200 + Math.random() * 2200; tn(f, 0.25, 'sine', 0.03, f * 0.5); }, 500, 2200);
    } else { // 'pulse': soft steady beat (about 100 bpm) over a warm chord, for movement games
      [130.8, 196, 261.6].forEach(function (f, i) { osc(f, 'triangle', 0.012, i * 3); });
      var id = ambGen, step = 0, beat = function () {
        if (id !== ambGen) return;
        tn(70, 0.18, 'sine', 0.16, 45);
        if (step % 2) tn(2200, 0.04, 'triangle', 0.012);
        if (step % 8 === 0) tn([523.3, 587.3, 659.3][Math.random() * 3 | 0], 0.6, 'sine', 0.035);
        step++; setTimeout(beat, 600);
      };
      setTimeout(beat, 300);
    }
  }
  function stopMusic() { if (audioEl) { audioEl.pause(); audioEl.removeAttribute('src'); audioEl.load(); audioEl = null; } }
  function music(url) {
    stopAmbient(); stopMusic(); current = { music: url };
    audioEl = new Audio(url); audioEl.loop = true; audioEl.preload = 'none'; audioEl.volume = 0.55; audioEl.muted = muted();
    var p = audioEl.play(); if (p && p.catch) p.catch(function () {});
  }
  function stop() { stopAmbient(); stopMusic(); current = null; }
  function setMuted(m) {
    var s = store(); try { if (s) { if (m) s.setItem(KEY, '1'); else s.removeItem(KEY); } } catch (e) {}
    if (master && AC) master.gain.setTargetAtTime(m ? 0 : 0.6, AC.currentTime, 0.05);
    if (audioEl) audioEl.muted = m;
    listeners.forEach(function (fn) { try { fn(m); } catch (e) {} });
  }
  function button(cls) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = cls || 'ky-sound-btn';
    var draw = function (m) { b.textContent = m ? '🔇 Sound off' : '🔊 Sound on'; b.setAttribute('aria-pressed', String(!m)); b.setAttribute('aria-label', m ? 'Sound is off. Turn sound on' : 'Sound is on. Turn sound off'); };
    draw(muted()); listeners.push(draw);
    b.addEventListener('click', function () { var m = !muted(); setMuted(m); if (!m && current === null) ctx(); });
    return b;
  }
  window.KySound = {
    muted: muted, setMuted: setMuted, button: button, music: music, ambient: ambient, stop: stop,
    chime: function () { if (muted()) return; var f = [1047, 1319, 1568][Math.random() * 3 | 0]; tn(f, 1.2, 'sine', 0.08); tn(f * 1.5, 0.8, 'sine', 0.025, null, 0.05); },
    bubble: function () { if (muted()) return; var f = 300 + Math.random() * 400; tn(f, 0.12, 'sine', 0.07, f * 2.4); },
    cue: function (kind) {
      if (muted()) return;
      if (kind === 'start') { tn(660, 0.15, 'sine', 0.1); tn(880, 0.25, 'sine', 0.1, null, 0.16); }
      else if (kind === 'rep') tn(990, 0.12, 'sine', 0.08);
      else if (kind === 'warn') { tn(330, 0.22, 'triangle', 0.12); tn(262, 0.3, 'triangle', 0.1, null, 0.24); }
    },
  };
  // stop sounds when the page is hidden; ambiences restart only by the page itself
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if (AC && AC.state === 'running') AC.suspend(); if (audioEl) audioEl.pause(); }
    else if (current) { if (AC && AC.state === 'suspended') AC.resume(); if (audioEl) { var p = audioEl.play(); if (p && p.catch) p.catch(function () {}); } }
  });
})();
