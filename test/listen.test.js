import { test } from "node:test";
import assert from "node:assert/strict";
import { createListener } from "../src/listen.js";

class FakeSocket {
  static instances = [];

  constructor(url) {
    this.url = url;
    this.sent = [];
    FakeSocket.instances.push(this);
  }

  send(text) {
    this.sent.push(JSON.parse(text));
  }

  close() {}

  open() {
    this.onopen?.();
  }

  message(data) {
    this.onmessage?.({ data: JSON.stringify(data) });
  }

  closeWith(code, reason) {
    this.onclose?.({ code, reason });
  }
}

function setup(overrides = {}) {
  FakeSocket.instances = [];
  const lines = [];
  const timers = [];
  const fatal = [];
  const listener = createListener({
    url: "wss://api.example/listen/v1",
    token: "acl_token",
    target: "http://localhost:3000/webhooks",
    WebSocketImpl: FakeSocket,
    fetchImpl: async () => new Response("ok", { status: 200 }),
    log: (line) => lines.push(line),
    onFatal: (message) => fatal.push(message),
    setTimer: (fn, ms) => timers.push({ fn, ms }),
    ...overrides,
  });
  return { listener, lines, timers, fatal };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

test("says hello with its token as soon as it connects", () => {
  const { listener } = setup();
  listener.start();
  const socket = FakeSocket.instances[0];

  socket.open();

  assert.equal(socket.url, "wss://api.example/listen/v1");
  assert.deepEqual(socket.sent, [{ type: "hello", token: "acl_token" }]);
});

test("forwards each request and answers with the local server's response", async () => {
  const { listener, lines } = setup();
  listener.start();
  const socket = FakeSocket.instances[0];
  socket.open();
  socket.message({ type: "ready" });

  socket.message({
    type: "request",
    id: "7",
    headers: { "content-type": "application/json" },
    body: Buffer.from('{"type":"invoice.paid"}').toString("base64"),
  });
  await settle();
  await settle();

  assert.deepEqual(socket.sent[1], {
    type: "response",
    id: "7",
    status: 200,
    body: Buffer.from("ok").toString("base64"),
  });
  assert.match(lines.at(-1), /invoice\.paid .*200/);
});

test("answers with the error when the local server can't be reached", async () => {
  const refused = Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNREFUSED" } });
  const { listener, lines } = setup({
    fetchImpl: async () => {
      throw refused;
    },
  });
  listener.start();
  const socket = FakeSocket.instances[0];
  socket.open();

  socket.message({ type: "request", id: "1", headers: {}, body: "" });
  await settle();
  await settle();

  assert.deepEqual(socket.sent[1], { type: "response", id: "1", error: "econnrefused" });
  assert.match(lines.at(-1), /is your server running on http:\/\/localhost:3000\/webhooks/);
});

test("reconnects after a dropped connection, waiting longer each time", () => {
  const { listener, timers } = setup();
  listener.start();

  FakeSocket.instances[0].closeWith(1006, "");
  timers.at(-1).fn();
  FakeSocket.instances[1].closeWith(1006, "");

  assert.equal(FakeSocket.instances.length, 2);
  assert.deepEqual(
    timers.map((t) => t.ms),
    [1000, 2000],
  );
});

test("waits only a second again once a connection was ready", () => {
  const { listener, timers } = setup();
  listener.start();
  FakeSocket.instances[0].closeWith(1006, "");
  timers.at(-1).fn();
  const second = FakeSocket.instances[1];
  second.open();
  second.message({ type: "ready" });

  second.closeWith(1001, "");

  assert.equal(timers.at(-1).ms, 1000);
});

test("stops for good when the token is refused", () => {
  const { listener, timers, fatal } = setup();
  listener.start();

  FakeSocket.instances[0].closeWith(4001, "The listen token is not valid.");

  assert.deepEqual(fatal, ["The listen token is not valid."]);
  assert.equal(timers.length, 0);
});
