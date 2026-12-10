import { IdGenerator } from "@thoth/core";
import { ErrorCode } from "@thoth/utils/error-codes";
import { Conflict, NotFound } from "@thoth/utils/errors";
import { inject, injectable } from "inversify";
import { Post, SlugLocked } from "../domain/post";
import { AuthorRepository } from "./author.repository";
import type { CreatePostDTO, RenamePostDTO, UpdatePostDTO } from "./post.dto";
import { PostRepository, SlugTaken } from "./post.repository";

@injectable()
export class PostService {
	constructor(
		@inject(PostRepository) private readonly posts: PostRepository,
		@inject(AuthorRepository) private readonly authors: AuthorRepository,
		@inject(IdGenerator) private readonly ids: IdGenerator,
	) {}

	async listPublished(handle: string | undefined): Promise<Post[]> {
		const userId = await this.authors.userIdForHandle(handle);

		return this.posts.listPublished(userId);
	}

	async getPublic(handle: string | undefined, slug: string): Promise<Post> {
		const userId = await this.authors.userIdForHandle(handle);

		const post = await this.posts.findPublic(userId, slug);
		if (!post) {
			throw new NotFound(
				ErrorCode.POST_NOT_FOUND,
				`No post found for "${slug}"`,
			);
		}

		return post;
	}

	async getMine(userId: string, slug: string): Promise<Post> {
		const post = await this.posts.findBySlug(userId, slug);
		if (!post) {
			throw new NotFound(
				ErrorCode.POST_NOT_FOUND,
				`No post found for "${slug}"`,
			);
		}

		return post;
	}

	async create(userId: string, input: CreatePostDTO): Promise<Post> {
		await this.authors.requireBio(userId);

		const now = new Date();

		const post = new Post({
			...input,
			id: this.ids.next(),
			userId,
			status: "draft",
			publishedAt: null,
			createdAt: now,
			updatedAt: now,
		});

		try {
			await this.posts.insert(post);
			return post;
		} catch (err) {
			if (err instanceof SlugTaken) {
				throw new Conflict(
					ErrorCode.POST_SLUG_TAKEN,
					`Slug "${post.slug}" is already used by another of your posts`,
				);
			}

			throw err;
		}
	}

	async update(userId: string, input: UpdatePostDTO): Promise<Post> {
		const { slug, ...content } = input;
		const post = await this.getMine(userId, slug);
		const edited = post.edit(content, new Date());

		await this.posts.save(edited, post.updatedAt);
		return edited;
	}

	async rename(userId: string, input: RenamePostDTO): Promise<Post> {
		const post = await this.getMine(userId, input.slug);

		try {
			const renamed = post.rename(input.newSlug, new Date());
			await this.posts.save(renamed, post.updatedAt);
			return renamed;
		} catch (err) {
			if (err instanceof SlugLocked) {
				throw new Conflict(
					ErrorCode.POST_SLUG_LOCKED,
					"A post that left draft can't change its slug",
				);
			}

			if (err instanceof SlugTaken) {
				throw new Conflict(
					ErrorCode.POST_SLUG_TAKEN,
					`Slug "${input.newSlug}" is already used by another of your posts`,
				);
			}

			throw err;
		}
	}

	async publish(userId: string, slug: string): Promise<Post> {
		const post = await this.getMine(userId, slug);
		const published = post.publish(new Date());

		await this.posts.save(published, post.updatedAt);
		return published;
	}

	async unlist(userId: string, slug: string): Promise<Post> {
		const post = await this.getMine(userId, slug);
		const unlisted = post.unlist(new Date());

		await this.posts.save(unlisted, post.updatedAt);
		return unlisted;
	}

	async unpublish(userId: string, slug: string): Promise<Post> {
		const post = await this.getMine(userId, slug);
		const draft = post.unpublish(new Date());

		await this.posts.save(draft, post.updatedAt);
		return draft;
	}
}
