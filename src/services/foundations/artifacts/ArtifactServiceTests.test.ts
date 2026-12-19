import { describe, expect, it, vi } from "vitest";

import type { HashBroker } from "../../../brokers/hashes/HashBroker.js";
import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import { ArtifactChecksumMismatchException } from "../../../models/foundations/artifacts/exceptions/ArtifactChecksumMismatchException.js";
import { ArtifactDependencyException } from "../../../models/foundations/artifacts/exceptions/ArtifactDependencyException.js";
import { ArtifactValidationException } from "../../../models/foundations/artifacts/exceptions/ArtifactValidationException.js";
import { FailedArtifactDependencyException } from "../../../models/foundations/artifacts/exceptions/FailedArtifactDependencyException.js";
import { InvalidArtifactCheckException } from "../../../models/foundations/artifacts/exceptions/InvalidArtifactCheckException.js";
import { NotFoundArtifactChecksumException } from "../../../models/foundations/artifacts/exceptions/NotFoundArtifactChecksumException.js";
import type { ArtifactCheck } from "../../../models/foundations/artifacts/ArtifactCheck.js";
import { caught, createLoggingBrokerMock, expectSameExceptionAs } from "../engines/EngineServiceTests.js";
import { ArtifactService } from "./ArtifactService.js";

const DIGEST = "a".repeat(64);
const OTHER = "b".repeat(64);
const FILE = "strata-0.1.84-linux-x86_64-cuda13.tar.gz";

function createArtifactServiceTests() {
  const hashBrokerMock = { sha256OfFile: vi.fn(async () => DIGEST) };
  const loggingBrokerMock = createLoggingBrokerMock();
  const artifactService = new ArtifactService(
    hashBrokerMock as unknown as HashBroker,
    loggingBrokerMock as unknown as LoggingBroker,
  );

  return { hashBrokerMock, loggingBrokerMock, artifactService };
}

describe("ArtifactService", () => {
  it("ShouldVerifyArtifactAgainstChecksumListAsync", async () => {
    // given
    const { artifactService, hashBrokerMock } = createArtifactServiceTests();
    const checksumsText = `${OTHER}  Strata-0.2.34-windows-x64-setup.exe\n${DIGEST.toUpperCase()} *${FILE}\n`;

    // when
    const verification = await artifactService.verifyArtifact({ artifactPath: "/tmp/e.tgz", fileName: FILE, checksumsText });

    // then
    expect(verification).toEqual({ artifactPath: "/tmp/e.tgz", fileName: FILE, sha256: DIGEST });
    expect(hashBrokerMock.sha256OfFile).toHaveBeenCalledWith("/tmp/e.tgz");
  });

  it("ShouldVerifyArtifactAgainstExpectedDigestAsync", async () => {
    // given
    const { artifactService } = createArtifactServiceTests();

    // when
    const verification = await artifactService.verifyArtifact({ artifactPath: "/tmp/e.tgz", fileName: FILE, expectedSha256: DIGEST });

    // then
    expect(verification.sha256).toBe(DIGEST);
  });

  it("ShouldThrowValidationExceptionIfChecksumDoesNotMatchAndLogItAsync", async () => {
    // given
    const { artifactService, hashBrokerMock, loggingBrokerMock } = createArtifactServiceTests();
    hashBrokerMock.sha256OfFile.mockResolvedValueOnce(OTHER);
    const mismatch = new ArtifactChecksumMismatchException(`The checksum of ${FILE} does not match its listed digest.`);
    mismatch.upsertDataList("Expected", DIGEST);
    mismatch.upsertDataList("Actual", OTHER);

    const expected = new ArtifactValidationException("Artifact validation error occurred, fix the errors and try again.", mismatch);

    // when
    const actualException = await caught(artifactService.verifyArtifact({ artifactPath: "/tmp/e.tgz", fileName: FILE, expectedSha256: DIGEST }));

    // then
    expectSameExceptionAs(actualException, expected);
    expectSameExceptionAs(loggingBrokerMock.logError.mock.calls[0]?.[0], expected);
  });

  it("ShouldThrowValidationExceptionIfFileIsNotListedAsync", async () => {
    // given
    const { artifactService, hashBrokerMock } = createArtifactServiceTests();

    const expected = new ArtifactValidationException(
      "Artifact validation error occurred, fix the errors and try again.",
      new NotFoundArtifactChecksumException(`No checksum is listed for ${FILE}.`),
    );

    // when
    const actualException = await caught(
      artifactService.verifyArtifact({ artifactPath: "/tmp/e.tgz", fileName: FILE, checksumsText: `${DIGEST}  other.tgz` }),
    );

    // then
    expectSameExceptionAs(actualException, expected);
    expect(hashBrokerMock.sha256OfFile).not.toHaveBeenCalled();
  });

  it("ShouldThrowValidationExceptionIfCheckIsInvalidAsync", async () => {
    // given
    const { artifactService } = createArtifactServiceTests();
    const invalid = new InvalidArtifactCheckException("Invalid artifact check. Please correct the errors and try again.");
    invalid.upsertDataList("ArtifactPath", "Text is required");
    invalid.upsertDataList("FileName", "Text is required");
    invalid.upsertDataList("ChecksumsText", "Give either the checksum list or the expected digest");
    invalid.upsertDataList("ExpectedSha256", "Value must be 64 hexadecimal characters");

    const expected = new ArtifactValidationException("Artifact validation error occurred, fix the errors and try again.", invalid);

    // when
    const actualException = await caught(
      artifactService.verifyArtifact({ artifactPath: "", fileName: " ", checksumsText: "x", expectedSha256: "zz" } as ArtifactCheck),
    );

    // then
    expectSameExceptionAs(actualException, expected);
  });

  it("ShouldThrowDependencyExceptionIfFileCannotBeReadAsync", async () => {
    // given
    const { artifactService, hashBrokerMock, loggingBrokerMock } = createArtifactServiceTests();
    const readError = Object.assign(new Error("ENOENT: no such file"), { code: "ENOENT" });
    hashBrokerMock.sha256OfFile.mockRejectedValueOnce(readError);

    const expected = new ArtifactDependencyException(
      "Artifact dependency error occurred, contact support.",
      new FailedArtifactDependencyException("Failed artifact dependency error occurred, contact support.", readError),
    );

    // when
    const actualException = await caught(artifactService.verifyArtifact({ artifactPath: "/x", fileName: FILE, expectedSha256: DIGEST }));

    // then
    expectSameExceptionAs(actualException, expected);
    expectSameExceptionAs(loggingBrokerMock.logCritical.mock.calls[0]?.[0], expected);
  });
});
