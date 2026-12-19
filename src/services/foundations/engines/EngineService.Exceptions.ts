import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import { EngineValidationException } from "../../../models/foundations/engines/exceptions/EngineValidationException.js";
import { InvalidEngineStartException } from "../../../models/foundations/engines/exceptions/InvalidEngineStartException.js";
import { NullEngineStartException } from "../../../models/foundations/engines/exceptions/NullEngineStartException.js";

export type TryCatch = <T>(logic: () => Promise<T>) => Promise<T>;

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
