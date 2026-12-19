// An archive whose bytes match its listed digest.
export interface ArtifactVerification {
  readonly artifactPath: string;
  readonly fileName: string;
  readonly sha256: string;
}
