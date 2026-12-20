import { eventName, forward } from "./forward.js";

const FIRST_DELAY_MS = 1000;
const MAX_DELAY_MS = 30000;
const UNAUTHORIZED = 4001;

function time() {
  return new Date().toTimeString().slice(0, 8);
}

export function createListener({
  url,
  token,
  target,
  WebSocketImpl = WebSocket,
  fetchImpl = fetch,
  log = console.log,
  onFatal = () => {},
  setTimer = setTimeout,
}) {
  let delay = FIRST_DELAY_MS;

  async function handle(socket, request) {
    const body = Buffer.from(request.body ?? "", "base64");
    const started = Date.now();
    const result = await forward({ headers: request.headers ?? {}, body }, target, fetchImpl);
    const name = eventName(request.headers ?? {}, body);
    if ("error" in result) {
      socket.send(JSON.stringify({ type: "response", id: request.id, error: result.error }));
      log(`${time()}  ${name}  → failed: ${result.error} (is your server running on ${target}?)`);
    } else {
      socket.send(
        JSON.stringify({
          type: "response",
          id: request.id,
          status: result.status,
          body: result.body.toString("base64"),
        }),
      );
      log(`${time()}  ${name}  → ${result.status} in ${Date.now() - started} ms`);
    }
  }

  function connect() {
    const socket = new WebSocketImpl(url);
    socket.onopen = () => socket.send(JSON.stringify({ type: "hello", token }));
    socket.onmessage = (message) => {
      let data;
      try {
        data = JSON.parse(message.data);
      } catch {
        return;
      }
      if (data.type === "ready") {
        delay = FIRST_DELAY_MS;
        log(`Listening. Events go to ${target}. Press Ctrl+C to stop.`);
      } else if (data.type === "request") {
        handle(socket, data);
      }
    };
    socket.onclose = (event) => {
      if (event.code === UNAUTHORIZED) {
        onFatal(event.reason);
        return;
      }
      log(`Connection lost. Reconnecting in ${delay / 1000} s…`);
      setTimer(connect, delay);
      delay = Math.min(delay * 2, MAX_DELAY_MS);
    };
    socket.onerror = () => {};
  }

  return { start: connect };
}
