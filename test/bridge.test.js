import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { PassThrough } from "node:stream";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { bridge, demoKey } from "../bridge.js";

let url, answer, seen;
const upstream = createServer(async (req, res) => {
  let body = "";
  for await (const part of req) body += part;
  const message = JSON.parse(body);
  seen.push({ headers: req.headers, message });
  await answer(message, res);
});
const reply = (res, value, status = 200) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(value));
before(() => new Promise((done) => upstream.listen(0, "127.0.0.1", () => ((url = `http://127.0.0.1:${upstream.address().port}/mcp`), done()))));
after(() => upstream.close());
beforeEach(() => {
  seen = [];
  answer = ({ id, method }, res) => reply(res, { jsonrpc: "2.0", id, result: method === "initialize" ? { protocolVersion: "2025-06-18", instructions: "Quote first." } : { method } });
});
async function run(lines, options = {}) {
  const input = new PassThrough(),
    output = new PassThrough(),
    logs = [];
  const chunks = [];
  output.on("data", (c) => chunks.push(c));
  input.end(lines.map((v) => (typeof v === "string" ? v : JSON.stringify(v)) + "\n").join(""));
  await bridge({ key: "ap_test", version: "9.9.9", url, input, output, log: (v) => logs.push(v), ...options });
  return { out: Buffer.concat(chunks).toString().split("\n").filter(Boolean).map((v) => JSON.parse(v)), logs };
}
const start = { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } };
const call = (id, name = "account") => ({ jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: {} } });

test("messages reach the server with the key, and replies come back", async () => {
  const { out, logs } = await run([start, { jsonrpc: "2.0", method: "notifications/initialized" }, { jsonrpc: "2.0", id: "b", method: "tools/list" }]);
  assert.deepEqual(out, [
    { jsonrpc: "2.0", id: 1, result: { protocolVersion: "2025-06-18", instructions: "Quote first." } },
    { jsonrpc: "2.0", id: "b", result: { method: "tools/list" } },
  ]);
  assert.equal(seen.length, 2);
  assert.ok(seen.every((s) => s.headers.authorization === "Bearer ap_test" && s.headers["user-agent"] === "askpull-mcp/9.9.9"));
  assert.deepEqual(seen.map((s) => s.headers["mcp-protocol-version"]), [undefined, "2025-06-18"]);
  assert.deepEqual(logs, []);
});

test("without a key the demo key is used, and the model is told so", async () => {
  for (const key of [undefined, "", "  ", "${ASKPULL_KEY}", "your_key_here"]) {
    seen = [];
    const { out, logs } = await run([start], { key });
    assert.equal(seen[0].headers.authorization, "Bearer " + demoKey, String(key));
    assert.match(out[0].result.instructions, /samples.*Quote first\.$/);
    assert.match(logs[0], /ASKPULL_KEY is not set/);
  }
  const quoted = await run([start], { key: ' "ap_quoted" ' });
  assert.equal(seen.at(-1).headers.authorization, "Bearer ap_quoted");
  assert.equal(quoted.out[0].result.instructions, "Quote first.");
  assert.match((await run([start], { key: "sk-other" })).logs[0], /starts with ap_/);
});

test("slow calls do not hold up others", async () => {
  answer = async ({ id }, res) => {
    if (id === 1) await new Promise((done) => setTimeout(done, 150));
    reply(res, { jsonrpc: "2.0", id, result: {} });
  };
  const { out } = await run([call(1), call(2)]);
  assert.deepEqual(out.map((v) => v.id), [2, 1]);
});

test("every request gets an answer, whatever the server does", async () => {
  answer = (_, res) => res.writeHead(502).end("<html>");
  assert.match((await run([call(1)])).out[0].error.message, /HTTP 502.*same idempotency_key/);
  answer = (_, res) => reply(res, { error: "rate_limited" }, 429);
  assert.match((await run([call(1)])).out[0].error.message, /rate_limited/);
  answer = ({ id }, res) => reply(res, { jsonrpc: "2.0", id, result: { isError: true } }, 401);
  const refused = (await run([call(1), start])).out;
  assert.match(refused[0].result.content[0].text, /does not accept this ASKPULL_KEY/);
  assert.equal(refused[1].error.code, -32001);
  answer = () => {};
  assert.match((await run([call(1)], { timeout: 50 })).out[0].error.message, /too long/);
  assert.match((await run([call(1)], { url: "http://127.0.0.1:9/" })).out[0].error.message, /could not be reached/);
});

test("the key does not follow a redirect", async () => {
  answer = (_, res) => res.writeHead(307, { Location: url }).end();
  assert.match((await run([call(1)])).out[0].error.message, /could not be reached/);
  assert.equal(seen.length, 1);
});

test("broken lines are refused without a request", async () => {
  const { out } = await run(["{", "[]", "3", "null", "", { jsonrpc: "2.0", id: 5, result: {} }, { jsonrpc: "2.0", id: 6 }]);
  assert.deepEqual(out.map((v) => v.error.code), [-32700, -32600, -32600, -32600, -32600]);
  assert.equal(seen.length, 0);
});

test("the command prints its version and help, and nothing on standard output otherwise", async () => {
  const command = (...args) =>
    new Promise((done) => {
      const child = spawn(process.execPath, [fileURLToPath(new URL("../bin.js", import.meta.url)), ...args], { env: { PATH: process.env.PATH } });
      const got = { out: "", err: "" };
      child.stdout.on("data", (c) => (got.out += c));
      child.stderr.on("data", (c) => (got.err += c));
      child.on("close", (code) => done({ ...got, code }));
      child.stdin.end();
    });
  const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  assert.deepEqual(await command("--version"), { out: version + "\n", err: "", code: 0 });
  assert.match((await command("--help")).err, /ASKPULL_KEY/);
  assert.equal((await command("nonsense")).code, 1);
  const quiet = await command();
  assert.deepEqual([quiet.out, quiet.code], ["", 0]);
});
