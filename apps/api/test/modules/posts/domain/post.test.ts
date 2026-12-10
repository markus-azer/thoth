import { describe, expect, it } from "vitest";
import { SlugLocked } from "~/modules/posts/domain/post";
import { draftPost } from "../post.fixture";

const now = new Date(2026, 0, 2);
const later = new Date(2026, 0, 3);

const draft = draftPost();
const published = draft.publish(now);

describe("Post", () => {
	it("RULE-POST-016: `update_post` changes only the given fields.", () => {
		const edited = draft.edit({ title: "New title" }, now);

		expect(edited.title).toBe("New title");
		expect(edited.summary).toBe(draft.summary);
		expect(edited.body).toBe(draft.body);
		expect(edited.coverUrl).toBe(draft.coverUrl);
		expect(edited.tags).toEqual(draft.tags);
		expect(edited.slug).toBe(draft.slug);
		expect(edited.status).toBe(draft.status);
		expect(edited.publishedAt).toEqual(draft.publishedAt);
		expect(edited.createdAt).toEqual(draft.createdAt);
	});

	it("RULE-POST-017: `rename_post` gives a draft a new slug.", () => {
		const renamed = draft.rename("new-slug", now);

		expect(renamed.slug).toBe("new-slug");
	});

	it("RULE-POST-018: A post that left draft can't change its slug → SLUG_LOCKED.", () => {
		const renaming = () => published.rename("new-slug", later);

		expect(renaming).toThrow(SlugLocked);
	});

	it("the slug stays locked after going back to draft", () => {
		const backToDraft = published.unpublish(later);

		const renaming = () => backToDraft.rename("new-slug", later);

		expect(renaming).toThrow(SlugLocked);
	});

	it("RULE-POST-019: `publish_post` or `unlist_post` on a draft sets the date.", () => {
		const publishedPost = draft.publish(now);
		const unlistedPost = draft.unlist(now);

		expect(publishedPost.publishedAt).toEqual(now);
		expect(unlistedPost.publishedAt).toEqual(now);
	});

	it("RULE-POST-020: Later status changes keep the date.", () => {
		const unlisted = published.unlist(later);
		const backToDraft = unlisted.unpublish(later);
		const republished = backToDraft.publish(later);

		expect(unlisted.publishedAt).toEqual(now);
		expect(republished.publishedAt).toEqual(now);
	});

	it("publish sets the status to published", () => {
		const publishedPost = draft.publish(now);

		expect(publishedPost.status).toBe("published");
	});

	it("unlist sets the status to unlisted", () => {
		const unlistedPost = draft.unlist(now);

		expect(unlistedPost.status).toBe("unlisted");
	});

	it("unpublish sets the status back to draft", () => {
		const backToDraft = published.unpublish(later);

		expect(backToDraft.status).toBe("draft");
	});

	it("a published post can be renamed to its own slug", () => {
		const renamed = published.rename(draft.slug, later);

		expect(renamed.slug).toBe(draft.slug);
	});

	it("edit can remove the cover", () => {
		const withCover = draftPost({ coverUrl: "https://example.com/cover.png" });

		const edited = withCover.edit({ coverUrl: null }, now);

		expect(edited.coverUrl).toBeNull();
	});

	it("a change sets updatedAt to now", () => {
		const edited = draft.edit({ title: "New title" }, now);

		expect(edited.updatedAt).toEqual(now);
	});

	it("rejects a blank title", () => {
		const creating = () => draftPost({ title: "  " });

		expect(creating).toThrow();
	});

	it("rejects a non-draft with no date", () => {
		const creating = () => draftPost({ status: "published" });

		expect(creating).toThrow();
	});
});
