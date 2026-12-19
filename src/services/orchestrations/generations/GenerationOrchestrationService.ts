import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import type { TimeBroker } from "../../../brokers/times/TimeBroker.js";
import type { EngineQuit } from "../../../models/foundations/engines/EngineQuit.js";
import type { EngineReady } from "../../../models/foundations/engines/EngineReady.js";
import type { EngineStart } from "../../../models/foundations/engines/EngineStart.js";
import type { GenerationOutcome } from "../../../models/foundations/engines/GenerationOutcome.js";
import type { GenerationRequest } from "../../../models/foundations/engines/GenerationRequest.js";
import {
  DEFAULT_SILENCE_LIMIT_MILLISECONDS,
  type GenerationOptions,
} from "../../../models/orchestrations/generations/GenerationOptions.js";
import { EngineEndedException } from "../../../models/orchestrations/generations/exceptions/EngineEndedException.js";
import { EngineFatalException } from "../../../models/orchestrations/generations/exceptions/EngineFatalException.js";
import { EngineSilentException } from "../../../models/orchestrations/generations/exceptions/EngineSilentException.js";
import { GenerationRefusedException } from "../../../models/orchestrations/generations/exceptions/GenerationRefusedException.js";
import type { EngineService } from "../../foundations/engines/EngineService.js";
import { localiseGenerationFailure } from "./GenerationOrchestrationService.Exceptions.js";

// How often a running generation looks at its abort signal while the engine is quiet.
const POLL_MILLISECONDS = 500;

// The generation orchestration: one request at a time on one engine. It sends the request, hands
// each token on as it arrives, stops the engine when the caller aborts or walks away, and always
// reads the engine to the end of the request, so a later request never reads an earlier one's lines.
export class GenerationOrchestrationService {
  private readonly engineService: EngineService;
  private readonly timeBroker: TimeBroker;
  private readonly loggingBroker: LoggingBroker;
  private queue: Promise<void> = Promise.resolve();

  public constructor(engineService: EngineService, timeBroker: TimeBroker, loggingBroker: LoggingBroker) {
    this.engineService = engineService;
    this.timeBroker = timeBroker;
    this.loggingBroker = loggingBroker;
  }

  public async startEngine(engineStart: EngineStart): Promise<EngineReady> {
    try {
      return await this.engineService.startEngine(engineStart);
    } catch (error: unknown) {
      throw await localiseGenerationFailure(this.loggingBroker, error);
    }
  }

  public async quitEngine(engineQuit: EngineQuit = {}): Promise<void> {
    try {
      await this.engineService.quitEngine(engineQuit);
    } catch (error: unknown) {
      throw await localiseGenerationFailure(this.loggingBroker, error);
    }
  }

  public isRunning(): boolean {
    return this.engineService.isRunning();
  }

  // Yields each token id as the engine writes it and returns the engine's DONE outcome.
  public async *generate(
    request: GenerationRequest,
    options: GenerationOptions = {},
  ): AsyncGenerator<number, GenerationOutcome, undefined> {
    const release = await this.takeTurn();

    try {
      return yield* this.run(request, options);
    } catch (error: unknown) {
      throw await localiseGenerationFailure(this.loggingBroker, error);
    } finally {
      release();
    }
  }

  private async *run(request: GenerationRequest, options: GenerationOptions): AsyncGenerator<number, GenerationOutcome, undefined> {
    const silenceLimit = options.silenceLimitMilliseconds ?? DEFAULT_SILENCE_LIMIT_MILLISECONDS;
    let stopped = false;
    let finished = false;
    let lastSign = this.timeBroker.nowMilliseconds();

    const stop = async (): Promise<void> => {
      if (!stopped) {
        stopped = true;
        await this.engineService.sendStop();
      }
    };

    await this.engineService.sendGeneration(request);

    try {
      for (;;) {
        if (options.signal?.aborted) {
          await stop();
        }

        const event = await this.engineService.readEvent(POLL_MILLISECONDS);

        if (event.kind === "silent") {
          if (this.timeBroker.nowMilliseconds() - lastSign >= silenceLimit) {
            await this.engineService.quitEngine();
            finished = true;

            throw new EngineSilentException(
              `The engine said nothing for ${Math.round(silenceLimit / 1000)} s while a request ran; it was ended.`,
            );
          }

          continue;
        }

        lastSign = this.timeBroker.nowMilliseconds();

        switch (event.kind) {
          case "token":
            if (!stopped) {
              yield event.tokenId;
            }

            break;

          case "progress":
            options.onProgress?.(event.readTokens, event.totalTokens);
            break;

          case "done":
            finished = true;

            return event.outcome;

          case "error":
            finished = true;

            if (event.fatal) {
              await this.engineService.quitEngine();

              throw new EngineFatalException(`The engine failed and was ended: ${event.message}`);
            }

            throw new GenerationRefusedException(`The engine refused the request: ${event.message}`);

          case "ended":
            finished = true;

            throw new EngineEndedException(
              `The engine ended while a request ran (exit code ${event.exitCode ?? "none"}).`,
            );

          default:
            break;
        }
      }
    } finally {
      if (!finished) {
        // The caller walked away mid-generation: stop the engine and read it to the end of this
        // request, so its remaining lines never reach the next one.
        await this.drain(stop, silenceLimit);
      }
    }
  }

  private async drain(stop: () => Promise<void>, silenceLimit: number): Promise<void> {
    try {
      await stop();
      let lastSign = this.timeBroker.nowMilliseconds();

      for (;;) {
        const event = await this.engineService.readEvent(POLL_MILLISECONDS);

        if (event.kind === "done" || event.kind === "error" || event.kind === "ended") {
          return;
        }

        if (event.kind !== "silent") {
          lastSign = this.timeBroker.nowMilliseconds();
        } else if (this.timeBroker.nowMilliseconds() - lastSign >= silenceLimit) {
          await this.engineService.quitEngine();

          return;
        }
      }
    } catch (error: unknown) {
      await this.loggingBroker.logWarning(
        `The engine could not be read to the end of a stopped request: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  private async takeTurn(): Promise<() => void> {
    let release: () => void = () => undefined;
    const previous = this.queue;
    this.queue = new Promise<void>((resolve) => {
      release = resolve;
    });

    await previous;

    return release;
  }
}
