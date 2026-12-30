# Gather Frontend Security and Authentication Notes

> **Update:** the authentication branch described here was merged on 18 December 2026 in [PR #32](https://github.com/Yousseftawfik741/Gather-swe-project/pull/32). Sections 5, 15, 18 and 19 were written before that, so their "Pending" entries for publication and merge show the state at that time.

## 1. Project Configuration

- Project: Gather
- Framework: React
- Build tool: Create React App (CRA)
- React Scripts: 5.0.1
- React: 19.3.1
- React DOM: 19.3.1
- React Router DOM: 7.18.6
- Node.js: 22.17.0
- npm: 10.9.2
- Frontend language: JavaScript
- Backend communication: HTTP JSON API
- Local frontend port: 3000
- Local backend port: 5000

## 2. Historical Security Findings

During the initial dependency security investigation,
npm audit reported eight high-severity findings involving
two transitive dependency chains in the CRA 5 toolchain.

### 2.1 nth-check

- Severity: High
- Advisory: GHSA-rp65-9cf3-cjxr
- Dependency chain:
  react-scripts -> @svgr/webpack ->
  @svgr/plugin-svgo -> svgo -> css-select -> nth-check.
- Historical status: Investigated during initial setup.

### 2.2 webpack-dev-middleware

- Severity: High
- Advisory: GHSA-g84c-rxfj-3j2c
- Dependency chain:
  react-scripts -> webpack-dev-server ->
  webpack-dev-middleware.
- Historical status: Investigated during initial setup.

## 3. Historical Dependency Remediation

Create React App 5.0.1 was retained as the agreed
frontend build tool.

The original dependency overrides were:

- underscore: 1.13.8
- resolve-url-loader: 5.0.0
- @tootallnate/once: 2.0.1
- serialize-javascript: 7.1.4
- uuid: 11.1.1
- @svgr/webpack: 6.5.1
- webpack-dev-server: 5.2.7

Forced dependency changes were avoided because they
could introduce breaking changes to the existing
application and development toolchain.

### 3.1 CRA Compatibility Patch

The existing compatibility patch is located at:

patches/react-scripts+5.0.1.patch

The patch modifies:

- webpackDevServer.config.js
- scripts/start.js

The patch updates development-server middleware
configuration and improves server shutdown handling.

It is applied automatically through patch-package
during installation.

This compatibility patch is not itself a direct
security vulnerability remediation.

### 3.2 Tailwind YAML Lockfile Correction

A missing optional peer dependency entry for yaml@2.9.1
was identified during clean installation verification.

The corrected entry was located under:

node_modules/tailwindcss/node_modules/yaml

The correction was committed in:

93cf367 - fix(frontend): add missing Tailwind YAML peer dependency

This resolved the historical lockfile synchronization
problem and allowed clean installation to succeed.

## 4. Historical Verification Results

The initial frontend setup was verified on:

- Branch: chore/react-setup
- Commit: 93cf367
- Node.js: 22.17.0
- npm: 10.9.2

| Verification | Result |
|---|---|
| npm ci | Passed |
| CRA compatibility patch | Applied successfully |
| npm ls | Passed |
| npm audit | 0 vulnerabilities |
| Automated tests | 1 passed |
| Production build | Passed |
| Git working tree | Clean |

The installation installed 1,336 packages and audited
1,337 packages.

Dependency deprecation warnings were present but did
not prevent installation, testing or compilation.

The historical zero-vulnerability result applies only
to the dependency state verified at commit 93cf367.

It does not represent the current dependency status.

## 5. Authentication Branch Verification Context

- Verification period: December 8-9, 2026
- Branch: feature/auth-reusable-components
- Base commit: 24882b6
- Scope: Frontend authentication and related security
  improvements.
- Independent review: Completed on December 9, 2026.
- Integration status: Conditionally accepted.
- Final pull request approval and merge: Pending.
- Original reviewed base: 24882b6
- Synchronized integration base: 7cf2076

The authentication implementation was developed in an
isolated local workspace.

Existing CRA compatibility changes and dependency
overrides were preserved.

No unpublished Wedding discovery implementation or
shared design system changes are intended to be
included in this authentication package.

## 6. Updated Dependency Security Remediation

### 6.1 Findings Before Remediation

| Severity | Findings |
|---|---:|
| Critical | 2 |
| High | 3 |
| Moderate | 36 |
| Low | 0 |
| Total | 41 |

The underlying vulnerable dependencies included
cross-spawn, websocket-driver and glob.

### 6.2 Targeted Dependency Corrections

The following dependency overrides were added:

- cross-spawn: 7.1.2
- websocket-driver: 0.8.3

The dependency lockfile was regenerated using:

npm install --package-lock-only --ignore-scripts

A clean installation was subsequently performed:

npm ci

Installation results:

- Packages installed: 1,336
- Packages audited: 1,337
- Installation duration: 37 seconds
- CRA compatibility patch: Applied successfully
- Installation errors: None reported
- Dependency deprecation warnings: Present

The existing dependency overrides were preserved.

### 6.3 Installed Dependency Verification

The following commands were executed:

npm ls cross-spawn --all

npm ls websocket-driver --all

npm ls --depth=0

All reported cross-spawn installations resolved to
version 7.1.2.

All reported websocket-driver installations resolved
to version 0.8.3.

No missing or invalid top-level dependencies were
reported.

The websocket-driver override exceeds the originally
declared dependency range of SockJS 0.3.24.

Development-server WebSocket functionality was tested,
but SockJS-specific runtime behavior was not
independently exercised.

This compatibility limitation remains documented.

### 6.4 Updated Dependency Audit Results

The following audit commands were executed during
dependency verification:

npm audit

npm audit --omit=dev

npm audit --json

The latest standard audit was repeated on
December 9, 2026.

| Severity | Before | Current |
|---|---:|---:|
| Critical | 2 | 0 |
| High | 3 | 0 |
| Moderate | 36 | 37 |
| Low | 0 | 0 |
| Total | 41 | 37 |

The previously reported cross-spawn and
websocket-driver advisories were no longer present
in the updated audit.

The current frontend dependency tree is not
vulnerability-free.

### 6.5 Remaining Moderate Dependency Findings

- Package: glob
- Previously verified installed version: 7.2.3
- Reported affected range: 14.0.5 and below
- Severity: Moderate
- Advisory: GHSA-c6wh-w8c3-cv3g
- Advisory URL:
  https://github.com/advisories/GHSA-c6wh-w8c3-cv3g

The advisory concerns absolute ignore patterns being
silently bypassed when the root or current working
directory path contains braces.

The remaining findings propagate through dependency
chains involving Jest, ESLint, Workbox, rimraf,
test-exclude and other CRA tooling.

The 37 reported findings do not represent 37
independent underlying security advisories.

The earlier audit excluding devDependencies also
reported 37 moderate findings because CRA tooling
and associated dependencies are included in the
regular dependency tree.

The earlier forced remediation recommendation
proposed react-scripts 4.0.3.

The latest audit proposes react-scripts 1.1.5 and
explicitly identifies this as a breaking change.

The following command was intentionally not executed:

npm audit fix --force

A direct override from glob 7.2.3 to a newer major
version was not applied because compatibility with
the existing CRA toolchain has not been established.

The remaining advisory requires compatible remediation.

Omar Hatem temporarily accepted the documented
residual dependency risk on December 9, 2026,
for the independently reviewed configuration.

This acceptance is conditional and does not remove
the advisory or establish that the dependency
configuration is vulnerability-free.

No claim is made that the remaining advisory is
unexploitable.

## 7. Authentication Implementation

### 7.1 Reusable Authentication Components

Reusable authentication input components were
introduced:

- AuthInput.js
- PasswordInput.js

These components support consistent authentication
form behavior and presentation.

The existing Login and Registration pages were
updated to use the reusable authentication
components.

### 7.2 Authentication API Service

The authentication API service is located at:

src/services/authService.js

The service provides operations for:

- User login
- User registration
- Current-user retrieval
- User logout

Authentication requests use credential-inclusive
HTTP requests to support backend-managed cookies.

HTTP errors are represented through the
AuthApiError abstraction.

The frontend authentication implementation does not
store the access token in localStorage or
sessionStorage.

The backend remains responsible for token issuance,
validation, expiration and authorization.

### 7.3 Global Authentication Context

The authentication context is located at:

src/context/AuthContext.js

The context manages:

- Current authenticated user
- Authentication status
- Authentication loading state
- Authentication errors
- Login
- Registration
- Logout
- Session restoration
- Protected request handling

The authentication state distinguishes between:

- Loading
- Authenticated
- Unauthenticated
- Error

Request-version and lifecycle protections are used
to reduce stale authentication state updates.

Authentication mutation handling reduces overlapping
authentication operations.

### 7.4 Automatic Session Restoration

The authentication context attempts to restore the
current session using the backend current-user
endpoint.

A successful current-user response restores the
authenticated user state.

An unauthorized response clears the authenticated
user state.

Other verification failures are handled separately
from a confirmed unauthenticated session.

### 7.5 Login and Registration Integration

The Login and Registration pages are connected to
the global authentication context and authentication
API service.

The implementation supports:

- Client-side form validation
- Loading indicators
- Duplicate submission prevention
- Backend authentication error handling
- Successful authentication state updates
- Safe destination preservation

The backend remains responsible for authoritative
input validation and account security.

### 7.6 Authentication-Aware Navigation

The Navbar responds to the global authentication
state.

The implementation supports:

- Guest navigation
- Authenticated user navigation
- Personalized user information
- Account dropdown behavior
- Responsive mobile navigation
- Logout interaction
- Authentication loading and error handling

The existing public homepage and venue navigation
remain available.

### 7.7 Logout Integration

Logout is connected to the backend logout endpoint.

Successful logout clears the frontend authenticated
user state.

An unauthorized logout response is handled as an
unauthenticated session.

Other logout failures are handled without falsely
claiming successful logout.

### 7.8 Guest and Protected Routes

The following reusable route components were added:

- src/routing/GuestRoute.js
- src/routing/ProtectedRoute.js

GuestRoute prevents authenticated users from
remaining on guest-only authentication pages.

ProtectedRoute supports authentication checks and
optional role restrictions.

Unauthenticated users can be redirected to Login
while preserving the intended internal destination.

ProtectedRoute is implemented and tested using
simulated protected routes.

No unpublished protected application page was
introduced solely to demonstrate this component.

Frontend route protection does not replace backend
authentication or authorization enforcement.

### 7.9 Safe Return Destinations

The return destination utility is located at:

src/routing/returnPath.js

The utility validates internal navigation destinations
and rejects unsafe or inappropriate return paths.

The implementation includes checks for:

- External destinations
- Protocol-relative destinations
- Backslashes
- Control characters
- Unsafe encoded paths
- Authentication-page redirect loops
- Invalid navigation state

Safe internal destinations preserve their pathname,
query string and fragment.

Invalid destinations fall back to the homepage.

### 7.10 Expired or Invalid Session Handling

The authentication context supports session
reverification when the browser window regains focus
while an authenticated session is active.

The context also provides a protected-request helper
that can trigger session verification after an
unauthorized API response.

The helper is available for future protected API
integrations.

No claim is made that all future protected API
services already use this helper.

## 8. Automated Testing

### 8.1 Historical Authentication Remediation Tests

The initial authentication dependency remediation
passed:

- Test suites: 7 of 7
- Tests: 75 of 75
- Failed tests: 0
- Execution duration: 8.083 seconds

These results represent an earlier implementation
checkpoint.

### 8.2 Final Automated Regression Tests

The final verification command was:

npm test -- --watchAll=false --runInBand --coverage

Final results recorded on December 9, 2026:

- Test suites: 12 passed, 12 total
- Tests: 277 passed, 277 total
- Failed tests: 0
- Snapshots: 0
- Execution duration: 19.642 seconds
- Test exit code: 0

### 8.3 Verified Test Suites

| Test suite | Result |
|---|---|
| App.test.js | Passed |
| Login.test.js | Passed |
| Register.test.js | Passed |
| Navbar.test.js | Passed |
| AuthContext.test.js | Passed |
| GuestRoute.test.js | Passed |
| ProtectedRoute.test.js | Passed |
| AuthNavigation.test.js | Passed |
| authService.test.js | Passed |
| validation.test.js | Passed |
| Venues.test.js | Passed |
| VenueDetails.test.js | Passed |

### 8.4 Overall Frontend Coverage

| Metric | Coverage |
|---|---:|
| Statements | 83.10% |
| Branches | 80.77% |
| Functions | 72.95% |
| Lines | 83.84% |

### 8.5 Authentication Line Coverage

| File | Line coverage |
|---|---:|
| AuthContext.js | 100% |
| authService.js | 100% |
| GuestRoute.js | 100% |
| ProtectedRoute.js | 100% |
| returnPath.js | 100% |
| AuthInput.js | 100% |
| PasswordInput.js | 100% |
| Login.js | 98.38% |
| Register.js | 95.87% |
| Navbar.js | 92.59% |

Coverage results measure executed code during the
automated tests.

They do not establish that the application is
defect-free or fully secure.

### 8.6 Navigation Integration Tests

Two additional integration tests were introduced in:

src/routing/AuthNavigation.test.js

The tests verify:

1. Login to Registration navigation preserves the
   original protected destination.

2. Registration back to Login navigation preserves
   the original protected destination.

Both tests verify preservation of the intended
pathname, query string and fragment.

Both tests passed.

The tests use simulated protected routes and mocked
backend authentication responses.

They do not replace live backend integration
verification.

## 9. Production Build Verification

The final production build command was:

npm run build

Results:

- Production compilation: Successful
- Build exit code: 0
- Reported compilation errors: None
- Reported compilation warnings: None

Compressed production bundle sizes:

| Bundle | Size |
|---|---:|
| Main JavaScript | 97.90 kB |
| Main CSS | 8.27 kB |
| JavaScript chunk | 1.77 kB |

The build was generated successfully using the
existing CRA toolchain.

Production compilation does not independently verify
production deployment or HTTPS cookie behavior.

## 10. Development Server Compatibility

The frontend development server was previously
verified on port 3000.

| Verification | Result |
|---|---|
| Development server startup | Passed |
| Webpack compilation | Passed |
| Homepage rendering | Passed |
| Login page rendering | Passed |
| Registration page rendering | Passed |
| Venue marketplace rendering | Passed |
| Venue marketplace console check | Passed |
| WebSocket handshake | HTTP 101 |
| WebSocket server messages | Received |
| File watching | Passed |
| Automatic recompilation | Passed |
| Server shutdown | Passed |
| Port release | Passed |

WebSocket messages included hot, liveReload,
reconnect, overlay, hash and ok.

Automatic recompilation was triggered by updating
the modification timestamp of src/App.js without
intentionally changing its contents.

Actual visible browser content updates through
Hot Module Replacement were not independently tested.

SockJS-specific runtime behavior was not
independently exercised.

## 11. Live Authentication Verification

Local browser verification was performed against
the running Gather backend.

The verified or reported local scenarios included:

| Scenario | Result |
|---|---|
| Guest navigation | Passed |
| Mobile guest navigation | Passed |
| Invalid login | HTTP 401 |
| Valid login | HTTP 200 |
| Authenticated Navbar | Passed |
| Personalized user dropdown | Passed |
| Current-user request | HTTP 200 |
| Session restoration | Passed |
| Authenticated guest-route redirect | Passed |
| HttpOnly accessToken cookie | Observed |
| SameSite Lax cookie attribute | Observed |
| Manual cookie removal | Passed |
| Session reverification after cookie removal | HTTP 401 |
| Guest state after invalid session | Passed |
| Logout request | HTTP 200 |
| Cookie removal after logout | Observed |
| Refresh after logout | HTTP 401 |
| Guest state after logout | Passed |

These results apply to the local verification
environment.

Manual cookie removal demonstrates missing-session
handling but does not independently establish
natural server-side token expiration behavior.

Fresh registration was not repeated during the
final live browser verification pass.

Production HTTPS behavior remains unverified.

## 12. SonarQube Static Analysis

### 12.1 Analysis Configuration

- Project: Gather Frontend Authentication
- Project key: gather-frontend-auth
- SonarQube edition: Community Build
- Server version: 26.12.0.136340
- Analysis environment: Local Docker container
- Source directory: src
- Test inclusion pattern: **/*.test.js
- Coverage report: coverage/lcov.info

Generated dependencies, production builds and
coverage output were excluded from source analysis.

The local SonarQube server was bound to localhost.

Authentication tokens are not included in this
documentation or intended review package.

### 12.2 Initial Analysis Results

The initial analysis reported:

- Quality Gate: Passed
- Distinct open findings: 6
- Authentication-related findings: 2
- Detected security issues: 0
- Security hotspots: 0
- Blocker findings: 0
- High-severity findings: 0

### 12.3 Authentication Findings Remediated

Two authentication-related findings were addressed.

Navbar.js:

- Finding: Unhandled navigation Promise.
- Correction: Explicit Promise rejection handling
  for programmatic event navigation.

returnPath.js:

- Finding: Potential superlinear regular expression
  backtracking.
- Correction: Replaced trailing-slash regular
  expression processing with iterative processing.

The corrections were followed by automated
regression tests and production compilation.

### 12.4 Latest Verified SonarQube Results

The repeated analysis completed successfully.

- Scanner exit code: 0
- Quality Gate: Passed
- Authentication-related findings: 0
- Distinct remaining frontend findings: 4
- Detected security issues: 0

Both previously reported authentication-related
findings were resolved.

The remaining findings are outside the current
authentication implementation scope.

| File | Before | After |
|---|---:|---:|
| Navbar.js | 1 | 0 |
| returnPath.js | 1 | 0 |
| VenueDetails.js | 3 | 3 |
| reportWebVitals.js | 1 | 1 |
| Total | 6 | 4 |

The remaining VenueDetails.js findings concern
accessibility and interactive element semantics.

The remaining reportWebVitals.js finding concerns
Promise handling.

These findings were intentionally not modified
during authentication remediation.

They remain open for subsequent maintenance.

### 12.5 SonarQube Limitations

SonarQube Community Build provides limited security
analysis compared with more comprehensive security
analysis configurations.

The scanner reported missing Git blame information
for some files.

Dependency analysis was skipped.

The successful Quality Gate is not a substitute
for dependency auditing, penetration testing or
independent security review.

The latest two navigation integration tests were
added after the verified repeat SonarQube analysis.

No new production authentication code was introduced
by those two tests.

The local SonarQube installation uses an embedded
database intended for evaluation.

## 13. Branch Isolation

The authentication implementation is located on:

feature/auth-reusable-components

Verified base commit:

24882b6

The preliminary change inspection identified:

- Modified tracked files: 12
- Intended new authentication files: 13
- Total intended changed files: 25

The modified tracked files are:

- SECURITY-NOTES.md
- package.json
- package-lock.json
- src/App.js
- src/App.test.js
- src/components/Navbar.css
- src/components/Navbar.js
- src/pages/Auth.css
- src/pages/Login.js
- src/pages/Login.test.js
- src/pages/Register.js
- src/pages/Register.test.js

The intended new files are:

- src/components/AuthInput.js
- src/components/PasswordInput.js
- src/components/Navbar.test.js
- src/context/AuthContext.js
- src/context/AuthContext.test.js
- src/routing/AuthNavigation.test.js
- src/routing/GuestRoute.js
- src/routing/GuestRoute.test.js
- src/routing/ProtectedRoute.js
- src/routing/ProtectedRoute.test.js
- src/routing/returnPath.js
- src/services/authService.js
- src/services/authService.test.js

The inspected App.js contains only the existing
public application routes and authentication
integration.

No unpublished Wedding route or import was found
in the inspected App.js.

No backend source file or shared design system
file appeared in the intended change list.

The following items must be excluded from the
review package:

- .scannerwork/
- Accidental tatus --short --branch file
- node_modules/
- coverage/
- build/
- .git/
- Secret-bearing environment files
- Authentication tokens and credentials
- Unrelated unpublished feature files

The final review package was inspected before sharing.

All 59 archived frontend files were verified against
their local counterparts using SHA-256 checksums.

The same verification passed after synchronization
with origin/main at commit 7cf2076.

Final staged and committed change inspection remains
required before publication.

Existing branches must be preserved.

## 14. Git Quality Verification

The following command was executed:

git diff --check

Result:

- Exit code: 0
- Reported tracked-diff whitespace errors: None

This result applies to the tracked working-tree
changes inspected before the final documentation
update.

New untracked files and the final package require
their own verification.

No authentication implementation commits or pushes
were performed during the original local verification
process.

On December 9, 2026, the authentication branch was
fast-forwarded from 24882b6 to 7cf2076.

This incorporated seven existing backend commits
already merged into main.

No new merge commit was created.

No authentication pull request was merged and no
local or remote branch was deleted.

## 15. Remaining Security and Verification Limitations

The following limitations remain open:

1. The glob advisory remains unresolved.

2. The dependency audit reports 37 moderate
   findings.

3. Dependency deprecation warnings remain present.

4. The websocket-driver override exceeds the
   originally declared SockJS dependency range.

5. SockJS-specific runtime behavior was not
   independently exercised.

6. Actual visible browser HMR updates were not
   independently verified.

7. Production HTTPS cookie behavior has not been
   verified.

8. Natural server-side token expiration has not
   been independently observed.

9. Fresh registration was not repeated during the
   final live browser verification pass.

10. Actual unpublished protected application pages
    have not been integrated with ProtectedRoute.

11. Future protected API services still need to
    adopt the protected-request helper where
    appropriate.

12. SonarQube Community Build security analysis
    has limitations.

13. Four unrelated frontend SonarQube findings
    remain open.

14. Independent backend developer review is complete.
    Conditional integration acceptance was granted.

15. Final review package inspection is complete.
    Final publication verification, pull request
    approval and merge remain pending.

The frontend implementation must not be described
as fully secure, vulnerability-free or approved
for publication solely because automated tests
and static analysis passed.

## 16. Independent Review Requirements

The authentication review package was delivered to
Omar Hatem, the backend authentication developer.

The independent review was completed on
December 9, 2026.

The original review requirements are preserved below
for historical reference. The completed independent
review results are documented in Section 19.

The independent review should include:

- Authentication API contract compatibility
- Login and registration request handling
- Session restoration behavior
- Cookie configuration and credential handling
- Logout behavior
- Unauthorized response handling
- Backend authorization enforcement
- Protected route integration approach
- Dependency override compatibility
- Remaining moderate dependency risk
- Production deployment requirements

The reviewer should independently run installation,
automated tests, dependency auditing and production
compilation.

Any identified incompatibility or security concern
must be documented and addressed or explicitly
accepted by the appropriate project owner.

## 17. Security Maintenance Recommendations

- Continue running npm audit after dependency changes.
- Review dependency overrides for compatibility.
- Avoid forced dependency changes without testing.
- Preserve the existing CRA compatibility patch
  until an approved tooling migration is completed.
- Reassess the CRA toolchain during future maintenance.
- Review deprecated dependencies.
- Repeat clean installation and regression testing
  after significant dependency changes.
- Maintain backend authentication and authorization
  as the authoritative security boundary.
- Verify cookie security in the production HTTPS
  environment.
- Independently verify natural token expiration.
- Keep secrets and generated scanner files out of
  shared review packages and repository commits.
- Maintain isolation between unpublished features.
- Obtain explicit approval before publication.

## 18. Final Local Verification Summary

| Verification | Result |
|---|---|
| Dependency corrections | Implemented |
| Critical dependency findings | 0 |
| High dependency findings | 0 |
| Moderate dependency findings | 37 |
| Automated tests | 277 of 277 passed |
| Automated test suites | 12 of 12 passed |
| Overall frontend line coverage | 83.84% |
| Production build | Passed |
| Tracked Git diff quality check | Passed |
| Latest verified SonarQube Quality Gate | Passed |
| Authentication SonarQube findings | 0 |
| Unrelated SonarQube findings | 4 |
| Local login and logout verification | Passed |
| Local session restoration | Passed |
| Preliminary branch isolation | Passed |
| Final review package verification | Passed - 59 of 59 files |
| Independent review | Completed |
| Integration acceptance | Conditional |

The frontend authentication implementation has
passed the documented local functional, regression,
build and static analysis checks.

The remaining moderate dependency findings were
considered during independent review and temporarily
accepted for the reviewed dependency configuration.

The documented security and compatibility limitations
remain applicable.

Current status:

LOCAL IMPLEMENTATION VERIFIED FOR DOCUMENTED SCOPE.

INDEPENDENT REVIEW COMPLETED. CONDITIONAL INTEGRATION ACCEPTANCE GRANTED. FINAL PR APPROVAL AND MERGE PENDING.

## 19. Independent Review and Integration Acceptance

### 19.1 Review Identification

- Review date: December 9, 2026
- Reviewer: Omar Hatem
- Review scope: Frontend authentication, backend
  integration and related dependency security
- Branch: feature/auth-reusable-components
- Original reviewed base: 24882b6
- Synchronized integration base: 7cf2076

The independent review was completed using the
frontend authentication review package.

Review package:

Gather-Frontend-Auth-Review-20261209.zip

Package SHA-256:

A880BECB45DF985CC5091D8279F50D4EE1E53071FF777451470D7D1F51981912

### 19.2 Independent Verification Results

The following results were reported by Omar Hatem
during the independent review.

| Verification | Result |
|---|---|
| Clean dependency installation | Passed |
| Frontend automated tests | 277 of 277 passed |
| Frontend test suites | 12 of 12 passed |
| Frontend line coverage | 83.84% |
| Backend automated tests | 91 of 91 passed |
| Frontend production build | Passed |
| Backend production build | Passed |
| Backend TypeScript validation | Passed |
| Database migration status | Passed |
| Live integration scenarios | 12 of 12 passed |
| Dependency integrity | Passed |
| Independent security audit | Completed |
| Reviewed remote main baseline | Verified |

These independent results apply to the reviewed
configuration and original reviewed baseline.

They must not be represented as newly executed
backend verification against commit 7cf2076.

### 19.3 Independently Reviewed Functionality

The review covered:

- User login and registration
- Duplicate email handling
- Invalid credentials handling
- Global authentication context
- Automatic session restoration
- Authentication-aware Navbar
- Personalized account information
- Logout behavior
- Guest-route restrictions
- Reusable protected-route behavior
- Safe return destinations
- Invalid-session handling
- Development-server WebSocket connectivity
- Automatic development-server recompilation

Protected-route functionality was verified through
simulated protected pages.

Integration with actual protected application pages
remains future work.

### 19.4 Independent Dependency Security Results

The reviewer independently verified the following
dependency override versions:

- cross-spawn: 7.1.2
- websocket-driver: 0.8.3

The independent audit reported:

| Severity | Findings |
|---|---:|
| Critical | 0 |
| High | 0 |
| Moderate | 37 |
| Low | 0 |
| Total | 37 |

The remaining moderate findings concern glob and
associated Create React App dependency chains.

The dependency configuration is not vulnerability-free.

### 19.5 Temporary Residual Risk Acceptance

Omar Hatem provided the following explicit acceptance:

> As team leader, I temporarily accept this documented
> residual risk for the reviewed dependency configuration.

This acceptance applies to the documented 37 moderate
dependency findings in the independently reviewed
configuration.

It does not establish that the advisory is resolved,
that exploitation is impossible, or that future
dependency configurations are automatically accepted.

The following actions remain prohibited without
separate evaluation and approval:

- Executing npm audit fix --force
- Downgrading React Scripts
- Introducing unverified dependency overrides

Compatible remediation remains a maintenance objective.

### 19.6 Independent Review Environment

The independent review initially encountered an SSL
connectivity problem involving an untrusted Fortinet
certificate on the university Students network.

The reviewer resolved the connectivity problem by
using a mobile hotspot.

No operating-system security settings were disabled
or modified to bypass the certificate problem.

### 19.7 Feature Isolation and Package Verification

The reviewed authentication change inventory contains:

- Modified tracked files: 12
- New authentication files: 13
- Total intended changed files: 25
- Missing baseline frontend files: 0

The independent inventory and targeted source
inspection found no unpublished Wedding discovery
or shared design system implementation.

The final publication must exclude generated scanner
files, accidental files, secrets and unrelated
unpublished features.

The reviewed ZIP contains 59 frontend files.

Before synchronization:

- Matching reviewed files: 59
- Failed comparisons: 0
- ZIP checksum: Verified

After synchronization:

- Matching reviewed files: 59
- Failed comparisons: 0
- ZIP checksum: Verified
- Verification exit code: 0

This documentation update is the intentional
post-review modification to the reviewed frontend
package.

The original ZIP remains unchanged.

### 19.8 Integration Baseline Synchronization

The original authentication baseline was:

24882b6

The fetched remote main baseline was:

7cf2076

Seven additional commits were identified on
remote main.

The incoming changes affected 13 backend files
and no frontend files.

The incoming backend changes concerned the merged
event drafts implementation from pull request 27.

The authentication branch was synchronized using
a fast-forward-only operation.

Verification results:

| Verification | Result |
|---|---|
| Fast-forward operation | Passed |
| Fast-forward exit code | 0 |
| Current authentication HEAD | 7cf2076 |
| Commits ahead of fetched origin/main | 0 |
| Commits behind fetched origin/main | 0 |
| Reviewed frontend file comparison | 59 of 59 passed |
| New merge commit created | No |

The separate unpublished feature worktrees retained
their previous commit references:

- feature/wedding-discovery: 24882b6
- feature/shared-design-system: 24882b6

No local or remote branch was deleted.

### 19.9 Remaining Maintenance and Integration Work

The independent review identified the following
remaining maintenance requirements:

1. Compatible remediation of the moderate glob
   dependency findings.

2. Additional SockJS-specific compatibility testing.

3. Resolution of four unrelated frontend SonarQube
   findings.

4. Verification of actual visible browser updates
   through Hot Module Replacement.

5. Integration of ProtectedRoute with actual
   protected application pages.

6. Adoption of protected-request handling by future
   protected API services where appropriate.

The reviewer assigned the following matters to
backend security and integration work:

- Natural JWT expiration verification
- Server-side session revocation
- Authentication response caching
- Production HTTPS cookie verification

These items are not represented here as independently
completed production security verification.

### 19.10 Conditional Publication Requirements

The independent reviewer granted conditional
integration acceptance subject to the following
requirements:

1. Confirm that only reviewed authentication and
   dependency security changes are included.

2. Preserve unpublished Wedding and shared design
   system implementations separately.

3. Verify complete staged and unstaged changes.

4. Verify branch ancestry against main.

5. Confirm published implementation files match the
   independently reviewed package, allowing for the
   documented security notes update.

6. Repeat final automated tests, production build
   and dependency audit.

7. Record independent review results and temporary
   residual risk acceptance in SECURITY-NOTES.md.

8. Create meaningful commits that accurately
   represent the completed work.

9. Push the authentication branch and create a pull
   request targeting main.

10. Send the reviewer the pull request link, latest
    commit hash, changed-file inventory and final
    verification results.

The authentication pull request must not be merged
by the submitting developer.

All existing local and remote branches must be
preserved.

### 19.11 Current Integration Status

| Verification | Status |
|---|---|
| Local authentication implementation | Verified |
| Independent technical review | Completed |
| Temporary residual risk acceptance | Granted |
| Conditional integration acceptance | Granted |
| Reviewed package verification | Passed |
| Integration baseline synchronization | Passed |
| Final publication regression tests | Passed - 277 of 277 |
| Final publication build | Passed |
| Final publication dependency audit | Completed - 37 accepted moderate findings |
| Final staged and committed diff inspection | Pending |
| Authentication branch publication | Pending |
| Pull request creation | Pending |
| Final pull request approval | Pending |
| Pull request merge | Pending |

Final status:

INDEPENDENT TECHNICAL REVIEW COMPLETED.

CONDITIONAL INTEGRATION ACCEPTANCE GRANTED.

FINAL FRONTEND REGRESSION, BUILD AND AUDIT COMPLETED. STAGED DIFF INSPECTION, PUBLICATION, PR APPROVAL AND MERGE REMAIN PENDING.

### 19.12 Final Frontend Publication Verification

Verification date: December 9, 2026

Integration baseline: 7cf2076

| Verification | Result |
|---|---|
| Automated frontend tests | 277 of 277 passed |
| Test suites | 12 of 12 passed |
| Test execution duration | 22.14 seconds |
| Test exit code | 0 |
| Statement coverage | 83.10% |
| Branch coverage | 80.77% |
| Function coverage | 72.95% |
| Line coverage | 83.84% |
| Production build | Passed |
| Build exit code | 0 |
| Critical dependency findings | 0 |
| High dependency findings | 0 |
| Moderate dependency findings | 37 |
| Low dependency findings | 0 |
| Audit exit code | 1 |
| cross-spawn | 7.1.2 |
| websocket-driver | 0.8.3 |
| react-scripts | 5.0.1 |
| webpack-dev-server | 5.2.7 |
| Reviewed ZIP checksum | Matched |
| Unchanged reviewed files | 58 of 59 |
| Intentional documentation mismatch | SECURITY-NOTES.md |
| Git diff quality | Passed |
| Git diff exit code | 0 |

The audit exit code of 1 reflects the remaining
37 documented moderate dependency findings.

These findings remain subject to the temporary
residual risk acceptance recorded in Section 19.5.

The latest audit suggested a forced downgrade to
react-scripts 4.0.3. This remediation was not applied.

The original ZIP comparison reported one mismatch
because SECURITY-NOTES.md was intentionally updated
after independent review.

All other 58 reviewed files matched their original
SHA-256 checksums.

The frontend production build compiled successfully.

Production bundle sizes after gzip:

- Main JavaScript: 97.9 kB
- Main CSS: 8.27 kB
- Additional JavaScript chunk: 1.77 kB

These results represent the final frontend regression
verification against the synchronized baseline.

The previously reported 91 backend tests remain
independent review evidence from the original
reviewed configuration. They were not rerun against
the synchronized backend baseline during this step.

Final staged and committed diff inspection, branch
publication, pull request approval and merge remain
pending.
