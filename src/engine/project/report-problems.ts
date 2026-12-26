import type { Problem } from "../../rules/shared/index.js";

const GIVE_PROJECT_FOLDER = "Give the folder that holds the package.json of the project.";

export function reportFolderNotFound(folder: string): Problem {
  return { what: "folder not found.", values: [folder], next: "Check the path and try again." };
}

export function reportFileGiven(file: string): Problem {
  return { what: "this is a file, not a folder.", values: [file], next: GIVE_PROJECT_FOLDER };
}

export function reportNoPermission(kind: "file" | "folder", path: string): Problem {
  return {
    what: `no permission to read this ${kind}.`,
    values: [path],
    next: "Allow your user to read it and try again.",
  };
}

export function reportDiskError(kind: "file" | "folder", path: string, error: Error): Problem {
  return {
    what: `the system could not read this ${kind}.`,
    values: [path, error.message],
    next: "Check the path and the disk, and try again.",
  };
}

export function reportNoPackage(folder: string): Problem {
  return {
    what: "there is no package.json in this folder.",
    values: [folder],
    next: GIVE_PROJECT_FOLDER,
  };
}

export function reportBrokenJson(packageFile: string, line: string | undefined): Problem {
  return {
    what: "package.json cannot be read, because it is not valid JSON.",
    values: [line === undefined ? packageFile : `${packageFile}:${line}`],
    next: "Correct the file and try again.",
  };
}

export function reportWrongEntry(packageFile: string, entry: string): Problem {
  return {
    what: "package.json has an entry of the wrong kind.",
    values: [packageFile, entry],
    next: "Correct this entry and try again.",
  };
}

export function reportNoTypeScript(folder: string): Problem {
  return {
    what: "found no sign of TypeScript in this project.",
    values: [folder],
    next:
      "fmigration reads only projects written in TypeScript. If this is one,\n" +
      "add a tsconfig.json, or typescript to its package.json, and try again.",
  };
}
