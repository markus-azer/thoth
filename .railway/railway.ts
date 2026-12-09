import { defineRailway, project } from "railway/iac";
import { api } from "./services/api.ts";
import { migrate } from "./services/migrate.ts";
import { postgres, postgresData } from "./services/postgres.ts";
import { web } from "./services/web.ts";

export const partial = "web";

// biome-ignore lint/style/noDefaultExport: Railway requires a default export
export default defineRailway(() =>
	project("thoth", {
		resources: [postgresData, postgres(), migrate(), api(), web()],
	}),
);
