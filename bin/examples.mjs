import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

// Only run this repository's fixed teaching fixtures. A user's case file is data
// and must never be a source of executable SQL.
const expected = {
  closing: [null, null, null, null, null, 5, 5],
  'last-value-window': [null, null, null, null, null, 5, 5],
  scan: [4, 11, 14, 23, 23, 6, 11],
  ranks: [1, 2, 2, 3, 4, 1, 2],
  intervals: [4, 14, 14, 9, 9, 6, 11],
  batches: [4, 14, 14, 19, 9, 6, 11],
  'last-value': [4, 7, 3, 9, 9, 6, 5],
  'value-window': [0, 3, -1, 5, null, 0, -1],
  offsets: [-1, 4, 7, 3, 9, -1, 6],
}

function sql(card) {
  const text = readFileSync(new URL('../demo/' + card + '.md', import.meta.url), 'utf8')
  const blocks = text.replaceAll('\r\n', '\n').split('```sql\n')
  assert.equal(blocks.length, 2, card)
  return blocks[1].split('\n```')[0]
}

export function checkExamples() {
  const db = new DatabaseSync(':memory:', { allowExtension: false })
  try {
    db.exec(sql('readings'))
    db.exec('PRAGMA query_only=ON')
    const checked = {}
    for (const [card, values] of Object.entries(expected)) {
      const rows = db.prepare(sql(card)).all()
      assert.deepEqual(rows.map(r => r.id), [1, 2, 3, 4, 5, 6, 7], card)
      checked[card] = rows.map(r => r.result)
      assert.deepEqual(checked[card], values, card)
    }
    return checked
  } finally {
    db.close()
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const [name, values] of Object.entries(checkExamples())) {
    console.log(name.padEnd(18), JSON.stringify(values))
  }
}
