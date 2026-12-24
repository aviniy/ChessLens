import { copyFile, mkdir } from 'node:fs/promises'

const output = new URL('../dist/licenses/', import.meta.url)
await mkdir(output, { recursive: true })
await Promise.all([
  copyFile(new URL('../LICENSE', import.meta.url), new URL('LICENSE.txt', output)),
  copyFile(new URL('../THIRD-PARTY-NOTICES.md', import.meta.url), new URL('THIRD-PARTY-NOTICES.md', output)),
])
