import type ts from "typescript";
import type { ProjectPart } from "../../models/index.js";

/** A part of one file, with its code. */
export interface CodePart {
  kind: ProjectPart["kind"];
  name: string;
  /** The code that the part stands for. */
  node: ts.Node;
  /** The nodes that declare its names. Whoever uses one of them uses the part. */
  declarations: readonly ts.Node[];
  /** True when the code runs as soon as its file is loaded. */
  runs: boolean;
  isBuiltIn?: true;
}
