import { readExpressVersion } from "../rules/express/index.js";
import { type Result, success } from "../rules/shared/index.js";
import { readProject, readTypeScriptVersion } from "./project/index.js";

export interface ScanRequest {
  /** The full path of the source project. */
  source: string;
}

/** The versions are written as in package.json, such as "^5.1.0". */
export interface ScanReport {
  expressVersion: string;
  /** Missing when only a tsconfig.json shows that the project is written in TypeScript. */
  typescriptVersion: string | undefined;
}

/** Says whether the folder is a project that the tool can read. */
export function runScan({ source }: ScanRequest): Result<ScanReport> {
  const project = readProject(source);
  if (!project.ok) return project;

  const express = readExpressVersion(project.value.packages, project.value.packageFile);
  if (!express.ok) return express;

  const typescript = readTypeScriptVersion(project.value);
  if (!typescript.ok) return typescript;

  return success({ expressVersion: express.value, typescriptVersion: typescript.value });
}
