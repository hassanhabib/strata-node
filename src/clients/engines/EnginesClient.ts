import { EngineClientDependencyException } from "../../models/clients/engines/exceptions/EngineClientDependencyException.js";
import { EngineClientServiceException } from "../../models/clients/engines/exceptions/EngineClientServiceException.js";
import { EngineClientValidationException } from "../../models/clients/engines/exceptions/EngineClientValidationException.js";
import type { EngineStart } from "../../models/foundations/engines/EngineStart.js";
import type { GenerationOutcome } from "../../models/foundations/engines/GenerationOutcome.js";
import type { GenerationRequest } from "../../models/foundations/engines/GenerationRequest.js";
import { EngineProcessingDependencyException } from "../../models/processings/engines/exceptions/EngineProcessingDependencyException.js";
import { EngineProcessingDependencyValidationException } from "../../models/processings/engines/exceptions/EngineProcessingDependencyValidationException.js";
import { EngineProcessingServiceException } from "../../models/processings/engines/exceptions/EngineProcessingServiceException.js";
import { EngineProcessingValidationException } from "../../models/processings/engines/exceptions/EngineProcessingValidationException.js";
import type { EngineQuit } from "../../models/processings/engines/EngineQuit.js";
import type { EngineReady } from "../../models/processings/engines/EngineReady.js";
import type { GenerationOptions } from "../../models/processings/engines/GenerationOptions.js";
import type { GenerationResult } from "../../models/processings/engines/GenerationResult.js";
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
    return tryCatch(() => this.engineProcessingService.startEngine(engineStart));
  }

  public generate(generationRequest: GenerationRequest, generationOptions?: GenerationOptions): AsyncGenerator<number, GenerationOutcome, undefined> {
    return tryCatchStream(() => this.engineProcessingService.generate(generationRequest, generationOptions));
  }

  public generateAll(generationRequest: GenerationRequest, generationOptions?: GenerationOptions): Promise<GenerationResult> {
    return tryCatch(() => this.engineProcessingService.generateAll(generationRequest, generationOptions));
  }

  public quitEngine(engineQuit?: EngineQuit): Promise<void> {
    return tryCatch(() => this.engineProcessingService.quitEngine(engineQuit));
  }
}

async function tryCatch<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error: unknown) {
    throw toClientException(error);
  }
}

async function* tryCatchStream<T, R>(stream: () => AsyncGenerator<T, R, undefined>): AsyncGenerator<T, R, undefined> {
  try {
    return yield* stream();
  } catch (error: unknown) {
    throw toClientException(error);
  }
}

function toClientException(error: unknown): unknown {
  if (error instanceof EngineProcessingValidationException || error instanceof EngineProcessingDependencyValidationException) {
    return new EngineClientValidationException("Engine client validation error occurred, fix the errors and try again.", error.innerError);
  }

  if (error instanceof EngineProcessingDependencyException || error instanceof EngineProcessingServiceException) {
    return new EngineClientDependencyException("Engine client dependency error occurred, contact support.", error.innerError);
  }

  return new EngineClientServiceException(
    "Engine client service error occurred, contact support.",
    error instanceof Error ? error : new Error(String(error)),
  );
}
