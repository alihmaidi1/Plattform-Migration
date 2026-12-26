import type { ScanReport } from "../engine/index.js";

export function formatScanReport({ expressVersion, typescriptVersion }: ScanReport): string {
  return [
    "Express project, written in TypeScript.",
    `  express     ${expressVersion}`,
    `  typescript  ${typescriptVersion ?? "not in package.json"}`,
  ].join("\n");
}
