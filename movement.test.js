import test from 'node:test'
import assert from 'node:assert/strict'
import { move, physics } from './movement.js'
const floor = {
  min: { x: -100, y: -1, z: -100 },
  max: { x: 100, y: 0, z: 100 },
}
function runner() {
  return { p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, ground: true }
}
function frames(p, n, x = 0, z = 0, jump = false, scene = [floor]) {
  for (let i = 0; i < n; i++) move(p, x, z, jump, scene)
}
const pace = (p) => Math.hypot(p.v.x, p.v.z) * physics.scale
test('running and diagonal movement converge on 320 UPS and stop under friction', () => {
  for (const z of [0, 1]) {
    const p = runner()
    frames(p, 125, 1, z)
    assert.ok(Math.abs(pace(p) - 320) < 0.001)
    frames(p, 60)
    assert.equal(pace(p), 0)
  }
})
test('ballistic jump reaches 45.56 units and lands on tick 85', () => {
  const p = runner()
  frames(p, 42, 0, 0, true)
  assert.ok(Math.abs(p.p.y * 32 - 45.56) < 0.01)
  frames(p, 42)
  assert.ok(!p.ground)
  frames(p, 1)
  assert.ok(p.ground)
  assert.equal(p.p.y, 0)
})
test('air strafing preserves initial component, queued hop keeps gained speed', () => {
  const p = runner()
  frames(p, 125, 1)
  frames(p, 85, 0, 1, true)
  assert.ok(p.ground)
  assert.equal(p.v.x, 10)
  const speed = pace(p)
  assert.ok(speed > 380)
  frames(p, 1, 0, 0, true)
  assert.equal(pace(p), speed)
  assert.ok(!p.ground)
})
test('collision blocks normal velocity and lets player slide', () => {
  const p = runner()
  const wall = { min: { x: 3, y: 0, z: -30 }, max: { x: 4, y: 5, z: 30 } }
  frames(p, 125, 1, 1, false, [floor, wall])
  assert.equal(p.p.x, 3 - physics.radius)
  assert.ok(p.p.z > 5)
})
