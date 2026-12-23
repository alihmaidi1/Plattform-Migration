import type ts from "typescript";
import {
  type AppCall,
  type ExpressUsage,
  findUnsupportedVersion,
  reportUsage,
  SUPPORTED_MAJORS,
} from "../express/index.js";
import { type Problem, reportUnsupportedVersion } from "../problems/index.js";
import type { SourceProject } from "../project/index.js";
import { scanFile } from "./scan-file.js";

export interface ProjectScan {
  appCount: number;
  /** The version of Express, when it is not supported. */
  unsupportedVersion: ts.StringLiteral | undefined;
  appCalls: AppCall[];
  usages: ExpressUsage[];
  /** Code that may use the app, although nobody can say how. Each is also one of the problems. */
  unreadCode: Problem[];
  problems: Problem[];
}

/** Finds the version and every use of Express, and the files that cannot be read. */
export function scanProject(project: SourceProject): ProjectScan {
  const unsupportedVersion = project.manifest && findUnsupportedVersion(project.manifest);
  const scans = project.files.map((file) => scanFile(file, project));
  const usages = scans.flatMap((scan) => scan.usages);
  const unreadCode = scans.flatMap((scan) => scan.unreadCode);
  return {
    unsupportedVersion,
    appCount: usages.filter((usage) => usage.kind === "app-created").length,
    appCalls: usages.flatMap((usage) => (usage.kind === "app-call" ? [usage.appCall] : [])),
    usages,
    unreadCode,
    problems: [
      ...reportVersion(unsupportedVersion),
      ...unreadCode,
      ...scans.flatMap((scan) => scan.missingImports),
      ...usages.flatMap(reportUsage),
    ],
  };
}

function reportVersion(version: ts.StringLiteral | undefined): Problem[] {
  return version ? [reportUnsupportedVersion(version, SUPPORTED_MAJORS)] : [];
}
