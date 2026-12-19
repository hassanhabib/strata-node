import type { ArtifactCheck } from "../../models/foundations/artifacts/ArtifactCheck.js";
import type { ArtifactVerification } from "../../models/foundations/artifacts/ArtifactVerification.js";
import type { ArtifactService } from "../../services/foundations/artifacts/ArtifactService.js";

// The artifacts client: checks a downloaded engine archive before a host unpacks or runs it.
export class ArtifactsClient {
  private readonly artifactService: ArtifactService;

  public constructor(artifactService: ArtifactService) {
    this.artifactService = artifactService;
  }

  public async verifyArtifact(artifactCheck: ArtifactCheck): Promise<ArtifactVerification> {
      return await this.artifactService.verifyArtifact(artifactCheck);
  }
}
