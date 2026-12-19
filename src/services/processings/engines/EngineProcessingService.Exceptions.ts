import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import { AlreadyStartedEngineProcessingException } from "../../../models/processings/engines/exceptions/AlreadyStartedEngineProcessingException.js";
import { EngineProcessingValidationException } from "../../../models/processings/engines/exceptions/EngineProcessingValidationException.js";
import { InvalidEngineQuitProcessingException } from "../../../models/processings/engines/exceptions/InvalidEngineQuitProcessingException.js";
import { InvalidEngineStartProcessingException } from "../../../models/processings/engines/exceptions/InvalidEngineStartProcessingException.js";
import { NullEngineStartProcessingException } from "../../../models/processings/engines/exceptions/NullEngineStartProcessingException.js";

export type TryCatch = <T>(logic: () => Promise<T>) => Promise<T>;

export function createTryCatch(loggingBroker: LoggingBroker): TryCatch {
  return async <T>(logic: () => Promise<T>): Promise<T> => {
    try {
      return await logic();
    } catch (error: unknown) {
      throw await localiseException(loggingBroker, error);
    }
  };
}

async function localiseException(loggingBroker: LoggingBroker, error: unknown): Promise<unknown> {
  if (
    error instanceof NullEngineStartProcessingException ||
    error instanceof InvalidEngineStartProcessingException ||
    error instanceof AlreadyStartedEngineProcessingException ||
    error instanceof InvalidEngineQuitProcessingException ||
    false
  ) {
    return await createAndLogValidationException(loggingBroker, error);
  }

  return error;
}

async function createAndLogValidationException(loggingBroker: LoggingBroker, innerError: Error): Promise<EngineProcessingValidationException> {
  const engineProcessingValidationException = new EngineProcessingValidationException(
    "Engine processing validation error occurred, fix the errors and try again.",
    innerError,
  );

  await loggingBroker.logError(engineProcessingValidationException);

  return engineProcessingValidationException;
}
