import "reflect-metadata";
import { ErrorCode } from "@thoth/utils/error-codes";
import { NotFound } from "@thoth/utils/errors";
import { describe, expect, it, vi } from "vitest";
import { SlugTaken } from "~/modules/posts/application/post.repository";
import { PostService } from "~/modules/posts/application/post.service";
import { draftPost } from "../post.fixture";

const draft = draftPost();
const published = draft.publish(new Date(2026, 0, 2));
const userId = draft.userId;

const setup = () => {
	const posts = {
		listPublished: vi.fn(),
		findPublic: vi.fn(),
		listAll: vi.fn(),
		findBySlug: vi.fn(),
		insert: vi.fn(),
		save: vi.fn(),
	};

	const authors = {
		userIdForHandle: vi.fn().mockResolvedValue(userId),
		requireBio: vi.fn().mockResolvedValue(undefined),
	};

	const ids = { next: vi.fn().mockReturnValue("new-id") };

	const service = new PostService(posts, authors, ids);

	return { service, posts, authors };
};

const input = {
	slug: "hello-world",
	title: "Hello world",
	summary: "A first post.",
	body: "# Hello",
	coverUrl: null,
	tags: ["intro"],
};

describe("PostService", () => {
	it("RULE-POST-009: An unknown slug → NOT_FOUND.", async () => {
		const { service, posts } = setup();
		posts.findPublic.mockResolvedValue(null);

		const getting = service.getPublic("markus-azer", "ghost");

		await expect(getting).rejects.toMatchObject({
			code: ErrorCode.POST_NOT_FOUND,
		});
	});

	it("RULE-POST-012: `create_post` makes a draft.", async () => {
		const { service, posts } = setup();

		await service.create(userId, input);

		const expectedDraft = expect.objectContaining({
			id: "new-id",
			userId,
			status: "draft",
			publishedAt: null,
		});
		expect(posts.insert).toHaveBeenCalledWith(expectedDraft);
	});

	it("RULE-POST-013: `create_post` without a bio → NOT_FOUND.", async () => {
		const { service, authors, posts } = setup();
		const noBio = new NotFound(ErrorCode.BIO_NOT_FOUND, "No bio");
		authors.requireBio.mockRejectedValue(noBio);

		const creating = service.create("u1", input);

		await expect(creating).rejects.toMatchObject({
			code: ErrorCode.BIO_NOT_FOUND,
		});
		expect(posts.insert).not.toHaveBeenCalled();
	});

	it("RULE-POST-014: A slug used twice by one owner → SLUG_TAKEN.", async () => {
		const { service, posts } = setup();
		posts.insert.mockRejectedValue(new SlugTaken());

		const creating = service.create("u1", input);

		await expect(creating).rejects.toMatchObject({
			code: ErrorCode.POST_SLUG_TAKEN,
		});
	});

	it("RULE-POST-021: Another owner's slug → NOT_FOUND.", async () => {
		const { service, posts } = setup();
		posts.findBySlug.mockResolvedValue(null);

		const getting = service.getMine("u2", "hello-world");

		await expect(getting).rejects.toMatchObject({
			code: ErrorCode.POST_NOT_FOUND,
		});
		expect(posts.findBySlug).toHaveBeenCalledWith("u2", "hello-world");
	});

	it("rename maps SlugLocked to POST_SLUG_LOCKED", async () => {
		const { service, posts } = setup();
		posts.findBySlug.mockResolvedValue(published);

		const renaming = service.rename("u1", {
			slug: "hello-world",
			newSlug: "renamed",
		});

		await expect(renaming).rejects.toMatchObject({
			code: ErrorCode.POST_SLUG_LOCKED,
		});
	});

	it("rename maps SlugTaken to POST_SLUG_TAKEN", async () => {
		const { service, posts } = setup();
		posts.findBySlug.mockResolvedValue(draft);
		posts.save.mockRejectedValue(new SlugTaken());

		const renaming = service.rename("u1", {
			slug: "hello-world",
			newSlug: "taken",
		});

		await expect(renaming).rejects.toMatchObject({
			code: ErrorCode.POST_SLUG_TAKEN,
		});
	});

	it("update saves the edited post", async () => {
		const { service, posts } = setup();
		posts.findBySlug.mockResolvedValue(draft);

		const saved = await service.update("u1", {
			slug: "hello-world",
			coverUrl: "https://example.com/cover.png",
		});

		expect(saved.coverUrl).toBe("https://example.com/cover.png");
		expect(saved.title).toBe(draft.title);
		expect(posts.save).toHaveBeenCalledWith(saved, draft.updatedAt);
	});

	it("publish saves the published post", async () => {
		const { service, posts } = setup();
		posts.findBySlug.mockResolvedValue(draft);

		const saved = await service.publish("u1", "hello-world");

		expect(saved.status).toBe("published");
		expect(posts.save).toHaveBeenCalledWith(saved, draft.updatedAt);
	});
});
