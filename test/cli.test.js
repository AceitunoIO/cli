import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCommand, DEFAULT_URL } from "../src/cli.js";

test("reads listen with its target and the token from the environment", () => {
  assert.deepEqual(
    parseCommand(["listen", "--to", "http://localhost:3000/webhooks"], { ACEITUNO_LISTEN_TOKEN: "acl_env" }),
    { command: "listen", target: "http://localhost:3000/webhooks", token: "acl_env", url: DEFAULT_URL },
  );
});

test("takes a port alone as a local address", () => {
  assert.equal(
    parseCommand(["listen", "--to", "3000"], { ACEITUNO_LISTEN_TOKEN: "acl_env" }).target,
    "http://localhost:3000/",
  );
});

test("prefers the token flag and lets the address be overridden", () => {
  const parsed = parseCommand(["listen", "--to", "http://localhost:1/", "--token", "acl_flag"], {
    ACEITUNO_LISTEN_TOKEN: "acl_env",
    ACEITUNO_LISTEN_URL: "ws://localhost:3000/listen/v1",
  });
  assert.equal(parsed.token, "acl_flag");
  assert.equal(parsed.url, "ws://localhost:3000/listen/v1");
});

test("explains what is missing", () => {
  assert.match(parseCommand(["listen"], { ACEITUNO_LISTEN_TOKEN: "acl" }).error, /--to/);
  assert.match(parseCommand(["listen", "--to", "3000"], {}).error, /ACEITUNO_LISTEN_TOKEN/);
  assert.match(parseCommand(["listen", "--to", "ftp://x"], { ACEITUNO_LISTEN_TOKEN: "acl" }).error, /http/);
  assert.match(parseCommand(["deploy"], {}).error, /Unknown command/);
});

test("shows help without a command", () => {
  assert.equal(parseCommand([], {}).command, "help");
  assert.equal(parseCommand(["--help"], {}).command, "help");
});
