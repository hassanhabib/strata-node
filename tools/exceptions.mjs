// Writes the exception classes of one family. node tools/exceptions.mjs <dir> <kind:name>...
// kinds: leaf (a rule broken, carries data), wrap (a category, carries an inner error).
import { writeFileSync } from "node:fs";
const [dir, ...specs] = process.argv.slice(2);
for (const spec of specs) {
  const [kind, name] = spec.split(":");
  const body = kind === "leaf" ? `export class ${name} extends Error {
  public readonly data: Map<string, string[]> = new Map();

  public constructor(message: string) {
    super(message);
    this.name = "${name}";
  }

  public upsertDataList(key: string, value: string): void {
    const values = this.data.get(key);

    if (values === undefined) {
      this.data.set(key, [value]);
    } else {
      values.push(value);
    }
  }

  public throwIfContainsErrors(): void {
    if (this.data.size > 0) {
      throw this;
    }
  }
}
` : `export class ${name} extends Error {
  public readonly data: Map<string, string[]>;
  public readonly innerError: Error;

  public constructor(message: string, innerError: Error) {
    super(message, { cause: innerError });
    this.name = "${name}";
    this.innerError = innerError;
    this.data = "data" in innerError && innerError.data instanceof Map ? innerError.data : new Map();
  }
}
`;
  writeFileSync(`${dir}/${name}.ts`, body);
}
