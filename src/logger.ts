type Level = 'debug' | 'info' | 'warn' | 'error';

const order: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

function envLevel(): Level {
  const raw = (process.env.LOG_LEVEL ?? 'info').toLowerCase();
  return (raw in order ? raw : 'info') as Level;
}

function emit(level: Level, msg: string, meta?: unknown) {
  if (order[level] < order[envLevel()]) return;
  // MCP-servers communiceren over stdio — alle logs gaan naar stderr,
  // anders breek je het JSON-RPC-protocol.
  const line = meta !== undefined
    ? `[moneybird-mcp] ${level.toUpperCase()} ${msg} ${JSON.stringify(meta)}`
    : `[moneybird-mcp] ${level.toUpperCase()} ${msg}`;
  process.stderr.write(`${line}\n`);
}

export const log = {
  debug: (m: string, meta?: unknown) => emit('debug', m, meta),
  info: (m: string, meta?: unknown) => emit('info', m, meta),
  warn: (m: string, meta?: unknown) => emit('warn', m, meta),
  error: (m: string, meta?: unknown) => emit('error', m, meta),
};
