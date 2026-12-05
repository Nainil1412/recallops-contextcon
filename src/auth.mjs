import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from 'node:crypto';
export const passwordRecord = (password) => {
  const salt = randomBytes(16).toString('hex');
  return { salt, hash: scryptSync(password, salt, 32).toString('hex') };
};
const fail = (status, message) => Object.assign(new Error(message), { status });
export class Auth {
  constructor(accounts, { now = () => Date.now(), ttl = 15 * 60 * 1000 } = {}) {
    if (!Array.isArray(accounts) || !accounts.length)
      throw new Error('Authentication requires configured accounts');
    this.accounts = new Map();
    for (const account of accounts) {
      if (
        !account.username ||
        !account.tenant ||
        !['operator', 'reviewer'].includes(account.role) ||
        !/^[a-f0-9]{64}$/.test(account.hash) ||
        !/^[a-f0-9]{32}$/.test(account.salt) ||
        this.accounts.has(account.username)
      )
        throw new Error('Invalid account configuration');
      this.accounts.set(account.username, account);
    }
    this.now = now;
    this.ttl = ttl;
    this.sessions = new Map();
    this.attempts = new Map();
    this.dummy = passwordRecord(randomBytes(16).toString('hex'));
  }
  login(username, password, ip = 'local') {
    const time = this.now();
    let attempts = this.attempts.get(ip);
    if (!attempts || attempts.until <= time)
      attempts = { count: 0, until: time + 10 * 60 * 1000 };
    if (attempts.count >= 5)
      throw fail(429, 'Too many sign-in attempts; try again later');
    attempts.count++;
    this.attempts.set(ip, attempts);
    if (
      typeof username !== 'string' ||
      typeof password !== 'string' ||
      password.length > 256
    )
      throw fail(401, 'Invalid credentials');
    const account = this.accounts.get(username);
    const record = account || this.dummy;
    const valid = timingSafeEqual(
      scryptSync(password, record.salt, 32),
      Buffer.from(record.hash, 'hex'),
    );
    if (!account || !valid) throw fail(401, 'Invalid credentials');
    this.attempts.delete(ip);
    for (const [key, value] of this.sessions)
      if (value.expiresAt <= time) this.sessions.delete(key);
    while (this.sessions.size >= 100)
      this.sessions.delete(this.sessions.keys().next().value);
    const token = randomBytes(32).toString('hex');
    const session = {
      username: account.username,
      role: account.role,
      tenant: account.tenant,
      csrf: randomBytes(32).toString('hex'),
      expiresAt: time + this.ttl,
    };
    this.sessions.set(this.key(token), session);
    return { token, session };
  }
  key(token) {
    return createHash('sha256').update(token).digest('hex');
  }
  token(req) {
    return (
      (req.headers.cookie || '')
        .split(';')
        .map((p) => p.trim())
        .find((p) => p.startsWith('recallops_session='))
        ?.slice('recallops_session='.length) || ''
    );
  }
  get(req) {
    const key = this.key(this.token(req));
    const session = this.sessions.get(key);
    if (!session) return null;
    if (session.expiresAt <= this.now()) {
      this.sessions.delete(key);
      return null;
    }
    return session;
  }
  logout(req) {
    this.sessions.delete(this.key(this.token(req)));
  }
  requireReviewer(session, memory) {
    if (!session || session.role !== 'reviewer')
      throw fail(403, 'Reviewer permission required');
    if (!memory || memory.tenant !== session.tenant)
      throw fail(404, 'Learning not found');
  }
  cookie(token, expired = false) {
    return `recallops_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${expired ? 0 : Math.floor(this.ttl / 1000)}`;
  }
}
