import { Worker } from 'node:worker_threads';
import { randomUUID } from 'node:crypto';
export class AgentTeam {
  constructor(provider = {}) {
    this.separateAgents = true;
    this.agents = new Map();
    for (const role of ['Triage', 'Specialist', 'Reviewer']) {
      const worker = new Worker(
        new URL('./agent-worker.mjs', import.meta.url),
        { workerData: { role, provider }, execArgv: [] },
      );
      const pending = new Map();
      const agent = { worker, pending, failed: null };
      worker.on('message', (message) => {
        const request = pending.get(message.id);
        if (!request) return;
        pending.delete(message.id);
        message.error
          ? request.reject(
              Object.assign(new Error(message.error), {
                status: message.status || 503,
              }),
            )
          : request.resolve(message.result);
      });
      const rejectAll = (error) => {
        error.status = 503;
        agent.failed = error;
        for (const request of pending.values()) request.reject(error);
        pending.clear();
      };
      worker.on('error', rejectAll);
      worker.on('exit', (code) =>
        rejectAll(new Error(`Agent ${role} exited (${code})`)),
      );
      this.agents.set(role, agent);
    }
  }
  turn(role, input) {
    const agent = this.agents.get(role);
    if (!agent) throw new Error('Unknown agent role');
    if (agent.failed) return Promise.reject(agent.failed);
    const id = randomUUID();
    return new Promise((resolve, reject) => {
      agent.pending.set(id, { resolve, reject });
      agent.worker.postMessage({ id, input });
    });
  }
  async close() {
    await Promise.all(
      [...this.agents.values()].map((a) => a.worker.terminate()),
    );
  }
}
