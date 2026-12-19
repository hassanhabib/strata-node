import type { HashBroker } from "../../../brokers/hashes/HashBroker.js";
import type { LoggingBroker } from "../../../brokers/loggings/LoggingBroker.js";
import type { ArtifactCheck } from "../../../models/foundations/artifacts/ArtifactCheck.js";
import type { ArtifactVerification } from "../../../models/foundations/artifacts/ArtifactVerification.js";

// The artifact foundation: an engine archive is used only once its bytes match the digest its
// release lists (SHA256SUMS.txt) or the digest the host keeps in its own manifest.
export class ArtifactService {
  private readonly hashBroker: HashBroker;
  private readonly loggingBroker: LoggingBroker;

  public constructor(hashBroker: HashBroker, loggingBroker: LoggingBroker) {
    this.hashBroker = hashBroker;
    this.loggingBroker = loggingBroker;
  }

  public verifyArtifact(artifactCheck: ArtifactCheck): Promise<ArtifactVerification> {
    return (async () => {
      const actualSha256 = await this.hashBroker.calculateFileSha256(artifactCheck.artifactPath);

      return { artifactPath: artifactCheck.artifactPath, fileName: artifactCheck.fileName, sha256: actualSha256 };
    })();
  }
}
