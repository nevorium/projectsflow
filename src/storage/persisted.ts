import { useSyncExternalStore } from 'react';

export interface Store<T> {
  get(): T;
  update(patch: Partial<T>): void;
  subscribe(listener: () => void): () => void;
}

/** A small object kept in localStorage. Unknown or broken data falls back to the defaults. */
export function createStore<T extends object>(key: string, defaults: T): Store<T> {
  const listeners = new Set<() => void>();
  let value = { ...defaults, ...read(key) };
  return {
    get: () => value,
    update(patch) {
      value = { ...value, ...patch };
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // Private browsing or full storage: keep playing with the in-memory copy.
      }
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get);
}

function read(key: string): object {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '{}');
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}
