/** A tiny vibration, like the tick a native app gives. Does nothing where phones can't vibrate. */
export function haptic(ms = 8) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not allowed here */
  }
}
