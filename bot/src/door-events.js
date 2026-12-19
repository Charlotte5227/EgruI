// Register once. Operator edits, including deleting either template, survive restarts.
export function seedDoorEvents(state) {
  const marker = "door-band-events-v1";
  state.operatorSettings ||= [];
  if (state.operatorSettings.some(x=>x.id===marker)) return {changed:false};
  const at = new Date().toISOString();
  const shared = {trigger:"optional",frequency:"every",normalChance:0,reward:"none",bodyMode:"none",warp:"none",death:"none"};
  const entries = [
    { id:"door-band-loose-change", title:"小銭の渡し板", priceGuidance:"最安の扉限定",
      description:"出口までの渡し板は傾き、下から硬貨の落ちる音がする。横には手すりと、荷物をまとめるひもがある。踏み出す前にどう渡るか選べる。",
      eventRules:{...shared,cheapChance:35,highChance:0,moneyDelta:0,failureLoss:50,
        clearCondition:"所持金をしまう、手すりを頼るなど、揺れに備えて渡る。実行可能な別の工夫も認める。",
        clearScene:"硬貨を落とさず向こう岸へ渡る。",failureScene:"無防備に駆けて渡し板が跳ね、最大50万円を落とす。所持金を超えて失わない。",
        skipScene:"渡ることをやめ、下の遠回りの通路を歩く。金品は失わない。"}},
    { id:"door-band-night-refund", title:"夜明け前の払戻窓口", priceGuidance:"最高の扉限定",
      description:"薄暗い待合室に『通行者への還付金 3,000万円』という札がある。手元のベルには『一度鳴らして受取をお申し出ください』と浮き文字が刻まれている。出口は開いている。",
      eventRules:{...shared,cheapChance:0,highChance:35,moneyDelta:3000,
        clearCondition:"ベルを鳴らすか窓口の注意を引いて、言葉・身振り・筆談などで受け取る意思を示す。",
        clearScene:"窓口が開き、還付金を受け取る。",skipScene:"窓口を通り過ぎる。還付金は受け取らない。"}}
  ];
  state.events ||= [];
  for (const row of entries) {
    if (!state.events.some(e=>e.id===row.id || (e.isEventTemplate && e.title===row.title)))
      state.events.push({...row,kind:"イベント",isEventTemplate:true,at,createdAt:at});
  }
  state.operatorSettings.push({id:marker,installedAt:at});
  return {changed:true};
}
