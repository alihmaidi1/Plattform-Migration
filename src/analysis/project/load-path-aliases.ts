import { join } from "node:path";
import ts from "typescript";

// Without baseUrl, the paths start at pathsBasePath, the folder of the file that sets them.
const ALIAS_OPTIONS = ["baseUrl", "paths", "pathsBasePath"];

/** The options of the project's tsconfig.json that give files another name, such as "@/app". */
export function loadPathAliases(root: string): ts.CompilerOptions {
  const path = join(root, "tsconfig.json");
  if (!ts.sys.fileExists(path)) return {};
  const { config } = ts.readConfigFile(path, (file) => ts.sys.readFile(file)) as {
    config?: unknown;
  };
  // The files are listed by listSourceFiles, so the compiler does not search for them.
  const host: ts.ParseConfigHost = { ...ts.sys, readDirectory: () => [] };
  const { options } = ts.parseJsonConfigFileContent(config ?? {}, host, root, undefined, path);
  return Object.fromEntries(
    Object.entries(options).filter(([name]) => ALIAS_OPTIONS.includes(name)),
  );
}
