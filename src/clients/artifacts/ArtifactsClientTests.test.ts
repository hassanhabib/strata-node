import { randomBytes, randomUUID } from "node:crypto";

import { describe, expect, it, vi, type Mock } from "vitest";

import { ArtifactClientDependencyException } from "../../models/clients/artifacts/exceptions/ArtifactClientDependencyException.js";
import { ArtifactClientServiceException } from "../../models/clients/artifacts/exceptions/ArtifactClientServiceException.js";
import { ArtifactClientValidationException } from "../../models/clients/artifacts/exceptions/ArtifactClientValidationException.js";
import type { ArtifactCheck } from "../../models/foundations/artifacts/ArtifactCheck.js";
import { ArtifactDependencyException } from "../../models/foundations/artifacts/exceptions/ArtifactDependencyException.js";
import { ArtifactDependencyValidationException } from "../../models/foundations/artifacts/exceptions/ArtifactDependencyValidationException.js";
import { ArtifactServiceException } from "../../models/foundations/artifacts/exceptions/ArtifactServiceException.js";
import { ArtifactValidationException } from "../../models/foundations/artifacts/exceptions/ArtifactValidationException.js";
import type { ArtifactService } from "../../services/foundations/artifacts/ArtifactService.js";
import { ArtifactsClient } from "./ArtifactsClient.js";

function createArtifactsClientTests(): {
  verifyArtifactMock: Mock<ArtifactService["verifyArtifact"]>;
  artifactsClient: ArtifactsClient;
} {
  const verifyArtifactMock = vi.fn<ArtifactService["verifyArtifact"]>();
  const artifactsClient = new ArtifactsClient({ verifyArtifact: verifyArtifactMock } as unknown as ArtifactService);

  return { verifyArtifactMock, artifactsClient };
}

function createRandomArtifactCheck(): ArtifactCheck {
  return { artifactPath: `/${randomUUID()}/strata.tar.gz`, fileName: "strata.tar.gz", expectedSha256: randomBytes(32).toString("hex") };
}

// Same type, message and data, all the way down the inner errors.
function expectSameExceptionAs(actual: unknown, expected: Error): void {
  expect(actual).toBeInstanceOf(expected.constructor);
  const actualError = actual as Error & { data?: unknown; innerError?: unknown };
  const expectedError = expected as Error & { data?: unknown; innerError?: unknown };
  expect(actualError.message).toBe(expectedError.message);
  expect(actualError.data).toEqual(expectedError.data);

  if (expectedError.innerError instanceof Error) {
    expectSameExceptionAs(actualError.innerError, expectedError.innerError);
  }
}

describe("ArtifactsClient", () => {
  it("ShouldVerifyArtifact", async () => {
    // given
    const tests = createArtifactsClientTests();
    const inputArtifactCheck = createRandomArtifactCheck();

    const randomArtifactVerification = {
      artifactPath: inputArtifactCheck.artifactPath,
      fileName: inputArtifactCheck.fileName,
      sha256: inputArtifactCheck.expectedSha256 as string,
    };

    const expectedArtifactVerification = structuredClone(randomArtifactVerification);
    tests.verifyArtifactMock.mockResolvedValue(randomArtifactVerification);

    // when
    const actualArtifactVerification = await tests.artifactsClient.verifyArtifact(inputArtifactCheck);

    // then
    expect(actualArtifactVerification).toEqual(expectedArtifactVerification);
    expect(tests.verifyArtifactMock).toHaveBeenCalledTimes(1);
    expect(tests.verifyArtifactMock).toHaveBeenCalledWith(inputArtifactCheck);
  });

  it.each([
    (innerError: Error) => new ArtifactValidationException(randomUUID(), innerError),
    (innerError: Error) => new ArtifactDependencyValidationException(randomUUID(), innerError),
  ])("ShouldThrowClientValidationExceptionOnVerifyIfValidationErrorOccurs", async (createArtifactException) => {
    // given
    const tests = createArtifactsClientTests();
    const innerError = new Error(randomUUID());

    const expectedException = new ArtifactClientValidationException(
      "Artifact client validation error occurred, fix the errors and try again.",
      innerError,
    );

    tests.verifyArtifactMock.mockRejectedValue(createArtifactException(innerError));

    // when
    const verifyArtifactTask = tests.artifactsClient.verifyArtifact(createRandomArtifactCheck());

    // then
    const actualError = await verifyArtifactTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedException);
    expect(tests.verifyArtifactMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    (innerError: Error) => new ArtifactDependencyException(randomUUID(), innerError),
    (innerError: Error) => new ArtifactServiceException(randomUUID(), innerError),
  ])("ShouldThrowClientDependencyExceptionOnVerifyIfDependencyErrorOccurs", async (createArtifactException) => {
    // given
    const tests = createArtifactsClientTests();
    const innerError = new Error(randomUUID());
    const expectedException = new ArtifactClientDependencyException("Artifact client dependency error occurred, contact support.", innerError);
    tests.verifyArtifactMock.mockRejectedValue(createArtifactException(innerError));

    // when
    const verifyArtifactTask = tests.artifactsClient.verifyArtifact(createRandomArtifactCheck());

    // then
    const actualError = await verifyArtifactTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedException);
    expect(tests.verifyArtifactMock).toHaveBeenCalledTimes(1);
  });

  it("ShouldThrowClientServiceExceptionOnVerifyIfServiceErrorOccurs", async () => {
    // given
    const tests = createArtifactsClientTests();
    const serviceError = new Error(randomUUID());
    const expectedException = new ArtifactClientServiceException("Artifact client service error occurred, contact support.", serviceError);
    tests.verifyArtifactMock.mockRejectedValue(serviceError);

    // when
    const verifyArtifactTask = tests.artifactsClient.verifyArtifact(createRandomArtifactCheck());

    // then
    const actualError = await verifyArtifactTask.catch((error: unknown) => error);
    expectSameExceptionAs(actualError, expectedException);
    expect(tests.verifyArtifactMock).toHaveBeenCalledTimes(1);
  });
});
