# Scrum records: Gather

| File | Content |
|---|---|
| [Product backlog](product_backlog.md) | All 51 closed GitHub work items and release follow-up |
| [Sprints](sprints.md) | Five sprints: goals, completed work by member and difficulties |
| [Progress log and meetings](meetings.md) | Team attendance, progress, next steps and outcomes across five sprints |
| [Retrospective](retrospective.md) | Team contributions, lessons learned and improvement recommendations |

## Team

| Member | Responsibility | Scrum role |
|---|---|---|
| Omar Hatem | Team leader; accounts, marketplace, security, payments and administration | Developer (backend) and team leader |
| Yasmin Abdelaziz | Backend events, bookings, budget, guests and tests | Developer (backend) |
| Youssef Tawfik | Frontend, discovery, event workspace, CI/CD and hosting | Developer (frontend) |
| Mohamed Mostafa | Frontend venues, marketplace, provider and administrator pages | Developer (frontend) |

## Agile or Waterfall

The team worked in an **agile, incremental** way, not Waterfall.

| Point | Waterfall | What happened in Gather |
|---|---|---|
| Delivery | One delivery at the end | Small features, joined through 58 pull requests |
| Requirements | Fixed at the start | Work items were added during the project: 51 GitHub issues between 21 November and 21 December |
| Testing | After all the coding | Tests were added with the features and ran automatically from 18 December (frontend) and 22 December (backend) |
| Change | Hard to accept | Hosting moved to Azure and administrator approval of listings was added in the last week |

The team worked in five sprints, with all four members attending the meetings. Sprint 5 focused on final integration, verification and release documentation.

The GitHub repository was created on 20 November 2026. The first work items were opened on 21 November 2026.

## How the work was organized

1. Each work item was written as a GitHub issue and assigned to a member.
2. The member worked on a separate branch.
3. Work was joined through a pull request, except for some direct commits in the last week.
4. Automated tests ran on each pull request once CI was added.
5. The issue was closed when the work was finished.
6. The team reviewed sprint progress and coordinated the next work during its meetings.

The board is on [GitHub Projects](https://github.com/users/Yousseftawfik741/projects/1).

## Definition of Done

- The acceptance criteria in the [SRS](../SRS.md) are met.
- The code builds and the automated tests pass.
- The change is on `main` and its issue is closed.
- The related documents are up to date.
