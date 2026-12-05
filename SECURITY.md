# Security

## Current boundaries

The hardened API requires device-scoped Bearer credentials, validates telemetry, limits request sizes and request rates, and defaults to loopback binding. MongoDB credentials and distinct device tokens must remain outside Git. Device credentials currently grant both read and write access for that device; separate roles and token lifecycle management remain future work.

Do not expose the service publicly without TLS, gateway protections, access review and live integration testing. The in-memory limiter is per process and per IP; proxy deployments need trusted proxy configuration and shared enforcement. CORS does not replace authorization. Do not process real personal or biometric observations until consent, retention and access policies are established.

## Reporting vulnerabilities

Report security concerns privately through GitHub vulnerability reporting if enabled, or contact the maintainer privately. Include affected revision, impact and safe reproduction steps. Never publish credentials, personal records or exploit details in public issues.

These controls are not a completed security audit.
