import { getAt } from "../../../packages/components/lib/render.mjs";
import { expandBlock } from "../../../tooling/checks/contracts.mjs";

// Follow renderTree's slots in contract order, including components in headers and cells.
// An action's context may also contain a key named child. It isn't a slot.
function visitSlots(contract, props, visit) {
  function cell(value, slot) {
    if (Array.isArray(value)) value.forEach((item, i) => cell(item, slot + "[" + i + "]"));
    else if (typeof value?.child === "string") visit(value.child, slot + ".child");
  }
  for (const [key, prop] of Object.entries(contract.props)) {
    if (prop.type === "children") props[key]?.forEach((id, i) => visit(id, key + "[" + i + "]"));
    if (prop.type === "items" || prop.type === "rows") cell(props[key], key);
  }
}

// Keep source IDs and bindings in tree. Parts describe occurrences, so two slots
// referring to the same ID each get a row and count towards the same dependency.
export function compositionTree(source, { contracts, patterns = {}, size }) {
  const unit = source.sizes ? source.sizes[size] : source;
  if (!unit?.tree) throw Error(source.id + " has no tree for " + size);
  const uses = unit.tree.filter(node => node.pattern);
  const { tree, data = {}, problems } = uses.length ? expandBlock(source, patterns) : { tree: unit.tree, data: source.data };
  if (problems?.length) throw Error(source.id + ": " + problems.join(", "));
  const nodes = new Map(tree.map(node => [node.id, node]));
  if (nodes.size !== tree.length) throw Error(source.id + " has duplicate node IDs");
  const embeds = uses.map(({ id, pattern, set = {}, drop = [] }) => {
    const omitted = patterns[pattern].tree.map(n => n.id).filter(key => key !== "root" && !nodes.has(id + "-" + key));
    return { id, pattern, set, drop, omitted };
  });

  const parts = [], dependencies = new Map(), seen = new Set();
  function walk(id, slot, ancestors) {
    if (ancestors.includes(id)) throw Error(source.id + " has a cycle at " + id);
    const node = nodes.get(id);
    if (!node) throw Error(source.id + " has no node " + id);
    const { component } = node;
    if (!Object.hasOwn(contracts, component)) throw Error(source.id + " has no contract for " + component);
    const contract = contracts[component];
    const name = contract.name, slug = contract.docs === "none" ? null : contract.docs ?? component;
    if (!dependencies.has(component)) dependencies.set(component, { component, name, slug, count: 0 });
    dependencies.get(component).count++;
    seen.add(id);

    const path = [...ancestors, id];
    const props = Object.fromEntries(Object.entries(node).filter(([key]) =>
      key !== "id" && key !== "component" && contract.props[key]?.type !== "children"));
    // A tree can set only catalog properties. Keep renderer-only defaults out.
    const defaults = {}, overrides = {};
    for (const [key, prop] of Object.entries(contract.props)) {
      if (prop.default === undefined || prop.a2ui === "omit") continue;
      defaults[key] = prop.default;
      const value = props[key];
      const initial = typeof value?.path === "string" ? getAt(data, value.path) : value;
      if (initial !== undefined && initial !== prop.default) overrides[key] = initial;
    }
    parts.push({ id, component, name, slug, path, slot, props, defaults, overrides });
    visitSlots(contract, node, (child, key) => walk(child, key, path));
  }
  walk("root", null, []);
  for (const id of nodes.keys()) if (!seen.has(id)) throw Error(source.id + " has an unreachable node " + id);
  return { tree, data, parts, dependencies: [...dependencies.values()], embeds };
}
