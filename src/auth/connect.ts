/**
 * Bridge between the official <polli-connect> element and the app.
 *
 * The element owns the OAuth PKCE flow and keeps its token in sessionStorage;
 * this module only mirrors the current key in memory. It never writes the key
 * to persistent storage, a URL, the DOM or a log line.
 */

export interface PolliConnectElement extends HTMLElement {
  apiKey?: string | null;
}

/** In-memory mirror of the connected visitor key (null when disconnected). */
let activeKey: string | null = null;

export function getActiveApiKey(): string | null {
  return activeKey;
}

export function isConnected(): boolean {
  return activeKey !== null;
}

function readKey(el: PolliConnectElement): string | null {
  const value = el.apiKey;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Watch the <polli-connect> element. `onChange` fires whenever the connected
 * state flips (sign in, sign out, token hydration after redirect).
 */
export function attachConnect(
  el: PolliConnectElement | null,
  onChange: (connected: boolean) => void,
): () => void {
  if (!el) return () => {};
  let last: string | null = null;

  const sync = (): void => {
    const key = readKey(el);
    if (key === last) return;
    last = key;
    activeKey = key;
    onChange(key !== null);
  };

  el.addEventListener("change", sync);
  window.addEventListener("pageshow", sync);
  window.addEventListener("focus", sync);
  // The custom element upgrades and hydrates asynchronously after load.
  const timers = [window.setTimeout(sync, 250), window.setTimeout(sync, 1200)];

  sync();

  return () => {
    el.removeEventListener("change", sync);
    window.removeEventListener("pageshow", sync);
    window.removeEventListener("focus", sync);
    for (const t of timers) window.clearTimeout(t);
  };
}
