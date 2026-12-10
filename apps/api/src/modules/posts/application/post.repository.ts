import type { Post } from "../domain/post";

export const PostRepository = Symbol("PostRepository");

// Thrown when the owner already has a post with that slug.
export class SlugTaken extends Error {}

export interface PostRepository {
	// Newest first.
	listPublished(userId: string): Promise<Post[]>;

	// Published or unlisted.
	findPublic(userId: string, slug: string): Promise<Post | null>;

	// Any status.
	findBySlug(userId: string, slug: string): Promise<Post | null>;

	insert(post: Post): Promise<void>;

	save(post: Post): Promise<void>;
}
