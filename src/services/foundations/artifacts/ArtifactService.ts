import type { HashBroker } from "../../../brokers/hashes/HashBroker.js";
import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import type { ArtifactCheck } from "../../../models/foundations/artifacts/ArtifactCheck.js";
import type { ArtifactVerification } from "../../../models/foundations/artifacts/ArtifactVerification.js";
import { createTryCatch, type TryCatch } from "./ArtifactService.Exceptions.js";
import {
  findChecksum,
  validateArtifactCheck,
  validateChecksumFound,
  validateChecksumMatches,
} from "./ArtifactService.Validations.js";

// The artifact foundation: an engine archive is only used once its bytes match the digest its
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

  public verifyArtifact(check: ArtifactCheck): Promise<ArtifactVerification> {
    return this.tryCatch(async () => {
      validateArtifactCheck(check);

      const expectedSha256 =
        check.expectedSha256 !== undefined
          ? check.expectedSha256.toLowerCase()
          : findChecksum(check.checksumsText as string, check.fileName);

      validateChecksumFound(expectedSha256, check.fileName);
      const actualSha256 = await this.hashBroker.sha256OfFile(check.artifactPath);
      validateChecksumMatches(actualSha256, expectedSha256, check.fileName);

      return { artifactPath: check.artifactPath, fileName: check.fileName, sha256: actualSha256 };
    });
  }
}
