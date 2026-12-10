import { inject, injectable } from "inversify";
import { isUniqueViolation, Postgres } from "~/infrastructure/db/index";
import {
	PostChanged,
	type PostRepository,
	SlugTaken,
} from "../application/post.repository";
import { Post, type PostProps } from "../domain/post";

@injectable()
export class PostgresPostRepository implements PostRepository {
	// Named in V15__posts.sql.
	private readonly slugConstraint = "posts_user_slug_key";

	private readonly columns = `
		id,
		user_id AS "userId",
		slug,
		title,
		summary,
		body,
		cover_url AS "coverUrl",
		tags,
		status,
		published_at AS "publishedAt",
		created_at AS "createdAt",
		updated_at AS "updatedAt"`;

	constructor(@inject(Postgres) private readonly db: Postgres) {}

	async listPublished(userId: string): Promise<Post[]> {
		const rows = await this.db.query<PostProps>(
			`SELECT ${this.columns}
				FROM posts
				WHERE user_id = $1 AND status = 'published'
				ORDER BY published_at DESC`,
			[userId],
		);

		return rows.map((row) => new Post(row));
	}

	async findPublic(userId: string, slug: string): Promise<Post | null> {
		const [row] = await this.db.query<PostProps>(
			`SELECT ${this.columns}
				FROM posts
				WHERE user_id = $1 AND slug = $2 AND status IN ('published', 'unlisted')`,
			[userId, slug],
		);

		if (!row) return null;

		return new Post(row);
	}

	async findBySlug(userId: string, slug: string): Promise<Post | null> {
		const [row] = await this.db.query<PostProps>(
			`SELECT ${this.columns}
				FROM posts
				WHERE user_id = $1 AND slug = $2`,
			[userId, slug],
		);

		if (!row) return null;

		return new Post(row);
	}

	async insert(post: Post): Promise<void> {
		try {
			await this.db.query(
				`INSERT INTO posts (
						id, user_id, slug, title, summary, body, cover_url,
						tags, status, published_at, created_at, updated_at
					)
					VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
				[
					post.id,
					post.userId,
					post.slug,
					post.title,
					post.summary,
					post.body,
					post.coverUrl,
					post.tags,
					post.status,
					post.publishedAt,
					post.createdAt,
					post.updatedAt,
				],
			);
		} catch (err) {
			throw this.slugTakenOr(err);
		}
	}

	// TODO: Use a version column for optimistic locking instead of updated_at.
	async save(post: Post, readAt: Date): Promise<void> {
		try {
			const rows = await this.db.query(
				`UPDATE posts
					SET
						slug = $2,
						title = $3,
						summary = $4,
						body = $5,
						cover_url = $6,
						tags = $7,
						status = $8,
						published_at = $9,
						updated_at = $10
					WHERE id = $1 AND updated_at = $11
					RETURNING id`,
				[
					post.id,
					post.slug,
					post.title,
					post.summary,
					post.body,
					post.coverUrl,
					post.tags,
					post.status,
					post.publishedAt,
					post.updatedAt,
					readAt,
				],
			);

			if (rows.length === 0) throw new PostChanged();
		} catch (err) {
			throw this.slugTakenOr(err);
		}
	}

	private slugTakenOr(err: unknown): unknown {
		if (isUniqueViolation(err, this.slugConstraint)) return new SlugTaken();

		return err;
	}
}
