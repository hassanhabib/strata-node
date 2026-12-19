import type { ArtifactCheck } from "../../../models/foundations/artifacts/ArtifactCheck.js";
import { NullArtifactCheckException } from "../../../models/foundations/artifacts/exceptions/NullArtifactCheckException.js";

export function validateArtifactCheckIsNotNull(artifactCheck: ArtifactCheck | null | undefined): asserts artifactCheck is ArtifactCheck {
  if (artifactCheck === null || artifactCheck === undefined) {
    throw new NullArtifactCheckException("Artifact check is null.");
  }
}
