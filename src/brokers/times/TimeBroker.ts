// Time, as primitives: a clock a test can hold still.
export interface TimeBroker {
  nowMilliseconds(): number;
}
