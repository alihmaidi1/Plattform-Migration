import {
  findBody,
  identifyDeclaration,
  type RecordModel,
  type RouteModel,
} from "../../models/index.js";
import type { RecordNames } from "../csharp/index.js";
import { nameBodyClass, nameMembers } from "../names/index.js";

/** The class for the body of one route, or of several that read it with the same functions. */
export interface BodyClass {
  record: RecordModel;
  names: RecordNames;
}

/** Finds a class for each request body whose fields are known. No name in `others` is used again. */
export function collectBodyClasses(
  routes: readonly RouteModel[],
  others: readonly string[],
): BodyClass[] {
  const taken = new Set(others.map((name) => name.toLowerCase()));
  const readers = routes.flatMap((route) => {
    const record = findBody(route.steps)?.record;
    return record ? [{ route, record }] : [];
  });
  const groups = Map.groupBy(readers, ({ record }) => identifyDeclaration(record));
  return [...groups.values()].flatMap((group) =>
    group.slice(0, 1).map(({ record }) => {
      const model = nameBodyClass(
        group.map(({ route }) => route),
        taken,
      );
      taken.add(model.toLowerCase());
      const fields = record.fields.map(({ name }) => name);
      return { record, names: { model, properties: nameMembers(model, fields) } };
    }),
  );
}
