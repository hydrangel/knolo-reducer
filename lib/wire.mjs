import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

const server = fileURLToPath(new URL('../bin/knolo-mcp.mjs', import.meta.resolve('@knolo/mcp')))

// One request at a time over the published stdio executable. Never connect to
// a running host or inherit its config, agent home or registry credentials.
export function childEnv(home) {
  const env = { HOME: home, USERPROFILE: home, NO_COLOR: '1' }
  for (const key of ['SystemRoot', 'WINDIR', 'TMP', 'TEMP', 'TMPDIR']) {
    if (process.env[key]) env[key] = process.env[key]
  }
  return env
}

export async function searchViaMcp(ctx, checks) {
  const cwd = ctx.config.grokHome
  const child = spawn(process.execPath, [server, '--config', ctx.configPath], {
    cwd, env: childEnv(cwd), stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true,
  })
  const closed = once(child, 'close').catch(() => [])
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity })
  let diagnostics = ''
  child.stderr.on('data', data => { diagnostics = (diagnostics + data).slice(-1000) })
  let serial = 0
  let pending
  let stopped
  function fail(error) {
    stopped = error
    pending?.reject(error)
  }
  child.on('error', fail)
  child.stdin.on('error', fail)
  child.on('close', code => fail(new Error('MCP exited (' + code + ') ' + diagnostics)))
  lines.on('line', line => {
    try {
      const response = JSON.parse(line)
      if (response.id === undefined) return
      if (!pending || response.id !== pending.id) throw new Error('Unexpected MCP response ID')
      if (response.error) throw new Error(response.error.message)
      pending.resolve(response.result)
    } catch (error) {
      fail(error)
    }
  })
  function send(message) {
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n')
  }
  async function call(method, params) {
    if (stopped) throw stopped
    const id = ++serial
    const timer = setTimeout(() => fail(new Error('MCP timed out on ' + method)), 20000)
    try {
      return await new Promise((resolve, reject) => {
        pending = { id, resolve, reject }
        send({ id, method, params })
      })
    } finally {
      clearTimeout(timer)
      pending = undefined
    }
  }
  try {
    await call('initialize', {
      protocolVersion: '2025-03-26', capabilities: {},
      clientInfo: { name: 'knolo-reducer', version: '1.0.0' },
    })
    send({ method: 'notifications/initialized' })
    const results = []
    for (const { query, limit } of checks) {
      const reply = await call('tools/call', { name: 'knolo_search', arguments: { query, limit } })
      if (reply.isError) throw new Error('knolo_search failed. Check the case and mount.')
      const result = reply.structuredContent ?? JSON.parse(reply.content.find(c => c.type === 'text').text)
      results.push(result)
    }
    return results
  } finally {
    lines.close()
    child.stdin.end()
    const timer = setTimeout(() => child.kill(), 1500)
    try {
      await closed
    } finally {
      clearTimeout(timer)
    }
  }
}
