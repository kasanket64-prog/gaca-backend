# (Project) GACA — Device Telemetry Backend

A small Express and MongoDB prototype that stores device observations and retrieves recent readings for a dashboard.

## Architecture

```mermaid
flowchart LR
    D[Device client] --> A[Express API]
    A --> M[(MongoDB)]
    M --> A
    A --> V[Dashboard client]
```

## API

| Method | Route | Purpose |
| --- | --- | --- |
| POST | /api/data | Store device_id, voice, face and session observations |
| GET | /api/dashboard/:device_id | Retrieve up to 100 recent records for a device |

## Local setup

Install Node.js and provision a test MongoDB database. Run npm install, set MONGODB_URI in the shell, and run npm start. PORT defaults to 5000. Keep the database connection string outside Git.

## Current limitations

The current server has no authentication or device-level authorization, allows broad CORS access and lacks explicit request validation and rate limiting. Do not expose it publicly or process real personal or biometric data. Dashboard integration and automated tests have not been verified.

## Next steps

Add authentication, device authorization, bounded input validation, restrictive CORS, safe error handling and regression tests before deployment.
