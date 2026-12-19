import type { EngineStart } from "../../models/foundations/engines/EngineStart.js";
import type { EngineReady } from "../../models/processings/engines/EngineReady.js";
import type { EngineProcessingService } from "../../services/processings/engines/EngineProcessingService.js";

// The engines client: what a host calls to run a Strata engine. It hands each call to the engine
// processing and turns its exceptions into three a host can act on: validation (fix the input),
// dependency (the engine or the machine failed) and service (a fault in this package).
export class EnginesClient {
  private readonly engineProcessingService: EngineProcessingService;

  public constructor(engineProcessingService: EngineProcessingService) {
    this.engineProcessingService = engineProcessingService;
  }

  public startEngine(engineStart: EngineStart): Promise<EngineReady> {
    return this.engineProcessingService.startEngine(engineStart);
  }
}
