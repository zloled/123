import './style.css'
import { createGame } from './game.js'

const $ = (id) => document.getElementById(id)
const paths = {
  settings:
    '<circle cx="12" cy="12" r="3"/><path d="M10 2h4l.7 2.6 2.4 1.3 2.6-.6 2 3.4-1.9 2V13l1.9 2-2 3.6-2.7-.7-2.3 1.4L14 22h-4l-.7-2.7L7 18l-2.7.7-2-3.6 1.9-2V10.7l-1.9-2 2-3.4 2.6.6 2.4-1.3Z"/>',
  keys: '<rect x="1" y="5" width="22" height="14" rx="2"/><path d="M5 9h.1M9.6 9h.1M14.4 9h.1M19 9h.1M5 12h.1M9.6 12h.1M14.4 12h.1M19 12h.1M8 15.5h8"/>',
  screen: '<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  audio: '<path d="M3 9h4l5-4v14l-5-4H3Z"/>',
}
const icon = (path) => '<svg viewBox="0 0 24 24">' + path + '</svg>'
for (const id of ['keys', 'settings', 'screen'])
  ($(id).querySelector('span') || $(id)).insertAdjacentHTML(
    'afterbegin',
    icon(paths[id]),
  )
$('screen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    $('error').textContent = 'Полный экран недоступен. Попробуй F11.'
  }
}
const standard = document.querySelector('.info').innerHTML
const prefs = {
  practice: 0,
  sens: 8,
  fov: 80,
  vol: 45,
  quality: 1,
  muted: false,
  ...JSON.parse(localStorage.getItem('rift-v1') || '{}'),
}
let game,
  ctx,
  playing = false,
  match = false
function update() {
  localStorage.setItem('rift-v1', JSON.stringify(prefs))
  document.querySelector('.info').innerHTML = prefs.practice
    ? 'ТРЕНИРОВКА<i></i>БЕЗ БОТОВ'
    : standard
  const silent = prefs.muted || !prefs.vol
  $('audio').innerHTML = icon(
    paths.audio +
      (silent
        ? '<path d="m16 9 6 6m0-6-6 6"/>'
        : '<path d="M15.5 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14"/>'),
  )
  $('audio').title = silent ? 'Включить звук' : 'Выключить звук'
  game?.resize()
}
for (const id of ['sens', 'fov', 'vol', 'quality', 'practice']) {
  const el = $(id),
    out = el.parentElement.querySelector('output')
  el.value = prefs[id]
  const show = () => {
    if (out) out.value = el.value + ({ vol: '%', fov: '°' }[id] || '')
  }
  show()
  el.oninput = () => {
    prefs[id] = +el.value
    if (id === 'vol') prefs.muted = false
    show()
    update()
  }
}
update()
function sound(
  freq,
  duration = 0.08,
  type = 'sine',
  intensity = 0.24,
  end = freq * 0.25,
) {
  if (!ctx || prefs.muted || !prefs.vol) return
  const osc = ctx.createOscillator(),
    gain = ctx.createGain(),
    t = ctx.currentTime
  osc.type = type
  osc.frequency.value = freq
  osc.frequency.exponentialRampToValueAtTime(end, t + duration)
  gain.gain.value = prefs.vol * 0.01 * intensity
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  osc.connect(gain).connect(ctx.destination)
  osc.start()
  osc.stop(t + duration)
}
document.addEventListener(
  'click',
  () => {
    ctx ??= new AudioContext()
    ctx.resume()
    sound(750, 0.07, 'triangle')
  },
  true,
)
$('audio').onclick = () => {
  prefs.muted = !prefs.muted
  if (!prefs.vol) {
    prefs.vol = 45
    $('vol').value = 45
    $('vol').oninput()
  }
  update()
}
function modal(id) {
  $('practice').disabled = match
  for (const el of document.querySelectorAll('article'))
    el.hidden = el.id !== id
  $('panel').showModal()
}
$('settings').onclick = () => modal('options')
$('keys').onclick = () => modal('controls')
$('close').onclick = $('done').onclick = () => $('panel').close()
function menu() {
  playing = false
  game?.clear()
  if (document.pointerLockElement) document.exitPointerLock()
  $('menu').hidden = false
  $('hud').hidden = true
  $('quit').hidden = !match
  $('play').querySelector('em').textContent = match ? 'ПРОДОЛЖИТЬ' : 'ИГРАТЬ'
}
function finish(ranking) {
  match = false
  menu()
  $('results').querySelector('h2').textContent = ranking[0].human
    ? 'ПОБЕДА'
    : 'МАТЧ ОКОНЧЕН'
  $('results').querySelector('div').innerHTML = ranking
    .map((p) => '<p>' + p.name + '<kbd>' + p.score + '</kbd></p>')
    .join('')
  modal('results')
}
$('quit').onclick = () => {
  match = false
  menu()
}
$('play').onclick = () => {
  $('error').textContent = ''
  try {
    game ??= createGame(prefs, sound, finish)
    if (!match) game.reset()
    match = playing = true
    $('menu').hidden = true
    $('hud').hidden = false
    game.resize()
    game.canvas.requestPointerLock()?.catch(() => {})
  } catch (e) {
    menu()
    $('error').textContent =
      'Не удалось запустить игру. Проверь поддержку WebGL 2.'
    console.error(e)
  }
}
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && playing) menu()
})
window.onblur = () => {
  if (playing) menu()
}
window.onresize = () => game?.resize()
window.onkeydown = (e) => {
  if (!playing || e.repeat) return
  if (e.code === 'Escape') {
    menu()
    return
  }
  e.preventDefault()
  game.key(e.code, true)
}
window.onkeyup = (e) => {
  if (playing) game.key(e.code, false)
}
window.onmousemove = (e) => {
  if (playing) game.look(e.movementX, e.movementY)
}
window.onmousedown = (e) => {
  if (playing && !e.button) {
    game.key('fire', true)
    if (!document.pointerLockElement)
      game.canvas.requestPointerLock()?.catch(() => {})
  }
}
window.onmouseup = (e) => {
  if (playing && !e.button) game.key('fire', false)
}
window.onwheel = () => {
  if (playing) game.key('swap', true)
}
let prev = 0
function frame(t) {
  if (playing) game.step(Math.min((t - prev) / 1000, 0.08))
  prev = t
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
