# aceituno

Receive your Aceituno webhooks on your computer while you develop.

```sh
export ACEITUNO_LISTEN_TOKEN=acl_...
npx aceituno listen --to http://localhost:3000/webhooks
```

1. In the Aceituno dashboard, set a source's destination to **My computer (CLI)**.
2. Create a listen token there. It is shown once.
3. Run the command above with Node.js 22 or newer. `--to` takes your local address, or just a port.

Each event is posted to your local server with the provider's headers and Aceituno's signature headers, and your server's answer shows up in the dashboard as the delivery attempt. Events wait while the CLI isn't running and arrive in order when you start it again.

## Options

| Option | Environment variable | |
|---|---|---|
| `--to <url or port>` | | Where to send each event. Required. |
| `--token <token>` | `ACEITUNO_LISTEN_TOKEN` | The listen token. |
| | `ACEITUNO_LISTEN_URL` | The server to connect to. Defaults to `wss://api.aceituno.io/listen/v1`. |

Guide: https://aceituno.io/docs/develop-locally
