import type { EngineStart } from "../../../models/foundations/engines/EngineStart.js";
import { NullEngineStartException } from "../../../models/foundations/engines/exceptions/NullEngineStartException.js";

export function validateEngineStartIsNotNull(engineStart: EngineStart | null | undefined): asserts engineStart is EngineStart {
  if (engineStart === null || engineStart === undefined) {
    throw new NullEngineStartException("Engine start is null.");
  }
}
