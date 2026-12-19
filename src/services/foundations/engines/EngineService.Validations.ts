import type { EngineStart } from "../../../models/foundations/engines/EngineStart.js";
import type { GenerationRequest } from "../../../models/foundations/engines/GenerationRequest.js";
import { EngineAlreadyStartedException } from "../../../models/foundations/engines/exceptions/EngineAlreadyStartedException.js";
import { EngineNotStartedException } from "../../../models/foundations/engines/exceptions/EngineNotStartedException.js";
import { InvalidEngineStartException } from "../../../models/foundations/engines/exceptions/InvalidEngineStartException.js";
import { InvalidGenerationRequestException } from "../../../models/foundations/engines/exceptions/InvalidGenerationRequestException.js";
import type { ProcessHandle } from "../../../models/brokers/processes/ProcessHandle.js";
import { SERVE_ARGUMENT } from "./EngineService.Protocol.js";

export function validateEngineStart(engineStart: EngineStart | null | undefined): asserts engineStart is EngineStart {
  const invalidEngineStartException = new InvalidEngineStartException(
    "Invalid engine start. Please correct the errors and try again.",
  );

  if (engineStart === null || engineStart === undefined) {
    invalidEngineStartException.upsertDataList("EngineStart", "Engine start is required");
    throw invalidEngineStartException;
  }

  if (typeof engineStart.executablePath !== "string" || engineStart.executablePath.trim().length === 0) {
    invalidEngineStartException.upsertDataList("ExecutablePath", "Text is required");
  }

  if (!Array.isArray(engineStart.arguments)) {
    invalidEngineStartException.upsertDataList("Arguments", "Arguments are required");
  } else {
    if (engineStart.arguments.some((argument) => typeof argument !== "string")) {
      invalidEngineStartException.upsertDataList("Arguments", "Every argument must be text");
    }

    if (engineStart.arguments.includes(SERVE_ARGUMENT)) {
      invalidEngineStartException.upsertDataList("Arguments", "--serve is added by the engine service");
    }
  }

  if (!isPositiveOrAbsent(engineStart.readinessWindowMilliseconds)) {
    invalidEngineStartException.upsertDataList("ReadinessWindowMilliseconds", "Value must be greater than 0");
  }

  if (!isPositiveOrAbsent(engineStart.readinessCeilingMilliseconds)) {
    invalidEngineStartException.upsertDataList("ReadinessCeilingMilliseconds", "Value must be greater than 0");
  }

  invalidEngineStartException.throwIfContainsErrors();
}

export function validateGenerationRequest(
  request: GenerationRequest | null | undefined,
  maxContext: number,
): asserts request is GenerationRequest {
  const invalidGenerationRequestException = new InvalidGenerationRequestException(
    "Invalid generation request. Please correct the errors and try again.",
  );

  if (request === null || request === undefined) {
    invalidGenerationRequestException.upsertDataList("GenerationRequest", "Generation request is required");
    throw invalidGenerationRequestException;
  }

  if (!Array.isArray(request.tokenIds) || request.tokenIds.length === 0) {
    invalidGenerationRequestException.upsertDataList("TokenIds", "At least one token id is required");
  } else {
    if (request.tokenIds.some((tokenId) => !Number.isSafeInteger(tokenId) || tokenId < 0)) {
      invalidGenerationRequestException.upsertDataList("TokenIds", "Every token id must be a whole number of 0 or more");
    }

    if (request.tokenIds.length >= maxContext) {
      invalidGenerationRequestException.upsertDataList(
        "TokenIds",
        `The prompt leaves no room in the engine's context of ${maxContext} tokens`,
      );
    }
  }

  if (!Number.isSafeInteger(request.maxNewTokens) || request.maxNewTokens < 1) {
    invalidGenerationRequestException.upsertDataList("MaxNewTokens", "Value must be a whole number of 1 or more");
  }

  const sampling = request.sampling ?? {};

  checkRange(invalidGenerationRequestException, "Temperature", sampling.temperature, (value) => value >= 0, "Value must be 0 or more");
  checkRange(invalidGenerationRequestException, "TopP", sampling.topP, (value) => value > 0 && value <= 1, "Value must be above 0 and at most 1");
  checkRange(invalidGenerationRequestException, "TopK", sampling.topK, (value) => Number.isSafeInteger(value) && value >= 0, "Value must be a whole number of 0 or more");
  checkRange(invalidGenerationRequestException, "MinP", sampling.minP, (value) => value >= 0 && value <= 1, "Value must be between 0 and 1");
  checkRange(invalidGenerationRequestException, "RepetitionPenalty", sampling.repetitionPenalty, (value) => value > 0, "Value must be greater than 0");
  checkRange(invalidGenerationRequestException, "FrequencyPenalty", sampling.frequencyPenalty, () => true, "Value must be a number");
  checkRange(invalidGenerationRequestException, "PresencePenalty", sampling.presencePenalty, () => true, "Value must be a number");
  checkRange(invalidGenerationRequestException, "PenaltyLastN", sampling.penaltyLastN, (value) => Number.isSafeInteger(value) && value > 0, "Value must be a whole number of 1 or more");
  checkRange(invalidGenerationRequestException, "Seed", sampling.seed, (value) => Number.isSafeInteger(value) && value >= 0, "Value must be a whole number of 0 or more");

  invalidGenerationRequestException.throwIfContainsErrors();
}

export function validateEngineIsNotStarted(handle: ProcessHandle | undefined): void {
  if (handle !== undefined && handle.isRunning()) {
    throw new EngineAlreadyStartedException("Engine is already started. Quit it before starting another.");
  }
}

export function validateEngineIsStarted(handle: ProcessHandle | undefined): asserts handle is ProcessHandle {
  if (handle === undefined) {
    throw new EngineNotStartedException("Engine is not started. Start it and try again.");
  }
}

function isPositiveOrAbsent(value: number | undefined): boolean {
  return value === undefined || (Number.isFinite(value) && value > 0);
}

function checkRange(
  exception: InvalidGenerationRequestException,
  key: string,
  value: number | undefined,
  holds: (value: number) => boolean,
  message: string,
): void {
  if (value === undefined) {
    return;
  }

  if (typeof value !== "number" || !Number.isFinite(value) || !holds(value)) {
    exception.upsertDataList(key, message);
  }
}
