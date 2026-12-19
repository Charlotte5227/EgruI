const html = String.raw`<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#111c1a"><title>エグルアイ運営室</title>
<style>
.lore{max-width:850px;overflow-wrap:anywhere}.lore form{border-radius:12px;padding:14px;background:#f5f8f4;margin:14px 0 22px;display:grid;gap:12px}.lore form button{justify-self:end}.lore-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:15px 0;border-top:1px solid #e6ece5;font-size:14px}.lore-row p{margin:8px 0;white-space:pre-wrap}.lore .card-head{margin-top:24px}.lore select{min-width:0}.lore label{min-width:0}#mobileNav{overflow-x:auto;justify-content:flex-start}#mobileNav button{flex:1 0 auto;min-width:63px;max-width:none;white-space:nowrap;padding:5px 7px}
#editForm [hidden]{display:none!important}#editForm .rule-box{border:1px solid #dce6de;border-radius:12px;padding:12px;background:#f7faf7;min-width:0}#editForm .rule-box summary{font-weight:700;font-size:14px;cursor:pointer;padding:4px}#editForm .rule-box summary+.form-grid{margin-top:12px}#eventRules,#eventRules *{min-width:0;overflow-wrap:anywhere}#eventRules .prize-list{max-height:200px;overflow:auto;background:white;border:1px solid #dce6de;border-radius:9px;padding:6px}#eventRules .check{display:flex;align-items:center;gap:10px;min-height:42px;padding:4px 8px}#eventRules .check:has(input:checked){background:#e0f2dc;border-radius:6px}#eventRules .check input{flex:0 0 18px}
:root{font-family:Inter,"Noto Sans JP","Yu Gothic UI",Meiryo,sans-serif;color:#172421;background:#f2f5f2;font-size:16px;font-synthesis:none}*{box-sizing:border-box}body{margin:0}button,input,select,textarea{font:inherit}button{cursor:pointer}.shell{min-height:100vh;display:grid;grid-template-columns:248px minmax(0,1fr)}aside{background:#12201d;color:#e9f0ed;padding:25px 16px;display:flex;flex-direction:column;gap:28px}.brand{display:flex;align-items:center;gap:12px;padding:0 8px}.brand-mark{width:40px;height:40px;border-radius:13px;background:#d3f477;color:#14211d;display:grid;place-items:center;font-weight:900;font-size:20px}.brand strong{display:block;font-size:16px;letter-spacing:.04em}.brand small{color:#93a49d;font-size:12px}.nav{display:grid;gap:5px}.nav button{display:flex;align-items:center;gap:12px;border:0;background:none;color:#aebcb6;padding:12px;border-radius:10px;text-align:left;font-size:14px}.nav button.active,.nav button:hover{color:white;background:#243631}.nav .ico{width:20px;text-align:center;font-size:16px}.aside-foot{margin-top:auto;border-top:1px solid #31413b;padding:16px 8px 0;color:#8fa099;font-size:12px;line-height:1.65}.work{min-width:0}.topbar{height:74px;background:#fff;border-bottom:1px solid #e2e9e3;display:flex;align-items:center;justify-content:space-between;padding:0 clamp(18px,4vw,52px);position:sticky;top:0;z-index:3}.crumb{font-size:13px;color:#74847d}.operator{display:flex;gap:9px;align-items:center;color:#5a6a63;font-size:13px}.avatar{width:31px;height:31px;border-radius:50%;background:#e7efdf;display:grid;place-items:center;color:#477047;font-weight:700}.content{padding:34px clamp(18px,4vw,52px) 80px;max-width:1480px;margin:auto}.heading{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;margin-bottom:26px}.eyebrow{color:#73827a;font-size:12px;letter-spacing:.12em;text-transform:uppercase;margin:0 0 8px}.heading h1{font-size:clamp(25px,3vw,34px);letter-spacing:-.035em;margin:0;color:#182522}.sub{color:#74817a;font-size:14px;margin:8px 0 0}.actions{display:flex;gap:9px;flex-wrap:wrap}.btn{border:1px solid #dce4dd;color:#31413a;background:white;padding:10px 15px;border-radius:9px;font-size:14px;font-weight:650}.btn:hover{background:#f7faf7}.btn.primary{background:#c9ed70;color:#15201b;border-color:#c9ed70}.btn.primary:hover{background:#b9df5e}.btn.danger{border-color:#efcdca;color:#a13930;background:#fff9f8}.btn.small{padding:7px 10px;font-size:12px}.grid{display:grid;gap:16px}.stats{grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:20px}.card{background:#fff;border:1px solid #e2e9e3;border-radius:14px;padding:20px}.stat-label{font-size:13px;color:#75837c}.stat-num{font-size:30px;font-weight:750;letter-spacing:-.04em;margin-top:12px}.stat-note{font-size:12px;color:#87938d;margin-top:3px}.dash-grid{grid-template-columns:minmax(0,1.4fr) minmax(270px,.8fr)}.card-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:17px;gap:12px}.card-head h2{font-size:16px;margin:0}.link{color:#557449;background:none;border:0;font-size:13px;font-weight:650}.searchbar{display:flex;gap:10px;align-items:center;margin-bottom:16px;flex-wrap:wrap}.searchbar input,.searchbar select{max-width:260px}.field,select,textarea{width:100%;border:1px solid #d9e2db;border-radius:8px;background:#fff;color:#1e2a26;padding:10px 11px;font-size:14px;outline:none}.field:focus,select:focus,textarea:focus{border-color:#91b74c;box-shadow:0 0 0 3px #d8efad66}textarea{min-height:90px;resize:vertical}.table-wrap{overflow:auto;border:1px solid #e8ede8;border-radius:10px}table{width:100%;border-collapse:collapse;min-width:580px}th{text-align:left;color:#78857e;font-size:12px;font-weight:600;background:#f8faf8}th,td{padding:12px 14px;border-bottom:1px solid #edf1ed;vertical-align:middle}td{font-size:13px}tbody tr:last-child td{border-bottom:0}.name{font-weight:700;color:#23322c}.muted{color:#819087}.badge{display:inline-flex;padding:4px 8px;border-radius:20px;background:#eef3ed;color:#51645b;font-size:11px;font-weight:650;white-space:nowrap}.badge.green{background:#edf6dc;color:#4e6e2f}.badge.red{background:#fae9e6;color:#a34c41}.badge.amber{background:#fff1d8;color:#9b6d22}.empty{padding:32px 20px;text-align:center;color:#7e8c84;font-size:14px}.empty strong{display:block;color:#324039;font-size:15px;margin-bottom:6px}.row-actions{display:flex;gap:6px}.quick-list{display:grid;gap:10px}.quick-item{padding:12px;border:1px solid #e8eee8;border-radius:10px;display:flex;justify-content:space-between;align-items:center;gap:10px}.quick-item strong{font-size:13px}.quick-item small{display:block;color:#7a8881;margin-top:3px;font-size:12px}.banner{padding:15px 18px;border-radius:11px;background:#f0f5e8;color:#4d5c42;font-size:13px;line-height:1.6;margin-bottom:18px}.banner.warn{background:#fff4e4;color:#835f2a}.cards3{grid-template-columns:repeat(3,minmax(0,1fr))}.room-card h3{margin:0 0 3px;font-size:16px}.room-meta{font-size:12px;color:#74817a}.doors{display:grid;gap:8px;margin-top:15px}.door{padding:10px 11px;border-radius:8px;background:#f6f8f5;font-size:12px;display:flex;justify-content:space-between;gap:8px}.door strong{font-weight:650}.split{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(250px,.75fr);gap:18px}.ref-table td,.ref-table th{padding:8px 10px}.filter-row{display:flex;gap:9px;margin-bottom:14px}.toolbar-note{font-size:12px;color:#87928c;margin-left:auto}.dialog{border:0;border-radius:16px;padding:0;width:min(720px,calc(100vw - 28px));max-height:90vh;box-shadow:0 28px 90px #10201955}.dialog::backdrop{background:#14201dcc;backdrop-filter:blur(3px)}.dialog-inner{padding:0}.dialog-head{padding:20px 24px;border-bottom:1px solid #e6ece7;display:flex;align-items:center;justify-content:space-between}.dialog-head h2{font-size:18px;margin:0}.x{border:0;background:none;font-size:22px;color:#738078}.dialog-body{padding:22px 24px;max-height:65vh;overflow:auto}.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px}.form-grid .full{grid-column:1/-1}.field-label{display:block;font-size:13px;font-weight:650;color:#394840;margin-bottom:6px}.field-hint{display:block;font-size:11px;font-weight:400;color:#87938b;margin-top:4px}.check-wrap{display:flex;gap:10px;flex-wrap:wrap}.check{display:flex;gap:7px;align-items:center;font-size:13px;color:#4c5b53}.check input{accent-color:#61823e}.dialog-foot{padding:16px 24px;border-top:1px solid #e6ece7;display:flex;justify-content:space-between;gap:9px}.door-form{border:1px solid #e4ebe4;border-radius:10px;padding:12px;margin-bottom:10px}.door-form h4{margin:0 0 10px;font-size:13px}.door-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.door-grid label{font-size:11px;color:#7b8981}.door-grid input,.door-grid select{margin-top:4px;font-size:12px;padding:8px}.timeline{display:grid;gap:0}.event{display:grid;grid-template-columns:16px minmax(0,1fr);gap:12px;padding:0 0 20px}.event-dot{width:10px;height:10px;border-radius:50%;background:#a7c46d;margin-top:4px;position:relative}.event-dot:after{content:"";position:absolute;top:12px;left:4px;height:calc(100% + 10px);border-left:1px solid #dbe5d9}.event:last-child .event-dot:after{display:none}.event p{margin:0;font-size:13px}.event small{color:#819087;font-size:11px}.footnote{font-size:12px;color:#7c8982;line-height:1.6;margin-top:12px}.mobile-nav{display:none}
@media(max-width:1000px){.shell{grid-template-columns:210px minmax(0,1fr)}.stats{grid-template-columns:repeat(2,1fr)}.dash-grid,.split{grid-template-columns:1fr}.cards3{grid-template-columns:repeat(2,1fr)}}
@media(max-width:680px){.shell{display:block}.shell>aside{display:none}.topbar{height:58px;padding:0 16px}.crumb{font-size:12px}.operator span{display:none}.content{padding:24px 15px 96px}.heading{align-items:flex-start;flex-direction:column;margin-bottom:20px}.heading .actions{width:100%}.heading .actions .btn{flex:1}.stats{gap:10px}.card{padding:16px}.stat-num{font-size:25px;margin-top:8px}.dash-grid{gap:12px}.cards3{grid-template-columns:1fr}.mobile-nav{display:flex;position:fixed;z-index:5;bottom:0;left:0;right:0;background:#12201d;padding:7px 4px calc(7px + env(safe-area-inset-bottom));justify-content:space-around;box-shadow:0 -5px 20px #12201d22}.mobile-nav button{border:0;background:none;color:#aebcb6;font-size:10px;display:grid;gap:4px;place-items:center;min-width:48px;padding:4px}.mobile-nav button.active{color:#d4f276}.mobile-nav .ico{font-size:17px}.form-grid{grid-template-columns:1fr}.form-grid .full{grid-column:auto}.door-grid{grid-template-columns:1fr 1fr}.filter-row{flex-wrap:wrap}.filter-row input{max-width:none}.dialog-head,.dialog-body,.dialog-foot{padding-left:17px;padding-right:17px}.table-wrap table{min-width:620px}.banner{padding:13px 14px}}
.item-search{display:grid;grid-template-columns:minmax(230px,1fr) minmax(120px,auto) minmax(136px,auto) auto auto;gap:10px;align-items:center;margin-bottom:16px}
.item-search .btn{min-height:40px}.item-search span{font-size:13px;color:#47624b;white-space:nowrap}.habit-row{display:grid;grid-template-columns:1fr 1fr 90px;gap:8px;align-items:center;font-size:13px}
#safeDialog{width:min(480px,calc(100vw - 28px))}#safeResult{color:#973d26;font-size:14px}#safeSubmit{width:100%}
#safeForm button:disabled{opacity:.45;cursor:default}.safe-actions{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;flex-shrink:0;max-width:55%}
@media(max-width:1000px){.item-search{grid-template-columns:1fr 1fr}.item-search input,.habit-row span{grid-column:1/-1}.item-search span{text-align:right}.item-search .field,.item-search select,#safeForm input,#safeForm select{font-size:16px;min-width:0}.habit-row{grid-template-columns:1fr 1fr}.safe-actions{max-width:45%}}
.split>section,.dash-grid>section,.quick-item>div{min-width:0;overflow-wrap:anywhere}.table-wrap table.ref-table,#itemResults table{min-width:0}
.item-search+.split .ref-table td:last-child,.item-search+.split .ref-table th:last-child{text-align:right}
@media(max-width:1120px){.item-search+.split{grid-template-columns:minmax(0,1fr)}}
@media(max-width:680px){
#itemResults .table-wrap{overflow:visible;border:0}
#itemResults table,#itemResults tbody{display:block}#itemResults thead{display:none}
#itemResults tr{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:9px;padding:13px;background:white;border:1px solid #e2e9e3;border-radius:12px;margin-bottom:10px}
#itemResults td{border:0;padding:0}#itemResults td:first-child{font-size:15px}#itemResults td:nth-child(3){font-weight:650;text-align:right}
#itemResults td:nth-child(4),#itemResults td:nth-child(5){grid-column:1/3;color:#607369}#itemResults td:nth-child(5)::before{content:"所持者　"}
#itemResults td:last-child{grid-column:3;grid-row:2/4;text-align:right}#itemResults .btn{min-height:38px;min-width:60px}
.mobile-nav button{min-width:0;max-width:15%;padding:4px 1px;font-size:10px;text-wrap:balance;line-height:1.25}.mobile-nav .ico{align-self:start}
}
#storageDialog{width:min(470px,calc(100vw - 24px))}
#storageDialog .dialog-body{display:grid;gap:16px;font-size:14px;overflow-wrap:anywhere}
#storageDialog [hidden]{display:none}#storageDialog select,#storageDialog input.field{font-size:16px;min-width:0}
#storageDialog label,#storageDialog .dialog-body>*{min-width:0}#storageDialog .check{margin-top:10px}
#stPreview{margin:0;white-space:pre-line;line-height:1.85;font-variant-numeric:tabular-nums}
#stError{color:#a13930}#stError:empty{display:none}#stSubmit{width:100%}
#storageDialog button:disabled{opacity:.5;cursor:default}
.saving-row .safe-actions{max-width:100%}.saving-row{align-items:flex-start;flex-direction:column}.saving-row small{line-height:1.6}
#itemResults td:last-child .btn{margin-block:2px}
@media(max-width:680px){.saving-row .btn{min-height:38px}.saving-row .safe-actions{justify-content:start}#itemResults td:last-child .btn{display:block;margin-left:auto}}
@media(max-height:620px){#storageDialog .dialog-body{max-height:calc(90dvh - 145px)}}
@media(max-width:680px){.heading .actions .btn[data-store="place"]{flex:1 0 100%}}
.usage-link{display:flex;align-items:center;width:100%;gap:14px;padding:13px 18px;margin-bottom:18px;border-radius:12px;border:1px solid #cfdfd3;background:#f9fcf9;color:#173a2e;font-size:14px;text-align:left}.usage-link b{margin-left:auto;font-size:13px}.usage-link:hover{background:#eaf5da}.u-numbers,.u-columns{display:grid;gap:18px;grid-template-columns:repeat(2,minmax(0,1fr))}.u-numbers{grid-template-columns:repeat(3,minmax(0,1fr))}.u-summary{background:#142e26;color:#fff;padding:26px}.u-numbers strong{font-size:clamp(21px,2.4vw,34px);display:block;margin:5px 0;overflow-wrap:anywhere}.u-numbers div:first-child strong{color:#d3f477}.u-numbers small,.u-numbers span{color:#c4d7cf;font-size:13px}.u-meter{margin-top:23px;font-size:13px}.u-meter>div:first-child,.u-line,.u-tools{display:flex;justify-content:space-between;align-items:center;gap:12px}.u-track{background:#3c544a;border-radius:8px;height:9px;margin-top:10px;overflow:hidden}.u-track div{height:100%;background:#d3f477}.u-amber .u-track div{background:#ffbf75}.u-amber b{color:#ffcf98}.u-note,.u-empty p,.u-line small{font-size:13px;color:#52675f;line-height:1.7}.u-tools{margin:26px 0 12px}.u-tools h2,.u-columns h3{margin:0;font-size:17px}.u-tabs{display:flex;gap:4px}.u-tabs button{background:white;border:1px solid #d7e3d9;border-radius:9px;padding:9px 17px;font-size:14px}.u-tabs button[aria-pressed=true]{background:#234b3d;color:#fff}.u-line{border-bottom:1px solid #e7ede9;padding:14px 0;font-size:15px;overflow-wrap:anywhere}.u-line small{display:block;margin-top:4px}.u-line>div:last-child{text-align:right;flex-shrink:0}#usageMonth{width:auto;min-height:41px;font-size:16px}.u-columns .card{min-width:0}@media(max-width:900px){.u-columns{grid-template-columns:1fr}.u-summary{padding:18px}}@media(max-width:620px){.u-numbers{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 8px}.u-numbers div:first-child{grid-column:1/-1}.u-numbers div:first-child strong{font-size:32px}.u-meter>div:first-child{flex-wrap:wrap;gap:5px}.u-line small{font-size:12px}.usage-link{flex-wrap:wrap;gap:6px 10px;padding:12px}.usage-link span{order:3;width:100%}}
/* Long lists scroll inside the workspace. Keep filters and column headings in place. */
@media(min-width:681px){.shell>aside{position:sticky;top:0;height:100vh;height:100dvh;overflow-y:auto;align-self:start}}
#main .record-scroll{max-height:54vh;max-height:var(--list-height,54dvh);min-width:0;overflow:auto;scrollbar-color:#92aa9e #e7eee9;scroll-padding-top:46px;overflow-anchor:none}
#main .record-scroll:focus-visible{outline:3px solid #789a52;outline-offset:2px}
#main .record-scroll th{position:sticky;top:0;z-index:1;background:#edf3ee;color:#415a50;box-shadow:inset 0 -1px #d7e2da;white-space:nowrap}
#main .record-scroll td{overflow-wrap:anywhere}
#main .record-scroll tbody tr:hover{background:#f7faf6}
#main .record-scroll .btn{white-space:nowrap}
#main .record-scroll .quick-item,#main .record-scroll .room-card,#main .record-scroll .event{min-width:0;overflow-wrap:anywhere}
#main .record-scroll:not(.table-wrap){padding-right:5px;align-content:start}
#main[data-view="explorers"] td:first-child{width:32%;min-width:138px}
#main[data-view="explorers"] td:first-child .muted{font-size:12px;line-height:1.6;margin-top:4px}
#main[data-view="explorers"] td:nth-child(n+4),#itemResults td:nth-child(3){white-space:nowrap;font-variant-numeric:tabular-nums}
#main[data-view="explorers"] td:first-child .name,.record-scroll td.name{font-size:14px}
#main[data-view="explorers"] .toolbar-note,#main[data-view="rooms"] .toolbar-note,#itemCount{font-size:13px;color:#3d594e;font-weight:600;font-variant-numeric:tabular-nums}
#main[data-view="items"] .split,#main[data-view="economy"] .dash-grid{align-items:start}
#main[data-view="rooms"] .record-scroll{grid-auto-rows:max-content}
#main .lore-row>div{min-width:0}
@media(min-width:681px) and (max-width:1120px){
  #main .record-scroll :is(th,td){padding:10px 8px}
  #main[data-view="explorers"] table{min-width:540px}
}
@media(max-width:680px){
  #main:is([data-view="explorers"],[data-view="items"],[data-view="rooms"]){padding-top:14px}
  #main:is([data-view="explorers"],[data-view="items"],[data-view="rooms"]) .heading{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center;margin-bottom:14px}
  #main:is([data-view="explorers"],[data-view="items"],[data-view="rooms"]) .heading :is(.eyebrow,.sub){display:none}
  #main:is([data-view="explorers"],[data-view="items"],[data-view="rooms"]) .heading h1{font-size:23px}
  #main .item-search{gap:7px;margin-bottom:10px}
  #main .searchbar{display:grid;grid-template-columns:minmax(0,1fr) auto;margin-bottom:10px}
  #main .searchbar input{min-width:0;font-size:16px;max-width:none}
  #main .record-scroll{scroll-padding-top:0}
  #main #itemResults .record-scroll,#main[data-view="explorers"] .record-scroll{overflow:auto;border:0;border-radius:12px;padding-right:3px}
  #main[data-view="explorers"] .record-scroll :is(table,tbody){display:block;min-width:0}
  #main[data-view="explorers"] thead{display:none}
  #main[data-view="explorers"] tr{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:center;gap:8px 12px;border:1px solid #dce6de;background:#fff;border-radius:12px;padding:12px;margin-bottom:9px}
  #main[data-view="explorers"] td{border:0;padding:0;width:auto;min-width:0}
  #main[data-view="explorers"] td:first-child{grid-column:1/3}
  #main[data-view="explorers"] td:first-child .name{font-size:16px}
  #main[data-view="explorers"] td:first-child .muted{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
  #main[data-view="explorers"] td:nth-child(2){text-align:right;align-self:start}
  #main[data-view="explorers"] td:nth-child(3){grid-column:1/3}
  #main[data-view="explorers"] td:nth-child(3)::before{content:"現在位置　"}
  #main[data-view="explorers"] td:nth-child(4)::before{content:"所持金　"}
  #main[data-view="explorers"] td:nth-child(5)::before{content:"通過扉　"}
  #main[data-view="explorers"] td::before{color:#687d72;font-size:11px}
  #main[data-view="explorers"] td:nth-child(4){white-space:normal;font-weight:650}
  #main[data-view="explorers"] td:nth-child(4)::before{font-weight:400}
  #main[data-view="explorers"] td:last-child{grid-column:3;grid-row:2/4}
  #main[data-view="explorers"] .row-actions button{min-width:60px;min-height:40px}
  #main .record-scroll.table-wrap tr:last-child{margin-bottom:0}
  #main[data-view="maintenance"] .record-scroll{scroll-padding-top:46px}
}
#main:is([data-view="explorers"],[data-view="rooms"]){padding-bottom:16px}
#main[data-view="items"]{padding-bottom:24px}
#main[data-view="items"] #itemCount{text-align:right;min-width:8em}
#main .record-scroll table{border-spacing:0}
@media(min-width:681px){
  #main[data-view="explorers"] td:first-child .muted{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
  #main :is(.record-scroll.table-wrap,.record-scroll.cards3){background:#fff}
  #main .record-scroll.cards3{background:transparent}
}
@media(max-width:680px){
  #main:is([data-view="explorers"],[data-view="rooms"]){padding-bottom:calc(74px + env(safe-area-inset-bottom))}
  #main[data-view="items"]{padding-bottom:calc(88px + env(safe-area-inset-bottom))}
  #main .searchbar input{width:100%}
  #main[data-view="items"] #itemCount{min-width:0}
  #main .item-search{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@media(min-width:681px) and (max-height:680px){
  #main[data-view] .eyebrow{display:none}
  #main[data-view] .heading{margin-bottom:12px}
  #main[data-view]{padding-top:16px}
}
@media(max-height:520px){
  #main[data-view] .heading{margin-bottom:10px}
  #main[data-view] .heading .sub{display:none}
  #main[data-view] .item-search{display:flex;flex-wrap:wrap}
  #main[data-view] .item-search input{flex:2 1 190px}
  #main[data-view] .item-search select{flex:1 1 110px}
}
@media print{#main .record-scroll{max-height:none;overflow:visible}#main[data-view="explorers"] td:first-child .muted{display:block;overflow:visible}}
.folder-bar,.record-folder>summary,.buy-row,.buy-status,.buy-line{display:flex;align-items:center;justify-content:space-between;gap:10px}
.folder-bar{margin:0 0 12px;font-size:14px;color:#3f584d;flex-wrap:wrap}
.library{display:grid;gap:9px;grid-template-columns:minmax(0,1fr)}
.record-folder{min-width:0;border:1px solid #dce6df;border-radius:13px;background:white}
.record-folder>summary{cursor:pointer;padding:15px;list-style:none;min-height:60px;border-radius:12px}
.record-folder>summary::-webkit-details-marker{display:none}
.record-folder>summary:hover,.record-folder[open]>summary{background:#f0f6eb}
.record-folder>summary::after{content:"";width:7px;height:7px;border:solid #526c5c;border-width:0 2px 2px 0;transform:rotate(-45deg);margin:0 5px;flex-shrink:0}
.record-folder[open]>summary::after{transform:rotate(45deg)}
.folder-title{flex:1;min-width:0;font-size:15px;font-weight:650;overflow-wrap:anywhere}
.folder-title small{display:block;color:#60766b;font-size:12px;font-weight:400;margin-top:4px}
.folder-mark{width:21px;height:15px;border-radius:3px;background:#85a894;position:relative;flex-shrink:0;margin-right:4px}
.folder-mark:before{content:"";position:absolute;top:-3px;width:10px;height:4px;border-radius:3px 3px 0 0;background:inherit}
.record-folder[open]>summary .folder-mark{background:#427058}
.folder-count{background:#eff4f1;border-radius:20px;padding:4px 10px;color:#3c584b;font-size:13px;font-variant-numeric:tabular-nums}
.folder-body{padding:10px;min-width:0}
.folder-body>.record-folder{border:0;border-radius:8px}
.folder-body>.record-folder+.record-folder{border-top:1px solid #ebefec}
.folder-body .record-folder>summary{min-height:48px;padding:10px}
.folder-body .folder-title{font-size:14px}
.folder-body .folder-mark{transform:scale(.78)}
.folder-body .folder-body{padding:5px 0}
.folder-body .cards3{grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr))}
.room-card .room-meta{margin-bottom:6px}
.shop-buy{margin:8px 0 12px}
#itemResults .library .table-wrap{overflow:visible}
#itemResults .library table{width:100%;table-layout:auto}
#main #itemResults .library :is(th,td){padding:10px 6px}
#main #itemResults .library td:nth-child(4),#main #itemResults .library th:nth-child(4),#main #itemResults .library td:nth-child(5),#main #itemResults .library th:nth-child(5){display:none}
#bulk[open]{display:flex;flex-direction:column;max-height:92dvh;color:#182d25}
#bulk .dialog-body{max-height:none;min-height:0;overflow:auto}
#bulk .dialog-head,#bulk .dialog-foot{flex:none}
#bulk .dialog-foot{align-items:center;flex-wrap:wrap}
#bulk select,#bulk input{min-width:0;font-size:16px}
.buy-fields{display:grid;gap:12px;margin-bottom:12px}
.buy-fields label{min-width:0}
.buy-row{border-top:1px solid #e2ebe4;padding:13px 0;flex-wrap:wrap}
.buy-row[hidden],#bulk [hidden]{display:none}
.buy-product{min-width:0;flex:1 1 200px;overflow-wrap:anywhere}
.buy-product small,.buy-line small{display:block;color:#56695e;margin-top:5px;line-height:1.5}
.buy-price{display:flex;align-items:center;gap:5px;font-size:13px;margin-top:8px;flex-wrap:wrap}
.buy-price input{max-width:105px}
.buy-qty{display:flex;gap:4px;align-items:center;margin-left:auto}
.buy-qty input{width:74px;text-align:center;padding-inline:3px;appearance:textfield}
.buy-qty input::-webkit-inner-spin-button{appearance:none}
.buy-qty button{min-width:40px;min-height:40px}
#bulk button:disabled{cursor:default;opacity:.5}
.buy-status{background:#eaf3e5;color:#294f38;flex-wrap:wrap;border-radius:10px;padding:12px 15px;font-size:14px}
.buy-line{border-bottom:1px solid #e6ece7;padding:14px 0;font-size:14px;overflow-wrap:anywhere}
.buy-line b{white-space:nowrap}
#buyNotice{color:#993829;font-size:13px;line-height:1.5;overflow-wrap:anywhere}
#buyNotice:not(:empty){width:100%}
#buyTotals{font-size:13px;line-height:1.7}
#buyTotals strong{font-size:16px}
@media(max-width:680px){
  .folder-body{padding:6px}
  .record-folder>summary{padding:12px;gap:7px}
  #main #itemResults .library td{padding:0}
  #itemResults .library tr{grid-template-columns:minmax(0,1fr) auto;gap:8px}
  #itemResults .library td:nth-child(3){grid-column:1;text-align:left}
  #itemResults .library td:last-child{grid-row:2;grid-column:2;display:flex;flex-wrap:wrap;justify-content:end}
  #bulk .dialog-foot{padding:12px 15px;gap:8px}
  #bulk .dialog-body{padding-block:14px}
  #bulk .dialog-head{padding-block:13px}
  #bulk .btn{min-height:42px}
}
@media(max-width:680px){
  #main[data-view="items"] .heading .actions{gap:6px}
  #main[data-view="items"] .heading .actions .btn{font-size:13px;flex:auto;padding:10px 8px;white-space:nowrap}
  #main[data-view="items"] .heading .actions [data-action="add-item"]{font-size:0}
  #main[data-view="items"] .heading .actions [data-action="add-item"]::after{content:"＋ 登録";font-size:13px}
  #bulk .dialog-foot .actions{margin-left:auto}
}
@media(max-width:360px){
  #main[data-view="items"] .heading h1{font-size:20px}
  .folder-bar,.folder-bar .actions{gap:5px}
  .folder-bar .btn.small{padding-inline:7px}
  .folder-bar{font-size:12px}
}
@media(max-width:680px) and (max-height:660px){
  #main[data-view="rooms"] .banner{display:none}
  #main .item-search .field,#main .item-search select{padding-block:7px}
  #main .item-search{gap:4px}
  .folder-bar{margin-bottom:7px}
}
.ruling-list{display:grid;gap:12px;align-content:start}
.ruling-card{min-width:0;overflow-wrap:anywhere;line-height:1.65}
.ruling-card header,.ruling-card footer{display:flex;flex-wrap:wrap;gap:9px;align-items:center}
.ruling-card footer{border-top:1px solid #e3eae4;padding-top:12px;margin-top:14px}
.ruling-card footer small{margin-right:auto;color:#53675e}
.ruling-card p{white-space:pre-wrap;margin:12px 0;font-weight:650}
.ruling-card dl{display:grid;grid-template-columns:6em minmax(0,1fr);gap:5px 10px;font-size:14px;margin:0}
.ruling-card dt{color:#52665d}.ruling-card dd{margin:0;white-space:pre-wrap}
.ruling-card .badge.on{color:#146046;background:#e3f5eb}
#rulingForm label{display:block;min-width:0;grid-column:1/-1}
#rulingForm [hidden]{display:none}
#rulingForm :is(select,textarea,input){width:100%;min-width:0}
#rulingForm .dialog-body{display:grid;gap:14px}
#rulingForm .dialog-foot{flex-wrap:wrap;gap:8px}
#rulingNotice{color:#98382e;font-size:13px;flex:1;min-width:120px}
#assistDialog [hidden]{display:none!important}
#assistDialog .dialog-body{display:grid;gap:14px}
#assistDialog :is(select,input,textarea){min-width:0}
#assistDialog .dialog-foot{flex-wrap:wrap}
#assistDialog .banner{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}
#assistNotice{color:#98382e;font-size:13px;overflow-wrap:anywhere}
#main[data-view="explorers"] .row-actions{flex-wrap:wrap}
@media(max-width:560px){#assistDialog .form-grid{grid-template-columns:minmax(0,1fr)}}
</style></head><body>
<div class="shell"><aside><div class="brand"><div class="brand-mark">E</div><div><strong>エグルアイ</strong><small>運営室</small></div></div><nav id="sideNav" class="nav"></nav><div class="aside-foot">共有ダンジョン管理<br>運営記録を手動で管理します</div></aside><div class="work"><header class="topbar"><div class="crumb">管理コンソール　/　<span id="crumb">ダッシュボード</span></div><div class="operator"><div class="avatar">運</div><span id="operator">運営者</span></div></header><main id="main" class="content"></main></div></div><nav id="mobileNav" class="mobile-nav"></nav>
<dialog id="editor" class="dialog"><form id="editForm" class="dialog-inner"><div class="dialog-head"><h2 id="dialogTitle">記録を追加</h2><button type="button" class="x" data-close aria-label="閉じる">×</button></div><div id="dialogBody" class="dialog-body"></div><div class="dialog-foot"><div id="dialogLeft"></div><div class="actions"><button type="button" class="btn" data-close>キャンセル</button><button type="submit" class="btn primary">保存する</button></div></div></form></dialog><dialog id="confirm" class="dialog"><div class="dialog-inner"><div class="dialog-head"><h2>処理内容の確認</h2><button class="x" data-close aria-label="閉じる">×</button></div><div id="confirmBody" class="dialog-body"></div><div class="dialog-foot"><button class="btn" data-close>戻る</button><button id="confirmDo" class="btn danger">確認して実行</button></div></div></dialog><dialog id="references" class="dialog"><div class="dialog-inner"><div class="dialog-head"><h2 id="referencesTitle">利用箇所</h2><button class="x" data-close aria-label="閉じる">×</button></div><div id="referencesBody" class="dialog-body"></div><div class="dialog-foot"><button class="btn" data-close>閉じる</button></div></div></dialog><input id="backupFile" type="file" accept="application/json,.json" hidden>
<dialog class="dialog" id="rulingEditor" aria-labelledby="rulingTitle">
<form id="rulingForm" class="dialog-inner">
<div class="dialog-head"><h2 id="rulingTitle">運営判断の編集</h2><button class="x" type="button" data-close aria-label="閉じる">×</button></div>
<div class="dialog-body">
<label><span class="field-label">適用範囲</span><select name="appliesTo" required></select></label>
<label id="rulingTarget"><span class="field-label">対象</span><select name="target"></select></label>
<label><span class="field-label">判断</span><textarea name="ruling" required rows="3" maxlength="700" placeholder="例　杖が触れた段差の形だけ描写する"></textarea></label>
<label><span class="field-label">判断理由</span><textarea name="rationale" required rows="3" maxlength="1000" placeholder="例　手に伝わる感触から段差を把握できるため"></textarea></label>
<label><span class="field-label">適用条件（任意・AIが照合）</span><textarea name="condition" rows="2" maxlength="400" placeholder="例　足元を杖で探っているとき"></textarea></label>
<label><span class="field-label">必須の携帯品名（任意・1つを指定）</span><input class="field" name="requiredItem" maxlength="100" placeholder="例　白杖"></label>
<small>部屋や共通の判断には個人の秘密を含めないでください。保存しても過去の回答の再送やゲームの操作は行いません。</small>
</div>
<div class="dialog-foot"><div id="rulingNotice" role="alert"></div><div class="actions"><button type="button" class="btn" data-close>キャンセル</button><button class="btn primary" type="submit">保存</button></div></div>
</form></dialog>
<dialog class="dialog" id="storageDialog"><form class="dialog-inner" id="storageForm" autocomplete="off">
<div class="dialog-head"><h2 id="stTitle">貯蓄を設置</h2><button class="x" type="button" data-close id="stClose" aria-label="閉じる">×</button></div>
<div class="dialog-body">
<label><span class="field-label">探索者・所持金</span><select id="stActor" required></select></label>
<label id="stItemLabel"><span class="field-label">設置するアイテム</span><select id="stItem"></select></label>
<div><span class="field-label">設置部屋</span><strong id="stRoom"></strong></div>
<label id="stAmountLabel"><span class="field-label">預ける金額（万円）</span><input id="stAmount" class="field" type="number" step="1" inputmode="numeric" placeholder="金額を入力"></label>
<label id="stPinLabel" hidden><span class="field-label">暗証番号（ゲーム用）</span><input id="stPin" class="field" type="password" autocomplete="new-password" placeholder="あとから設定も可能"></label>
<div id="stRecoveryLabel" hidden><label><span class="field-label">置き方（任意）</span><input class="field" id="stPlacement" placeholder="例　窓際に置く"></label><label><span class="field-label">隠し方・回収条件（任意）</span><input class="field" id="stRecovery" placeholder="例　棚をずらして奥を探す"></label>
<label class="check"><input type="checkbox" id="stHidden">部屋の通常描写から隠す</label></div>
<div id="stTerms" hidden><span class="field-label">隠し方・回収条件</span><p id="stCondition"></p>
<label class="check"><input type="checkbox" id="stApproved">運営が回収条件を満たしたことを確認済み</label></div>
<div class="banner" id="stPreview" aria-live="polite"></div>
<div role="alert" id="stError"></div>
</div><div class="dialog-foot"><button class="btn primary" type="submit" id="stSubmit">設置して入金</button></div>
</form></dialog>
<dialog class="dialog" id="safeDialog"><form class="dialog-inner" id="safeForm">
<div class="dialog-head"><h2 id="safeTitle">金庫の照合・回収</h2><button type="button" class="x" data-close aria-label="閉じる">×</button></div>
<div class="dialog-body"><div class="banner" id="safeSummary"></div><div class="form-grid">
<label class="full"><span class="field-label">この部屋の探索者</span><select id="safeActor" required></select></label>
<label class="full"><span class="field-label">入力された暗証番号</span><input id="safeCode" class="field" type="password" autocomplete="off" required></label>
<p class="full footnote">入力は金庫ごとに探索者1人3回まで。正解すると全額が所持金に移り、金庫は回収済みになります。</p>
<div class="full" role="alert" id="safeResult"></div></div></div>
<div class="dialog-foot"><button class="btn primary" type="submit" id="safeSubmit">照合して一致したら回収</button></div>
</form></dialog>
<dialog id="bulk" class="dialog" aria-labelledby="buyTitle">
<div class="dialog-head"><h2 id="buyTitle">まとめ買い</h2><button class="x" data-close aria-label="閉じる">×</button></div>
<div class="dialog-body">
<div id="buyEdit">
<div class="buy-fields">
<label><span class="field-label">探索者</span><select id="buyWho"></select></label>
<label><span class="field-label">売買所　探索者がいる部屋で精算できます</span><select id="buyWhere"></select></label>
<div class="buy-status" id="buyStatus"></div>
<input id="buyFind" type="search" class="field" placeholder="商品名・ランク・効果で検索" aria-label="商品を検索">
</div>
<div id="buyGoods"></div>
<div class="muted" id="buyEmpty" hidden>条件に合う商品がありません。</div>
</div>
<div id="buyReview" hidden></div>
</div>
<div class="dialog-foot">
<div id="buyNotice" role="alert"></div>
<div id="buyTotals" aria-live="polite"></div>
<div class="actions"><button class="btn" id="buyBack">戻る</button><button class="btn primary" id="buyNext">内容を確認</button></div>
</div>
</dialog>
<dialog id="assistDialog" class="dialog" aria-labelledby="assistTitle">
<form id="assistForm" class="dialog-inner">
<div class="dialog-head"><h2 id="assistTitle">探索者への運営操作</h2><button class="x" type="button" data-close aria-label="閉じる">×</button></div>
<div class="dialog-body">
<label><span class="field-label">操作</span><select name="mode"><option value="give">アイテムを渡す</option><option value="move">部屋を移動する</option></select></label>
<div class="form-grid">
<label><span class="field-label">探索者を絞り込む</span><input class="field" name="actorSearch" type="search" placeholder="名前・識別コード"></label>
<label><span class="field-label">探索者</span><select name="actor" required></select></label>
<label><span id="assistFilterLabel" class="field-label">アイテムを絞り込む</span><input class="field" name="targetSearch" type="search" placeholder="品名・ランク・効果"></label>
<label><span id="assistTargetLabel" class="field-label">アイテム</span><select name="target" required></select></label>
</div>
<label><span class="field-label">理由（任意・履歴に記録）</span><input class="field" name="reason" maxlength="300"></label>
<p id="assistHint" class="field-hint"></p>
<div id="assistPreview" class="banner" aria-live="polite"></div>
<div id="assistNotice" role="alert"></div>
</div>
<div class="dialog-foot"><button class="btn" type="button" data-close>閉じる</button><div class="actions"><button class="btn" type="button" id="assistBack" hidden>入力に戻る</button><button class="btn primary" type="submit" id="assistSubmit">内容を確認</button></div></div>
</form></dialog>
<script>
const NAV=[['dashboard','⌂','ダッシュボード'],['explorers','◉','探索者'],['rooms','▦','ダンジョン'],['items','◇','アイテム'],['economy','￥','売買・貯蓄'],['lore','◎','記憶・痕跡'],['rulings','§','運営判断'],['history','≋','履歴・イベント候補'],['usage','◷','AI利用量'],['maintenance','⚙','運営保全'],['void','!','void処理']];
const RANKS=['リター','ジャンク','コモン','レア','エピック','リリック','スティグマ'];
const RANK_RANGE={'リター':'0〜5万円','ジャンク':'3〜50万円','コモン':'50〜500万円','レア':'500〜1,000万円','エピック':'1,000〜100,000万円','リリック':'価格未定義','スティグマ':'価格未定義'};
const BUYBACK=[['片目','1,000'],['両目（同時）','2,500'],['片耳','800'],['両耳（同時）','2,000'],['鼻','500'],['口','700'],['心臓','5,000'],['脳味噌','5,000 + 通過扉数 × 100'],['片肺','1,000'],['両肺（同時）','3,000'],['片腕','600'],['片腕（指が全て揃っている）','1,500'],['片足','600'],['片足（指が全て揃っている）','1,500'],['指1本','100'],['髪','20']];
const API_BASE='';
let data={explorers:[],rooms:[],items:[],savings:[],keepers:[],events:[],audit:[],_revision:0},page='dashboard',query='';
const $=s=>document.querySelector(s), esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), id=()=>crypto.randomUUID(), time=()=>new Date().toISOString(), fmt=n=>n===''||n==null?'—':Number(n).toLocaleString('ja-JP')+'万円';
function log(action,type,label,details){data.audit.unshift({id:id(),at:time(),action,type,label,details:details||'',actor:$('#operator').textContent});data.audit=data.audit.slice(0,500)}
async function load(){let r=await fetch(API_BASE+'/api/state');if(!r.ok)throw Error('保存データを読み込めませんでした');data=await r.json();for(const k of ['explorers','rooms','items','savings','keepers','events','audit'])if(!Array.isArray(data[k]))data[k]=[];if(!Number.isInteger(data._revision))data._revision=0;$('#operator').textContent=document.querySelector('meta[name="operator"]')?.content||'運営者';}
function syncEventOccupancy(){
  const occupied=new Set(data.explorers.filter(x=>!x.archived&&!x.voided&&x.status==='探索中').map(x=>x.locationId));
  for(const room of data.rooms){
    if(!room.eventRun||room.archived||room.voided)continue;
    if(occupied.has(room.id))room.eventRun.emptySince=null;
    else if(room.eventRun.emptySince==null)room.eventRun.emptySince=Date.now();
  }
}
let pendingSave=Promise.resolve();
const sameValue=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

function changedRows(before,draft){
  const patch={};
  for(const [collection,rows] of Object.entries(draft)){
    if(!Array.isArray(rows)||collection==='hardDelete')continue;
    const originals=new Map((before[collection]||[]).map(row=>[row.id,row]));
    const changes=rows.filter(row=>!sameValue(row,originals.get(row.id)));
    if(changes.length)patch[collection]=changes;
  }
  if(draft.hardDelete?.length)patch.hardDelete=draft.hardDelete;
  return patch;
}

function rebaseEdits(base,patch,latest){
  const body={};
  for(const [collection,rows] of Object.entries(patch)){
    if(collection==='hardDelete'){
      for(const row of rows){
        const live=latest[row.collection]?.find(x=>x.id===row.id);
        if(live&&live._version!==row._version)throw Error('削除対象が更新されました。対象と関連記録を確認してください。');
      }
      body.hardDelete=rows;continue;
    }
    const originals=new Map((base[collection]||[]).map(row=>[row.id,row]));
    const current=new Map((latest[collection]||[]).map(row=>[row.id,row]));
    body[collection]=rows.map(desired=>{
      const old=originals.get(desired.id), live=current.get(desired.id);
      if(!old&&!live)return desired;
      const label=desired.name||desired.title||desired.id;
      if(!old||!live)throw Error('「'+label+'」の作成または削除が先に確定しました。対象を確認してください。');
      if(old._version===live._version)return desired;
      if(old.archived!==live.archived||old.voided!==live.voided||old.status!==live.status)
        throw Error('「'+label+'」の状態が変わったため、操作内容をもう一度確認してください。');
      const next={...live};
      for(const key of new Set([...Object.keys(old),...Object.keys(desired)])){
        if(key==='_version'||sameValue(old[key],desired[key]))continue;
        if(key!=='updatedAt'&&!sameValue(old[key],live[key])&&!sameValue(desired[key],live[key]))
          throw Error('「'+label+'」の同じ項目が変更されています。先に保存された値：'+String(live[key]??'空欄').slice(0,100)+'。入力内容を確認してください。');
        if(Object.hasOwn(desired,key))next[key]=desired[key];else delete next[key];
      }
      return next;
    });
  }
  return body;
}

async function readForSave(){
  const res=await fetch(API_BASE+'/api/state',{cache:'no-store'});
  if(!res.ok)throw Error('最新の記録を取得できませんでした。');
  return res.json();
}

// Queue this tab's operations. Other clients coordinate through the API's version checks.
function queuedSave(build){
  const run=async()=>{
    for(let attempt=0;attempt<7;attempt++){
      const latest=await readForSave();
      let body;
      try{body=await build(latest)}catch(error){error.latestState=latest;throw error}
      if(!body)return latest;
      const encoded=typeof body==='string'?body:JSON.stringify(body);
      let res;
      try{
        res=await fetch(API_BASE+'/api/state',{method:'POST',headers:{'content-type':'application/json'},body:encoded});
        if(res.ok){
          const result=await res.json();
          if(result.state)return result.state;
          throw Error('保存結果を取得できませんでした。');
        }
      }catch(error){
        const receipt=JSON.parse(encoded).audit?.[0]?.id;
        const checked=await readForSave();
        if(receipt&&checked.audit?.some(row=>row.id===receipt))return checked;
        throw error;
      }
      if(res.status!==409)throw Error('保存に失敗しました（'+res.status+'）。');
      await new Promise(resolve=>setTimeout(resolve,Math.min(1200,70*2**attempt)+Math.random()*90));
    }
    throw Error('更新が続いています。少し待って、もう一度保存してください。');
  };
  const result=pendingSave.then(run);
  pendingSave=result.catch(()=>{});
  return result;
}

async function persist(before){
  syncEventOccupancy();
  const patch=structuredClone(changedRows(before,data));
  data=before;
  data=await queuedSave(latest=>rebaseEdits(before,patch,latest));
}

async function saveLiveOperation(apply){
  let message;
  data=await queuedSave(async latest=>{
    const previous=data;
    data=structuredClone(latest);
    try{
      message=await apply();
      return changedRows(latest,data);
    }finally{data=previous}
  });
  return message;
}

function nav(){let html=NAV.map(n=>'<button data-page="'+n[0]+'" class="'+(page===n[0]?'active':'')+'"><span class="ico">'+n[1]+'</span>'+n[2]+'</button>').join('');$('#sideNav').innerHTML=html;$('#mobileNav').innerHTML=NAV.filter(n=>['dashboard','explorers','rooms','items','economy','lore','rulings','maintenance','void','usage','history'].includes(n[0])).map(n=>'<button data-page="'+n[0]+'" class="'+(page===n[0]?'active':'')+'"><span class="ico">'+n[1]+'</span>'+n[2]+'</button>').join('');$('#crumb').textContent=NAV.find(n=>n[0]===page)?.[2]||''}
function heading(title,sub,actions){return '<div class="heading"><div><p class="eyebrow">EGRUI · OPERATIONS</p><h1>'+title+'</h1><p class="sub">'+sub+'</p></div><div class="actions">'+(actions||'')+'</div></div>'}
function btn(label,action,kind){return '<button class="btn '+(kind||'')+'" data-action="'+action+'">'+label+'</button>'}
function empty(title,sub){return '<div class="empty"><strong>'+title+'</strong>'+sub+'</div>'}
function statusBadge(s){let k=s==='探索中'?'green':(['死亡','void','消滅'].includes(s)?'red':s==='要確認'?'amber':'');return '<span class="badge '+k+'">'+esc(s||'未設定')+'</span>'}
function getName(kind,key){if(!key)return '—';let list={explorer:data.explorers,room:data.rooms,item:data.items,saving:data.savings,keeper:data.keepers}[kind]||[];return list.find(x=>x.id===key)?.name||'—'}
function titleFor(x,kind){return x.name||x.title||x.code||kind}
// AI billing is estimated in the browser using only monthly aggregate rows from the Bot.
const yenRate=150, monthlyGuide=5000;
const usageLabels=new Map(Object.entries({progress:'行動判定・会話',keeper:'店員・売買',room:'部屋生成',guide:'部屋の描写',storage:'貯蓄・探索',memory:'記憶の確認',item:'アイテム提案',event:'イベント提案',eventPlay:'イベント進行',chores:'その他'}));
const usageRow=x=>x?.kind==='aiUsageV1';
const todayJst=()=>new Date(Date.now()+32400000).toISOString().slice(0,10);
const numberLabel=n=>n.toLocaleString('ja-JP');
const yen=n=>n==null?'—':n>0&&n<0.01?'0.01円未満':n.toLocaleString('ja-JP',{maximumFractionDigits:n<100?2:0})+'円';
let usageMonth='',usageToday=false;

// USD per million tokens [regular input, cache read, output including thinking, cache write].
// https://ai.google.dev/gemini-api/docs/pricing#gemini-3.8-flash
// https://platform.claude.com/docs/en/about-claude/pricing
// https://developers.openai.com/api/docs/models/gpt-6.2-astra
function usagePrices(provider,model,month){
  if(provider==='local')return [0,0,0,0];
  if(provider==='gemini'){
    if(['gemini-3.8-flash','gemini-3.6-flash'].includes(model))return month<'2027-01'?[.75,.075,3.75,0]:[1.5,.15,7.5,0];
    if(model==='gemini-3.5-flash-lite')return [.3,.03,2.5,0];
    if(model==='gemini-3.1-flash-lite')return [.25,.025,1.5,0];
  }
  if(provider==='claude'&&model==='claude-sonnet-5')return [2,.2,10,2.5];
  if(provider==='openai'&&model==='gpt-6.2-astra')return [8,.4,40,10];
  return null;
}
function usageSummary(month){
  const today=todayJst(),current=today.slice(0,7)===month;
  const length=new Date(Date.UTC(+month.slice(0,4),+month.slice(-2),0)).getUTCDate();
  const last=current?+today.slice(-2):length;
  const lines=[];
  let updated='',first=last;
  for(const report of (data.operatorSettings||[])){
    if(!usageRow(report)||report.month!==month||!Array.isArray(report.rows))continue;
    if(typeof report.updatedAt==='string'&&report.updatedAt>updated&&Number.isFinite(Date.parse(report.updatedAt)))updated=report.updatedAt;
    for(const r of report.rows){
      if(!Array.isArray(r)||r.length!==12||!Number.isInteger(r[0])||r[0]<1||r[0]>last||
         !r.slice(1,4).every(x=>typeof x==='string')||!r.slice(4).every(x=>Number.isSafeInteger(x)&&x>=0))continue;
      const [day,provider,model,category,calls,input,cached,output,thoughts,missing,failed,written]=r;
      if(!calls||missing>calls||cached+written>input||thoughts>output)continue;
      const p=usagePrices(provider,model,month);
      const cost=p?((input-cached-written)*p[0]+cached*p[1]+output*p[2]+written*p[3])*yenRate/1e6:0;
      const excluded=provider==='local'?0:p?missing:calls;
      first=Math.min(day,first);
      lines.push({day,provider,model,category,calls,input,cached,output,thoughts,missing,failed,cost,excluded});
    }
  }
  const total=list=>{
    const x={calls:0,input:0,output:0,cached:0,thoughts:0,missing:0,failed:0,excluded:0,cost:0};
    for(const row of list)for(const key of Object.keys(x))x[key]+=row[key];
    x.value=x.calls&&x.calls===x.excluded?null:x.cost;
    return x;
  };
  const all=total(lines),daily=lines.filter(x=>x.day===last);
  if(!lines.length)all.value=null;
  const day=total(daily);
  if(!lines.length)day.value=null;
  const forecast=all.value==null?null:all.cost+all.cost/(last-first+1)*(length-last);
  return {lines,all,daily,day,total,current,last,first,forecast,updated};
}
function usageLink(){
  const u=usageSummary(todayJst().slice(0,7));
  return '<button class="usage-link" data-page="usage"><strong>AI利用量</strong><span>'+
    (!u.all.calls?'集計待ち':'今月 '+yen(u.all.value)+'　'+numberLabel(u.all.calls)+' 回'+(u.all.excluded?'（未計算あり）':''))+
    '</span><b>詳細を表示　›</b></button>';
}
function usage(){
  const now=todayJst().slice(0,7),month=usageMonth||now,u=usageSummary(month);
  const months=[...new Set([now,...(data.operatorSettings||[]).filter(usageRow).map(x=>x.month).filter(x=>/^\d{4}-(0[1-9]|1[0-2])$/.test(x)&&x<=now)])].sort().reverse();
  const options=months.map(m=>'<option value="'+m+'" '+(m===month?'selected':'')+'>'+m.slice(0,4)+'年'+Number(m.slice(-2))+'月</option>').join('');
  const head=heading('AI利用量','BotのAPI料金の目安です。集計は日本時間です。',
    '<select class="field" id="usageMonth" aria-label="表示する月">'+options+'</select><button class="btn" id="usageRefresh">最新に更新</button>');
  const status='<p class="u-note" id="usageStatus" role="status">'+(u.updated?'最終記録　'+new Date(u.updated).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'}):'')+'</p>';
  const disclaimer='<p class="footnote">1ドル＝150円、標準の有料単価で換算。無料枠・税・クレジット・VM料金は含みません。ローカルAIのAPI料金は0円です。実際の請求額とは異なります。</p>';
  if(!u.all.calls)return head+status+'<section class="card u-empty"><h2>この月の記録はまだありません</h2><p>更新したBotがAIを使うと、約30秒後から集計を確認できます。「最新に更新」を押してください。</p><p>導入前の利用分は含まれません。</p></section>'+disclaimer;
  const period=u.current&&usageToday,rows=period?u.daily:u.lines,totals=period?u.day:u.all;
  const counted=u.all.value!=null,over=u.all.cost>monthlyGuide,ratio=Math.min(100,u.all.cost/monthlyGuide*100);
  const pace=u.current&&u.forecast!=null&&u.forecast>monthlyGuide;
  const stat=(name,value,note)=>'<div><span>'+name+'</span><strong>'+value+'</strong><small>'+note+'</small></div>';
  const group=(key,label)=>{
    const map=new Map();
    for(const r of rows){const k=key(r);if(!map.has(k))map.set(k,[]);map.get(k).push(r)}
    return [...map.values()].map(v=>({label:label(v[0]),...u.total(v)})).sort((a,b)=>b.cost-a.cost||b.calls-a.calls)
      .map(x=>'<div class="u-line"><div><strong>'+esc(x.label)+'</strong><small>'+numberLabel(x.calls)+' 回　入力 '+numberLabel(x.input)+' ／ 出力 '+numberLabel(x.output)+'</small></div><div><strong>'+yen(x.value)+'</strong>'+(x.excluded?'<small>'+x.excluded+' 回未計算</small>':'')+'</div></div>').join('')||'<p class="u-note">この期間の利用はありません。</p>';
  };
  return head+status+'<section class="card u-summary"><div class="u-numbers">'+
    stat(u.current?'今月の概算':'月間の概算',yen(u.all.value),numberLabel(u.all.calls)+' 回の呼び出し')+
    (u.current?stat('今日の概算',yen(u.day.value),numberLabel(u.day.calls)+' 回の呼び出し')+
    stat('月末の見込み',yen(u.forecast),u.first+'日からの平均で計算'):stat('集計開始',u.first+'日','この月の初回利用日'))+
    '</div><div class="u-meter'+(over||pace?' u-amber':'')+'"><div><span>月の目安　5,000円</span><b>'+
    (!counted?'算出できません':over?yen(u.all.cost-monthlyGuide)+' 超過':pace?'月末に目安を超える見込み':'残り '+yen(monthlyGuide-u.all.cost))+
    '</b></div><div class="u-track"><div style="width:'+ratio+'%"></div></div></div></section>'+
    '<p class="u-note">記録開始前の分は含みません。目安を超えてもゲームは停止しません。</p>'+
    (u.all.excluded?'<div class="banner warn">この月は単価未登録または使用量不明の '+u.all.excluded+' 回を金額と見込みから除外しています。</div>':'')+
    '<div class="u-tools"><h2>利用の内訳</h2>'+(u.current?'<div class="u-tabs"><button data-period="month" aria-pressed="'+!period+'">今月</button><button data-period="day" aria-pressed="'+period+'">今日</button></div>':'')+'</div>'+
    '<div class="u-columns"><section class="card"><h3>処理別</h3>'+group(r=>r.category,r=>usageLabels.get(r.category)||'その他')+'</section>'+
    '<section class="card"><h3>モデル別</h3>'+group(r=>r.provider+'/'+r.model,r=>(r.provider==='local'?'ローカル ／ ':'')+r.model)+
    '<p class="u-note">入力 '+numberLabel(totals.input)+'（うちキャッシュ '+numberLabel(totals.cached)+'）<br>出力 '+numberLabel(totals.output)+'（うち報告された思考分 '+numberLabel(totals.thoughts)+'）</p>'+
    '<p class="u-note">単位はトークンです。使用量不明 '+totals.missing+' 回 ／ エラー '+totals.failed+' 回</p></section></div>'+disclaimer;
}
document.addEventListener('change',e=>{
  if(e.target.id==='usageMonth'){usageMonth=e.target.value;usageToday=false;render()}
});
document.addEventListener('click',async e=>{
  if(e.target.dataset.period){usageToday=e.target.dataset.period==='day';render();return}
  if(e.target.id!=='usageRefresh')return;
  const button=e.target;button.disabled=true;button.textContent='更新中…';
  try{
    const res=await fetch(API_BASE+'/api/state',{cache:'no-store'});
    if(!res.ok)throw Error();
    const latest=await res.json();
    if(!Array.isArray(latest.operatorSettings))throw Error();
    data.operatorSettings=[...(data.operatorSettings||[]).filter(x=>!usageRow(x)),...latest.operatorSettings.filter(usageRow)];
    if(page==='usage')render();
  }catch{
    if(button.isConnected){button.disabled=false;button.textContent='最新に更新';$('#usageStatus').textContent='更新できませんでした。前回の集計を表示しています。'}
  }
});
let loreKind='keepers',loreId='',loreBusy=false;
const loreTabs={keepers:['店員','memories','人格・記憶','persona'],rooms:['部屋','traces','残された痕跡'],explorers:['探索者','contacts','外見・面識','appearance']};
const sensesLabels={sight:'視覚',sound:'聴覚',smell:'嗅覚',touch:'振動・触覚'};
const memoryTypes=['面識','印象','出来事','約束','恩義','信頼','不信','取引','返礼'];
const loreName=x=>[x.name||'未設定',x.code||x.id.slice(-7)].join(' ・ ');
function displayLook(x,items=data.items){
  const missing=(x.missingParts||[]).filter(p=>/^(?:両|左|右)?(?:眼|目|耳|腕|足|手|脚|髪|鼻|口|指|手の.{1,4}指|足の.{1,4}指)$/u.test(p));
  const worn=items.filter(i=>i.ownerId===x.id&&i.wornBy===x.id&&(!i.location||i.location==='explorer')&&!i.archived&&!i.voided);
  return [x.appearance,x.visibleChange,...worn.map(i=>i.name+'を着用'),missing.length?missing.join('・')+'を欠く':''].filter(Boolean).join('、');
}
function rememberLook(x,reason,items=data.items){
  const text=displayLook(x,items),history=x.appearanceHistory||[];
  if(history[0]?.text!==text&&(text||history.length))x.appearanceHistory=[{at:time(),text,reason},...history].slice(0,16);
}
function appearancePanel(x){
  const history=x.appearanceHistory||[];
  const source=x.appearanceOrigin||(x.appearance?'以前の設定':x.appearanceReviewedAt?'設定確認済み':'設定未確認');
  return '<section style="margin:16px 0"><span class="badge green">現在の外見</span><p>'+esc(displayLook(x)||'未設定')+'</p><div class="muted">基本外見の出典　'+esc(source)+'</div>'+
    '<details style="margin-top:12px"><summary style="cursor:pointer">外見の変化履歴　'+history.length+'件</summary>'+
    history.map(h=>'<p><small>'+esc(new Date(h.at).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'}))+'　'+esc(h.reason)+'</small><br>'+esc(h.text||'特徴なし')+'</p>').join('')+'</details></section>';
}
function loreJump(kind,x,label){
  return '<button type="button" class="btn small" style="margin-top:6px" data-lore-jump="'+kind+'" data-id="'+esc(x.id)+'">'+esc(label)+'</button>';
}
function lorePage(){
  const [title,prop,caption,profile]=loreTabs[loreKind];
  const list=data[loreKind].filter(x=>!x.voided&&!x.archived);
  const owner=list.find(x=>x.id===loreId)||list[0];
  loreId=owner?.id||'';
  const top=heading('記憶・痕跡','店員ごとの記憶や、部屋に残ったものを確認・修正します。','<button class="btn" data-lore="refresh">最新に更新</button>')+
    '<div class="actions" style="margin-bottom:16px">'+Object.entries(loreTabs).map(([k,v])=>'<button class="btn '+(k===loreKind?'primary':'')+'" data-tab-lore="'+k+'">'+v[0]+'</button>').join('')+'</div>';
  if(!owner)return top+empty('まだ'+title+'がいません','ゲーム内での生成後に表示されます。');
  const options=list.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===owner.id?'selected':'')+'>'+esc(loreKind==='keepers'?getName('room',x.roomId)+' ／ ':'')+esc(loreName(x))+'</option>').join('');
  const rows=owner[prop]||[];
  const intro=loreKind==='keepers'?'恩義と信頼は特別な値引きの判断に使われます。返礼済みの恩義は再利用できません。':loreKind==='rooms'?'書き置きは「視覚」の痕跡に残ります。新しい行動を確認するには「最新に更新」を押してください。隠し場所や暗証番号は書かないでください。':'着用品と外から分かる欠損は自動で反映されます。外見や痕跡は探索者に伝わります。秘密や運営用の情報は書かないでください。';
  return top+'<div class="card lore"><label><span class="field-label">'+title+'を選択</span><select id="lorePick">'+options+'</select></label>'+
    '<p class="footnote">'+intro+'</p>'+
    (profile==='appearance'?appearancePanel(owner):'')+
    (profile?'<form data-lore-form="profile">'+area(profile==='persona'?'性格・口調・接客姿勢':'基本外見（公開・160字まで）','text',owner[profile]||'',true,profile==='persona'?'未記入ならBotが補います':'例　古びた赤い外套を着ている')+
    (profile==='appearance'?area('現在の変化（公開・120字まで）','visibleChange',owner.visibleChange||'',true,'例　袖に泥が付いている。着用品と欠損は自動で反映します。'):'')+
    '<button class="btn small" type="submit">設定を保存</button></form>':'')+
    '<div class="card-head"><h2>'+caption+'　<span class="badge">'+rows.length+'件</span></h2><button data-lore="add" class="btn small primary">＋ 追加</button></div><div id="loreForm"></div>'+
    '<div class="lore-records">'+
    rows.map((r,i)=>{
      const x=data.explorers.find(a=>a.id===r.person);
      const who=x?loreName(x):r.person?'過去の探索者':'';
      const tag=sensesLabels[r.sense]||r.kind||'呼び名';
      return '<div class="lore-row"><div><span class="badge '+(r.spent?'amber':'green')+'">'+esc(tag)+(r.spent?' ・ 返礼済み':'')+'</span> '+esc(who)+'<p>'+esc(r.text)+'</p><small class="muted">'+esc(r.at?new Date(r.at).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'}):'')+'</small></div><div class="actions"><button class="btn small" data-lore="edit" data-i="'+i+'">編集</button><button data-lore="remove" class="btn small danger" data-i="'+i+'">削除</button></div></div>';
    }).join('')+'</div>'+(!rows.length?empty('まだ記録がありません','記録された内容がここに並びます。'):'')+'</div>';
}
function loreEdit(i){
  const [,prop]=loreTabs[loreKind];
  const owner=data[loreKind].find(x=>x.id===loreId);
  const row=owner[prop]?.[i]||{};
  const people=data.explorers.filter(x=>!x.voided&&x.id!==owner.id);
  const opts=entries=>entries.map(([a,b])=>'<option value="'+esc(a)+'" '+([row.person,row.kind,row.sense].includes(a)?'selected':'')+'>'+esc(b)+'</option>').join('');
  $('#loreForm').innerHTML='<form data-lore-form="'+i+'">'+
    (prop==='traces'?select('知覚','sense',opts(Object.entries(sensesLabels))):
      select('相手の探索者','person','<option value="">選択してください</option>'+opts(people.map(x=>[x.id,loreName(x)]))))+
    (prop==='memories'?select('記憶の種類','kind',opts(memoryTypes.map(k=>[k,k]))):'')+
    area(prop==='contacts'?'名乗った名前・通称':'内容','text',row.text,true)+
    '<div class="actions"><button class="btn primary">保存</button><button class="btn" type="button" data-lore="cancel">キャンセル</button></div></form>';
  $('#loreForm').scrollIntoView({block:'nearest'});
}
async function saveLore(mode,values){
  if(loreBusy)return;
  const collection=loreKind,[title,prop,detail,profile]=loreTabs[collection];
  const owner=data[collection].find(x=>x.id===loreId),target=owner?.[prop]?.[Number(mode)];
  if(!owner||(!values&&!window.confirm('この記録を削除しますか？')))return;
  const audit={id:id(),at:time(),action:'記憶・痕跡の'+(!values?'削除':'編集'),type:title,label:loreName(owner),details:detail,actor:$('#operator').textContent};
  loreBusy=true;
  try{
    data=await queuedSave(latest=>{
      const live=latest[collection].find(row=>row.id===owner.id&&usableRow(row));
      if(!live)throw Error('対象の記録は退避または削除されています。');
      const copy={...live,updatedAt:audit.at};
      if(mode==='profile'){
        const text=values.text.trim();
        if(profile==='appearance'){
          if(text.length>160||values.visibleChange.trim().length>120)throw Error('基本外見は160字、現在の変化は120字までです。');
          if(text!==(owner.appearance||'')||!live.appearanceOrigin){
            copy.appearance=text;copy.appearanceOrigin='運営設定';copy.appearanceReviewedAt=audit.at;
          }
          if(values.visibleChange.trim()!==(owner.visibleChange||''))copy.visibleChange=values.visibleChange.trim();
          rememberLook(copy,'運営による外見の編集',latest.items);
        }else copy[profile]=text.slice(0,280);
      }else{
        const rows=[...(live[prop]||[])];
        let i=-1;
        if(Number(mode)>=0){
          i=rows.findIndex(row=>target?.id?row.id===target.id:sameValue(row,target));
          if(i<0)throw Error('選んだ記録はすでに変更または削除されています。');
        }
        if(!values){
          if(!sameValue(rows[i],target))throw Error('削除対象の内容が変わりました。最新の内容を確認してください。');
          rows.splice(i,1);
        }else{
          if(!values.text.trim()||(prop!=='traces'&&!values.person))throw Error('内容と対象を確認してください。');
          if(prop==='contacts'&&rows.some((r,j)=>j!==i&&r.person===values.person))throw Error('この相手の呼び名はすでに登録されています。');
          const old=rows[i];
          if(old?.spent&&(old.kind!==values.kind||old.person!==values.person))throw Error('返礼済みの恩義は相手や種類を変更できません。');
          if(i<0&&rows.length>=({contacts:100,memories:80,traces:48})[prop])throw Error('古い記録を整理してください。');
          const entry={...old,...values,id:old?.id||id(),at:audit.at,text:values.text.trim().slice(0,prop==='contacts'?32:prop==='traces'?240:120)};
          if(i<0)rows.unshift(entry);else rows[i]=entry;
        }
        copy[prop]=rows;
      }
      return {[collection]:[copy],audit:[audit]};
    });
    if(page==='lore')render();
  }catch(e){alert(e.message)}finally{loreBusy=false}
}
document.addEventListener('submit',e=>{
  if(!e.target.matches('[data-lore-form]'))return;
  e.preventDefault();
  saveLore(e.target.dataset.loreForm,Object.fromEntries(new FormData(e.target)));
});
document.addEventListener('change',e=>{if(e.target.id==='lorePick'){loreId=e.target.value;render()}});
document.addEventListener('click',async e=>{
  const jump=e.target.closest('[data-lore-jump]');
  if(jump&&!loreBusy){page='lore';loreKind=jump.dataset.loreJump;loreId=jump.dataset.id;query='';render();return}
  const b=e.target.closest('[data-tab-lore],[data-lore]');if(!b||loreBusy)return;
  const a=b.dataset.lore;
  if(b.dataset.tabLore){loreKind=b.dataset.tabLore;loreId='';render()}
  if(a==='refresh'){try{await load();render()}catch(e){alert(e.message)}}
  if(a==='edit'||a==='add')loreEdit(a==='edit'?Number(b.dataset.i):-1);
  if(a==='cancel')$('#loreForm').innerHTML='';
  if(a==='remove')saveLore(b.dataset.i,null);
});
const rulingScopes={once:'今回限り',explorer:'探索者固有',room:'部屋固有',global:'共通判断基準'};
const rulingScope=x=>x.appliesTo??(x.reusable===false?'once':'global');
const rulingOn=x=>x.status==='approved'&&!x.disabled;
const rulingOpts=(entries,selected)=>entries.map(([k,v])=>'<option value="'+esc(k)+'" '+(k===selected?'selected':'')+'>'+esc(v)+'</option>').join('');
let rulingFilter='',rulingStatus='',editingRuling,rulingBusy=false;
function rulingList(){
  const cases=new Map((data.botHandoffs||[]).map(x=>[x.id,x]));
  const actors=new Map(data.explorers.map(x=>[x.id,personText(x)])),rooms=new Map(data.rooms.map(x=>[x.id,roomText(x)]));
  const rows=[];
  for(const x of data.aiRulings||[]){
    if(x.archived||x.voided||!['approved','disabled'].includes(x.status))continue;
    const scope=rulingScope(x),on=rulingOn(x),h=cases.get(x.sourceHandoffId)||{};
    if((rulingFilter&&scope!==rulingFilter)||(rulingStatus&&on!==(rulingStatus==='on')))continue;
    const a=x.explorerId||h.explorerId,r=x.roomId||h.roomId;
    const actor=actors.get(a)||a,room=rooms.get(r)||r;
    const target=scope==='explorer'?actor:scope==='room'?room:scope==='once'?[actor,room].filter(Boolean).join(' ／ '):'全体';
    if(!matchesWords(query,[x.sourceHandoffId,x.ruling,x.rationale,x.condition,x.requiredItem,actor,room,a,r,rulingScopes[scope]]))continue;
    const stamp=x.updatedAt||x.createdAt;
    const when=stamp?new Date(stamp).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'}):'';
    const field=(name,value)=>value?'<dt>'+name+'</dt><dd>'+esc(value)+'</dd>':'';
    rows.push({at:Date.parse(stamp)||0,html:'<article class="card ruling-card"><header><span class="badge '+(on?'on':'')+'">'+(on?(scope==='once'?'今回限り':'有効'):'無効')+'</span>'+
      (scope!=='once'||!on?'<span class="badge">'+esc(rulingScopes[scope])+'</span>':'')+'<strong>'+esc(target||'対象未設定')+'</strong></header>'+
      '<p>'+esc(x.ruling)+'</p><dl>'+field('理由',x.rationale)+field('適用条件',x.condition)+field('必須携帯品',x.requiredItem)+'</dl>'+
      '<footer><small>'+esc(x.sourceHandoffId?'受付 '+x.sourceHandoffId:'運営室で登録')+'　'+esc(when)+'</small>'+
      (a&&data.explorers.some(x=>x.id===a&&canAssist(x))?assistButton('give',a,'','運営操作'):'')+'<button class="btn small" data-ruling-edit="'+esc(x.id)+'">編集</button><button class="btn small" data-ruling-switch="'+esc(x.id)+'">'+(on?'無効化':'再有効化')+'</button></footer></article>'});
  }
  return {n:rows.length,html:rows.sort((a,b)=>b.at-a.at).map(x=>x.html).join('')||'<div class="card">該当する運営判断がありません。</div>'};
}
function rulingsPage(){
  const list=rulingList();
  return heading('運営判断','今回限りの判断は、その受付の再開時だけAIが参照します。',assistButton('give','','','探索者への運営操作')+'<button class="btn primary" data-ruling-new>＋ 判断を追加</button>')+
    '<section class="item-search"><input class="field" type="search" aria-label="運営判断を検索" id="rulingWords" placeholder="受付番号・探索者・部屋・判断内容" value="'+esc(query)+'">'+
    '<select id="rulingScopeFilter" aria-label="適用範囲">'+rulingOpts([['','全範囲'],...Object.entries(rulingScopes)],rulingFilter)+'</select>'+
    '<select id="rulingStatus" aria-label="有効状態">'+rulingOpts([['','すべての状態'],['on','有効（今回限りを含む）'],['off','無効']],rulingStatus)+'</select>'+
    '<button class="btn small" id="rulingReset">条件をクリア</button><span id="rulingCount" aria-live="polite">'+list.n+' 件</span></section>'+
    '<div class="ruling-list">'+list.html+'</div>';
}
function refreshRulings(){
  query=$('#rulingWords').value;rulingFilter=$('#rulingScopeFilter').value;rulingStatus=$('#rulingStatus').value;
  const list=rulingList();$('#rulingCount').textContent=list.n+' 件';$('.ruling-list').innerHTML=list.html;$('.ruling-list').scrollTop=0;setupLists();
}
const rForm=$('#rulingForm'),rDialog=$('#rulingEditor');
function chooseRulingTarget(){
  const scope=rForm.elements.appliesTo.value,person=scope==='explorer',needed=person||scope==='room';
  const h=data.botHandoffs?.find(x=>x.id===editingRuling.sourceHandoffId);
  const key=person?'explorerId':'roomId',target=rForm.elements.namedItem('target');
  $('#rulingTarget').hidden=!needed;target.disabled=!needed;target.required=needed;
  target.innerHTML=rulingOpts([['','対象を選択'],...(person?data.explorers:data.rooms).filter(x=>!x.archived&&!x.voided).map(x=>[x.id,person?personText(x):roomText(x)])],editingRuling[key]||h?.[key]);
}
function openRuling(row){
  editingRuling=row||{id:id(),status:'approved',createdAt:time(),appliesTo:'explorer'};
  $('#rulingTitle').textContent=row?'運営判断の編集':'運営判断の追加';
  $('#rulingNotice').textContent='';
  rForm.elements.appliesTo.innerHTML=rulingOpts(Object.entries(rulingScopes).filter(([k])=>k!=='once'||row?.sourceHandoffId),rulingScope(editingRuling));
  for(const key of ['ruling','rationale','condition','requiredItem'])rForm.elements[key].value=editingRuling[key]||'';
  chooseRulingTarget();rDialog.showModal();
}
async function storeRuling(row,action){
  if(rulingBusy)return;
  rulingBusy=true;
  for(const el of rForm.querySelectorAll('button'))el.disabled=true;
  try{
    const audit={id:id(),at:time(),action,type:'運営判断',label:row.sourceHandoffId||row.id,details:rulingScopes[rulingScope(row)],actor:$('#operator').textContent};
    const old=rDialog.open&&editingRuling._version?editingRuling:(data.aiRulings||[]).find(x=>x.id===row.id);
    const base={aiRulings:old?[old]:[]};
    const patch={aiRulings:[{...row,updatedAt:time()}],audit:[audit]};
    data=await queuedSave(latest=>rebaseEdits(base,patch,latest));
    rDialog.close();if(page==='rulings')render();
  }catch(e){if(e.latestState){
      data=e.latestState;
      const latest=data.aiRulings?.find(x=>x.id===row.id);
      if(rDialog.open&&latest){
        for(const key of ['ruling','rationale','condition','requiredItem']){
          if(rForm.elements[key].value.trim()===(editingRuling[key]||''))rForm.elements[key].value=latest[key]||'';
        }
        editingRuling=latest;
      }
    }
    if(rDialog.open)$('#rulingNotice').textContent=e.message;else alert(e.message)}
  finally{rulingBusy=false;for(const el of rForm.querySelectorAll('button'))el.disabled=false}
}
rDialog.addEventListener('cancel',e=>{if(rulingBusy)e.preventDefault()});
rForm.elements.appliesTo.addEventListener('change',chooseRulingTarget);
rForm.addEventListener('submit',e=>{
  e.preventDefault();
  const v=Object.fromEntries(new FormData(rForm)),scope=v.appliesTo;
  const row={...editingRuling,appliesTo:scope,reusable:scope!=='once'};
  for(const k of ['ruling','rationale','condition','requiredItem'])row[k]=v[k].trim();
  if(!row.ruling||!row.rationale)return $('#rulingNotice').textContent='判断と理由を入力してください。';
  if(scope==='explorer')row.explorerId=v.target;
  if(scope==='room')row.roomId=v.target;
  if(scope==='once'){
    const h=data.botHandoffs?.find(x=>x.id===row.sourceHandoffId);
    if(h){row.explorerId=h.explorerId;row.roomId=h.roomId}
  }
  storeRuling(row,editingRuling._version?'運営判断を編集':'運営判断を追加');
});
document.addEventListener('change',e=>{if(e.target.matches('#rulingScopeFilter,#rulingStatus'))refreshRulings()});
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-ruling-edit],[data-ruling-new],[data-ruling-switch],#rulingReset');
  if(!el||rulingBusy)return;
  if(el.id==='rulingReset'){$('#rulingWords').value=$('#rulingStatus').value=$('#rulingScopeFilter').value='';refreshRulings();return}
  if(el.hasAttribute('data-ruling-new'))return openRuling();
  const row=data.aiRulings?.find(x=>x.id===(el.dataset.rulingEdit||el.dataset.rulingSwitch));
  if(!row)return;
  if(el.dataset.rulingEdit)return openRuling(row);
  const disable=rulingOn(row),action=disable?'無効化':'再有効化';
  if(confirm('この運営判断を'+action+'しますか？'))storeRuling({...row,status:disable?'disabled':'approved',disabled:disable},'運営判断を'+action);
});
const listHosts={
  rulings:['.ruling-list'],
  explorers:[':scope > .table-wrap'], items:['#itemResults > .table-wrap','#itemResults > .library'], rooms:[':scope > .cards3',':scope > .library'],
  economy:['.dash-grid .quick-list'], maintenance:['.quick-list','.filter-row + .table-wrap'],
  history:['.quick-list','.timeline'], lore:['.lore-records'], dashboard:['.dash-grid .table-wrap','.dash-grid .quick-list']
};
function resizeLists(){
  const navHeight=$('#mobileNav').offsetHeight;
  for(const box of document.querySelectorAll('#main .record-scroll')){
    const top=box.getBoundingClientRect().top+window.scrollY;
    const height=window.innerHeight-navHeight;
    const primary=box.hasAttribute('data-main-list');
    const usable=height-top-(navHeight?14:24);
    box.style.setProperty('--list-height',Math.max(navHeight&&primary?135:185,Math.floor(primary ? usable : Math.min(height*.54,Math.max(usable,height*.4))))+'px');
    box.rangeUpdate?.();
  }
}
window.addEventListener('resize',resizeLists);
function bindRange(box){
  const label=page==='items'?$('#itemCount'):$('#main .toolbar-note');
  if(!label)return;
  if(box.classList.contains('library'))return;
  const rows=box.querySelectorAll(page==='rooms'?'article':'tbody tr');
  if(!rows.length)return;
  const suffix=page==='rooms'?' 部屋':' 件';
  const head=box.querySelector('thead');
  function update(){
    const frame=box.getBoundingClientRect();
    const top=frame.top+box.clientTop;
    const bottom=top+box.clientHeight;
    const from=top+(head?.offsetHeight||0);
    // Binary search tolerates different row heights and multi-column room cards.
    function lowerBound(before){
      let lo=0,hi=rows.length;
      while(lo<hi){const mid=(lo+hi)>>1;if(before(rows[mid].getBoundingClientRect()))lo=mid+1;else hi=mid}
      return lo;
    }
    const first=lowerBound(rect=>rect.bottom<=from+1);
    const last=lowerBound(rect=>rect.top<bottom-1);
    const value=(last>first && (first>0||last<rows.length)?(first+1)+'–'+last+' / ':'')+rows.length+suffix;
    if(label.textContent!==value)label.textContent=value;
  }
  let frame=0;
  box.rangeUpdate=update;
  box.addEventListener('scroll',()=>{
    if(!frame)frame=requestAnimationFrame(()=>{frame=0;if(box.isConnected)update()});
  },{passive:true});
}
function setupLists(saved=[]){
  const main=$('#main');
  const selectors=listHosts[page];
  if(!selectors)return;
  const primary=['items','explorers','rooms'].includes(page);
  const boxes=[...main.querySelectorAll(selectors.join(','))];
  boxes.forEach((box,i)=>{
    box.classList.add('record-scroll');
    box.tabIndex=0;
    box.setAttribute('role','region');
    box.setAttribute('aria-label',(box.closest('.card')?.querySelector('h2')?.textContent||$('#crumb').textContent)+' 一覧');
    if(primary){box.setAttribute('data-main-list','');bindRange(box)}
  });
  resizeLists();
  boxes.forEach((box,i)=>{
    if(saved[i]){
      box.scrollLeft=saved[i].x;
      box.scrollTop=saved[i].y;
      box.rangeUpdate?.();
    }
  });
}
const listScope=()=>[page,page==='lore'?loreKind+':'+loreId:'',page==='maintenance'?$('#maintKind')?.value:''].join('/');
function render(){
  const main=$('#main');
  const scope=listScope();
  const same=main.dataset.view===page;
  const saved=main.dataset.scope===scope?[...main.querySelectorAll('.record-scroll')].map(box=>({x:box.scrollLeft,y:box.scrollTop})):[];
  nav();
  folderBodies.clear();
  const view=({rulings:rulingsPage,lore:lorePage,usage:usage,dashboard:dashboard,explorers:explorers,rooms:rooms,items:items,economy:economy,history:history,maintenance:maintenance,void:voidPage})[page]||dashboard;
  main.dataset.view=page;
  main.innerHTML=view();
  main.dataset.scope=listScope();
  if(!same)window.scrollTo(0,0);
  setupLists(saved);
}
function dashboard(){let active=data.explorers.filter(x=>!x.archived&&x.status==='探索中'),needs=data.explorers.filter(x=>!x.archived&&(!x.locationId||!x.status)),recent=data.audit.slice(0,6);return heading('ダッシュボード','共有ダンジョンと探索記録の現在地',btn('バックアップ','export-data')+btn('読み込む','import-data')+btn('＋ 探索者を登録','add-explorer','primary')+btn('＋ 部屋を登録','add-room'))+
usageLink()+'<div class="grid stats"><div class="card"><div class="stat-label">探索中の探索者</div><div class="stat-num">'+active.length+'</div><div class="stat-note">全探索者 '+data.explorers.length+' 名</div></div><div class="card"><div class="stat-label">登録済みの部屋</div><div class="stat-num">'+data.rooms.filter(x=>!x.voided).length+'</div><div class="stat-note">共有ダンジョン</div></div><div class="card"><div class="stat-label">記録中のアイテム</div><div class="stat-num">'+data.items.filter(x=>!x.voided).length+'</div><div class="stat-note">所持・残留を含む</div></div><div class="card"><div class="stat-label">要確認</div><div class="stat-num">'+needs.length+'</div><div class="stat-note">位置または状態が未設定</div></div></div><div class="grid dash-grid"><section class="card"><div class="card-head"><h2>探索中の探索者</h2><button class="link" data-page="explorers">一覧を見る</button></div>'+(active.length?'<div class="table-wrap"><table><thead><tr><th>名前</th><th>現在位置</th><th>所持金</th><th>通過扉</th></tr></thead><tbody>'+active.slice(0,8).map(x=>'<tr><td class="name">'+esc(x.name)+'</td><td>'+esc(getName('room',x.locationId))+'</td><td>'+fmt(x.money)+'</td><td>'+esc(x.passedDoors??0)+' 枚</td></tr>').join('')+'</tbody></table></div>':empty('探索者の記録はまだありません','登録するとここに表示されます。'))+'</section><section class="card"><div class="card-head"><h2>最近の更新</h2><button class="link" data-page="history">履歴を見る</button></div>'+(recent.length?'<div class="quick-list">'+recent.map(x=>'<div class="quick-item"><div><strong>'+esc(x.label)+'</strong><small>'+esc(x.action)+' · '+new Date(x.at).toLocaleString('ja-JP')+'</small></div>'+statusBadge(x.type)+'</div>').join('')+'</div>':empty('更新履歴はありません','記録を保存すると履歴に残ります。'))+'</section></div><p class="footnote">サイトは記録の閲覧・編集を行い、扉の開放やゲーム進行はDiscord Bot側で処理します。</p>'}
function searchbar(extra){return '<div class="searchbar"><input class="field" data-search placeholder="名前・メモを検索" value="'+esc(query)+'"><span class="toolbar-note">'+extra+'</span></div>'}
function explorers(){let list=data.explorers.filter(x=>!x.archived&&(!query||JSON.stringify(x).toLowerCase().includes(query.toLowerCase())));return heading('探索者','状態・所持金・身体状態・訪問記録を管理',assistButton('give','','','探索者への運営操作')+btn('＋ 探索者を登録','add-explorer','primary'))+searchbar(list.length+' 件')+(list.length?'<div class="table-wrap"><table><thead><tr><th>名前 / 人物設定</th><th>状態</th><th>現在位置</th><th>所持金</th><th>通過扉</th><th>操作</th></tr></thead><tbody>'+list.map(x=>'<tr><td><div class="name">'+esc(x.name)+(x.adminExplorer===true?' <span class="badge green">現人神</span>':'')+'</div><div class="muted" title="'+esc(x.personality||'')+'">'+esc(x.personality||'人物設定なし')+'</div><div class="muted">'+esc(displayLook(x)||'外見未設定')+'</div>'+loreJump('explorers',x,'外見・履歴')+'</td><td>'+statusBadge(x.status)+'</td><td>'+esc(getName('room',x.locationId))+'</td><td>'+fmt(x.money)+'</td><td>'+esc(x.passedDoors??0)+' 枚</td><td><div class="row-actions">'+(canAssist(x)?assistButton('give',x.id,'','運営操作'):'')+'<button class="btn small" data-edit="explorer" data-id="'+x.id+'">編集</button></div></td></tr>').join('')+'</tbody></table></div>':empty('該当する探索者はいません','検索語を変えるか、新しい探索者を登録してください。'))}
// Keep folder state in this browser tab. Render large tables only when opened.
const folderViews={items:{flat:false,open:new Set()},rooms:{flat:false,open:new Set()}};
const folderBodies=new Map();
const inPlay=x=>!x.voided&&!x.archived;
const isExploring=x=>inPlay(x)&&x.status==='探索中';
const depthOf=r=>r.depth!=null&&String(r.depth).trim()!==''&&Number.isFinite(Number(r.depth))?Number(r.depth):null;
const depthText=r=>depthOf(r)===null?'深度未設定':'深度 '+depthOf(r);
const roomText=r=>r?[depthText(r),r.name||'部屋',r.code||String(r.id).slice(-6)].join(' · '):'部屋未設定';
const personText=a=>a?(a.name||'名前未設定')+' · '+String(a.id).slice(-6):'探索者未設定';
function groupRows(rows,key){
  const groups=new Map();
  for(const row of rows){const k=key(row);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(row)}
  return groups;
}
function folder(key,title,count,body,expand=false,hint=''){
  const open=expand||folderViews[page].open.has(key);
  folderBodies.set(key,body);
  return '<details class="record-folder" data-folder="'+esc(key)+'"'+(open?' open':'')+'><summary><span class="folder-mark" aria-hidden="true"></span><span class="folder-title">'+esc(title)+(hint?'<small>'+esc(hint)+'</small>':'')+'</span><span class="folder-count">'+esc(count)+'</span></summary><div class="folder-body">'+(open?body():'')+'</div></details>';
}
document.addEventListener('toggle',e=>{
  const box=e.target;
  if(!box.isConnected||!box.matches?.('details[data-folder]'))return;
  const key=box.dataset.folder,body=box.lastElementChild;
  if(box.open&&!body.hasChildNodes()&&folderBodies.has(key))body.innerHTML=folderBodies.get(key)();
  if(!query.trim()&&!(page==='items'&&(itemRank||itemPlace))){
    if(box.open)folderViews[page].open.add(key);else folderViews[page].open.delete(key);
  }
},true);
function folderBar(label){
  const flat=folderViews[page].flat;
  return '<div class="folder-bar"><strong>'+esc(label)+'</strong><div class="actions">'+(flat?'':'<button class="btn small" data-fold-all>すべて閉じる</button>')+'<button class="btn small" data-flat>'+(flat?'フォルダ表示':'一覧表示')+'</button></div></div>';
}
document.addEventListener('click',e=>{
  if(e.target.closest('[data-fold-all]')){
    folderViews[page].open.clear();
    for(const d of document.querySelectorAll('#main details[data-folder][open]'))d.open=false;
    $('#main .record-scroll')?.scrollTo(0,0);
  }
  if(e.target.closest('[data-flat]')){
    folderViews[page].flat=!folderViews[page].flat;
    render();$('#main .record-scroll')?.scrollTo(0,0);
  }
});
function roomCards(list,present){
  const duplicate=new Set([...groupRows(data.explorers.filter(isExploring),x=>x.name)].filter(([,actors])=>actors.length>1).map(([name])=>name));
  return '<div class="grid cards3">'+list.map(r=>{
    const here=present.get(r.id)||[];
    const keeper=data.keepers.find(k=>inPlay(k)&&k.roomId===r.id&&k.id===r.keeperId)||data.keepers.find(k=>inPlay(k)&&k.roomId===r.id);
    if(r.eventRun)return '<article class="card room-card"><div class="card-head"><h3>'+esc(r.name)+'</h3>'+btn('編集','edit-room:'+esc(r.id),'small')+'</div><div class="room-meta">'+esc(r.code)+' · 滞在 '+here.length+'人 '+esc(here.map(personText).join('、'))+'</div><p>'+esc(getName('room',r.eventRun.sourceId))+' の扉 '+esc(r.eventRun.doorNumber)+' → '+esc(getName('room',r.eventRun.destinationId))+'</p><div class="room-meta">'+esc(r.description||'')+'</div></article>';
    return '<article class="card room-card"><div class="card-head"><div><h3>'+esc(r.name||'部屋')+'</h3><div class="room-meta">'+esc(depthText(r))+' · '+esc(r.code||'識別情報なし')+'</div></div><div class="actions">'+assistButton('move','',r.id,'ここへ移動')+btn('編集','edit-room:'+esc(r.id),'small')+'</div></div>'+
      '<div class="room-meta"><span class="badge '+(here.length?'green':'')+'">滞在 '+here.length+'人</span> '+esc(here.map(x=>duplicate.has(x.name)?personText(x):x.name).join('、'))+'</div>'+
      '<div class="room-meta">店員　'+esc(keeper?.name||'未設定')+'</div>'+
      '<div class="room-meta">生成者：'+esc(getName('explorer',r.creatorId))+'　訪問者：'+esc((r.visitorIds||[]).map(id=>getName('explorer',id)).filter(x=>x!=='—').join('、')||'—')+'</div>'+loreJump('rooms',r,'痕跡 '+(r.traces||[]).length+' 件')+'<div class="doors">'+[0,1,2].map(i=>{let d=(r.doors||[])[i]||{};return '<div class="door"><strong>扉 '+(i+1)+' · '+esc(d.status||'未設定')+'</strong><span>'+esc(d.destinationId?getName('room',d.destinationId):d.warpTo?'ワープ先 '+d.warpTo:'未開封')+'</span></div>'}).join('')+'</div></article>'
  }).join('')+'</div>';
}
const doorRangeDefaults={cheapMin:50,cheapMax:200,normalMin:500,normalMax:1000,highMin:2000,highMax:20000};
function validDoorRanges(r){
  return Object.keys(doorRangeDefaults).every(k=>Number.isSafeInteger(r[k])&&r[k]>=0) &&
    r.cheapMin<=r.cheapMax && r.cheapMax<r.normalMin && r.normalMin<=r.normalMax && r.normalMax<r.highMin && r.highMin<=r.highMax;
}
function currentDoorRanges(rows){
  const row=rows?.find(r=>r.id==='door-price-ranges');
  return row&&validDoorRanges(row)?row:doorRangeDefaults;
}
const defaultDoorDepths={cheapEnd:24,normalEnd:74,highEnd:null,caps:[]};
const doorBands=[['cheap','最安'],['normal','普通'],['high','最高']];
function validDoorDepths(row){
  const ends=doorBands.map(([key])=>row[key+'End']);
  const whole=n=>Number.isSafeInteger(n)&&n>=0;
  return ends.includes(null)&&ends.every(n=>n===null||whole(n))&&Array.isArray(row.caps)&&
    row.caps.every((c,i)=>c&&whole(c.through)&&whole(c.max)&&(!i||c.through>row.caps[i-1].through));
}
function currentDoorDepths(rows){
  const row=rows?.find(r=>r.id==='door-depth-rules');
  return row&&validDoorDepths(row)?row:defaultDoorDepths;
}
function doorCapRow(cap={}){
  return '<div data-cap-row style="display:flex;align-items:end;flex-wrap:wrap;gap:8px;margin:8px 0">'+
    [['through','適用する最終層'],['max','上限（万円）']].map(([key,label])=>'<label style="flex:1;min-width:7em"><span class="field-label">'+label+'</span><input class="field" data-cap="'+key+'" type="number" min="0" step="1" required value="'+(cap[key]??'')+'"></label>').join('')+
    '<button type="button" class="btn small" data-cap-remove>削除</button></div>';
}
document.addEventListener('click',e=>{
  const form=e.target.closest('#doorPriceRanges');
  if(!form)return;
  if(e.target.closest('[data-cap-add]')){
    const list=form.querySelector('[data-cap-list]');
    list.insertAdjacentHTML('beforeend',doorCapRow());
    list.lastElementChild.querySelector('input').focus();
  }else if(e.target.closest('[data-cap-remove]'))e.target.closest('[data-cap-row]').remove();
});
function doorRangeForm(){
  const ranges=currentDoorRanges(data.operatorSettings);
  const depths=currentDoorDepths(data.operatorSettings);
  const fields=doorBands.map(([key,label])=>
    '<fieldset style="min-width:0;margin:0 0 10px;border:1px solid #dce6de;border-radius:8px;padding:10px"><legend>'+label+'</legend><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">'+
    [['Min','下限'],['Max','上限']].map(([suffix,title])=>'<label><span class="field-label">'+title+'（万円）</span><input class="field" type="number" min="0" step="1" required aria-label="'+label+'の'+title+'（万円）" name="'+key+suffix+'" value="'+ranges[key+suffix]+'"></label>').join('')+'</div><label><span class="field-label">出現する最終層（空欄は無制限）</span><input class="field" type="number" min="0" step="1" name="'+key+'End" aria-label="'+label+'の最終層" value="'+(depths[key+'End']??'')+'"></label></fieldset>').join('');
  return '<details class="card" id="doorPriceSettings"><summary style="padding:14px 18px;cursor:pointer"><strong>扉の価格帯を設定</strong></summary>'+
    '<form id="doorPriceRanges" style="padding:0 18px 16px;max-width:40rem"><p class="field-hint">次の価格抽選から適用します。入口は0層です。指定した層まで出現します。奥でも扉を選べるよう、少なくとも1種類の最終層は空欄にしてください。普通の扉は出現対象の深度50まで最低1枚です。最高の扉は、深くなるほど設定した上限に近づきます。</p>'+
    fields+'<fieldset style="min-width:0;margin:0 0 12px;padding:10px;border:1px solid #dce6de;border-radius:8px"><legend>階層ごとの料金上限</legend>'+
    '<p class="field-hint">例：5層まで100万円、10層まで300万円とすると、6〜10層は300万円まで。最後の指定より奥は通常料金です。上限が価格帯の下限を下回る場合も、扉の種類を保って料金を上限まで下げます。</p>'+
    '<div data-cap-list data-original="'+esc(JSON.stringify(depths.caps))+'">'+depths.caps.map(doorCapRow).join('')+'</div><button type="button" class="btn small" data-cap-add>上限を追加</button></fieldset>'+
    '<button type="submit" class="btn primary">価格帯を保存</button> <span role="status" aria-live="polite"></span></form></details>';
}
document.addEventListener('submit',async e=>{
  const form=e.target;
  if(form.id!=='doorPriceRanges')return;
  e.preventDefault();
  const fields=Object.keys(doorRangeDefaults).map(k=>form.elements.namedItem(k));
  const button=form.querySelector('[type="submit"]'),status=form.querySelector('[role="status"]');
  if(button.disabled||!form.reportValidity())return;
  const depthEdits={};
  const depths={};
  for(const [key] of doorBands){
    const f=form.elements.namedItem(key+'End'),n=f.value===''?null:f.valueAsNumber;
    depths[f.name]=n;
    if(n!==(f.defaultValue===''?null:Number(f.defaultValue)))depthEdits[f.name]=n;
  }
  const originalCaps=form.querySelector('[data-cap-list]').dataset.original;
  depths.caps=[...form.querySelectorAll('[data-cap-row]')].map(r=>({through:r.querySelector('[data-cap=through]').valueAsNumber,max:r.querySelector('[data-cap=max]').valueAsNumber})).sort((a,b)=>a.through-b.through);
  if(JSON.stringify(depths.caps)!==originalCaps)depthEdits.caps=depths.caps;
  const depthError='最終層は0以上の整数で、少なくとも1種類は無制限にしてください。料金上限には重複しない最終層と0以上の整数の金額が必要です。';
  if(!validDoorDepths(depths)){status.textContent=depthError;return}
  const values=Object.fromEntries(fields.map(f=>[f.name,f.valueAsNumber]));
  const edits=Object.fromEntries(fields.filter(f=>Number(f.defaultValue)!==f.valueAsNumber).map(f=>[f.name,f.valueAsNumber]));
  const invalid='各価格は0以上の整数で、下限を上限以下にし、最安・普通・最高の範囲が重ならないようにしてください。';
  if(!validDoorRanges(values)){status.textContent=invalid;return}
  if(!Object.keys(edits).length&&!Object.keys(depthEdits).length){status.textContent='価格帯は保存済みの設定と同じです。';return}
  const controls=[...form.querySelectorAll('input,button')];
  controls.forEach(f=>f.disabled=true);status.textContent='保存中…';
  const auditId=id(),at=time(),actor=$('#operator').textContent;
  try{
    data=await queuedSave(latest=>{
      const previous=latest.operatorSettings?.find(row=>row.id==='door-price-ranges');
      const row={...currentDoorRanges(latest.operatorSettings),...edits,id:'door-price-ranges',_version:previous?._version||0};
      if(!validDoorRanges(row))throw Error(invalid);
      const details='最安 '+row.cheapMin+'〜'+row.cheapMax+'、普通 '+row.normalMin+'〜'+row.normalMax+'、最高 '+row.highMin+'〜'+row.highMax+'万円';
      const updates=Object.keys(edits).length?[row]:[];
      let summary=details;
      if(Object.keys(depthEdits).length){
        const previousDepth=latest.operatorSettings?.find(r=>r.id==='door-depth-rules');
        const current=currentDoorDepths(latest.operatorSettings);
        if(depthEdits.caps&&JSON.stringify(current.caps)!==originalCaps)throw Error('他の運営者が階層別上限を更新しました。再読み込みして確認してください。');
        const merged={...current,...depthEdits,id:'door-depth-rules',_version:previousDepth?._version||0};
        if(!validDoorDepths(merged))throw Error(depthError);
        updates.push(merged);
        summary+=' ／ 最終層 '+doorBands.map(([key,label])=>label+' '+(merged[key+'End']??'無制限')).join('、')+' ／ 上限 '+(merged.caps.map(c=>c.through+'層まで'+c.max+'万円').join('、')||'なし');
      }
      return {operatorSettings:updates,audit:[{id:auditId,at,action:'扉の価格帯を変更',type:'ダンジョン',label:'扉の価格帯',details:summary,actor}]};
    });
    if(page==='rooms'){render();$('#doorPriceSettings').open=true;$('#doorPriceRanges [role="status"]').textContent='保存しました。次の価格抽選から適用します。'}
  }catch(err){status.textContent=err.message}finally{controls.forEach(f=>f.disabled=false)}
});

function rooms(){
  folderBodies.clear();
  const present=groupRows(data.explorers.filter(isExploring),x=>x.locationId);
  const exact=searchKey(query).trim().match(/^(?:深度\s*(\d+)|第?\s*(\d+)\s*層)$/);
  const list=data.rooms.filter(r=>inPlay(r)&&(exact?depthOf(r)===Number(exact[1]||exact[2]):!query||matchesWords(query,[JSON.stringify(r),roomText(r),'深度'+depthOf(r),
    ...(present.get(r.id)||[]).map(x=>x.name),...data.keepers.filter(k=>inPlay(k)&&k.roomId===r.id).map(k=>k.name)])));
  const groups=[...groupRows(list,depthOf)].sort(([a],[b])=>a===null?1:b===null?-1:a-b);
  const intro=heading('ダンジョン','深度・部屋名・識別コード・滞在中の探索者・店員で検索できます。',data.rooms.some(r=>r.isInitial&&inPlay(r))?'':btn('＋ 入口を登録','add-room','primary'))+
    doorRangeForm()+searchbar(list.length+' 部屋').replace('名前・メモを検索','深度・部屋・コード・探索者・店員')+
    '<div class="banner">入口は運営が登録します。扉が開くと行き先の部屋が生成されます。深度が5の倍数のときは入口に帰還できます。</div>';
  if(!list.length)return intro+empty(query?'該当する部屋がありません':'部屋の記録はまだありません',query?'検索条件を変えてください。':'最初の入口部屋を登録してください。');
  const flat=folderViews.rooms.flat;
  return intro+folderBar(flat?'部屋一覧':'深度別 · '+groups.length+' グループ')+(flat?roomCards(groups.flatMap(g=>g[1]),present):
    '<div class="library">'+groups.map(([depth,rows])=>{
      const n=rows.reduce((sum,r)=>sum+(present.get(r.id)?.length||0),0);
      return folder('depth/'+depth,depthText(rows[0])+(rows.some(r=>r.isInitial)?'　入口':''),rows.length+' 部屋',()=>roomCards(rows,present),!!query.trim(),'滞在 '+n+' 人');
    }).join('')+'</div>');
}
function itemLibrary(list){
  folderBodies.clear();
  if(!list.length)return itemRows(list);
  if(folderViews.items.flat)return folderBar('アイテム一覧')+itemRows(list);
  const places=new Map([['catalog','採用済みアイテム'],['explorer','探索者の所持品'],['shop','売買所'],['room','部屋のアイテム'],['saving','設置中の貯蓄'],['other','所在未設定']]);
  const byPlace=groupRows(list,x=>places.has(x.location)?x.location:'other');
  const byId=rows=>new Map(rows.map(r=>[r.id,r]));
  const people=byId(data.explorers),rooms=byId(data.rooms),keepers=byId(data.keepers);
  const search=!!(query.trim()||itemRank||itemPlace);
  const subKey=x=>x.location==='catalog'?x.rank||'未設定':x.location==='explorer'?x.ownerId:
    x.location==='shop'?JSON.stringify([x.roomId,x.shopKeeperId]):x.roomId;
  const title=x=>x.location==='catalog'?subKey(x):x.location==='explorer'?personText(people.get(x.ownerId)):
    roomText(rooms.get(x.roomId))+(x.location==='shop'?' / '+(keepers.get(x.shopKeeperId)?.name||'店員未設定'):'');
  return folderBar('所在別')+'<div class="library">'+[...places].map(([key,label])=>{
    const rows=byPlace.get(key);
    // Keep the location folders in the same order after filtering.
    if(!rows)return '';
    const groups=[...groupRows(rows,subKey).values()].sort(([a],[b])=>key==='catalog'?RANKS.indexOf(a.rank)-RANKS.indexOf(b.rank):title(a).localeCompare(title(b),'ja',{numeric:true}));
    const hint={catalog:'ランク',explorer:'探索者',shop:'店員',room:'部屋',saving:'部屋'}[key];
    return folder(key,label,rows.length+' 件',()=>key==='other'?itemRows(rows):groups.map(items=>{
      const first=items[0];
      return folder(key+'/'+subKey(first),title(first),items.length+' 件',()=>
        (key==='shop'&&first.shopKeeperId?'<button class="btn small shop-buy" data-bulk="'+esc(first.shopKeeperId)+'">この売買所でまとめ買い</button>':'')+itemRows(items),search);
    }).join(''),search,hint?hint+'別 · '+groups.length:'');
  }).join('')+'</div>';
}
// Use the same price keys, physical stock and eligibility rules as bot/src/shop.js.
const tradeKey=x=>x.catalogKey||x.name?.toLocaleLowerCase('ja');
const isUnit=x=>Boolean(x.resale||x.recoveredBy||x.sourceEventId);
const hasPrice=x=>x.price!==''&&x.price!=null;
const natural=n=>Number.isSafeInteger(n)&&n>=0;
const firstRange=rank=>({リター:[0,5],ジャンク:[3,50],コモン:[50,500],レア:[500,1000],エピック:[1000,100000]})[String(rank||'').replace(/^.*?\s/,'')];
function stores(state){
  const keepers=groupRows(state.keepers.filter(inPlay),k=>k.roomId);
  return state.rooms.filter(inPlay).map(room=>{
    const list=keepers.get(room.id)||[];
    return {room,keeper:list.find(k=>k.id===room.keeperId)||list[0]};
  }).filter(x=>x.keeper).sort((a,b)=>roomText(a.room).localeCompare(roomText(b.room),'ja',{numeric:true}));
}
function shopRows(state,store){
  if(!store)return [];
  const active=state.items.filter(inPlay);
  const limited=new Set(active.filter(x=>x.location==='catalog'&&x.eventOnly===true).flatMap(x=>[eventKey(x.name),eventKey(x.catalogKey)]).filter(Boolean));
  const prices=new Map();
  for(const x of active)if(hasPrice(x)&&!prices.has(tradeKey(x)))prices.set(tradeKey(x),Number(x.price));
  return active.filter(x=>x.location==='shop'&&x.roomId===store.room.id&&x.shopKeeperId===store.keeper.id&&x.name&&
    (isUnit(x)||(!limited.has(eventKey(x.name))&&!limited.has(eventKey(x.catalogKey))))).map(x=>({
      x,key:tradeKey(x),fixed:prices.get(tradeKey(x)),unit:isUnit(x),bounds:firstRange(x.rank)
    }));
}
function checkout(state,who,where,entries){
  const actor=state.explorers.find(x=>x.id===who&&isExploring(x));
  const store=stores(state).find(s=>s.keeper.id===where);
  if(!actor||!store||actor.locationId!==store.room.id)throw Error('探索者の現在地と売買所を確認してください。');
  const {room,keeper}=store;
  const goods=new Map(shopRows(state,store).map(row=>[row.x.id,row]));
  const balance=Number(actor.money||0),prices=new Map(),lines=[];
  let total=0,count=0;
  for(const {itemId,qty,price} of entries){
    const row=goods.get(itemId);
    if(!row)throw Error('商品の取り扱いが変わりました。');
    goods.delete(itemId);
    const {x,key,fixed,unit,bounds}=row;
    if(!natural(qty)||!qty)throw Error(x.name+'の数量を確認してください。');
    if(!natural(price))throw Error(x.name+'の単価を万円単位の整数で入力してください。');
    if((fixed!=null&&price!==fixed)||(hasPrice(x)&&price!==Number(x.price))||(prices.has(key)&&prices.get(key)!==price))throw Error(x.name+'の共通価格を確認してください。');
    if(fixed==null&&bounds&&(price<bounds[0]||price>bounds[1]))throw Error(x.name+'は'+bounds.join('〜')+'万円の範囲で入力してください。');
    prices.set(key,price);
    count+=qty;total+=qty*price;
    lines.push({itemId,name:x.name,qty,price,initial:fixed==null,unit,requiresPlacement:stationaryItem(x),rank:x.rank,effect:x.effect,storedAmount:x.storedAmount,conditionNote:x.conditionNote,key});
  }
  if(!count)throw Error('購入する商品の数量を入力してください。');
  if(!natural(total)||!natural(balance)||!natural(count)||(keeper.money!=null&&!Number.isSafeInteger(Number(keeper.money)+total)))throw Error('金額または数量を確認してください。');
  if(total>balance)throw Error('所持金が'+fmt(total-balance)+'不足しています。');
  if(count>10000)throw Error('一度に保存できる量を超えています。購入を分けてください。');
  return {who,where,roomId:room.id,buyer:personText(actor),shop:roomText(room)+' / '+keeper.name,balance,total,count,lines};
}
// Build a single versioned patch without mutating the displayed world.
function purchasePatch(state,order,transaction){
  const {who,where,roomId,lines,total,balance,count}=order,at=time();
  const actor={...state.explorers.find(x=>x.id===who),money:balance-total,updatedAt:at};
  const keeper={...state.keepers.find(x=>x.id===where),updatedAt:at};
  if(keeper.money!=null)keeper.money=Number(keeper.money)+total;
  const prices=new Map(lines.map(line=>[line.key,line.price]));
  const changed=new Map(),copies=[],sources=new Map(state.items.map(x=>[x.id,x]));
  for(const x of state.items)if(inPlay(x)&&prices.has(tradeKey(x))&&!hasPrice(x))changed.set(x.id,{...x,price:prices.get(tradeKey(x))});
  let size=0;
  // The API accepts at most 1,500,000 characters per write.
  const inventory=[...(keeper.inventory||[])],sold=new Set();
  for(const {itemId,qty,price,unit,key} of lines){
    const x={...sources.get(itemId),price,updatedAt:at};
    changed.set(itemId,x);
    const owned={location:'explorer',ownerId:who,roomId:stationaryItem(x)?roomId:'',obtainedFromKeeperId:where,boughtAt:at};
    // The selected resale/recovered item changes hands once. Extra units use
    // product attributes only, never the original's funds, wear or event history.
    if(unit){
      sold.add(x.id);delete x.shopKeeperId;Object.assign(x,owned);
    }else if(!inventory.some(v=>(v?.id||v)===itemId)){
      inventory.push(itemId);
    }
    const additional=unit?qty-1:qty;
    for(let i=0;i<additional;i++){
      const copy={id:id(),name:x.name,rank:x.rank,effect:x.effect,price,catalogKey:key,createdAt:at,...owned};
      if(!unit&&x.name==='貯金箱'&&x.storedAmount>0){copy.storedAmount=x.storedAmount;delete x.storedAmount}
      size+=JSON.stringify(copy).length;
      if(size>1500000)throw Error('保存データが大きすぎます。購入を分けてください。');
      copies.push(copy);
    }
  }
  keeper.inventory=inventory.filter(v=>!sold.has(v?.id||v));
  const summary=lines.map(l=>l.name+' × '+l.qty+'（単価 '+fmt(l.price)+(l.unit&&l.qty>1?'、追加 '+(l.qty-1)+'点':'')+'）').join('、');
  const important=m=>!m.spent&&['恩義','信頼','不信','約束'].includes(m.kind);
  keeper.memories=[{id:id(),person:who,kind:'取引',text:(summary+'を販売した。').slice(0,240),at},...(keeper.memories||[])]
    .sort((a,b)=>Number(important(b))-Number(important(a))).slice(0,80);
  const details=order.buyer+' / '+order.shop+' / '+summary+' / 計 '+count+'点 '+fmt(total)+' / 所持金 '+fmt(balance)+' → '+fmt(actor.money);
  const event={id:transaction,kind:'取引',title:'まとめ買い',description:details,at,amount:total,explorerId:who,roomId,keeperId:where,
    purchases:lines.map(({itemId,name,qty,price,unit})=>({itemId,name,qty,price,...(unit?{additionalQty:qty-1}:{})}))};
  const audit={id:id(),at,action:'まとめ買い',type:'explorer',label:actor.name,details,actor:$('#operator').textContent};
  const body=JSON.stringify({_revision:state._revision,explorers:[actor],keepers:[keeper],items:[...changed.values(),...copies],events:[event],audit:[audit]});
  if(body.length>1500000)throw Error('保存データが大きすぎます。購入を分けてください。');
  return body;
}
let buying=null;
const buyDialog=$('#bulk');
const buyOption=(value,label)=>'<option value="'+esc(value)+'">'+esc(label)+'</option>';
function startPurchase(where='',who=''){
  const shops=stores(data);
  buying={shops,rows:[],review:null,busy:false,transaction:id()};
  $('#buyWho').innerHTML=buyOption('','探索者を選択')+data.explorers.filter(isExploring).map(a=>
    buyOption(a.id,personText(a)+' / '+fmt(a.money||0)+' / '+roomText(data.rooms.find(r=>r.id===a.locationId)))).join('');
  $('#buyWhere').innerHTML=buyOption('','売買所を選択')+shops.map(s=>buyOption(s.keeper.id,roomText(s.room)+' / '+s.keeper.name)).join('');
  $('#buyWhere').value=shops.some(s=>s.keeper.id===where)?where:'';
  $('#buyWho').value=who;
  $('#buyEdit').hidden=false;$('#buyReview').hidden=true;
  $('#buyBack').hidden=true;$('#buyNext').textContent='内容を確認';$('#buyTitle').textContent='まとめ買い';
  displayStock(false);
  if(!buyDialog.open)buyDialog.showModal();
}
function displayStock(fromActor){
  const actor=data.explorers.find(x=>x.id===$('#buyWho').value);
  if(fromActor&&actor)$('#buyWhere').value=buying.shops.find(s=>s.room.id===actor.locationId)?.keeper.id||'';
  const store=buying.shops.find(s=>s.keeper.id===$('#buyWhere').value);
  if(!fromActor&&actor&&actor.locationId!==store?.room.id)$('#buyWho').value='';
  const presentIds=new Set(data.explorers.filter(a=>a.locationId===store?.room.id).map(a=>a.id));
  for(const o of $('#buyWho').options){
    o.hidden=o.disabled=!!(o.value&&store&&!fromActor&&!presentIds.has(o.value));
  }
  const eligible=store?data.explorers.filter(a=>isExploring(a)&&a.locationId===store.room.id):[];
  $('#buyStatus').textContent=store?'滞在中 '+eligible.length+' 人　'+(eligible.length?'数量を入力してください。':'この部屋では精算できません。'):
    !buying.shops.length?'売買所がありません。':actor?'現在の部屋に売買所がありません。':'探索者を選ぶと現在地の売買所が選ばれます。';
  const keep=buying.where===store?.keeper.id&&buying.where;
  buying.where=store?.keeper.id;
  if(!keep){
    buying.rows=shopRows(data,store);
    $('#buyFind').value='';$('#buyFind').hidden=!buying.rows.length;
    $('#buyEmpty').hidden=true;
    $('#buyGoods').innerHTML=buying.rows.map(({x,fixed,bounds,unit},i)=>
      '<div class="buy-row" data-line="'+i+'"><div class="buy-product"><strong>'+esc(x.name)+'</strong> '+statusBadge(x.rank||'未設定')+
      (unit?' <span class="badge amber">現品</span>':'')+
      '<small>'+esc([x.effect,x.conditionNote,unit?'識別 '+String(x.id).slice(-6):'',x.storedAmount>0?'中身 '+fmt(x.storedAmount):'',unit?'2点目からは新品を用意':''].filter(Boolean).join(' · '))+'</small>'+
      (fixed!=null?'<b>単価 '+fmt(fixed)+'</b>':'<label class="buy-price">初回単価 <input class="field" type="number" min="0" step="1" inputmode="numeric" data-price aria-label="'+esc(x.name)+'の初回単価"> 万円 '+(bounds?'（'+bounds.join('〜')+'）':'')+'</label>')+
      '</div><div class="buy-qty"><button class="btn small" data-step="-1" aria-label="'+esc(x.name)+'を減らす">−</button><input type="number" class="field" inputmode="numeric" data-qty aria-label="'+esc(x.name)+'の数量" min="0" step="1" value="0"><button class="btn small" data-step="1" aria-label="'+esc(x.name)+'を増やす">＋</button></div></div>'
    ).join('')||(store?empty('取扱商品がありません','店員と商品の所在を確認してください。'):'');
  }
  recalcPurchase();
}
function readBasket(){
  const entries=[];
  for(const el of $('#buyGoods').children){
    if(!el.hasAttribute('data-line'))continue;
    const {x,fixed}=buying.rows[el.dataset.line];
    const field=el.querySelector('[data-qty]'),qty=field.validity.badInput?NaN:Number(field.value);
    if(qty===0)continue;
    entries.push({itemId:x.id,qty,price:fixed??el.querySelector('[data-price]').valueAsNumber});
  }
  return entries;
}
function recalcPurchase(){
  const who=$('#buyWho').value,entries=readBasket();
  const available=buying.rows.length;
  const balance=Number(data.explorers.find(a=>a.id===who)?.money||0);
  const sum=entries.reduce((n,e)=>n+e.price*e.qty,0);
  let order=null,error='';
  if(entries.length)try{order=checkout(data,who,buying.where,entries)}catch(err){error=err.message}
  $('#buyNotice').textContent=error;
  $('#buyTotals').innerHTML=(entries.length&&natural(sum)?'<strong>'+(order?order.count+' 点 · ':'')+fmt(sum)+'</strong><br>':'')+
    (who?'所持金 '+fmt(balance)+(order?' → '+fmt(balance-order.total):''):'探索者を選択してください');
  $('#buyNext').disabled=!available||!order;
  return order;
}
function reviewPurchase(order){
  buying.review=order;
  $('#buyEdit').hidden=!!order;$('#buyReview').hidden=!order;$('#buyBack').hidden=!order;
  $('#buyNext').textContent=order?'精算を確定':'内容を確認';
  $('#buyTitle').textContent=order?'購入内容の確認':'まとめ買い';
  if(order)$('#buyReview').innerHTML='<strong>'+esc(order.buyer)+'</strong><p>'+esc(order.shop)+'</p>'+
    (order.lines.some(l=>l.requiresPlacement)?'<div class="banner">タンス・金庫は購入した部屋でのみ一時所持できます。移動前にすべて設置してください。入金は0万円でも構いません。</div>':'')+
    order.lines.map(l=>'<div class="buy-line"><span>'+esc(l.name)+(l.unit?'（識別 '+esc(l.itemId.slice(-6))+'）':'')+'<small>'+fmt(l.price)+' × '+l.qty+' 点'+(l.unit&&l.qty>1?'（現品1点 ＋ 新品'+(l.qty-1)+'点）':'')+(l.initial?'　初回単価を全店に適用':'')+'</small></span><b>'+fmt(l.qty*l.price)+'</b></div>').join('')+
    '<p class="footnote">確定すると所持金・所持品・売買所・取引履歴がまとめて更新されます。</p>';
  $('#bulk .dialog-body').scrollTop=0;
}
function lockPurchase(busy){
  buying.busy=busy;
  for(const el of buyDialog.querySelectorAll('button'))el.disabled=busy;
}
async function submitPurchase(){
  const {review,transaction}=buying;
  lockPurchase(true);
  $('#buyNotice').textContent='';
  $('#buyNext').textContent='確認中…';
  let submitted=false;
  try{
    const state=await queuedSave(latest=>{
      if(latest.events.some(x=>x.id===transaction))return null;
      const current=checkout(latest,review.who,review.where,review.lines);
      if(!sameValue({...review,balance:current.balance},current))throw Error('商品または売買所が変わりました。内容を確認してください。');
      const body=purchasePatch(latest,current,transaction);
      submitted=true;
      return body;
    });
    data=state;render();
    buying.done=true;
    $('#buyBack').hidden=true;$('#buyTitle').textContent='精算が完了しました';
    $('#buyNext').textContent='閉じる';
  }catch(err){
    if(err.latestState){data=err.latestState;submitted=false;buying.uncertain=false}
    $('#buyNotice').textContent=submitted?err.message+' 「結果を確認」で履歴を照合し、未反映の場合だけ再試行します。':err.message;
    if(submitted)buying.uncertain=true;
    $('#buyBack').hidden=!!buying.uncertain;
    $('#buyNext').textContent=buying.uncertain?'結果を確認':'精算を確定';
  }finally{
    const disabled=!$('#buyEdit').hidden&&$('#buyNext').disabled;
    lockPurchase(false);$('#buyNext').disabled=disabled;
  }
}
document.addEventListener('click',e=>{
  const open=e.target.closest('[data-bulk]');
  if(open)startPurchase(open.dataset.bulk);
});
buyDialog.addEventListener('cancel',e=>{if(buying.busy)e.preventDefault()});
$('#buyWho').onchange=()=>displayStock(true);
$('#buyWhere').onchange=()=>displayStock(false);
function findGoods(){
  let hits=0;
  for(const el of $('#buyGoods').querySelectorAll('[data-line]')){
    const {x}=buying.rows[el.dataset.line];
    el.hidden=!matchesWords($('#buyFind').value,[x.name,x.rank,x.effect,x.conditionNote]);
    if(!el.hidden)hits++;
  }
  $('#buyEmpty').hidden=hits>0;
}
$('#buyFind').oninput=e=>{if(!e.isComposing)findGoods()};
$('#buyFind').oncompositionend=findGoods;
$('#buyGoods').onclick=e=>{
  if(!e.target.dataset.step)return;
  const field=e.target.parentElement.querySelector('[data-qty]');
  field.value=Math.min(Number(field.max||Number.MAX_SAFE_INTEGER),Math.max(0,Number(field.value)+Number(e.target.dataset.step)));
  recalcPurchase();
};
$('#buyGoods').oninput=e=>{
  if(e.target.hasAttribute('data-price')){
    const key=buying.rows[e.target.closest('[data-line]').dataset.line].key;
    for(const field of $('#buyGoods').querySelectorAll('[data-price]')){
      if(field!==e.target&&buying.rows[field.closest('[data-line]').dataset.line].key===key)field.value=e.target.value;
    }
  }
  recalcPurchase();
};
$('#buyBack').onclick=()=>reviewPurchase(null);
$('#buyNext').onclick=()=>{
  if(buying.busy)return;
  if(buying.done)return buyDialog.close();
  if(buying.review)return submitPurchase();
  const order=recalcPurchase();
  if(order)reviewPurchase(order);
};

let itemRank='',itemPlace='';
const searchKey = s => String(s??'').normalize('NFKC').toLocaleLowerCase('ja');
function matchesWords(words,values){
  const haystack=searchKey(values.join(' '));
  return searchKey(words).trim().split(/\s+/u).every(w=>haystack.includes(w));
}
function filteredItems(){
  const owners=new Map(data.explorers.map(x=>[x.id,x.name]));
  const rooms=new Map(data.rooms.map(x=>[x.id,roomText(x)]));
  const keepers=new Map(data.keepers.map(x=>[x.id,x.name]));
  const places={saving:'貯蓄 設置中',shop:'売買所',catalog:'採用済みアイテム',room:'部屋',explorer:'探索者の所持'};
  const restricted=limitedNames();
  return data.items.filter(x=>!x.voided&&!x.archived&&(!itemRank||x.rank===itemRank)&&(!itemPlace||x.location===itemPlace)&&
    matchesWords(query,[x.name,x.effect,x.notes,x.rank,waitingItem(x)?'設置待ち 持ち出し不可':'',restricted.has(eventKey(x.name))?'イベント限定獲得':'',places[x.location]||'未設定',rooms.get(x.roomId),keepers.get(x.shopKeeperId),owners.get(x.ownerId),
      x.id,x.price,x.price===''||x.price==null?'未確定':fmt(x.price)]));
}
function itemSearch(n){
  const opts=(pairs,val)=>pairs.map(([key,label])=>'<option value="'+esc(key)+'" '+(key===val?'selected':'')+'>'+esc(label)+'</option>').join('');
  return '<section class="item-search" aria-label="絞り込み"><input id="itemWords" class="field" type="search" aria-label="アイテムを検索" placeholder="名称・効果・所持者・部屋・店員" value="'+esc(query)+'">'+
    '<select id="itemRank" aria-label="ランク"><option value="">全ランク</option>'+opts(RANKS.map(r=>[r,r]),itemRank)+'</select>'+
    '<select id="itemPlace" aria-label="所在"><option value="">すべての所在</option>'+opts([['catalog','採用済み'],['shop','売買所'],['explorer','探索者の所持'],['room','部屋'],['saving','貯蓄に設置']],itemPlace)+'</select>'+
    '<button id="clearItems" class="btn small">条件をクリア</button><span id="itemCount" aria-live="polite">'+n+' 件</span></section>';
}
function updateItems(){
  query=$('#itemWords').value; itemRank=$('#itemRank').value; itemPlace=$('#itemPlace').value;
  const list=filteredItems();
  $('#itemCount').textContent=list.length+' 件';
  $('#itemResults').innerHTML=itemLibrary(list);
  setupLists();
}
document.addEventListener('change',e=>{
  if(['itemRank','itemPlace'].includes(e.target.id))updateItems();
  if(e.target.matches('#editForm select[name="kind"]')&&$('#safeFields'))$('#safeFields').hidden=e.target.value!=='金庫';
});
document.addEventListener('click',e=>{
  if(e.target.id==='clearItems'){
    $('#itemWords').value=$('#itemRank').value=$('#itemPlace').value='';
    updateItems();$('#itemWords').focus();
  }
  if(e.target.dataset.unlock)openSafe(e.target.dataset.unlock);
});

const habitNames={writing:'筆談',gesture:'身振り・指差し',tactile:'手探り',cane:'白杖',audio:'音声ガイド'};
function habitControls(actor){
  const rows=actor?.actionMemories;
  if(!Array.isArray(rows)||!rows.length)return '';
  return '<section class="full"><span class="field-label">部屋での行動記憶</span><div class="quick-list">'+
    rows.map((row,i)=>'<div class="habit-row"><span>'+esc(habitNames[row.kind]||'未設定')+' · '+(row.source==='auto'?'自動':'本人')+'</span>'+
      '<select aria-label="記憶の変更" name="habit_'+i+'">'+Object.entries(habitNames).map(([k,v])=>'<option value="'+k+'" '+(k===row.kind?'selected':'')+'>'+v+'</option>').join('')+'</select>'+
      '<select aria-label="記憶の状態" name="habitState_'+i+'"><option value="on">有効</option><option value="off" '+(row.disabled?'selected':'')+'>停止</option><option value="delete">削除</option></select></div>').join('')+
      '</div><span class="field-hint">身体と所持品の条件が揃うと適用されます。DMと自由記述の記憶はVMで管理します。</span></section>';
}
function saveHabits(actor,values){
  if(!Array.isArray(actor?.actionMemories))return;
  const rows=[];
  actor.actionMemories.forEach((row,i)=>{
    const kind=values['habit_'+i],state=values['habitState_'+i];
    delete values['habit_'+i];delete values['habitState_'+i];
    if(state==='delete')return;
    if(!Object.hasOwn(habitNames,kind)||!state)throw Error('記憶を読み直してください。');
    if(rows.some(r=>r.kind===kind&&r.guildId===row.guildId))throw Error('同じ行動記憶が重複しています。');
    rows.push({...row,kind,disabled:state==='off',source:kind===row.kind?row.source:'operator'});
  });
  values.actionMemories=rows;
}

// An installed container is a single inventory instance, never a shop offer or a loose floor item.
const storageKinds=['金庫','タンス','貯金箱'];
const usableRow=x=>!!x&&!x.archived&&!x.voided;
const storageKind=x=>{
  const names=[x?.catalogKey,x?.name].map(v=>String(v||'').normalize('NFKC').trim()).map(n=>/^(箪笥|たんす)$/.test(n)?'タンス':n);
  return ['タンス','金庫','貯金箱'].find(k=>names.includes(k));
};
const stationaryItem=x=>['タンス','金庫'].includes(storageKind(x));
const waitingItem=x=>usableRow(x)&&stationaryItem(x)&&x.ownerId&&(!x.location||x.location==='explorer');
const activeRoom=key=>data.rooms.find(r=>r.id===key&&usableRow(r));
const playing=a=>usableRow(a)&&a.status==='探索中'&&activeRoom(a.locationId);
const installed=s=>!!s?.itemId&&storageKinds.includes(s.kind);
const tag=x=>String(x.id).slice(-6);
const roomLabel=r=>r?(r.name||'部屋')+(r.code?' · '+r.code:''):'部屋未設定';
const moneyOK=v=>v!==null&&v!==''&&Number.isSafeInteger(Number(v))&&Number(v)>=0;

function containerFor(s){
  const item=data.items.find(x=>x.id===s.itemId);
  if(!usableRow(item)||item.savingId!==s.id||item.ownerId||item.location!=='saving'||item.roomId!==s.roomId||storageKind(item)!==s.kind)
    throw Error('貯蓄と設置品の対応が一致しません。運営保全で記録を確認してください。');
  return item;
}
function freeContainer(item){
  return usableRow(item)&&storageKind(item)&&!item.savingId&&!data.savings.some(s=>s.itemId===item.id&&!s.voided);
}
function ownedContainer(item){
  return freeContainer(item)&&item.ownerId&&(!item.location||item.location==='explorer');
}
function acquiredRoom(item){
  if(stationaryItem(item)&&item.roomId)return item.roomId;
  const seller=item.obtainedFromKeeperId||item.shopKeeperId;
  return item.pickedUpFromRoomId||data.events.find(e=>e.itemId===item.id&&e.roomId&&!e.voided&&['取引','拾得'].includes(e.kind))?.roomId||
    (seller&&data.keepers.find(k=>k.id===seller)?.roomId)||item.roomId||'';
}
function mayPlace(item,roomId){
  const origin=acquiredRoom(item);
  return storageKind(item)==='貯金箱'||!origin||origin===roomId;
}
function storageItemAction(x){
  if(ownedContainer(x))return (x.storedAmount?'中身 '+esc(fmt(x.storedAmount))+' ':'')+'<button class="btn small" data-store="place" data-item="'+esc(x.id)+'">設置</button> ';
  const s=x.savingId&&data.savings.find(row=>row.id===x.savingId);
  if(!s)return '';
  return '<button class="btn small" data-edit="saving" data-id="'+esc(s.id)+'">貯蓄 '+esc(fmt(s.amount))+'</button> ';
}
function storageActions(s){
  if(!storageKinds.includes(s.kind))return '';
  const button=(mode,label)=>'<button type="button" class="btn small" data-store="'+mode+'" data-saving="'+esc(s.id)+'">'+label+'</button>';
  if(!installed(s))return safeButton(s)+(s.status==='保管中'&&!s.recoveredBy?button('link','品を紐づけ'):'');
  if(!['保管中','回収済み'].includes(s.status))return '';
  return button('deposit','入金')+(Number(s.amount)>0?(s.kind==='金庫'?safeButton(s):button('collect','回収')):'')+
    (s.kind==='貯金箱'&&Number(s.amount)===0?button('carry','持ち出す'):'');
}
function storageActors(mode,s){
  if(mode==='link')return data.explorers.filter(x=>x.id===s.placedBy);
  return data.explorers.filter(a=>playing(a)&&(mode==='place'?
    data.items.some(i=>ownedContainer(i)&&i.ownerId===a.id):a.locationId===s.roomId));
}
function storageItems(mode,s,actor){
  if(!actor)return [];
  return data.items.filter(i=>mode==='link'?freeContainer(i)&&storageKind(i)===s.kind&&
    ((ownedContainer(i)&&i.ownerId===actor.id)||(i.location==='room'&&!i.ownerId&&i.roomId===s.roomId)):
    ownedContainer(i)&&i.ownerId===actor.id);
}
const storageTitles={place:'貯蓄を設置',link:'既存の貯蓄に品を紐づけ',deposit:'追加で入金',collect:'全額を回収',carry:'空の貯金箱を持ち出す'};
const storageSelect=(rows,label)=>rows.map(x=>'<option value="'+esc(x.id)+'">'+esc(label(x))+'</option>').join('');
function storageContext(){
  const f=$('#storageForm'),mode=f.dataset.mode;
  const s=data.savings.find(row=>row.id===f.dataset.saving);
  const actor=data.explorers.find(x=>x.id===$('#stActor').value);
  const item=data.items.find(x=>x.id===$('#stItem').value);
  const amount=mode==='collect'||mode==='link'?Number(s?.amount):Number($('#stAmount').value);
  return {mode,s,actor,item,amount,roomId:mode==='place'?actor?.locationId:s?.roomId};
}
function refreshStorage(changeActor=false){
  let {mode,s,actor}=storageContext();
  const placing=mode==='place',linking=mode==='link',choosing=placing||linking;
  if(choosing&&changeActor){
    const items=storageItems(mode,s,actor);
    $('#stItem').innerHTML=storageSelect(items,x=>x.name+' · '+tag(x)+(x.location==='room'?'（設置部屋の床）':'')+
      (mayPlace(x,placing?actor.locationId:s.roomId)?'':'（入手した部屋でのみ設置可）'));
  }
  const {item,amount,roomId}=storageContext();
  const kind=placing?storageKind(item):s?.kind;
  const needsMoney=placing||mode==='deposit';
  $('#stItemLabel').hidden=!choosing;
  $('#stAmountLabel').hidden=!needsMoney;
  $('#stPinLabel').hidden=!(placing&&kind==='金庫');
  $('#stRecoveryLabel').hidden=!placing;
  $('#stTerms').hidden=!(mode==='collect'&&(kind==='タンス'||s?.hidden||s?.recovery));
  $('#stCondition').textContent=[s?.placement,s?.recovery].filter(Boolean).join(' ／ ')||'回収条件の記録なし';
  $('#stRoom').textContent=roomLabel(activeRoom(roomId))+(placing?'':'　'+(s?.name||kind)+' · '+fmt(s?.amount));
  const button=$('#stSubmit');
  try{
    const {wallet,balance}=checkStorage(storageContext());
    $('#stPreview').textContent=linking?'精算済みとして紐づけます。所持金と保管額は変更しません。':
      mode==='carry'?'空の貯金箱を選んだ探索者の所持品に戻します。':
      '所持金　'+fmt(actor.money)+' → '+fmt(wallet)+'\n保管額　'+fmt(placing?(item.storedAmount??0):s.amount)+' → '+fmt(balance);
    button.disabled=false;
  }catch(error){
    $('#stPreview').textContent=error.message;button.disabled=true;
  }
  $('#stError').textContent='';
}
function checkStorage({mode,s,actor,item,amount,roomId}){
  const placing=mode==='place',linking=mode==='link';
  if(!placing&&(!usableRow(s)||!storageKinds.includes(s.kind)||!moneyOK(s.amount)))throw Error('有効な貯蓄の記録と保管額を確認してください。');
  if(!actor&&['collect','carry','deposit'].includes(mode)&&storageActors(mode,s).length)throw Error(mode==='deposit'?'入金する探索者を選んでください。':'受け取る探索者を選んでください。');
  if(!actor)throw Error(placing?'貯蓄用品を持つ探索中の探索者がいません。アイテムの所持者と現在地を確認してください。':linking?'先に設置者を設定してください。':'この部屋に探索中の探索者がいません。');
  if(!activeRoom(roomId)||!storageActors(mode,s).includes(actor))throw Error('探索者の現在地と設置部屋を確認してください。');
  if(placing||linking){
    if(!item||!storageItems(mode,s,actor).includes(item))throw Error('設置者の所持品または設置部屋の床に、紐づけられる品がありません。');
    if(!mayPlace(item,roomId))throw Error('この品は入手した部屋（'+roomLabel(activeRoom(acquiredRoom(item)))+'）から持ち運べません。過去の所在に誤りがある場合は、アイテムの編集で「部屋」を確認してください。');
    if(linking){
      if(item.storedAmount)throw Error('中身のある貯金箱です。「貯蓄を設置」で残高ごと設置してください。');
      if(installed(s)||s.recoveredBy||s.status!=='保管中')throw Error('この貯蓄には紐づけられません。');
      return {};
    }
  }else{
    containerFor(s);
    if(!['回収済み','保管中'].includes(s.status)||(s.status==='回収済み'&&Number(s.amount)!==0))throw Error('貯蓄の状態と残高を確認してください。');
    if(mode==='carry'){
      if(s.kind!=='貯金箱'||Number(s.amount)!==0)throw Error('持ち出せるのは空の貯金箱です。');
      return {};
    }
  }
  if(!moneyOK(actor.money))throw Error('探索者の所持金を確認してください。');
  if(!moneyOK(amount)||(!placing&&amount===0))throw Error('金額を万円単位の整数で指定してください。');
  if(mode==='collect'&&(s.kind==='金庫'||s.status!=='保管中'||s.recoveredBy||amount!==Number(s.amount)))throw Error('この方法では回収できません。');
  const change=mode==='collect'?-amount:amount;
  const held=placing?(item.storedAmount??0):0;
  if(!moneyOK(held))throw Error('携帯中の保管額を確認してください。');
  const wallet=Number(actor.money)-change,balance=Number(placing?held:s.amount)+change;
  if(wallet<0)throw Error('所持金が足りません。現在の所持金は'+fmt(actor.money)+'です。');
  if(!moneyOK(wallet)||!moneyOK(balance))throw Error('金額を確認してください。');
  return {wallet,balance};
}
function openStorage(mode,key,initialItem){
  const f=$('#storageForm'),s=data.savings.find(x=>x.id===key);
  if(!Object.hasOwn(storageTitles,mode)||(mode!=='place'&&!s))return;
  f.reset();f.dataset.mode=mode;f.dataset.saving=key||'';
  $('#stTitle').textContent=storageTitles[mode];
  $('#stSubmit').textContent=({place:'設置して入金',link:'精算せず紐づける',deposit:'入金する',collect:'全額を回収する',carry:'持ち出す'})[mode];
  const actors=storageActors(mode,s);
  $('#stActor').innerHTML=storageSelect(actors,x=>x.name+' · '+tag(x)+'　'+fmt(x.money));
  const owner=data.items.find(i=>i.id===initialItem)?.ownerId||s?.placedBy;
  if(['collect','carry','deposit'].includes(mode)&&actors.length>1){
    $('#stActor').insertAdjacentHTML('afterbegin','<option value="">'+(mode==='deposit'?'入金する':'受け取る')+'探索者を選択</option>');
    $('#stActor').value='';
  }else if(actors.some(a=>a.id===owner))$('#stActor').value=owner;
  $('#stActor').disabled=mode==='link';
  $('#stAmount').min=mode==='place'?'0':'1';
  $('#stAmount').value=mode==='place'?'0':'';
  $('#stAmount').required=['place','deposit'].includes(mode);
  $('#stApproved').required=mode==='collect'&&!!(s.kind==='タンス'||s.hidden||s.recovery);
  $('#stItem').innerHTML='';
  refreshStorage(true);
  if(initialItem){$('#stItem').value=initialItem;refreshStorage()}
  $('#storageDialog').showModal();
}
function recordStorage(s,actor,action,amount,itemId){
  const details=actor.name+' · '+(s.name||s.kind)+' ／ '+roomLabel(activeRoom(s.roomId))+(amount==null?'':' ／ '+fmt(amount));
  data.events.unshift({id:id(),kind:'取引',title:action,description:details,at:time(),amount,explorerId:actor.id,roomId:s.roomId,savingId:s.id,itemId});
  log(action,'貯蓄・残留物',s.name,details);
}
function withdrawStorage(s,actor){
  const linked=installed(s)?containerFor(s):null;
  const amount=Number(s.amount);
  actor.money=Number(actor.money)+amount;actor.updatedAt=time();
  s.amount=0;s.status='回収済み';s.recoveredBy=actor.id;s.recoveredAt=s.updatedAt=actor.updatedAt;s.recoveredAmount=amount;
  recordStorage(s,actor,s.kind+'から回収',amount,linked?.id);
}
async function applyStorage(ctx){
  const {mode,actor,item,amount,roomId}=ctx;
  let {s}=ctx;
  const {wallet,balance}=checkStorage(ctx);
  const stamp=time();
  if(mode==='collect'){
    if((s.kind==='タンス'||s.hidden||s.recovery)&&!$('#stApproved').checked)throw Error('回収条件を確認してください。');
    withdrawStorage(s,actor);
    return actor.name+' が '+fmt(amount)+' を回収しました。';
  }
  if(mode==='carry'){
    const held=containerFor(s);
    held.ownerId=actor.id;held.location='explorer';held.roomId='';held.updatedAt=stamp;
    delete held.savingId;
    const itemId=s.itemId;
    delete s.itemId;
    s.status='回収済み';s.updatedAt=stamp;s.carriedBy=actor.id;
    recordStorage(s,actor,'貯金箱を持ち出し',null,itemId);
    return actor.name+' の所持品に貯金箱を戻しました。';
  }
  if(mode==='place'){
    const kind=storageKind(item);
    s={id:id(),kind,name:item.name,placedBy:actor.id,roomId,status:'保管中',attempts:{},createdAt:stamp,amount:0};
    if(kind==='金庫'&&$('#stPin').value){
      s.safeSalt=id();s.safeHash=await safeDigest(s.safeSalt,$('#stPin').value);
    }
    s.placement=$('#stPlacement').value.trim();
    s.recovery=$('#stRecovery').value.trim();
    s.hidden=$('#stHidden').checked;
    delete item.storedAmount;
    data.savings.unshift(s);
  }
  if(mode==='place'||mode==='link'){
    s.itemId=item.id;
    Object.assign(item,{location:'saving',ownerId:'',roomId,savingId:s.id,updatedAt:stamp});
  }
  s.updatedAt=stamp;
  if(mode!=='link'){
    actor.money=wallet;actor.updatedAt=stamp;
    s.amount=balance;s.status='保管中';s.recoveredBy='';
    delete s.recoveredAt;delete s.recoveredAmount;
  }
  recordStorage(s,actor,mode==='link'?'精算済みの品を紐づけ':mode==='place'?s.kind+'を設置':'貯蓄へ入金',mode==='link'?null:amount,s.itemId);
  return mode==='link'?'金額は変更せず、設置品を紐づけました。':s.kind+'の保管額 '+fmt(balance)+' ／ '+actor.name+' の所持金 '+fmt(wallet);
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-store]');
  if(b)openStorage(b.dataset.store,b.dataset.saving,b.dataset.item);
});
$('#storageForm').addEventListener('input',e=>{
  if(e.currentTarget.dataset.busy)return;
  if(['stActor','stItem'].includes(e.target.id)){
    $('#stPin').value='';$('#stRecovery').value='';$('#stPlacement').value='';
    $('#stHidden').checked=false;$('#stApproved').checked=false;
  }
  refreshStorage(e.target.id==='stActor');
});
$('#storageDialog').addEventListener('cancel',e=>{if($('#storageForm').dataset.busy)e.preventDefault()});
$('#storageForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const form=e.target,button=$('#stSubmit');
  if(form.dataset.busy||button.disabled)return;
  form.dataset.busy='1';form.inert=true;button.disabled=true;$('#stClose').disabled=true;
  try{
    const result=await saveLiveOperation(()=>applyStorage(storageContext()));
    $('#storageDialog').close();form.reset();render();
    $('#main').insertAdjacentHTML('afterbegin','<div class="banner" role="status">'+esc(result)+'</div>');
  }catch(error){
    if(error.latestState)data=error.latestState;
    refreshStorage();$('#stError').textContent=error.message;
  }finally{delete form.dataset.busy;form.inert=false;$('#stClose').disabled=false}
});

function lockLinkedFields(kind,record){
  if(!record)return;
  let names;
  if(kind==='item'&&record.savingId)names=['name','location','ownerId','roomId'];
  else if(kind==='saving'&&installed(record))names=['placedBy','kind','roomId','status','amount','recoveredBy'];
  else return;
  const f=$('#editForm');
  for(const key of names){
    const field=f.elements.namedItem(key);if(!field)continue;
    if(key==='location')field.add(new Option('貯蓄として設置中','saving',true,true));
    field.disabled=true;
  }
  $('#dialogBody').insertAdjacentHTML('afterbegin','<div class="banner">設置品と貯蓄が連携しています。入金・回収は「売買・貯蓄」の一覧で行えます。</div>');
}
function checkLinkedEdit(kind,key,x){
  if(!key)return;
  const old=recordById(kind,key);
  if(kind==='saving'&&installed(old)){
    for(const k of ['placedBy','kind','roomId','status','amount','recoveredBy'])x[k]=old[k];
  }
  if(kind==='item'&&old?.savingId){
    for(const k of ['name','location','roomId','ownerId'])x[k]=old[k];
  }
}
function safeFields(x){
  return '<section class="full" id="safeFields" '+(x?.kind==='金庫'?'':'hidden')+'><label><span class="field-label">金庫の暗証番号 '+(x?.safeHash?'（設定済み・変更時のみ入力）':'（自動照合用）')+'</span>'+
    '<input type="password" class="field" autocomplete="new-password" name="newSafeCode" placeholder="ゲーム専用の番号や文字列"></label>'+
    '<span class="field-hint">ゲーム用の文字列だけを入力してください。既存の回収条件はそのまま残ります。保存後は「照合・回収」で判定できます。</span></section>';
}
async function safeDigest(salt,code){
  const bytes=new TextEncoder().encode(salt+'\n'+code);
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
function canTrySafe(s,x){
  return s?.kind==='金庫'&&s.safeHash&&s.safeSalt&&!s.voided&&!s.archived&&!s.recoveredBy&&s.status==='保管中'&&s.roomId&&
    data.rooms.some(r=>r.id===s.roomId&&!r.voided&&!r.archived)&&x&&!x.archived&&!x.voided&&x.status==='探索中'&&x.locationId===s.roomId;
}
function safeButton(s){
  if((installed(s)&&Number(s.amount)<=0)||s.kind!=='金庫'||s.recoveredBy||s.status!=='保管中')return '';
  if(!s.safeHash)return '<small class="muted">編集で番号を設定</small>';
  return '<button type="button" class="btn small" data-unlock="'+esc(s.id)+'">照合・回収</button>';
}
function openSafe(key){
  const s=data.savings.find(x=>x.id===key);
  if(!s)return;
  const available=data.explorers.filter(x=>canTrySafe(s,x));
  const options=available.map(x=>{
    const left=Math.max(0,3-Number(s.attempts?.[x.id]??0));
    return '<option value="'+esc(x.id)+'" '+(left?'':'disabled')+'>'+esc(x.name)+' · '+esc(x.id.slice(-6))+'（残り'+left+'回）</option>';
  }).join('');
  const dlg=$('#safeDialog'),form=$('#safeForm');
  form.dataset.key=key;
  $('#safeTitle').textContent=(s.name||'金庫')+' の照合・回収';
  $('#safeSummary').textContent=getName('room',s.roomId)+'　保管額 '+fmt(s.amount)+(s.hidden||s.recovery?'　回収条件を確認　'+[s.placement,s.recovery].filter(Boolean).join(' ／ '):'');
  $('#safeActor').innerHTML='<option value="">'+(options?'探索者を選択':'この部屋に探索者がいません')+'</option>'+options;
  $('#safeCode').value='';$('#safeResult').textContent='';
  $('#safeSubmit').disabled=!available.some(x=>Number(s.attempts?.[x.id]??0)<3);
  form.querySelector('[data-close]').disabled=false;dlg.showModal();
}
async function settleSafe(s,x,code){
  if(!canTrySafe(s,x)||!code)throw Error('金庫と探索者の現在地、入力内容を確認してください。');
  const tried=Number(s.attempts?.[x.id]??0),amount=Number(s.amount),money=Number(x.money);
  if(!Number.isInteger(tried)||tried<0||tried>=3)throw Error('この探索者はこれ以上入力できません。');
  if(!Number.isSafeInteger(amount)||amount<=0||x.money===''||x.money==null||!Number.isSafeInteger(money)||money<0||!Number.isSafeInteger(money+amount))throw Error('保管額または所持金を確認してください。');
  const correct=await safeDigest(s.safeSalt,code)===s.safeHash;
  s.attempts={...s.attempts,[x.id]:tried+1};s.updatedAt=time();
  if(correct){
    withdrawStorage(s,x);


  }
  if(!correct)log('金庫の照合不一致','貯蓄・残留物',s.name,x.name+'（'+x.id+'） '+(tried+1)+'回目');
  return correct?x.name+' が '+fmt(amount)+' を回収しました。':'番号が違います。この探索者は残り'+(2-tried)+'回です。';
}
$('#safeForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const button=$('#safeSubmit');
  if(button.disabled)return;
  button.disabled=true;$('#safeForm').querySelector('[data-close]').disabled=true;
  const key=e.target.dataset.key,actorId=$('#safeActor').value;
  const code=$('#safeCode').value;
  $('#safeCode').value='';
  try{
    const result=await saveLiveOperation(()=>settleSafe(data.savings.find(x=>x.id===key),data.explorers.find(x=>x.id===actorId),code));
    $('#safeDialog').close();render();
    $('#main').insertAdjacentHTML('afterbegin','<div class="banner" role="status">'+esc(result)+'</div>');
  }catch(error){
    if(error.latestState)data=error.latestState;button.disabled=false;$('#safeForm').querySelector('[data-close]').disabled=false;
    $('#safeResult').textContent=error.message;
  }
});
$('#safeDialog').addEventListener('cancel',e=>{if($('#safeForm').querySelector('[data-close]').disabled)e.preventDefault()});

function itemRows(list){const restricted=limitedNames();return (list.length?'<div class="table-wrap"><table><thead><tr><th>名称</th><th>ランク</th><th>価格</th><th>所在</th><th>所持者</th><th>操作</th></tr></thead><tbody>'+list.map(x=>'<tr><td class="name">'+esc(x.name)+(waitingItem(x)?' <span class="badge amber">設置待ち</span><div class="muted">'+esc(getName('room',acquiredRoom(x)||data.explorers.find(a=>a.id===x.ownerId)?.locationId))+' · 持ち出し不可</div>':'')+((restricted.has(eventKey(x.name))||restricted.has(eventKey(x.catalogKey)))?' <span class="badge green">イベント限定</span>':'')+(x.location==='shop'&&(restricted.has(eventKey(x.name))||restricted.has(eventKey(x.catalogKey)))&&!x.resale&&!x.recoveredBy&&!x.sourceEventId?' <span class="badge amber">通常販売停止</span>':'')+(x.resale?' <span class="badge">中古</span>':'')+(x.wornBy&&x.wornBy===x.ownerId?' <span class="badge green">着用中</span>':'')+(x.conditionNote?'<div class="muted">'+esc(x.conditionNote)+'</div>':'')+'</td><td>'+statusBadge(x.rank||'未設定')+'</td><td>'+((x.price===''||x.price==null)?'未確定':fmt(x.price))+'</td><td>'+esc(itemLocation(x))+'</td><td>'+esc(getName('explorer',x.ownerId))+'</td><td>'+storageItemAction(x)+(canGiveItem(x)?assistButton('give','',tradeKey(x),'渡す'):'')+'<button class="btn small" data-edit="item" data-id="'+esc(x.id)+'">編集</button></td></tr>').join('')+'</tbody></table></div>':empty('該当するアイテムはありません','検索条件を変えるか、条件をクリアしてください。'))}
function items(){const list=filteredItems();return heading('アイテム','スペースで区切ると複数の条件で検索できます。','<button class="btn primary" data-bulk="">まとめ買い</button>'+btn('＋ アイテムを登録','add-item'))+carryLimitForm()+itemSearch(list.length)+'<div class="split"><section id="itemResults">'+itemLibrary(list)+'</section><section class="card"><div class="card-head"><h2>ランク価格の参照</h2></div><div class="table-wrap"><table class="ref-table"><thead><tr><th>ランク</th><th>参考範囲（万円）</th></tr></thead><tbody>'+RANKS.map(x=>'<tr><td>'+x+'</td><td>'+RANK_RANGE[x]+'</td></tr>').join('')+'</tbody></table></div><p class="footnote">提案段階では名称・レアリティ・効果だけを決めます。初回購入時に店員AIまたは運営が範囲内の価格を決め、成立時に確定価格を記録します。</p></section></div>'}
function itemLocation(x){let keeper=data.keepers.find(k=>k.id===x.shopKeeperId);return x.location==='saving'?'設置中：'+getName('room',x.roomId):x.location==='room'?'部屋：'+getName('room',x.roomId):x.location==='explorer'?'探索者の所持':x.location==='shop'?'売買所：'+getName('room',x.roomId)+(keeper?' / '+keeper.name:'') :x.location==='catalog'?'採用済みアイテム':'未設定'}
function economy(){let savings=data.savings.filter(x=>!x.voided&&!x.archived&&(!query||matchesWords(query,[x.name,x.kind,getName('room',x.roomId),getName('explorer',x.placedBy),x.status,x.notes,x.id]))),keepers=data.keepers.filter(x=>!x.voided&&!x.archived&&(!query||JSON.stringify(x).toLowerCase().includes(query.toLowerCase())));return heading('売買・貯蓄','店員の収支、取引、貯蓄と残留物を管理','<button class="btn primary" data-bulk="">まとめ買い</button><button class="btn" data-store="place">＋ 貯蓄を設置</button>'+btn('手動で記録','add-saving')+btn('＋ 店員','add-keeper'))+searchbar((savings.length+keepers.length)+' 件')+'<div class="grid dash-grid"><section class="card"><div class="card-head"><h2>貯蓄・残留物</h2><button class="link" data-store="place">設置</button></div>'+(savings.length?'<div class="quick-list">'+savings.map(x=>'<div class="quick-item saving-row"><div><strong>'+esc(x.name||x.kind)+' · '+esc(x.status||'未設定')+(installed(x)?' <span class="badge green">連携中</span>':'')+'</strong><small>'+esc(getName('room',x.roomId))+' · 設置者 '+esc(getName('explorer',x.placedBy))+' · '+fmt(x.amount)+(installed(x)?' · 品 '+esc(String(x.itemId).slice(-6)):'')+'</small></div><div class="safe-actions">'+storageActions(x)+'<button class="btn small" data-edit="saving" data-id="'+x.id+'">編集</button></div></div>').join('')+'</div>':empty('貯蓄の記録はありません','貯金箱・タンス・金庫・残留物を記録できます。'))+'</section><section class="card"><div class="card-head"><h2>店員</h2><button class="link" data-action="add-keeper">追加</button></div>'+(keepers.length?'<div class="quick-list">'+keepers.map(x=>'<div class="quick-item"><div><strong>'+esc(x.name)+'</strong><small>'+esc(getName('room',x.roomId))+' · 所持金 '+fmt(x.money)+'</small></div><button class="btn small" data-edit="keeper" data-id="'+x.id+'">編集</button></div>').join('')+'</div>':empty('店員の記録はありません','部屋ごとの店員と所持金を記録できます。'))+'</section></div><section class="card" style="margin-top:18px"><div class="card-head"><h2>身体部位の買取価格（参照・万円）</h2></div><div class="table-wrap"><table class="ref-table"><thead><tr><th>部位</th><th>価格</th></tr></thead><tbody>'+BUYBACK.map(x=>'<tr><td>'+x[0]+'</td><td>'+x[1]+'</td></tr>').join('')+'</tbody></table></div><p class="footnote">両目・両耳・両肺の一括価格は同時売却時のみ。腕・足の一括価格は指がすべて揃っている場合のみ。欠損部位は対象外です。店員の所持金は参考表示のみで、取引は自動確定しません。</p></section><section class="card" style="margin-top:18px"><div class="card-head"><h2>取引・イベント履歴</h2><button class="link" data-action="add-event">出来事を記録</button></div>'+eventPreview()+'</section>'}
function eventPreview(){let list=data.events.filter(x=>!x.isEventTemplate).slice().sort((a,b)=>(b.at||'').localeCompare(a.at||'')).slice(0,6);return list.length?'<div class="timeline">'+list.map(eventLine).join('')+'</div>':empty('取引・イベントはありません','内容は運営が自由記述で記録します。')}
function eventLine(e){return '<div class="event"><div class="event-dot"></div><div><p><strong>'+esc(e.title)+'</strong>　'+esc(e.kind||'記録')+'</p><p>'+esc(e.description||'')+'</p><small>'+new Date(e.at).toLocaleString('ja-JP')+' · '+esc(getName('explorer',e.explorerId))+' · '+esc(getName('room',e.roomId))+'</small></div></div>'}
function defaultItemBonus(item,base,bag){
  if(item.name==='潜り屋の防水鞄')return 3;
  const isBag=item.carrySize==='bag'||(!item.carrySize&&/(?:かばん|カバン|鞄|バッグ|バックパック|リュック(?:サック)?)$/u.test(item.name));
  return isBag?bag-base:0;
}
function carryBonusForm(base,bag){
  const products=rewardProducts().sort((a,b)=>a.name.localeCompare(b.name,'ja'));
  const options=products.map(item=>{
    const fallback=defaultItemBonus(item,base,bag);
    const custom=Number.isSafeInteger(item.carryBonus)&&item.carryBonus>=0;
    return '<option value="'+esc(item.id)+'" data-default="'+fallback+'" data-bonus="'+(custom?item.carryBonus:'')+'">'+esc(item.name)+'（＋'+(custom?item.carryBonus:fallback)+'点）</option>';
  }).join('');
  return '<form id="itemCarryBonus" style="padding:0 18px 16px;max-width:36rem"><div class="form-grid">'+
    '<label><span class="field-label">採用済みアイテム</span><select class="field" name="product" required><option value="">品を選択</option>'+options+'</select></label>'+
    '<label><span class="field-label">携帯枠の増加量（＋点）</span><input class="field" name="bonus" type="number" min="0" step="1" disabled></label></div>'+
    '<p class="field-hint">基本枠に加算します。0で加算なし、空欄で標準値に戻ります。使える品は1個ずつ加算します。例：基本9枠に＋3の鞄を2個、＋5の鞄を1個持つと20枠です。</p>'+
    '<button type="submit" class="btn" disabled>この品の加算を保存</button> <span role="status"></span></form>';
}
document.addEventListener('change',e=>{
  const select=e.target.closest('#itemCarryBonus select');
  if(!select)return;
  const form=select.form,option=select.selectedOptions[0],amount=form.elements.bonus;
  amount.disabled=form.querySelector('button').disabled=!select.value;
  amount.value=option.dataset.bonus||'';
  amount.placeholder=select.value?'標準：＋'+option.dataset.default+'点':'';
  form.querySelector('[role="status"]').textContent='';
});
document.addEventListener('submit',async e=>{
  const form=e.target;
  if(form.id!=='itemCarryBonus')return;
  e.preventDefault();
  const button=form.querySelector('button'),status=form.querySelector('[role="status"]');
  if(button.disabled||!form.reportValidity())return;
  const productId=form.elements.product.value,field=form.elements.bonus;
  const bonus=field.value===''?null:field.valueAsNumber;
  if(bonus!==null&&(!Number.isSafeInteger(bonus)||bonus<0)){status.textContent='0以上の整数を指定してください。';return}
  button.disabled=form.elements.product.disabled=field.disabled=true;
  try{
    data=await queuedSave(latest=>{
      const item=latest.items.find(x=>x.id===productId&&x.location==='catalog'&&!x.archived&&!x.voided);
      if(!item)throw Error('この品は採用済み一覧にありません。もう一度品を選んでください。');
      const audit={id:id(),at:time(),action:'携帯枠の加算を設定',type:'アイテム',label:item.name,details:bonus===null?'標準値':'＋'+bonus+'点',actor:$('#operator').textContent};
      return {items:[{...item,carryBonus:bonus,_version:item._version||0}],audit:[audit]};
    });
    if(page==='items'){
      render();$('#carrySettings').open=true;
      const select=$('#itemCarryBonus select');select.value=productId;select.dispatchEvent(new Event('change',{bubbles:true}));
      $('#itemCarryBonus [role="status"]').textContent='保存しました。すでに所持している同じ品にも適用されます。';
    }
  }catch(err){status.textContent=err.message}finally{button.disabled=form.elements.product.disabled=field.disabled=false}
});
function carryLimitForm(){
  const row=data.operatorSettings?.find(x=>x.id==='carry-limits');
  const valid=n=>Number.isSafeInteger(n)&&n>=0;
  const base=valid(row?.baseSlots)?row.baseSlots:9;
  const bag=Math.max(base,valid(row?.bagSlots)?row.bagSlots:14);
  const input=(name,label,value)=>'<label><span class="field-label">'+label+'</span><input class="field" name="'+name+'" type="number" min="0" step="1" required value="'+value+'"></label>';
  return '<details class="card" id="carrySettings"><summary style="padding:14px 18px;cursor:pointer"><strong>小物の携帯枠</strong>　通常 '+base+'点</summary>'+carryBonusForm(base,bag)+
    '<form id="carryLimitForm" style="padding:0 18px 16px;max-width:36rem"><p class="field-hint">この点数までは運び方を尋ねません。個別設定のない一般のカバンには下の合計枠を使います。潜り屋の防水鞄の標準加算は＋3点です。着用品は点数に含まず、大型品と設置待ちの家具は個別に扱います。</p><div class="form-grid">'+input('baseSlots','通常（点）',base)+input('bagSlots','未指定の一般のカバン（合計点）',bag)+'</div><button type="submit" class="btn">携帯枠を保存</button> <span role="status"></span></form></details>';
}
document.addEventListener('submit',async e=>{
  const form=e.target;
  if(form.id!=='carryLimitForm')return;
  e.preventDefault();
  const button=form.querySelector('button'),status=form.querySelector('[role="status"]');
  if(button.disabled||!form.reportValidity())return;
  const baseSlots=form.elements.baseSlots.valueAsNumber,bagSlots=form.elements.bagSlots.valueAsNumber;
  if(![baseSlots,bagSlots].every(n=>Number.isSafeInteger(n)&&n>=0)||bagSlots<baseSlots){status.textContent='0以上の整数で、カバンありは通常枠以上にしてください。';return}
  const audit={id:id(),at:time(),action:'小物の携帯枠を変更',type:'アイテム',label:'携帯枠',details:'通常 '+baseSlots+'点、カバンあり '+bagSlots+'点',actor:$('#operator').textContent};
  button.disabled=true;
  try{
    data=await queuedSave(latest=>{
      const row=latest.operatorSettings?.find(x=>x.id==='carry-limits');
      return {operatorSettings:[{...row,id:'carry-limits',baseSlots,bagSlots,_version:row?._version||0}],audit:[audit]};
    });
    if(page==='items'){render();$('#carrySettings').open=true;$('#carryLimitForm [role="status"]').textContent='保存しました。次の所持判定から適用します。'}
  }catch(err){status.textContent=err.message}finally{button.disabled=false}
});

function eventFrequencyForm(){
  const setting=data.operatorSettings?.find(row=>row.id==='event-frequency');
  const rate=setting?.percent;
  const current=Number.isFinite(rate)&&rate>=0&&rate<=100?rate:20;
  return '<section class="card"><div class="card-head"><h2>通常イベントの出現率</h2></div>'+
    '<form id="eventFrequency" style="padding:0 18px 16px">'+
    '<p class="field-hint">固定イベントがない扉で、通常イベントが起きるかを一度だけ抽選します。イベントごとの重みは当選後の選択に使います。初期値は20%（扉約5枚に1回）です。</p>'+
    '<label><span class="field-label">扉1枚あたりの出現率（%）</span><input class="field" style="max-width:9em" name="percent" type="number" min="0" max="100" step="any" required value="'+current+'"></label> '+
    '<button class="btn" type="submit">出現率を保存</button> <span role="status"></span></form></section>';
}

document.addEventListener('submit',async e=>{
  const form=e.target;
  if(form.id!=='eventFrequency')return;
  e.preventDefault();
  const field=form.elements.percent,button=form.querySelector('button'),status=form.querySelector('[role="status"]');
  if(button.disabled||!form.reportValidity())return;
  const percent=field.valueAsNumber;
  if(!Number.isFinite(percent)||percent<0||percent>100){status.textContent='0〜100の数値を入力してください。';return}
  const row={id:'event-frequency',percent};
  const audit={id:id(),at:time(),action:'通常イベントの出現率を変更',type:'イベント',label:'通常イベント',details:percent+'%',actor:$('#operator').textContent};
  button.disabled=field.disabled=true;
  status.textContent='保存中…';
  try{
    data=await queuedSave(latest=>{
      const current=latest.operatorSettings?.find(x=>x.id===row.id);
      return {operatorSettings:[{...current,...row,_version:current?._version||0}],audit:[audit]};
    });
    if(page==='history'){
      render();
      $('#eventFrequency [role="status"]').textContent=percent+'%で保存しました。';
    }
  }catch(err){status.textContent=err.message}finally{button.disabled=field.disabled=false}
});

function history(){let items=rewardProducts(),a=data.audit,templates=data.events.filter(x=>x.isEventTemplate&&!x.archived&&!x.voided);return heading('履歴・イベント候補','発生履歴、固定イベント、任意イベントを管理',btn('＋ 出来事を記録','add-event','primary'))+eventFrequencyForm()+'<section class="card"><div class="card-head"><h2>イベント候補リスト</h2><button class="link" data-action="add-template">候補を追加</button></div><p class="footnote">固定イベントは指定深度で条件を満たしたときに発生します。通常イベントの抽選に当たると、その扉の価格帯の重みに応じて候補を選びます。</p>'+(templates.length?'<div class="quick-list">'+templates.map(x=>'<div class="quick-item"><div><strong>'+esc(x.title)+'</strong><small>'+esc(eventLabel(x,items))+'</small><small>'+esc(x.priceGuidance||'価格目安なし')+' · '+esc(x.description||'')+'</small></div><button class="btn small" data-edit="event" data-id="'+x.id+'">編集</button></div>').join('')+'</div>':empty('イベント候補はありません','必要になったときに候補を追加できます。'))+'</section>'+(a.length?'<div class="card" style="margin-top:18px"><div class="timeline">'+a.map(x=>'<div class="event"><div class="event-dot"></div><div><p><strong>'+esc(x.label)+'</strong>　'+statusBadge(x.type)+'</p><p>'+esc(x.action)+' · '+esc(x.details)+'</p><small>'+new Date(x.at).toLocaleString('ja-JP')+' · '+esc(x.actor||'運営者')+'</small></div></div>').join('')+'</div></div>':empty('変更履歴はまだありません','記録を保存すると履歴に残ります。'))+'<section class="card" style="margin-top:18px"><div class="card-head"><h2>発生した出来事・取引</h2><button class="link" data-action="add-event">記録を追加</button></div>'+eventPreview()+'</section>'}
const MANAGED={explorer:['explorers','探索者'],room:['rooms','部屋'],item:['items','アイテム'],saving:['savings','貯蓄・残留物'],keeper:['keepers','店員'],event:['events','出来事']};
function recordById(kind,key){let [collection]=MANAGED[kind]||[];return data[collection]?.find(x=>x.id===key)}
function referencesTo(targetKind,target){let refs=[],names={audit:'変更履歴',botReceipts:'Bot重複防止記録（最大7日）',botHandoffs:'運営への引き継ぎ',operatorSettings:'Bot設定',aiRulings:'AI判断記録',itemProposals:'アイテム提案'};for(const [collection,list] of Object.entries(data)){if(!Array.isArray(list)||collection==='hardDelete')continue;const managed=Object.entries(MANAGED).find(([,entry])=>entry[0]===collection),kind=managed?.[0]||'',label=managed?.[1][1]||names[collection]||collection;for(const row of list){if(row.id===target.id&&kind===targetKind)continue;const walk=(v,path)=>{if(v===target.id)refs.push({label,kind,collection,row,path});else if(Array.isArray(v))v.forEach((x,i)=>walk(x,path+'['+i+']'));else if(v&&typeof v==='object')Object.entries(v).forEach(([k,x])=>{if(k!=='id'&&k!=='_version')walk(x,path+'.'+k)})};walk(row,'')}}return refs}
function referenceTitle(ref){return ref.collection==='botReceipts'?'Discord操作 '+String(ref.row.actionId||ref.row.id||'').slice(0,24):ref.row.name||ref.row.title||ref.row.caseSummary||ref.row.action||ref.collection}
function referenceDetails(ref){if(ref.collection==='botReceipts'){let created=Number(ref.row.createdAt),expires=Number.isFinite(created)?new Date(created+7*24*60*60*1000).toLocaleString('ja-JP'):'約7日で期限切れ';return '二重処理防止用の一時記録。削除を妨げません。Botの再送対策のため期限まで保持します。期限目安：'+expires+' · '+ref.path.replace(/^\./,'')}return ref.path.replace(/^\./,'')||'関連フィールド'}
function blockingReferences(refs){return refs.filter(ref=>ref.collection!=='botReceipts')}
function openReferences(kind,key){let target=recordById(kind,key);if(!target)return;let refs=referencesTo(kind,target),[collection,label]=MANAGED[kind];$('#referencesTitle').textContent=label+'「'+titleFor(target,kind)+'」の利用箇所';$('#referencesBody').innerHTML=refs.length?'<p class="footnote">この記録を参照している場所を一覧にしました。ここから参照元を開いて確認できます。削除や変更はまだ行いません。</p><div class="quick-list">'+refs.map(ref=>'<div class="quick-item"><div><strong>'+esc(ref.label+'：'+referenceTitle(ref))+'</strong><small>'+esc(referenceDetails(ref))+'</small></div>'+(ref.collection==='botReceipts'?'<span class="badge">一時記録</span>':ref.kind?'<button class="btn small" data-reference-edit="'+ref.kind+'" data-id="'+ref.row.id+'">参照元を開く</button>':'<span class="badge">内容確認のみ</span>')+'</div>').join('')+'</div>':'<div class="empty"><strong>他の記録から参照されていません</strong>完全削除できます。</div>';$('#references').showModal()}
function integrityFindings(){let out=[];const exists=(kind,id)=>!id||Boolean(recordById(kind,id));for(const e of data.explorers.filter(x=>!x.archived&&!x.voided)){if(e.locationId&&!exists('room',e.locationId))out.push({kind:'explorer',row:e,message:'現在位置の部屋がありません'})}for(const r of data.rooms.filter(x=>!x.archived&&!x.voided)){if(r.creatorId&&!exists('explorer',r.creatorId))out.push({kind:'room',row:r,message:'生成者の探索者記録がありません'});for(const d of r.doors||[])if(d.destinationId&&!exists('room',d.destinationId))out.push({kind:'room',row:r,message:'扉の接続先がありません'});for(const id of r.visitorIds||[])if(!exists('explorer',id))out.push({kind:'room',row:r,message:'訪問者の探索者記録がありません'})}for(const x of data.items.filter(x=>!x.archived&&!x.voided)){if(x.ownerId&&!exists('explorer',x.ownerId))out.push({kind:'item',row:x,message:'所持者の探索者記録がありません'});if(x.roomId&&!exists('room',x.roomId))out.push({kind:'item',row:x,message:'所在する部屋がありません'})}for(const x of data.savings.filter(x=>!x.archived&&!x.voided)){if(x.roomId&&!exists('room',x.roomId))out.push({kind:'saving',row:x,message:'設置先の部屋がありません'});if(x.placedBy&&!exists('explorer',x.placedBy))out.push({kind:'saving',row:x,message:'設置者の探索者記録がありません'})}for(const x of data.keepers.filter(x=>!x.archived&&!x.voided))if(x.roomId&&!exists('room',x.roomId))out.push({kind:'keeper',row:x,message:'店員の部屋がありません'});return out}
function maintenance(){let keys=Object.keys(MANAGED),kind=$('#maintKind')?.value||'explorer',includeArchived=$('#maintArchived')?.checked||false,term=($('#maintSearch')?.value||'').trim().toLowerCase(),[collection,label]=MANAGED[kind],rows=(data[collection]||[]).filter(x=>Boolean(x.archived)===includeArchived&&(!term||JSON.stringify(x).toLowerCase().includes(term))),findings=integrityFindings(),counts=keys.map(k=>{let [c,n]=MANAGED[k];return '<div class="quick-item"><div><strong>'+n+'</strong><small>有効 '+(data[c]||[]).filter(x=>!x.archived&&!x.voided).length+' 件 · 退避 '+(data[c]||[]).filter(x=>x.archived).length+' 件</small></div></div>'}).join('');return heading('運営保全','記録の状態確認、退避・復元・削除とバックアップ','<button class="btn" data-record="reload">最新状態を再読込</button>'+btn('バックアップを書き出す','export-data','primary')+btn('バックアップを復元','import-data'))+'<div class="banner">データベース版 '+fmt(data._revision)+' · 変更履歴 '+data.audit.length+' 件。部屋は関連記録があっても削除でき、部屋内の店員・未回収物・単発イベントを整理し、探索者の現在位置と扉の接続を外します。変更履歴とBot受付記録は残します。</div><div class="grid cards3">'+counts+'</div><section class="card" style="margin-top:18px"><div class="card-head"><h2>記録の不整合チェック</h2><span class="badge '+(findings.length?'amber':'green')+'">'+findings.length+' 件</span></div>'+(findings.length?'<div class="quick-list">'+findings.slice(0,100).map(f=>'<div class="quick-item"><div><strong>'+esc(titleFor(f.row,f.kind))+'</strong><small>'+esc(f.message)+'</small></div><button class="btn small" data-edit="'+f.kind+'" data-id="'+f.row.id+'">確認・修正</button></div>').join('')+'</div>':empty('参照先の不整合は見つかりませんでした','探索者・部屋・アイテム・店員・貯蓄の関連を確認しました。'))+'</section><section class="card" style="margin-top:18px"><div class="card-head"><h2>記録の整理</h2></div><div class="filter-row"><select id="maintKind" class="field" style="max-width:200px">'+keys.map(k=>'<option value="'+k+'" '+(kind===k?'selected':'')+'>'+MANAGED[k][1]+'</option>').join('')+'</select><input id="maintSearch" class="field" data-maint-search placeholder="名前・内容・IDで検索" value="'+esc($('#maintSearch')?.value||'')+'"><label class="check"><input id="maintArchived" type="checkbox" '+(includeArchived?'checked':'')+'>退避済みも表示</label></div>'+(rows.length?'<div class="table-wrap"><table><thead><tr><th>記録</th><th>状態</th><th>関連記録</th><th>操作</th></tr></thead><tbody>'+rows.map(x=>{let refs=referencesTo(kind,x),blocks=blockingReferences(refs),receipts=refs.length-blocks.length;return '<tr><td><div class="name">'+esc(titleFor(x,kind))+'</div><div class="muted">'+esc(x.id)+'</div></td><td>'+statusBadge(x.status|| (x.archived?'退避済み':'有効'))+'</td><td>'+blocks.length+' 件'+(receipts?'（Bot記録 '+receipts+'）':'')+'<br><button class="btn small" data-refs="'+kind+'" data-id="'+x.id+'">利用箇所</button></td><td><div class="row-actions"><button class="btn small" data-edit="'+kind+'" data-id="'+x.id+'">編集</button>'+(includeArchived?'<button class="btn small" data-record="restore:'+kind+':'+x.id+'">復元</button>':'<button class="btn small" data-record="archive:'+kind+':'+x.id+'">退避</button>')+'<button class="btn small danger" data-record="delete:'+kind+':'+x.id+'" '+(blocks.length&&kind!=='room'?'disabled title="他の記録が参照しているため削除できません"':'')+'>完全削除</button></div></td></tr>'}).join('')+'</tbody></table></div>':empty(includeArchived?'退避済みの記録はありません':'対象の記録はありません','種類や検索語を変えてください。'))+'</section><p class="footnote">探索者の死亡記録や過去の道筋を残す場合は「退避」を使ってください。完全削除は復元できません。部屋を削除すると、部屋内の商品・店員・未回収物・単発イベントも削除されます。現在そこにいる探索者は「要確認」になります。</p>'}
function roomDeletePlan(room){let droppedItems=data.items.filter(x=>x.roomId===room.id&&['room','shop','saving'].includes(x.location)),keptItems=data.items.filter(x=>x.roomId===room.id&&!['room','shop','saving'].includes(x.location)),droppedSavings=data.savings.filter(x=>x.roomId===room.id&&(x.status!=='回収済み'||installed(x))),keptSavings=data.savings.filter(x=>x.roomId===room.id&&(x.status==='回収済み'&&!installed(x))),droppedKeepers=data.keepers.filter(x=>x.roomId===room.id),droppedEvents=data.events.filter(x=>x.roomId===room.id&&!x.isEventTemplate),keptTemplates=data.events.filter(x=>x.roomId===room.id&&x.isEventTemplate),occupants=data.explorers.filter(x=>x.locationId===room.id),connected=data.rooms.filter(x=>x.id!==room.id&&(x.doors||[]).some(d=>d.destinationId===room.id));return {droppedItems,keptItems,droppedSavings,keptSavings,droppedKeepers,droppedEvents,keptTemplates,occupants,connected}}
function hardDeleteRows(collection,rows){data.hardDelete||=[];for(const row of rows){if(!data.hardDelete.some(x=>x.collection===collection&&x.id===row.id))data.hardDelete.push({collection,id:row.id,_version:row._version||0})}const ids=new Set(rows.map(x=>x.id));data[collection]=(data[collection]||[]).filter(x=>!ids.has(x.id))}
async function deleteRoom(room){let p=roomDeletePlan(room),label=titleFor(room,'room'),summary=['部屋：1','店員：'+p.droppedKeepers.length,'部屋内商品・設置品：'+p.droppedItems.length,'貯蓄・設置記録・残留物：'+p.droppedSavings.length,'単発イベント記録：'+p.droppedEvents.length,'現在位置を要確認にする探索者：'+p.occupants.length,'扉の接続を外す部屋：'+p.connected.length,'保持する回収済み記録・アイテム・イベント候補：'+(p.keptItems.length+p.keptSavings.length+p.keptTemplates.length)].join('\n');if(prompt('この部屋と部屋専用の記録を完全削除します。変更履歴とBot受付記録は残します。\n\n'+summary+'\n\n実行するには部屋名を入力してください。\n'+label)!==label)return;const before=structuredClone(data),removed=[['rooms',[room]],['items',p.droppedItems],['savings',p.droppedSavings],['keepers',p.droppedKeepers],['events',p.droppedEvents]];for(const [collection,rows] of removed)hardDeleteRows(collection,rows);for(const x of p.occupants){x.locationId='';if(x.status==='探索中')x.status='要確認';x.updatedAt=time()}for(const x of p.keptItems){x.roomId='';x.updatedAt=time()}for(const x of p.keptSavings){x.roomId='';x.updatedAt=time()}for(const x of p.keptTemplates){x.roomId='';x.updatedAt=time()}for(const other of p.connected){other.doors=(other.doors||[]).map(d=>d.destinationId===room.id?{...d,destinationId:''}:d);other.updatedAt=time()}log('部屋を完全削除','部屋',label,'部屋内商品 '+p.droppedItems.length+' / 店員 '+p.droppedKeepers.length+' / 未回収物 '+p.droppedSavings.length+' / 出来事 '+p.droppedEvents.length+' / 現在位置の解除 '+p.occupants.length+' / 接続解除 '+p.connected.length);try{await persist(before);$('#editor').close();render()}catch(err){alert('部屋を削除できませんでした。最新状態を再読込します: '+err.message);await load();render()}}
async function manageRecord(action,kind,key){const before=structuredClone(data);let x=recordById(kind,key);if(!x)return;if(action==='archive'&&((kind==='saving'&&installed(x))||(kind==='item'&&x.savingId))){alert('設置品と貯蓄は連携中です。片方だけ退避できません。');return}if(action==='delete'&&kind==='room')return deleteRoom(x);let [collection,label]=MANAGED[kind],refs=referencesTo(kind,x),blockers=blockingReferences(refs),receipts=Array.from(new Map(refs.filter(ref=>ref.collection==='botReceipts').map(ref=>[ref.row.id,ref.row])).values());if(action==='delete'){if(blockers.length){alert('他の記録 '+blockers.length+' 件から参照されているため削除できません。先に「利用箇所」で参照元を確認してください。');return}let receiptNote=receipts.length?String.fromCharCode(10)+'Botの二重処理防止用一時記録 '+receipts.length+' 件は再送対策のため残し、期限切れ後にBotが掃除します。':'';if(prompt('完全削除は復元できません。実行するには記録名を入力してください。'+receiptNote+String.fromCharCode(10,10)+titleFor(x,kind))!==titleFor(x,kind))return;data.hardDelete=[{collection,id:x.id,_version:x._version||0}];data[collection]=data[collection].filter(y=>y.id!==x.id);log('記録を完全削除',label,titleFor(x,kind),'運営保全画面から削除')}else if(action==='archive'){if(!confirm('「'+titleFor(x,kind)+'」を一覧から退避しますか？記録と履歴は保持されます。'))return;x.archived=true;x.archivedAt=time();log('記録を退避',label,titleFor(x,kind),'関連記録を保持して一覧から非表示')}else{delete x.archived;delete x.archivedAt;x.updatedAt=time();log('記録を復元',label,titleFor(x,kind),'退避状態を解除')}try{await persist(before);render()}catch(err){alert('保存できませんでした。最新状態を再読込します: '+err.message);await load();render()}}
function voidPage(){let elig=data.explorers.filter(x=>!x.archived&&(x.status!=='void'||!x.voidedAt));return heading('void処理','影響対象を確認し、消滅記録を手動で実行', '')+'<div class="banner warn">voidは通常の死亡・記録削除と区別される運営処理です。実行前に対象探索者が生成した部屋、直接残した物品・貯蓄と接続への影響を確認します。訪問しただけの部屋と最初の部屋は消滅対象に含めません。</div><section class="card"><div class="form-grid"><label><span class="field-label">対象探索者</span><select class="field" id="voidTarget"><option value="">選択してください</option>'+elig.map(x=>'<option value="'+x.id+'">'+esc(x.name)+' · '+esc(x.status||'状態未設定')+'</option>').join('')+'</select></label><div><span class="field-label">優先記録</span><p class="footnote" style="margin:0">void処理は他の記録更新より優先する運営上の扱いとして記録されます。</p></div></div><div id="voidPreview" style="margin-top:18px"></div></section><div class="card" style="margin-top:18px"><div class="card-head"><h2>void済みの記録</h2></div>'+ (data.explorers.some(x=>x.status==='void'&&x.voidedAt)?'<div class="quick-list">'+data.explorers.filter(x=>x.status==='void'&&x.voidedAt).map(x=>'<div class="quick-item"><div><strong>'+esc(x.name)+'</strong><small>'+new Date(x.voidedAt||x.updatedAt||time()).toLocaleString('ja-JP')+' · '+esc(x.voidSummary||'処理済み')+'</small></div><div class="row-actions">'+statusBadge('void')+(x.voidSnapshot?'':'')+'</div></div>').join('')+'</div>':empty('void処理済みの探索者はいません',''))+'</div>'}
function voidImpact(x){let rooms=data.rooms.filter(r=>r.creatorId===x.id&&!r.isInitial&&!r.voided), roomIds=new Set(rooms.map(r=>r.id)), directSavings=data.savings.filter(s=>!s.voided&&((s.placedBy===x.id&&(installed(s)||(!s.recoveredBy&&s.status!=='回収済み')))||(roomIds.has(s.roomId)&&(installed(s)||s.status!=='回収済み')))), directItems=data.items.filter(i=>!i.voided&&((i.savingId&&directSavings.some(s=>s.id===i.savingId))||(i.createdBy===x.id&&i.ownerId===x.id)||(roomIds.has(i.roomId)&&['room','shop','saving'].includes(i.location)))), keepers=data.keepers.filter(k=>roomIds.has(k.roomId)&&!k.voided), directEvents=data.events.filter(e=>e.explorerId===x.id&&!e.voided), orphan=[];for(const r of data.rooms.filter(r=>!r.voided&&!roomIds.has(r.id)))for(let i=0;i<(r.doors||[]).length;i++)if(roomIds.has(r.doors[i].destinationId))orphan.push({room:r,door:i+1});return {rooms,directSavings,directItems,keepers,directEvents,orphan}}
function previewVoid(){let x=data.explorers.find(x=>x.id===$('#voidTarget').value),box=$('#voidPreview');if(!x){box.innerHTML='';return}let z=voidImpact(x);box.innerHTML='<h3 style="font-size:15px">影響対象一覧</h3><div class="grid stats" style="grid-template-columns:repeat(5,1fr)"><div class="card"><span class="stat-label">生成部屋</span><div class="stat-num">'+z.rooms.length+'</div></div><div class="card"><span class="stat-label">貯蓄・残留物</span><div class="stat-num">'+z.directSavings.length+'</div></div><div class="card"><span class="stat-label">アイテム</span><div class="stat-num">'+z.directItems.length+'</div></div><div class="card"><span class="stat-label">店員</span><div class="stat-num">'+z.keepers.length+'</div></div><div class="card"><span class="stat-label">接続の再確認</span><div class="stat-num">'+z.orphan.length+'</div></div></div>'+['生成部屋：'+(z.rooms.map(r=>r.name||('深度 '+r.depth)).join('、')||'なし'),'部屋内の貯蓄・残留物：'+(z.directSavings.map(s=>s.name).join('、')||'なし'),'部屋内または本人所持のアイテム：'+(z.directItems.map(i=>i.name).join('、')||'なし'),'消滅部屋に属する店員：'+(z.keepers.map(k=>k.name).join('、')||'なし'),'消滅部屋への接続（手動確認）：'+(z.orphan.map(o=>(o.room.name||o.room.depth)+' の扉 '+o.door).join('、')||'なし'),'訪問のみの部屋：消滅対象外','回収済み・他の探索者へ移動済みの物品：消滅対象外'].map(s=>'<p class="footnote">'+esc(s)+'</p>').join('')+'<label class="check" style="margin-top:14px"><input id="voidAck" type="checkbox">対象一覧を確認し、void処理を記録します</label><div style="margin-top:14px">'+btn('void処理を実行','void-run','danger')+'</div>'}
function explorerOptions(selected){return '<option value="">未設定</option>'+data.explorers.map(x=>'<option value="'+x.id+'" '+(x.id===selected?'selected':'')+'>'+esc(x.name)+'</option>').join('')}
function roomOptions(selected){return '<option value="">未設定</option>'+data.rooms.filter(x=>!x.voided).map(x=>'<option value="'+x.id+'" '+(x.id===selected?'selected':'')+'>'+esc(x.name||('深度 '+x.depth+' '+x.code))+'</option>').join('')}
function select(label,name,options,value,full){return '<label class="'+(full?'full':'')+'"><span class="field-label">'+label+'</span><select class="field" name="'+name+'">'+options+'</select></label>'}
function input(label,name,value,type,full,placeholder,readonly){return '<label class="'+(full?'full':'')+'"><span class="field-label">'+label+'</span><input class="field" name="'+name+'" type="'+(type||'text')+'" value="'+esc(value??'')+'" placeholder="'+esc(placeholder||'')+'"'+(readonly?' readonly':'')+'></label>'}
function area(label,name,value,full,placeholder){return '<label class="'+(full?'full':'')+'"><span class="field-label">'+label+'</span><textarea class="field" name="'+name+'" placeholder="'+esc(placeholder||'')+'">'+esc(value||'')+'</textarea></label>'}
const eventKey=v=>String(v||'').normalize('NFKC').trim().toLocaleLowerCase('ja');
function rewardProducts(){return data.items.filter(x=>!x.voided&&!x.archived&&x.location==='catalog'&&eventKey(x.name))}
function limitedNames(){return new Set(rewardProducts().filter(x=>x.eventOnly).flatMap(x=>[eventKey(x.catalogKey),eventKey(x.name)]).filter(Boolean))}
function itemLimitField(x){
  return '<label class="full"><span class="field-label">携帯時の分類</span><select class="field" name="carrySize">'+[['','自動（採用品の設定・名称・説明）'],['small','小物'],['bag','カバン'],['large','大型品']].map(([value,label])=>'<option value="'+value+'" '+(x?.carrySize===value?'selected':'')+'>'+label+'</option>').join('')+'</select></label><div class="full rule-box" id="limitBox" '+(x?.location==='catalog'?'':'hidden')+'><label><span class="field-label">携帯枠の増加量（＋点）</span><input class="field" name="carryBonus" type="number" min="0" step="1" value="'+esc(x?.carryBonus??'')+'" placeholder="空欄は標準値"></label><label class="check"><input type="checkbox" name="eventOnly" '+(x?.eventOnly?'checked':'')+'>イベント限定獲得</label><p class="field-hint">イベントの指定報酬としてのみ新規出現します。通常の入荷・補充を止めます。拾得品の売却や中古品の購入は可能です。</p></div>';
}
function eventLabel(x,items){
  const r=x.eventRules||{};
  const reward=r.reward==='items'?(r.rewardIds||[]).map(id=>items.find(i=>i.id===id)?.name||'要確認').join('、'):r.reward==='none'?'アイテムなし':'アイテムはAI判断';
  const rates = [['cheapChance','最安'],['normalChance','普通'],['highChance','最高']]
    .filter(([key])=>r[key]!=null && r[key]!=='').map(([key,label])=>label+'の重み '+r[key]).join(' ／ ');
  return [r.trigger==='fixed'?'深度 '+r.fixedDepth+' で固定':(rates||'任意発生'),reward,
    r.moneyDelta!=null?'所持金 '+(r.moneyDelta>0?'+':'')+r.moneyDelta+'万円':'',
    r.warp==='existing'?'既存の部屋へ':r.warp==='new'?'新しい部屋へ':'',
    r.distance!=null?r.distance+'層以内':''].filter(Boolean).join('　·　');
}
function eventPanel(x){
  const r=x?.eventRules||{}, chosen=r.rewardIds||[], products=rewardProducts();
  const field=(k,title,type='number',hint='指定なし')=>input(title,'ev_'+k,r[k],type,false,hint);
  const pick=(k,title,pairs)=>select(title,'ev_'+k,pairs.map(([v,t])=>'<option value="'+v+'" '+(r[k]===v?'selected':'')+'>'+t+'</option>').join(''));
  const group=(label,html,open)=>'<details class="rule-box full" '+(open?'open':'')+'><summary>'+label+'</summary><div class="form-grid">'+html+'</div></details>';
  const row=(id,body)=>'<div class="full form-grid" id="'+id+'">'+body+'</div>';
  const note=s=>'<span class="full field-hint">'+s+'</span>';
  const productList=products.map(p=>'<label class="check"><input type="checkbox" data-prize="'+esc(p.id)+'" '+(chosen.includes(p.id)?'checked':'')+'><span>'+esc(p.name)+(p.eventOnly?'　<span class="badge green">限定</span>':'')+'</span></label>').join('');
  return '<section id="eventRules" class="full form-grid" '+(x?.isEventTemplate?'':'hidden')+'>'+
    pick('trigger','発生方法',[['optional','任意 ・ 価格帯別の抽選／AI判断'],['fixed','固定 ・ 指定深度で必ず発生']])+
    pick('frequency','発生回数',[['every','条件に合うたび'],['person','探索者ごとに1回'],['once','セカイで1回']])+
    row('chanceFields', [['cheapChance','最安'],['normalChance','普通'],['highChance','最高']].map(([key,label])=>
      '<label><span class="field-label">'+label+'の扉での重み</span><input class="field" type="number" min="0" max="100" step="any" name="ev_'+key+'" value="'+esc(r[key]??'')+'" placeholder="標準 10"></label>').join('')+
      note('0は候補外、空欄は標準の10です。重み30の候補は10の候補の3倍選ばれやすくなります。候補がすべて空欄ならAIが内容を選びます。'))+
    row('fixedFields',field('fixedDepth','固定する深度','number','例　5')+note('未開通の扉を開くとき、移動前の深度＋1で判定します。追加条件を満たす場合だけ固定発生します。'))+
    group('発生条件',row('rangeFields',field('minDepth','最低深度')+field('maxDepth','最高深度'))+
      field('minPrice','扉の最低額（万円）')+field('maxPrice','扉の最高額（万円）')+
      field('minMoney','最低所持金（支払い前・万円）')+field('maxMoney','最高所持金（万円）')+
      field('hasItems','持っている品','text','ノート、鉛筆')+field('noItems','持っていない品','text','白杖')+
      field('missing','欠損している部位','text','口、左腕')+field('intact','残っている部位','text','右腕')+
      note('すべての条件が一致したときに対象になります。品名や部位は登録名を「、」で区切ります。空欄は制限なし。'))+
    group('イベントの結末',area('クリア条件（AI・運営用）','ev_clearCondition',r.clearCondition,true,'例　鏡の向きを変えて光を出口に当てる。同じ結果になる工夫も認める。')+
      area('クリアしたときに起こること','ev_clearScene',r.clearScene,true,'例　光が届くと鏡が扉に変わり、次の部屋へ通れる。')+
      area('失敗時（条件と影響）','ev_failureScene',r.failureScene,true,'例　鏡を割ると挑戦は失敗し、10万円を失う。')+
      area('見送り時（無視・断念して通過）','ev_skipScene',r.skipScene,true,'例　何もせず出口を通ると、鐘が一度鳴る。')+
      note('各300字まで。失敗時が空欄なら本文にある失敗の影響を使い、見送り時が空欄ならそのまま通過します。結末欄の変更は進行中のイベントにも適用されます。'),true)+
    group('成功時の報酬・所持金',pick('reward','アイテム報酬',[['ai','内容に沿ってAI判断'],['items','指定した品を探索者に渡す'],['none','アイテムなし']])+
      field('moneyDelta','成功時の所持金の増減（万円）','number','空欄はAI、0は変化なし')+
      field('failureLoss','失敗時に失う金額（万円）','number','空欄は失敗時の描写に従う')+
      row('prizeFields',note('クリア行動をした探索者の所持品に、選んだ品が各1点入ります。最大4種類です。')+
        '<input class="field full" type="search" id="prizeSearch" aria-label="報酬を検索" placeholder="品名で絞り込み"><div class="full prize-list">'+(productList||'先に「アイテム」で採用済みの品を登録してください。')+'</div><div class="full field-hint" id="prizeSummary"></div>')+
      note('所持金を減らすときはマイナスで指定します。'),true)+
    group('身体の変化',pick('bodyMode','欠損・回復',[['ai','内容に沿ってAI判断'],['set','部位を指定'],['none','変更なし']])+
      pick('death','イベントによる死亡',[['ai','内容に沿ってAI判断'],['none','死亡効果なし'],['always','必ず死亡']])+
      row('partFields',field('lose','失う部位','text','左腕、右目')+field('restore','回復する部位','text','右足'))+
      note('心臓・脳の喪失による死亡は優先されます。'))+
    group('ワープ先',pick('warp','行き先',[['ai','内容に沿ってAI判断'],['none','ワープなし'],['existing','既存の部屋だけ'],['new','新しい部屋だけ']])+
      row('warpFields',pick('direction','方向',[['both','どちらでも'],['deep','深い方へ'],['shallow','浅い方へ']])+
      field('distance','最大移動幅（層）','number','例　5')+field('warpMin','移動先の最低深度')+field('warpMax','移動先の最高深度')+
      pick('noTarget','候補がない場合',[['skip','ワープのみ省略'],['operator','進行を保留し運営に確認']])+
      note('基準は移動前の深度＋1です。深度10で最大移動幅5なら深度5〜15、最高深度5なら深度5まで。出発した部屋は除きます。')),r.warp==='existing'||r.warp==='new')+
    '</section>';
}
function syncRules(){
  const f=$('#editForm'),val=k=>f.elements.namedItem('ev_'+k)?.value;
  if($('#limitBox'))$('#limitBox').hidden=f.elements.namedItem('location').value!=='catalog';
  if(!$('#eventRules'))return;
  $('#eventRules').hidden=!f.elements.namedItem('isEventTemplate').checked;
  const allowChance = !$('#eventRules').hidden && val('trigger')!=='fixed';
  $('#chanceFields').hidden=!allowChance;
  for (const input of $('#chanceFields').querySelectorAll('input')) input.disabled=!allowChance;
  $('#fixedFields').hidden=val('trigger')!=='fixed';
  $('#rangeFields').hidden=val('trigger')==='fixed';
  $('#prizeFields').hidden=val('reward')!=='items';
  $('#partFields').hidden=val('bodyMode')!=='set';
  $('#warpFields').hidden=!['existing','new'].includes(val('warp'));
  const picked=Array.from(f.querySelectorAll('[data-prize]:checked'));
  $('#prizeSummary').textContent='選択中 '+picked.length+' / 4　'+picked.map(c=>c.closest('label').textContent.trim()).join('、');
}
document.addEventListener('change',e=>{
  if(!e.target.closest('#editForm'))return;
  if(e.target.hasAttribute('data-prize')&&$('#editForm').querySelectorAll('[data-prize]:checked').length>4){
    e.target.checked=false;alert('報酬は4種類までです。');
  }
  syncRules();
});
document.addEventListener('input',e=>{
  if(e.target.id==='prizeSearch')for(const row of document.querySelectorAll('.prize-list label'))row.hidden=!eventKey(row.textContent).includes(eventKey(e.target.value));
});
function readRules(f,x){
  const r={};
  for(const k of Object.keys(x))if(k.startsWith('ev_')){
    const key=k.slice(3),v=x[k];delete x[k];
    if(v!==''&&v!=null)r[key]=typeof v==='string'?v.trim():v;
  }
  delete x[''];
  if(!x.isEventTemplate){x.eventRules=null;return}
  for(const key of ['clearCondition','clearScene','failureScene','skipScene']){
    if(!r[key])delete r[key];
    else if(typeof r[key]!=='string'||r[key].length>300)throw Error('各結末の条件・内容は300字以内で入力してください。');
  }
  const chanceKeys=['cheapChance','normalChance','highChance'];
  for(const k of chanceKeys){
    if(r.trigger==='fixed')delete r[k];
    else if(r[k]!=null && (!Number.isFinite(r[k])||r[k]<0||r[k]>100))throw Error('選択の重みは0〜100で指定してください。');
  }
  if(r.trigger==='fixed'){
    delete r.minDepth;delete r.maxDepth;
    if(!Number.isSafeInteger(r.fixedDepth)||r.fixedDepth<1)throw Error('固定する深度は1以上の整数で指定してください。');
    if(data.events.some(e=>!e.archived&&!e.voided&&e.id!==x.id&&e.isEventTemplate&&e.eventRules?.trigger==='fixed'&&e.eventRules.fixedDepth===r.fixedDepth))
      throw Error('同じ深度の固定イベントがすでにあります。');
  }else delete r.fixedDepth;
  if(r.reward==='items'){
    r.rewardIds=Array.from(f.querySelectorAll('[data-prize]:checked'),c=>c.dataset.prize);
    if(!r.rewardIds.length||r.rewardIds.length>4)throw Error('報酬アイテムを1〜4種類選んでください。');
    if(new Set(r.rewardIds.map(id=>eventKey(data.items.find(i=>i.id===id)?.name))).size!==r.rewardIds.length)throw Error('同名の報酬を重複して選択できません。');
  }
  if(r.bodyMode!=='set'){delete r.lose;delete r.restore}
  if(!['existing','new'].includes(r.warp))for(const k of ['direction','distance','warpMin','warpMax','noTarget'])delete r[k];
  for(const [k,v] of Object.entries(r))if(!chanceKeys.includes(k)&&typeof v==='number'&&(!Number.isSafeInteger(v)||(k!=='moneyDelta'&&v<0)||
    (['moneyDelta','failureLoss'].includes(k)&&Math.abs(v)>100000000)||(/depth|distance|warp/i.test(k)&&v>10000)))throw Error('条件は整数で指定してください。深度と移動幅は0〜10000、所持金の増減は±1億万円までです。');
  for(const [lo,hi] of [['minDepth','maxDepth'],['minPrice','maxPrice'],['minMoney','maxMoney'],['warpMin','warpMax']])if(r[lo]>r[hi])throw Error('条件の下限が上限を超えています。');
  const parts=k=>String(r[k]||'').split(/[,、]/u).map(s=>s.trim()).filter(Boolean);
  for(const [a,b] of [['hasItems','noItems'],['missing','intact'],['lose','restore']])if(parts(a).some(v=>parts(b).includes(v)))throw Error('相反する条件に同じ品や部位が指定されています。');
  if(['lose','restore'].some(k=>parts(k).length>12||parts(k).some(v=>v.length>50)))throw Error('変更する部位は各12件まで、部位名は50文字までです。');
  x.eventRules=r;
}
const bodyParts=['左目','右目','左耳','右耳','鼻','口','心臓','脳','左肺','右肺','左腕','右腕','左足','右足','指',
  ...['左手','右手','左足','右足'].flatMap(limb=>['親指','人差指','中指','薬指','小指'].map(digit=>limb+'の'+digit))];

function explorerRoomOptions(selected){
  const rooms=data.rooms.filter(usableRow).sort((a,b)=>Number(a.depth||0)-Number(b.depth||0));
  return '<option value="">未設定</option>'+rooms.map(room=>
    '<option value="'+esc(room.id)+'" '+(room.id===selected?'selected':'')+'>'+
    esc((room.isInitial?'入口':'深度 '+(room.depth??'—'))+' / '+roomLabel(room))+'</option>').join('');
}

const canAssist=x=>usableRow(x)&&!['死亡','void'].includes(x.status);
function assistButton(mode,actor,target,label){
  return '<button type="button" class="btn small" data-assist="'+mode+'" data-actor="'+esc(actor)+'" data-target="'+esc(target)+'">'+esc(label)+'</button>';
}
const canGiveItem=item=>usableRow(item)&&Boolean(item.name?.trim());
function grantTypes(state){
  const types=new Map();
  for(const item of state.items){
    if(!canGiveItem(item))continue;
    const key=tradeKey(item);
    if(!types.has(key)||item.location==='catalog')types.set(key,item);
  }
  return types;
}

function grantDefinition(item){
  return {name:item.name,rank:item.rank||'',effect:item.effect||'',price:item.price??'',catalogKey:tradeKey(item),
    ...(item.carrySize?{carrySize:item.carrySize}:{}),...(item.eventOnly?{eventOnly:true}:{})};
}

function assistOrder(state,input){
  const actor=state.explorers.find(x=>x.id===input.actor&&canAssist(x));
  if(!actor)throw Error('活動中の探索者を選択してください。');
  const here=state.rooms.find(x=>x.id===actor.locationId&&usableRow(x));
  if(input.mode==='move'){
    const room=state.rooms.find(x=>x.id===input.target&&usableRow(x));
    if(!room||room.id===actor.locationId)throw Error('現在地と異なる移動先を選択してください。');
    const furniture=state.items.filter(i=>waitingItem(i)&&i.ownerId===actor.id);
    return {actor,here,room,furniture,description:personText(actor)+' を移動\n'+roomText(here)+' → '+roomText(room)+
      (furniture.length?'\n設置待ちのタンス・金庫 '+furniture.length+'点も移動します。':'')};
  }
  const type=grantTypes(state).get(input.target);
  if(!type)throw Error('付与するアイテムを選択してください。');
  const item=grantDefinition(type);
  return {actor,here,item,description:personText(actor)+' の所持品に「'+item.name+'」を新しく1点追加します。'};
}

function assistSignature(order){
  if(order.item)return JSON.stringify([order.actor.id,order.actor.name,order.item]);
  return JSON.stringify([order.description,order.actor.id,order.here?.id,order.room.id,order.furniture.map(x=>x.id).sort()]);
}

function assistPatch(state,order,reason,transaction,operator){
  const at=time(),actor={...order.actor,updatedAt:at},body={explorers:[actor],items:[]};
  const action=order.room?'運営による移動':'運営によるアイテム付与';
  const details=order.description+(reason?'\n理由 '+reason:'');
  const event={id:transaction,at,kind:order.room?'移動':'譲渡',title:action,description:details,explorerId:actor.id,roomId:order.room?.id||order.here?.id||''};
  if(order.room){
    actor.locationId=order.room.id;
    actor.arrivalId=transaction;
    actor.status='探索中';
    actor.lastRoomGuide=null;
    actor.routeNotes=[actor.routeNotes,'運営操作：'+roomText(order.here)+' → '+roomText(order.room)].filter(Boolean).join('\n');
    body.rooms=[{...order.room,updatedAt:at}];
    body.items=order.furniture.map(item=>({...item,roomId:order.room.id,updatedAt:at}));
    event.fromRoomId=order.here?.id||'';
  }else{
    const item={...order.item,id:transaction,ownerId:actor.id,location:'explorer',
      roomId:stationaryItem(order.item)?order.here?.id||'':'',operatorGrantId:transaction,createdAt:at,updatedAt:at};
    body.items=[item];
    event.itemId=item.id;
  }
  body.events=[event];
  body.audit=[{id:transaction,at,action,type:'探索者',label:actor.name,details,actor:operator}];
  return body;
}

const assistDialog=$('#assistDialog'),assistForm=$('#assistForm');
const assistFields=['actorSearch','targetSearch','mode','actor','target','reason'];
let assistance;
function assistChoices(field,entries,words,empty){
  const selected=field.value;
  const options=entries.filter(([key,label,meta])=>key===selected||matchesWords(words,[label,meta]));
  field.innerHTML=buyOption('',options.length?empty:'該当する記録がありません')+options.map(([key,label])=>buyOption(key,label)).join('');
  field.value=options.some(([key])=>key===selected)?selected:'';
}

function fillAssist(){
  const f=assistForm.elements,isMove=f.mode.value==='move';
  assistChoices(f.actor,data.explorers.filter(canAssist).map(x=>[x.id,personText(x),x.discordUserId]),f.actorSearch.value,'探索者を選択');
  const recipient=data.explorers.find(x=>x.id===f.actor.value);
  const options=isMove?data.rooms.filter(usableRow).filter(r=>r.id!==recipient?.locationId).sort((a,b)=>Number(a.depth||0)-Number(b.depth||0))
    .map(r=>[r.id,roomText(r),r.code]):
    [...grantTypes(data).values()].sort((a,b)=>a.name.localeCompare(b.name,'ja'))
      .map(x=>[tradeKey(x),[x.name,x.rank].filter(Boolean).join(' · '),x.effect]);
  assistChoices(f.target,options,f.targetSearch.value,isMove?'移動先を選択':'アイテムを選択');
  $('#assistFilterLabel').textContent=isMove?'移動先を絞り込む':'アイテムを絞り込む';
  $('#assistTargetLabel').textContent=isMove?'移動先の部屋':'アイテム';
  f.targetSearch.placeholder=isMove?'部屋名・深度・識別コード':'品名・ランク・効果';
  $('#assistHint').textContent=isMove?
    '扉代なしで移動します。Discordでは、本人が /status を実行すると移動先に入れます。':
    '選んだ品を探索者の所持品に新しく1点追加します。すでに持っている品も追加できます。';
  let preview;
  try{preview=assistOrder(data,{mode:f.mode.value,actor:f.actor.value,target:f.target.value})}catch{}
  $('#assistPreview').textContent=preview?.description||'対象を選択してください。';
  $('#assistSubmit').disabled=!preview;
}

function assistOpen(trigger){
  const f=assistForm.elements;
  assistForm.reset();
  f.mode.value=trigger.dataset.assist==='move'?'move':'give';
  resetAssist();
  f.actor.value=trigger.dataset.actor||'';
  fillAssist();
  f.target.value=trigger.dataset.target||'';
  fillAssist();
  assistDialog.showModal();
}

function resetAssist(){
  assistance={transaction:id()};
  $('#assistTitle').textContent='探索者への運営操作';
  $('#assistNotice').textContent='';
  $('#assistSubmit').textContent='内容を確認';
  $('#assistBack').hidden=true;
  for(const key of assistFields)assistForm.elements[key].disabled=false;
  fillAssist();
}

document.addEventListener('click',e=>{
  const button=e.target.closest('[data-assist]');
  if(button)assistOpen(button);
});
assistForm.addEventListener('input',e=>{
  if(e.target.type==='search'&&!e.isComposing)fillAssist();
});
assistForm.addEventListener('compositionend',e=>{
  if(e.target.type==='search')fillAssist();
});
assistForm.addEventListener('change',e=>{
  if(e.target.name==='mode'){
    assistForm.elements.targetSearch.value='';
    assistForm.elements.target.value='';
  }
  if(['mode','actor','target'].includes(e.target.name))fillAssist();
});
assistDialog.addEventListener('cancel',e=>{if(assistance.busy)e.preventDefault()});
$('#assistBack').addEventListener('click',()=>{if(!assistance.busy)resetAssist()});
assistForm.addEventListener('submit',async e=>{
  e.preventDefault();
  const f=assistForm.elements,button=$('#assistSubmit'),notice=$('#assistNotice');
  if(assistance.busy)return;
  if(assistance.done){assistDialog.close();return}
  if(!assistance.input){
    const input={mode:f.mode.value,actor:f.actor.value,target:f.target.value,reason:f.reason.value.trim()};
    try{
      assistance.signature=assistSignature(assistOrder(data,input));
    }catch(err){notice.textContent=err.message;return}
    assistance.input=input;
    for(const key of assistFields)f[key].disabled=true;
    $('#assistTitle').textContent='操作内容の確認';
    button.textContent='確定する';
    $('#assistBack').hidden=false;
    return;
  }
  const {input,signature,transaction}=assistance;
  const closers=[...assistForm.querySelectorAll('[data-close]')];
  assistance.busy=true;button.disabled=true;notice.textContent='';
  $('#assistBack').hidden=true;
  for(const close of closers)close.disabled=true;
  try{
    const state=await queuedSave(latest=>{
      if(latest.events.some(x=>x.id===transaction))return null;
      const order=assistOrder(latest,input);
      if(assistSignature(order)!==signature)throw Error('対象が変わりました。最新の内容を確認してください。');
      return assistPatch(latest,order,input.reason,transaction,$('#operator').textContent);
    });
    data=state;render();assistance.done=true;
    $('#assistTitle').textContent='運営操作を反映しました';
    button.textContent='閉じる';
  }catch(err){
    if(err.latestState){data=err.latestState;resetAssist();render()}else button.textContent='結果を確認';
    notice.textContent=err.message;
  }finally{
    assistance.busy=false;
    for(const close of closers)close.disabled=false;
    if(assistance.input)button.disabled=false;
  }
});

function adminExplorerFields(explorer){
  const enabled=explorer?.adminExplorer===true;
  const products=rewardProducts().slice().sort((a,b)=>a.name.localeCompare(b.name,'ja'));
  const catalogOptions='<option value="">名前を自由入力</option>'+products.map(item=>
    '<option value="'+esc(item.id)+'">'+esc(item.name)+'</option>').join('');
  const parts=[...new Set([...bodyParts,'髪',...(explorer?.missingParts||[])])];
  const partOptions='<option value="">部位を選択</option>'+parts.map(part=>'<option>'+esc(part)+'</option>').join('');
  return '<div class="full rule-box"><label class="check"><input type="checkbox" name="adminExplorer" '+(enabled?'checked':'')+'>アドミン探索者（現人神）</label>'+
    '<fieldset id="adminExplorerActions" class="form-grid" style="border:0;padding:12px 0 0;margin:0;min-width:0" '+(enabled?'':'hidden disabled')+'>'+
    '<p class="field-hint full">「現在位置」で行き先を選べば、扉代なしで移動します。Discordでは本人が /status で移動先に接続できます。</p>'+
    (explorer?.status==='死亡'?'<label class="check full"><input type="checkbox" name="adminRevive">復活する（現在位置で復活先を選択）</label>':'')+
    '<label class="check full"><input type="checkbox" name="adminRestoreBody">欠損をすべて回復する</label>'+
    '<span class="field-label full">身体部位の売買</span>'+
    select('取引','adminTrade','<option value="">取引しない</option><option value="sell">部位を売る</option><option value="buy">部位を買い戻す</option>')+
    select('部位','adminPart',partOptions)+input('取引額（万円）','adminAmount',0,'number',true,'0で無償')+
    '<span class="field-label full">アイテムを付与</span>'+
    select('登録済みアイテム','adminItem',catalogOptions)+input('自由入力の品名','adminItemName','','text')+
    select('自由入力のランク','adminRank',RANKS.map(rank=>'<option>'+esc(rank)+'</option>').join(''))+
    input('数量','adminQuantity',1,'number')+area('自由入力の効果・詳細','adminItemEffect','',true)+
    '</fieldset></div>';
}

function applyAdminExplorerEdit(form,old,next){
  const fields=form.querySelector('#adminExplorerActions');
  if(!fields)return;
  const read=name=>fields.elements.namedItem(name)?.value||'';
  const checked=name=>fields.elements.namedItem(name)?.checked===true;
  for(const name of ['adminRevive','adminRestoreBody','adminTrade','adminPart','adminAmount','adminItem','adminItemName','adminRank','adminQuantity','adminItemEffect'])delete next[name];
  if(next.adminExplorer!==true)return;
  if(old?.voided||old?.status==='void')throw Error('voidになった探索者は現人神に設定できません。');
  const revive=checked('adminRevive')||(old?.status==='死亡'&&next.status!=='死亡');
  const moved=(old?.locationId||'')!==next.locationId;
  const room=activeRoom(next.locationId);
  if(next.locationId&&!room)throw Error('有効な部屋を選択してください。');
  if(revive){
    if(!room)throw Error('復活先の部屋を選択してください。');
    if(old.discordUserId&&data.explorers.some(a=>a.id!==old.id&&a.discordUserId===old.discordUserId&&usableRow(a)&&!['死亡','void'].includes(a.status)))
      throw Error('このDiscordアカウントには別の活動中の探索者がいます。');
    next.status='探索中';
    next.revivedAt=time();
    next.diedAt='';
    next.deathReason='';
    log('現人神を復活','探索者',next.name,roomLabel(room));
  }
  if(room&&(revive||moved)){
    if(next.status==='死亡')throw Error('死亡した探索者を移動させるときは「復活する」を選択してください。');
    next.status='探索中';
    next.arrivalId=id();
    next.lastRoomGuide=null;
    for(const item of data.items.filter(i=>waitingItem(i)&&i.ownerId===old?.id)){
      item.roomId=room.id;
      item.updatedAt=time();
    }
    log('現人神を移動','探索者',next.name,roomLabel(room)+'（扉代なし）');
  }
  if(checked('adminRestoreBody'))next.missingParts=[];
  const trade=read('adminTrade');
  if(trade){
    const part=read('adminPart'), amount=read('adminAmount');
    if(!part||!moneyOK(amount)||!['sell','buy'].includes(trade))throw Error('取引する部位と、0以上の整数の金額を入力してください。');
    const missing=new Set(next.missingParts);
    if(missing.has(part)===(trade==='sell'))throw Error(trade==='sell'?'選択した部位はすでに欠損しています。':'買い戻す部位を欠損状態にしてから指定してください。');
    const balance=Number(next.money||0)+(trade==='sell'?1:-1)*Number(amount);
    if(!moneyOK(balance))throw Error('取引後の所持金が有効な範囲に収まりません。所持金か取引額を確認してください。');
    if(trade==='sell')missing.add(part);else missing.delete(part);
    next.missingParts=[...missing];
    next.money=balance;
    log(trade==='sell'?'現人神が部位を売却':'現人神が部位を買い戻し','探索者',next.name,part+' / '+fmt(amount));
  }
  const catalogId=read('adminItem'), customName=read('adminItemName').trim();
  if(catalogId||customName){
    if(catalogId&&customName)throw Error('登録済みの品か、自由入力の品名のどちらかを指定してください。');
    const item=catalogId?rewardProducts().find(p=>p.id===catalogId):{name:customName,rank:read('adminRank'),effect:read('adminItemEffect').trim()};
    const quantity=Number(read('adminQuantity'));
    if(!item||item.name.length>80||!Number.isInteger(quantity)||quantity<1||quantity>100)
      throw Error('品名は80文字以内、数量は1〜100の整数で指定してください。');
    for(let n=0;n<quantity;n++)data.items.unshift({
      ...grantDefinition(item),id:id(),location:'explorer',ownerId:next.id,
      roomId:stationaryItem(item)?room?.id||'':'',createdAt:time(),updatedAt:time(),
    });
    log('現人神へアイテムを付与','探索者',next.name,item.name+' × '+quantity);
  }
}

function formFor(kind,x){let f='';

if(kind==='explorer'){let miss=x?.missingParts||[],states=['探索中','生還','死亡'];if(x?.status==='void')states.push('void');f=input('名前','name',x?.name,'text',false,'探索者名')+select('状態','status',states.map(s=>'<option '+(x?.status===s?'selected':'')+'>'+s+'</option>').join(''),x?.status)+input('人物設定','personality',x?.personality,'text',true,'自由記述')+select('現在位置','locationId',explorerRoomOptions(x?.locationId),x?.locationId)+input('所持金（万円）','money',x?.money??10,'number')+input('通過した扉の枚数','passedDoors',x?.passedDoors,'number')+area('身体部位ごとの欠損状態（チェック項目＋補足）','bodyNotes',x?.bodyNotes,true,'')+'<div class="full"><span class="field-label">欠損部位</span><div class="check-wrap">'+bodyParts.map(s=>'<label class="check"><input type="checkbox" name="missingParts" value="'+s+'" '+(miss.includes(s)?'checked':'')+'>'+s+'</label>').join('')+'</div><span class="field-hint">新規探索者の初期所持金は10万円です。生還後の再挑戦分は運営が手動で記録してください。voidは専用画面から影響範囲を確認して処理します。</span></div>'+area('通過経路・訪問した部屋（自由記述）','routeNotes',x?.routeNotes,true)+habitControls(x)+area('運営メモ','notes',x?.notes,true)+adminExplorerFields(x);}
if(kind==='room'){let roomKeeper=x&&data.keepers.find(k=>k.id===x.keeperId||k.roomId===x.id);f=input('部屋名 / 識別情報','name',x?.name,'text',false,'任意')+input('深度','depth',x?.depth,'number')+input('層（深度から自動決定）','layer',x?.isInitial?'入口':Number(x?.depth)>0?'第'+Math.floor(Number(x?.depth))+'層':'入口','text',false,'深度に基づく固定表記',true)+input('部屋識別コード','code',x?.code,'text')+area('探索者に見える部屋の説明','description',x?.description,true,'公開情報だけを記録')+select('生成者（最初の部屋は空欄）','creatorId',explorerOptions(x?.creatorId),x?.creatorId)+'<div class="full"><span class="field-label">店員</span><span class="field-hint">'+(roomKeeper?'生成済み：'+esc(roomKeeper.name):'店員は部屋の生成時にBotが作成します。この画面での設定は不要です。')+'</span></div>'+area('訪問者（探索者名を1行に1名）','visitorsText',(x?.visitorIds||[]).map(id=>getName('explorer',id)).filter(n=>n!=='—').join('\n'),true)+input('残留物 / 商品','residue',x?.residue,'text',true,'自由記述')+area('運営メモ','notes',x?.notes,true);for(let i=0;i<3;i++){let d=x?.doors?.[i]||{};f+='<div class="full door-form"><h4>扉 '+(i+1)+'</h4><div class="door-grid"><label>価格（万円）<input class="field" name="door'+i+'_price" type="number" value="'+esc(d.price??'')+'"></label><label>状態<select class="field" name="door'+i+'_status">'+['未設定','未開封','開放','通過済み','閉鎖'].map(s=>'<option '+(d.status===s?'selected':'')+'>'+s+'</option>').join('')+'</select></label><label>備考<input class="field" name="door'+i+'_notes" value="'+esc(d.notes||'')+'"></label></div><span class="field-hint">接続先の部屋は事前登録しません。Discordで探索者が扉を開いた瞬間に生成されます。</span></div>'}f+='<label class="check full"><input type="checkbox" name="isInitial" '+(x?.isInitial?'checked':'')+'>最初の部屋</label>';}
if(kind==='item'){f=input('名称','name',x?.name,'text',false,'アイテム名')+select('ランク','rank',RANKS.map(s=>'<option '+(x?.rank===s?'selected':'')+'>'+s+'</option>').join(''),x?.rank)+input('価格（万円・未確定は空欄）','price',x?.price,'number')+select('所在','location',['未設定','採用済みアイテム','room','explorer','shop'].map((s,i)=>'<option value="'+(['','catalog','room','explorer','shop'][i])+'" '+(x?.location===['','catalog','room','explorer','shop'][i]?'selected':'')+'>'+(['未設定','採用済みアイテム','部屋','探索者の所持','売買所'][i])+'</option>').join(''),x?.location)+'<div class="field-hint full">イベント報酬に使う品は、所在を「採用済みアイテム」にすると限定設定が表示されます。</div>'+itemLimitField(x)+select('部屋','roomId',roomOptions(x?.roomId))+select('所持者','ownerId',explorerOptions(x?.ownerId))+select('作成者（直接痕跡の追跡）','createdBy',explorerOptions(x?.createdBy))+area('効果説明','effect',x?.effect,true,'効果は運営が記録')+area('運営メモ','notes',x?.notes,true);}
if(kind==='saving'){f=(x?'':'<div class="banner full">手動記録です。所持金や所持品は変わりません。連動させる場合は一覧の「＋ 貯蓄を設置」を選んでください。</div>')+input('名称','name',x?.name,'text',false,'名称')+select('種類','kind',['貯金箱','タンス','金庫','裸の現金','放置アイテム','その他'].map(s=>'<option '+(x?.kind===s?'selected':'')+'>'+s+'</option>').join(''),x?.kind)+select('設置部屋','roomId',roomOptions(x?.roomId))+select('設置者','placedBy',explorerOptions(x?.placedBy))+input('貯蓄額（万円）','amount',x?.amount,'number')+select('状態','status',['保管中','回収済み','消滅','その他'].map(s=>'<option '+(x?.status===s?'selected':'')+'>'+s+'</option>').join(''),x?.status)+select('回収者','recoveredBy',explorerOptions(x?.recoveredBy))+area('置き方','placement',x?.placement,true)+'<label class="full check"><input type="checkbox" name="hidden" '+(x?.hidden?'checked':'')+'>部屋の通常描写から隠す</label>'+safeFields(x)+area('隠し方 / 回収条件','recovery',x?.recovery,true,'金庫の番号は自動照合用の欄へ入力')+'<div class="full"><span class="field-label">金庫の入力回数（探索者ごとに最大3回の仕様を参照）</span><div class="form-grid">'+data.explorers.map(e=>'<label><span class="field-label">'+esc(e.name)+'</span><input class="field" type="number" min="0" name="attempt_'+e.id+'" value="'+esc(x?.attempts?.[e.id]??0)+'"></label>').join('')+'</div><span class="field-hint">照合ごとに自動で記録します。必要に応じて運営が修正できます。</span></div>'+area('回収履歴・運営メモ','notes',x?.notes,true);}
if(kind==='keeper'){f=input('店員名','name',x?.name,'text',false,'名前')+select('部屋','roomId',roomOptions(x?.roomId))+input('所持金（万円）','money',x?.money,'number')+area('収支・取引履歴（手動記録）','ledger',x?.ledger,true)+area('運営メモ','notes',x?.notes,true);}
if(kind==='event'){f='<label class="check full"><input type="checkbox" name="isEventTemplate" '+(x?.isEventTemplate?'checked':'')+'>イベント候補として登録（固定・任意）</label>'+input('イベント名','title',x?.title,'text',true,'自由記述')+area('イベント内容・起こりうる影響','description',x?.description,true)+input('扉価格との目安（自由記述）','priceGuidance',x?.priceGuidance,'text',true,'例：高額な扉で起こることがある')+eventPanel(x)+select('記録種別','kind',['取引','遭遇','譲渡','協力','情報共有','移動','イベント','その他'].map(s=>'<option '+(x?.kind===s?'selected':'')+'>'+s+'</option>').join(''),x?.kind)+select('探索者','explorerId',explorerOptions(x?.explorerId))+select('部屋','roomId',roomOptions(x?.roomId))+input('履歴用金額（所持金に影響しません）','amount',x?.amount,'number')+area('運営メモ','notes',x?.notes,true);}
return '<div class="form-grid">'+f+'</div>'}
const KIND_NAME={explorer:'探索者',room:'部屋',item:'アイテム',saving:'貯蓄・残留物',keeper:'店員',event:'出来事・取引'};
let openedInputs;
const inputKey=el=>JSON.stringify([el.name,el.type==='checkbox'?el.value:null]);
function editorInputs(form){
  return new Map([...form.elements].filter(el=>el.name).map(el=>[inputKey(el),el.type==='checkbox'?el.checked:el.value]));
}
function openEditor(kind,record){let x=record||null,dlg=$('#editor');$('#dialogTitle').textContent=(x?'編集':'登録')+'：'+KIND_NAME[kind];$('#dialogBody').innerHTML=formFor(kind,x);$('#dialogLeft').innerHTML=x&&kind==='room'?'<button type="button" class="btn danger" data-record="delete:room:'+x.id+'">部屋を完全削除</button>':'';dlg.dataset.kind=kind;dlg.dataset.id=x?.id||'';lockLinkedFields(kind,x);syncRules();openedInputs=editorInputs($('#editForm'));if(!dlg.open)dlg.showModal()}
function readForm(form){let o={};new FormData(form).forEach((v,k)=>{if(k==='missingParts'){(o[k]||(o[k]=[])).push(v)}else o[k]=v});form.querySelectorAll('input[type=number]').forEach(el=>{if(el.name)o[el.name]=el.value===''?'':Number(el.value)});form.querySelectorAll('input[type=checkbox]:not([name=missingParts])').forEach(el=>o[el.name]=el.checked);return o}
function saveRecord(kind,x){let list=data[kind==='explorer'?'explorers':kind==='room'?'rooms':kind==='item'?'items':kind==='saving'?'savings':kind==='keeper'?'keepers':'events'];let was=list.find(y=>y.id===x.id),action=was?'更新':'登録',before=was?JSON.stringify(was):'';if(kind==='room'){let roomDepth=Number(x.depth)||0;x.layer=was?.eventRun?'イベント':x.isInitial||roomDepth<=0?'入口':'第'+Math.floor(roomDepth)+'層';x.doors=was?.eventRun?[]:[0,1,2].map(i=>({...was?.doors?.[i],price:x['door'+i+'_price'],status:x['door'+i+'_status'],destinationId:was?.doors?.[i]?.destinationId||'',warpTo:was?.doors?.[i]?.warpTo||'',event:was?.doors?.[i]?.event||'',notes:x['door'+i+'_notes']}));delete x.visitorsText;for(let i=0;i<3;i++)for(let k of ['price','status','notes'])delete x['door'+i+'_'+k];x.visitorIds=(($('#editForm [name=visitorsText]').value||'').split(/\r?\n/).map(n=>data.explorers.find(e=>e.name===n)?.id).filter(Boolean));}
if(kind==='saving'){x.attempts={...was?.attempts};for(const e of data.explorers)x.attempts[e.id]=Number(x['attempt_'+e.id]||0);for(const k of Object.keys(x))if(k.startsWith('attempt_'))delete x[k]}
if(kind==='item'){
  x.createdBy=x.createdBy||'';
  if(waitingItem({...was,...x})){
    const owner=data.explorers.find(a=>a.id===x.ownerId);
    if(!activeRoom(owner?.locationId))throw Error('一時所持する探索者の現在地を確認してください。');
    if(x.roomId&&x.roomId!==owner.locationId)throw Error('タンス・金庫の一時所持は探索者の現在地に限ります。部屋を確認してください。');
    if(was&&waitingItem(was)&&!mayPlace(was,owner.locationId)&&!x.roomId)
      throw Error('元の入手部屋と現在地が異なります。所在を確認し、補正する場合は「部屋」に現在地を明示してください。');
    x.roomId=owner.locationId;
  }
  if(x.location!=='catalog'||x.carryBonus==='')x.carryBonus=null;
  if(x.carryBonus!=null&&(!Number.isSafeInteger(x.carryBonus)||x.carryBonus<0))throw Error('携帯枠の増加量は0以上の整数で指定してください。');
  x.eventOnly=x.location==='catalog'&&!!x.eventOnly;
  if(x.location==='catalog'){
    x.name=x.name.trim();
    if(!x.name||x.name.length>80)throw Error('採用済みの品名は1〜80文字で入力してください。');
    if(rewardProducts().some(i=>i.id!==x.id&&eventKey(i.name)===eventKey(x.name)))throw Error('同名の採用済みアイテムがあります。既存の品を編集してください。');
    x.catalogKey=x.name.toLocaleLowerCase('ja');
  }
  if(was?.location==='catalog'&&x.location!=='catalog'&&data.events.some(e=>e.isEventTemplate&&!e.archived&&!e.voided&&e.eventRules?.rewardIds?.includes(was.id)))throw Error('イベントの指定報酬に使われています。先にイベント候補を編集してください。');
}
if(kind==='event'){x.at=time();if(!x.amount)x.amount=''}
x.id=x.id||id();x.updatedAt=time();if(was)Object.assign(was,x);else list.unshift(x);let detail;if(!was)detail='新しい記録を作成';else{let old=JSON.parse(before),labels={adminExplorer:'現人神の設定',eventOnly:'イベント限定',eventRules:'発生条件・報酬',actionMemories:'行動記憶',name:'名前',status:'状態',money:'所持金',locationId:'現在位置',passedDoors:'通過扉数',missingParts:'身体状態',depth:'深度',creatorId:'生成者',doors:'扉接続',price:'価格',rank:'ランク',ownerId:'所持者',roomId:'所在部屋',amount:'金額'};let keys=['adminExplorer','eventOnly','eventRules','actionMemories','name','status','money','locationId','passedDoors','missingParts','depth','creatorId','doors','price','rank','ownerId','roomId','amount','bodyNotes','routeNotes','notes'];detail=keys.filter(k=>JSON.stringify(old[k]??'')!==JSON.stringify(x[k]??'')).map(k=>labels[k]||k).join('・')||'記録内容を更新';}log(action,KIND_NAME[kind],titleFor(x,kind),detail);}
function archive(kind,key){const before=structuredClone(data);let map={explorer:'explorers',room:'rooms',item:'items',saving:'savings',keeper:'keepers'},list=data[map[kind]],x=list?.find(x=>x.id===key);if(!x)return;let label=titleFor(x,kind);x.archived=true;x.archivedAt=time();log('記録を無効化',KIND_NAME[kind],label,'一覧から非表示にしました。データは保持されています。');$('#editor').close();persist(before).then(render).catch(err=>alert(err.message))}
function doVoid(){
let x=data.explorers.find(e=>e.id===$('#voidTarget').value);if(!x||!$('#voidAck')?.checked)return;
const before=structuredClone(data);let z=voidImpact(x),roomIds=new Set(z.rooms.map(r=>r.id)),removedItems=z.directItems,removedSavings=z.directSavings,removedKeepers=z.keepers;
data.hardDelete=[];
const removeRows=(collection,rows)=>{for(const row of rows)data.hardDelete.push({collection,id:row.id,_version:row._version||0});data[collection]=data[collection].filter(row=>!rows.some(target=>target.id===row.id))};
const survivors=data.rooms.filter(r=>!r.voided&&!r.archived&&!roomIds.has(r.id));
const displaced=data.explorers.filter(e=>e.id!==x.id&&roomIds.has(e.locationId));
for(const e of displaced){if(survivors.length){const target=survivors[Math.floor(Math.random()*survivors.length)];e.locationId=target.id;e.updatedAt=time()}else{e.locationId='';e.status='要確認'}}
removeRows('rooms',z.rooms);removeRows('items',removedItems);removeRows('savings',removedSavings);removeRows('keepers',removedKeepers);
const removedEvents=data.events.filter(e=>roomIds.has(e.roomId));removeRows('events',removedEvents);
for(const r of data.rooms){if((r.doors||[]).some(d=>roomIds.has(d.destinationId)))r.doors=r.doors.map(d=>roomIds.has(d.destinationId)?{...d,destinationId:'',status:'未開封'}:d)}
x.status='void';x.locationId='';x.voidedAt=time();x.routeNotes='';x.bodyNotes=x.bodyNotes||'';
log('void処理','void',x.name,'消滅部屋 '+roomIds.size+' / アイテム '+removedItems.length+' / 貯蓄・残留物 '+removedSavings.length+' / 店員 '+removedKeepers.length+' / 巻き込まれ '+displaced.length+'。部屋記録は削除。');
persist(before).then(render).catch(err=>alert('void処理を保存できませんでした。'+err.message))}
document.addEventListener('click',async e=>{let p=e.target.closest('[data-page]');if(p){page=p.dataset.page;query='';itemRank='';itemPlace='';render();return}let c=e.target.closest('[data-close]');if(c){c.closest('dialog')?.close();return}let a=e.target.closest('[data-action]');if(a){let op=a.dataset.action;if(op==='add-explorer')openEditor('explorer');else if(op==='add-room')openEditor('room');else if(op==='add-item')openEditor('item');else if(op==='add-saving')openEditor('saving');else if(op==='add-keeper')openEditor('keeper');else if(op==='add-template'){openEditor('event');$('#editForm [name=isEventTemplate]').checked=true;$('#editForm [name=kind]').value='イベント';syncRules()}else if(op==='add-event')openEditor('event');else if(op==='export-data'){let blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='egrui-backup-'+new Date().toISOString().slice(0,10)+'.json';link.click();URL.revokeObjectURL(link.href)}else if(op==='import-data')$('#backupFile').click();else if(op.startsWith('edit-room:'))openEditor('room',data.rooms.find(x=>x.id===op.split(':')[1]));else if(op.startsWith('void-run')){if(!$('#voidAck')?.checked){alert('対象一覧を確認するチェックを入れてください。');return}$('#confirmBody').innerHTML='<p>探索者「'+esc(data.explorers.find(x=>x.id===$('#voidTarget').value)?.name)+'」に対するvoid処理を記録します。対象一覧を確認済みです。</p>';$('#confirmDo').onclick=()=>{$('#confirm').close();doVoid()};$('#confirm').showModal()}return}let ed=e.target.closest('[data-edit]');if(ed){let map={explorer:'explorers',room:'rooms',item:'items',saving:'savings',keeper:'keepers',event:'events'};openEditor(ed.dataset.edit,data[map[ed.dataset.edit]].find(x=>x.id===ed.dataset.id));return}});
$('#backupFile').addEventListener('change',async e=>{let file=e.target.files[0];if(!file)return;try{let incoming=JSON.parse(await file.text()),keys=['explorers','rooms','items','savings','keepers','events','audit'];if(!keys.every(k=>Array.isArray(incoming[k])))throw Error('バックアップ形式が異なります');if(!confirm('現在の共有記録をバックアップ内容で置き換えます。事前に現データを書き出しましたか？'))return;for(const k of ['botReceipts','botHandoffs','operatorSettings','aiRulings','itemProposals'])incoming[k]=Array.isArray(incoming[k])?incoming[k]:(data[k]||[]);incoming.operatorSettings=incoming.operatorSettings.filter(x=>!usageRow(x)).concat((data.operatorSettings||[]).filter(usageRow));incoming.hardDelete=[];for(const k of [...keys,'botReceipts','botHandoffs','operatorSettings','aiRulings','itemProposals']){const current=data[k]||[],nextRows=incoming[k]||[],nextIds=new Set(nextRows.map(x=>x.id));for(const old of current){if(!nextIds.has(old.id))incoming.hardDelete.push({collection:k,id:old.id,_version:old._version||0})}for(const row of nextRows){const old=current.find(x=>x.id===row.id);row._version=old?old._version||0:0}}const before=data;data=incoming;await persist(before);render()}catch(err){alert('読み込みに失敗しました: '+err.message)}finally{e.target.value=''}});
document.addEventListener('submit',async e=>{
  if(e.target.id!=='editForm')return;
  e.preventDefault();
  const f=e.target,editor=$('#editor'),kind=editor.dataset.kind,key=editor.dataset.id,x=readForm(f),button=f.querySelector('[type="submit"]');
  if(button.disabled)return;
  button.disabled=true;
  const before=structuredClone(data),label=button.textContent;
  button.textContent='保存中…';
  try{
    if(key)x.id=key;
    checkLinkedEdit(kind,key,x);
    if(kind==='event'){readRules(f,x);x.at=time()}
    if(kind==='explorer'){
      const old=data.explorers.find(a=>a.id===key);
      if(x.adminExplorer!==true&&old?.locationId&&old.locationId!==x.locationId){
        const held=data.items.filter(i=>waitingItem(i)&&i.ownerId===key);
        if(held.length&&!held.every(i=>acquiredRoom(i)===x.locationId&&!!x.locationId))
          throw Error('未設置のタンス・金庫が '+held.length+' 点あります。「アイテム」からすべて設置してから移動してください。');
      }
      saveHabits(old,x);
      const known=Array.from(f.querySelectorAll('[name=missingParts]'),el=>el.value);
      x.missingParts=[...(x.missingParts||[]),...(old?.missingParts||[]).filter(p=>!known.includes(p))];
      if(x.adminExplorer===true)x.id=x.id||id();
      applyAdminExplorerEdit(f,old,x);
      if(old){
        const revised={...old,...x};
        if(displayLook(old)!==displayLook(revised)){
          rememberLook(revised,'運営による身体状態の編集');
          x.appearanceHistory=revised.appearanceHistory;
        }
      }
    }
    if(kind==='saving'){
      const code=x.newSafeCode;
      delete x.newSafeCode;
      if(x.kind==='金庫'&&code){
        x.safeSalt=id();
        x.safeHash=await safeDigest(x.safeSalt,code);
      }
    }
    saveRecord(kind,x);
    await persist(before);editor.close();render();
   }catch(err){
    data=err.latestState||before;
    if(err.latestState&&key){
      const values=editorInputs(f),latest=recordById(kind,key);
      if(latest){
        const original=openedInputs;
        openEditor(kind,latest);
        for(const el of f.elements){
          const key=inputKey(el);
          if(!values.has(key)||values.get(key)===original.get(key))continue;
          if(el.type==='checkbox')el.checked=values.get(key);else el.value=values.get(key);
        }
        const actions=f.querySelector('#adminExplorerActions');
        if(actions)actions.hidden=actions.disabled=!f.elements.adminExplorer.checked;
        syncRules();
      }
    }
    alert(err.message);
  }finally{button.textContent=label;button.disabled=false}
});
document.addEventListener('click',e=>{let el=e.target.closest('[data-record]');if(!el)return;let [action,kind,key]=el.dataset.record.split(':');if(action==='reload'){load().then(render).catch(err=>alert(err.message));return}manageRecord(action,kind,key)});
document.addEventListener('click',e=>{let inspect=e.target.closest('[data-refs]');if(inspect){openReferences(inspect.dataset.refs,inspect.dataset.id);return}let edit=e.target.closest('[data-reference-edit]');if(edit){let map={explorer:'explorers',room:'rooms',item:'items',saving:'savings',keeper:'keepers',event:'events'};$('#references').close();openEditor(edit.dataset.referenceEdit,data[map[edit.dataset.referenceEdit]]?.find(x=>x.id===edit.dataset.id))}});
// Keep the live input mounted so IME composition, selection and mobile focus survive filtering.
const searchFields='[data-search],[data-maint-search],#itemWords,#rulingWords';
const composingFields=new WeakSet();
function refreshSearch(input){
  if(!input.isConnected||!input.matches(searchFields)||composingFields.has(input))return;
  if(input.id==='itemWords'){updateItems();return}
  if(input.id==='rulingWords'){refreshRulings();return}
  const maintenanceSearch=input.hasAttribute('data-maint-search');
  if(!maintenanceSearch)query=input.value;
  const view=({explorers,rooms,economy,maintenance})[page];
  if(!view)return;
  const next=document.createElement('template');
  next.innerHTML=view();
  const selector=maintenanceSearch?'.filter-row':'.searchbar';
  const toolbar=input.closest(selector);
  const updated=next.content.querySelector(selector);
  if(!toolbar||!updated)return;
  if(!maintenanceSearch)toolbar.querySelector('.toolbar-note').textContent=updated.querySelector('.toolbar-note').textContent;
  while(toolbar.nextSibling)toolbar.nextSibling.remove();
  while(updated.nextSibling)toolbar.parentNode.append(updated.nextSibling);
  setupLists();
}
document.addEventListener('compositionstart',e=>{
  if(e.target.matches(searchFields))composingFields.add(e.target);
});
document.addEventListener('compositionend',e=>{
  if(composingFields.delete(e.target))refreshSearch(e.target);
});
document.addEventListener('input',e=>{
  if(!e.isComposing)refreshSearch(e.target);
});
document.addEventListener('change',e=>{if(e.target.name==='adminExplorer'&&e.target.form?.id==='editForm'){const actions=$('#adminExplorerActions');actions.hidden=actions.disabled=!e.target.checked}else if(e.target.id==='voidTarget')previewVoid();else if(e.target.id==='maintKind'||e.target.id==='maintArchived')render()});
async function start(){try{await load();render()}catch(e){$('#main').innerHTML=heading('接続できません','保存データに接続できませんでした','')+'<div class="banner warn">'+esc(e.message)+' ページを再読み込みしてください。</div>'}}
start();
</script></body></html>`;

import { readWorldState, saveWorldState, worldCollections } from "./world-state.js";

const initial = Object.fromEntries(worldCollections.map((key) => [key, []]));
const githubPagesOrigin = "https://charlotte5227.github.io";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/state") {
      const origin = request.headers.get("origin");
      if (origin && origin !== url.origin && origin !== githubPagesOrigin) return new Response("Origin not allowed", { status: 403 });
      const cors = origin ? { "access-control-allow-origin": origin, "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type", "access-control-max-age": "86400", "vary": "Origin" } : {};
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
      const json = (body, status = 200) => Response.json(body, { status, headers: { ...cors, "cache-control": "no-store" } });
      if (!env.DB) return json({ error: "Database binding missing" }, 503);
      if (request.method === "GET") {
        return json(await readWorldState(env.DB));
      }
      if (request.method === "POST") {
        const raw = await request.text();
        if (raw.length > 1_500_000) return json({ error: "Payload too large" }, 413);
        let body;
        try { body = JSON.parse(raw); } catch { return json({ error: "Invalid JSON" }, 400); }
        if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "JSON object required" }, 400);
        try {
          const saved = await saveWorldState(env.DB, body);
          if (saved.conflict) return json({ error: "Conflict", conflict: saved.conflict, revision: saved.conflict.currentRevision }, 409);
          return json({ ok: true, revision: saved.state._revision, state: saved.state });
        } catch (error) {
          console.error(error);
          return json({ error: "Invalid state change", message: String(error.message || error) }, 400);
        }
      }
      return new Response("Method not allowed", { status: 405, headers: { ...cors, allow: "GET, POST, OPTIONS" } });
    }
    if (url.pathname !== "/") return new Response("Not found", { status: 404 });
    const operator = request.headers.get("oai-authenticated-user-email") || "運営者";
    const page = html.replace("<title>エグルアイ運営室</title>", "<title>エグルアイ運営室</title><meta name=\"operator\" content=\"" + operator.replace(/[&<>\"]/g, "") + "\">");
    return new Response(page, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
  },
};
