import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import { EngineDependencyException } from "../../../models/foundations/engines/exceptions/EngineDependencyException.js";
import { EngineValidationException } from "../../../models/foundations/engines/exceptions/EngineValidationException.js";
import { FailedEngineDependencyException } from "../../../models/foundations/engines/exceptions/FailedEngineDependencyException.js";
import { InvalidEngineStartException } from "../../../models/foundations/engines/exceptions/InvalidEngineStartException.js";
import { NullEngineStartException } from "../../../models/foundations/engines/exceptions/NullEngineStartException.js";

export type TryCatch = <T>(logic: () => Promise<T>) => Promise<T>;

// Errors that mean the engine cannot run here at all: the file is missing, not executable, or not
// a program this machine can run.
const CRITICAL_ERROR_CODES: readonly string[] = ["ENOENT", "EACCES", "EPERM", "ENOEXEC"];

export function createTryCatch(loggingBroker: LoggingBroker): TryCatch {
  return async <T>(logic: () => Promise<T>): Promise<T> => {
    try {
      return await logic();
    } catch (error: unknown) {
      if (
        error instanceof NullEngineStartException ||
        error instanceof InvalidEngineStartException ||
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

      throw error;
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

function hasErrorCode(error: unknown, codes: readonly string[]): error is Error {
  return error instanceof Error && "code" in error && codes.includes(String(error.code));
}
