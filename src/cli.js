import { parseArgs } from "node:util";

export const DEFAULT_URL = "wss://api.aceituno.io/listen/v1";

export const HELP = `Usage: aceituno listen --to <url or port>

Forwards the events of one Aceituno source to your local server.

  --to       where to send them, e.g. http://localhost:3000/webhooks or 3000
  --token    the listen token (better: set ACEITUNO_LISTEN_TOKEN)

Create the token in the dashboard: open the source, choose
"My computer (CLI)" as its destination and create a listen token.`;

function target(to) {
  if (/^\d+$/.test(to)) return `http://localhost:${to}/`;
  try {
    const url = new URL(to);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function parseCommand(argv, env) {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: { to: { type: "string" }, token: { type: "string" }, help: { type: "boolean" } },
    });
  } catch (error) {
    return { error: error.message };
  }
  const [command] = parsed.positionals;
  if (!command || parsed.values.help) return { command: "help" };
  if (command !== "listen") return { error: `Unknown command "${command}".\n\n${HELP}` };
  if (!parsed.values.to) return { error: `Say where to send the events with --to.\n\n${HELP}` };
  const to = target(parsed.values.to);
  if (!to) return { error: "--to needs an http or https address, or just a port." };
  const token = parsed.values.token ?? env.ACEITUNO_LISTEN_TOKEN;
  if (!token) return { error: "Set ACEITUNO_LISTEN_TOKEN to the listen token from the dashboard, or pass --token." };
  return { command: "listen", target: to, token, url: env.ACEITUNO_LISTEN_URL ?? DEFAULT_URL };
}
