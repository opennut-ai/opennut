# Security

## Reporting a vulnerability

Please do not publish exploit details, credentials, personal data or private records in a public issue or pull request. If GitHub private vulnerability reporting is enabled for this repository, use it. Otherwise contact the repository maintainers privately through the maintainer contact route on their GitHub profile and share only the minimum information needed to reproduce the issue.

Please test only systems and accounts you own or have explicit permission to assess. Do not perform denial-of-service tests, access other people's data, or run intrusive scans against the live service.

## Deployment security checklist

Repository changes cannot prove that production infrastructure is configured securely. Before enabling public registration, accepting sensitive submissions or expanding traffic, maintainers should verify:

- Configure Vercel Firewall or an equivalent shared rate limiter for every public POST endpoint, including `/api/count`, the legacy `/api/network` route and any enabled community endpoints. Browser-origin and consent headers are not authentication and can be spoofed by non-browser clients.
- Keep community registration disabled until the private database, sender identity, secrets, access controls, delivery limits, monitoring, backup encryption, restore and deletion procedures have been reviewed and tested.
- Use TLS with certificate verification for database connections and a least-privilege database role. Never expose private tables through a public data API.
- Keep production secrets in the hosting provider's secret store. Do not put credentials, tokens, private contact details or request bodies in Git, build output or logs. Rotate any secret suspected of exposure.
- Enable GitHub Dependabot alerts and security updates, secret scanning and dependency review where available. Review dependency alerts and run dependency audits before releases.
- Review the deployed response headers and verify them on the production domain after deployment.
- Test backup restoration, rate-limit behaviour, abuse handling and deletion procedures in an isolated environment before launch.

## Scope and limitations

The Vercel configuration adds baseline browser security headers. It does not provide application authentication, distributed rate limiting, database hardening or proof of production configuration.

A Content Security Policy is intentionally not added in this change. The generated site includes an offline field guide with embedded inline styles; a policy should be introduced only after a complete asset and script inventory and compatibility tests. HSTS should also be confirmed at the deployed domain, including all subdomains, before enabling a long-lived policy.
