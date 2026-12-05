import { randomUUID } from 'node:crypto';

export class Meko {
  constructor({
    url = process.env.MEKO_MCP_URL || 'https://mcp.mekodata.ai/mcp',
    key = process.env.MEKO_API_KEY,
    datapack = process.env.MEKO_DATAPACK_ID,
    fetcher = fetch,
  } = {}) {
    if (!key || !datapack)
      throw new Error(
        'Live mode requires MEKO_API_KEY and MEKO_DATAPACK_ID in .env',
      );
    this.url = url;
    this.key = key;
    this.datapack = datapack;
    this.fetcher = fetcher;
  }
  async request(method, params, notification = false) {
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      Authorization: `Bearer ${this.key}`,
      'User-Agent': 'RecallOps/0.1',
    };
    if (this.session) headers['Mcp-Session-Id'] = this.session;
    if (this.protocol) headers['MCP-Protocol-Version'] = this.protocol;
    const id = randomUUID();
    const request = {
      method: 'POST',
      headers,
      body: JSON.stringify({
        jsonrpc: '2.0',
        ...(notification ? {} : { id }),
        method,
        params,
      }),
      signal: AbortSignal.timeout(45000),
    };
    let response;
    for(let attempt=0;attempt<3;attempt++){
      try{response=await this.fetcher(this.url,request);break;}
      catch(error){
        // A connection timeout occurs before an HTTP request is sent. Never
        // replay a mutation after a socket error, response timeout or HTTP error.
        if(error.cause?.code!=='UND_ERR_CONNECT_TIMEOUT'||attempt===2)throw error;
      }
    }
    if (!response.ok)
      throw new Error(
        `Meko HTTP ${response.status} for ${method}; check credentials, grants and quotas`,
      );
    this.session = response.headers.get('mcp-session-id') || this.session;
    if (notification || response.status === 202 || response.status === 204)
      return;
    let payload;
    if (response.headers.get('content-type')?.includes('text/event-stream')) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      try {
        while (true) {
          const { value, done } = await reader.read();
          buffer += decoder.decode(value, { stream: !done });
          buffer = buffer.replaceAll('\r\n', '\n');
          let end;
          while ((end = buffer.indexOf('\n\n')) >= 0) {
            const frame = buffer.slice(0, end);
            buffer = buffer.slice(end + 2);
            const data = frame
              .split('\n')
              .filter((l) => l.startsWith('data:'))
              .map((l) => l.slice(5).trimStart())
              .join('\n');
            if (!data) continue;
            const item = JSON.parse(data);
            if (item.id === id) {
              payload = item;
              break;
            }
          }
          if (payload || done) break;
        }
      } finally {
        await reader.cancel();
      }
    } else payload = await response.json();
    if (!payload || payload.id !== id)
      throw new Error('Meko returned no matching JSON-RPC response');
    if (payload.error)
      throw new Error(
        `Meko RPC ${payload.error.code}: ${payload.error.message}`,
      );
    return payload.result;
  }
  async connect() {
    const init = await this.request('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'recallops', version: '0.1.0' },
    });
    this.protocol = init.protocolVersion;
    await this.request('notifications/initialized', {}, true);
    const result = await this.request('tools/list', {});
    this.tools = new Map(result.tools.map((t) => [t.name, t]));
    for (const name of [
      'context_search',
      'memory_add',
      'conversation_create',
      'conversation_add_message',
      'artifact_put',
    ])
      if (!this.tools.has(name))
        throw new Error(`Required Meko tool unavailable: ${name}`);
    return { server: init.serverInfo, tools: [...this.tools.keys()] };
  }
  async call(name, args) {
    args = { ...args };
    if (args.metadata && typeof args.metadata === 'object')
      args.metadata = JSON.stringify(args.metadata);
    const schema = this.tools?.get(name)?.inputSchema;
    if (schema)
      for (const key of schema.required || [])
        if (!(key in { datapack_id: this.datapack, ...args }))
          throw new Error(`Meko ${name} requires ${key}`);
    const result = await this.request('tools/call', {
      name,
      arguments: { datapack_id: this.datapack, ...args },
    });
    if (result.isError)
      throw new Error(`Meko ${name} failed; inspect the portal trace`);
    let data = result.structuredContent;
    if (!data) {
      const value = (result.content || [])
        .filter((x) => x.type === 'text')
        .map((x) => x.text)
        .join('\n');
      try {
        data = JSON.parse(value);
      } catch {
        data = { text: value };
      }
    }
    for (let i = 0; i < 4 && typeof data?.result === 'string'; i++) {
      try {
        data = JSON.parse(data.result);
      } catch {
        break;
      }
    }
    if (data?.error || data?.detail?.error)
      throw new Error(`Meko ${name} reported a source error`);
    if (name === 'context_search' || name === 'memory_search') {
      const failed = (value) =>
        value &&
        typeof value === 'object' &&
        !Array.isArray(value) &&
        (value.error ||
          ['error', 'failed', 'unavailable'].includes(value.status));
      if (
        failed(data) ||
        Object.values(data?.results || {}).some(failed) ||
        Object.values(data?.source_status || {}).some(
          (value) =>
            failed(value) || ['error', 'failed', 'unavailable'].includes(value),
        )
      )
        throw new Error(`Meko ${name} reported a source error`);
    }
    return data;
  }
}
