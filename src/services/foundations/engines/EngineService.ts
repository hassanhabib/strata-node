import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import type { ProcessBroker } from "../../../brokers/processes/ProcessBroker.js";
import type { TimeBroker } from "../../../brokers/times/TimeBroker.js";
import type { ProcessHandle } from "../../../models/brokers/processes/ProcessHandle.js";
import type { EngineEvent } from "../../../models/foundations/engines/EngineEvent.js";
import {
  DEFAULT_KILL_WAIT_MILLISECONDS,
  DEFAULT_QUIT_WAIT_MILLISECONDS,
  DEFAULT_TERMINATE_WAIT_MILLISECONDS,
  type EngineQuit,
} from "../../../models/foundations/engines/EngineQuit.js";
import type { EngineReady } from "../../../models/foundations/engines/EngineReady.js";
import {
  DEFAULT_READINESS_CEILING_MILLISECONDS,
  DEFAULT_READINESS_WINDOW_MILLISECONDS,
  type EngineStart,
} from "../../../models/foundations/engines/EngineStart.js";
import type { GenerationRequest } from "../../../models/foundations/engines/GenerationRequest.js";
import { EngineNotReadyException } from "../../../models/foundations/engines/exceptions/EngineNotReadyException.js";
import { createTryCatch, type TryCatch } from "./EngineService.Exceptions.js";
import {
  formatGenerationLine,
  parseEngineLine,
  QUIT_LINE,
  SERVE_ARGUMENT,
  STOP_LINE,
} from "./EngineService.Protocol.js";
import {
  validateEngineIsNotStarted,
  validateEngineIsStarted,
  validateEngineStart,
  validateGenerationRequest,
} from "./EngineService.Validations.js";

// How often a readiness wait looks at its deadline while the engine is quiet.
const READINESS_POLL_MILLISECONDS = 5_000;

// The engine foundation: one Strata engine process and its line protocol. It starts the engine and
// waits for READY, writes GEN / STOP / QUIT lines and reads the engine's lines as events. It never
// decides what a generation means; that is the orchestration's.
export class EngineService {
  private readonly processBroker: ProcessBroker;
  private readonly timeBroker: TimeBroker;
  private readonly loggingBroker: LoggingBroker;
  private readonly tryCatch: TryCatch;
  private handle: ProcessHandle | undefined;
  private maxContext = 0;

  public constructor(processBroker: ProcessBroker, timeBroker: TimeBroker, loggingBroker: LoggingBroker) {
    this.processBroker = processBroker;
    this.timeBroker = timeBroker;
    this.loggingBroker = loggingBroker;
    this.tryCatch = createTryCatch(this.loggingBroker);
  }

  public startEngine(engineStart: EngineStart): Promise<EngineReady> {
    return this.tryCatch(async () => {
      validateEngineStart(engineStart);
      validateEngineIsNotStarted(this.handle);

      const handle = await this.processBroker.startProcess({
        executablePath: engineStart.executablePath,
        arguments: [SERVE_ARGUMENT, ...engineStart.arguments],
        ...(engineStart.workingDirectory === undefined ? {} : { workingDirectory: engineStart.workingDirectory }),
        ...(engineStart.environment === undefined ? {} : { environment: engineStart.environment }),
        ...(engineStart.standardErrorPath === undefined ? {} : { standardErrorPath: engineStart.standardErrorPath }),
      });

      const ready = await this.waitForReady(handle, engineStart);
      this.handle = handle;
      this.maxContext = ready.maxContext;

      return ready;
    });
  }

  public sendGeneration(request: GenerationRequest): Promise<void> {
    return this.tryCatch(async () => {
      validateEngineIsStarted(this.handle);
      validateGenerationRequest(request, this.maxContext);
      await this.handle.writeLine(formatGenerationLine(request));
    });
  }

  public sendStop(): Promise<void> {
    return this.tryCatch(async () => {
      validateEngineIsStarted(this.handle);
      await this.handle.writeLine(STOP_LINE);
    });
  }

  // The engine's next line as an event, or `silent` when it said nothing within the wait.
  public readEvent(timeoutMilliseconds: number): Promise<EngineEvent> {
    return this.tryCatch(async () => {
      validateEngineIsStarted(this.handle);
      const line = await this.handle.readLine(timeoutMilliseconds);

      switch (line.kind) {
        case "timeout":
          return { kind: "silent" };
        case "ended":
          return { kind: "ended", exitCode: line.exitCode };
        default:
          return parseEngineLine(line.text);
      }
    });
  }

  // Ends the engine: STOP and QUIT first, so it frees its own memory, then terminate, then kill.
  // Quitting an engine that is not there is nothing to do.
  public quitEngine(engineQuit: EngineQuit = {}): Promise<void> {
    return this.tryCatch(async () => {
      const handle = this.handle;
      this.handle = undefined;
      this.maxContext = 0;

      if (handle === undefined) {
        return;
      }

      await handle.writeLine(`${STOP_LINE}\n${QUIT_LINE}`).catch(() => undefined);
      await handle.closeInput().catch(() => undefined);

      if (await handle.waitForExit(engineQuit.quitWaitMilliseconds ?? DEFAULT_QUIT_WAIT_MILLISECONDS)) {
        return;
      }

      await handle.terminate();

      if (await handle.waitForExit(engineQuit.terminateWaitMilliseconds ?? DEFAULT_TERMINATE_WAIT_MILLISECONDS)) {
        return;
      }

      await handle.kill();
      await handle.waitForExit(engineQuit.killWaitMilliseconds ?? DEFAULT_KILL_WAIT_MILLISECONDS);
    });
  }

  public isRunning(): boolean {
    return this.handle !== undefined && this.handle.isRunning();
  }

  // Reads up to READY. Any line is a sign of life and moves the window; the ceiling caps the start.
  private async waitForReady(handle: ProcessHandle, engineStart: EngineStart): Promise<EngineReady> {
    const window = engineStart.readinessWindowMilliseconds ?? DEFAULT_READINESS_WINDOW_MILLISECONDS;
    const ceiling = Math.max(engineStart.readinessCeilingMilliseconds ?? DEFAULT_READINESS_CEILING_MILLISECONDS, window);
    const startedAt = this.timeBroker.nowMilliseconds();
    let lastSign = startedAt;
    let lastError: string | undefined;
    const information: Record<string, string> = {};

    for (;;) {
      const now = this.timeBroker.nowMilliseconds();
      const left = Math.min(window - (now - lastSign), ceiling - (now - startedAt));

      if (left <= 0) {
        await handle.kill();
        await handle.waitForExit(DEFAULT_KILL_WAIT_MILLISECONDS);

        throw new EngineNotReadyException(
          `The engine did not report READY within ${Math.round(window / 1000)} s of its last sign of life.`,
        );
      }

      const line = await handle.readLine(Math.min(left, READINESS_POLL_MILLISECONDS));

      if (line.kind === "timeout") {
        continue;
      }

      if (line.kind === "ended") {
        throw new EngineNotReadyException(
          `The engine ended before it reported READY (exit code ${line.exitCode ?? "none"})` +
            (lastError === undefined ? "." : `: ${lastError}`),
        );
      }

      lastSign = this.timeBroker.nowMilliseconds();
      const event = parseEngineLine(line.text);

      if (event.kind === "information") {
        Object.assign(information, event.values);
      } else if (event.kind === "error") {
        lastError = event.message;
      } else if (event.kind === "ready") {
        return {
          maxContext: event.maxContext,
          capabilities: event.capabilities,
          information,
          processId: handle.processId,
        };
      }
    }
  }
}
