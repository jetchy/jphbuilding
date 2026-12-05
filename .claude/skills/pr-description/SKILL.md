---
name: pr-description
description: Write a GitHub pull request description for the current feature branch and save it to tmp/pr-description.md, ready to copy and paste into GitHub. Use when the user asks for a PR description, PR copy, PR summary, or "write up this branch". It breaks down what changed, why, and acceptance criteria. Optional argument is the base branch to compare against (defaults to main).
argument-hint: "[base-branch]"
allowed-tools: Bash(git status:*), Bash(git branch:*), Bash(git log:*), Bash(git diff:*), Bash(git merge-base:*), Bash(git rev-parse:*), Bash(git show:*), Bash(mkdir -p tmp), Read, Grep, Glob, Write
---

# PR description

Write a clear, concise pull request description for the branch this is run in, and save it as a Markdown file the user can paste into GitHub. Don't create the PR, commit, push, or change any other file.

## 1. Find the branch and its base

- Current branch: `git rev-parse --abbrev-ref HEAD`. If it's `main`, stop and tell the user to switch to a feature branch.
- Base branch: use `$ARGUMENTS` if given, otherwise `main`.
- **Check for a stacked branch.** List local branches (`git branch --format='%(refname:short)'`). If another feature branch is an ancestor of `HEAD` but isn't merged into the base (`git merge-base --is-ancestor <branch> HEAD` succeeds and `git log --oneline <base>..<branch>` isn't empty), this branch is stacked on it. Use the nearest such branch as the base, and note it in the description: the PR should target that branch, or wait until it's merged.

## 2. Gather the changes

Run:

- `git log --format='%h %s%n%b' <base>..HEAD`: commits on the branch.
- `git diff --stat <base>...HEAD` and `git diff <base>...HEAD`: committed changes.
- `git status --short` and `git diff HEAD`: uncommitted changes, including untracked files.

Include uncommitted changes in the description, but warn the user at the end that they aren't committed yet, and list them.

Read changed files in full where the diff alone doesn't explain the change. Read `AGENTS.md` and `DESIGN.md` for the project's conventions and design rules, so the "why" reflects real decisions. Use what the conversation says about why the changes were made; don't invent reasons. If the reason for a change isn't clear, say what it does and add a `<!-- TODO: why? -->` comment for the user to fill in.

## 3. Write the description

Use this structure. Leave out a section if it would be empty.

```markdown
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
- Never include secrets, environment variable values, or personal email addresses.
- Suggest a PR title on the first line of the file as `<!-- Title: ... -->`, short and in the imperative ("Show gallery photos uncropped in 4:3 tiles").

## 4. Save and report

- Run `mkdir -p tmp`, then write the description to `tmp/pr-description.md`, replacing any previous one. `tmp/` is gitignored.
- Tell the user the file path, the suggested title, the base branch the PR should target, and any uncommitted changes it includes. Don't print the full description in the chat unless asked.
