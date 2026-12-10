import type { Request, Response } from "express";
import { inject, injectable } from "inversify";
import { PostSchema, PostSummarySchema } from "../application/post.dto";
import { PostService } from "../application/post.service";

@injectable()
export class PostController {
	constructor(@inject(PostService) private readonly service: PostService) {}

	list = async (
		req: Request<{ handle: string }>,
		res: Response,
	): Promise<void> => {
		const posts = await this.service.listPublished(req.params.handle);
		const summaries = posts.map((post) => PostSummarySchema.parse(post));

		res.json(summaries);
	};

	get = async (
		req: Request<{ handle: string; slug: string }>,
		res: Response,
	): Promise<void> => {
		const { handle, slug } = req.params;
		const post = await this.service.getPublic(handle, slug);

		const body = PostSchema.parse(post);

		res.json(body);
	};
}
