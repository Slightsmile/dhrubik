import { describe, expect, it, vi } from "vitest";
import { createSaveQueue, type SaveState } from "./saveQueue";

const deferred = () => {
  let resolve!: () => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const tick = () => new Promise<void>((r) => setTimeout(r, 0));

describe("createSaveQueue", () => {
  it("serialises tasks so rapid taps reach the server in order", async () => {
    const order: number[] = [];
    const gates = [deferred(), deferred(), deferred()];
    const queue = createSaveQueue();
    let i = 0;
    const enqueue = () =>
      queue.enqueue(async () => {
        const my = i++;
        order.push(my);
        await gates[my].promise;
        order.push(my + 10);
      });

    const p1 = enqueue();
    const p2 = enqueue();
    const p3 = enqueue();
    await tick();
    expect(order).toEqual([0]); // second task waits for the first

    gates[0].resolve();
    await tick();
    expect(order).toEqual([0, 10, 1]);

    gates[1].resolve();
    await tick();
    expect(order).toEqual([0, 10, 1, 11, 2]);

    gates[2].resolve();
    await Promise.all([p1, p2, p3]);
    expect(order).toEqual([0, 10, 1, 11, 2, 12]);
  });

  it("retries transient failures up to maxAttempts and then reports error", async () => {
    const states: SaveState[] = [];
    const sleep = vi.fn(async () => {});
    const send = vi.fn(async () => {
      throw new Error("network down");
    });
    const queue = createSaveQueue({ onState: (s) => states.push(s), maxAttempts: 3, sleep, retryDelayMs: 50 });

    await queue.enqueue(send);
    expect(send).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenCalledTimes(2);
    expect(sleep).toHaveBeenCalledWith(50);
    expect(states).toEqual(["saving", "error"]);
  });

  it("recovers when a retry succeeds and keeps later tasks running", async () => {
    const states: SaveState[] = [];
    const sleep = vi.fn(async () => {});
    let calls = 0;
    const flaky = async () => {
      calls++;
      if (calls === 1) throw new Error("transient");
    };
    const queue = createSaveQueue({ onState: (s) => states.push(s), sleep });

    await queue.enqueue(flaky);
    await queue.enqueue(async () => {});
    expect(calls).toBe(2);
    expect(states).toEqual(["saving", "saved", "saving", "saved"]);
  });

  it("does not retry fatal errors such as 403/409", async () => {
    const states: SaveState[] = [];
    const sleep = vi.fn(async () => {});
    const send = vi.fn(async () => {
      throw Object.assign(new Error("Time is up"), { status: 403 });
    });
    const queue = createSaveQueue({
      onState: (s) => states.push(s),
      sleep,
      isFatal: (err) => (err as { status?: number }).status === 403,
    });

    await queue.enqueue(send);
    expect(send).toHaveBeenCalledTimes(1);
    expect(sleep).not.toHaveBeenCalled();
    expect(states).toEqual(["saving", "error"]);
  });

  it("flush resolves only after every queued task has finished", async () => {
    const gate = deferred();
    const events: string[] = [];
    const queue = createSaveQueue();
    void queue.enqueue(async () => {
      await gate.promise;
      events.push("saved");
    });
    const flushed = queue.flush().then(() => events.push("flushed"));
    await tick();
    expect(events).toEqual([]);
    gate.resolve();
    await flushed;
    expect(events).toEqual(["saved", "flushed"]);
  });
});
