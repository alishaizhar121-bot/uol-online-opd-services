/** Play a pleasant two-tone hospital alert chime using Web Audio API. */
export function playHospitalRingtone(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return false;

    const ctx = new AudioCtx();
    const notes = [880, 1174.66, 880, 1174.66];
    const now = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.18);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.18, now + idx * 0.18 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.18 + 0.16);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.18);
      osc.stop(now + idx * 0.18 + 0.17);
    });

    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1200);
    return true;
  } catch {
    return false;
  }
}

/** Trigger a desktop browser notification if permission is granted. */
export function sendBrowserNotification(
  title: string,
  body: string,
  tag: string
): void {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  try {
    new Notification(title, {
      body,
      tag,
      requireInteraction: true,
    });
  } catch {
    // ignore notification errors in restricted contexts
  }
}
