/** Runs tasks one after another, in the order they are added, never at once. */
export interface Queue {
  add<Result>(task: () => Result | Promise<Result>): Promise<Result>;
}

export function createQueue(): Queue {
  let last: Promise<unknown> = Promise.resolve();

  // `async`, so the caller gets a promise of its own: an error it ignores is still reported as unhandled
  const add = async <Result>(task: () => Result | Promise<Result>): Promise<Result> => {
    const result = runAfter(last, task);

    // settles either way, so a failed task does not stop the next ones
    last = Promise.allSettled([result]);

    return result;
  };

  return {
    add,
  };
}

async function runAfter<Result>(previous: Promise<unknown>, task: () => Result | Promise<Result>): Promise<Result> {
  await previous;

  return task();
}
