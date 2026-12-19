import { describe, expect, it } from "vitest";

import type { ArtifactCheck } from "../../../models/foundations/artifacts/ArtifactCheck.js";
import { ArtifactDependencyValidationException } from "../../../models/foundations/artifacts/exceptions/ArtifactDependencyValidationException.js";
import { NotFoundArtifactFileException } from "../../../models/foundations/artifacts/exceptions/NotFoundArtifactFileException.js";
import {
  createArtifactServiceTests,
  createErrorWithCode,
  createRandomSha256,
  createRandomString,
  expectSameExceptionAs,
  verifyNoOtherCalls,
} from "./ArtifactServiceTests.js";

function createRandomArtifactCheck(): ArtifactCheck {
  const fileName = `strata-${createRandomString()}.tar.gz`;

  return { artifactPath: `/${createRandomString()}/${fileName}`, fileName, expectedSha256: createRandomSha256() };
}

describe("ArtifactService.verifyArtifact exceptions", () => {
  it.each(["ENOENT", "EISDIR", "ENOTDIR"])(
    "ShouldThrowDependencyValidationExceptionOnVerifyIfArtifactFileIsNotFoundAndLogIt",
    async (notFoundErrorCode) => {
      // given
      const tests = createArtifactServiceTests();
      const notFoundError = createErrorWithCode(notFoundErrorCode);

      const notFoundArtifactFileException = new NotFoundArtifactFileException(
        "Not found artifact file error occurred, fix the errors and try again.",
        notFoundError,
      );

      const expectedArtifactDependencyValidationException = new ArtifactDependencyValidationException(
        "Artifact dependency validation error occurred, fix the errors and try again.",
        notFoundArtifactFileException,
      );

      tests.hashBrokerMock.calculateFileSha256.mockRejectedValue(notFoundError);

      // when
      const verifyArtifactTask = tests.artifactService.verifyArtifact(createRandomArtifactCheck());

      // then
      const actualError = await verifyArtifactTask.catch((error: unknown) => error);
      expectSameExceptionAs(actualError, expectedArtifactDependencyValidationException);
      expect(tests.hashBrokerMock.calculateFileSha256).toHaveBeenCalledTimes(1);
      expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
      expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedArtifactDependencyValidationException);
      verifyNoOtherCalls(tests, [tests.hashBrokerMock.calculateFileSha256, tests.loggingBrokerMock.logError]);
    },
  );
});
