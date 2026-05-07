import { type SupplierCode, type SupplierConnector } from "@ssa/domain";

export class ConnectorRegistry {
  private readonly connectors = new Map<SupplierCode, SupplierConnector>();

  register(connector: SupplierConnector): void {
    if (this.connectors.has(connector.supplierCode)) {
      throw new Error(`connector already registered: ${connector.supplierCode}`);
    }
    this.connectors.set(connector.supplierCode, connector);
  }

  has(code: SupplierCode): boolean {
    return this.connectors.has(code);
  }

  get(code: SupplierCode): SupplierConnector {
    const c = this.connectors.get(code);
    if (!c) {
      throw new Error(`connector not registered: ${code}`);
    }
    return c;
  }

  list(): readonly SupplierConnector[] {
    return [...this.connectors.values()];
  }
}
