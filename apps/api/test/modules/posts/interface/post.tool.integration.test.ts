import "reflect-metadata";
import { describe, expect, it, vi } from "vitest";
import type { PostService } from "~/modules/posts/application/post.service";
import { PostTool } from "~/modules/posts/interface/post.tool";
import { connectMcp } from "../../../support/mcp";
import { draftPost } from "../post.fixture";

const publishedAt = new Date("2026-01-02T00:00:00Z");
const post = draftPost().publish(publishedAt);

const principal = { userId: "u1", scopes: [] };

const readJson = (content: unknown) => {
	const [first] = content as [{ text: string }];

	return JSON.parse(first.text);
};

const setup = () => {
	const service = {
		listPublished: vi.fn().mockResolvedValue([post]),
		getPublic: vi.fn().mockResolvedValue(post),
		create: vi.fn().mockResolvedValue(post),
		update: vi.fn().mockResolvedValue(post),
		rename: vi.fn().mockResolvedValue(post),
		publish: vi.fn().mockResolvedValue(post),
		unlist: vi.fn().mockResolvedValue(post),
		unpublish: vi.fn().mockResolvedValue(post),
	};

	const tool = new PostTool(service as unknown as PostService);

	return { tool, service };
};

describe("PostTool", () => {
	it("registers the eight post tools", async () => {
		const { tool } = setup();
		const client = await connectMcp({}, tool);

		const { tools } = await client.listTools();

		const names = tools.map((registered) => registered.name).sort();
		expect(names).toEqual([
			"create_post",
			"get_post",
			"get_posts",
			"publish_post",
			"rename_post",
			"unlist_post",
			"unpublish_post",
			"update_post",
		]);
	});

	it("RULE-POST-015: A bad slug → INVALID_INPUT.", async () => {
		const { tool, service } = setup();
		const client = await connectMcp({ principal }, tool);

		const result = await client.callTool({
			name: "create_post",
			arguments: {
				slug: "Bad Slug",
				title: "Title",
				summary: "Summary",
				body: "Body",
			},
		});

		expect(result.isError).toBe(true);
		expect(service.create).not.toHaveBeenCalled();
	});

	it("get_posts replies with the post summaries", async () => {
		const { tool, service } = setup();
		const client = await connectMcp({ handle: "markus-azer" }, tool);

		const result = await client.callTool({ name: "get_posts", arguments: {} });

		const summaries = readJson(result.content);
		expect(summaries).toEqual([
			expect.objectContaining({
				slug: "hello-world",
				title: "Hello world",
				publishedAt: "2026-01-02T00:00:00.000Z",
			}),
		]);
		expect(summaries[0]).not.toHaveProperty("body");
		expect(service.listPublished).toHaveBeenCalledWith("markus-azer");
	});

	it("get_post replies with the full post", async () => {
		const { tool, service } = setup();
		const client = await connectMcp({ handle: "markus-azer" }, tool);

		const result = await client.callTool({
			name: "get_post",
			arguments: { slug: "hello-world" },
		});

		const output = readJson(result.content);
		expect(output).toMatchObject({
			slug: "hello-world",
			status: "published",
			body: "# Hello",
		});
		expect(service.getPublic).toHaveBeenCalledWith(
			"markus-azer",
			"hello-world",
		);
	});

	it("update_post passes the caller and the input to the service", async () => {
		const { tool, service } = setup();
		const client = await connectMcp({ principal }, tool);

		await client.callTool({
			name: "update_post",
			arguments: { slug: "hello-world", title: "New title" },
		});

		expect(service.update).toHaveBeenCalledWith("u1", {
			slug: "hello-world",
			title: "New title",
		});
	});

	it("rename_post passes the caller and the new slug to the service", async () => {
		const { tool, service } = setup();
		const client = await connectMcp({ principal }, tool);

		await client.callTool({
			name: "rename_post",
			arguments: { slug: "hello-world", newSlug: "renamed" },
		});

		expect(service.rename).toHaveBeenCalledWith("u1", {
			slug: "hello-world",
			newSlug: "renamed",
		});
	});

	it.each([
		["publish_post", "publish"],
		["unlist_post", "unlist"],
		["unpublish_post", "unpublish"],
	] as const)("%s calls service.%s for the caller", async (name, method) => {
		const { tool, service } = setup();
		const client = await connectMcp({ principal }, tool);

		await client.callTool({ name, arguments: { slug: "hello-world" } });

		expect(service[method]).toHaveBeenCalledWith("u1", "hello-world");
	});
});
