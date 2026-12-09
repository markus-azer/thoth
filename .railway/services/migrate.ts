import { preserve, service } from "railway/iac";
import { amsterdam, repo } from "../shared.ts";

// One-shot Flyway job. It exits after `flyway migrate`, so it never restarts.
export function migrate() {
	return service("migrate-api", {
		source: repo,
		build: {
			builder: "DOCKERFILE",
			dockerfilePath: "flyway/Dockerfile",
			watchPatterns: ["/apps/**/sql/**", "/flyway/**"],
		},
		deploy: { restartPolicyType: "NEVER" },
		replicas: { [amsterdam]: 1 },
		// biome-ignore-start lint/style/useNamingConvention: environment variable names
		// biome-ignore-start lint/suspicious/noTemplateCurlyInString: Railway reference syntax
		env: {
			MIGRATIONS: "apps/api/sql",
			FLYWAY_URL:
				"jdbc:postgresql://${{Postgres.RAILWAY_PRIVATE_DOMAIN}}:5432/thoth",
			FLYWAY_USER: "thoth",
			FLYWAY_PASSWORD: "${{Postgres.POSTGRES_PASSWORD}}",
			FLYWAY_PLACEHOLDERS_API_PASSWORD: preserve(),
		},
		// biome-ignore-end lint/suspicious/noTemplateCurlyInString: Railway reference syntax
		// biome-ignore-end lint/style/useNamingConvention: environment variable names
	});
}
