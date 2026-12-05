# (Project) GACA — Device Telemetry Backend

An Express and MongoDB prototype for storing device observations and retrieving recent readings for a dashboard.

## Architecture

```mermaid
flowchart LR
    D[Device client] --> A[Authenticated Express API]
    A --> M[(MongoDB)]
    M --> A
    A --> V[Authorized dashboard client]
```

## API

Both routes require an Authorization header containing a Bearer token assigned to the requested device.

| Method | Route | Purpose |
| --- | --- | --- |
| POST | /api/data | Store device_id, voice, face and session observations |
| GET | /api/dashboard/:device_id | Retrieve up to 100 recent observations for the authorized device |

The three observation fields must be finite JSON numbers. The device identifier must be 1–80 characters, containing only ASCII letters, digits, underscores or hyphens. Extra fields are ignored; timestamps are assigned by the server.

## Local setup

Install Node.js 22 and provision an isolated MongoDB test database.

```sh
npm install
```

Set these environment variables in the shell or your deployment's secret configuration:

| Variable | Purpose |
| --- | --- |
| MONGODB_URI | MongoDB connection string (required) |
| DEVICE_KEYS_JSON | JSON object mapping each device ID to a unique secret of at least 32 characters (required) |
| ALLOWED_ORIGINS | Comma-separated trusted browser origins; empty by default |
| HOST | Network bind address; defaults to 127.0.0.1 |
| PORT | Server port; defaults to 5000 |

Generate a distinct random token for each device using a cryptographically secure generator (for example, Node's crypto.randomBytes(32).toString("hex")). Do not commit tokens or database credentials.

```sh
npm start
node --test tests/api.test.js
```

Clients must migrate from the former unauthenticated API to device-scoped Bearer credentials. Do not embed privileged tokens in public frontend bundles.

## Security boundaries

Requests are limited to 16 KB and 120 requests per minute per IP in a single server process. Credentials are checked against the requested device. CORS is restricted to configured origins; it is not an authentication control.

Use TLS and an appropriately configured gateway before remote access. Shared rate limiting, separate read/write roles, credential rotation, database retention, live database tests and physical device integration remain follow-up requirements. The mock-model regression tests do not establish production security. Use synthetic observations only until privacy and deployment controls are validated.

See [SECURITY.md](SECURITY.md).
