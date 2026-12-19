import type { ArtifactCheck } from "../../../models/foundations/artifacts/ArtifactCheck.js";
import { InvalidArtifactCheckException } from "../../../models/foundations/artifacts/exceptions/InvalidArtifactCheckException.js";
import { MismatchArtifactChecksumException } from "../../../models/foundations/artifacts/exceptions/MismatchArtifactChecksumException.js";
import { NotFoundArtifactChecksumException } from "../../../models/foundations/artifacts/exceptions/NotFoundArtifactChecksumException.js";
import { NullArtifactCheckException } from "../../../models/foundations/artifacts/exceptions/NullArtifactCheckException.js";

interface ValidationRule {
  readonly condition: boolean;
  readonly message: string;
}

export function validateArtifactCheckIsNotNull(artifactCheck: ArtifactCheck | null | undefined): asserts artifactCheck is ArtifactCheck {
  if (artifactCheck === null || artifactCheck === undefined) {
    throw new NullArtifactCheckException("Artifact check is null.");
  }
}

export function validateArtifactCheck(artifactCheck: ArtifactCheck): void {
  const invalidArtifactCheckException = new InvalidArtifactCheckException(
    "Invalid artifact check. Please correct the errors and try again.",
  );

  const entries: ReadonlyArray<readonly [ValidationRule, string]> = [
    [isInvalidText(artifactCheck.artifactPath), "ArtifactPath"],
    [isInvalidText(artifactCheck.fileName), "FileName"],
    [isNotExactlyOneDigestSource(artifactCheck), "ChecksumsText"],
    [isInvalidSha256(artifactCheck.expectedSha256), "ExpectedSha256"],
  ];

  for (const [rule, parameter] of entries) {
    if (rule.condition) {
      invalidArtifactCheckException.upsertDataList(parameter, rule.message);
    }
  }

  invalidArtifactCheckException.throwIfContainsErrors();
}

export function validateChecksumIsListed(expectedSha256: string | undefined, fileName: string): asserts expectedSha256 is string {
  if (expectedSha256 === undefined) {
    const notFoundArtifactChecksumException = new NotFoundArtifactChecksumException(
      "Artifact checksum is not listed. Please correct the errors and try again.",
    );

    notFoundArtifactChecksumException.upsertDataList("FileName", `No checksum is listed for ${fileName}`);

    throw notFoundArtifactChecksumException;
  }
}

export function validateChecksumMatches(actualSha256: string, expectedSha256: string, fileName: string): void {
  if (actualSha256 !== expectedSha256) {
    const mismatchArtifactChecksumException = new MismatchArtifactChecksumException(
      "Artifact checksum does not match. Please correct the errors and try again.",
    );

    mismatchArtifactChecksumException.upsertDataList("Sha256", `The bytes of ${fileName} do not match its listed digest`);

    throw mismatchArtifactChecksumException;
  }
}

function isInvalidText(text: string): ValidationRule {
  return { condition: typeof text !== "string" || text.trim().length === 0, message: "Text is required" };
}

function isNotExactlyOneDigestSource(artifactCheck: ArtifactCheck): ValidationRule {
  const hasList = typeof artifactCheck.checksumsText === "string" && artifactCheck.checksumsText.trim().length > 0;
  const hasDigest = artifactCheck.expectedSha256 !== undefined;

  return { condition: hasList === hasDigest, message: "Give either the checksum list or the expected digest" };
}

function isInvalidSha256(expectedSha256: string | undefined): ValidationRule {
  return {
    condition: expectedSha256 !== undefined && !/^[0-9a-fA-F]{64}$/.test(String(expectedSha256)),
    message: "Value must be 64 hexadecimal characters",
  };
}
