// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Read-only views: a Proxy that throws on any write and enumerates object keys in sorted order, so
// a strategy reading `below` can neither mutate lower layers nor depend on insertion history (FR-14).
import type { DeepReadonly } from "../model/types.ts";

const cache = new WeakMap<object, object>();

function deny(): never {
  throw new TypeError("read-only view: lower layers cannot be modified by a strategy");
}

const handler: ProxyHandler<object> = {
  get(target, key) {
    const v: unknown = Reflect.get(target, key);
    return typeof v === "object" && v !== null ? readonlyView(v) : v;
  },
  ownKeys(target) {
    const keys = Reflect.ownKeys(target);
    if (Array.isArray(target)) return keys;
    const strings = keys.filter((k): k is string => typeof k === "string").sort();
    return [...strings, ...keys.filter((k) => typeof k !== "string")];
  },
  set: deny,
  defineProperty: deny,
  deleteProperty: deny,
  setPrototypeOf: deny,
  preventExtensions: deny,
};

export function readonlyView<T extends object>(o: T): DeepReadonly<T> {
  let v = cache.get(o);
  if (v === undefined) {
    v = new Proxy(o, handler);
    cache.set(o, v);
  }
  return v as DeepReadonly<T>;
}
