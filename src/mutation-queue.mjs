export class MutationQueue {
  constructor({ capacity = 16, timeoutMs = 120000 } = {}) {
    this.capacity = capacity;
    this.timeoutMs = timeoutMs;
    this.busy = false;
    this.waiting = [];
  }
  acquire() {
    if (!this.busy) {
      this.busy = true;
      return Promise.resolve(this.release());
    }
    if (this.waiting.length >= this.capacity)
      return Promise.reject(
        Object.assign(new Error('Workspace queue is full; retry later'), {
          status: 429,
        }),
      );
    return new Promise((resolve, reject) => {
      const item = { resolve, reject };
      item.timer = setTimeout(() => {
        this.waiting = this.waiting.filter((x) => x !== item);
        reject(
          Object.assign(new Error('Workspace queue timed out; retry later'), {
            status: 429,
          }),
        );
      }, this.timeoutMs);
      this.waiting.push(item);
    });
  }
  release() {
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const next = this.waiting.shift();
      if (next) {
        clearTimeout(next.timer);
        next.resolve(this.release());
      } else this.busy = false;
    };
  }
}
