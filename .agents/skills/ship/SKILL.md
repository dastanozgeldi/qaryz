---
name: ship
description: Commit and push qaryz changes when the user asks to ship, commit and push, or invokes $ship.
---

Commit the intended working-tree changes and push to the remote, following the
repository's existing commit-message style. Use only when the current request
authorizes committing and pushing. On this project a push to main deploys
production; preserve the user's intended branch and deployment scope.

Inspect `git status`, unstaged and staged diffs, and recent commit messages.
Choose a concise message explaining the change's purpose. Stage intended files
by name; exclude credentials and raw private migration archives. Do not absorb
unrelated changes from a concurrently running agent. Use Codex attribution only
when required by the current environment, not a Claude attribution trailer.

Commit and push, then report the commit hash and whether the push succeeded.
If the tree is clean, stop without an empty commit. If a hook fails, fix the
underlying issue and create a new commit; never bypass hooks, amend an existing
commit, or force-push as part of this workflow. A rejected push is a reason to
inspect divergence, not to rewrite remote history.
