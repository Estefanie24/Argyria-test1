"""Kyrosia v0.3.1: music and sound on the Argyria and Game Lab pages that had little or none,
reusing what already exists (the author's 3 MP3 tracks, the 3D Billiards Lab ambiences) through
shared/kyrosia-sound.js. One mute switch for everything (also in Profile & Settings).
Run after tools/patch-legacy.py and tools/patch-legacy-v03.py. Safe to re-run.
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOUND = '<script src="../shared/kyrosia-sound.js"></script>\n'
BTN_CSS = ('.ky-sound-btn{min-height:40px;padding:6px 12px;border-radius:12px;border:1px solid rgba(157,245,223,.5);'
           'background:rgba(12,16,32,.9);color:#fff;font:600 .85rem system-ui,sans-serif;cursor:pointer}')


def gate_line(back):
    return f'<script src="../shared/kyrosia-gate.js" data-back="{back}"></script>\n'


PLAIN = {
    'relaxation-sanctuary/index.html': [
        # the author's three tracks (unused since Argyria's old relaxation page was retired)
        ('            <option value="file">',
         '            <option value="track-tide">🎵 Beneath the Midnight Tide (music)</option>\n'
         '            <option value="track-air">🎵 Where the Air Settles (music)</option>\n'
         '            <option value="track-page">🎵 Study: The Last Page (music)</option>\n'
         '            <option value="file">'),
        ('    if (choice === "file") {\n        $("ambientFile").play()',
         '    const kyTracks = { "track-tide": "../assets/argyria/music/Beneath_the_Midnight_Tide.mp3", "track-air": "../assets/argyria/music/Where_the_Air_Settles.mp3", "track-page": "../assets/argyria/music/1.%20Study%20The_Last_Page.mp3" };\n'
         '    if (kyTracks[choice]) { const a = $("ambientFile"); a.src = kyTracks[choice]; a.play().catch(() => {}); return; }\n'
         '    if (choice === "file") {\n        if (!$("ambientFile").src.endsWith("ambient-sanctuary.wav")) $("ambientFile").src = "audio/ambient-sanctuary.wav";\n        $("ambientFile").play()'),
    ],
    'crystal-focus/index.html': [
        (gate_line('wellness'), gate_line('wellness') + SOUND),
        # the author's study track as a third sound in the Pulse card
        ('              <span class="icon">🎐</span> Wind Chimes\n            </button>\n          </div>\n',
         '              <span class="icon">🎐</span> Wind Chimes\n            </button>\n'
         '            <button id="ky-study" class="ambient-btn" type="button" aria-pressed="false">\n'
         '              <span class="icon">🎵</span> Study: The Last Page\n            </button>\n          </div>\n'
         '          <script>\n'
         '          (function(){var b=document.getElementById("ky-study"),on=false;\n'
         '            b.addEventListener("click",function(){on=!on;b.setAttribute("aria-pressed",String(on));b.classList.toggle("active",on);\n'
         '              if(on)KySound.music("../assets/argyria/music/1.%20Study%20The_Last_Page.mp3");else KySound.stop();});})();\n'
         '          </script>\n'),
    ],
    'rhythm-motion/index.html': [
        (gate_line('wellness'), gate_line('wellness') + SOUND),
        # soft pulse while playing (stops on pause), mute button next to Pause
        ('    #ky-hint { color:#c9cff5; font-size:.75rem; }', '    #ky-hint { color:#c9cff5; font-size:.75rem; }\n    ' + BTN_CSS),
        ('      activeFrom = Date.now(); pauseBtn.hidden = false;',
         '      activeFrom = Date.now(); pauseBtn.hidden = false; KySound.ambient("pulse");'),
        ('      pauseBtn.textContent = p ? "▶ Resume" : "⏸ Pause";',
         '      if (p) KySound.stop(); else KySound.ambient("pulse");\n      pauseBtn.textContent = p ? "▶ Resume" : "⏸ Pause";'),
        ('    pauseBtn.addEventListener("click", () => setPaused(!paused));',
         '    pauseBtn.addEventListener("click", () => setPaused(!paused));\n    document.querySelector(".ky-controls").insertBefore(KySound.button(), hintEl);'),
    ],
    'zone-runner/index.html': [
        (gate_line('extras'), gate_line('extras') + SOUND),
        # soft pulse during the race; mute button on screen
        ("function finish(){\n  S='done';", "function finish(){\n  KySound.stop();S='done';"),
        ("function begin(){\n  initAudio();", "function begin(){\n  initAudio();KySound.ambient('pulse');"),
        ("$('goCheck').onclick=()=>{initAudio();S='check';show('check')};",
         "$('goCheck').onclick=()=>{initAudio();S='check';show('check')};\n"
         "(function(){var b=KySound.button();b.style.cssText='position:fixed;left:10px;bottom:calc(env(safe-area-inset-bottom,0px) + 10px);z-index:50;min-height:40px;padding:6px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.4);background:rgba(10,14,28,.85);color:#fff;font:600 13px system-ui,sans-serif';document.body.append(b)})();"),
    ],
    'nutrition-quest/index.html': [
        (gate_line('nutrition'), gate_line('nutrition') + SOUND),
        # alchemy ambience (the Billiards "amethyst" chimes) from the first tap; mute button under the title
        ("The Bio-Alchemist's Challenge</p>", "The Bio-Alchemist's Challenge</p>\n    <div id=\"ky-snd\" style=\"text-align:center;margin:4px 0 10px\"></div>"),
        ('<script src="trivia.js"></script>\n<script>\n',
         '<script src="trivia.js"></script>\n<script>\n'
         'document.addEventListener("DOMContentLoaded", () => { const b = KySound.button(); b.style.cssText = "min-height:38px;padding:6px 12px;border-radius:12px;border:1px solid rgba(233,189,101,.5);background:rgba(12,16,32,.9);color:#fff;font-weight:600;font-size:.85rem;cursor:pointer"; document.getElementById("ky-snd")?.append(b); });\n'
         'let kyAmbient = false; document.addEventListener("pointerdown", () => { if (!kyAmbient) { kyAmbient = true; KySound.ambient("amethyst"); } }, { once: true });\n'),
    ],
    'route-lab/index.html': [
        (gate_line('wellness'), gate_line('wellness') + SOUND),
        # no music while walking (safety); a chime every 1,000 steps
        ('          stepCount++;\n          stepCountEl.textContent = stepCount.toLocaleString();',
         '          stepCount++;\n          if (stepCount % 1000 === 0) KySound.chime();\n          stepCountEl.textContent = stepCount.toLocaleString();'),
    ],
}


def applied(old, new, s):
    """True when this change is already in the page. For an insertion (new contains old) the first line of the
    inserted text is the marker, so a later patch may edit the rest of the inserted text without this one re-applying."""
    if old in new:
        added = new.replace(old, '', 1).strip()
        marker = added.splitlines()[0] if added else new
        return marker in s
    return False


def apply(rel):
    p = ROOT / rel
    s = p.read_text(encoding='utf-8')
    for old, new in PLAIN[rel]:
        if old not in s or applied(old, new, s):
            continue
        s = s.replace(old, new, 1)
    p.write_text(s, encoding='utf-8')
    print('v0.3.1 patched', rel)


if __name__ == '__main__':
    for rel in sorted(PLAIN):
        apply(rel)
