// Thin wrapper over shared/kyrosia-sound.js (loaded by index.html), so modules work without it (tests).
const noop = () => {};
const stub = { muted: () => true, setMuted: noop, music: noop, ambient: noop, stop: noop, chime: noop, bubble: noop, cue: noop, button: () => document.createElement('span') };
export const sound = () => globalThis.KySound ?? stub;
// The author's music (Gemini). Loaded only when played.
export const TRACKS = Object.freeze({
  midnightTide: 'assets/argyria/music/Beneath_the_Midnight_Tide.mp3',
  airSettles: 'assets/argyria/music/Where_the_Air_Settles.mp3',
  lastPage: 'assets/argyria/music/1.%20Study%20The_Last_Page.mp3',
});
