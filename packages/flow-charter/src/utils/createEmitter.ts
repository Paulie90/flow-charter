export type Listener<Payload> = (payload: Payload) => void;

export interface Emitter<Events extends object> {
  /** Adds a listener; the returned function removes it. */
  on<K extends keyof Events>(type: K, listener: Listener<Events[K]>): () => void;
  /** Calls every listener; an exception of one goes to `reportError` and does not stop the others. */
  emit<K extends keyof Events>(type: K, payload: Events[K]): void;
  /** Removes every listener. */
  clear(): void;
}

type ListenerMap<Events extends object> = { [K in keyof Events]?: Set<Listener<Events[K]>> };

/** Creates a typed event emitter; every emitter keeps its own listeners. */
export function createEmitter<Events extends object>(): Emitter<Events> {
  let listeners: ListenerMap<Events> = {};

  const on = <K extends keyof Events>(type: K, listener: Listener<Events[K]>): (() => void) => {
    const set = listeners[type] ?? new Set<Listener<Events[K]>>();

    listeners[type] = set;
    set.add(listener);

    return () => {
      set.delete(listener);
    };
  };

  const emit = <K extends keyof Events>(type: K, payload: Events[K]): void => {
    // a copy, so a listener that unsubscribes during emit does not skip the next one
    for (const listener of [...(listeners[type] ?? [])]) {
      try {
        listener(payload);
      } catch (error) {
        reportError(error);
      }
    }
  };

  const clear = (): void => {
    listeners = {};
  };

  return {
    on,
    emit,
    clear,
  };
}
