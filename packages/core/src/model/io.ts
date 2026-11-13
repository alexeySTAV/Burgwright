// SPDX-License-Identifier: GPL-3.0-or-later
// Provenance: original
//
// Model I/O (§7.4): serialize, parse with migrations, migration registry.
import { canonicalJson } from "./canonical.ts";
import type { Issue, Json, ReadonlyModel, Settlement } from "./types.ts";
import { FORMAT, SCHEMA_VERSION } from "./types.ts";
import { validate } from "./validate.ts";

export type ParseResult =
  | { ok: true; model: Settlement; migratedFrom?: number; issues: Issue[] }
  | { ok: false; issues: Issue[] };

export type Migration = (json: Json) => Json;

/** Migration registry: version N → N+1. */
export class MigrationRegistry {
  private readonly steps = new Map<number, Migration>();
  register(from: number, migrate: Migration): void {
    if (!Number.isSafeInteger(from) || from < 0 || from >= SCHEMA_VERSION) {
      throw new TypeError(`registerMigration: "from" must be an integer in 0..${SCHEMA_VERSION - 1}, got ${from}`);
    }
    if (this.steps.has(from)) throw new TypeError(`registerMigration: a migration from v${from} is already registered`);
    this.steps.set(from, migrate);
  }
  get(from: number): Migration | undefined {
    return this.steps.get(from);
  }
}

/** Canonical JSON of a settlement, ending in "\n". Throws TypeError on non-finite numbers. */
export function serialize(model: Settlement | ReadonlyModel): string {
  return canonicalJson(model) + "\n";
}

/** Upper bound on input text, in UTF-16 code units. [OVERRIDE IF NEEDED] */
export const MAX_TEXT_LENGTH = 512 * 1024 * 1024 - 64;

/** Parses untrusted text into a settlement, running migrations. Never throws. */
export function parseWith(text: string, migrations: MigrationRegistry): ParseResult {
  if (typeof text !== "string") return fail("type", "", "input must be a string");
  if (text.length > MAX_TEXT_LENGTH) return fail("too-large", "", `input longer than ${MAX_TEXT_LENGTH} characters`);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return fail("json-syntax", "", `invalid JSON: ${String((e as Error).message ?? e).slice(0, 200)}`);
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return fail("type", "", "expected a JSON object");
  const obj = raw as Record<string, unknown>;
  if (obj["format"] !== FORMAT) return fail("format", "/format", `not a Burgwright settlement (format must be "${FORMAT}")`);
  const v = obj["schemaVersion"];
  if (typeof v !== "number" || !Number.isSafeInteger(v) || v < 0) {
    return fail("schema-version", "/schemaVersion", "schemaVersion must be a non-negative integer");
  }
  if (v > SCHEMA_VERSION) {
    return fail("schema-too-new", "/schemaVersion", `settlement has schemaVersion ${v}, newer than this core supports (${SCHEMA_VERSION}); upgrade @burgwright/core`);
  }
  let cur: Json = raw as Json;
  let migratedFrom: number | undefined;
  for (let from = v; from < SCHEMA_VERSION; from++) {
    const step = migrations.get(from);
    if (step === undefined) return fail("no-migration", "/schemaVersion", `no migration registered from schemaVersion ${from} to ${from + 1}`);
    try {
      cur = step(cur);
    } catch (e) {
      return fail("migration-failed", "/schemaVersion", `migration v${from}→v${from + 1} failed: ${String(e).slice(0, 200)}`);
    }
    migratedFrom ??= v;
    if (typeof cur !== "object" || cur === null || (cur as Record<string, unknown>)["schemaVersion"] !== from + 1) {
      return fail("migration-failed", "/schemaVersion", `migration v${from}→v${from + 1} did not produce schemaVersion ${from + 1}`);
    }
  }
  const issues = validate(cur);
  if (issues.length > 0) return { ok: false, issues };
  const model = cur as unknown as Settlement;
  return migratedFrom === undefined ? { ok: true, model, issues: [] } : { ok: true, model, migratedFrom, issues: [] };
}

function fail(code: string, path: string, message: string): ParseResult {
  return { ok: false, issues: [{ code, path, message }] };
}

/** The process-wide migration registry used by parse(). */
export const defaultMigrations = new MigrationRegistry();

/**
 * Registers a migration from schema version `from` to `from + 1` (§7.4) in `reg` (default: the
 * process-wide registries, whose migrations parse() uses). Throws TypeError on duplicates.
 */
export function registerMigration(from: number, migrate: Migration, reg?: { migrations: MigrationRegistry }): void {
  (reg?.migrations ?? defaultMigrations).register(from, migrate);
}

/** Parses untrusted text (§7.4). Never throws. */
export function parse(text: string): ParseResult {
  return parseWith(text, defaultMigrations);
}
