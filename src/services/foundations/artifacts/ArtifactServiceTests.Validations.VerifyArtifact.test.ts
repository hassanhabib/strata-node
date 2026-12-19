import { describe, expect, it } from "vitest";

import type { ArtifactCheck } from "../../../models/foundations/artifacts/ArtifactCheck.js";
import { ArtifactValidationException } from "../../../models/foundations/artifacts/exceptions/ArtifactValidationException.js";
import { NullArtifactCheckException } from "../../../models/foundations/artifacts/exceptions/NullArtifactCheckException.js";
import {
  createArtifactServiceTests,
  expectSameExceptionAs,
  verifyNoOtherCalls,
} from "./ArtifactServiceTests.js";

describe("ArtifactService.verifyArtifact validations", () => {
  it("ShouldThrowValidationExceptionOnVerifyIfArtifactCheckIsNullAndLogIt", async () => {
    // given
    const tests = createArtifactServiceTests();
    const nullArtifactCheck = null as unknown as ArtifactCheck;
    const nullArtifactCheckException = new NullArtifactCheckException("Artifact check is null.");

    const expectedArtifactValidationException = new ArtifactValidationException(
      "Artifact validation error occurred, fix the errors and try again.",
      nullArtifactCheckException,
    );

    // when
    const verifyArtifactTask = tests.artifactService.verifyArtifact(nullArtifactCheck);

    // then
    const actualError = await verifyArtifactTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedArtifactValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedArtifactValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });
});
