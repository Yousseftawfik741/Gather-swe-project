# Scrum records: Gather

| File | Content |
|---|---|
| [Product backlog](product_backlog.md) | All 51 work items and the remaining work |
| [Sprints](sprints.md) | Four periods: goal, finished work by member and difficulties |
| [Progress log and meetings](meetings.md) | What each member finished and worked on next; meetings to be completed by the team |
| [Retrospective](retrospective.md) | Lessons learned, to be completed by the team |

## Team

| Member | Responsibility | Scrum role |
|---|---|---|
| Omar Hatem | Team leader; accounts, marketplace, security, payments and administration | Backend developer and team leader; formal Scrum role to confirm |
| Yasmin Abdelaziz | Backend events, bookings, budget, guests and tests | _to fill in_ |
| Youssef Tawfik | Frontend, discovery, event workspace, CI/CD and hosting | Developer (frontend; recorded in Youssef’s supplied answers) |
| Mohamed Mostafa | Frontend venues, marketplace, provider and administrator pages | Developer (frontend; confirmed in Mohamed’s submitted answers) |

## Agile or Waterfall

The team worked in an **agile, incremental** way, not Waterfall.

| Point | Waterfall | What happened in Gather |
|---|---|---|
| Delivery | One delivery at the end | Small features, joined through 56 pull requests |
| Requirements | Fixed at the start | Work items were added during the project: 51 GitHub issues between 21 November and 21 December |
| Testing | After all the coding | Tests were added with the features and ran automatically from 18 December (frontend) and 22 December (backend) |
| Change | Hard to accept | Hosting moved to Azure and administrator approval of listings was added in the last week |

The four sprints were grouped afterwards from the GitHub dates, so this was not complete Scrum.

The GitHub repository was created on 20 November 2026. The first work items were opened on 21 November 2026.

## How the work was organized

1. Each work item was written as a GitHub issue and assigned to a member.
2. The member worked on a separate branch.
3. Work was joined through a pull request, except for some direct commits in the last week.
4. Automated tests ran on each pull request once CI was added.
5. The issue was closed when the work was finished.

The board is on [GitHub Projects](https://github.com/users/Yousseftawfik741/projects/1).

## Definition of Done

- The acceptance criteria in the [SRS](../SRS.md) are met.
- The code builds and the automated tests pass.
- The change is on `main` and its issue is closed.
- The related documents are up to date.
