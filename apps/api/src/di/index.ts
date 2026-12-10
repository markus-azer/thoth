import { IdGenerator, UuidGenerator } from "@thoth/core";
import { Container } from "inversify";
import { Postgres } from "~/infrastructure/db/index";
import {
	AgentRouter,
	AppRouter,
	AuthRouter,
	BioRouter,
	HealthRouter,
	HttpServer,
	McpRouter,
	MetricsServer,
	PostRouter,
	WelcomeRouter,
} from "~/infrastructure/http/index";
import { McpTool, PrivateToolNames } from "~/infrastructure/mcp/index";
import {
	AgentController,
	AgentModel,
	AgentService,
	AgentTools,
	MessageRepository,
	ProfileRepository,
	ThreadRepository,
	UiModel,
} from "~/modules/agent/index";
import { BioProfileRepository } from "~/modules/agent/infrastructure/agent.bio-profile-repository";
import { McpAgentTools } from "~/modules/agent/infrastructure/agent.mcp-tools";
import { OpenRouterAgentModel } from "~/modules/agent/infrastructure/agent.openrouter-model";
import { OpenRouterUiModel } from "~/modules/agent/infrastructure/agent.openrouter-ui-model";
import { PostgresMessageRepository } from "~/modules/agent/infrastructure/agent.pg-message-repository";
import { PostgresThreadRepository } from "~/modules/agent/infrastructure/agent.pg-thread-repository";
import {
	Auth,
	AuthController,
	AuthPort,
	BetterAuthVerifier,
	createAuth,
} from "~/modules/auth/index";
import {
	BioController,
	BioRepository,
	BioService,
	BioTool,
} from "~/modules/bio/index";
import { PostgresBioRepository } from "~/modules/bio/infrastructure/bio.pg-repository";
import {
	FeedbackRepository,
	FeedbackService,
	FeedbackTool,
	OwnerRepository,
} from "~/modules/feedback/index";
import { BioOwnerRepository } from "~/modules/feedback/infrastructure/feedback.bio-owner-repository";
import { PostgresFeedbackRepository } from "~/modules/feedback/infrastructure/feedback.pg-repository";
import {
	DbProbe,
	HealthController,
	HealthService,
} from "~/modules/health/index";
import { PostgresDbProbe } from "~/modules/health/infrastructure/health.pg-probe";
import {
	AuthorRepository,
	PostController,
	PostRepository,
	PostService,
	PostTool,
} from "~/modules/posts/index";
import { PostgresPostRepository } from "~/modules/posts/infrastructure/post.pg-repository";
import { BioAuthorRepository } from "~/modules/posts/infrastructure/posts.bio-author-repository";
import { QueryRunner, QueryTool } from "~/modules/query/index";
import { PostgresQueryRunner } from "~/modules/query/infrastructure/query.pg-runner";

export async function createContainer(): Promise<Container> {
	const container = new Container();

	// infrastructure
	container.bind(Postgres).toSelf().inSingletonScope();
	container.bind(IdGenerator).to(UuidGenerator).inSingletonScope();
	container.bind(MetricsServer).toSelf().inSingletonScope();
	container.bind(HttpServer).toSelf().inSingletonScope();
	container.bind(AppRouter).toSelf().inSingletonScope();
	container.bind(WelcomeRouter).toSelf().inSingletonScope();
	container.bind(McpRouter).toSelf().inSingletonScope();

	// health module
	container.bind(HealthRouter).toSelf().inSingletonScope();
	container.bind(HealthController).toSelf().inSingletonScope();
	container.bind(DbProbe).to(PostgresDbProbe).inSingletonScope();
	container.bind(HealthService).toSelf().inSingletonScope();

	// feedback module
	container.bind(McpTool).to(FeedbackTool).inSingletonScope();
	container
		.bind(FeedbackRepository)
		.to(PostgresFeedbackRepository)
		.inSingletonScope();
	container.bind(OwnerRepository).to(BioOwnerRepository).inSingletonScope();
	container.bind(FeedbackService).toSelf().inSingletonScope();

	// query module
	container.bind(McpTool).to(QueryTool).inSingletonScope();
	container.bind(QueryRunner).to(PostgresQueryRunner).inSingletonScope();

	// bio module
	container.bind(BioRouter).toSelf().inSingletonScope();
	container.bind(BioController).toSelf().inSingletonScope();
	container.bind(McpTool).to(BioTool).inSingletonScope();
	container.bind(BioRepository).to(PostgresBioRepository).inSingletonScope();
	container.bind(BioService).toSelf().inSingletonScope();

	// posts module
	container.bind(PostRouter).toSelf().inSingletonScope();
	container.bind(PostController).toSelf().inSingletonScope();
	container.bind(McpTool).to(PostTool).inSingletonScope();
	container.bind(PostRepository).to(PostgresPostRepository).inSingletonScope();
	container.bind(AuthorRepository).to(BioAuthorRepository).inSingletonScope();
	container.bind(PostService).toSelf().inSingletonScope();

	// agent module
	container.bind(AgentRouter).toSelf().inSingletonScope();
	container.bind(AgentController).toSelf().inSingletonScope();
	container.bind(AgentModel).to(OpenRouterAgentModel).inSingletonScope();
	container.bind(UiModel).to(OpenRouterUiModel).inSingletonScope();
	container.bind(AgentTools).to(McpAgentTools).inSingletonScope();
	container.bind(ProfileRepository).to(BioProfileRepository).inSingletonScope();
	container
		.bind(ThreadRepository)
		.to(PostgresThreadRepository)
		.inSingletonScope();
	container
		.bind(MessageRepository)
		.to(PostgresMessageRepository)
		.inSingletonScope();
	container.bind(AgentService).toSelf().inSingletonScope();

	// auth module
	container
		.bind(Auth)
		.toResolvedValue((pg: Postgres) => createAuth(pg.pool), [Postgres])
		.inSingletonScope();
	container.bind(AuthPort).to(BetterAuthVerifier).inSingletonScope();
	container.bind(AuthController).toSelf().inSingletonScope();
	container.bind(AuthRouter).toSelf().inSingletonScope();

	// The tool names that require auth. Each module registers its own.
	container
		.bind(PrivateToolNames)
		.toConstantValue(
			new Set<string>([
				"create_bio",
				"update_bio",
				"query",
				"create_post",
				"update_post",
				"rename_post",
				"publish_post",
				"unlist_post",
				"unpublish_post",
			]),
		);

	return container;
}
