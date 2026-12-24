import type { SourceLocation } from "./source-location.js";

export type DiagnosticCode =
  | "affected-route"
  | "duplicate-route"
  | "syntax-error"
  | "unresolved-import"
  | "unsupported-app-call"
  | "unsupported-app-usage"
  | "unsupported-by-target"
  | "unsupported-express-usage"
  | "unsupported-express-version"
  | "unsupported-function"
  | "unsupported-list"
  | "unsupported-middleware"
  | "unsupported-multiple-apps"
  | "unsupported-request-body"
  | "unsupported-response-body"
  | "unsupported-response-status"
  | "unsupported-route-handler"
  | "unsupported-route-path"
  | "unsupported-route-registration"
  | "unsupported-source-language";

export interface Diagnostic {
  code: DiagnosticCode;
  message: string;
  source: SourceLocation;
  /** The code that is not supported, when it stands in a function that `source` needs. */
  cause?: SourceLocation;
}
