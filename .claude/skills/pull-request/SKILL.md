---
name: pull-request
description: Create or update the GitHub pull request for the current feature branch. Use whenever a PR needs to be opened, or an existing PR's title and description need refreshing after new commits, for example "create a PR", "open a pull request", "update the PR description", or "write up this branch". It writes the description (what changed, why, and acceptance criteria) to pr-description.md in the project root, then, after the user confirms, opens a draft PR or updates the existing one with the GitHub CLI. It never pushes, merges or closes. Optional argument is the base branch for a new PR (defaults to main).
argument-hint: "[base-branch]"
allowed-tools: Bash(git status:*), Bash(git branch:*), Bash(git log:*), Bash(git diff:*), Bash(git merge-base:*), Bash(git rev-parse:*), Bash(git show:*), Bash(gh auth status:*), Bash(gh repo view:*), Bash(gh pr view:*), Bash(gh pr list:*), Bash(gh pr create:*), Bash(gh pr edit:*), Bash(gh api repos/{owner}/{repo}/branches/:*), Bash(gh api repos/{owner}/{repo}/compare/:*), Read, Grep, Glob, Write, AskUserQuestion
---

# Pull request

Write a clear, concise description for the branch this is run in, then create its pull request on GitHub, or update the one that already exists.

**This skill only opens and updates PRs.** It never commits, pushes, merges, closes, or marks a draft as ready. The user pushes the branch themselves. GitHub access goes through the GitHub CLI's own login (`gh auth login`), so never ask for, print, or write a token anywhere.

## 1. Check the setup

- `gh auth status`: if it isn't logged in, stop and tell the user to run `gh auth login` in their own terminal.
- Current branch: `git rev-parse --abbrev-ref HEAD`. If it's `main`, stop and tell the user to switch to a feature branch.

## 2. Find an existing PR and the base branch

- `gh pr view <branch> --json number,state,isDraft,title,body,baseRefName,url`.
  - **Open PR found:** this run updates it. Its `baseRefName` is the base.
  - **Merged or closed PR found:** stop. Tell the user the PR's number, state and link, and that new work needs a new branch.
  - **No PR:** this run creates one. Use `$ARGUMENTS` as the base if given, otherwise `main`.
- **Stacked branch (new PR only):** list local branches (`git branch --format='%(refname:short)'`). If another feature branch is an ancestor of `HEAD` (`git merge-base --is-ancestor <branch> HEAD`) and has commits that aren't in the base, this branch is stacked on it. Ask the user whether to target that branch instead.

## 3. Check the branch is pushed

The PR shows what's on GitHub, so the description must describe exactly that.

- `gh api repos/{owner}/{repo}/branches/<branch> --jq .commit.sha`, and compare it with `git rev-parse HEAD`.
  - **Branch not on GitHub (404), or the SHAs differ:** stop. Tell the user to push (`git push -u origin <branch>`) and run the skill again. If GitHub's branch is ahead, tell them to pull first.
- `git status --short`: if there are uncommitted changes, warn that they won't be in the PR, list them, and ask whether to carry on without them or stop so they can commit and push.

## 4. Gather the changes

Use GitHub's view of the base branch, because the local copy may be out of date:

- `gh api repos/{owner}/{repo}/compare/<base>...<branch> --jq '{merge_base: .merge_base_commit.sha, ahead: .ahead_by, behind: .behind_by, commits: [.commits[] | {sha: .sha[0:7], message: .commit.message}], files: [.files[] | {filename, status}]}'`
- `git diff --stat <merge_base>..HEAD` and `git diff <merge_base>..HEAD` for the content.

Read changed files in full where the diff alone doesn't explain the change. Read `AGENTS.md` and `DESIGN.md` for the project's conventions and design rules, so the "why" reflects real decisions. Use what the conversation says about why the changes were made; don't invent reasons. If the reason for a change isn't clear, say what it does and add a `<!-- TODO: why? -->` comment for the user to fill in.

**When updating**, read the PR's current `body` too. Keep anything a person added by hand that's still true (notes, screenshots, links), and point out in your summary what you dropped or changed.

## 5. Write the description

Use this structure. Leave out a section if it would be empty.

```markdown
<!-- Title: ... -->

## Summary

One to three sentences: what this PR does and the problem it solves.

## Changes

Group by area (for example Gallery, Content, Docs, Config). One bullet per meaningful change, describing what it does, not which lines moved. Mention files with inline code paths where it helps a reviewer find them.

### <Area>

- ...

## Why

The reasons behind the main decisions, including alternatives that were considered and rejected. Keep it brief.

## Acceptance criteria

Testable checkboxes a reviewer can tick on the Netlify deploy preview or locally. Each describes an observable result, with the page or URL, viewport or condition where it matters:

- [ ] On `/gallery` at desktop width, ...
- [ ] On a phone-width screen, ...
- [ ] `npm run lint`, `npm run check` and `npm run build` pass

## Notes

Anything a reviewer must know: base branch or stacking, follow-up work, deliberate omissions, screenshots to add.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
```

**Style:**

- Plain, direct British English. Short sentences. No filler ("This PR aims to…").
- Name things as the project does (component names, tokens, routes from `AGENTS.md`).
- Acceptance criteria are specific and checkable: "Tiles are 4:3 at every width", not "Gallery looks good". Cover the main behaviour change, responsive behaviour, accessibility (keyboard, focus, alt text, reduced motion) where it's affected, and anything removed.
- Never include secrets, environment variable values, tokens, or personal email addresses.
- The first line is the suggested title as `<!-- Title: ... -->`, short and in the imperative ("Show gallery photos uncropped in 4:3 tiles"). It's an HTML comment, so it doesn't show in the PR body.

Write the description to `pr-description.md` in the project root (next to `package.json`), replacing any previous one. It's gitignored, so it never gets committed.

## 6. Confirm with the user

Before touching GitHub, use AskUserQuestion. Say in the question:

- whether this **creates** a new PR or **updates** PR #n;
- the title, the base branch, and for a new PR that it will be a **draft**;
- that the full description is in `pr-description.md` for them to read or edit first;
- **when updating:** that the body will be replaced, so any acceptance-criteria boxes already ticked on GitHub will be unticked.

Options: go ahead, or stop (the file stays so they can paste or edit it). If the user edits `pr-description.md` before agreeing, re-read it and use their version.

## 7. Create or update

Pass the title with `--title`, and the body with `--body-file pr-description.md` (the title comment line is harmless in the body). Never pass the body inline.

- **Create:** `gh pr create --draft --base <base> --head <branch> --title "<title>" --body-file pr-description.md`. `--head` stops `gh` from offering to push.
- **Update:** `gh pr edit <number> --title "<title>" --body-file pr-description.md`.

If the command fails, show the error and stop; don't retry with different flags.

## 8. Report

Give the PR link, whether it was created (as a draft) or updated, and the base branch. Mention anything left for the user: uncommitted changes, `<!-- TODO: why? -->` comments to fill in, and that `gh pr ready <number>` marks the draft ready for review when they're happy.
