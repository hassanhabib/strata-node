// strata-node: the Strata MoE inference engine from Node.js. This module is the package's only
// entry point; nothing under src/ is reachable except through it.
export { StrataClient, type StrataClientOptions } from "./clients/StrataClient.js";
export type { EnginesClient } from "./clients/engines/EnginesClient.js";
export type { ArtifactsClient } from "./clients/artifacts/ArtifactsClient.js";
export type { Logger } from "./models/brokers/loggings/Logger.js";
export { STRATA_NODE_VERSION, STRATA_UPSTREAM_COMMIT, STRATA_UPSTREAM_TAG } from "./Version.js";

export type { EngineStart } from "./models/foundations/engines/EngineStart.js";
export type { GenerationRequest } from "./models/foundations/engines/GenerationRequest.js";
export type { SamplingOptions } from "./models/foundations/engines/SamplingOptions.js";
export type { GenerationOutcome } from "./models/foundations/engines/GenerationOutcome.js";
export type { EngineReady } from "./models/processings/engines/EngineReady.js";
export type { EngineQuit } from "./models/processings/engines/EngineQuit.js";
export type { GenerationOptions } from "./models/processings/engines/GenerationOptions.js";
export type { GenerationResult } from "./models/processings/engines/GenerationResult.js";
export type { ArtifactCheck } from "./models/foundations/artifacts/ArtifactCheck.js";
export type { ArtifactVerification } from "./models/foundations/artifacts/ArtifactVerification.js";

export { EngineClientValidationException } from "./models/clients/engines/exceptions/EngineClientValidationException.js";
export { EngineClientDependencyException } from "./models/clients/engines/exceptions/EngineClientDependencyException.js";
export { EngineClientServiceException } from "./models/clients/engines/exceptions/EngineClientServiceException.js";
export { ArtifactClientValidationException } from "./models/clients/artifacts/exceptions/ArtifactClientValidationException.js";
export { ArtifactClientDependencyException } from "./models/clients/artifacts/exceptions/ArtifactClientDependencyException.js";
export { ArtifactClientServiceException } from "./models/clients/artifacts/exceptions/ArtifactClientServiceException.js";

// What a client exception's innerError can be when the engine itself is the cause.
export { NotReadyEngineProcessingException } from "./models/processings/engines/exceptions/NotReadyEngineProcessingException.js";
export { RefusedGenerationProcessingException } from "./models/processings/engines/exceptions/RefusedGenerationProcessingException.js";
export { FatalEngineProcessingException } from "./models/processings/engines/exceptions/FatalEngineProcessingException.js";
export { EndedEngineProcessingException } from "./models/processings/engines/exceptions/EndedEngineProcessingException.js";
export { SilentEngineProcessingException } from "./models/processings/engines/exceptions/SilentEngineProcessingException.js";
export { UnendedEngineProcessingException } from "./models/processings/engines/exceptions/UnendedEngineProcessingException.js";
