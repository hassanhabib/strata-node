// The clock: a monotonic reading in milliseconds, and a wait that never keeps the process alive.
export interface TimeBroker {
  retrieveCurrentMilliseconds(): number;
  delay(milliseconds: number): Promise<void>;
}
