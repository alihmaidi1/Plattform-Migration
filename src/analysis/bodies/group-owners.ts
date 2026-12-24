import { findValues, readsBody } from "../../models/index.js";
import type { Owner, Owners } from "./collect-owners.js";
import type { Tracer } from "./create-tracer.js";

/**
 * Groups the functions that have to know the same of a body, because one gives its request to the
 * other or because both give their body to one function.
 */
export function groupOwners({ all, findCalled }: Owners, trace: Tracer): Owner[][] {
  const links = all.flatMap((owner) =>
    findValues(owner.steps).map((value) => {
      if (value.kind === "call" && value.function.getsRequest && readsBody(value.function.steps)) {
        return [owner, findCalled(value.function) ?? owner];
      }
      return trace(value, owner)
        .filter(({ field }) => field === undefined)
        .map(({ receiver }) => receiver);
    }),
  );
  // Two routes can have one handler, which is read once for both.
  const handlers = [...Map.groupBy(all, ({ node }) => node).values()];
  const sameHandlers = handlers.filter(
    (owners) => owners.length > 1 && owners.some(({ steps }) => readsBody(steps)),
  );
  return [...links, ...sameHandlers].reduce(joinLink, []);
}

function joinLink(groups: Owner[][], link: Owner[]): Owner[][] {
  if (link.length === 0) return groups;
  const isTouched = (group: Owner[]) => group.some((owner) => link.includes(owner));
  const joined = new Set([...groups.filter(isTouched).flat(), ...link]);
  return [...groups.filter((group) => !isTouched(group)), [...joined]];
}
