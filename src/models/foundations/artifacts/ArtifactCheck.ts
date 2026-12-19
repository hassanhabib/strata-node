// A downloaded engine archive to check: the file, the name it is listed under in the release's
// SHA256SUMS.txt, and that list (as its text). A host that keeps its own manifest passes the
// expected digest instead.
export interface ArtifactCheck {
  readonly artifactPath: string;
  readonly fileName: string;
  readonly checksumsText?: string;
  readonly expectedSha256?: string;
}
