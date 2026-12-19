import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import type { ProcessBroker } from "../../../brokers/processes/ProcessBroker.js";
import type { TimeBroker } from "../../../brokers/times/TimeBroker.js";
import type { EngineControl } from "../../../models/foundations/engines/EngineControl.js";
import type { EngineStart } from "../../../models/foundations/engines/EngineStart.js";
import type { GenerationRequest } from "../../../models/foundations/engines/GenerationRequest.js";
import { createTryCatch, type TryCatch } from "./EngineService.Exceptions.js";
import {
  formatControlLine,
  formatGenerationLine,
  SERVE_ARGUMENT,
} from "./EngineService.Protocol.js";
import {
  validateEngineControl,
  validateEngineIsStarted,
  validateEngineStart,
  validateEngineStartIsNotNull,
  validateGenerationRequest,
  validateGenerationRequestIsNotNull,
} from "./EngineService.Validations.js";

// The engine foundation: one Strata engine process and its line protocol. It starts the engine
// with `--serve`, writes requests and control lines, and reads the engine's output one event at a
// time, each read bounded by the caller's wait. It decides nothing about a whole generation.
export class EngineService {
  private readonly processBroker: ProcessBroker;
  private readonly timeBroker: TimeBroker;
  private readonly loggingBroker: LoggingBroker;
  private readonly tryCatch: TryCatch;
  private started = false;

  public constructor(processBroker: ProcessBroker, timeBroker: TimeBroker, loggingBroker: LoggingBroker) {
    this.processBroker = processBroker;
    this.timeBroker = timeBroker;
    this.loggingBroker = loggingBroker;
    this.tryCatch = createTryCatch(this.loggingBroker);
  }

  public startEngine(engineStart: EngineStart): Promise<void> {
    return this.tryCatch(async () => {
      validateEngineStartIsNotNull(engineStart);
      validateEngineStart(engineStart);

      const processStart = {
        executablePath: engineStart.executablePath,
        arguments: [SERVE_ARGUMENT, ...engineStart.arguments],
        workingDirectory: engineStart.workingDirectory,
        environment: engineStart.environment,
      };

      if (engineStart.errorLogPath !== undefined) {
        await this.processBroker.startProcessWithErrorLog(processStart, engineStart.errorLogPath);
      } else {
        await this.processBroker.startProcess(processStart);
      }

      this.started = true;
    });
  }

  public sendGeneration(generationRequest: GenerationRequest): Promise<void> {
    return this.tryCatch(async () => {
      validateGenerationRequestIsNotNull(generationRequest);
      validateGenerationRequest(generationRequest);
      validateEngineIsStarted(this.started);

      await this.processBroker.writeProcessText(`${formatGenerationLine(generationRequest)}\n`);
    });
  }

  public sendControl(engineControl: EngineControl): Promise<void> {
    return this.tryCatch(async () => {
      validateEngineControl(engineControl);
      validateEngineIsStarted(this.started);

      await this.processBroker.writeProcessText(`${formatControlLine(engineControl)}\n`);
    });
  }

  // Closes the engine's input: an engine that missed QUIT still ends at the end of its input.
  public endEngineInput(): Promise<void> {
    return this.tryCatch(async () => {
      validateEngineIsStarted(this.started);

      await this.processBroker.endProcessInput();
    });
  }
}
