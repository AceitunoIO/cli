import { test } from "node:test";
import assert from "node:assert/strict";
import {
  forward,
  forwardedHeaders,
  errorCode,
  eventName,
  MAX_RESPONSE_BYTES,
} from "../src/forward.js";

test("drops the headers that belong to Aceituno's own connection", () => {
  assert.deepEqual(
    forwardedHeaders({
      host: "api.aceituno.io",
      "content-length": "12",
      connection: "keep-alive",
      "transfer-encoding": "chunked",
      "content-type": "application/json",
      "webhook-signature": "v1,abc",
      "stripe-signature": "t=1,v1=x",
    }),
    {
      "content-type": "application/json",
      "webhook-signature": "v1,abc",
      "stripe-signature": "t=1,v1=x",
    },
  );
});

test("posts the event to the local server and returns its answer", async () => {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    return new Response("thanks", { status: 201 });
  };

  const result = await forward(
    { headers: { "content-type": "application/json" }, body: Buffer.from('{"a":1}') },
    "http://localhost:3000/webhooks",
    fetchImpl,
  );

  assert.equal(result.status, 201);
  assert.equal(result.body.toString(), "thanks");
  assert.equal(calls[0].url, "http://localhost:3000/webhooks");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(Buffer.from(calls[0].init.body).toString(), '{"a":1}');
  assert.equal(calls[0].init.headers["content-type"], "application/json");
  assert.equal(calls[0].init.redirect, "manual");
});

test("keeps only the start of a long answer", async () => {
  const fetchImpl = async () =>
    new Response("x".repeat(MAX_RESPONSE_BYTES + 10), { status: 200 });

  const result = await forward({ headers: {}, body: Buffer.alloc(0) }, "http://localhost:1", fetchImpl);

  assert.equal(result.body.length, MAX_RESPONSE_BYTES);
});

test("reports why the local request failed", async () => {
  const refused = Object.assign(new TypeError("fetch failed"), {
    cause: { code: "ECONNREFUSED" },
  });
  const result = await forward({ headers: {}, body: Buffer.alloc(0) }, "http://localhost:1", async () => {
    throw refused;
  });

  assert.deepEqual(result, { error: "econnrefused" });
});

test("names the errors Aceituno understands and nothing else", () => {
  const withCode = (code) => Object.assign(new Error("x"), { cause: { code } });
  assert.equal(errorCode(withCode("ECONNREFUSED")), "econnrefused");
  assert.equal(errorCode(withCode("ENOTFOUND")), "nxdomain");
  assert.equal(errorCode(withCode("ECONNRESET")), "econnreset");
  assert.equal(errorCode(Object.assign(new Error("x"), { name: "TimeoutError" })), "timeout");
  assert.equal(errorCode(withCode("EWHATEVER")), "local_request_failed");
});

test("names the event from the provider's usual places", () => {
  assert.equal(eventName({}, Buffer.from('{"type":"invoice.paid"}')), "invoice.paid");
  assert.equal(eventName({ "x-github-event": "push" }, Buffer.from("{}")), "push");
  assert.equal(eventName({ "x-shopify-topic": "orders/create" }, Buffer.from("{}")), "orders/create");
  assert.equal(eventName({}, Buffer.from("not json")), "event");
});
