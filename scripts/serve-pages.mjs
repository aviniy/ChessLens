import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const output = fileURLToPath(new URL('../dist/', import.meta.url))
const prefix = '/ChessLens/'
const port = Number(process.env.CHESSLENS_TEST_PORT ?? 4183)
const mimeTypes = {
  '.css': 'text/css',
  '.gz': 'application/gzip',
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.md': 'text/plain',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain',
  '.tsv': 'text/tab-separated-values',
  '.wasm': 'application/wasm',
}

createServer(async (request, response) => {
  try {
    const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname)
    if (!path.startsWith(prefix)) throw new Error('Outside the Pages project.')
    const relative = path.slice(prefix.length)
    const file = resolve(output, path.endsWith('/') ? `${relative}index.html` : relative)
    if (!file.startsWith(resolve(output) + sep)) throw new Error('Outside the build directory.')
    const meta = await stat(file)
    if (!meta.isFile()) throw new Error('Missing asset.')
    response.writeHead(200, {
      'Content-Type': mimeTypes[extname(file)] ?? 'application/octet-stream',
      'Content-Length': meta.size,
    })
    if (request.method === 'HEAD') response.end()
    else createReadStream(file).pipe(response)
  } catch {
    response.writeHead(404).end()
  }
}).listen(port, '127.0.0.1')
