import "reflect-metadata";
import { afterAll, afterEach, beforeEach, describe, expect, it } from "vitest";
import { Postgres } from "~/infrastructure/db/index";
import {
	PostChanged,
	SlugTaken,
} from "~/modules/posts/application/post.repository";
import type { Post } from "~/modules/posts/domain/post";
import { PostgresPostRepository } from "~/modules/posts/infrastructure/post.pg-repository";
import { PostgresQueryRunner } from "~/modules/query/infrastructure/query.pg-runner";
import { draftPost } from "../post.fixture";

const userId = "posts-test-user";
const otherUserId = "posts-test-other-user";

const db = new Postgres();
const repo = new PostgresPostRepository(db);

let n = 0;
const nextId = () => `018e5e9a-79c1-7c3e-8b1a-${String(++n).padStart(12, "0")}`;

const january = (day: number) => new Date(2026, 0, day);

type Change = (draft: Post, at: Date) => Post;

const keepDraft: Change = (draft) => draft;
const publish: Change = (draft, at) => draft.publish(at);
const unlist: Change = (draft, at) => draft.unlist(at);

const addPost = async (slug: string, at: Date, change = keepDraft) => {
	const draft = draftPost({
		id: nextId(),
		userId,
		slug,
		createdAt: at,
		updatedAt: at,
	});
	await repo.insert(draft);

	const saved = change(draft, at);
	await repo.save(saved, draft.updatedAt);

	return saved;
};

const addUser = (id: string) =>
	db.query(
		`INSERT INTO "user" (id, name, email, "emailVerified")
			VALUES ($1, $1, $1 || '@example.com', false)`,
		[id],
	);

const slugs = (posts: Post[]) => posts.map((post) => post.slug);

describe("PostgresPostRepository", () => {
	beforeEach(async () => {
		await addUser(userId);

		await addPost("published", january(2), publish);
		await addPost("unlisted", january(3), unlist);
		await addPost("draft", january(4));
	});

	afterEach(() =>
		db.query(`DELETE FROM "user" WHERE id = ANY($1)`, [[userId, otherUserId]]),
	);

	afterAll(() => db.stop());

	it("RULE-POST-001: The list shows published posts.", async () => {
		const posts = await repo.listPublished(userId);

		const listed = slugs(posts);
		expect(listed).toContain("published");
	});

	it("RULE-POST-002: The list hides drafts.", async () => {
		const posts = await repo.listPublished(userId);

		const listed = slugs(posts);
		expect(listed).not.toContain("draft");
	});

	it("RULE-POST-003: The list hides unlisted posts.", async () => {
		const posts = await repo.listPublished(userId);

		const listed = slugs(posts);
		expect(listed).not.toContain("unlisted");
	});

	it("RULE-POST-004: The list is newest first.", async () => {
		await addPost("newer", january(5), publish);

		const posts = await repo.listPublished(userId);

		const listed = slugs(posts);
		expect(listed).toEqual(["newer", "published"]);
	});

	it("RULE-POST-006: A published post opens by slug.", async () => {
		const post = await repo.findPublic(userId, "published");

		expect(post?.status).toBe("published");
	});

	it("RULE-POST-007: An unlisted post opens by slug.", async () => {
		const post = await repo.findPublic(userId, "unlisted");

		expect(post?.status).toBe("unlisted");
	});

	it("RULE-POST-008: A draft by slug → NOT_FOUND.", async () => {
		const post = await repo.findPublic(userId, "draft");

		expect(post).toBeNull();
	});

	it("insert maps posts_user_slug_key to SlugTaken", async () => {
		const clash = draftPost({ id: nextId(), userId, slug: "published" });

		const inserting = repo.insert(clash);

		await expect(inserting).rejects.toBeInstanceOf(SlugTaken);
	});

	it("RULE-POST-022: `query` shows the caller only their own posts.", async () => {
		await addUser(otherUserId);

		const theirs = draftPost({
			id: nextId(),
			userId: otherUserId,
			slug: "theirs",
		});
		await repo.insert(theirs);

		const runner = new PostgresQueryRunner(db);
		const sql = "select slug from posts order by slug";

		const rows = await runner.run(userId, sql);

		expect(rows).toEqual([
			{ slug: "draft" },
			{ slug: "published" },
			{ slug: "unlisted" },
		]);
	});

	it("RULE-POST-023: A write based on an old read → CHANGED.", async () => {
		const draft = await addPost("stale", january(7));
		const stale = draft.edit({ title: "Stale" }, january(8));

		const saving = repo.save(stale, january(1));

		await expect(saving).rejects.toBeInstanceOf(PostChanged);
	});

	it("insert then save round-trips every field, tags included", async () => {
		const at = january(6);
		const content = {
			coverUrl: "https://example.com/cover.png",
			tags: ["one", "two"],
		};
		const editThenPublish: Change = (draft) =>
			draft.edit(content, at).publish(at);

		const saved = await addPost("full", at, editThenPublish);
		const found = await repo.findBySlug(userId, "full");

		expect(found).toEqual(saved);
		expect(found?.tags).toEqual(["one", "two"]);
		expect(found?.coverUrl).toBe("https://example.com/cover.png");
		expect(found?.publishedAt).toEqual(at);
	});
});
