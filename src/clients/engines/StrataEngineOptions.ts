import type { LoggingBroker } from "../../brokers/loggings/LoggingBroker.js";
import type { ProcessBroker } from "../../brokers/processes/ProcessBroker.js";
import type { TimeBroker } from "../../brokers/times/TimeBroker.js";
import type { EngineStart } from "../../models/foundations/engines/EngineStart.js";

// How a StrataEngine is started. The brokers are optional seams: a host that wants to log, or a
// test that wants to hold the clock still, passes its own.
export interface StrataEngineOptions extends EngineStart {
  readonly loggingBroker?: LoggingBroker;
  readonly processBroker?: ProcessBroker;
  readonly timeBroker?: TimeBroker;
}
