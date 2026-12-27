import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inScratch } from '../lib/experiment.mjs'
import { replayExport } from '../lib/mount.mjs'

const query = process.argv.slice(2).join(' ').trim()
if (!query) throw new Error('Supply a search query such as "duplicate minute"')
const base = fileURLToPath(new URL('../proof/', import.meta.url))
const pins = JSON.parse(await readFile(join(base, 'pins.json'), 'utf8'))
const pin = pins.find(x => x.mask === 15)
await inScratch(async root => {
  const session = await replayExport(root, join(base, '15'), pin, [{ query, limit: 3 }])
  const [result] = session.outputs
  console.log('Search mode · ' + result.receipts[0].match)
  for (const [i, hit] of result.hits.entries()) {
    console.log('\n' + (i + 1) + '. ' + session.sources.get(hit.objectId) + '\n' + hit.excerpt)
  }
})
