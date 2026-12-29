// Passes MCP messages from standard input to the AskPull server and writes the replies to
// standard output, one JSON message per line. The tools live on the server, so this
// package does not need an update when a platform is added.
import { createInterface } from "node:readline";

export const server = "https://mcp.askpull.app/mcp";
// Public and free. It always returns the same stored sample answers.
export const demoKey = "ap_demo-real-samples-free";
const demoNote =
  "No ASKPULL_KEY is set, so the public demo key is in use. Whatever is asked, ask returns the same stored task with sample answers, and nothing is collected or charged. Tell the user that these are samples and not an answer to their question. For live answers they create a key at https://askpull.app/console#/keys and set it as ASKPULL_KEY.";

export async function bridge({ key, version, url = server, input = process.stdin, output = process.stdout, log = (text) => console.error(text), timeout = 180_000 }) {
  // Settings screens often leave spaces, quotes or an unfilled placeholder behind.
  key = (key ?? "").trim().replace(/^(["'])(.*)\1$/, "$2");
  const demo = !key || /^\$\{.*\}$|^your[_-]/i.test(key);
  if (demo) log("askpull-mcp: ASKPULL_KEY is not set. Using the public demo key, which returns stored samples.");
  else if (!/^ap_[\w-]+$/.test(key)) log("askpull-mcp: ASKPULL_KEY does not look like an AskPull key, which starts with ap_.");
  let protocol;
  const send = (message) => output.write(JSON.stringify(message) + "\n");
  const fail = (id, code, message) => send({ jsonrpc: "2.0", id, error: { code, message } });

  async function pass(message) {
    const { id, method } = message;
    let res, reply;
    try {
      res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          Authorization: "Bearer " + (demo ? demoKey : key),
          "User-Agent": "askpull-mcp/" + version,
          ...(protocol && method !== "initialize" && { "MCP-Protocol-Version": protocol }),
        },
        body: JSON.stringify(message),
        redirect: "error", // the key must never follow a redirect to another address
        signal: AbortSignal.timeout(timeout),
      });
      reply = await res.json();
    } catch (e) {
      // Not sent again here: only the client knows whether repeating a call is safe.
      const why = res ? `AskPull answered with HTTP ${res.status}` : e?.name === "TimeoutError" ? "AskPull took too long to answer" : "AskPull could not be reached";
      return fail(id, -32603, `${why}. If this was a paid call, repeat it with the same idempotency_key.`);
    }
    if (res.status === 401)
      return send({ jsonrpc: "2.0", id, ...(method === "tools/call" ? { result: { isError: true, content: [{ type: "text", text: "AskPull does not accept this ASKPULL_KEY. Check it at https://askpull.app/console#/keys, then restart the MCP server." }] } } : { error: { code: -32001, message: "AskPull does not accept this ASKPULL_KEY" } }) });
    if (reply?.jsonrpc !== "2.0" || reply.id !== id) return fail(id, -32603, typeof reply?.error === "string" ? "AskPull refused the message: " + reply.error : `AskPull answered with HTTP ${res.status}`);
    if (method === "initialize" && reply.result) {
      protocol = reply.result.protocolVersion;
      if (demo) reply.result.instructions = [demoNote, reply.result.instructions].filter(Boolean).join(" ");
    }
    send(reply);
  }

  const running = new Set();
  for await (const line of createInterface({ input, crlfDelay: Infinity })) {
    if (!line.trim()) continue;
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      fail(null, -32700, "Parse error");
      continue;
    }
    if (message === null || typeof message !== "object" || Array.isArray(message) || typeof message.method !== "string") {
      // A reply to the server, or not a message at all. The server asks nothing of clients.
      if (!message?.result && !message?.error) fail(null, -32600, "Invalid Request");
      continue;
    }
    // Notifications need no answer, and the server keeps no session they could change.
    if (message.id === undefined) continue;
    const work = pass(message).finally(() => running.delete(work));
    running.add(work);
    // The version agreed on in the first message applies to all later ones.
    if (message.method === "initialize") await work;
  }
  await Promise.all(running);
}
