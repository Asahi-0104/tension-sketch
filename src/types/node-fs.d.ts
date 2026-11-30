// The two file functions that one unit test uses (src/engine/__tests__/dataTable.test.ts).
// Jest runs in Node, where 'fs' exists. The app itself never reads files this way,
// so the full Node type package is not installed.

declare module 'fs' {
  export function existsSync(path: string): boolean;
  export function readFileSync(path: string, encoding: 'utf8'): string;
}
