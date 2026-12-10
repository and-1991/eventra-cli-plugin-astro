import { describe, expect, it } from "vitest";

import { parseAstroSfc } from "../src/parse-astro-sfc";
import { transformAstroSfc } from "../src/transform";

const SFC = `---
const name = "op.bound";
---
<button data-track="op.literal" /><i data-track={name} /><b event="ev" />`;

describe("event attributes named by the host CLI", () => {
  it("reads only `event` when none are named (an older CLI)", async () => {
    expect((await parseAstroSfc(SFC)).templateEvents.map((e) => [e.kind, e.value])).toEqual([["literal", "ev"]]);
  });

  it("reads every named attribute, literal and bound", async () => {
    expect((await parseAstroSfc(SFC, ["event", "data-track"])).templateEvents.map((e) => [e.kind, e.value])).toEqual([
      ["literal", "op.literal"],
      ["dynamic", "name"],
      ["literal", "ev"],
    ]);
  });

  it("takes them from the transform input", async () => {
    const { modules } = await transformAstroSfc({ path: "/p/A.astro", source: SFC, eventAttributes: ["event", "data-track"] });
    expect(modules[0]!.content).toContain(`"op.literal"`);
  });
});
