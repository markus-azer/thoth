import { createMiddleware } from "@promster/express";
import { parseOrigins } from "@thoth/utils/parseOrigins";
import cors from "cors";
import express, { type Application } from "express";
import helmet from "helmet";
import { inject, injectable } from "inversify";
import { pinoHttp } from "pino-http";
import swaggerUi from "swagger-ui-express";
import { env } from "~/env";
import { PrivateToolNames } from "~/infrastructure/mcp/index";
import { AuthPort } from "~/modules/auth/index";
import { errorHandler } from "./error-handler";
import { mcpAuthMiddleware } from "./mcp-auth.middleware";
import { generateOpenApiDocument } from "./openapi/registry";
import { pinoHttpOptions } from "./pino-http-options";
import { requestContext } from "./request-context";
import { AgentRouter } from "./routes/agent.router";
import { AuthRouter } from "./routes/auth.router";
import { BioRouter } from "./routes/bio.router";
import { HealthRouter } from "./routes/health.router";
import { McpRouter } from "./routes/mcp.router";
import { PostRouter } from "./routes/post.router";
import { WelcomeRouter } from "./routes/welcome.router";

@injectable()
export class AppRouter {
	constructor(
		@inject(WelcomeRouter) private readonly welcomeRouter: WelcomeRouter,
		@inject(HealthRouter) private readonly healthRouter: HealthRouter,
		@inject(BioRouter) private readonly bioRouter: BioRouter,
		@inject(PostRouter) private readonly postRouter: PostRouter,
		@inject(AgentRouter) private readonly agentRouter: AgentRouter,
		@inject(McpRouter) private readonly mcpRouter: McpRouter,
		@inject(AuthRouter) private readonly authRouter: AuthRouter,
		@inject(AuthPort) private readonly authPort: AuthPort,
		@inject(PrivateToolNames) private readonly privateTools: Set<string>,
	) {}

	mount(app: Application): void {
		// CSP is enabled in prod. In dev/test it's disabled so the /docs Swagger UI works.
		app.use(helmet({ contentSecurityPolicy: env.isProd }));
		app.use(cors({ origin: parseOrigins(env.CORS_ORIGINS) }));
		// requestContext before pino-http: pino's logs carry requestId.
		app.use(requestContext);
		app.use(pinoHttp(pinoHttpOptions));
		app.use(createMiddleware({ app }));
		app.use("/", this.welcomeRouter.routes);
		app.use("/health", this.healthRouter.routes);
		app.use("/bio", this.bioRouter.routes);
		app.use("/posts", this.postRouter.routes);
		app.use("/threads", express.json(), this.agentRouter.routes);
		app.use("/", this.authRouter.routes);
		app.use(
			"/mcp",
			express.json(),
			mcpAuthMiddleware(
				(t) => this.authPort.verifyBearer(t),
				this.privateTools,
				`${env.BETTER_AUTH_URL}/.well-known/oauth-protected-resource`,
			),
			this.mcpRouter.routes,
		);

		if (!env.isProd) {
			const spec = generateOpenApiDocument();
			app.get("/openapi.json", (_req, res) => {
				res.json(spec);
			});
			app.use(
				"/docs",
				...swaggerUi.serve,
				swaggerUi.setup(spec, { customSiteTitle: "@thoth/api" }),
			);
		}

		app.use(errorHandler);
	}
}
