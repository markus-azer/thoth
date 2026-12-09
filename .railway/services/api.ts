import { preserve, service } from "railway/iac";
import { amsterdam, repo } from "../shared.ts";

export function api() {
	return service("api", {
		source: repo,
		build: {
			builder: "DOCKERFILE",
			dockerfilePath: "apps/api/Dockerfile",
			watchPatterns: [
				"/apps/api/**",
				"/packages/**",
				"/package.json",
				"/pnpm-lock.yaml",
				"/pnpm-workspace.yaml",
				"/turbo.json",
			],
		},
		deploy: { restartPolicyMaxRetries: 3 },
		domains: [{ domain: "api.markus-azer.com", port: 3002 }],
		healthcheck: "/health/ready",
		healthcheckTimeout: 30,
		replicas: { [amsterdam]: 1 },
		// biome-ignore-start lint/style/useNamingConvention: environment variable names
		env: {
			PORT: "3002",
			METRICS_PORT: "9090",
			LOG_LEVEL: "info",
			OTEL_ENABLED: "false",
			CORS_ORIGINS: "https://markus-azer.com",
			BETTER_AUTH_URL: "https://api.markus-azer.com",
			LLM_MODEL: "anthropic/claude-haiku-5.5",
			// migrate-api owns the api role password.
			DATABASE_URL:
				// biome-ignore lint/suspicious/noTemplateCurlyInString: Railway reference syntax
				"postgresql://api:${{migrate-api.FLYWAY_PLACEHOLDERS_API_PASSWORD}}@${{Postgres.RAILWAY_PRIVATE_DOMAIN}}:5432/thoth",

			GITHUB_CLIENT_ID: preserve(),
			GITHUB_CLIENT_SECRET: preserve(),
			BETTER_AUTH_SECRET: preserve(),
			OPENROUTER_API_KEY: preserve(),
		},
		// biome-ignore-end lint/style/useNamingConvention: environment variable names
	});
}
