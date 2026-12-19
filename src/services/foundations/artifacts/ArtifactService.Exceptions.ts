import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import { ArtifactChecksumMismatchException } from "../../../models/foundations/artifacts/exceptions/ArtifactChecksumMismatchException.js";
import { ArtifactDependencyException } from "../../../models/foundations/artifacts/exceptions/ArtifactDependencyException.js";
import { ArtifactServiceException } from "../../../models/foundations/artifacts/exceptions/ArtifactServiceException.js";
import { ArtifactValidationException } from "../../../models/foundations/artifacts/exceptions/ArtifactValidationException.js";
import { FailedArtifactDependencyException } from "../../../models/foundations/artifacts/exceptions/FailedArtifactDependencyException.js";
import { FailedArtifactServiceException } from "../../../models/foundations/artifacts/exceptions/FailedArtifactServiceException.js";
import { InvalidArtifactCheckException } from "../../../models/foundations/artifacts/exceptions/InvalidArtifactCheckException.js";
import { NotFoundArtifactChecksumException } from "../../../models/foundations/artifacts/exceptions/NotFoundArtifactChecksumException.js";

export type TryCatch = <T>(routine: () => Promise<T>) => Promise<T>;

export function createTryCatch(loggingBroker: LoggingBroker): TryCatch {
  return async function tryCatch<T>(routine: () => Promise<T>): Promise<T> {
    try {
      return await routine();
    } catch (error: unknown) {
      if (
        error instanceof InvalidArtifactCheckException ||
        error instanceof NotFoundArtifactChecksumException ||
        error instanceof ArtifactChecksumMismatchException
      ) {
        const artifactValidationException = new ArtifactValidationException(
          "Artifact validation error occurred, fix the errors and try again.",
          error,
        );

        await loggingBroker.logError(artifactValidationException);
        throw artifactValidationException;
      }

      if (error instanceof Error && "code" in error && typeof (error as { code: unknown }).code === "string") {
        const artifactDependencyException = new ArtifactDependencyException(
          "Artifact dependency error occurred, contact support.",
          new FailedArtifactDependencyException("Failed artifact dependency error occurred, contact support.", error),
        );

        await loggingBroker.logCritical(artifactDependencyException);
        throw artifactDependencyException;
      }

      const artifactServiceException = new ArtifactServiceException(
        "Artifact service error occurred, contact support.",
        new FailedArtifactServiceException(
          "Failed artifact service error occurred, contact support.",
          error instanceof Error ? error : new Error(String(error)),
        ),
      );

      await loggingBroker.logError(artifactServiceException);
      throw artifactServiceException;
    }
  };
}
