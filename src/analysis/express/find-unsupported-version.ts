import ts from "typescript";

/** The versions whose answers were compared with ASP.NET Core. */
export const SUPPORTED_MAJORS: readonly number[] = [4, 5];
const DEPENDENCY_LISTS = [
  "dependencies",
  "devDependencies",
  "optionalDependencies",
  "peerDependencies",
];
// 4, 4.x, ^4.18.0, ~4.18 and =4.18.0-beta.1, but not >=4 or a tag such as latest.
const ONE_MAJOR = /^[\^~=v\s]*(\d+)(?:\.[\dx*]+)*(?:-\S+)?$/i;

/** The first version of Express in package.json that is plainly not a supported one. */
export function findUnsupportedVersion(manifest: ts.SourceFile): ts.StringLiteral | undefined {
  const [statement] = manifest.statements;
  if (!statement || !ts.isExpressionStatement(statement)) return undefined;
  return DEPENDENCY_LISTS.map((list) => findValue(findValue(statement.expression, list), "express"))
    .filter((value) => value !== undefined)
    .filter(ts.isStringLiteral)
    .find((version) => isUnsupported(version.text));
}

function findValue(object: ts.Expression | undefined, key: string): ts.Expression | undefined {
  if (!object || !ts.isObjectLiteralExpression(object)) return undefined;
  return object.properties
    .filter(ts.isPropertyAssignment)
    .find(({ name }) => ts.isStringLiteral(name) && name.text === key)?.initializer;
}

function isUnsupported(range: string): boolean {
  return range.split("||").every((part) => {
    const major = ONE_MAJOR.exec(part.trim())?.[1];
    return major !== undefined && !SUPPORTED_MAJORS.includes(Number(major));
  });
}
