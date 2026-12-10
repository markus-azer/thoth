const POST_STATUSES = ["draft", "published", "unlisted"] as const;

export type PostStatus = (typeof POST_STATUSES)[number];

export type PostProps = Omit<
	Post,
	"edit" | "rename" | "publish" | "unlist" | "unpublish"
>;

export type PostContent = Partial<
	Pick<Post, "title" | "summary" | "body" | "coverUrl" | "tags">
>;

export class SlugLocked extends Error {}

export class Post {
	declare readonly id: string;
	declare readonly userId: string;
	declare readonly slug: string;
	declare readonly title: string;
	declare readonly summary: string;
	declare readonly body: string;
	declare readonly coverUrl: string | null;
	declare readonly tags: readonly string[];
	declare readonly status: PostStatus;
	// Set once, when the post first leaves draft. It also locks the slug.
	declare readonly publishedAt: Date | null;
	declare readonly createdAt: Date;
	declare readonly updatedAt: Date;

	constructor(props: PostProps) {
		Post.requireNonBlank(props.title, "title");
		Post.requireNonBlank(props.summary, "summary");
		Post.requireNonBlank(props.body, "body");

		if (props.status !== "draft" && props.publishedAt === null) {
			throw new Error("A post that left draft must have a publishedAt");
		}

		Object.assign(this, props);
	}

	edit(content: PostContent, now: Date): Post {
		return new Post({ ...this, ...content, updatedAt: now });
	}

	rename(slug: string, now: Date): Post {
		if (slug === this.slug) return this;
		if (this.publishedAt !== null) throw new SlugLocked();

		return new Post({ ...this, slug, updatedAt: now });
	}

	publish(now: Date): Post {
		const publishedAt = this.publishedAt ?? now;

		return new Post({
			...this,
			status: "published",
			publishedAt,
			updatedAt: now,
		});
	}

	unlist(now: Date): Post {
		const publishedAt = this.publishedAt ?? now;

		return new Post({
			...this,
			status: "unlisted",
			publishedAt,
			updatedAt: now,
		});
	}

	unpublish(now: Date): Post {
		return new Post({ ...this, status: "draft", updatedAt: now });
	}

	private static requireNonBlank(value: string, field: string): void {
		if (!value.trim()) throw new Error(`Post ${field} must not be blank`);
	}
}
