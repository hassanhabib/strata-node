// strata-node: the Strata MoE inference engine from Node.js. This module is the package's only
// entry point.

export { STRATA_NODE_VERSION, STRATA_UPSTREAM_COMMIT, STRATA_UPSTREAM_TAG } from "./Version.js";

// Clients
export { StrataEngine } from "./clients/engines/StrataEngine.js";
export type { StrataEngineOptions } from "./clients/engines/StrataEngineOptions.js";
export type { GenerationResult, GenerationStream } from "./clients/engines/GenerationStream.js";
export { verifyEngineArtifact } from "./clients/artifacts/StrataArtifacts.js";

// Models
export type { EngineStart } from "./models/foundations/engines/EngineStart.js";
export { DEFAULT_READINESS_CEILING_MILLISECONDS, DEFAULT_READINESS_WINDOW_MILLISECONDS } from "./models/foundations/engines/EngineStart.js";
export type { EngineReady } from "./models/foundations/engines/EngineReady.js";
export type { EngineQuit } from "./models/foundations/engines/EngineQuit.js";
export type { EngineEvent } from "./models/foundations/engines/EngineEvent.js";
export type { GenerationRequest } from "./models/foundations/engines/GenerationRequest.js";
export type { GenerationOutcome } from "./models/foundations/engines/GenerationOutcome.js";
export type { SamplingOptions } from "./models/foundations/engines/SamplingOptions.js";
export type { GenerationOptions } from "./models/orchestrations/generations/GenerationOptions.js";
export { DEFAULT_SILENCE_LIMIT_MILLISECONDS } from "./models/orchestrations/generations/GenerationOptions.js";
export type { ArtifactCheck } from "./models/foundations/artifacts/ArtifactCheck.js";
export type { ArtifactVerification } from "./models/foundations/artifacts/ArtifactVerification.js";

// Brokers (the seams a host may replace)
export type { LoggingBroker } from "./brokers/loggings/LoggingBroker.js";
export { ConsoleLoggingBroker } from "./brokers/loggings/ConsoleLoggingBroker.js";
export { SilentLoggingBroker } from "./brokers/loggings/SilentLoggingBroker.js";
export type { ProcessBroker } from "./brokers/processes/ProcessBroker.js";
export { NodeProcessBroker } from "./brokers/processes/NodeProcessBroker.js";
export type { TimeBroker } from "./brokers/times/TimeBroker.js";
export type { HashBroker } from "./brokers/hashes/HashBroker.js";

// Protocol (for hosts that drive the engine themselves)
export { formatGenerationLine, parseEngineLine, FATAL_ERROR_PREFIXES } from "./services/foundations/engines/EngineService.Protocol.js";

// Exceptions a caller may catch
export { GenerationOrchestrationDependencyValidationException } from "./models/orchestrations/generations/exceptions/GenerationOrchestrationDependencyValidationException.js";
export { GenerationOrchestrationDependencyException } from "./models/orchestrations/generations/exceptions/GenerationOrchestrationDependencyException.js";
export { GenerationOrchestrationServiceException } from "./models/orchestrations/generations/exceptions/GenerationOrchestrationServiceException.js";
export { GenerationRefusedException } from "./models/orchestrations/generations/exceptions/GenerationRefusedException.js";
export { EngineEndedException } from "./models/orchestrations/generations/exceptions/EngineEndedException.js";
export { EngineSilentException } from "./models/orchestrations/generations/exceptions/EngineSilentException.js";
export { EngineFatalException } from "./models/orchestrations/generations/exceptions/EngineFatalException.js";
export { EngineNotReadyException } from "./models/foundations/engines/exceptions/EngineNotReadyException.js";
export { InvalidEngineStartException } from "./models/foundations/engines/exceptions/InvalidEngineStartException.js";
export { InvalidGenerationRequestException } from "./models/foundations/engines/exceptions/InvalidGenerationRequestException.js";
export { ArtifactValidationException } from "./models/foundations/artifacts/exceptions/ArtifactValidationException.js";
export { ArtifactDependencyException } from "./models/foundations/artifacts/exceptions/ArtifactDependencyException.js";
export { ArtifactServiceException } from "./models/foundations/artifacts/exceptions/ArtifactServiceException.js";
export { ArtifactChecksumMismatchException } from "./models/foundations/artifacts/exceptions/ArtifactChecksumMismatchException.js";
