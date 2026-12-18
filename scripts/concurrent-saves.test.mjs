import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

// Exercise the helpers actually shipped in each browser entry point.
for (const path of ["docs/index.html", "github-pages/index.html", "worker/index.js"]) {
  test(path + " queues operations and rebuilds them after a conflict", async () => {
    const source = await readFile(new URL("../" + path, import.meta.url), "utf8");
    const start = source.indexOf("let pendingSave=");
    const end = source.indexOf("async function persist(", start);
    assert.ok(start >= 0 && end > start);
    let state = { explorers: [{ id: "a", money: 100, name: "A", _version: 1 }] };
    let attempts = 0;
    const fetch = async (_url, init) => {
      if (!init.method) return Response.json(state);
      const body = JSON.parse(init.body);
      if (++attempts === 1) {
        state.explorers[0] = { ...state.explorers[0], name: "B", _version: 2 };
        return new Response(null, { status: 409 });
      }
      const [actor] = body.explorers;
      assert.equal(actor._version, state.explorers[0]._version);
      state = { explorers: [{ ...actor, _version: actor._version + 1 }] };
      return Response.json({ state });
    };
    const helpers = vm.runInNewContext(source.slice(start, end) +
      "\n;({queuedSave,rebaseEdits,changedRows})", { fetch, setTimeout, API_BASE: "" });
    const base = structuredClone(state);
    const charge = amount => helpers.queuedSave(latest => {
      const [actor] = latest.explorers;
      if (actor.money < amount) throw Error("insufficient funds");
      return { explorers: [{ ...actor, money: actor.money - amount }] };
    });
    const first = charge(40);
    const second = charge(70);
    const third = charge(25);
    await first;
    await assert.rejects(second, /insufficient funds/);
    await third;
    assert.equal(attempts, 3);
    assert.equal(state.explorers[0].money, 35);
    assert.equal(state.explorers[0].name, "B");

    const draft = structuredClone(base);
    draft.explorers[0].notes = "次回の描写";
    const patch = helpers.changedRows(base, draft);
    const [merged] = helpers.rebaseEdits(base, patch, state).explorers;
    assert.equal(merged.name, "B");
    assert.equal(merged.money, 35);
    assert.equal(merged.notes, "次回の描写");
    draft.explorers[0].money = 50;
    assert.throws(() => helpers.rebaseEdits(base, helpers.changedRows(base, draft), state), /同じ項目/);
  });
}
