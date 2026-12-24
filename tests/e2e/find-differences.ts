import { isDeepStrictEqual } from "node:util";
import type { Observed, Request } from "./servers.js";

/** The answers of both servers to one request. */
export interface Answers {
  request: Request;
  source: Observed;
  target: Observed;
}

/** A request with the two different answers that it should get. */
export interface AcceptedDifference {
  request: Request;
  /** Only the status, with no content type and an empty body, for an error page. */
  express: Observed;
  aspNet: Observed;
  reason: string;
}

export interface Difference {
  problem: string;
  request: Request;
  source?: Observed;
  target?: Observed;
}

/** Finds every answer that is neither the same nor accepted, and every accepted one that is not true. */
export function findDifferences(
  answers: readonly Answers[],
  accepted: readonly AcceptedDifference[] = [],
): Difference[] {
  return [
    ...accepted.flatMap((entry) => checkEntry(entry, answers)),
    ...answers.flatMap((answer) => {
      const entry = accepted.find(({ request }) => isDeepStrictEqual(request, pickRequest(answer)));
      const problem = entry ? compareWithEntry(answer, entry) : compareAnswers(answer);
      return problem === undefined ? [] : [{ problem, ...answer }];
    }),
  ];
}

function checkEntry(entry: AcceptedDifference, answers: readonly Answers[]): Difference[] {
  const { request, express, aspNet } = entry;
  const count = answers.filter((answer) => isDeepStrictEqual(pickRequest(answer), request)).length;
  if (count !== 1) return [{ problem: `Accepted, but sent ${String(count)} times`, request }];
  if (isDeepStrictEqual(express, aspNet)) {
    return [{ problem: "Accepted, but both answers are the same", request }];
  }
  return [];
}

function compareWithEntry({ source, target }: Answers, entry: AcceptedDifference) {
  if (!isDeepStrictEqual(hidePage(source), entry.express))
    return "Express gives another answer than accepted";
  if (!isDeepStrictEqual(target, entry.aspNet))
    return "ASP.NET Core gives another answer than accepted";
  return undefined;
}

function compareAnswers({ source, target }: Answers): string | undefined {
  return isDeepStrictEqual(target, hidePage(source)) ? undefined : "The answers differ";
}

/** Express sends an error as an HTML page, and the generated project sends only its status. */
function hidePage(answer: Observed): Observed {
  const isErrorPage = answer.status >= 400 && answer.contentType?.startsWith("text/html");
  return isErrorPage ? { status: answer.status, contentType: null, body: "" } : answer;
}

/** The request without what a fixture stores next to it, such as the expected status. */
function pickRequest({ request }: Answers): Request {
  const { method, path, sent, headers } = request;
  return {
    method,
    path,
    ...(sent === undefined ? {} : { sent }),
    ...(headers === undefined ? {} : { headers }),
  };
}
