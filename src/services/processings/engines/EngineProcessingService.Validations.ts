import type { EngineStart } from "../../../models/foundations/engines/EngineStart.js";
import type { GenerationRequest } from "../../../models/foundations/engines/GenerationRequest.js";
import { AlreadyStartedEngineProcessingException } from "../../../models/processings/engines/exceptions/AlreadyStartedEngineProcessingException.js";
import { InvalidEngineQuitProcessingException } from "../../../models/processings/engines/exceptions/InvalidEngineQuitProcessingException.js";
import { InvalidEngineStartProcessingException } from "../../../models/processings/engines/exceptions/InvalidEngineStartProcessingException.js";
import { InvalidGenerationOptionsProcessingException } from "../../../models/processings/engines/exceptions/InvalidGenerationOptionsProcessingException.js";
import { InvalidGenerationRequestProcessingException } from "../../../models/processings/engines/exceptions/InvalidGenerationRequestProcessingException.js";
import { NotStartedEngineProcessingException } from "../../../models/processings/engines/exceptions/NotStartedEngineProcessingException.js";
import { NullEngineStartProcessingException } from "../../../models/processings/engines/exceptions/NullEngineStartProcessingException.js";
import { NullGenerationRequestProcessingException } from "../../../models/processings/engines/exceptions/NullGenerationRequestProcessingException.js";
import type { EngineQuit } from "../../../models/processings/engines/EngineQuit.js";
import type { EngineReady } from "../../../models/processings/engines/EngineReady.js";
import type { GenerationOptions } from "../../../models/processings/engines/GenerationOptions.js";

// The longest wait a Node.js timer holds.
const LONGEST_WAIT_MILLISECONDS = 2_147_483_647;

interface ValidationRule {
  readonly condition: boolean;
  readonly message: string;
}

interface DataListException {
  upsertDataList(key: string, value: string): void;
  throwIfContainsErrors(): void;
}

export function validateEngineStartIsNotNull(engineStart: EngineStart | null | undefined): asserts engineStart is EngineStart {
  if (engineStart === null || engineStart === undefined) {
    throw new NullEngineStartProcessingException("Engine start is null.");
  }
}

export function validateEngineStart(engineStart: EngineStart): void {
  validate(
    new InvalidEngineStartProcessingException("Invalid engine start. Please correct the errors and try again."),
    [isInvalidOptionalWait(engineStart.readinessWindowMilliseconds), "ReadinessWindowMilliseconds"],
    [isInvalidOptionalWait(engineStart.readinessCeilingMilliseconds), "ReadinessCeilingMilliseconds"],
  );
}

export function validateEngineIsNotStarted(engineReady: EngineReady | undefined): void {
  if (engineReady !== undefined) {
    throw new AlreadyStartedEngineProcessingException("Engine is already started. Quit it before starting another.");
  }
}

export function validateEngineQuit(engineQuit: EngineQuit): void {
  validate(
    new InvalidEngineQuitProcessingException("Invalid engine quit. Please correct the errors and try again."),
    [isInvalidOptionalWait(engineQuit.quitWaitMilliseconds), "QuitWaitMilliseconds"],
    [isInvalidOptionalWait(engineQuit.terminateWaitMilliseconds), "TerminateWaitMilliseconds"],
    [isInvalidOptionalWait(engineQuit.killWaitMilliseconds), "KillWaitMilliseconds"],
  );
}

export function validateGenerationRequestIsNotNull(
  generationRequest: GenerationRequest | null | undefined,
): asserts generationRequest is GenerationRequest {
  if (generationRequest === null || generationRequest === undefined) {
    throw new NullGenerationRequestProcessingException("Generation request is null.");
  }
}

export function validateEngineIsReady(engineReady: EngineReady | undefined): EngineReady {
  if (engineReady === undefined) {
    throw new NotStartedEngineProcessingException("Engine is not started. Start it and try again.");
  }

  return engineReady;
}

export function validateGenerationRequest(generationRequest: GenerationRequest, maxContext: number): void {
  const promptLength = Array.isArray(generationRequest.tokenIds) ? generationRequest.tokenIds.length : 0;

  validate(
    new InvalidGenerationRequestProcessingException("Invalid generation request. Please correct the errors and try again."),
    [
      { condition: promptLength >= maxContext, message: `The prompt leaves no room in the engine's context of ${maxContext} tokens` },
      "TokenIds",
    ],
  );
}

export function validateGenerationOptions(generationOptions: GenerationOptions): void {
  validate(
    new InvalidGenerationOptionsProcessingException("Invalid generation options. Please correct the errors and try again."),
    [isInvalidOptionalWait(generationOptions.silenceLimitMilliseconds), "SilenceLimitMilliseconds"],
    [
      {
        condition: generationOptions.onProgress !== undefined && typeof generationOptions.onProgress !== "function",
        message: "Value must be a function",
      },
      "OnProgress",
    ],
  );
}

function validate(exception: DataListException, ...entries: ReadonlyArray<readonly [ValidationRule, string]>): void {
  for (const [rule, parameter] of entries) {
    if (rule.condition) {
      exception.upsertDataList(parameter, rule.message);
    }
  }

  exception.throwIfContainsErrors();
}

function isInvalidOptionalWait(milliseconds: number | undefined): ValidationRule {
  return {
    condition:
      milliseconds !== undefined && (!Number.isSafeInteger(milliseconds) || milliseconds < 1 || milliseconds > LONGEST_WAIT_MILLISECONDS),
    message: `Value must be a whole number between 1 and ${LONGEST_WAIT_MILLISECONDS}`,
  };
}
