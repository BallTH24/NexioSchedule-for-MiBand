/**
 * Sync shared runtime and locale files from `src/common/` to `watch-round/src/common/`.
 * Keeps watch-pro and watch-round (Watch S4) behavior & translations identical.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SRC = path.join(ROOT, 'src/common')
const DST = path.join(ROOT, 'watch-round/src/common')

const SHARED_FILES = [
  'i18n.js',
  'locales/en.js',
  'locales/th.js',
  'export_file.js',
  'schedule.js',
  'util.js',
  'sync.js'
]

for (const rel of SHARED_FILES) {
  const from = path.join(SRC, rel)
  const to = path.join(DST, rel)
  fs.mkdirSync(path.dirname(to), { recursive: true })
  fs.copyFileSync(from, to)
  console.log(`synced: ${rel}`)
}
