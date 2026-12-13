/**
 * How his body turns.
 *
 * A turn is a movement, never a jump. The angle he wants and the angle he is at
 * are kept apart, and the gap closes at a rate: about a hundred degrees a
 * second, which reads as a turn on the spot and never as a spin. The page draws
 * every frame with this, so no frame shows him facing somewhere new all at once.
 */

/** Radians per second. A hundred degrees a second is 1.745. */
export const TURN_RATE = 1.7

/** The shortest way round from one angle to another, between -pi and pi. */
export function wrapAngle(a: number): number {
  let x = a
  while (x > Math.PI) x -= Math.PI * 2
  while (x < -Math.PI) x += Math.PI * 2
  return x
}

/** How far apart two angles are, the short way, in radians. */
export const gapOf = (from: number, to: number): number => Math.abs(wrapAngle(to - from))

/**
 * One step of a turn from `from` toward `to`, at most `rate * dt` radians, and
 * never a whole turn in one frame whatever the frame length.
 */
export function turnToward(from: number, to: number, dt: number, rate = TURN_RATE): number {
  const d = wrapAngle(to - from)
  const most = Math.max(0, rate) * Math.max(0, Math.min(dt, 0.1))
  if (Math.abs(d) <= most) return to
  return from + Math.sign(d) * most
}

/**
 * A turn that is bigger than this is a turn on the spot: he stops, faces the new
 * way at the rate above, and only then takes a step. Anything under it is a
 * small correction he can make while walking.
 */
export const BIG_TURN = 0.7
