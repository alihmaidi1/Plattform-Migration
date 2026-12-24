import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";

export interface Server {
  url: string;
  stop: () => Promise<void>;
}

export interface Request {
  method: string;
  path: string;
  /** The body, sent as JSON even when it is not valid JSON. */
  sent?: string | Buffer;
  headers?: Record<string, string>;
}

export interface Observed {
  status: number;
  contentType: string | null;
  body: unknown;
}

/** Runs a command and gives what it printed when it fails. */
export async function runCommand(command: string, ...args: string[]): Promise<void> {
  const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
  const readOutput = collectOutput(child);
  const [code] = (await once(child, "close")) as [number | null];
  if (code !== 0) throw new Error(`${command} ${args.join(" ")} failed\n${readOutput()}`);
}

export async function startExpress(file: string): Promise<Server> {
  const port = await findFreePort();
  return startServer(process.execPath, [file], port, { PORT: port });
}

export async function startAspNet(dll: string): Promise<Server> {
  const port = await findFreePort();
  return startServer("dotnet", [dll, "--urls", `http://127.0.0.1:${port}`], port);
}

export async function observe({ url }: Server, request: Request): Promise<Observed> {
  const { method, path, sent, headers = { "content-type": "application/json" } } = request;
  const response = await fetch(url + path, {
    method,
    ...(sent === undefined ? {} : { headers, body: sent }),
  });
  const contentType = response.headers.get("content-type");
  const text = await response.text();
  const isJson = /^application\/(problem\+)?json/.test(contentType ?? "") && text !== "";
  return {
    status: response.status,
    contentType,
    body: isJson ? JSON.parse(hideTrace(text)) : text,
  };
}

/** ASP.NET Core puts a new number into each of its own error messages. */
function hideTrace(text: string): string {
  return text.replace(/"traceId":"00-[\da-f]{32}-[\da-f]{16}-0[01]"/, '"traceId":"new"');
}

async function startServer(
  command: string,
  args: string[],
  port: string,
  env: Record<string, string> = {},
): Promise<Server> {
  const url = `http://127.0.0.1:${port}`;
  const child = spawn(command, args, {
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const readOutput = collectOutput(child);
  await once(child, "spawn"); // rejects when the command does not exist

  const hasEnded = () => child.exitCode !== null || child.signalCode !== null;
  const stop = async () => {
    if (hasEnded()) return;
    const exited = once(child, "exit");
    child.kill();
    await exited;
  };
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline && !hasEnded()) {
    if (await answers(url)) return { url, stop };
    await delay(100);
  }
  await stop();
  throw new Error(`${command} did not start at ${url}\n${readOutput()}`);
}

async function answers(url: string): Promise<boolean> {
  try {
    await fetch(url);
    return true;
  } catch {
    return false;
  }
}

function collectOutput(child: ReturnType<typeof spawn>): () => string {
  let output = "";
  for (const stream of [child.stdout, child.stderr]) {
    stream?.on("data", (chunk: Buffer) => {
      output += chunk.toString();
    });
  }
  return () => output;
}

async function findFreePort(): Promise<string> {
  const server = createServer().listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  server.close();
  if (address === null || typeof address === "string") throw new Error("No free port was found");
  return String(address.port);
}
