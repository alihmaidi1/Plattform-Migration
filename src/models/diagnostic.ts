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
  | "unsupported-http-method"
  | "unsupported-middleware"
  | "unsupported-multiple-apps"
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
}
