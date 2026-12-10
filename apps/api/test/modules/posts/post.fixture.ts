import { Post, type PostProps } from "~/modules/posts/domain/post";

export const draftPost = (overrides: Partial<PostProps> = {}): Post =>
	new Post({
		id: "018e5e9a-79c1-7c3e-8b1a-000000000001",
		userId: "u1",
		slug: "hello-world",
		title: "Hello world",
		summary: "A first post.",
		body: "# Hello",
		coverUrl: null,
		tags: ["intro"],
		status: "draft",
		publishedAt: null,
		createdAt: new Date(2026, 0, 1),
		updatedAt: new Date(2026, 0, 1),
		...overrides,
	});
