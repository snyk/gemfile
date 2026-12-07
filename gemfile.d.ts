export interface InterpretOptions {
  /**
   * Receives the warning written when the input does not look like a
   * Gemfile.lock. Defaults to console.warn.
   */
  warn?: (message: string) => void;
}

export interface GemfileMeta {
  bundledWith?: string;
  rubyVersion?: string;
  platforms?: { [platform: string]: object };
  dependencies?: { [name: string]: { [key: string]: unknown } };
  specs: { [name: string]: { [key: string]: unknown } };
}

export interface GemDepTree {
  name: string;
  version: string;
  dependencies: GemDepTreeMap;
}

export interface GemDepTreeMap {
  [name: string]: GemDepTree;
}

/** Error thrown by gemfileLockToDependencies on a dependency cycle. */
export interface CyclicDependencyError extends Error {
  code: 422;
  meta: { dep: string; chain: string[] };
}

export function interpret(
  string: string,
  extractMeta: true,
  options?: InterpretOptions,
): GemfileMeta;
export function interpret(
  string: string,
  extractMeta?: boolean,
  options?: InterpretOptions,
): { [key: string]: any };

export function parse(
  path?: string,
  extractMeta?: boolean,
  options?: InterpretOptions,
): Promise<any>;

export function parseSync(
  path?: string,
  extractMeta?: boolean,
  options?: InterpretOptions,
): any;

/**
 * Converts Gemfile.lock contents into a nested dependency tree keyed by gem
 * name. Gems missing from specs (for example bundler) are skipped, a `!`
 * suffix on git dependencies is stripped, and a gem reached through several
 * paths shares one subtree object. Throws a CyclicDependencyError on cycles.
 */
export function gemfileLockToDependencies(
  fileContents: string,
  options?: InterpretOptions,
): GemDepTreeMap;
