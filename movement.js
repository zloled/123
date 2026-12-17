// Distances in the scene are 32 movement units each. Y points up.
export const physics = {
  scale: 32,
  tick: 1 / 125,
  speed: 320,
  gravity: 800,
  jump: 270,
  friction: 6,
  stopSpeed: 100,
  groundAcceleration: 10,
  airAcceleration: 1,
  radius: 15 / 32,
  height: 56 / 32,
  eye: 50 / 32,
}
export function move(body, x, z, jump, blocks, speed = physics.speed) {
  const { p, v } = body
  const { scale, tick, gravity, height, radius } = physics
  // A queued jump leaves the floor before friction is applied.
  if (body.ground && jump) {
    v.y = physics.jump / scale
    body.ground = false
  }
  const pace = Math.hypot(v.x, v.z)
  if (body.ground && pace) {
    const drag =
      Math.max(pace, physics.stopSpeed / scale) * physics.friction * tick
    const k = Math.max(0, 1 - drag / pace)
    v.x *= k
    v.z *= k
  }
  const length = Math.hypot(x, z)
  if (length) {
    x /= length
    z /= length
    // Limit only the projection on the input vector, preserving strafe momentum.
    const desired = speed / scale
    const accel = body.ground
      ? physics.groundAcceleration
      : physics.airAcceleration
    const gain = Math.max(
      0,
      Math.min(desired - (x * v.x + z * v.z), desired * accel * tick),
    )
    v.x += x * gain
    v.z += z * gain
  }
  const halfGravity = ((gravity / scale) * tick) / 2
  v.y -= halfGravity
  body.ground = false
  for (const axis of ['x', 'z', 'y']) {
    if (!v[axis]) continue
    p[axis] += v[axis] * tick
    for (const { min, max } of blocks) {
      if (
        p.x + radius <= min.x ||
        p.x - radius >= max.x ||
        p.z + radius <= min.z ||
        p.z - radius >= max.z ||
        p.y >= max.y ||
        p.y + height <= min.y
      )
        continue
      const positive = v[axis] > 0
      if (axis === 'y' && !positive) body.ground = true
      p[axis] = positive
        ? min[axis] - (axis === 'y' ? height : radius)
        : max[axis] + (axis === 'y' ? 0 : radius)
      v[axis] = 0
    }
  }
  if (v.y) v.y -= halfGravity
}
