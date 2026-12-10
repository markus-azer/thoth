import { HandleSchema } from "@thoth/utils/handle";
import { z } from "@thoth/utils/zod";
import { POST_STATUSES } from "../domain/post";

const StatusSchema = z.enum(POST_STATUSES);

const PostFields = z.object({
	slug: HandleSchema,
	title: z.string().trim().min(1).max(200),
	summary: z.string().trim().min(1).max(300),
	body: z.string().trim().min(1).max(100000),
	coverUrl: z.url({ protocol: /^https$/ }).nullable(),
	tags: z.array(HandleSchema.max(30)).max(5),
});

export const CreatePostSchema = PostFields.extend({
	coverUrl: PostFields.shape.coverUrl.default(null),
	tags: PostFields.shape.tags.default([]),
}).openapi("CreatePost");

export type CreatePostDTO = z.infer<typeof CreatePostSchema>;

export const UpdatePostSchema = z.object({
	slug: HandleSchema,
	title: PostFields.shape.title.exactOptional(),
	summary: PostFields.shape.summary.exactOptional(),
	body: PostFields.shape.body.exactOptional(),
	coverUrl: PostFields.shape.coverUrl.exactOptional(),
	tags: PostFields.shape.tags.exactOptional(),
});

export type UpdatePostDTO = z.infer<typeof UpdatePostSchema>;

export const RenamePostSchema = z.object({
	slug: HandleSchema,
	newSlug: HandleSchema,
});

export type RenamePostDTO = z.infer<typeof RenamePostSchema>;

export const PostParamsSchema = z.object({
	handle: HandleSchema,
	slug: HandleSchema,
});

export const PostSchema = PostFields.extend({
	status: StatusSchema,
	publishedAt: z.date().nullable(),
	updatedAt: z.date(),
}).openapi("Post");

export const PostSummarySchema = PostSchema.omit({
	body: true,
	status: true,
	updatedAt: true,
}).openapi("PostSummary");
