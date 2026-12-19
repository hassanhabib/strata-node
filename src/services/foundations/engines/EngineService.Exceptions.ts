import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import { EngineAlreadyStartedException } from "../../../models/foundations/engines/exceptions/EngineAlreadyStartedException.js";
import { EngineDependencyException } from "../../../models/foundations/engines/exceptions/EngineDependencyException.js";
import { EngineNotReadyException } from "../../../models/foundations/engines/exceptions/EngineNotReadyException.js";
import { EngineNotStartedException } from "../../../models/foundations/engines/exceptions/EngineNotStartedException.js";
import { EngineServiceException } from "../../../models/foundations/engines/exceptions/EngineServiceException.js";
import { EngineValidationException } from "../../../models/foundations/engines/exceptions/EngineValidationException.js";
import { FailedEngineDependencyException } from "../../../models/foundations/engines/exceptions/FailedEngineDependencyException.js";
import { FailedEngineServiceException } from "../../../models/foundations/engines/exceptions/FailedEngineServiceException.js";
import { InvalidEngineStartException } from "../../../models/foundations/engines/exceptions/InvalidEngineStartException.js";
import { InvalidGenerationRequestException } from "../../../models/foundations/engines/exceptions/InvalidGenerationRequestException.js";

// The exception partial: every failure of the engine service leaves it as one of three categories.
// A rule the caller broke is validation; the engine process failing (it would not start, it ended
// before READY, a pipe broke) is dependency; anything else is the service failing.

export type TryCatch = <T>(routine: () => Promise<T>) => Promise<T>;

export function createTryCatch(loggingBroker: LoggingBroker): TryCatch {
  return async function tryCatch<T>(routine: () => Promise<T>): Promise<T> {
    try {
      return await routine();
    } catch (error: unknown) {
      if (
        error instanceof InvalidEngineStartException ||
        error instanceof InvalidGenerationRequestException ||
        error instanceof EngineNotStartedException ||
        error instanceof EngineAlreadyStartedException
      ) {
        throw await createAndLogValidationException(loggingBroker, error);
      }

      if (error instanceof EngineNotReadyException) {
        throw await createAndLogDependencyException(loggingBroker, error);
      }

      if (isSystemError(error)) {
        const failedEngineDependencyException = new FailedEngineDependencyException(
          "Failed engine dependency error occurred, contact support.",
          error,
        );

        throw await createAndLogDependencyException(loggingBroker, failedEngineDependencyException);
      }

      const failedEngineServiceException = new FailedEngineServiceException(
        "Failed engine service error occurred, contact support.",
        error instanceof Error ? error : new Error(String(error)),
      );

      throw await createAndLogServiceException(loggingBroker, failedEngineServiceException);
    }
  };
}

// An error the operating system raised for the process or its pipes (ENOENT, EACCES, EPIPE, ...).
function isSystemError(error: unknown): error is Error {
  return error instanceof Error && "code" in error && typeof (error as { code: unknown }).code === "string";
}

async function createAndLogValidationException(loggingBroker: LoggingBroker, error: Error): Promise<EngineValidationException> {
  const engineValidationException = new EngineValidationException(
    "Engine validation error occurred, fix the errors and try again.",
    error,
  );

  await loggingBroker.logError(engineValidationException);

  return engineValidationException;
}

async function createAndLogDependencyException(loggingBroker: LoggingBroker, error: Error): Promise<EngineDependencyException> {
  const engineDependencyException = new EngineDependencyException(
    "Engine dependency error occurred, contact support.",
    error,
  );

  await loggingBroker.logCritical(engineDependencyException);

  return engineDependencyException;
}

async function createAndLogServiceException(loggingBroker: LoggingBroker, error: Error): Promise<EngineServiceException> {
  const engineServiceException = new EngineServiceException("Engine service error occurred, contact support.", error);

  await loggingBroker.logError(engineServiceException);

  return engineServiceException;
}
