import "server-only";

import mongoose from "mongoose";

/**
 * Which deployment and database an MCP call is actually talking to.
 *
 * A course created through one MCP endpoint and "not found" through another is
 * almost always a write and a read hitting different databases (a local dev
 * Mongo vs the production one), not a bug in the query. Returning this with
 * write and read results makes that mismatch obvious instead of mysterious.
 */
export function serverIdentity(): {
  environment: string;
  database: string;
  databaseHost: string;
  siteUrl: string;
} {
  const connection = mongoose.connection;
  return {
    environment: process.env.NODE_ENV ?? "development",
    database: connection?.name || process.env.MONGODB_DB || "",
    // Host only — never the credentials from the URI.
    databaseHost: connection?.host ?? "",
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "",
  };
}
