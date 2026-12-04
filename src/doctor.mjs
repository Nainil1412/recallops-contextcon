import { Meko } from './meko.mjs';
try {
  const meko = new Meko();
  const connected = await meko.connect();
  console.log(JSON.stringify({ connected: true, ...connected }, null, 2));
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
