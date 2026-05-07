import { GraphQLClient } from "graphql-request";

export interface AdminClientOptions {
  shopDomain: string;
  accessToken: string;
  apiVersion: string; // e.g. "2025-01"
}

export const createAdminClient = (opts: AdminClientOptions): GraphQLClient => {
  const url = `https://${opts.shopDomain}/admin/api/${opts.apiVersion}/graphql.json`;
  return new GraphQLClient(url, {
    headers: {
      "X-Shopify-Access-Token": opts.accessToken,
      "Content-Type": "application/json",
    },
  });
};
