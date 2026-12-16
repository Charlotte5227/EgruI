import { test } from "node:test";
import assert from "node:assert/strict";
import { nextDoorPrice } from "../src/door-prices.js";
import { handleCommand, handleModal } from "../src/commands.js";
import { keeperPrompt, personality } from "../src/story.js";

test("door bands exclude gaps and change exactly at 25 and 75", () => {
  for (const depth of [0, 1, 24, 25, 26, 74, 75, 76, 100, 10000]) {
    const bands = new Set();
    for (let n = 0; n < 1000; n++) {
      for (const sample of [0, 0.999999999]) {
        const draws = [n / 1000, sample];
        const price = nextDoorPrice(depth, () => draws.shift());
        if (price >= 50 && price <= 200) bands.add("cheap");
        else if (price >= 500 && price <= 1000) bands.add("middle");
        else { assert.ok(price >= 2000 && price <= 20000); bands.add("high"); }
      }
    }
    assert.equal(bands.has("cheap"), depth < 25);
    assert.equal(bands.has("middle"), depth < 75);
    assert.ok(bands.has("high"));
  }
  const highAt = (d, q) => { const draws = [0.999999, q]; return nextDoorPrice(d, () => draws.shift()); };
  for (const q of [0, 0.5, 0.999999]) {
    assert.ok(highAt(75,q) > highAt(25,q));
    assert.ok(highAt(10000,q) >= highAt(75,q));
  }
  assert.equal(highAt(0,0),2000);
  assert.equal(highAt(10000,0.999999),20000);
});

test("each help topic opens from the slash command and returns one private answer", async () => {
  const modal = await handleCommand({commandName:"help", showModal: x => x});
  const select = modal.components[0].component;
  assert.equal(select.type,3);
  const answers = new Set();
  for (const option of select.options) {
    const answer = await handleModal({ customId: modal.custom_id,
      fields:{getStringSelectValues:key=>{assert.equal(key,select.custom_id); return [option.value]}}, reply:x=>x });
    assert.equal(answer.flags,64);
    assert.ok(answer.content.startsWith("**"+option.label+"**"));
    answers.add(answer.content);
  }
  assert.equal(answers.size,7);
});

test("shopkeepers have varied generation prompts and keep authored personalities", () => {
  const prompts = Array.from({length:32}, (_, i)=>keeperPrompt("room-"+i));
  assert.ok(new Set(prompts).size > 20);
  assert.equal(prompts[0],keeperPrompt("room-0"));
  assert.equal(personality({id:"old",persona:"夢見がちな店主"}),"夢見がちな店主");
});
