// System "Now Playing" integration. A near-silent looping <audio> element
// gives the page a real media session, so:
//  • Android Chrome shows a media notification with title, progress & controls
//  • iPhone (Dynamic Island / lock screen) shows the live Now Playing activity
//  • the page keeps running in the background (timer + sounds + alarm)
// Must be started from a user gesture (tap).

let el: HTMLAudioElement | null = null;
let url: string | null = null;

function writeStr(view: DataView, offset: number, text: string) {
  for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
}

function silentWavUrl(): string {
  const rate = 8000;
  const samples = rate * 4;
  const buffer = new ArrayBuffer(44 + samples * 2);
  const v = new DataView(buffer);
  writeStr(v, 0, "RIFF");
  v.setUint32(4, 36 + samples * 2, true);
  writeStr(v, 8, "WAVE");
  writeStr(v, 12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  writeStr(v, 36, "data");
  v.setUint32(40, samples * 2, true);
  // ±1 LSB dither: inaudible, but platforms treat it as real playback.
  for (let i = 0; i < samples; i += 1) v.setInt16(44 + i * 2, i % 2 === 0 ? 1 : -1, true);
  return URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
}

export async function startKeepAlive(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (!el) {
    url = silentWavUrl();
    el = new Audio(url);
    el.loop = true;
    el.preload = "auto";
    el.setAttribute("playsinline", "");
  }
  if (!el.paused) return true;
  try {
    await el.play();
    return true;
  } catch {
    return false;
  }
}

export function keepAliveActive(): boolean {
  return Boolean(el && !el.paused);
}

export function stopKeepAlive() {
  el?.pause();
  if ("mediaSession" in navigator) {
    try {
      navigator.mediaSession.metadata = null;
      navigator.mediaSession.playbackState = "none";
    } catch {
      /* ignore */
    }
  }
}

export function setNowPlaying(info: { title: string; artist: string }, state: "playing" | "paused") {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator) || typeof MediaMetadata === "undefined") return;
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: info.title,
      artist: info.artist,
      album: "habits.",
      artwork: [
        { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      ],
    });
    navigator.mediaSession.playbackState = state;
  } catch {
    /* ignore */
  }
}

export function setNowPlayingPosition(durationSec: number, positionSec: number) {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  try {
    if (durationSec > 0) {
      navigator.mediaSession.setPositionState({
        duration: durationSec,
        position: Math.max(0, Math.min(positionSec, durationSec)),
        playbackRate: 1,
      });
    }
  } catch {
    /* ignore */
  }
}

export function setMediaHandlers(handlers: { play?: () => void; pause?: () => void; stop?: () => void }) {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  const set = (action: MediaSessionAction, fn?: () => void) => {
    try {
      navigator.mediaSession.setActionHandler(action, fn ?? null);
    } catch {
      /* unsupported action */
    }
  };
  set("play", handlers.play);
  set("pause", handlers.pause);
  set("stop", handlers.stop);
}
