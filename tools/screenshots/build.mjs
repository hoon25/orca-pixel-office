// Builds a browser-runnable copy of the panel in ./site from a checkout: strips types, adds a mock `orca`.
import { stripTypeScriptTypes } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync, readdirSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'
const [repo, out] = process.argv.slice(2)
mkdirSync(join(out, 'src'), { recursive: true })
for (const file of readdirSync(join(repo, 'src')).filter((f) => f.endsWith('.ts'))) {
  let js = stripTypeScriptTypes(readFileSync(join(repo, 'src', file), 'utf8'), { mode: 'strip' })
  js = js.replace(/from '(\.\/[a-z-]+)'/g, "from '$1.js'")
  writeFileSync(join(out, 'src', file.replace(/\.ts$/, '.js')), js)
}
let html = readFileSync(join(repo, 'panel.html'), 'utf8')
html = html.replace('<script type="module" src="src/panel.ts"></script>', '<script src="mock.js"></script>\n    <script type="module" src="src/panel.js"></script>')
writeFileSync(join(out, 'panel.html'), html)
for (const f of ['mock.js', 'data.js', 'avatars.js', 'stage.html', 'icon.html']) copyFileSync(join(import.meta.dirname, f), join(out, f))
// Office (New)'s fonts, which panel.html loads from the plugin's own files.
mkdirSync(join(out, 'assets', 'fonts'), { recursive: true })
for (const f of readdirSync(join(repo, 'assets', 'fonts'))) copyFileSync(join(repo, 'assets', 'fonts', f), join(out, 'assets', 'fonts', f))
