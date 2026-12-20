#!/usr/bin/env node
import { HELP, parseCommand } from "../src/cli.js";
import { createListener } from "../src/listen.js";

const parsed = parseCommand(process.argv.slice(2), process.env);

if (parsed.error) {
  console.error(parsed.error);
  process.exit(2);
} else if (parsed.command === "help") {
  console.log(HELP);
} else {
  createListener({
    url: parsed.url,
    token: parsed.token,
    target: parsed.target,
    onFatal: (reason) => {
      console.error(reason || "Aceituno refused the connection.");
      process.exit(1);
    },
  }).start();
}
