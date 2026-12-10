/** Input passed to a CLI plugin transform step. */
export interface CliPluginTransformInput {
  readonly path: string;
  readonly source: string;
  /**
   * Template attributes whose value is an event name, as the host CLI resolves them from `sinks`: `event`, plus
   * `data-track` with the openpanel preset. Left out by an older CLI, which means `event` only.
   */
  readonly eventAttributes?: readonly string[];
}

/** Virtual module produced from a source file (e.g. Astro component → `.astro.ts`). */
export interface CliPluginVirtualModule {
  readonly path: string;
  readonly content: string;
}

/**
 * Declarative sink: match `CallExpression` by callee identifier and read the
 * event name from a string-literal argument. The CLI converts this to its
 * internal sink detector.
 */
export interface CliPluginStaticCalleeSink {
  readonly id: string;
  readonly callee: string;
  readonly eventNameArgumentIndex: number;
}

export interface CliPluginTransformResult {
  readonly modules: readonly CliPluginVirtualModule[];
  /** Why the file was read only in part: the host CLI lists it and counts the scan as not clean. */
  readonly partial?: readonly string[];
}

/** Contract for `@eventra_dev/cli-plugin-astro` and compatible CLI plugins. */
export interface CliPluginAstro {
  readonly id: string;
  readonly version: string;
  readonly includeGlobs: readonly string[];
  readonly staticSinks?: readonly CliPluginStaticCalleeSink[];
  match(path: string): boolean;
  transform(input: CliPluginTransformInput): Promise<CliPluginTransformResult>;
}
