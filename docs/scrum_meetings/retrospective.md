# Retrospective: Gather

> **For the team:** agree on the answers together, replace every "_to fill in_", then delete this box.

| | |
|---|---|
| Date | _to fill in_ |
| Present | _to fill in_ |

## Points to discuss

These facts come from GitHub. They are starting points, not the team's conclusions.

- 25 of 56 pull requests were merged between 15 and 20 December.
- Frontend tests started running automatically on 18 December and backend tests on 22 December.
- From 26 December, most changes were committed without a pull request.
- Hosting changed from Netlify and Vercel to Azure during the last week.

## Verified release outcome (29 December)

The final integrated application revision `e6366d0` passed frontend and backend CI and was deployed on the existing Azure Container App. Public samples confirmed the service image variety and venue hero animation. The evidence and open acceptance checks are in [final release verification](../testing/FINAL_RELEASE_VERIFICATION.md). These are factual outcomes, not personal retrospective answers; the team must confirm their own responses and agreed improvements.

## Team answers

| Question | Omar | Yasmin | Youssef | Mohamed |
|---|---|---|---|---|
| What went well? | Draft for confirmation: team integration, verified release and public marketplace | _to fill in_ | Built React discovery, service marketplace, event builder and customer account workflows; 203/203 targeted regression tests passed and the approved Azure deployment was verified. | Completed venue marketplace and real API integration. PR #112 passed 105 suites and 2,325 tests locally, the production build and both PR CI checks. PR #114 is merged with CI passing. |
| What was difficult? | Draft for confirmation: regression stability, authorization and Azure release permissions | _to fill in_ | Evolving API contracts, regression failures, Azure configuration, secure Neon connectivity and marketplace approval workflow. | Aligning frontend with changing backend contracts, roles and moderation. Resolved the final 99 frontend regression failures. |
| What would you change? | Proposed: agree API contracts and validate deployment settings earlier | _to fill in_ | Run CI and integration tests earlier and more frequently, agree API contracts and test data sooner, and plan deployment and marketplace data responsibilities earlier. (Youssef’s supplied draft; confirm before submission.) | Proposed, pending Mohamed’s personal confirmation: coordinate API contracts earlier, run full regression before integration and integrate smaller changes regularly. |

## Proposed improvements

These points were proposed in the members' own answers above. The team still has to agree on them.

| Proposed improvement | Proposed by | Owner |
|---|---|---|
| Agree on the API contracts earlier | Omar, Youssef, Mohamed | _to fill in_ |
| Run CI and the integration tests earlier and more often | Youssef, Mohamed | _to fill in_ |
| Check the deployment settings earlier | Omar, Youssef | _to fill in_ |
