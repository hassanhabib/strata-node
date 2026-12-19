import { randomBytes, randomUUID } from "node:crypto";

import { describe, expect, it, vi, type Mock } from "vitest";

import type { ArtifactCheck } from "../../models/foundations/artifacts/ArtifactCheck.js";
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
});
