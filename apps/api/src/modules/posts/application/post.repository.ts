import { ErrorCode } from "@thoth/utils/error-codes";
import { Conflict } from "@thoth/utils/errors";
import type { Post } from "../domain/post";

export const PostRepository = Symbol("PostRepository");

// Thrown when the owner already has a post with that slug.
export class SlugTaken extends Error {}

export class PostChanged extends Conflict {
	constructor() {
		super(
			ErrorCode.POST_CHANGED,
			"The post changed since you read it. Try again.",
		);
	}
}

export interface PostRepository {
	// Newest first.
	listPublished(userId: string): Promise<Post[]>;

	// Published or unlisted.
	findPublic(userId: string, slug: string): Promise<Post | null>;

	// Any status.
	findBySlug(userId: string, slug: string): Promise<Post | null>;

	insert(post: Post): Promise<void>;

	save(post: Post, readAt: Date): Promise<void>;
}
