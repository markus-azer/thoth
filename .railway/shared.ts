import { github } from "railway/iac";

export const amsterdam = "europe-west4-drams3a";

// Deploys wait for every GitHub Actions workflow on the commit to pass.
export const repo = github("markus-azer/thoth", { checkSuites: true });
