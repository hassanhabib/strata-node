import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import { EngineDependencyException } from "../../../models/foundations/engines/exceptions/EngineDependencyException.js";
import { EngineDependencyValidationException } from "../../../models/foundations/engines/exceptions/EngineDependencyValidationException.js";
import { EngineServiceException } from "../../../models/foundations/engines/exceptions/EngineServiceException.js";
import { EngineValidationException } from "../../../models/foundations/engines/exceptions/EngineValidationException.js";
import { FailedEngineDependencyException } from "../../../models/foundations/engines/exceptions/FailedEngineDependencyException.js";
import { FailedEngineServiceException } from "../../../models/foundations/engines/exceptions/FailedEngineServiceException.js";
import { InvalidArgumentEngineException } from "../../../models/foundations/engines/exceptions/InvalidArgumentEngineException.js";
import { InvalidEngineControlException } from "../../../models/foundations/engines/exceptions/InvalidEngineControlException.js";
import { InvalidEngineSignalException } from "../../../models/foundations/engines/exceptions/InvalidEngineSignalException.js";
import { InvalidEngineStartException } from "../../../models/foundations/engines/exceptions/InvalidEngineStartException.js";
import { InvalidEngineTimeoutException } from "../../../models/foundations/engines/exceptions/InvalidEngineTimeoutException.js";
import { InvalidGenerationRequestException } from "../../../models/foundations/engines/exceptions/InvalidGenerationRequestException.js";
import { NotStartedEngineException } from "../../../models/foundations/engines/exceptions/NotStartedEngineException.js";
import { NullEngineStartException } from "../../../models/foundations/engines/exceptions/NullEngineStartException.js";
import { NullGenerationRequestException } from "../../../models/foundations/engines/exceptions/NullGenerationRequestException.js";

export type TryCatch = <T>(logic: () => Promise<T>) => Promise<T>;

// Errors that mean the engine cannot run here at all: the file is missing, not executable, or not
// a program this machine can run.
const CRITICAL_ERROR_CODES: readonly string[] = ["ENOENT", "EACCES", "EPERM", "ENOEXEC"];

// Errors that mean Node.js refused what it was handed.
const ARGUMENT_ERROR_CODES: readonly string[] = ["ERR_INVALID_ARG_TYPE", "ERR_INVALID_ARG_VALUE"];

export function createTryCatch(loggingBroker: LoggingBroker): TryCatch {
  return async <T>(logic: () => Promise<T>): Promise<T> => {
    try {
      return await logic();
    } catch (error: unknown) {
      if (
        error instanceof NullEngineStartException ||
        error instanceof InvalidEngineStartException ||
        error instanceof NullGenerationRequestException ||
        error instanceof InvalidGenerationRequestException ||
        error instanceof NotStartedEngineException ||
        error instanceof InvalidEngineControlException ||
        error instanceof InvalidEngineTimeoutException ||
        error instanceof InvalidEngineSignalException ||
        false
      ) {
        throw await createAndLogValidationException(loggingBroker, error);
      }

      if (hasErrorCode(error, CRITICAL_ERROR_CODES)) {
        const failedEngineDependencyException = new FailedEngineDependencyException(
          "Failed engine dependency error occurred, contact support.",
          error,
        );

        throw await createAndLogCriticalDependencyException(loggingBroker, failedEngineDependencyException);
      }

      if (hasErrorCode(error, ARGUMENT_ERROR_CODES)) {
        const invalidArgumentEngineException = new InvalidArgumentEngineException(
          "Invalid engine argument error occurred, fix the errors and try again.",
          error,
        );

        throw await createAndLogDependencyValidationException(loggingBroker, invalidArgumentEngineException);
      }

      if (hasAnyErrorCode(error)) {
        const failedEngineDependencyException = new FailedEngineDependencyException(
          "Failed engine dependency error occurred, contact support.",
          error,
        );

        throw await createAndLogDependencyException(loggingBroker, failedEngineDependencyException);
      }

      const failedEngineServiceException = new FailedEngineServiceException(
        "Failed engine service error occurred, contact support.",
        toError(error),
      );

      throw await createAndLogServiceException(loggingBroker, failedEngineServiceException);
    }
  };
}

async function createAndLogValidationException(loggingBroker: LoggingBroker, innerError: Error): Promise<EngineValidationException> {
  const engineValidationException = new EngineValidationException(
    "Engine validation error occurred, fix the errors and try again.",
    innerError,
  );

  await loggingBroker.logError(engineValidationException);

  return engineValidationException;
}

async function createAndLogCriticalDependencyException(
  loggingBroker: LoggingBroker,
  innerError: Error,
): Promise<EngineDependencyException> {
  const engineDependencyException = new EngineDependencyException("Engine dependency error occurred, contact support.", innerError);
  await loggingBroker.logCritical(engineDependencyException);

  return engineDependencyException;
}

async function createAndLogDependencyValidationException(
  loggingBroker: LoggingBroker,
  innerError: Error,
): Promise<EngineDependencyValidationException> {
  const engineDependencyValidationException = new EngineDependencyValidationException(
    "Engine dependency validation error occurred, fix the errors and try again.",
    innerError,
  );

  await loggingBroker.logError(engineDependencyValidationException);

  return engineDependencyValidationException;
}

async function createAndLogDependencyException(loggingBroker: LoggingBroker, innerError: Error): Promise<EngineDependencyException> {
  const engineDependencyException = new EngineDependencyException("Engine dependency error occurred, contact support.", innerError);
  await loggingBroker.logError(engineDependencyException);

  return engineDependencyException;
}

async function createAndLogServiceException(loggingBroker: LoggingBroker, innerError: Error): Promise<EngineServiceException> {
  const engineServiceException = new EngineServiceException("Engine service error occurred, contact support.", innerError);
  await loggingBroker.logError(engineServiceException);

  return engineServiceException;
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

function hasErrorCode(error: unknown, codes: readonly string[]): error is Error {
  return error instanceof Error && "code" in error && codes.includes(String(error.code));
}

function hasAnyErrorCode(error: unknown): error is Error {
  return error instanceof Error && "code" in error && typeof error.code === "string";
}
