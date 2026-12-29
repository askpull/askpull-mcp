#!/usr/bin/env node
// Starts the bridge between an MCP client on this computer and the AskPull server.
import { readFileSync } from "node:fs";
import { bridge } from "./bridge.js";

const { version } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
const [option] = process.argv.slice(2);
if (option === "--version" || option === "-v") console.log(version);
else if (option) {
  console.error(`askpull-mcp ${version}

A local (stdio) MCP server for AskPull. MCP clients start it, there is nothing to type here.

  ASKPULL_KEY   your key from https://askpull.app/console#/keys
                Without it the public demo key is used, which returns stored sample answers.

Setup: https://github.com/askpull/askpull-mcp`);
  process.exitCode = option === "--help" || option === "-h" ? 0 : 1;
} else await bridge({ key: process.env.ASKPULL_KEY, version });
