import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import { EngineDependencyException } from "../../../models/foundations/engines/exceptions/EngineDependencyException.js";
import { EngineDependencyValidationException } from "../../../models/foundations/engines/exceptions/EngineDependencyValidationException.js";
import { EngineServiceException } from "../../../models/foundations/engines/exceptions/EngineServiceException.js";
import { EngineValidationException } from "../../../models/foundations/engines/exceptions/EngineValidationException.js";
import { AlreadyStartedEngineProcessingException } from "../../../models/processings/engines/exceptions/AlreadyStartedEngineProcessingException.js";
import { EndedEngineProcessingException } from "../../../models/processings/engines/exceptions/EndedEngineProcessingException.js";
import { EngineProcessingDependencyException } from "../../../models/processings/engines/exceptions/EngineProcessingDependencyException.js";
import { EngineProcessingDependencyValidationException } from "../../../models/processings/engines/exceptions/EngineProcessingDependencyValidationException.js";
import { EngineProcessingServiceException } from "../../../models/processings/engines/exceptions/EngineProcessingServiceException.js";
import { EngineProcessingValidationException } from "../../../models/processings/engines/exceptions/EngineProcessingValidationException.js";
import { FailedEngineProcessingServiceException } from "../../../models/processings/engines/exceptions/FailedEngineProcessingServiceException.js";
import { FatalEngineProcessingException } from "../../../models/processings/engines/exceptions/FatalEngineProcessingException.js";
import { InvalidEngineQuitProcessingException } from "../../../models/processings/engines/exceptions/InvalidEngineQuitProcessingException.js";
import { InvalidEngineStartProcessingException } from "../../../models/processings/engines/exceptions/InvalidEngineStartProcessingException.js";
import { InvalidGenerationOptionsProcessingException } from "../../../models/processings/engines/exceptions/InvalidGenerationOptionsProcessingException.js";
import { InvalidGenerationRequestProcessingException } from "../../../models/processings/engines/exceptions/InvalidGenerationRequestProcessingException.js";
import { NotReadyEngineProcessingException } from "../../../models/processings/engines/exceptions/NotReadyEngineProcessingException.js";
import { NotStartedEngineProcessingException } from "../../../models/processings/engines/exceptions/NotStartedEngineProcessingException.js";
import { NullEngineStartProcessingException } from "../../../models/processings/engines/exceptions/NullEngineStartProcessingException.js";
import { NullGenerationRequestProcessingException } from "../../../models/processings/engines/exceptions/NullGenerationRequestProcessingException.js";
import { RefusedGenerationProcessingException } from "../../../models/processings/engines/exceptions/RefusedGenerationProcessingException.js";
import { SilentEngineProcessingException } from "../../../models/processings/engines/exceptions/SilentEngineProcessingException.js";
import { UnendedEngineProcessingException } from "../../../models/processings/engines/exceptions/UnendedEngineProcessingException.js";

export type TryCatch = <T>(logic: () => Promise<T>) => Promise<T>;

export type TryCatchStream = <T, R>(stream: () => AsyncGenerator<T, R, undefined>) => AsyncGenerator<T, R, undefined>;

export function createTryCatch(loggingBroker: LoggingBroker): TryCatch {
  return async <T>(logic: () => Promise<T>): Promise<T> => {
    try {
      return await logic();
    } catch (error: unknown) {
      throw await localiseException(loggingBroker, error);
    }
  };
}

export function createTryCatchStream(loggingBroker: LoggingBroker): TryCatchStream {
  return async function* tryCatchStream<T, R>(stream: () => AsyncGenerator<T, R, undefined>): AsyncGenerator<T, R, undefined> {
    try {
      return yield* stream();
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
    error instanceof NullGenerationRequestProcessingException ||
    error instanceof NotStartedEngineProcessingException ||
    error instanceof InvalidGenerationRequestProcessingException ||
    error instanceof InvalidGenerationOptionsProcessingException ||
    false
  ) {
    return await createAndLogValidationException(loggingBroker, error);
  }

  // The engine read the request and refused it: the request is what must change.
  if (error instanceof RefusedGenerationProcessingException) {
    return await createAndLogDependencyValidationException(loggingBroker, error);
  }

  if (error instanceof EngineValidationException || error instanceof EngineDependencyValidationException) {
    return await createAndLogDependencyValidationException(loggingBroker, error.innerError);
  }

  // The engine itself failed: it never got ready, failed fatally, ended, went silent or would not end.
  if (
    error instanceof UnendedEngineProcessingException ||
    error instanceof NotReadyEngineProcessingException ||
    error instanceof FatalEngineProcessingException ||
    error instanceof EndedEngineProcessingException ||
    error instanceof SilentEngineProcessingException ||
    error instanceof EngineDependencyException ||
    error instanceof EngineServiceException ||
    false
  ) {
    return await createAndLogDependencyException(loggingBroker, error);
  }

  const failedEngineProcessingServiceException = new FailedEngineProcessingServiceException(
    "Failed engine processing service error occurred, contact support.",
    error instanceof Error ? error : new Error(String(error)),
  );

  return await createAndLogServiceException(loggingBroker, failedEngineProcessingServiceException);
}

async function createAndLogValidationException(loggingBroker: LoggingBroker, innerError: Error): Promise<EngineProcessingValidationException> {
  const engineProcessingValidationException = new EngineProcessingValidationException(
    "Engine processing validation error occurred, fix the errors and try again.",
    innerError,
  );

  await loggingBroker.logError(engineProcessingValidationException);

  return engineProcessingValidationException;
}

async function createAndLogDependencyValidationException(
  loggingBroker: LoggingBroker,
  innerError: Error,
): Promise<EngineProcessingDependencyValidationException> {
  const engineProcessingDependencyValidationException = new EngineProcessingDependencyValidationException(
    "Engine processing dependency validation error occurred, fix the errors and try again.",
    innerError,
  );

  await loggingBroker.logError(engineProcessingDependencyValidationException);

  return engineProcessingDependencyValidationException;
}

async function createAndLogDependencyException(loggingBroker: LoggingBroker, innerError: Error): Promise<EngineProcessingDependencyException> {
  const engineProcessingDependencyException = new EngineProcessingDependencyException(
    "Engine processing dependency error occurred, contact support.",
    innerError,
  );

  await loggingBroker.logError(engineProcessingDependencyException);

  return engineProcessingDependencyException;
}

async function createAndLogServiceException(loggingBroker: LoggingBroker, innerError: Error): Promise<EngineProcessingServiceException> {
  const engineProcessingServiceException = new EngineProcessingServiceException(
    "Engine processing service error occurred, contact support.",
    innerError,
  );

  await loggingBroker.logError(engineProcessingServiceException);

  return engineProcessingServiceException;
}
