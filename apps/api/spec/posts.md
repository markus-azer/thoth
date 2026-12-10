---

title: Posts
workspace: apps/api
status: current
related: [bio, mcp, database]
---

# Posts

Articles that belong to a bio, written in markdown.
Eight MCP tools and two HTTP routes.
`get_posts` and `get_post` are public.
The write tools are private and act on the caller's own posts: `create_post`, `update_post`, `rename_post`, `publish_post`, `unlist_post` and `unpublish_post`.
`GET /posts/:handle` and `GET /posts/:handle/:slug` are public.
Owners read their own posts, drafts included, through the `query` tool.

## Inputs

`create_post`:

- `slug: string`, a handle: max 60 characters, lowercase letters and digits, with hyphens only between them
- `title: string`, 1 to 200 characters
- `summary: string`, 1 to 300 characters
- `body: string`, markdown, 1 to 100000 characters
- `coverUrl: string`, optional, an https URL
- `tags: string[]`, up to 5, each a handle of up to 30 characters

`update_post` takes `slug` to find the post, plus any of `title`, `summary`, `body`, `coverUrl` and `tags`.
A `null` `coverUrl` removes the cover.

`rename_post` takes `slug` and `newSlug`.

`publish_post`, `unlist_post` and `unpublish_post` take `slug`.
`unpublish_post` moves the post back to draft.

`title`, `summary` and `body` are trimmed before checks.

## Terms

- "The list" is `get_posts` and `GET /posts/:handle`.
- "By slug" is `get_post` and `GET /posts/:handle/:slug`.

## Outputs

Semantic states, not the literal MCP response.

- FOUND. The post or the list.
- CREATED. `create_post` returns a confirmation.
- UPDATED. The other write tools return a confirmation.
- NOT_FOUND. No bio or no post matches. On HTTP, 404.
- SLUG_TAKEN. The owner already has a post with that slug.
- SLUG_LOCKED. The post left draft, so its slug is fixed.
- CHANGED. The post changed after it was read.
- INVALID_INPUT. Schema validation rejects the call before the handler runs.

## Rules

- [RULE-POST-001] The list shows published posts.
- [RULE-POST-002] The list hides drafts.
- [RULE-POST-003] The list hides unlisted posts.
- [RULE-POST-004] The list is newest first.
- [RULE-POST-005] The list has no bodies.
- [RULE-POST-006] A published post opens by slug.
- [RULE-POST-007] An unlisted post opens by slug.
- [RULE-POST-008] A draft by slug → NOT_FOUND.
- [RULE-POST-009] An unknown slug → NOT_FOUND.
- [RULE-POST-010] A post by slug includes its status.
- [RULE-POST-011] The write tools are private.
- [RULE-POST-012] `create_post` makes a draft.
- [RULE-POST-013] `create_post` without a bio → NOT_FOUND.
- [RULE-POST-014] A slug used twice by one owner → SLUG_TAKEN.
- [RULE-POST-015] A bad slug → INVALID_INPUT.
- [RULE-POST-016] `update_post` changes only the given fields.
- [RULE-POST-017] `rename_post` gives a draft a new slug.
- [RULE-POST-018] A post that left draft can't change its slug → SLUG_LOCKED.
- [RULE-POST-019] `publish_post` or `unlist_post` on a draft sets the date.
- [RULE-POST-020] Later status changes keep the date.
- [RULE-POST-021] Another owner's slug → NOT_FOUND.
- [RULE-POST-022] `query` shows the caller only their own posts.
- [RULE-POST-023] A write based on an old read → CHANGED.
- [RULE-POST-024] An unknown handle on HTTP → 404 with code `BIO_NOT_FOUND`.
- [RULE-POST-025] An unknown slug on HTTP → 404 with code `POST_NOT_FOUND`.
