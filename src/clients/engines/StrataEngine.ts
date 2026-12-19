import { NodeTimeBroker } from "../../brokers/times/NodeTimeBroker.js";
import { NodeProcessBroker } from "../../brokers/processes/NodeProcessBroker.js";
import { SilentLoggingBroker } from "../../brokers/loggings/SilentLoggingBroker.js";
import type { EngineQuit } from "../../models/foundations/engines/EngineQuit.js";
import type { EngineReady } from "../../models/foundations/engines/EngineReady.js";
import type { GenerationOutcome } from "../../models/foundations/engines/GenerationOutcome.js";
import type { GenerationRequest } from "../../models/foundations/engines/GenerationRequest.js";
import type { GenerationOptions } from "../../models/orchestrations/generations/GenerationOptions.js";
import { EngineService } from "../../services/foundations/engines/EngineService.js";
import { GenerationOrchestrationService } from "../../services/orchestrations/generations/GenerationOrchestrationService.js";
import type { GenerationResult, GenerationStream } from "./GenerationStream.js";
import type { StrataEngineOptions } from "./StrataEngineOptions.js";

// The door: one running Strata engine.
//
//   const engine = await StrataEngine.start({ executablePath, arguments: ["--native", pack] });
//   for await (const tokenId of engine.generate({ tokenIds, maxNewTokens: 256 })) { ... }
//   await engine.close();
export class StrataEngine {
  private readonly generationService: GenerationOrchestrationService;
  public readonly ready: EngineReady;

  private constructor(generationService: GenerationOrchestrationService, ready: EngineReady) {
    this.generationService = generationService;
    this.ready = ready;
  }

  public static async start(options: StrataEngineOptions): Promise<StrataEngine> {
    const loggingBroker = options.loggingBroker ?? new SilentLoggingBroker();
    const timeBroker = options.timeBroker ?? new NodeTimeBroker();
    const processBroker = options.processBroker ?? new NodeProcessBroker();
    const engineService = new EngineService(processBroker, timeBroker, loggingBroker);
    const generationService = new GenerationOrchestrationService(engineService, timeBroker, loggingBroker);
    const ready = await generationService.startEngine({
      executablePath: options.executablePath,
      arguments: options.arguments,
      ...(options.workingDirectory === undefined ? {} : { workingDirectory: options.workingDirectory }),
      ...(options.environment === undefined ? {} : { environment: options.environment }),
      ...(options.standardErrorPath === undefined ? {} : { standardErrorPath: options.standardErrorPath }),
      ...(options.readinessWindowMilliseconds === undefined ? {} : { readinessWindowMilliseconds: options.readinessWindowMilliseconds }),
      ...(options.readinessCeilingMilliseconds === undefined ? {} : { readinessCeilingMilliseconds: options.readinessCeilingMilliseconds }),
    });

    return new StrataEngine(generationService, ready);
  }

  public get maxContext(): number {
    return this.ready.maxContext;
  }

  public get isRunning(): boolean {
    return this.generationService.isRunning();
  }

  public generate(request: GenerationRequest, options: GenerationOptions = {}): GenerationStream {
    const generator = this.generationService.generate(request, options);
    let settle: (outcome: GenerationOutcome) => void = () => undefined;
    let fail: (error: unknown) => void = () => undefined;

    const outcome = new Promise<GenerationOutcome>((resolve, reject) => {
      settle = resolve;
      fail = reject;
    });

    // Read the outcome even when nobody awaits it, so a failure is never an unhandled rejection.
    outcome.catch(() => undefined);

    let started = false;

    return {
      outcome,
      [Symbol.asyncIterator]: (): AsyncIterator<number> => {
        if (started) {
          throw new TypeError("A generation stream can be read once.");
        }

        started = true;

        return {
          next: async (): Promise<IteratorResult<number>> => {
            try {
              const step = await generator.next();

              if (step.done === true) {
                settle(step.value);

                return { done: true, value: undefined };
              }

              return { done: false, value: step.value };
            } catch (error: unknown) {
              fail(error);
              throw error;
            }
          },
          return: async (): Promise<IteratorResult<number>> => {
            try {
              await generator.return(undefined as unknown as GenerationOutcome);
              fail(new Error("The generation was stopped before the engine finished it."));
            } catch (error: unknown) {
              fail(error);
            }

            return { done: true, value: undefined };
          },
        };
      },
    };
  }

  // The whole generation at once.
  public async generateAll(request: GenerationRequest, options: GenerationOptions = {}): Promise<GenerationResult> {
    const stream = this.generate(request, options);
    const tokenIds: number[] = [];

    for await (const tokenId of stream) {
      tokenIds.push(tokenId);
    }

    return { tokenIds, outcome: await stream.outcome };
  }

  public async close(engineQuit: EngineQuit = {}): Promise<void> {
    await this.generationService.quitEngine(engineQuit);
  }
}
