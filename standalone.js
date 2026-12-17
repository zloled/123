// Bundle local assets so the arena can run offline via file://.
import { readFileSync, writeFileSync } from 'node:fs'
const read = (path) => readFileSync('dist' + path, 'utf8')
const asset = (path) => {
  const ext = path.split('.').at(-1)
  const type = ext === 'png' ? 'image/png' : 'font/' + ext
  return (
    'data:' + type + ';base64,' + readFileSync('dist' + path).toString('base64')
  )
}
const html = read('/index.html')
  .replace(
    /<script type="module" crossorigin src="([^"]+)"><\/script>/,
    (_, path) =>
      '<script type="module">' +
      read(path).replaceAll('</script', '<\\/script') +
      '</script>',
  )
  .replace(
    /<link rel="stylesheet" crossorigin href="([^"]+)">/,
    (_, path) =>
      '<style>' +
      read(path).replace(
        /url\(["']?(\/[^"')]+)["']?\)/g,
        (_, src) => 'url(' + asset(src) + ')',
      ) +
      '</style>',
  )
if (
  !html.includes('data:image/png') ||
  !html.includes('data:font/woff2') ||
  !html.includes('WebGL')
)
  throw Error('Missing inline assets')
writeFileSync(
  'dist/Riftcore.html',
  html.replace(
    '</body>',
    () =>
      '<template id="licenses">' +
      read('/licenses.txt').replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
      '</template></body>',
  ),
)
