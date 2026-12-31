import { createQueue } from "chart/createQueue";
import { describe, expect, it, vi } from "vitest";

describe("createQueue", () => {
  it("should run the tasks one after another in the order they were added", async () => {
    const queue = createQueue();
    const calls: string[] = [];
    let release = (): void => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });

    const first = queue.add(async () => {
      await gate;
      calls.push("first");
      return 1;
    });
    const second = queue.add(() => {
      calls.push("second");
      return 2;
    });
    await new Promise((resolve) => setTimeout(resolve));

    expect(calls).toEqual([]);

    release();

    await expect(Promise.all([first, second])).resolves.toEqual([1, 2]);
    expect(calls).toEqual(["first", "second"]);
  });

  it("should not run a task before the caller goes on, also in an empty queue", async () => {
    const task = vi.fn(() => "done");

    const result = createQueue().add(task);

    expect(task).not.toHaveBeenCalled();
    await expect(result).resolves.toBe("done");
  });

  it("should reject a failed task and run the next ones", async () => {
    const queue = createQueue();

    const failed = queue.add(() => {
      throw new Error("sync");
    });
    const rejected = queue.add(() => Promise.reject(new Error("async")));
    const next = queue.add(() => "next");

    await Promise.all([
      expect(failed).rejects.toThrow("sync"),
      expect(rejected).rejects.toThrow("async"),
      expect(next).resolves.toBe("next"),
    ]);
  });
});
