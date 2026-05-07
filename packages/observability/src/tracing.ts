// Placeholder for OpenTelemetry init. Phase 2 keeps this as a no-op so the
// import surface is stable; Phase 3+ wires up @opentelemetry/sdk-node.

export interface InitTracingOptions {
  serviceName: string;
  exporterEndpoint?: string;
}

export const initTracing = (_opts: InitTracingOptions): void => {
  // no-op for now
};

export const shutdownTracing = async (): Promise<void> => {
  // no-op for now
};
