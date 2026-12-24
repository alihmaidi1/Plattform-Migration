/**
 * How the project reads a JSON body. It does so before every route, and answers a request with
 * broken JSON itself.
 */
export interface RequestBody {
  /** What the body is when the request sends no JSON: `{}` or no value at all. */
  withoutJson: "empty-object" | "missing";
}
