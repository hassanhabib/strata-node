import type { EngineStart } from "../../../models/foundations/engines/EngineStart.js";
import { NullEngineStartProcessingException } from "../../../models/processings/engines/exceptions/NullEngineStartProcessingException.js";

export function validateEngineStartIsNotNull(engineStart: EngineStart | null | undefined): asserts engineStart is EngineStart {
  if (engineStart === null || engineStart === undefined) {
    throw new NullEngineStartProcessingException("Engine start is null.");
  }
}
