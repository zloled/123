import * as T from 'three'
import { arena, glow, box } from './world.js'
import { robot, weapon } from './models.js'
import { move, physics as cfg } from './movement.js'
const $ = (id) => document.getElementById(id)
const V = T.Vector3,
  up = new V(0, 1, 0),
  tick = cfg.tick
const spawns = [
  [0, 19],
  [0, -19],
  [16, -6],
  [-16, 6],
  [19, 19],
  [-19, -19],
  [19, -19],
  [-19, 19],
]
const eye = (p) => p.p.clone().addScaledVector(up, cfg.eye)
const center = (p) => p.p.clone().addScaledVector(up, 0.92)
const random = () => Math.random() - 0.5

export function createGame(prefs, sound, finish) {
  const renderer = new T.WebGLRenderer({ antialias: true })
  const canvas = renderer.domElement
  $('game').append(canvas)
  renderer.autoClear = false
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(80, 1, 0.04, 220)
  const { solid, pads, light } = arena(scene)
  const view = new T.Scene(),
    gunCam = new T.PerspectiveCamera(56, 1, 0.01, 6)
  const lamp = new T.DirectionalLight(0xffedcb, 3)
  lamp.position.set(-1, 4, 1)
  const flash = new T.PointLight(0xff9f22, 0, 3)
  flash.position.set(0.17, -0.1, -1.9)
  view.add(lamp, new T.HemisphereLight(0xfafaff, 0x917456, 1.45), flash)
  const guns = [weapon(false), weapon(true)]
  view.add(...guns)
  const roster = ['ВЫ', 'ВЕКТОР', 'ШИП', 'ГЕКС'].map((name, i) => {
    const model = i ? robot() : null
    if (model) scene.add(model.root)
    return { name, human: !i, model, p: new V(), v: new V() }
  })
  let players = roster
  const previous = new V()
  const me = roster[0],
    items = [],
    fx = [],
    rockets = [],
    keys = new Set()
  let yaw,
    pitch,
    gun,
    clock,
    accumulator,
    kick,
    hurt,
    hit,
    message,
    until,
    feed,
    bob,
    over
  const sphere = new T.SphereGeometry(1, 10, 8),
    beam = new T.BoxGeometry(1, 1, 1)
  const mats = new Map()
  function effect(pos, size, color, life, geometry = sphere) {
    if (!mats.has(color)) mats.set(color, glow(color))
    const m = new T.Mesh(geometry, mats.get(color))
    m.position.copy(pos)
    m.scale.setScalar(size)
    scene.add(m)
    fx.push({ m, life })
    return m
  }
  for (const [x, y, z, armor] of [
    [0, 0, 0, true],
    [3, 0, 15],
    [-3, 0, -15],
    [17, 3.4, 0, true],
    [-17, 3.4, 0, true],
    [-3, 0, 7],
    [3, 0, -7],
  ]) {
    const root = new T.Group(),
      mat = glow(armor ? 0x39daff : 0xbaff12)
    root.position.set(x, y + 0.9, z)
    if (armor)
      box(root, mat, 0, 0, 0, 0.58, 0.58, 0.22).rotation.z = Math.PI / 4
    else {
      box(root, mat, 0, 0, 0, 0.72, 0.24, 0.24)
      box(root, mat, 0, 0, 0, 0.24, 0.72, 0.24)
    }
    const ring = new T.Mesh(new T.TorusGeometry(0.61, 0.03, 6, 30), mat)
    ring.rotation.x = Math.PI / 2
    ring.position.set(x, y + 0.04, z)
    scene.add(root, ring)
    items.push({ root, armor, y })
  }
  function resize() {
    camera.aspect = gunCam.aspect = innerWidth / innerHeight
    camera.fov = prefs.fov
    camera.updateProjectionMatrix()
    gunCam.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(2, prefs.quality))
    renderer.setSize(innerWidth, innerHeight)
    light.castShadow = prefs.quality >= 1
  }
  function spawn(p, index) {
    const locations = spawns.map(
      ([x, z]) => new V(x, Math.abs(x) === 16 ? 3.4 : 0, z),
    )
    const safety = (a) =>
      Math.min(
        ...players
          .filter((q) => q !== p && q.hp > 0)
          .map((q) => q.p.distanceTo(a)),
      )
    p.p.copy(
      index === undefined
        ? locations.sort((a, b) => safety(b) - safety(a))[0]
        : locations[index],
    )
    p.v.set(0, 0, 0)
    Object.assign(p, {
      hp: 100,
      armor: 25,
      ground: true,
      cool: p.human ? 0 : 1.2 + Math.random(),
      turn: 0,
      strafe: 1,
      walk: 0,
      roam: new V(),
    })
    if (p.human) {
      previous.copy(p.p)
      yaw = Math.atan2(p.p.x, p.p.z)
      pitch = 0
      gun = 0
      hurt = 0
    } else p.model.root.visible = true
  }
  function reset() {
    for (const { m } of [...fx, ...rockets]) scene.remove(m)
    fx.length = rockets.length = 0
    keys.clear()
    clock = accumulator = kick = hurt = hit = bob = until = 0
    message = ''
    feed = []
    over = false
    players = prefs.practice ? roster.slice(0, 1) : roster
    for (const p of roster) if (p.model) p.model.root.visible = !prefs.practice
    players.forEach((p, i) => {
      p.score = 0
      spawn(p, i)
    })
    for (const it of items) it.ready = 0
  }
  const ray = new T.Ray(),
    point = new V(),
    targetBox = new T.Box3()
  function trace(origin, dir, max, ignore, actors = true) {
    ray.set(origin, dir)
    let target = null,
      dist = max
    for (const b of solid)
      if (ray.intersectBox(b, point))
        dist = Math.min(dist, point.distanceTo(origin))
    if (actors)
      for (const p of players) {
        if (p === ignore || p.hp <= 0) continue
        targetBox.setFromCenterAndSize(center(p), new V(0.98, 1.84, 0.98))
        if (
          ray.intersectBox(targetBox, point) &&
          point.distanceTo(origin) < dist
        ) {
          dist = point.distanceTo(origin)
          target = p
        }
      }
    return { dist, target, end: origin.clone().addScaledVector(dir, dist) }
  }
  function clearPath(a, b) {
    const delta = b.clone().sub(a),
      len = delta.length()
    return trace(a, delta.normalize(), len, null, false).dist >= len - 0.001
  }
  function say(text, duration = 1) {
    message = text
    until = clock + duration
  }
  function damage(p, src, amount) {
    if (over || p.hp <= 0) return
    const absorb = Math.min(p.armor, Math.floor(amount * 0.6))
    p.armor -= absorb
    p.hp -= Math.ceil(amount) - absorb
    if (p.human) {
      hurt = 0.7
      sound(120, 0.18, 'sawtooth')
    }
    if (src.human && src !== p) {
      hit = 0.13
      sound(960, 0.1, 'sine', 0.42, 1380)
    }
    if (p.hp > 0) return
    if (p.model) p.model.root.visible = false
    p.respawn = clock + 1.6
    src.score += p === src ? -1 : 1
    feed.unshift({ text: src.name + '  ›  ' + p.name, t: clock + 3.2 })
    if (src.human && src !== p) say('+1   ' + p.name)
    if (src.score >= 15) over = true
  }
  function explode(pos, src, direct) {
    const dist = pos.distanceTo(me.p)
    sound(125, 0.4, 'sawtooth', 0.7 / (1 + dist * 0.23), 22)
    effect(pos, 0.68, 0xffbb33, 0.15)
    for (let i = 0; i < 10; i++)
      effect(
        pos
          .clone()
          .add(new V(random(), random(), random()).multiplyScalar(1.7)),
        0.16,
        0xff5b0a,
        0.12 + Math.random() * 0.22,
      )
    for (const p of players) {
      if (p.hp <= 0) continue
      const delta = center(p).sub(pos),
        d = delta.length()
      if (p !== direct && (d >= 4.5 || !clearPath(pos, center(p)))) continue
      const strength = p === direct ? 1 : 1 - d / 4.5
      delta.y += 0.45
      p.v.addScaledVector(delta.normalize(), strength * (p === src ? 17 : 11))
      p.ground = false
      damage(p, src, strength * (src === p ? 54 : 112))
    }
  }
  function fire(p, dir, pulse) {
    const start = eye(p)
    if (p.human) kick = 1
    const volume = 1 / (1 + p.p.distanceTo(me.p) * 0.22)
    if (pulse) {
      p.cool = p.human ? 0.115 : 0.32
      sound(720, 0.13, 'square', 0.18 * volume, 90)
      const { end, target } = trace(start, dir, 85, p)
      const muzzle = start.clone().addScaledVector(dir, 0.72)
      muzzle.y -= 0.24
      if (p.human)
        muzzle.addScaledVector(new V(Math.cos(yaw), 0, -Math.sin(yaw)), 0.23)
      const line = effect(
        muzzle.clone().lerp(end, 0.5),
        1,
        p.human ? 0x44efff : 0xff5f20,
        0.07,
        beam,
      )
      line.scale.set(0.026, 0.026, end.distanceTo(muzzle))
      line.lookAt(end)
      effect(end, 0.13, 0xffbb60, 0.095)
      if (target) damage(target, p, p.human ? 18 : 9)
    } else {
      p.cool = p.human ? 0.76 : 1.55
      sound(195, 0.28, 'sawtooth', 0.52 * volume, 32)
      const m = new T.Mesh(sphere, rocketMat)
      m.scale.setScalar(0.155)
      m.position.copy(start)
      scene.add(m)
      rockets.push({ m, dir, src: p, life: 3, trail: 0 })
    }
  }
  const rocketMat = glow(0xff6a00)
  function bot(p) {
    const { root, legs } = p.model
    const from = eye(p)
    const target = players
      .filter((q) => q !== p && q.hp > 0 && clearPath(from, center(q)))
      .sort((a, b) => a.p.distanceTo(p.p) - b.p.distanceTo(p.p))[0]
    if (clock > p.turn) {
      p.turn = clock + 1 + Math.random()
      p.strafe = random() > 0 ? 1 : -1
      p.roam.set(random() * 30, 0, random() * 30)
    }
    const dir = (target ? target.p : p.roam).clone().sub(p.p)
    dir.y = 0
    const d = dir.length()
    dir.normalize()
    root.rotation.y = Math.atan2(-dir.x, -dir.z)
    let jump = false
    if (target) {
      if (p.cool <= 0) {
        const pulse = d < 7 || Math.random() < 0.68
        const aim = center(target).addScaledVector(
          target.v,
          pulse ? 0 : Math.min(0.6, d / 30),
        )
        if (!pulse) aim.y -= 0.6
        aim
          .sub(from)
          .add(
            new V(random(), random(), random()).multiplyScalar(
              0.65 + d * 0.085,
            ),
          )
        fire(p, aim.normalize(), pulse)
      }
      dir
        .multiplyScalar(d < 6 ? -1 : d > 13 ? 1 : 0.15)
        .add(
          new V(
            Math.cos(root.rotation.y),
            0,
            -Math.sin(root.rotation.y),
          ).multiplyScalar(p.strafe * 0.8),
        )
      jump = Math.random() < 0.004
    } else jump = p.v.length() < 1
    move(p, dir.x, dir.z, jump, solid, 160)
    root.position.copy(p.p)
    p.walk += tick * Math.hypot(p.v.x, p.v.z) * 2.3
    legs[0].rotation.x = Math.sin(p.walk) * 0.46
    legs[1].rotation.x = -legs[0].rotation.x
  }
  function simulate() {
    previous.copy(me.p)
    clock += tick
    kick = Math.max(0, kick - tick * 6)
    hurt = Math.max(0, hurt - tick * 2)
    hit -= tick
    for (const p of players) {
      if (p.hp <= 0) {
        if (clock >= p.respawn) spawn(p)
        else continue
      }
      p.cool -= tick
      if (p.human) {
        const dx = +keys.has('KeyD') - keys.has('KeyA'),
          dz = +keys.has('KeyS') - keys.has('KeyW')
        const jump = keys.has('Space')
        if (jump && p.ground) sound(170, 0.12, 'triangle', 0.3, 390)
        move(
          p,
          dx * Math.cos(yaw) + dz * Math.sin(yaw),
          dz * Math.cos(yaw) - dx * Math.sin(yaw),
          jump,
          solid,
        )
        if (p.ground) bob += tick * Math.hypot(p.v.x, p.v.z) * 1.3
        if ((keys.has('fire') || keys.has('tap')) && p.cool <= 0)
          fire(
            p,
            new V(0, 0, -1).applyEuler(new T.Euler(pitch, yaw, 0, 'YXZ')),
            gun,
          )
        keys.delete('tap')
      } else bot(p)
      if (p.ground)
        for (const pad of pads)
          if (p.p.distanceTo(pad) < 1.5) {
            p.v.set(Math.sign(pad.x) * 6, 16, -Math.sign(pad.z) * 9)
            p.ground = false
            if (p.human) sound(120, 0.32, 'triangle', 0.55, 910)
          }
      for (const it of items) {
        const stat = it.armor ? 'armor' : 'hp'
        if (
          it.ready > clock ||
          p[stat] >= 100 ||
          it.root.position.distanceTo(center(p)) > 1.25
        )
          continue
        const n = Math.min(100 - p[stat], it.armor ? 50 : 35)
        p[stat] += n
        it.ready = clock + 9
        if (p.human) {
          say('+' + n + (it.armor ? ' БРОНЯ' : ' ЗДОРОВЬЕ'))
          sound(590, 0.22, 'sine', 0.4, 1200)
        }
      }
    }
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i],
        step = 30 * tick
      const { target, end, dist } = trace(r.m.position, r.dir, step, r.src)
      if (dist < step || (r.life -= tick) <= 0) {
        explode(end.addScaledVector(r.dir, -0.035), r.src, target)
        scene.remove(r.m)
        rockets.splice(i, 1)
      } else {
        r.m.position.copy(end)
        if (++r.trail % 2 === 0) effect(end.clone(), 0.09, 0xffaf21, 0.16)
      }
    }
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i]
      if ((f.life -= tick) <= 0) {
        scene.remove(f.m)
        fx.splice(i, 1)
      } else if (f.m.geometry === sphere) f.m.scale.multiplyScalar(0.95)
    }
  }
  function step(elapsed) {
    accumulator += elapsed
    while (accumulator >= tick && !over) {
      simulate()
      accumulator -= tick
    }
    const ranking = [...players].sort((a, b) => b.score - a.score)
    if (over) {
      finish(ranking)
      return
    }
    const alive = me.hp > 0
    for (const it of items) {
      it.root.visible = clock >= it.ready
      it.root.rotation.y = clock * 2
      it.root.position.y = it.y + 0.9 + 0.11 * Math.sin(clock * 3)
    }
    camera.position
      .lerpVectors(previous, me.p, accumulator / tick)
      .addScaledVector(up, cfg.eye)
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    if (!alive) camera.position.y -= 1
    renderer.clear()
    renderer.render(scene, camera)
    if (alive) {
      guns.forEach((obj, i) => (obj.visible = gun === i))
      const model = guns[gun]
      model.position.set(
        0.42 + Math.sin(bob) * 0.02,
        -0.53 + Math.cos(bob * 2) * 0.012,
        -1.32 + kick * 0.11,
      )
      model.rotation.set(0.025 + kick * 0.09, 0.14, 0)
      flash.intensity = kick ** 3 * 5
      renderer.clearDepth()
      renderer.render(view, gunCam)
    }
    $('speed').textContent =
      Math.round(Math.hypot(me.v.x, me.v.z) * cfg.scale) + ' UPS'
    $('hp').textContent = '✚ ' + Math.max(0, me.hp)
    $('armor').textContent = '⬟ ' + me.armor
    $('weapon').textContent = (gun ? '2  ИМПУЛЬС' : '1  РАКЕТНИЦА') + '   ∞'
    $('score').textContent = prefs.practice
      ? 'ТРЕНИРОВКА'
      : keys.has('Tab')
        ? ranking.map((p) => p.name + ' ' + p.score).join('   /   ')
        : 'ВЫ ' +
          me.score +
          '   /   ' +
          ranking.find((p) => !p.human).score +
          ' ' +
          ranking.find((p) => !p.human).name
    $('damage').style.opacity = hurt
    $('cross').classList.toggle('hit', hit > 0)
    $('notice').textContent = !alive
      ? 'ВОЗРОЖДЕНИЕ  ' + Math.ceil(me.respawn - clock)
      : clock < until
        ? message
        : ''
    feed = feed.filter((f) => f.t > clock).slice(0, 4)
    $('feed').textContent = feed.map((f) => f.text).join('\n')
  }
  function key(code, down) {
    if (!down) {
      keys.delete(code)
      return
    }
    if (code === 'fire') keys.add('tap')
    if (code === 'swap') gun = 1 - gun
    else if (code === 'Digit1' || code === 'Digit2')
      gun = Number(code.at(-1)) - 1
    else keys.add(code)
  }
  return {
    canvas,
    resize,
    step,
    reset,
    key,
    clear: () => keys.clear(),
    look(x, y) {
      yaw -= x * prefs.sens * 0.00028
      pitch = T.MathUtils.clamp(pitch - y * prefs.sens * 0.00028, -1.55, 1.55)
    },
  }
}
