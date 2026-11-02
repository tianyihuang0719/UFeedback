> English version of [docs/GITHUB_SETUP.md](../GITHUB_SETUP.md). If the two differ, the original is the source of truth.

# GitHub Setup and Access

Target repository: **https://github.com/tianyihuang0719/UFeedback**, private, default branch main.

## Repository contents already prepared

- Two modules with independently locked dependencies, a unified Node.js version, and root-level commands.
- `.env.example`, local database ignore rules, seed locations, and the private account creation command.
- API contract, role directory boundaries, shared enums, and AI preliminary evaluation samples.
- CI, PR template, feature/bug templates, starter task data.
- CODEOWNERS currently only has a commented example; no fake automatic reviewers are made up while no teammate accounts are available.

## Repository rules

Target settings: Squash merge only, delete feature branches after merge, enable Issues. Target main protection: at least one approval from another person, four CI checks passing, branch in sync with main, conversations resolved, force pushes and deletion forbidden.

**Actual initialization result: the private repository and merge settings are in effect; the first four CI checks all passed; enforced main protection is not enabled.** The GitHub protection API returned HTTP 403, requiring an upgrade to GitHub Pro or switching to a public repository. The repository stays private, and this set of review/check rules is followed by team agreement for now. Whether to adopt a suitable Education/Pro plan is left to the repository owner to decide later.

First CI: [40278296862](https://github.com/tianyihuang0719/UFeedback/actions/runs/40278296862). Contract checks, Backend tests, Frontend build, and Container build were all success. This is build verification and does not mean a public deployment exists.

To re-check:

```text
gh api repos/tianyihuang0719/UFeedback/branches/main/protection
gh run list --repo tianyihuang0719/UFeedback
```

The actual verification results of the initialization and the remaining items are recorded in the [Setup issue](https://github.com/tianyihuang0719/UFeedback/issues/9). Do not treat "the config file is written" as "GitHub has enforced it".

## Onboarding teammates

1. The two teammates each create a GitHub account and provide their username.
2. The repository owner adds them under Settings → Collaborators, and the teammates accept the invitation.
3. Assign A/B/C and tasks to each person, and fill the actual accounts into CODEOWNERS following TEAM.md. The usernames must have write access to the repository.
4. Each person clones, runs setup, creates a local account, and runs check on their own machine.

Until the invitation is accepted, others cannot clone the private repository. There are currently no teammate usernames, so no invitations have been sent and no specific assignees set.

## Collaboration entry points

- Tasks: https://github.com/tianyihuang0719/UFeedback/issues
- Review: https://github.com/tianyihuang0719/UFeedback/pulls
- Checks: https://github.com/tianyihuang0719/UFeedback/actions

See CONTRIBUTING.md in the repository root for daily operations. Pushing a feature branch only backs up or shares work; it enters main only after merging through a PR, and only then will others get it on their next pull of main.

## Current development version (2026-10-26)

The full application, zero-cost deployment, and the three-campus building directory have been merged into `main`. After that, [PR #16](https://github.com/tianyihuang0719/UFeedback/pull/16) fixed the G10 staff assignment filter, and [PR #17](https://github.com/tianyihuang0719/UFeedback/pull/17) saved the acceptance results and evidence. The old PR #11 was superseded by the later implementation and archived. The production site is [UFeedback](https://ufeedback-tianyi.vercel.app/), deployed from `main`.

[The main CI for the acceptance report version](https://github.com/tianyihuang0719/UFeedback/actions/runs/40328268919) passed all four checks: 46 backend regression tests, API contract, frontend build, deployment dependencies, and native PostgreSQL 17 checks. The current check names are Contract checks, Backend tests, Frontend build, and Deployment checks; the Container build above is only an initialization history record.

The latest status is defined by the [main CI list](https://github.com/tianyihuang0719/UFeedback/actions/workflows/ci.yml?query=branch%3Amain), [PROGRESS.md](PROGRESS.md), and the [actual acceptance report](ACCEPTANCE_RESULTS_2026-10-26.md). 105 of 110 items passed and 5 were not run, so it cannot be marked as full acceptance complete. Repository maintenance and documentation sync are in [PR #18](https://github.com/tianyihuang0719/UFeedback/pull/18).

At the 2026-10-26 re-check, the repository collaborators were still only the owner; CODEOWNERS, task owners, and review arrangements will be updated after teammates join. The task list distinguishes completed manual flows from AI work that still awaits real model verification.
