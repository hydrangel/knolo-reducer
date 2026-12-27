import { join } from 'node:path'
import { readFile } from 'node:fs/promises'
import { boxPolicy } from '@knolo/box'
import { mountKnowledgeImageV5 } from '@knolo/core'
import { writeJson } from './proof.mjs'
import { searchViaMcp } from './wire.mjs'
import { sourceMap } from './experiment.mjs'

// Mount the exported copy from disk. No publisher directory, installation,
// registry, user config, model or source pages are needed.
export async function replayExport(root, directory, pin, checks) {
  const path = join(directory, 'files.v5')
  const policyPath = join(root, 'policy.json')
  const configPath = join(root, 'knolo-mcp.json')
  const agentId = 'box'
  await writeJson(policyPath, boxPolicy())
  await writeJson(configPath, {
    agentId, grokHome: root, auditDir: join(root, 'audit'),
    mounts: [{
      path, id: 'files', agents: [agentId], policyPath, principal: 'box:reader',
      sha256: pin.sha256, stateRoot: pin.stateRoot,
    }],
  })
  const sources = sourceMap(mountKnowledgeImageV5(await readFile(path)))
  const outputs = await searchViaMcp({ config: { grokHome: root }, configPath }, checks)
  return { sources, stateRoot: pin.stateRoot, outputs }
}
