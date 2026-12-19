import type { ArtifactCheck } from "../../../models/foundations/artifacts/ArtifactCheck.js";
import { ArtifactChecksumMismatchException } from "../../../models/foundations/artifacts/exceptions/ArtifactChecksumMismatchException.js";
import { InvalidArtifactCheckException } from "../../../models/foundations/artifacts/exceptions/InvalidArtifactCheckException.js";
import { NotFoundArtifactChecksumException } from "../../../models/foundations/artifacts/exceptions/NotFoundArtifactChecksumException.js";

const SHA256 = /^[0-9a-f]{64}$/;

export function validateArtifactCheck(check: ArtifactCheck | null | undefined): asserts check is ArtifactCheck {
  const invalidArtifactCheckException = new InvalidArtifactCheckException(
    "Invalid artifact check. Please correct the errors and try again.",
  );

  if (check === null || check === undefined) {
    invalidArtifactCheckException.upsertDataList("ArtifactCheck", "Artifact check is required");
    throw invalidArtifactCheckException;
  }

  if (typeof check.artifactPath !== "string" || check.artifactPath.trim().length === 0) {
    invalidArtifactCheckException.upsertDataList("ArtifactPath", "Text is required");
  }

  if (typeof check.fileName !== "string" || check.fileName.trim().length === 0) {
    invalidArtifactCheckException.upsertDataList("FileName", "Text is required");
  }

  const hasList = typeof check.checksumsText === "string" && check.checksumsText.trim().length > 0;
  const hasDigest = typeof check.expectedSha256 === "string";

  if (hasList === hasDigest) {
    invalidArtifactCheckException.upsertDataList("ChecksumsText", "Give either the checksum list or the expected digest");
  }

  if (hasDigest && !SHA256.test((check.expectedSha256 as string).toLowerCase())) {
    invalidArtifactCheckException.upsertDataList("ExpectedSha256", "Value must be 64 hexadecimal characters");
  }

  invalidArtifactCheckException.throwIfContainsErrors();
}

export function validateChecksumFound(expectedSha256: string | undefined, fileName: string): asserts expectedSha256 is string {
  if (expectedSha256 === undefined) {
    throw new NotFoundArtifactChecksumException(`No checksum is listed for ${fileName}.`);
  }
}

export function validateChecksumMatches(actualSha256: string, expectedSha256: string, fileName: string): void {
  if (actualSha256 !== expectedSha256) {
    const mismatch = new ArtifactChecksumMismatchException(`The checksum of ${fileName} does not match its listed digest.`);
    mismatch.upsertDataList("Expected", expectedSha256);
    mismatch.upsertDataList("Actual", actualSha256);
    throw mismatch;
  }
}

// One digest per line, as sha256sum writes it: "<hex>  <name>" or "<hex> *<name>" (binary mode).
export function findChecksum(checksumsText: string, fileName: string): string | undefined {
  for (const rawLine of checksumsText.split(/\r?\n/)) {
    const match = /^([0-9a-fA-F]{64}) [ *](.+)$/.exec(rawLine.trim());

    if (match !== null && match[2] === fileName) {
      return (match[1] as string).toLowerCase();
    }
  }

  return undefined;
}
