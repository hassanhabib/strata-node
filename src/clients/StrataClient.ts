import { NodeHashBroker } from "../brokers/hashes/NodeHashBroker.js";
import { NodeLoggingBroker } from "../brokers/loggings/NodeLoggingBroker.js";
import { NodeProcessBroker } from "../brokers/processes/NodeProcessBroker.js";
import { NodeTimeBroker } from "../brokers/times/NodeTimeBroker.js";
import type { Logger } from "../models/brokers/loggings/Logger.js";
import { ArtifactService } from "../services/foundations/artifacts/ArtifactService.js";
import { EngineService } from "../services/foundations/engines/EngineService.js";
import { EngineProcessingService } from "../services/processings/engines/EngineProcessingService.js";
import { ArtifactsClient } from "./artifacts/ArtifactsClient.js";
import { EnginesClient } from "./engines/EnginesClient.js";

export interface StrataClientOptions {
  // Where log lines go; left out, nothing is logged.
  readonly logger?: Logger;
}

const SILENT_LOGGER: Logger = {
  information: () => undefined,
  warning: () => undefined,
  error: () => undefined,
  critical: () => undefined,
};

// The package's entry point. One client runs one engine: a host that runs two engines makes two
// clients. `engines` starts, runs and quits the engine; `artifacts` checks a downloaded engine
// archive against its release's checksums before it is unpacked.
export class StrataClient {
  public readonly engines: EnginesClient;
  public readonly artifacts: ArtifactsClient;

  public constructor(strataClientOptions: StrataClientOptions = {}) {
    const loggingBroker = new NodeLoggingBroker(strataClientOptions.logger ?? SILENT_LOGGER);
    const timeBroker = new NodeTimeBroker();
    const engineService = new EngineService(new NodeProcessBroker(), timeBroker, loggingBroker);

    this.engines = new EnginesClient(new EngineProcessingService(engineService, timeBroker, loggingBroker));
    this.artifacts = new ArtifactsClient(new ArtifactService(new NodeHashBroker(), loggingBroker));
  }
}
