import { ArtifactClientDependencyException } from "../../models/clients/artifacts/exceptions/ArtifactClientDependencyException.js";
import { ArtifactClientServiceException } from "../../models/clients/artifacts/exceptions/ArtifactClientServiceException.js";
import { ArtifactClientValidationException } from "../../models/clients/artifacts/exceptions/ArtifactClientValidationException.js";
import type { ArtifactCheck } from "../../models/foundations/artifacts/ArtifactCheck.js";
import type { ArtifactVerification } from "../../models/foundations/artifacts/ArtifactVerification.js";
import { ArtifactDependencyException } from "../../models/foundations/artifacts/exceptions/ArtifactDependencyException.js";
import { ArtifactDependencyValidationException } from "../../models/foundations/artifacts/exceptions/ArtifactDependencyValidationException.js";
import { ArtifactServiceException } from "../../models/foundations/artifacts/exceptions/ArtifactServiceException.js";
import { ArtifactValidationException } from "../../models/foundations/artifacts/exceptions/ArtifactValidationException.js";
import type { ArtifactService } from "../../services/foundations/artifacts/ArtifactService.js";

// The artifacts client: checks a downloaded engine archive before a host unpacks or runs it.
export class ArtifactsClient {
  private readonly artifactService: ArtifactService;

  public constructor(artifactService: ArtifactService) {
    this.artifactService = artifactService;
  }

  public async verifyArtifact(artifactCheck: ArtifactCheck): Promise<ArtifactVerification> {
    try {
      return await this.artifactService.verifyArtifact(artifactCheck);
    } catch (error: unknown) {
      throw toClientException(error);
    }
  }
}

function toClientException(error: unknown): unknown {
  if (error instanceof ArtifactValidationException || error instanceof ArtifactDependencyValidationException) {
    return new ArtifactClientValidationException("Artifact client validation error occurred, fix the errors and try again.", error.innerError);
  }

  if (error instanceof ArtifactDependencyException || error instanceof ArtifactServiceException) {
    return new ArtifactClientDependencyException("Artifact client dependency error occurred, contact support.", error.innerError);
  }

  return new ArtifactClientServiceException(
    "Artifact client service error occurred, contact support.",
    error instanceof Error ? error : new Error(String(error)),
  );
}
