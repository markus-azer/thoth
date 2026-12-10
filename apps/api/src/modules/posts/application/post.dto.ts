import { HandleSchema } from "@thoth/utils/handle";
import { z } from "@thoth/utils/zod";

const PostFields = z.object({
	slug: HandleSchema,
	title: z.string().trim().min(1).max(200),
	summary: z.string().trim().min(1).max(300),
	body: z.string().trim().min(1).max(100000),
	coverUrl: z.url({ protocol: /^https$/ }).nullable(),
	tags: z.array(HandleSchema.max(30)).max(5),
});

const CreatePostSchema = PostFields.extend({
	coverUrl: PostFields.shape.coverUrl.default(null),
	tags: PostFields.shape.tags.default([]),
}).openapi("CreatePost");

export type CreatePostDTO = z.infer<typeof CreatePostSchema>;

const UpdatePostSchema = z.object({
	slug: HandleSchema,
	title: PostFields.shape.title.exactOptional(),
	summary: PostFields.shape.summary.exactOptional(),
	body: PostFields.shape.body.exactOptional(),
	coverUrl: PostFields.shape.coverUrl.exactOptional(),
	tags: PostFields.shape.tags.exactOptional(),
});

export type UpdatePostDTO = z.infer<typeof UpdatePostSchema>;

const RenamePostSchema = z.object({
	slug: HandleSchema,
	newSlug: HandleSchema,
});

export type RenamePostDTO = z.infer<typeof RenamePostSchema>;
