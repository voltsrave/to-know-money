<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project notes

- Domain glossary: `CONTEXT.md`. Decisions: `docs/adr/`. Use those terms in code and UI copy.
- All reads/writes go through `src/server/services.ts` (shared by web, future LINE bot and MCP — ADR 0002). Pure logic lives in `src/core/` and has unit tests.
- Multi-member, one Book (สมุด) each (ADR 0004). Every service function takes `bookId` and must filter by it; pages/actions get it only from `requireMember()` / `currentViewer()`, never from user input. Add an isolation case to `src/server/members.test.ts` for any new query. Member/invite logic: `src/server/members.ts`.
- Money is integer satang; dates are `YYYY-MM-DD` in Asia/Bangkok.
- Schema change: edit `src/server/schema.ts`, then `npm run db:generate`.
- Before committing: `npm test && npm run typecheck && npm run lint`.
