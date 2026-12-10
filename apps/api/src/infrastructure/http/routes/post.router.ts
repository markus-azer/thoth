import { Router } from "express";
import { inject, injectable } from "inversify";
import {
	PostController,
	PostParamsSchema,
	PostSchema,
	PostSummarySchema,
} from "~/modules/posts/index";
import { registry } from "../openapi/registry";

@injectable()
export class PostRouter {
	constructor(
		@inject(PostController) private readonly controller: PostController,
	) {}

	// Side-effect: registers schemas into the OpenAPI registry. Call once.
	get routes(): Router {
		const router = Router();

		router.get("/:handle", this.controller.list);
		router.get("/:handle/:slug", this.controller.get);
		registry.register("PostSummary", PostSummarySchema);
		registry.register("Post", PostSchema);
		registry.registerPath({
			method: "get",
			path: "/posts/{handle}",
			summary: "List a handle's published posts, newest first",
			tags: ["Posts"],
			request: { params: PostParamsSchema.pick({ handle: true }) },
			responses: {
				200: {
					description: "The published posts, without bodies.",
					content: {
						"application/json": { schema: PostSummarySchema.array() },
					},
				},
				404: { description: "No bio for that handle." },
			},
		});
		registry.registerPath({
			method: "get",
			path: "/posts/{handle}/{slug}",
			summary: "Get a published or unlisted post by slug",
			tags: ["Posts"],
			request: { params: PostParamsSchema },
			responses: {
				200: {
					description: "The post.",
					content: { "application/json": { schema: PostSchema } },
				},
				404: { description: "No such post, or it is a draft." },
			},
		});

		return router;
	}
}
