import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const metadataPath = require.resolve('stockfish/package.json')
const { version, buildVersion } = JSON.parse(await readFile(metadataPath, 'utf8'))
const packageDirectory = dirname(metadataPath)
const output = new URL(`../public/engine/stockfish-${version}/`, import.meta.url)
const engine = `stockfish-${buildVersion}-lite-single`
const release = `https://github.com/nmrugg/stockfish.js/releases/tag/v${version}`
const source = `https://github.com/nmrugg/stockfish.js/archive/refs/tags/v${version}.tar.gz`

await mkdir(output, { recursive: true })
await Promise.all([
  copyFile(join(packageDirectory, 'bin', `${engine}.js`), new URL('stockfish.js', output)),
  copyFile(join(packageDirectory, 'bin', `${engine}.wasm`), new URL('stockfish.wasm', output)),
  copyFile(join(packageDirectory, 'Copying.txt'), new URL('LICENSE.txt', output)),
  writeFile(new URL('SOURCE.txt', output), [
    `Stockfish.js ${version} (Lite, single-threaded WebAssembly)`,
    'GNU General Public License version 3. See LICENSE.txt.',
    `Release: ${release}`,
    `Corresponding source and build scripts: ${source}`,
    '',
  ].join('\n')),
])
