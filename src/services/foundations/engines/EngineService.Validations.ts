import type { EngineStart } from "../../../models/foundations/engines/EngineStart.js";
import type { GenerationRequest } from "../../../models/foundations/engines/GenerationRequest.js";
import { InvalidEngineStartException } from "../../../models/foundations/engines/exceptions/InvalidEngineStartException.js";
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
