// A small JSON Schema check, for the subset Nowind's schemas use: $ref (to #/$defs, or file.json#/$defs in a schema passed
// in registry), anyOf, type, const, enum, required,
// properties, additionalProperties, items, minItems, minLength, pattern, minimum. Errors are pushed as strings.
export function validate(value, sch, where, errors, path = "", rootSchema = sch, registry = {}) {
  if (sch.$ref) {
    // #/$defs/x points into this schema; file.json#/$defs/x into another one the caller passed in registry.
    const [file, pointer = ""] = sch.$ref.split("#");
    const base = file ? registry[file] : rootSchema;
    if (!base) { errors.push(`${where}: the schema refers to ${file}, which wasn't loaded`); return; }
    return validate(value, pointer.replace(/^\//, "").split("/").filter(Boolean).reduce((o, k) => o[k], base), where, errors, path, base, registry);
  }
  const at = `${where}${path ? ` at ${path}` : ""}`;
  if (sch.anyOf) {
    const tries = sch.anyOf.map((alt) => { const e = []; validate(value, alt, where, e, path, rootSchema, registry); return e; });
    if (!tries.some((e) => !e.length)) errors.push(`${at}: matches none of its allowed forms (${tries.map((e) => e[0]?.split(": ").slice(1).join(": ")).join("; ")}).`);
    return;
  }
  const kind = Array.isArray(value) ? "array" : value === null ? "null" : Number.isInteger(value) ? "integer" : typeof value;
  if (sch.const !== undefined && value !== sch.const) return errors.push(`${at}: must be ${JSON.stringify(sch.const)}.`);
  if (sch.enum && !sch.enum.includes(value)) return errors.push(`${at}: must be one of ${sch.enum.join(", ")}.`);
  if (sch.type && !(sch.type === kind || (sch.type === "number" && kind === "integer"))) return errors.push(`${at}: must be ${sch.type}, is ${kind}.`);
  if (kind === "string") {
    if (sch.minLength && value.length < sch.minLength) errors.push(`${at}: must not be empty.`);
    if (sch.pattern && !new RegExp(sch.pattern).test(value)) errors.push(`${at}: must match ${sch.pattern}.`);
  }
  if ((kind === "integer") && sch.minimum !== undefined && value < sch.minimum) errors.push(`${at}: must be at least ${sch.minimum}.`);
  if (kind === "array") {
    if (sch.minItems && value.length < sch.minItems) errors.push(`${at}: needs at least ${sch.minItems} item(s).`);
    if (sch.items) value.forEach((x, i) => validate(x, sch.items, where, errors, `${path}[${i}]`, rootSchema, registry));
  }
  if (kind === "object") {
    for (const r of sch.required ?? []) if (!(r in value)) errors.push(`${at}: needs ${r}.`);
    for (const [k, x] of Object.entries(value)) {
      const p = entryOf(sch.properties, k);
      if (p) validate(x, p, where, errors, `${path}.${k}`, rootSchema, registry);
      else if (sch.additionalProperties === false) errors.push(`${at}: ${k} isn't in the schema.`);
      else if (typeof sch.additionalProperties === "object") validate(x, sch.additionalProperties, where, errors, `${path}.${k}`, rootSchema, registry);
    }
  }
}

// What an object holds under a name that came with the data: its own entry only, so a name every object has from its
// prototype (constructor, toString, __proto__) finds nothing.
/** @param {Record<string, any> | undefined} table @param {string} name */
export const entryOf = (table, name) => (table && Object.hasOwn(table, name) ? table[name] : undefined);
