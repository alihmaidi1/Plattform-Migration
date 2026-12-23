import {
  type Problem,
  reportAppUsage,
  reportChainedCall,
  reportExpressUsage,
} from "../problems/index.js";
import type { ExpressUsage } from "./classify-usage.js";

/** The problems of a usage itself. Whether an app call is a route is decided later. */
export function reportUsage(usage: ExpressUsage): Problem[] {
  switch (usage.kind) {
    case "app-created":
    case "harmless-call":
      return [];
    case "app-call":
      return usage.chainedNames.map(reportChainedCall);
    case "unsupported-app-usage":
      return [reportAppUsage(usage.node)];
    case "unsupported-express-usage":
      return [reportExpressUsage(usage.node)];
  }
}
