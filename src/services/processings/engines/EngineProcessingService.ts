import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import type { TimeBroker } from "../../../brokers/times/TimeBroker.js";
import { EngineDependencyException } from "../../../models/foundations/engines/exceptions/EngineDependencyException.js";
import {
  DEFAULT_READINESS_CEILING_MILLISECONDS,
  DEFAULT_READINESS_WINDOW_MILLISECONDS,
  type EngineStart,
} from "../../../models/foundations/engines/EngineStart.js";
import type { GenerationOutcome } from "../../../models/foundations/engines/GenerationOutcome.js";
import type { GenerationRequest } from "../../../models/foundations/engines/GenerationRequest.js";
import { NotReadyEngineProcessingException } from "../../../models/processings/engines/exceptions/NotReadyEngineProcessingException.js";
import { EndedEngineProcessingException } from "../../../models/processings/engines/exceptions/EndedEngineProcessingException.js";
import { FatalEngineProcessingException } from "../../../models/processings/engines/exceptions/FatalEngineProcessingException.js";
import { RefusedGenerationProcessingException } from "../../../models/processings/engines/exceptions/RefusedGenerationProcessingException.js";
import { SilentEngineProcessingException } from "../../../models/processings/engines/exceptions/SilentEngineProcessingException.js";
import { UnendedEngineProcessingException } from "../../../models/processings/engines/exceptions/UnendedEngineProcessingException.js";
import {
  DEFAULT_KILL_WAIT_MILLISECONDS,
  DEFAULT_QUIT_WAIT_MILLISECONDS,
  DEFAULT_TERMINATE_WAIT_MILLISECONDS,
  type EngineQuit,
} from "../../../models/processings/engines/EngineQuit.js";
import type { EngineReady } from "../../../models/processings/engines/EngineReady.js";
import {
  DEFAULT_SILENCE_LIMIT_MILLISECONDS,
  type GenerationOptions,
} from "../../../models/processings/engines/GenerationOptions.js";
import type { GenerationResult } from "../../../models/processings/engines/GenerationResult.js";
import type { EngineService } from "../../foundations/engines/EngineService.js";
import {
  createTryCatch,
  createTryCatchStream,
  type TryCatch,
  type TryCatchStream,
} from "./EngineProcessingService.Exceptions.js";
import {
  validateEngineIsNotStarted,
  validateEngineIsReady,
  validateEngineQuit,
  validateEngineStart,
  validateEngineStartIsNotNull,
  validateGenerationOptions,
  validateGenerationRequest,
  validateGenerationRequestIsNotNull,
} from "./EngineProcessingService.Validations.js";

// How long one read of a running generation waits, so an aborted signal is seen promptly.
const POLL_MILLISECONDS = 500;

// The engine processing: the life of one engine. It starts the engine and waits for READY,
// runs one generation at a time and hands each token on as it arrives, stops the engine when the
// caller aborts or walks away (always reading it to the end of the request, so a later request
// never reads an earlier one's lines), and quits the engine: QUIT, then terminate, then kill.
export class EngineProcessingService {
  private readonly engineService: EngineService;
  private readonly timeBroker: TimeBroker;
  private readonly loggingBroker: LoggingBroker;
  private readonly tryCatch: TryCatch;
  private readonly tryCatchStream: TryCatchStream;
  private engineStarted = false;
  private engineReady: EngineReady | undefined;
  private turn: Promise<void> = Promise.resolve();

  public constructor(engineService: EngineService, timeBroker: TimeBroker, loggingBroker: LoggingBroker) {
    this.engineService = engineService;
    this.timeBroker = timeBroker;
    this.loggingBroker = loggingBroker;
    this.tryCatch = createTryCatch(this.loggingBroker);
    this.tryCatchStream = createTryCatchStream(this.loggingBroker);
  }

  public startEngine(engineStart: EngineStart): Promise<EngineReady> {
    return this.tryCatch(async () => {
      validateEngineStartIsNotNull(engineStart);
      validateEngineStart(engineStart);
      validateEngineIsNotStarted(this.engineReady);
      const readinessWindow = engineStart.readinessWindowMilliseconds ?? DEFAULT_READINESS_WINDOW_MILLISECONDS;
      const readinessCeiling = engineStart.readinessCeilingMilliseconds ?? DEFAULT_READINESS_CEILING_MILLISECONDS;
      await this.engineService.startEngine(engineStart);
      this.engineStarted = true;
      const startedAt = this.timeBroker.retrieveCurrentMilliseconds();
      const information: Record<string, string> = {};
      const errors: string[] = [];

      for (;;) {
        const remaining = Math.ceil(readinessCeiling - (this.timeBroker.retrieveCurrentMilliseconds() - startedAt));

        if (remaining <= 0) {
          await this.endEngine({});

          throw new NotReadyEngineProcessingException(
            `The engine was not ready within ${toSeconds(readinessCeiling)} s; it was ended.`,
          );
        }

        const wait = Math.min(readinessWindow, remaining);
        const engineEvent = await this.engineService.retrieveEngineEvent(wait);

        switch (engineEvent.kind) {
          case "information":
            Object.assign(information, engineEvent.values);
            break;

          case "error":
            errors.push(engineEvent.message);
            break;

          case "ready": {
            const engineReady: EngineReady = {
              maxContext: engineEvent.maxContext,
              capabilities: engineEvent.capabilities,
              information,
              processId: await this.engineService.retrieveEngineProcessId(),
            };

            this.engineReady = engineReady;

            return engineReady;
          }

          case "ended":
            throw new NotReadyEngineProcessingException(
              `The engine ended before it was ready (exit code ${engineEvent.exitCode ?? "none"})${formatErrors(errors)}.`,
            );

          case "silent":
            if (wait < readinessWindow) {
              // The wait was cut short by the ceiling; the next turn ends the engine.
              break;
            }

            await this.endEngine({});

            throw new NotReadyEngineProcessingException(
              `The engine said nothing for ${toSeconds(readinessWindow)} s while it started; it was ended.`,
            );

          default:
            break;
        }
      }
    });
  }

  // Yields each token id as the engine writes it and returns the engine's DONE outcome.
  public async *generate(
    generationRequest: GenerationRequest,
    generationOptions: GenerationOptions = {},
  ): AsyncGenerator<number, GenerationOutcome, undefined> {
    const release = await this.takeTurn();

    try {
      return yield* this.tryCatchStream(() => this.runGeneration(generationRequest, generationOptions));
    } finally {
      release();
    }
  }

  // Runs a whole generation and returns every token id with the engine's DONE outcome.
  public async generateAll(generationRequest: GenerationRequest, generationOptions: GenerationOptions = {}): Promise<GenerationResult> {
    const tokenIds: number[] = [];
    const generation = this.generate(generationRequest, generationOptions);

    for (;;) {
      const next = await generation.next();

      if (next.done === true) {
        return { tokenIds, outcome: next.value };
      }

      tokenIds.push(next.value);
    }
  }

  public quitEngine(engineQuit: EngineQuit = {}): Promise<void> {
    return this.tryCatch(async () => {
      validateEngineQuit(engineQuit);

      if (!this.engineStarted) {
        return;
      }

      await this.endEngine(engineQuit);
    });
  }

  private async *runGeneration(
    generationRequest: GenerationRequest,
    generationOptions: GenerationOptions,
  ): AsyncGenerator<number, GenerationOutcome, undefined> {
    validateGenerationRequestIsNotNull(generationRequest);
    const engineReady = validateEngineIsReady(this.engineReady);
    validateGenerationRequest(generationRequest, engineReady.maxContext);
    validateGenerationOptions(generationOptions);
    const silenceLimit = generationOptions.silenceLimitMilliseconds ?? DEFAULT_SILENCE_LIMIT_MILLISECONDS;
    // Each silent read is one poll without a line.
    let silentFor = 0;
    let stopped = false;
    let finished = false;
    await this.engineService.sendGeneration(generationRequest);

    try {
      for (;;) {
        if (generationOptions.signal?.aborted === true && !stopped) {
          stopped = true;
          await this.engineService.sendControl("stop");
        }

        const engineEvent = await this.engineService.retrieveEngineEvent(POLL_MILLISECONDS);
        silentFor = engineEvent.kind === "silent" ? silentFor + POLL_MILLISECONDS : 0;

        switch (engineEvent.kind) {
          case "token":
            if (!stopped) {
              yield engineEvent.tokenId;
            }

            break;

          case "progress":
            generationOptions.onProgress?.(engineEvent.readTokens, engineEvent.totalTokens);
            break;

          case "done":
            finished = true;

            return engineEvent.outcome;

          case "error":
            finished = true;

            if (engineEvent.fatal) {
              await this.endEngine({});

              throw new FatalEngineProcessingException(`The engine failed and was ended: ${engineEvent.message}`);
            }

            throw new RefusedGenerationProcessingException(`The engine refused the request: ${engineEvent.message}`);

          case "ended":
            finished = true;
            this.engineReady = undefined;

            throw new EndedEngineProcessingException(
              `The engine ended while a request ran (exit code ${engineEvent.exitCode ?? "none"}).`,
            );

          case "silent":
            if (silentFor >= silenceLimit) {
              finished = true;
              await this.endEngine({});

              throw new SilentEngineProcessingException(
                `The engine said nothing for ${toSeconds(silenceLimit)} s while a request ran; it was ended.`,
              );
            }

            break;

          default:
            break;
        }
      }
    } finally {
      if (!finished) {
        // The caller walked away mid-generation: stop the engine and read it to the end of this
        // request, so its remaining lines never reach the next one.
        await this.drainGeneration(stopped, silenceLimit);
      }
    }
  }

  private async drainGeneration(stopped: boolean, silenceLimit: number): Promise<void> {
    if (!stopped) {
      await this.engineService.sendControl("stop");
    }

    let silentFor = 0;

    for (;;) {
      const engineEvent = await this.engineService.retrieveEngineEvent(POLL_MILLISECONDS);

      if (engineEvent.kind === "done" || engineEvent.kind === "error" || engineEvent.kind === "ended") {
        return;
      }

      silentFor = engineEvent.kind === "silent" ? silentFor + POLL_MILLISECONDS : 0;

      if (silentFor >= silenceLimit) {
        await this.endEngine({});

        return;
      }
    }
  }

  // One generation at a time: each waits for the one before it to finish.
  private async takeTurn(): Promise<() => void> {
    const previous = this.turn;
    let release: () => void = () => {};

    this.turn = new Promise<void>((resolve) => {
      release = resolve;
    });

    await previous;

    return release;
  }

  // QUIT, then terminate, then kill, each with its own wait. An engine that already ended has a
  // closed input; writing to it fails, and that is no reason to stop ending it.
  private async endEngine(engineQuit: EngineQuit): Promise<void> {
    await this.sendQuietly(() => this.engineService.sendControl("stop"));
    await this.sendQuietly(() => this.engineService.sendControl("quit"));
    await this.sendQuietly(() => this.engineService.endEngineInput());
    this.engineStarted = false;
    this.engineReady = undefined;

    if (await this.engineService.waitForEngineExit(engineQuit.quitWaitMilliseconds ?? DEFAULT_QUIT_WAIT_MILLISECONDS)) {
      return;
    }

    await this.engineService.signalEngine("terminate");

    if (await this.engineService.waitForEngineExit(engineQuit.terminateWaitMilliseconds ?? DEFAULT_TERMINATE_WAIT_MILLISECONDS)) {
      return;
    }

    await this.engineService.signalEngine("kill");

    if (await this.engineService.waitForEngineExit(engineQuit.killWaitMilliseconds ?? DEFAULT_KILL_WAIT_MILLISECONDS)) {
      return;
    }

    throw new UnendedEngineProcessingException("The engine did not end after it was killed.");
  }

  private async sendQuietly(send: () => Promise<void>): Promise<void> {
    try {
      await send();
    } catch (error: unknown) {
      if (!(error instanceof EngineDependencyException)) {
        throw error;
      }

      await this.loggingBroker.logWarning(`The engine did not take a quit line: ${error.message}`);
    }
  }
}

function formatErrors(errors: readonly string[]): string {
  return errors.length === 0 ? "" : `: ${errors.join("; ")}`;
}

function toSeconds(milliseconds: number): number {
  return Math.round(milliseconds / 1000);
}
