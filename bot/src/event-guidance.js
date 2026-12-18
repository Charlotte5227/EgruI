import { eventClearRules } from "./event-sessions.js";

// Only the narrator receives this context. The success condition may contain the solution.
export function eventBrief(state, room) {
  const run = room.eventRun;
  if (!run) return null;
  const template = state.events?.find(e=>e.id===run.templateId && e.isEventTemplate && !e.archived && !e.voided);
  return {
    title: run.title || template?.title,
    premise: run.premise && run.premise!==run.title ? run.premise : template?.description || run.premise,
    scene: room.description,
    clearCondition: eventClearRules(state,run).clearCondition,
    recentTurns: (run.turns || []).slice(-4).map(({action,reply})=>({action,reply})),
  };
}

export const guidanceInstructions = [
  "イベント資料は状況判断に使う内部資料。探索者に分かる範囲で、goalに『誰が何に困っているか、今何を目指せばよいか』を平易な日本語で一文、exampleActionに『対象＋動作』の短い行動例を一つ書く。例はBotへの返信としてそのまま使える一人称の行動文にする。",
  "例えば紙の駅で乗客が渡れないなら、目的は『乗客が向こうのホームに渡れるようにする』、最初の一手は『紙のホームの縁を指でたどる』。この例の駅や動作を別のイベントに持ち込まない。『よく考えよう』『周囲を調べる』だけで終えない。",
  "現在の場面と直近に実行済みの行動を優先。足りない感覚や部位、未所持の道具に頼らず、実際に触れられる・聞けるなど可能な一手を選ぶ。持ち物や身体の秘密を他人に説明しない。道具を自動使用しない。",
  "見学や拾い物だけの場面に、謎や必須の作業を創作しない。立ち去れることが設定や現在の場面から分かる場合だけ、見送ってもよいと伝える。クリア条件の原文、正解の順番、暗証番号、報酬、失敗の結果は明かさない。行動例は一つの提案で、実行済みとして描かない。",
].join("\n");

export function formatEventGuidance(result) {
  const {goal,exampleAction} = result;
  if (typeof goal!=="string" || !goal.trim() || typeof exampleAction!=="string" || !exampleAction.trim())
    throw Error("イベントの目的と、探索者が試せる具体的な行動例を取得できませんでした。");
  return "今の目的　"+goal.trim().slice(0,180)+"\n例えば「"+exampleAction.trim().slice(0,160)+"」";
}

export function wantsEventGuidance(input) {
  const text = input.normalize("NFKC").replace(/[\s、,。!?]+/gu,"")
    .replace(/^(?:結局|今は?|ここで|ここから|次に|まず|(?:この)?イベント(?:では?|は|の|って|が))+/u,"");
  return [
    /^(?:何を?(?:すれば|したら)|どう(?:すれば|したら|すりゃ))(?:いい|良い|よい)(?:の|んだ|んですか|ですか|か|のか)?(?:分からない|わからない|わからん)?$/u,
    /^何を?試せそう(?:ですか)?$/u,
    /^ヒント(?:を?(?:お願い(?:します)?|ください|下さい|教えて|ちょうだい)|が欲しい)?$/u,
    /^(?:目的|目標|やること|手がかり)(?:は(?:何)?|を教えて(?:ください)?)$/u,
    /^(?:何を?言ってる(?:の)?か|意味が)(?:わからねぇ|わからん|わからない|分からない)$/u,
  ].some(pattern=>pattern.test(text));
}
