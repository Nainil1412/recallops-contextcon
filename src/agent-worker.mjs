import { parentPort, workerData, threadId } from 'node:worker_threads';
import { LocalModel } from './local-model.mjs';
const model = new LocalModel(workerData.provider);
parentPort.on('message', async ({ id, input }) => {
  try {
    const result = await model.turn(workerData.role, input);
    parentPort.postMessage({
      id,
      result: { ...result, agentInstance: `${workerData.role}:${threadId}` },
    });
  } catch (error) {
    parentPort.postMessage({
      id,
      error: error.message,
      status: error.status || 503,
    });
  }
});
