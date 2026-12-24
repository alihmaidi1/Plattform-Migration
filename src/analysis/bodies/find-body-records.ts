import {
  readsBody,
  type FunctionCall,
  type FunctionModel,
  type RecordField,
  type RecordModel,
  type SourceLocation,
  type Step,
} from "../../models/index.js";
import type { FunctionNode } from "../handlers/index.js";
import { collectOwners, type Owner } from "./collect-owners.js";
import { createTracer } from "./create-tracer.js";
import { findBodyUses } from "./find-body-uses.js";
import { type FieldTypes, findFieldTypes } from "./find-field-types.js";
import { groupOwners } from "./group-owners.js";

/** What is known of the body, for each function that gets a request with it. */
export type BodyRecords = ReadonlyMap<FunctionNode, RecordModel>;

/** Everything that was read while a body could still be anything. */
export interface FoundSteps {
  routes: readonly {
    /** The method and the path. */
    name: string;
    node: FunctionNode;
    /** Those of the middleware of the route come first. */
    steps: readonly Step[];
    source: SourceLocation;
  }[];
  /** The functions of `app.use(...)`, which get the bodies of many routes. */
  shared: readonly FunctionCall[];
  functions: ReadonlyMap<FunctionNode, FunctionModel>;
}

/**
 * Finds the bodies of which the project uses only fields whose types are certain. Routes that give
 * their bodies to one function get the same record. A body that is not here can still be anything.
 */
export function findBodyRecords({ routes, shared, functions }: FoundSteps): BodyRecords {
  const owners = collectOwners(routes, functions);
  const trace = createTracer(owners);
  const uses = findBodyUses(owners.all, trace);
  const types = findFieldTypes(owners.all, trace);
  const open = shared
    .flatMap((call) => owners.findCalled(call.function) ?? [])
    .filter(({ steps }) => readsBody(steps));
  const known = groupOwners(owners, trace).flatMap((group) => {
    const nodes = group.map(({ node }) => node);
    const first = routes.find(({ node }) => nodes.includes(node));
    const isOpen = group.some((owner) => open.includes(owner) || uses.get(owner)?.hasOthers);
    const fields = isOpen ? undefined : findFields(group, uses, types);
    if (!first || !fields) return [];
    const record = { name: first.name, source: first.source, fields };
    return nodes.map((node) => [node, record] as const);
  });
  return new Map(known);
}

/** Nothing when the type of a field is not certain. */
function findFields(
  group: readonly Owner[],
  uses: ReturnType<typeof findBodyUses>,
  findTypes: FieldTypes,
): RecordField[] | undefined {
  const names = new Set(group.flatMap((owner) => [...(uses.get(owner)?.fields ?? [])]));
  const fields = [...names].flatMap((name): RecordField[] => {
    const [kind, second] = new Set(group.flatMap((owner) => [...findTypes(owner, name)]));
    return kind && !second ? [{ name, can: [kind, "missing"] }] : [];
  });
  return fields.length > 0 && fields.length === names.size ? fields : undefined;
}
