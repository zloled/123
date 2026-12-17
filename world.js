import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
const V = T.Vector3
export function box(parent, mat, x, y, z, w, h, d, r = 0) {
  const mesh = new T.Mesh(
    r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d),
    mat,
  )
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}
export const paint = (color) =>
  new T.MeshStandardMaterial({ color, roughness: 0.65, metalness: 0.2 })
export const glow = (color) => new T.MeshBasicMaterial({ color })
function surface(color, style) {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')
  g.fillStyle = color
  g.fillRect(0, 0, 512, 512)
  if (style === 'hazard') {
    g.fillStyle = '#242729'
    for (let i = -512; i < 512; i += 128) {
      g.beginPath()
      g.moveTo(i, 0)
      g.lineTo(i + 64, 0)
      g.lineTo(i + 576, 512)
      g.lineTo(i + 512, 512)
      g.fill()
    }
  }
  for (let i = 0; i < 3500; i++) {
    g.fillStyle = i % 2 ? '#ffffff0d' : '#100a050f'
    g.fillRect(
      Math.random() * 512,
      Math.random() * 512,
      Math.random() * 12,
      Math.random() ** 6 * 120,
    )
  }
  g.lineWidth = style === 'floor' ? 6 : 3
  g.strokeStyle = '#15120d77'
  g.strokeRect(0, 0, 512, 512)
  g.strokeStyle = '#fff9e449'
  g.strokeRect(4, 4, 504, 504)
  for (const x of [22, 490])
    for (const y of [22, 490, 256]) {
      g.fillStyle = '#0007'
      g.fillRect(x - 4, y - 4, 9, 9)
    }
  if (style === 'floor') {
    g.fillStyle = '#201c17aa'
    for (let i = 0; i < 12; i++) g.fillRect(180 + i * 13, 18, 8, 22)
  }
  const img = g.getImageData(0, 0, 512, 512)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 36
    for (let j = 0; j < 3; j++) img.data[i + j] += n
  }
  g.putImageData(img, 0, 0)
  return material(c)
}
function material(c) {
  const map = new T.CanvasTexture(c)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshStandardMaterial({ map })
}
function sign(text) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const g = c.getContext('2d')
  g.fillStyle = '#a34322'
  g.fillRect(0, 0, 512, 256)
  g.fillStyle = '#ffebc4'
  g.font = '900 195px sans-serif'
  g.textAlign = 'center'
  g.fillText(text, 256, 200)
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = '#32201935'
    g.fillRect(Math.random() * 512, Math.random() * 256, 2, Math.random() * 10)
  }
  return material(c)
}
// Bake repeated architecture into a handful of draw calls.
export function bake(group) {
  const buffers = new Map()
  for (const mesh of group.children) {
    const m = mesh.material
    if (!buffers.has(m)) buffers.set(m, [])
    mesh.updateMatrix()
    const g = mesh.geometry.index
      ? mesh.geometry.toNonIndexed()
      : mesh.geometry.clone()
    buffers.get(m).push(g.applyMatrix4(mesh.matrix))
    mesh.geometry.dispose()
  }
  group.clear()
  for (const [mat, parts] of buffers) {
    const mesh = new T.Mesh(mergeGeometries(parts), mat)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
}
export function arena(scene) {
  scene.background = new T.Color(0xffdbac)
  scene.fog = new T.FogExp2(0xffc28f, 0.016)
  const sky = new T.Mesh(
    new T.SphereGeometry(160, 32, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 dir;void main(){vec3 v=normalize(dir);float sun=pow(max(0.,dot(v,normalize(vec3(-.6,.65,-.45)))),40.);
    gl_FragColor=vec4(mix(vec3(1.,.73,.46),vec3(.21,.41,.58),smoothstep(.05,.85,v.y))+vec3(1.,.73,.45)*sun,1.);
    #include <colorspace_fragment>
    }`,
    }),
  )
  scene.add(sky)
  const light = new T.DirectionalLight(0xffe2b2, 3.2)
  light.position.set(-25, 38, -18)
  light.castShadow = true
  Object.assign(light.shadow.camera, {
    left: -33,
    right: 33,
    bottom: -33,
    top: 33,
    near: 0.1,
    far: 110,
  })
  light.shadow.mapSize.set(2048, 2048)
  light.shadow.normalBias = 0.025
  light.shadow.bias = -0.00015
  scene.add(light, new T.HemisphereLight(0xe4eeff, 0xd18c66, 1.8))
  const solid = [],
    pads = [],
    group = new T.Group()
  scene.add(group)
  const concrete = surface('#a89c87'),
    floor = surface('#736f68', 'floor'),
    steel = surface('#393b39', 'floor'),
    rust = surface('#ab4826'),
    stripe = surface('#e29d20', 'hazard'),
    lamp = glow(0xffe9ad),
    green = glow(0xd0ff00)
  function block(mat, x, y, z, w, h, d, collision = false, unit = 3) {
    const mesh = box(group, mat, x, y, z, w, h, d)
    const uv = mesh.geometry.attributes.uv
    if (unit)
      for (let i = 0; i < 24; i++)
        uv.setXY(
          i,
          (uv.getX(i) * (i < 8 ? d : w)) / unit,
          (uv.getY(i) * (i >= 8 && i < 16 ? d : h)) / unit,
        )
    if (collision)
      solid.push(
        new T.Box3().setFromCenterAndSize(mesh.position, new V(w, h, d)),
      )
    return mesh
  }
  block(floor, 0, -0.5, 0, 46, 1, 46, true)
  const rocks = [paint(0xa05d40), paint(0x864532)]
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2
    function wall(mat, x, y, z, w, h, d, col = false, unit) {
      const offset = new V(x, y, z).applyAxisAngle(new V(0, 1, 0), angle)
      const mesh = block(mat, ...offset, w, h, d, false, unit)
      mesh.rotation.y = angle
      if (col) solid.push(new T.Box3().setFromObject(mesh))
    }
    wall(concrete, 0, 4, -23.5, 48, 8, 1, true)
    wall(steel, 0, 11, -24, 48, 6, 1, true)
    wall(rust, 0, 2, -23, 46, 0.55, 0.09)
    wall(steel, 0, 0.4, -23, 46, 0.8, 0.25)
    wall(steel, 0, 7.8, -23, 47, 0.5, 1.1)
    wall(sign('0' + (i + 1)), 0, 5, -22.92, 7, 3.5, 0.1, false, 0)
    for (let k = -20; k <= 20; k += 8) {
      const h = 10 + Math.random() * 6
      wall(concrete, k, h / 2, -23.4, 1.8, h, 2, true)
      wall(steel, k, 4, -22.38, 1.15, 7, 0.16)
      wall(lamp, k, 6, -22.28, 0.2, 2, 0.1)
      wall(rust, k, h - 1, -23.4, 1.82, 1, 2.1)
      wall(steel, k, h + 2, -24, 0.15, 5, 0.15)
      for (let j = 0; j < 3; j++)
        wall(rust, k + 3 + j * 0.48, 8, -25, 0.38, h + 4, 0.4)
      for (let j = 0; j < 5; j++)
        wall(steel, k + 4, 3 + j * 0.32, -22.93, 3, 0.18, 0.18)
    }
    for (let j = 0; j < 40; j++) {
      const h = 14 + Math.random() * 25
      const rock = new T.Mesh(
        new T.CylinderGeometry(0.3 + Math.random() * 3, 6, h, 6),
        rocks[j % 2],
      )
      rock.position.set(
        Math.random() * 110 - 55,
        h * 0.4,
        -35 - Math.random() * 35,
      )
      rock.position.applyAxisAngle(new V(0, 1, 0), angle)
      rock.rotation.z = Math.random() * 0.2
      group.add(rock)
    }
    for (let j = 0; j < 2; j++) {
      const curve = new T.CatmullRomCurve3(
        [-20, 0, 20].map((x) =>
          new V(x, x ? 14 + j : 9 + j, -22 + j).applyAxisAngle(
            new V(0, 1, 0),
            angle,
          ),
        ),
      )
      group.add(new T.Mesh(new T.TubeGeometry(curve, 24, 0.045, 5), steel))
    }
  }
  for (const s of [-1, 1]) {
    // Side galleries, supports, and low cover
    block(floor, 18 * s, 3.15, 0, 10, 0.5, 26, true)
    block(stripe, 12.99 * s, 3.15, 0, 0.05, 0.38, 26)
    for (const z of [-10, 10]) {
      block(concrete, 17 * s, 1.5, z, 3, 3, 3, true)
      block(steel, 17 * s, 0.38, z, 3.1, 0.76, 3.1)
      block(rust, 17 * s, 4, z, 3, 1.2, 3, true)
    }
    for (const t of [-1, 1]) {
      const x = 8 * s,
        z = 7 * t
      block(concrete, x, 2.6, z, 3.5, 5.2, 4, true)
      block(rust, x, 3.65, z, 3.55, 2, 4.05)
      block(steel, x, 0.46, z, 3.6, 0.92, 4.1)
      block(steel, x, 5.2, z, 3.7, 0.3, 4.2, true)
      block(lamp, x, 4.25, z - 2.04 * t, 2.5, 0.16, 0.05)
      block(steel, x, 4, z - 2.04 * t, 2.7, 0.14, 0.05)
      block(floor, x + 3.26 * s, 0.65, z, 3, 1.3, 3, true)
      block(stripe, x + 3.26 * s, 1, z, 3.02, 0.35, 3.02)
      block(steel, 11 * s, 0.01, 15 * t, 2.7, 0.02, 2.7)
      pads.push(new V(11 * s, 0, 15 * t))
      for (let j = -1; j < 2; j++)
        block(green, 11 * s, 0.03, 15 * t + j * 0.63, 1.9, 0.04, 0.28)
      block(steel, 5 * s, 0.65, 16 * t, 4, 1.3, 2, true)
      block(stripe, 5 * s, 1, 16 * t, 4.01, 0.35, 2.01)
    }
    for (let j = -5; j <= 5; j++)
      block(stripe, 4 * s, 0.007, j * 2.7, 0.18, 0.01, 1.8)
  }
  bake(group)
  return { solid, pads, light }
}
