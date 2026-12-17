import * as T from 'three'
import { box, paint, glow, bake } from './world.js'
const black = paint(0x17191b),
  gunmetal = paint(0x373b40),
  shell = paint(0xb9b39f),
  red = paint(0xbf3012),
  lime = glow(0xd0ff00)
export function robot() {
  const root = new T.Group(),
    body = new T.Group(),
    legs = []
  const part = (...a) => box(body, ...a)
  part(black, 0, 0.98, 0, 0.49, 0.5, 0.34, 0.06)
  part(red, 0, 1.26, 0, 0.72, 0.44, 0.49, 0.1)
  part(black, 0, 1.26, -0.24, 0.49, 0.23, 0.09, 0.04)
  part(lime, 0, 1.3, -0.29, 0.29, 0.035, 0.01)
  part(black, 0, 1.59, 0, 0.46, 0.34, 0.4, 0.06)
  part(shell, 0, 1.72, -0.06, 0.53, 0.17, 0.48, 0.05).rotation.x = 0.12
  part(lime, 0, 1.61, -0.211, 0.42, 0.055, 0.04)
  for (const s of [-1, 1]) {
    part(red, s * 0.43, 1.32, 0, 0.28, 0.35, 0.42, 0.06)
    part(black, s * 0.42, 1.06, 0, 0.21, 0.33, 0.23, 0.04)
    part(shell, s * 0.34, 1.03, -0.21, 0.23, 0.21, 0.44, 0.04)
    const leg = new T.Group()
    box(leg, black, 0, -0.38, 0, 0.22, 0.74, 0.24, 0.05)
    box(leg, red, 0, -0.22, 0, 0.29, 0.37, 0.31, 0.06)
    box(leg, gunmetal, 0, -0.68, -0.06, 0.29, 0.36, 0.39, 0.04)
    bake(leg)
    leg.position.set(0.19 * s, 0.87, 0)
    root.add(leg)
    legs.push(leg)
  }
  part(gunmetal, 0.17, 1.12, -0.55, 0.29, 0.29, 0.86, 0.04)
  part(black, 0.17, 1.12, -0.9, 0.34, 0.33, 0.23, 0.04)
  part(lime, 0.17, 1.12, -1.02, 0.16, 0.16, 0.02)
  bake(body)
  root.add(body)
  return { root, body, legs }
}
export function weapon(pulse) {
  const group = new T.Group()
  const part = (...a) => box(group, ...a)
  const led = pulse ? glow(0x40eeff) : lime
  const w = pulse ? 0.68 : 1
  part(black, 0, -0.04, 0, 0.38 * w, 0.34, 1.18, 0.06)
  part(shell, 0, 0.04, 0.16, 0.41 * w, 0.32, 0.72, 0.04)
  part(gunmetal, 0, 0.16, 0.1, 0.24 * w, 0.13, 0.69, 0.026)
  part(black, 0, 0.227, 0.11, 0.14 * w, 0.02, 0.57)
  for (let i = 0; i < 8; i++)
    part(
      i < 3 ? led : gunmetal,
      0,
      0.24,
      0.33 - i * 0.064,
      0.106 * w,
      0.012,
      0.034,
    )
  part(black, 0, 0.04, 0.53, 0.36 * w, 0.3, 0.04, 0.02)
  part(led, 0, 0.1, 0.556, 0.22 * w, 0.02, 0.01)
  for (const s of [-1, 1]) {
    part(black, s * 0.196 * w, 0, 0.07, 0.07, 0.24, 0.94, 0.015)
    part(shell, s * 0.21 * w, -0.05, 0.17, 0.08, 0.19, 0.63, 0.03)
    for (let i = 0; i < 5; i++)
      part(
        led,
        s * 0.235 * w,
        0.055,
        0.28 - i * 0.09,
        0.016,
        0.096,
        0.04,
      ).rotation.x = -0.3
    part(gunmetal, s * 0.14 * w, 0.19, -0.13, 0.055, 0.1, 0.18, 0.01)
    part(led, s * 0.14 * w, 0.212, -0.037, 0.031, 0.026, 0.008)
    part(gunmetal, s * 0.17 * w, 0.03, -0.57, 0.055, 0.15, 0.41, 0.01)
  }
  for (const [z, r, len, mat] of [
    [-0.61, 0.19, 0.8, gunmetal],
    [-0.38, 0.22, 0.18, black],
    [-0.87, 0.22, 0.19, shell],
    [-0.99, 0.212, 0.04, led],
    [-1.06, 0.23, 0.11, black],
  ]) {
    const cyl = new T.Mesh(new T.CylinderGeometry(r * w, r * w, len, 12), mat)
    cyl.position.z = z
    cyl.rotation.x = Math.PI / 2
    group.add(cyl)
  }
  part(black, 0, 0.22 * w, -0.89, 0.04, 0.1, 0.04)
  part(led, 0, 0.25 * w, -0.86, 0.02, 0.035, 0.015)
  bake(group)
  return group
}
