# Gather Frontend Dependency Security Assessment

## Issue #73

**Responsible developer:** Youssef Tawfik  
**Assessment date:** December 20, 2026

## Audit Results

- Total dependencies: 1,351
- Critical vulnerabilities: 0
- High vulnerabilities: 0
- Moderate vulnerabilities: 49
- Low vulnerabilities: 0

## Installed Dependency Versions

| Dependency | Version |
|---|---|
| react-scripts | 5.0.1 |
| css-what | 6.2.2 |
| glob | 7.2.3 |
| Jest | 27.5.1 |
| workbox-build | 6.6.0 |

## Security Findings

The 49 affected package entries originate from four underlying security advisories.

| Advisory | Risk |
|---|---|
| GHSA-4x64-245j-54h4 | CSS selector scope escape and injection |
| GHSA-2xp8-p559-r942 | Stack exhaustion during CSS selector parsing |
| GHSA-9j36-46c5-8qff | Stack exhaustion during CSS selector serialization |
| GHSA-c6wh-w8c3-cv3g | Absolute file exclusion pattern bypass under specific path conditions |

The affected dependency chains include React Scripts, Jest, ESLint, Babel, Webpack, SVGO, CSSNano and Workbox.

## Risk Assessment

The identified dependencies are primarily associated with frontend compilation, automated testing, linting, asset optimization and build generation.

Processing untrusted CSS selectors could cause unintended selector behavior or resource exhaustion. Incorrect file exclusion behavior could result in unintended file processing or inclusion in generated artifacts.

Direct production exploitability has not been established. The remaining vulnerabilities must not be considered fully resolved.

## Remediation Decision

The automated audit recommends a breaking downgrade from React Scripts 5.0.1 to 4.0.3 for 33 affected package entries. The remaining 16 entries indicate available fixes whose compatibility requires further verification.

Following the team leader's approved approach, breaking dependency changes are deferred to preserve frontend compatibility and stability.

No forced dependency changes were applied during this assessment.

## Recommended Risk Controls

- Use trusted source files and build inputs.
- Review external SVG and CSS assets before inclusion.
- Review generated production artifacts for unintended files.
- Maintain the existing dependency lockfile.
- Continue periodic dependency security audits.
- Evaluate compatible dependency updates through automated regression testing.
- Reassess outstanding vulnerabilities when compatible fixes become available.

## Verification Commands

- npm audit
- npm audit --json
- npm ls react-scripts css-what glob --all

## Conclusion

The dependency security assessment and residual risk documentation have been completed.

The audit reports zero critical and zero high-severity vulnerabilities. The 49 moderate findings remain documented and unresolved under the approved compatibility-preserving approach.

Issue #73 may be closed upon recording this assessment, without representing the outstanding vulnerabilities as remediated.

## Updated Security Assessment — December 26, 2026

The latest production-dependency audit reported:

| Component | High | Moderate |
|---|---:|---:|
| Backend | 2 | 0 |
| Frontend | 4 | 11 |

Backend findings involve mysql2 through Prisma. Gather uses PostgreSQL, but the dependency findings remain unresolved.

Frontend findings involve css-what, domutils and related build-tool dependencies.

Direct production exploitability has not been established.

Forced audit fixes would introduce breaking Prisma or React Scripts downgrades. No forced dependency changes have been applied.

Backend typechecking, Prisma Client generation, backend compilation and frontend production compilation completed without reported errors.

Compatible remediation and isolated regression testing remain pending before final release.

This assessment supersedes the earlier vulnerability counts.

## Audit Repeated on December 30, 2026

The counts did not change: 2 high in the backend, and 4 high and 11 moderate in the frontend. There are no critical findings.

- Backend: `mysql2`, installed through `prisma`. Gather uses PostgreSQL.
- Frontend: `css-select`, `domutils`, `htmlparser2` and `renderkid`, which belong to the build tools.

The findings are still open. The automatic fix for the backend needs a new major version of Prisma, so it was not applied.

## Backend Fixed on December 30, 2026

- Backend: `mysql2` was updated to 3.27.0 with an override in `backend/package.json`. Prisma stays on version 7. The backend audit now reports 0 findings.
- Frontend: 5 high and 11 moderate findings. `html-minifier-terser` was added to the list since the last audit. The other high findings are `css-select`, `domutils`, `htmlparser2` and `renderkid`. They belong to the build tools of `react-scripts`. `html-minifier-terser` has no fixed version yet, and the automatic fix for the others would downgrade `react-scripts` to 3.3.0.

The frontend findings are still open. Removing them means replacing `react-scripts`.
