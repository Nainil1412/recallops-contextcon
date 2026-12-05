import { runbooks } from './fixtures.mjs';
export class LocalModel {
  constructor({
    url = process.env.RECALLOPS_LOCAL_URL || 'http://127.0.0.1:4318',
    token = process.env.RECALLOPS_LOCAL_TOKEN,
    fetcher = fetch,
  } = {}) {
    const parsed = new URL(url);
    if (
      parsed.protocol !== 'http:' ||
      !['127.0.0.1', 'localhost', '[::1]'].includes(parsed.hostname)
    )
      throw new Error('Local inference must use a loopback endpoint');
    if (!token || token.length < 32)
      throw new Error('Local inference token is required');
    this.url = url;
    this.token = token;
    this.fetcher = fetcher;
  }
  async turn(role, input) {
    const properties =
      role === 'Triage'
        ? {
            issue: {
              type: 'string',
              enum: [
                'webhook',
                'invite',
                'invoice',
                'upload',
                'timezone',
                'stock',
                'unknown',
              ],
            },
          }
        : role === 'Specialist'
          ? {
              source: {
                anyOf: [
                  {
                    type: 'string',
                    enum: [
                      ...new Set(
                        input.context.memory
                          ? [input.context.memory.source]
                          : (input.context.runbooks || []).map((b) => b.id),
                      ),
                    ],
                  },
                  { type: 'null' },
                ],
              },
              }
          : {
              approved: { type: 'boolean' },
              };
    const schema = {
      type: 'object',
      properties,
      required: Object.keys(properties),
      additionalProperties: false,
    };
    const promptInput =
      role === 'Triage'
        ? {
            ...input,
            catalog: runbooks.map(({ id, issue, title }) => ({
              id,
              issue,
              title,
            })),
          }
        : input;
    const response = await this.fetcher(`${this.url}/turn`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.token}`,
      },
      body: JSON.stringify({ role, input: promptInput, schema }),
      signal: AbortSignal.timeout(120000),
    });
    if (!response.ok)
      throw new Error(
        `Local inference failed (${response.status}); no rule fallback was used`,
      );
    const result = await response.json();
    if (
      !result.value ||
      !Number.isInteger(result.usage?.input_tokens) ||
      !Number.isInteger(result.usage?.output_tokens) || result.usage.input_tokens<0 || result.usage.output_tokens<0
    )
      throw new Error('Local model response lacks measured usage');
    if (role === 'Specialist') {
      const source =
        input.context.memory?.source === result.value.source
          ? input.context.memory
          : (input.context.runbooks || []).find(
              (b) => b.id === result.value.source,
            );
      result.value = {
        ...result.value,
        source: source?.source || source?.id || null,
        steps: source?.steps || [],
      };
    }
    return result;
  }
}
