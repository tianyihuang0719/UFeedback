# Team development workflow

Use one shared repository and short-lived task branches. All teammates clone the same repository after receiving write access; forks are unnecessary for this three-person team.

## First day

1. Create a GitHub account and accept the repository invitation.
2. Configure Git identity (`git config --global user.name` and `user.email`) with your own details. Use your GitHub-provided no-reply email if preferred.
3. Clone the repository and follow README setup.
4. Run `npm run check` and confirm both local services start.
5. Pick one issue, assign it to yourself and announce the files/API contracts you expect to change.

## Start a new task

First run `git status` and save unfinished work in commits on its existing branch before switching. Then:

```text
git switch main
git pull --ff-only origin main
git switch -c feat/student-report
```

Branch names describe tasks: `feat/student-report`, `fix/session-expiry`, `docs/demo-guide`, or `chore/repository-hygiene`.

Do not create a permanent frontend/backend/AI branch. Merge small complete changes regularly to keep integration manageable.

## Continue yesterday's unfinished task

With a clean working tree on your task branch:

```text
git fetch origin
git merge origin/main
```

Resolve conflicts with the affected owner, run checks and commit the merge. A merge updates your task branch without rewriting commits others may already have fetched. Avoid rebasing or force-pushing a shared branch.

## Finish a reviewable piece

```text
npm run check
git status
git diff
git add frontend/src/App.jsx
git commit -m "feat: add student reporting form"
git push -u origin feat/student-report
```

The `git add` path above is an example: explicitly stage the actual files for your change, inspect them, and avoid unrelated changes. On later pushes of the same branch, use `git push`.

Open a PR on GitHub with base `main`, link the task (`Closes #123`), explain the resulting behavior and how you verified it. Request another teammate's review. Push daily progress even if incomplete, but keep the PR in **Draft** until ready.

## Review and merge

- Repository bootstrap verification happens before teammates have accounts; the maintainer verifies this one setup handoff. After teammates join, feature PRs follow the peer review requirement below.
- Another teammate checks the code and affected user flow. The author cannot approve their own PR.
- All four CI jobs should pass: Contract checks, Backend tests, Frontend build, Deployment checks.
- Fix requested changes, resolve conversations and refresh from `main` if required.
- Use **Squash and merge**, then delete the completed remote task branch.
- Update local `main` with `git switch main` and `git pull --ff-only origin main` before the next task.

If GitHub plan limitations prevent enforcing branch protection on a private repository, the same review/CI rules remain a team agreement. See docs/GITHUB_SETUP.md for the actual setup status; a written rule is not a server-enforced rule.

## Shared interfaces and data

- Before changing request/response fields, enums or role requirements, open/mark an `area:contract` issue and notify affected owners in your normal team channel.
- Backend B owns migrations. Preserve existing local and deployed data; add versioned migrations when changing SQL schema.
- Commit lockfiles when changing dependencies. Run `npm run setup` after pulling changed lockfiles, with dev servers stopped.
- Each computer has its own local database and `.env`. Pull/push synchronizes code and seed scripts, not personal runtime data.
- Add schema or seeded demo-data changes as code; do not commit binary databases.
- School membership is self-declared and fixed. Every privileged read and write must enforce both school and department scope.
- Keep provider credentials, runtime databases, private account files and uploaded photos out of Git. `VITE_*` values are public browser configuration.
- The production target is Vercel Hobby with Supabase Free. AI is disabled in the Vercel entry. OIDC, SMTP and scheduler fixtures stay in `backend/test/legacy`; do not reconnect them or describe fixture results as live service verification.
- Preserve migration and security regression coverage. Live paid model evaluation remains opt-in.

## Conflict rules

Never solve a conflict by blindly accepting all of one side. Contact the owner, keep both intended behaviors, run checks and explain the resolution in the PR. Do not force-push `main`.

## Ready-to-start handoff

Every task needs a role/owner, observable acceptance criteria, known dependencies and an agreed API boundary. Starter issues are in `.github/project-tasks.json`; assign actual usernames once accounts exist.
