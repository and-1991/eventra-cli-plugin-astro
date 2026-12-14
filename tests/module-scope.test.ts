import ts from "typescript";
import { describe, expect, it } from "vitest";

import { buildScriptModule, parseAstroSfc } from "../src/parse-astro-sfc";

// Two components whose script has no `import` or `export` and declares the same top-level name: the virtual
// modules used to be global scripts, so the second template's `e` was the first one's and its event was lost
// (docs/TODO-NEXT.md, fixed for CLI 2.9.0). Every virtual module is now a module of its own.

/** Compiles the virtual modules together, as the CLI does, and returns what `e` in each template call refers to. */
function templateNameValues(modules: Record<string, string>, callee: string): Record<string, string | undefined> {
  const options: ts.CompilerOptions = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, noEmit: true, allowJs: true };
  const host = ts.createCompilerHost(options);
  const read = host.getSourceFile.bind(host);
  host.getSourceFile = (name, version) =>
    name in modules ? ts.createSourceFile(name, modules[name], version, true) : read(name, version);
  host.fileExists = (name) => name in modules || ts.sys.fileExists(name);
  const program = ts.createProgram(Object.keys(modules), options, host);
  const checker = program.getTypeChecker();
  const result: Record<string, string | undefined> = {};
  for (const name of Object.keys(modules)) {
    const source = program.getSourceFile(name)!;
    expect(ts.isExternalModule(source), `${name} is a module`).toBe(true);
    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node) && node.expression.getText(source) === callee && node.arguments[0] && ts.isIdentifier(node.arguments[0])) {
        const declaration = checker.getSymbolAtLocation(node.arguments[0])?.valueDeclaration;
        result[name] = declaration && ts.isVariableDeclaration(declaration) ? declaration.initializer?.getText(source) : undefined;
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return result;
}

const CALLEE = "__eventra_astro_template_event__";
const build = async (file: string, source: string) => buildScriptModule(await parseAstroSfc(source), file);

describe("each .astro file is a module of its own", () => {
  it("reads each template's own name", async () => {
    const sfc = (v: string) => `---\nconst e = "${v}";\n---\n<button event={e}>x</button>`;
    const values = templateNameValues(
      { "/p/A.astro.ts": await build("/p/A.astro", sfc("astro_a")), "/p/B.astro.ts": await build("/p/B.astro", sfc("astro_b")) },
      CALLEE,
    );
    expect(values).toEqual({ "/p/A.astro.ts": '"astro_a"', "/p/B.astro.ts": '"astro_b"' });
  });

  it("is a module with only a frontmatter, with an import already, and when the component reads Astro.props", async () => {
    for (const source of [`---\nconst e = 1;\n---\n<p>x</p>`, `---\nimport x from "./x";\nconst e = x;\n---\n<button event={e}>x</button>`, `---\nconst { e } = Astro.props;\n---\n<button event={e}>x</button>`]) {
      expect(ts.isExternalModule(ts.createSourceFile("/p/C.astro.ts", await build("/p/C.astro", source), ts.ScriptTarget.ES2022, true))).toBe(true);
    }
  });
});
