import type { AcceptedDifference } from "./find-differences.js";

/**
 * The requests that ASP.NET Core may answer differently from Express, by the test that sends them (D-037).
 * Add one only when an accepted decision allows it, and both answers were seen from running servers.
 */
export const acceptedDifferences: Record<string, readonly AcceptedDifference[]> = {
  "HEAD and OPTIONS": [
    {
      request: { method: "HEAD", path: "/hello" },
      express: { status: 200, contentType: "application/json; charset=utf-8", body: "" },
      aspNet: { status: 404, contentType: null, body: "" },
      reason: "ASP.NET Core answers HEAD only when an action asks for it.",
    },
    {
      request: { method: "OPTIONS", path: "/hello" },
      express: { status: 200, contentType: "text/plain", body: "GET, HEAD, POST" },
      aspNet: { status: 404, contentType: null, body: "" },
      reason: "ASP.NET Core does not list the methods of a path by itself.",
    },
  ],
};
