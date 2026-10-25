# qaryz conversation history

The Claude-to-Codex cutover completed on 2026-10-25. The final feature discussion,
including PR #1 merging, production deployment, activity backfill and the user's
confirmation, is imported into the existing Codex conversation below. The other
five conversations were already imported. Future Codex sessions load project
context through `AGENTS.md` and `.codex/context.md`.

## Imported conversations

Open one in Codex's conversation list, or use `codex resume <Codex session ID>`
from the qaryz project. These are saved conversations, not live Claude sessions.

| Conversation | Claude source ID | Codex session ID |
| --- | --- | --- |
| Currency symbols per group | `31127303-7a78-4d0e-ba0c-2c37eac200cc` | `01a172df-b775-73f1-be08-473b933b740f` |
| Personal debts feature for qaryz | `72b07348-bb6c-430e-8c12-ef6b2ea8fa7a` | `01a172df-b76e-7021-a974-96e67690c385` |
| Qaryz.com per-group vs global names | `9d0f0c4a-7486-4d7e-af9b-638e1d214368` | `01a172df-b76d-7831-b9fa-3d87de7da1c4` |
| Currency symbols per group | `4eb69734-f23a-4dc6-ab5c-072a8bb06066` | `01a172df-b76d-7831-b9fa-3dad4b152c33` |
| Imported session | `af5b9f26-75a7-4d92-a3b3-e7f157854668` | `01a172df-b763-7b52-aeed-607696edd394` |
| Qaryz debt tracking app MVP | `823545eb-ced3-43bf-ba92-060b67e61687` | `01a172df-b7f3-7482-935d-0d2a2c297975` |

The source `0a5f18b9-e12d-4777-9d62-a50d729a17e4` explicitly continues into
`31127303-7a78-4d0e-ba0c-2c37eac200cc`. The importer omits the earlier duplicate;
all seven raw session files remain in the private archive. Claude's title for
`4eb69734-f23a-4dc6-ab5c-072a8bb06066` says "Currency symbols per group", although
that conversation contains the borrower-adds-debt feature.

## Durable context and workflows

- `.codex/context.md`: current stack, product decisions, completed handoff.
- `.codex/memory/`: the three latest original project memory files, with their
  original frontmatter and historical notes. Current code and context take
  precedence over dated workarounds or stale status descriptions.
- `.agents/skills/`: `ship`, `frontend-design`, `vercel-react-best-practices`, and
  `web-design-guidelines`. The existing global shared skills remain available.

## Private local archive

The archive lives at `~/.codex/project-context/qaryz/`, outside the repository
and temporary worktree. It includes the initial snapshot and a verified final
snapshot of 1,118 source files: all seven session logs, latest memories,
available file backups, tool results, project scratch files and reference images.
The final snapshot also includes all 54 project prompt-history entries.

- `final/manifest.json`: source/archive paths, byte counts and SHA-256 hashes.
- `final/claude/`: final project data and associated local history.
- `final/scratch/`: available project scratch files and images.
- `final/removed-registrations.json`: only qaryz's removed configuration entries.
- `native/import-result-live.json`: final supported native-import result.
- `cleanup-report.json`: removal and unrelated-project preservation checks.

This archive can include credentials in historical tool output. It has private
filesystem permissions and must never be staged, published, or copied into
shared documents. Use only relevant excerpts, with secrets excluded.

## Claude cleanup

The idle qaryz Claude CLI session was closed before the final snapshot. The
project session/memory directory, associated file histories and environment
folders, old job state, project IDE registration, scratch directory and 54
project history entries were removed from Claude. qaryz's project and repository
registrations were removed from `.claude.json` and its five current backups.
The cleanup preserved all 63 other project directories and left Claude's global
settings, installation, authentication, shared skills and unrelated processes
unchanged. No project Claude instructions, MCP config or hooks existed to remove.

Reopening Claude inside qaryz would create new Claude context. The current
project setup and future development workflow use Codex.
