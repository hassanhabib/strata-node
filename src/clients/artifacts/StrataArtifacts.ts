import { SilentLoggingBroker } from "../../brokers/loggings/SilentLoggingBroker.js";
import type { LoggingBroker } from "../../brokers/loggings/LoggingBroker.js";
import { NodeHashBroker } from "../../brokers/hashes/NodeHashBroker.js";
import type { HashBroker } from "../../brokers/hashes/HashBroker.js";
import type { ArtifactCheck } from "../../models/foundations/artifacts/ArtifactCheck.js";
import type { ArtifactVerification } from "../../models/foundations/artifacts/ArtifactVerification.js";
import { ArtifactService } from "../../services/foundations/artifacts/ArtifactService.js";

// Checks a downloaded engine archive before it is unpacked or run.
export async function verifyEngineArtifact(
  check: ArtifactCheck,
  brokers: { readonly hashBroker?: HashBroker; readonly loggingBroker?: LoggingBroker } = {},
): Promise<ArtifactVerification> {
  const artifactService = new ArtifactService(
    brokers.hashBroker ?? new NodeHashBroker(),
    brokers.loggingBroker ?? new SilentLoggingBroker(),
  );

  return await artifactService.verifyArtifact(check);
}
