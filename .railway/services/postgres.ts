import { image, preserve, service, volume } from "railway/iac";
import { amsterdam } from "../shared.ts";

export const postgresData = volume("postgres-data", {
	region: amsterdam,
	sizeMB: 500,
});

export function postgres() {
	return service("Postgres", {
		source: image("ghcr.io/railwayapp-templates/postgres-ssl:16"),
		// Railway's defaults. Omitting them diffs forever.
		build: { builder: "DOCKERFILE", dockerfilePath: "" },
		volumeMounts: { "/var/lib/postgresql/data": postgresData },
		replicas: { [amsterdam]: 1 },
		// biome-ignore-start lint/style/useNamingConvention: environment variable names
		env: {
			PGDATA: "/var/lib/postgresql/data/pgdata",
			POSTGRES_USER: "thoth",
			POSTGRES_DB: "thoth",

			POSTGRES_PASSWORD: preserve(),
			DATABASE_URL: preserve(),
		},
		// biome-ignore-end lint/style/useNamingConvention: environment variable names
	});
}
