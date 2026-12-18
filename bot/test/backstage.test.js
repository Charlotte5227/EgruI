import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { matchesEvent } from "../src/event-rules.js";
import { enterRouteEvent, settleEventTurn } from "../src/event-sessions.js";

const catalog = JSON.parse(readFileSync(new URL("../content/backstage.json",import.meta.url),"utf8"));

for (const template of catalog.events) {
  test(template.title+" grants its listed rewards only on success",()=>{
    for (const outcome of ["success","failure","skipped"]) {
      const actor={id:"actor",status:"探索中",money:20,locationId:"src",arrivalId:"arrival"};
      const source={id:"src",depth:5}, destination={id:"dst",depth:6};
      const state={events:structuredClone(catalog.events),items:structuredClone(catalog.items),
        rooms:[source,destination],explorers:[actor],operatorSettings:[{id:"event-frequency",percent:100}]};
      const rules=template.eventRules;
      for (const name of (rules.hasItems || "").split("、").filter(Boolean)) {
        assert.equal(matchesEvent(state,actor,6,100,template),false);
        state.items.push({name,id:"clue-"+name,ownerId:actor.id,location:"explorer"});
      }
      const room=enterRouteEvent(state,{source,destination,doorNumber:1,actor,price:100,actionId:"enter",
        door:{routeEvent:{templateId:template.id,destinationId:destination.id}}});
      assert.ok(room);
      actor.locationId=room.id;
      const result=settleEventTurn(state,actor,room,{outcome,reply:"決着",evidence:rules.clearCondition,effects:{}},
        {explorer:actor,room,id:"finish",text:"行動",scope:"room",user:{id:"u"}},
        {baseItems:[],refreshPrices:()=>false});
      assert.equal(result.changed,true);
      assert.equal(actor.locationId,"dst");
      assert.equal(actor.money,20+(outcome==="success"?rules.moneyDelta:0));
      const rewards=state.items.filter(i=>i.sourceEventId && i.ownerId===actor.id);
      const names=(outcome==="success"?rules.rewardIds || []:[]).map(id=>catalog.items.find(i=>i.id===id).name);
      assert.deepEqual(rewards.map(i=>i.name).sort(),names.sort());
      assert.ok(state.items.filter(i=>i.id.startsWith("clue-")).every(i=>i.ownerId===actor.id && !i.archived));
    }
  });
}
