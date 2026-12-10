import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { HandleSchema } from "@thoth/utils/handle";
import { inject, injectable } from "inversify";
import type { McpRequestContext, McpTool } from "~/infrastructure/mcp/index";
import {
	CreatePostSchema,
	PostSchema,
	PostSummarySchema,
	RenamePostSchema,
	UpdatePostSchema,
} from "../application/post.dto";
import { PostService } from "../application/post.service";

const slugInput = { slug: HandleSchema };

// TODO: Decide if MCP replies need a shared presenter, or stay inline per tool.
const reply = (text: string) => ({
	content: [{ type: "text" as const, text }],
});

@injectable()
export class PostTool implements McpTool {
	constructor(@inject(PostService) private readonly service: PostService) {}

	register(server: McpServer, context: McpRequestContext): void {
		server.registerTool(
			"get_posts",
			{ description: "A handle's published articles, newest first." },
			async () => {
				const posts = await this.service.listPublished(context.handle);
				const summaries = posts.map((post) => PostSummarySchema.parse(post));
				const text = JSON.stringify(summaries);

				return reply(text);
			},
		);

		server.registerTool(
			"get_post",
			{
				description: "One published or unlisted article by slug, with body.",
				inputSchema: slugInput,
			},
			async ({ slug }) => {
				const post = await this.service.getPublic(context.handle, slug);
				const output = PostSchema.parse(post);
				const text = JSON.stringify(output);

				return reply(text);
			},
		);

		server.registerTool(
			"create_post",
			{
				description: "Create a draft article in markdown for the caller.",
				inputSchema: CreatePostSchema.shape,
			},
			async (args) => {
				const post = await this.service.create(this.callerId(context), args);
				return reply(`Created draft "${post.slug}".`);
			},
		);

		server.registerTool(
			"update_post",
			{
				description:
					"Edit one of the caller's articles by slug. Only the given fields change.",
				inputSchema: UpdatePostSchema.shape,
			},
			async (args) => {
				const post = await this.service.update(this.callerId(context), args);
				return reply(`Updated "${post.slug}".`);
			},
		);

		server.registerTool(
			"rename_post",
			{
				description:
					"Give one of the caller's drafts a new slug. Fails once the post has been published.",
				inputSchema: RenamePostSchema.shape,
			},
			async (args) => {
				const post = await this.service.rename(this.callerId(context), args);
				return reply(`Renamed to "${post.slug}".`);
			},
		);

		server.registerTool(
			"publish_post",
			{
				description: "Publish one of the caller's articles. It shows in lists.",
				inputSchema: slugInput,
			},
			async ({ slug }) => {
				const post = await this.service.publish(this.callerId(context), slug);
				return reply(`Published "${post.slug}".`);
			},
		);

		server.registerTool(
			"unlist_post",
			{
				description:
					"Unlist one of the caller's articles. It opens by slug but is left out of lists.",
				inputSchema: slugInput,
			},
			async ({ slug }) => {
				const post = await this.service.unlist(this.callerId(context), slug);
				return reply(`Unlisted "${post.slug}".`);
			},
		);

		server.registerTool(
			"unpublish_post",
			{
				description:
					"Move one of the caller's articles back to draft. Its slug stays fixed.",
				inputSchema: slugInput,
			},
			async ({ slug }) => {
				const post = await this.service.unpublish(this.callerId(context), slug);
				return reply(`"${post.slug}" is a draft again.`);
			},
		);
	}

	// PrivateToolNames lets only a verified bearer reach the write tools.
	private callerId(context: McpRequestContext): string {
		if (!context.principal) {
			throw new Error("writing a post requires a verified principal");
		}

		return context.principal.userId;
	}
}
