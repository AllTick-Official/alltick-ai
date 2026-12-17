import { randomUUID } from 'node:crypto'
import { missingCredential } from './client.js'
import { credential, sanitize } from './redaction.js'
import { resolveSymbol } from './routing.js'
import { spec } from './spec.js'
export function stream(symbols: string[], channel: 'trade' | 'depth' = 'trade', seconds = 5, maxEvents = 10) {
  const key = credential(),
    list = symbols.map(resolveSymbol),
    cmd = spec.ws.commands
  if (
    !list.length ||
    list.length > spec.limits.symbols ||
    list.some((i) => i.ws !== list[0].ws) ||
    !['trade', 'depth'].includes(channel) ||
    !Number.isInteger(seconds) ||
    seconds < 1 ||
    seconds > spec.limits.streamSeconds ||
    !Number.isInteger(maxEvents) ||
    maxEvents < 1 ||
    maxEvents > spec.limits.maxEvents
  )
    throw new Error('invalid_stream')
  const source = spec.origin.replace('https:', 'wss:') + '/' + list[0].ws
  if (!key) return Promise.resolve(missingCredential(source))
  return new Promise((resolve) => {
    const socket = new WebSocket(source + '?token=' + encodeURIComponent(key))
    const events: unknown[] = []
    let heartbeat: NodeJS.Timeout | undefined,
      finished = false,
      subscribed = false,
      seq = 0
    function finish(error?: string) {
      if (finished) return
      finished = true
      clearTimeout(timer)
      clearInterval(heartbeat)
      socket.close()
      resolve({
        readOnly: true,
        source,
        fetchedAt: new Date().toISOString(),
        traceId: null,
        subscribed,
        events,
        error,
      })
    }
    const timer = setTimeout(() => finish(subscribed ? undefined : 'subscription_timeout'), seconds * 1000)
    function send(cmd_id: number, data: object) {
      if (socket.readyState === WebSocket.OPEN)
        socket.send(JSON.stringify({ cmd_id, seq_id: ++seq, trace: randomUUID(), data }))
    }
    socket.onopen = () => {
      if (finished) return
      heartbeat = setInterval(() => send(cmd.heartbeat, {}), spec.ws.heartbeatSeconds * 1000)
      send(cmd[channel], {
        symbol_list: list.map(({ code }) => (channel === 'depth' ? { code, depth_level: 5 } : { code })),
      })
    }
    socket.onmessage = ({ data }) => {
      if (finished) return
      try {
        const msg = JSON.parse(data)
        if (msg.cmd_id === cmd[channel === 'trade' ? 'tradeAck' : 'depthAck']) {
          if (msg.ret !== 200) return finish('subscription_rejected')
          subscribed = true
        }
        if (msg.cmd_id === cmd[channel === 'trade' ? 'tradePush' : 'depthPush'] && msg.data) {
          subscribed = true
          events.push(sanitize(msg.data))
          if (events.length >= maxEvents) finish()
        }
      } catch {
        finish('invalid_message')
      }
    }
    socket.onerror = () => finish('socket_error')
    socket.onclose = () => finish('socket_closed')
  })
}
