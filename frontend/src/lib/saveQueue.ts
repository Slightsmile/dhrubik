/**
 * Serialised answer-save queue used by the exam screen.
 *
 * Rapid taps must reach the server in order and never race each other, a
 * transient failure is retried a few times, and a fatal status (403 time-up,
 * 409 already submitted) stops immediately. Submitting flushes the queue first
 * so the last answer is persisted before the exam closes.
 */

export type SaveState = "idle" | "saving" | "saved" | "error";

export interface SaveQueueOptions {
  /** Called with "saving" at the start of a task and "saved"/"error" when it ends. */
  onState?: (state: SaveState) => void;
  /** Total attempts per task, including the first (default 4). */
  maxAttempts?: number;
  retryDelayMs?: number;
  /** Injectable for tests. */
  sleep?: (ms: number) => Promise<void>;
  /** Errors that can never succeed on retry (e.g. 403/409). */
  isFatal?: (error: unknown) => boolean;
}

export interface SaveQueue {
  /** Runs `send` after every earlier task has finished. Never rejects. */
  enqueue(send: () => Promise<unknown>): Promise<void>;
  /** Resolves once everything queued so far has finished. */
  flush(): Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function createSaveQueue(options: SaveQueueOptions = {}): SaveQueue {
  const maxAttempts = options.maxAttempts ?? 4;
  const retryDelayMs = options.retryDelayMs ?? 1200;
  const sleep = options.sleep ?? defaultSleep;
  let tail: Promise<void> = Promise.resolve();

  async function run(send: () => Promise<unknown>): Promise<void> {
    options.onState?.("saving");
    for (let attempt = 1; ; attempt++) {
      try {
        await send();
        options.onState?.("saved");
        return;
      } catch (err) {
        if (options.isFatal?.(err) || attempt >= maxAttempts) {
          options.onState?.("error");
          return;
        }
        await sleep(retryDelayMs);
      }
    }
  }

  return {
    enqueue(send) {
      const task = tail.then(() => run(send));
      tail = task;
      return task;
    },
    flush() {
      return tail;
    },
  };
}
