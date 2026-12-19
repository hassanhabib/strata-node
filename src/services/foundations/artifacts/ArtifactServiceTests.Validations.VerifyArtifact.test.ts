import { describe, expect, it } from "vitest";

import type { ArtifactCheck } from "../../../models/foundations/artifacts/ArtifactCheck.js";
import { ArtifactValidationException } from "../../../models/foundations/artifacts/exceptions/ArtifactValidationException.js";
import { InvalidArtifactCheckException } from "../../../models/foundations/artifacts/exceptions/InvalidArtifactCheckException.js";
import { MismatchArtifactChecksumException } from "../../../models/foundations/artifacts/exceptions/MismatchArtifactChecksumException.js";
import { NotFoundArtifactChecksumException } from "../../../models/foundations/artifacts/exceptions/NotFoundArtifactChecksumException.js";
import { NullArtifactCheckException } from "../../../models/foundations/artifacts/exceptions/NullArtifactCheckException.js";
import {
  createArtifactServiceTests,
  createChecksumsText,
  createRandomSha256,
  createRandomString,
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

  it.each(["", " ", "   "])("ShouldThrowValidationExceptionOnVerifyIfArtifactCheckIsInvalidAndLogIt", async (invalidText) => {
    // given
    const tests = createArtifactServiceTests();

    const invalidArtifactCheck: ArtifactCheck = {
      artifactPath: invalidText,
      fileName: invalidText,
      checksumsText: "listed",
      expectedSha256: `${invalidText}0123`,
    };

    const invalidArtifactCheckException = new InvalidArtifactCheckException(
      "Invalid artifact check. Please correct the errors and try again.",
    );

    invalidArtifactCheckException.upsertDataList("ArtifactPath", "Text is required");
    invalidArtifactCheckException.upsertDataList("FileName", "Text is required");
    invalidArtifactCheckException.upsertDataList("ChecksumsText", "Give either the checksum list or the expected digest");
    invalidArtifactCheckException.upsertDataList("ExpectedSha256", "Value must be 64 hexadecimal characters");

    const expectedArtifactValidationException = new ArtifactValidationException(
      "Artifact validation error occurred, fix the errors and try again.",
      invalidArtifactCheckException,
    );

    // when
    const verifyArtifactTask = tests.artifactService.verifyArtifact(invalidArtifactCheck);

    // then
    const actualError = await verifyArtifactTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedArtifactValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedArtifactValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });

  it("ShouldThrowValidationExceptionOnVerifyIfChecksumIsNotListedAndLogIt", async () => {
    // given
    const tests = createArtifactServiceTests();
    const randomFileName = `strata-${createRandomString()}.tar.gz`;

    const inputArtifactCheck = {
      artifactPath: `/${createRandomString()}/${randomFileName}`,
      fileName: randomFileName,
      checksumsText: createChecksumsText(`other-${randomFileName}`, createRandomSha256()),
    };

    const notFoundArtifactChecksumException = new NotFoundArtifactChecksumException(
      "Artifact checksum is not listed. Please correct the errors and try again.",
    );

    notFoundArtifactChecksumException.upsertDataList("FileName", `No checksum is listed for ${randomFileName}`);

    const expectedArtifactValidationException = new ArtifactValidationException(
      "Artifact validation error occurred, fix the errors and try again.",
      notFoundArtifactChecksumException,
    );

    // when
    const verifyArtifactTask = tests.artifactService.verifyArtifact(inputArtifactCheck);

    // then
    const actualError = await verifyArtifactTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedArtifactValidationException);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedArtifactValidationException);
    verifyNoOtherCalls(tests, [tests.loggingBrokerMock.logError]);
  });

  it("ShouldThrowValidationExceptionOnVerifyIfChecksumDoesNotMatchAndLogIt", async () => {
    // given
    const tests = createArtifactServiceTests();
    const randomFileName = `strata-${createRandomString()}.tar.gz`;
    const randomArtifactPath = `/${createRandomString()}/${randomFileName}`;

    const inputArtifactCheck = {
      artifactPath: randomArtifactPath,
      fileName: randomFileName,
      checksumsText: createChecksumsText(randomFileName, createRandomSha256()),
    };

    const mismatchArtifactChecksumException = new MismatchArtifactChecksumException(
      "Artifact checksum does not match. Please correct the errors and try again.",
    );

    mismatchArtifactChecksumException.upsertDataList("Sha256", `The bytes of ${randomFileName} do not match its listed digest`);

    const expectedArtifactValidationException = new ArtifactValidationException(
      "Artifact validation error occurred, fix the errors and try again.",
      mismatchArtifactChecksumException,
    );

    tests.hashBrokerMock.calculateFileSha256.mockResolvedValue(createRandomSha256());

    // when
    const verifyArtifactTask = tests.artifactService.verifyArtifact(inputArtifactCheck);

    // then
    const actualError = await verifyArtifactTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedArtifactValidationException);
    expect(tests.hashBrokerMock.calculateFileSha256).toHaveBeenCalledTimes(1);
    expect(tests.hashBrokerMock.calculateFileSha256).toHaveBeenCalledWith(randomArtifactPath);
    expect(tests.loggingBrokerMock.logError).toHaveBeenCalledTimes(1);
    expectSameExceptionAs(tests.loggingBrokerMock.logError.mock.calls[0]?.[0], expectedArtifactValidationException);
    verifyNoOtherCalls(tests, [tests.hashBrokerMock.calculateFileSha256, tests.loggingBrokerMock.logError]);
  });
});
