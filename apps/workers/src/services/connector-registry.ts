import { AliExpressConnector, AliExpressCredentials } from "@ssa/connector-aliexpress";
import { AutoDSConnector, AutoDSCredentials } from "@ssa/connector-autods";
import { CJConnector, CJCredentials } from "@ssa/connector-cj";
import { MockSupplierConnector } from "@ssa/connector-mock";
import { SpocketConnector, SpocketCredentials } from "@ssa/connector-spocket";
import { ZendropConnector, ZendropCredentials } from "@ssa/connector-zendrop";
import { ConnectorRegistry } from "@ssa/connectors-core";
import { type Env, SupplierEnv } from "@ssa/config";

// Identical to apps/api/src/services/connector-registry.ts. The duplication is
// intentional for now — workers and the API are deployable independently and
// shouldn't share a runtime module boundary just to dedupe ~30 lines. If this
// drifts, extract to a shared internal package.
export const buildConnectorRegistry = (env: Env): ConnectorRegistry => {
  const cfg = SupplierEnv(env);
  const registry = new ConnectorRegistry();

  if (cfg.mock.enabled) {
    registry.register(new MockSupplierConnector());
  }
  if (cfg.cj.enabled) {
    const parsed = CJCredentials.safeParse(cfg.cj);
    if (parsed.success) {
      registry.register(new CJConnector(parsed.data));
    }
  }
  if (cfg.spocket.enabled) {
    const parsed = SpocketCredentials.safeParse(cfg.spocket);
    if (parsed.success) {
      registry.register(new SpocketConnector(parsed.data));
    }
  }
  if (cfg.autods.enabled) {
    const parsed = AutoDSCredentials.safeParse(cfg.autods);
    if (parsed.success) {
      registry.register(new AutoDSConnector(parsed.data));
    }
  }
  if (cfg.zendrop.enabled) {
    const parsed = ZendropCredentials.safeParse(cfg.zendrop);
    if (parsed.success) {
      registry.register(new ZendropConnector(parsed.data));
    }
  }
  if (cfg.aliexpress.enabled) {
    const parsed = AliExpressCredentials.safeParse(cfg.aliexpress);
    if (parsed.success) {
      registry.register(new AliExpressConnector(parsed.data));
    }
  }

  return registry;
};
