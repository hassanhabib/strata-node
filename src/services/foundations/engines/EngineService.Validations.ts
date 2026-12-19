import type { EngineControl } from "../../../models/foundations/engines/EngineControl.js";
import type { EngineSignal } from "../../../models/foundations/engines/EngineSignal.js";
import type { EngineStart } from "../../../models/foundations/engines/EngineStart.js";
import type { GenerationRequest } from "../../../models/foundations/engines/GenerationRequest.js";
import { InvalidEngineControlException } from "../../../models/foundations/engines/exceptions/InvalidEngineControlException.js";
import { InvalidEngineSignalException } from "../../../models/foundations/engines/exceptions/InvalidEngineSignalException.js";
import { InvalidEngineStartException } from "../../../models/foundations/engines/exceptions/InvalidEngineStartException.js";
import { InvalidEngineTimeoutException } from "../../../models/foundations/engines/exceptions/InvalidEngineTimeoutException.js";
import { InvalidGenerationRequestException } from "../../../models/foundations/engines/exceptions/InvalidGenerationRequestException.js";
import { NotStartedEngineException } from "../../../models/foundations/engines/exceptions/NotStartedEngineException.js";
import { NullEngineStartException } from "../../../models/foundations/engines/exceptions/NullEngineStartException.js";
import { NullGenerationRequestException } from "../../../models/foundations/engines/exceptions/NullGenerationRequestException.js";
import { SERVE_ARGUMENT } from "./EngineService.Protocol.js";

interface ValidationRule {
  readonly condition: boolean;
  readonly message: string;
}

type ValidationEntry = readonly [ValidationRule, string];

interface DataListException {
  upsertDataList(key: string, value: string): void;
  throwIfContainsErrors(): void;
}

export function validateEngineStartIsNotNull(engineStart: EngineStart | null | undefined): asserts engineStart is EngineStart {
  if (engineStart === null || engineStart === undefined) {
    throw new NullEngineStartException("Engine start is null.");
  }
}

export function validateEngineStart(engineStart: EngineStart): void {
  validate(
    new InvalidEngineStartException("Invalid engine start. Please correct the errors and try again."),
    [isInvalidText(engineStart.executablePath), "ExecutablePath"],
    [isInvalidTextList(engineStart.arguments), "Arguments"],
    [isServeArgumentIncluded(engineStart.arguments), "Arguments"],
    [isInvalidOptionalText(engineStart.workingDirectory), "WorkingDirectory"],
    [isInvalidOptionalText(engineStart.errorLogPath), "ErrorLogPath"],
    [isInvalidEnvironment(engineStart.environment), "Environment"],
  );
}

export function validateGenerationRequestIsNotNull(
  generationRequest: GenerationRequest | null | undefined,
): asserts generationRequest is GenerationRequest {
  if (generationRequest === null || generationRequest === undefined) {
    throw new NullGenerationRequestException("Generation request is null.");
  }
}

export function validateGenerationRequest(generationRequest: GenerationRequest): void {
  const sampling = generationRequest.sampling ?? {};

  validate(
    new InvalidGenerationRequestException("Invalid generation request. Please correct the errors and try again."),
    [isInvalidTokenIds(generationRequest.tokenIds), "TokenIds"],
    [isInvalidWholeNumber(generationRequest.maxNewTokens, 1), "MaxNewTokens"],
    [isInvalidOptionalNumber(sampling.temperature, 0, Infinity), "Temperature"],
    [isInvalidOptionalNumber(sampling.topP, Number.MIN_VALUE, 1), "TopP"],
    [isInvalidOptionalWholeNumber(sampling.topK, 0), "TopK"],
    [isInvalidOptionalNumber(sampling.minP, 0, 1), "MinP"],
    [isInvalidOptionalNumber(sampling.repetitionPenalty, Number.MIN_VALUE, Infinity), "RepetitionPenalty"],
    [isInvalidOptionalNumber(sampling.frequencyPenalty, -Infinity, Infinity), "FrequencyPenalty"],
    [isInvalidOptionalNumber(sampling.presencePenalty, -Infinity, Infinity), "PresencePenalty"],
    [isInvalidOptionalWholeNumber(sampling.penaltyLastN, 1), "PenaltyLastN"],
    [isInvalidOptionalWholeNumber(sampling.seed, 0), "Seed"],
  );
}

export function validateEngineIsStarted(started: boolean): void {
  if (!started) {
    throw new NotStartedEngineException("Engine is not started. Start it and try again.");
  }
}

export function validateEngineControl(engineControl: EngineControl): void {
  validate(
    new InvalidEngineControlException("Invalid engine control. Please correct the errors and try again."),
    [{ condition: engineControl !== "stop" && engineControl !== "quit", message: "Value must be stop or quit" }, "EngineControl"],
  );
}

export function validateEngineSignal(engineSignal: EngineSignal): void {
  validate(
    new InvalidEngineSignalException("Invalid engine signal. Please correct the errors and try again."),
    [{ condition: engineSignal !== "terminate" && engineSignal !== "kill", message: "Value must be terminate or kill" }, "EngineSignal"],
  );
}

export function validateEngineTimeout(timeoutMilliseconds: number): void {
  validate(
    new InvalidEngineTimeoutException("Invalid engine timeout. Please correct the errors and try again."),
    // The longest wait a Node.js timer holds.
    [isInvalidNumber(timeoutMilliseconds, 1, 2_147_483_647), "TimeoutMilliseconds"],
  );
}

function validate(exception: DataListException, ...entries: readonly ValidationEntry[]): void {
  for (const [rule, parameter] of entries) {
    if (rule.condition) {
      exception.upsertDataList(parameter, rule.message);
    }
  }

  exception.throwIfContainsErrors();
}

function isInvalidText(text: string): ValidationRule {
  return { condition: typeof text !== "string" || text.trim().length === 0, message: "Text is required" };
}

function isInvalidOptionalText(text: string | undefined): ValidationRule {
  return { condition: text !== undefined && isInvalidText(text).condition, message: "Text is required when given" };
}

function isInvalidTextList(texts: readonly string[]): ValidationRule {
  return {
    condition: !Array.isArray(texts) || texts.some((text) => typeof text !== "string"),
    message: "Every argument must be text",
  };
}

function isServeArgumentIncluded(texts: readonly string[]): ValidationRule {
  return {
    condition: Array.isArray(texts) && texts.includes(SERVE_ARGUMENT),
    message: `${SERVE_ARGUMENT} is added by the engine service`,
  };
}

function isInvalidEnvironment(environment: Readonly<Record<string, string>> | undefined): ValidationRule {
  return {
    condition:
      environment !== undefined &&
      (environment === null || typeof environment !== "object" || Object.values(environment).some((value) => typeof value !== "string")),
    message: "Every environment value must be text",
  };
}

function isInvalidTokenIds(tokenIds: readonly number[]): ValidationRule {
  return {
    condition: !Array.isArray(tokenIds) || tokenIds.length === 0 || tokenIds.some((tokenId) => !isWholeNumber(tokenId, 0)),
    message: "At least one token id is required, each a whole number of 0 or more",
  };
}

function isInvalidWholeNumber(value: number, minimum: number): ValidationRule {
  return { condition: !isWholeNumber(value, minimum), message: `Value must be a whole number of ${minimum} or more` };
}

function isInvalidOptionalWholeNumber(value: number | undefined, minimum: number): ValidationRule {
  return { condition: value !== undefined && !isWholeNumber(value, minimum), message: `Value must be a whole number of ${minimum} or more` };
}

function isInvalidOptionalNumber(value: number | undefined, minimum: number, maximum: number): ValidationRule {
  return { condition: value !== undefined && isInvalidNumber(value, minimum, maximum).condition, message: "Value is out of range" };
}

function isWholeNumber(value: number, minimum: number): boolean {
  return Number.isSafeInteger(value) && value >= minimum;
}

function isInvalidNumber(value: number, minimum: number, maximum: number): ValidationRule {
  return {
    condition: typeof value !== "number" || Number.isNaN(value) || value < minimum || value > maximum,
    message: "Value is out of range",
  };
}
