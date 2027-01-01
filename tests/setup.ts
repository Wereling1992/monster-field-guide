/**
 * jsdom in this Node runtime exposes an experimental localStorage stub that
 * lacks the full Storage API. Install a tiny deterministic Storage before
 * every test file so cache code is exercised against a real key/value store.
 */
class MemoryStorage implements Storage {
  private readonly entries = new Map<string, string>();

  get length(): number {
    return this.entries.size;
  }

  clear(): void {
    this.entries.clear();
  }

  getItem(key: string): string | null {
    return this.entries.has(key) ? (this.entries.get(key) ?? null) : null;
  }

  key(index: number): string | null {
    return Array.from(this.entries.keys())[index] ?? null;
  }

  removeItem(key: string): void {
    this.entries.delete(key);
  }

  setItem(key: string, value: string): void {
    this.entries.set(String(key), String(value));
  }
}

const storage = new MemoryStorage();

try {
  Object.defineProperty(globalThis, "localStorage", {
    value: storage,
    configurable: true,
    writable: true,
  });
} catch {
  // If the runtime refuses a global override, tests that need storage will surface it clearly.
}

if (typeof window !== "undefined" && window !== globalThis) {
  try {
    Object.defineProperty(window, "localStorage", {
      value: storage,
      configurable: true,
      writable: true,
    });
  } catch {
    // ignore
  }
}
