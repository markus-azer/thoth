import "reflect-metadata";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createContainer } from "~/di/index";
import { env } from "~/env";
import { HttpServer } from "~/infrastructure/http/server";
import { McpTool, PrivateToolNames } from "~/infrastructure/mcp/index";

const container = await createContainer();

// Bind a dummy tool through the DI to prove tools/list end-to-end.
const testTool: McpTool = {
	register: (mcp) => {
		mcp.registerTool(
			"test-ping",
			{ description: "integration test tool" },
			() => ({ content: [{ type: "text", text: "pong" }] }),
		);
	},
};
container.bind(McpTool).toConstantValue(testTool);

let capturedContext: { handle?: string } | undefined;
const contextProbeTool: McpTool = {
	register: (_mcp, context) => {
		capturedContext = context;
	},
};
container.bind(McpTool).toConstantValue(contextProbeTool);

const throwingTool: McpTool = {
	register: (mcp) => {
		mcp.registerTool(
			"test-throw",
			{ description: "integration test tool that always fails" },
			() => {
				throw new Error("boom");
			},
		);
	},
};
container.bind(McpTool).toConstantValue(throwingTool);

const server = container.get(HttpServer);
const base = `http://localhost:${env.PORT}`;

describe("HttpServer", () => {
	beforeAll(async () => {
		await server.start();
	});

	afterAll(async () => {
		await server.stop();
	});

	it("serves the welcome route on /", async () => {
		const res = await request(base).get("/");

		expect(res.status).toBe(200);
		expect(res.body).toEqual({ name: "@thoth/api", status: "ok" });
	});

	it("echoes x-request-id back on the response", async () => {
		const res = await request(base)
			.get("/")
			.set("x-request-id", "test-request-42");

		expect(res.headers["x-request-id"]).toBe("test-request-42");
	});

	it("generates x-request-id when client does not send one", async () => {
		const res = await request(base).get("/");

		expect(res.headers["x-request-id"]).toMatch(/^[A-Za-z0-9_-]{1,128}$/);
	});

	it("RULE-OAS-001: serves the OpenAPI document at /openapi.json", async () => {
		const res = await request(base).get("/openapi.json");

		expect(res.status).toBe(200);
		expect(res.body.openapi).toBe("3.1.0");
	});

	it("RULE-OAS-002: serves Swagger UI at /docs", async () => {
		const res = await request(base).get("/docs/").redirects(1);

		expect(res.status).toBe(200);
		expect(res.text).toContain("swagger-ui");
	});

	it('RULE-HEALTH-001: `/health/live` returns 200 with `{ status: "ok" }`', async () => {
		const res = await request(base).get("/health/live");

		expect(res.status).toBe(200);
		expect(res.body).toEqual({ status: "ok" });
	});

	it('RULE-HEALTH-003: `/health/ready` returns 503 with `status: "degraded"` before `start()`', async () => {
		const res = await request(base).get("/health/ready");

		expect(res.status).toBe(503);
		expect(res.body.status).toBe("degraded");
	});

	it("serves oauth protected-resource metadata for MCP discovery", async () => {
		const res = await request(base).get(
			"/.well-known/oauth-protected-resource",
		);

		expect(res.status).toBe(200);
		expect(res.body.resource).toBe(env.BETTER_AUTH_URL);
	});

	describe("MCP", () => {
		// Streamable HTTP requires the client to accept both JSON and SSE.
		const accept = "application/json, text/event-stream";
		const initialize = {
			jsonrpc: "2.0",
			id: 1,
			method: "initialize",
			params: {
				protocolVersion: "2024-11-05",
				capabilities: {},
				clientInfo: { name: "test", version: "1.0" },
			},
		};

		afterEach(() => {
			const privateTools = container.get<Set<string>>(PrivateToolNames);
			privateTools.delete("remember");
		});

		it("RULE-MCP-001: Mounts at `POST /mcp` and `POST /mcp/:handle`.", async () => {
			const bare = await request(base)
				.post("/mcp")
				.set("Accept", accept)
				.send(initialize);
			const withHandle = await request(base)
				.post("/mcp/markus-azer")
				.set("Accept", accept)
				.send(initialize);

			expect(bare.status).toBe(200);
			expect(withHandle.status).toBe(200);
		});

		it("RULE-MCP-002: Transport is MCP streamable HTTP", async () => {
			const res = await request(base)
				.post("/mcp")
				.set("Accept", accept)
				.send(initialize);

			expect(res.body.jsonrpc).toBe("2.0");
			expect(res.body.result.protocolVersion).toBeDefined();
			expect(res.body.result.serverInfo.name).toBe("@thoth/api");
		});

		it("RULE-MCP-003: `:handle`, when present, passes through to the public tool unchanged.", async () => {
			await request(base)
				.post("/mcp/markus-azer")
				.set("Accept", accept)
				.send(initialize);

			expect(capturedContext?.handle).toBe("markus-azer");
		});

		it("RULE-MCP-005: Empty `:handle` segment (`/mcp/`) → same as bare `/mcp`.", async () => {
			await request(base).post("/mcp/").set("Accept", accept).send(initialize);

			expect(capturedContext?.handle).toBeUndefined();
		});

		it("lists registered tools via tools/list", async () => {
			const res = await request(base)
				.post("/mcp")
				.set("Accept", accept)
				.send({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} });

			const names = res.body.result.tools.map((t: { name: string }) => t.name);

			expect(res.status).toBe(200);
			expect(names).toContain("test-ping");
		});

		it("calls a public tool anonymously", async () => {
			const res = await request(base)
				.post("/mcp")
				.set("Accept", accept)
				.send({
					jsonrpc: "2.0",
					id: 3,
					method: "tools/call",
					params: { name: "test-ping", arguments: {} },
				});

			expect(res.status).toBe(200);
			expect(res.body.result.content[0].text).toBe("pong");
		});

		it("401s a private tool call with no token", async () => {
			// The middleware holds this Set instance, so mutate it in place.
			const privateTools = container.get<Set<string>>(PrivateToolNames);
			privateTools.add("remember");

			const res = await request(base)
				.post("/mcp")
				.send({
					jsonrpc: "2.0",
					id: 4,
					method: "tools/call",
					params: { name: "remember" },
				});

			expect(res.status).toBe(401);
		});

		it("RULE-MCP-006: A private tool call on `/mcp/:handle` → 404.", async () => {
			const privateTools = container.get<Set<string>>(PrivateToolNames);
			privateTools.add("remember");

			const res = await request(base)
				.post("/mcp/markus-azer")
				.send({
					jsonrpc: "2.0",
					id: 9,
					method: "tools/call",
					params: { name: "remember" },
				});

			expect(res.status).toBe(404);
		});

		it("RULE-MCP-009: A tool call, success or tool-level error → 200", async () => {
			const res = await request(base)
				.post("/mcp")
				.set("Accept", accept)
				.send({
					jsonrpc: "2.0",
					id: 10,
					method: "tools/call",
					params: { name: "test-throw", arguments: {} },
				});

			expect(res.status).toBe(200);
			expect(res.body.result.isError).toBe(true);
		});

		it("RULE-BIO-005: `create_bio` and `update_bio` are private.", async () => {
			const call = (name: string, path: string) =>
				request(base).post(path).send({
					jsonrpc: "2.0",
					id: 20,
					method: "tools/call",
					params: { name },
				});

			for (const name of ["create_bio", "update_bio"]) {
				const onHandle = await call(name, "/mcp/markus-azer");
				const onBareNoToken = await call(name, "/mcp");

				expect(onHandle.status).toBe(404);
				expect(onBareNoToken.status).toBe(401);
			}
		});

		it("RULE-POST-011: The write tools are private.", async () => {
			const call = (name: string, path: string) =>
				request(base).post(path).send({
					jsonrpc: "2.0",
					id: 21,
					method: "tools/call",
					params: { name },
				});

			const writeTools = [
				"create_post",
				"update_post",
				"rename_post",
				"publish_post",
				"unlist_post",
				"unpublish_post",
			];

			for (const name of writeTools) {
				const onHandle = await call(name, "/mcp/markus-azer");
				const onBareNoToken = await call(name, "/mcp");

				expect(onHandle.status).toBe(404);
				expect(onBareNoToken.status).toBe(401);
			}
		});
	});
});
