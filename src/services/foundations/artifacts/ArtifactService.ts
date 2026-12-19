import type { HashBroker } from "../../../brokers/hashes/HashBroker.js";
import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import type { ArtifactCheck } from "../../../models/foundations/artifacts/ArtifactCheck.js";
import type { ArtifactVerification } from "../../../models/foundations/artifacts/ArtifactVerification.js";
import { createTryCatch, type TryCatch } from "./ArtifactService.Exceptions.js";
import {
  validateArtifactCheck,
  validateArtifactCheckIsNotNull,
  validateChecksumMatches,
  validateChecksumIsListed,
} from "./ArtifactService.Validations.js";

// The artifact foundation: an engine archive is used only once its bytes match the digest its
// release lists (SHA256SUMS.txt) or the digest the host keeps in its own manifest.
export class ArtifactService {
  private readonly hashBroker: HashBroker;
  private readonly loggingBroker: LoggingBroker;
  private readonly tryCatch: TryCatch;

  public constructor(hashBroker: HashBroker, loggingBroker: LoggingBroker) {
    this.hashBroker = hashBroker;
    this.loggingBroker = loggingBroker;
    this.tryCatch = createTryCatch(this.loggingBroker);
  }

  public verifyArtifact(artifactCheck: ArtifactCheck): Promise<ArtifactVerification> {
    return this.tryCatch(async () => {
      validateArtifactCheckIsNotNull(artifactCheck);
      validateArtifactCheck(artifactCheck);
      const expectedSha256 =
        artifactCheck.expectedSha256 !== undefined
          ? artifactCheck.expectedSha256.toLowerCase()
          : findListedSha256(artifactCheck.checksumsText ?? "", artifactCheck.fileName);

      validateChecksumIsListed(expectedSha256, artifactCheck.fileName);
      const actualSha256 = await this.hashBroker.calculateFileSha256(artifactCheck.artifactPath);
      validateChecksumMatches(actualSha256, expectedSha256, artifactCheck.fileName);

      return { artifactPath: artifactCheck.artifactPath, fileName: artifactCheck.fileName, sha256: actualSha256 };
    });
  }
}

// One digest per line, as sha256sum writes it: "<hex>  <name>", or "<hex> *<name>" in binary mode.
function findListedSha256(checksumsText: string, fileName: string): string | undefined {
  for (const line of checksumsText.split(/\r?\n/)) {
    const match = /^([0-9a-fA-F]{64}) [ *](.+)$/.exec(line.trim());

    if (match !== null && match[2] === fileName) {
      return (match[1] as string).toLowerCase();
    }
  }

  return undefined;
}
