import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import { ArtifactValidationException } from "../../../models/foundations/artifacts/exceptions/ArtifactValidationException.js";
import { InvalidArtifactCheckException } from "../../../models/foundations/artifacts/exceptions/InvalidArtifactCheckException.js";
import { MismatchArtifactChecksumException } from "../../../models/foundations/artifacts/exceptions/MismatchArtifactChecksumException.js";
import { NotFoundArtifactChecksumException } from "../../../models/foundations/artifacts/exceptions/NotFoundArtifactChecksumException.js";
import { NullArtifactCheckException } from "../../../models/foundations/artifacts/exceptions/NullArtifactCheckException.js";

export type TryCatch = <T>(logic: () => Promise<T>) => Promise<T>;

export function createTryCatch(loggingBroker: LoggingBroker): TryCatch {
  return async <T>(logic: () => Promise<T>): Promise<T> => {
    try {
      return await logic();
    } catch (error: unknown) {
      if (
        error instanceof NullArtifactCheckException ||
        error instanceof InvalidArtifactCheckException ||
        error instanceof NotFoundArtifactChecksumException ||
        error instanceof MismatchArtifactChecksumException ||
        false
      ) {
        throw await createAndLogValidationException(loggingBroker, error);
      }

      throw error;
    }
  };
}

async function createAndLogValidationException(loggingBroker: LoggingBroker, innerError: Error): Promise<ArtifactValidationException> {
  const artifactValidationException = new ArtifactValidationException(
    "Artifact validation error occurred, fix the errors and try again.",
    innerError,
  );

  await loggingBroker.logError(artifactValidationException);

  return artifactValidationException;
}
