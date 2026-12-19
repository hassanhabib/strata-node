import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import type { ProcessBroker } from "../../../brokers/processes/ProcessBroker.js";
import type { TimeBroker } from "../../../brokers/times/TimeBroker.js";
import type { EngineStart } from "../../../models/foundations/engines/EngineStart.js";
import {
  SERVE_ARGUMENT,
} from "./EngineService.Protocol.js";

// The engine foundation: one Strata engine process and its line protocol. It starts the engine
// with `--serve`, writes requests and control lines, and reads the engine's output one event at a
// time, each read bounded by the caller's wait. It decides nothing about a whole generation.
export class EngineService {
  private readonly processBroker: ProcessBroker;
  private readonly timeBroker: TimeBroker;
  private readonly loggingBroker: LoggingBroker;

  public constructor(processBroker: ProcessBroker, timeBroker: TimeBroker, loggingBroker: LoggingBroker) {
    this.processBroker = processBroker;
    this.timeBroker = timeBroker;
    this.loggingBroker = loggingBroker;
  }

  public startEngine(engineStart: EngineStart): Promise<void> {
    return (async () => {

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
    })();
  }
}
