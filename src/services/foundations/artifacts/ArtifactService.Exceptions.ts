import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import { ArtifactDependencyException } from "../../../models/foundations/artifacts/exceptions/ArtifactDependencyException.js";
import { ArtifactDependencyValidationException } from "../../../models/foundations/artifacts/exceptions/ArtifactDependencyValidationException.js";
import { ArtifactServiceException } from "../../../models/foundations/artifacts/exceptions/ArtifactServiceException.js";
import { ArtifactValidationException } from "../../../models/foundations/artifacts/exceptions/ArtifactValidationException.js";
import { FailedArtifactDependencyException } from "../../../models/foundations/artifacts/exceptions/FailedArtifactDependencyException.js";
import { FailedArtifactServiceException } from "../../../models/foundations/artifacts/exceptions/FailedArtifactServiceException.js";
import { InvalidArtifactCheckException } from "../../../models/foundations/artifacts/exceptions/InvalidArtifactCheckException.js";
import { MismatchArtifactChecksumException } from "../../../models/foundations/artifacts/exceptions/MismatchArtifactChecksumException.js";
import { NotFoundArtifactChecksumException } from "../../../models/foundations/artifacts/exceptions/NotFoundArtifactChecksumException.js";
import { NotFoundArtifactFileException } from "../../../models/foundations/artifacts/exceptions/NotFoundArtifactFileException.js";
import { NullArtifactCheckException } from "../../../models/foundations/artifacts/exceptions/NullArtifactCheckException.js";

export type TryCatch = <T>(logic: () => Promise<T>) => Promise<T>;

// The file is not there, or is a folder: the caller named the wrong path.
const NOT_FOUND_ERROR_CODES: readonly string[] = ["ENOENT", "EISDIR", "ENOTDIR"];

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

      if (hasErrorCode(error, NOT_FOUND_ERROR_CODES)) {
        const notFoundArtifactFileException = new NotFoundArtifactFileException(
          "Not found artifact file error occurred, fix the errors and try again.",
          error,
        );

        throw await createAndLogDependencyValidationException(loggingBroker, notFoundArtifactFileException);
      }

      if (hasAnyErrorCode(error)) {
        const failedArtifactDependencyException = new FailedArtifactDependencyException(
          "Failed artifact dependency error occurred, contact support.",
          error,
        );

        throw await createAndLogDependencyException(loggingBroker, failedArtifactDependencyException);
      }

      const failedArtifactServiceException = new FailedArtifactServiceException(
        "Failed artifact service error occurred, contact support.",
        error instanceof Error ? error : new Error(String(error)),
      );

      throw await createAndLogServiceException(loggingBroker, failedArtifactServiceException);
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

async function createAndLogDependencyValidationException(
  loggingBroker: LoggingBroker,
  innerError: Error,
): Promise<ArtifactDependencyValidationException> {
  const artifactDependencyValidationException = new ArtifactDependencyValidationException(
    "Artifact dependency validation error occurred, fix the errors and try again.",
    innerError,
  );

  await loggingBroker.logError(artifactDependencyValidationException);

  return artifactDependencyValidationException;
}

function hasErrorCode(error: unknown, codes: readonly string[]): error is Error {
  return error instanceof Error && "code" in error && codes.includes(String(error.code));
}

async function createAndLogDependencyException(loggingBroker: LoggingBroker, innerError: Error): Promise<ArtifactDependencyException> {
  const artifactDependencyException = new ArtifactDependencyException("Artifact dependency error occurred, contact support.", innerError);
  await loggingBroker.logError(artifactDependencyException);

  return artifactDependencyException;
}

function hasAnyErrorCode(error: unknown): error is Error {
  return error instanceof Error && "code" in error && typeof error.code === "string";
}

async function createAndLogServiceException(loggingBroker: LoggingBroker, innerError: Error): Promise<ArtifactServiceException> {
  const artifactServiceException = new ArtifactServiceException("Artifact service error occurred, contact support.", innerError);
  await loggingBroker.logError(artifactServiceException);

  return artifactServiceException;
}
