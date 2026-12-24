import {
  buildAskSteps,
  changesData,
  findCounters,
  findLists,
  type MiddlewareModel,
} from "../../models/index.js";
import { findMethod, type MethodNames, writeCommentLine, writeString } from "../csharp/index.js";

export interface PipelineNeeds {
  middleware: readonly MiddlewareModel[];
  /** The C# method for each function of the middleware. */
  methods: MethodNames;
  /** Whether the project reads bodies itself. */
  hasBody: boolean;
  /** Whether a body becomes a parameter of an action. */
  hasRecords: boolean;
  /** Whether a request changes a list or a counter. */
  hasChanges: boolean;
}

/** The parts of `Program.cs` that answer requests before the controllers do, and after them. */
export function writePipeline(needs: PipelineNeeds): { middleware: string; fallback: string } {
  const { middleware, methods, hasBody, hasRecords, hasChanges } = needs;
  const early = middleware.filter(({ runs }) => runs === "before-body");
  const late = middleware.filter(({ runs }) => runs === "before-routes");
  const write = (all: readonly MiddlewareModel[]) =>
    all.map((one) => `${writeUse("app", one, methods)}\n`).join("");
  const turn = hasChanges ? CHANGE_MIDDLEWARE : "";
  // A function above the body reader needs its turn too, when it uses the data.
  const firstUse = early.findIndex(usesData);
  const start = firstUse === -1 ? early.length : firstUse;
  const isEarlyTurn = firstUse !== -1;
  return {
    middleware: [
      write(early.slice(0, start)),
      isEarlyTurn ? turn : "",
      write(early.slice(start)),
      hasBody ? BODY_MIDDLEWARE : hasRecords ? UNPACK_MIDDLEWARE : "",
      isEarlyTurn ? "" : turn,
      write(late),
    ].join(""),
    fallback: writeFallback(
      middleware.filter(({ runs }) => runs === "without-route"),
      methods,
    ),
  };
}

function usesData({ calls }: MiddlewareModel): boolean {
  const steps = buildAskSteps(calls);
  return findLists(steps).length > 0 || findCounters(steps).length > 0 || changesData(steps);
}

/** Writes the calls for one middleware, with its place in the source above them. */
function writeUse(
  app: string,
  { calls, path, source, comments }: MiddlewareModel,
  methods: MethodNames,
): string {
  const end = path === "/" ? "" : `, ${writeString(path)}`;
  return [
    ...[`Source: ${source.file}:${String(source.line)}`, ...comments].map((line) =>
      writeCommentLine(line, ""),
    ),
    ...calls.map((call) => `${app}.UseFunction(${findMethod(call.function, methods)}${end});\n`),
  ].join("");
}

function writeFallback(middleware: readonly MiddlewareModel[], methods: MethodNames): string {
  if (middleware.length === 0) return PLAIN_FALLBACK;
  const uses = middleware.map((one) => `${writeUse("unanswered", one, methods)}\n`).join("");
  return `// These functions stand below a route, so they also get the requests that no route answers.
var unanswered = ((IApplicationBuilder)app).New();

${uses}// Answer 404, not 405, when a path exists but has no route for the method.
unanswered.Run(context => Results.NotFound().ExecuteAsync(context));
app.MapFallback("{*path}", unanswered.Build());`;
}

const PLAIN_FALLBACK = `// Answer 404, not 405, when a path exists but has no route for the method.
app.MapFallback("{*path}", () => Results.NotFound());`;

const BODY_MIDDLEWARE = `// Read JSON bodies, and answer 400 when the JSON is broken, before any route does.
app.UseJsonBody();

`;

const UNPACK_MIDDLEWARE = `app.UseRequestDecompression();

`;

const CHANGE_MIDDLEWARE = `// Answer one request at a time, as Node.js does, because requests change the data.
app.UseOneAtATime();

`;
