import "reflect-metadata";
import { ErrorCode } from "@thoth/utils/error-codes";
import { NotFound } from "@thoth/utils/errors";
import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { errorHandler } from "~/infrastructure/http/error-handler";
import { PostRouter } from "~/infrastructure/http/index";
import { PostController, type PostService } from "~/modules/posts/index";
import { draftPost } from "../../modules/posts/post.fixture";

const publishedAt = new Date("2026-01-02T00:00:00Z");
const post = draftPost().unlist(publishedAt);

const service = {
	listPublished: async (handle: string | undefined) => {
		if (handle === "ghost") {
			throw new NotFound(ErrorCode.BIO_NOT_FOUND, "No bio");
		}

		return [post];
	},
	getPublic: async (handle: string | undefined, slug: string) => {
		if (handle === "ada" && slug === post.slug) return post;

		throw new NotFound(ErrorCode.POST_NOT_FOUND, "No post");
	},
} as unknown as PostService;

const buildApp = () => {
	const controller = new PostController(service);
	const router = new PostRouter(controller);

	const app = express();
	app.use("/posts", router.routes);
	app.use(errorHandler);

	return app;
};

describe("PostRouter", () => {
	it("RULE-POST-005: The list has no bodies.", async () => {
		const app = buildApp();

		const res = await request(app).get("/posts/ada");

		expect(res.status).toBe(200);
		expect(res.body).toHaveLength(1);
		expect(res.body[0]).not.toHaveProperty("body");
	});

	it("RULE-POST-010: A post by slug includes its status.", async () => {
		const app = buildApp();

		const res = await request(app).get("/posts/ada/hello-world");

		expect(res.status).toBe(200);
		expect(res.body).toMatchObject({
			slug: "hello-world",
			status: "unlisted",
			body: "# Hello",
			publishedAt: "2026-01-02T00:00:00.000Z",
		});
	});

	it("RULE-POST-024: An unknown handle on HTTP → 404 with code `BIO_NOT_FOUND`.", async () => {
		const app = buildApp();

		const res = await request(app).get("/posts/ghost");

		expect(res.status).toBe(404);
		expect(res.body.code).toBe("BIO_NOT_FOUND");
	});

	it("RULE-POST-025: An unknown slug on HTTP → 404 with code `POST_NOT_FOUND`.", async () => {
		const app = buildApp();

		const res = await request(app).get("/posts/ada/ghost");

		expect(res.status).toBe(404);
		expect(res.body.code).toBe("POST_NOT_FOUND");
	});
});
