import { describe, expect, it } from "vitest";

import type { ArtifactVerification } from "../../../models/foundations/artifacts/ArtifactVerification.js";
import {
  createArtifactServiceTests,
  createChecksumsText,
  createRandomSha256,
  createRandomString,
  verifyNoOtherCalls,
} from "./ArtifactServiceTests.js";

describe("ArtifactService.verifyArtifact", () => {
  it("ShouldVerifyArtifactAgainstChecksumList", async () => {
    // given
    const tests = createArtifactServiceTests();
    const randomFileName = `strata-${createRandomString()}.tar.gz`;
    const randomArtifactPath = `/${createRandomString()}/${randomFileName}`;
    const randomSha256 = createRandomSha256();

    const inputArtifactCheck = {
      artifactPath: randomArtifactPath,
      fileName: randomFileName,
      checksumsText: createChecksumsText(randomFileName, randomSha256),
    };

    const expectedArtifactVerification: ArtifactVerification = {
      artifactPath: randomArtifactPath,
      fileName: randomFileName,
      sha256: randomSha256,
    };

    tests.hashBrokerMock.calculateFileSha256.mockResolvedValue(randomSha256);

    // when
    const actualArtifactVerification = await tests.artifactService.verifyArtifact(inputArtifactCheck);

    // then
    expect(actualArtifactVerification).toEqual(expectedArtifactVerification);
    expect(tests.hashBrokerMock.calculateFileSha256).toHaveBeenCalledTimes(1);
    expect(tests.hashBrokerMock.calculateFileSha256).toHaveBeenCalledWith(randomArtifactPath);
    verifyNoOtherCalls(tests, [tests.hashBrokerMock.calculateFileSha256]);
  });

  it("ShouldVerifyArtifactAgainstExpectedDigest", async () => {
    // given
    const tests = createArtifactServiceTests();
    const randomFileName = `strata-${createRandomString()}.zip`;
    const randomArtifactPath = `/${createRandomString()}/${randomFileName}`;
    const randomSha256 = createRandomSha256();

    const inputArtifactCheck = {
      artifactPath: randomArtifactPath,
      fileName: randomFileName,
      expectedSha256: randomSha256.toUpperCase(),
    };

    const expectedArtifactVerification: ArtifactVerification = {
      artifactPath: randomArtifactPath,
      fileName: randomFileName,
      sha256: randomSha256,
    };

    tests.hashBrokerMock.calculateFileSha256.mockResolvedValue(randomSha256);

    // when
    const actualArtifactVerification = await tests.artifactService.verifyArtifact(inputArtifactCheck);

    // then
    expect(actualArtifactVerification).toEqual(expectedArtifactVerification);
    expect(tests.hashBrokerMock.calculateFileSha256).toHaveBeenCalledTimes(1);
    expect(tests.hashBrokerMock.calculateFileSha256).toHaveBeenCalledWith(randomArtifactPath);
    verifyNoOtherCalls(tests, [tests.hashBrokerMock.calculateFileSha256]);
  });
});
