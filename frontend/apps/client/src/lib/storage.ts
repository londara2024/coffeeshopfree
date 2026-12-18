"use client";

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";

export type StorageKind = "local" | "session";

function getStore(kind: StorageKind): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null; // access can throw (privacy mode, blocked cookies)
  }
}

/** Read and JSON-parse a stored value. Returns undefined when missing or unreadable. */
export function readStored(kind: StorageKind, key: string): unknown {
  try {
    const raw = getStore(kind)?.getItem(key);
    return raw ? JSON.parse(raw) : undefined;
  } catch {
    return undefined;
  }
}

export function writeStored(kind: StorageKind, key: string, value: unknown): void {
  try {
    getStore(kind)?.setItem(key, JSON.stringify(value));
  } catch {
    /* quota exceeded or storage unavailable */
  }
}

/**
 * useState that is synced to localStorage / sessionStorage.
 * Storage is read in an effect (never during render) so server and first client
 * render match. `ready` turns true once the stored value has been loaded.
 * `fallback` and `parse` should be stable (module-level) values.
 */
export function usePersistentState<T>(
  kind: StorageKind,
  key: string,
  fallback: T,
  parse: (raw: unknown) => T | null,
): [T, Dispatch<SetStateAction<T>>, boolean] {
  const [state, setState] = useState<T>(fallback);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  useEffect(() => {
    const raw = readStored(kind, key);
    setState((raw === undefined ? null : parse(raw)) ?? fallback);
    setLoadedKey(key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, key]);

  // Persist only after the value for *this* key has been loaded.
  useEffect(() => {
    if (loadedKey === key) writeStored(kind, key, state);
  }, [kind, key, loadedKey, state]);

  // Keep tabs in sync (localStorage only fires cross-tab events).
  useEffect(() => {
    if (kind !== "local") return;
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key) return;
      let raw: unknown;
      try {
        raw = e.newValue ? JSON.parse(e.newValue) : undefined;
      } catch {
        raw = undefined;
      }
      setState((raw === undefined ? null : parse(raw)) ?? fallback);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, key]);

  return [state, setState, loadedKey === key];
}
