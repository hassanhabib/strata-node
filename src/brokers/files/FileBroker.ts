// The file system, as primitives.
export interface FileBroker {
  readFile(path: string): Promise<string>;

  // False when the path is not there. Absence is an answer, not a fault.
  fileExists(path: string): Promise<boolean>;
}
