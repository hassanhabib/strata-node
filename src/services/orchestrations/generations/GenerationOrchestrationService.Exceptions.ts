import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import { EngineDependencyException } from "../../../models/foundations/engines/exceptions/EngineDependencyException.js";
import { EngineServiceException } from "../../../models/foundations/engines/exceptions/EngineServiceException.js";
import { EngineValidationException } from "../../../models/foundations/engines/exceptions/EngineValidationException.js";
import { EngineEndedException } from "../../../models/orchestrations/generations/exceptions/EngineEndedException.js";
import { EngineFatalException } from "../../../models/orchestrations/generations/exceptions/EngineFatalException.js";
import { EngineSilentException } from "../../../models/orchestrations/generations/exceptions/EngineSilentException.js";
import { FailedGenerationOrchestrationServiceException } from "../../../models/orchestrations/generations/exceptions/FailedGenerationOrchestrationServiceException.js";
import { GenerationOrchestrationDependencyException } from "../../../models/orchestrations/generations/exceptions/GenerationOrchestrationDependencyException.js";
import { GenerationOrchestrationDependencyValidationException } from "../../../models/orchestrations/generations/exceptions/GenerationOrchestrationDependencyValidationException.js";
import { GenerationOrchestrationServiceException } from "../../../models/orchestrations/generations/exceptions/GenerationOrchestrationServiceException.js";
import { GenerationRefusedException } from "../../../models/orchestrations/generations/exceptions/GenerationRefusedException.js";

// The orchestration's exception partial: a foundation's validation becomes this tier's dependency
// validation (unwrapped one level, so the caller sees the rule that was broken); a foundation's
// dependency or service failure becomes this tier's dependency failure. The engine refusing a
// request is dependency validation; the engine ending, going silent or failing fatally is
// dependency. Anything else is this service failing.

export async function localiseGenerationFailure(loggingBroker: LoggingBroker, error: unknown): Promise<Error> {
  if (error instanceof EngineValidationException || error instanceof GenerationRefusedException) {
    const inner = error instanceof EngineValidationException ? error.innerError : error;
    const dependencyValidationException = new GenerationOrchestrationDependencyValidationException(
      "Generation dependency validation error occurred, fix the errors and try again.",
      inner,
    );

    await loggingBroker.logError(dependencyValidationException);

    return dependencyValidationException;
  }

  if (error instanceof EngineDependencyException || error instanceof EngineServiceException) {
    const dependencyException = new GenerationOrchestrationDependencyException(
      "Generation dependency error occurred, contact support.",
      error.innerError,
    );

    await loggingBroker.logError(dependencyException);

    return dependencyException;
  }

  if (error instanceof EngineEndedException || error instanceof EngineSilentException || error instanceof EngineFatalException) {
    const dependencyException = new GenerationOrchestrationDependencyException(
      "Generation dependency error occurred, contact support.",
      error,
    );

    await loggingBroker.logCritical(dependencyException);

    return dependencyException;
  }

  const serviceException = new GenerationOrchestrationServiceException(
    "Generation service error occurred, contact support.",
    new FailedGenerationOrchestrationServiceException(
      "Failed generation service error occurred, contact support.",
      error instanceof Error ? error : new Error(String(error)),
    ),
  );

  await loggingBroker.logError(serviceException);

  return serviceException;
}
