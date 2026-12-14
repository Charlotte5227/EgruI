"use strict";
const el=id=>document.getElementById(id);
let key=sessionStorage.getItem("egrui-key"), ticket="", timer, active=false;
const put=(id,value)=>{el(id).textContent=value};
function logout(){
  clearTimeout(timer);
  key="";ticket="";
  sessionStorage.removeItem("egrui-key");
  el("key").value="";
  el("login").hidden=false;
  el("panel").hidden=el("logout").hidden=true;
}
async function api(action,payload={}){
  const res=await fetch("/api/"+action,{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
    body:JSON.stringify(payload),cache:"no-store",signal:AbortSignal.timeout(15000)});
  if(res.status===401){logout();throw Error("更新キーを確認してください。")}
  if(res.status===403)throw Error("専用のTailscale URLかSSH転送先から開いてください。");
  if(res.status===409)return null;
  if(!res.ok)throw Error("更新室に接続できません。再読み込みしてください。");
  return res.json();
}
function notice(text,style=""){
  put("notice",text);
  el("notice").className=style;
}
function draw(s){
  el("panel").hidden=el("logout").hidden=false;
  el("login").hidden=true;
  const busy=s.status==="working", p=s.plan;
  put("running",busy?"処理中":s.running?"● Bot稼働中":"稼働未確認");
  el("running").className="pill"+(s.running||busy?"":" wait");
  if(!busy){
    put("now",s.current?s.current.slice(0,7):"版未特定");
    put("ram",s.ram==null?"":"空きメモリ "+s.ram+" MiB");
    put("disk",s.disk==null?"":"ディスク空き "+(s.disk/1024).toFixed(1)+" GiB");
  }
  put("dest",p?.rollback?"直前の版":"GitHubの最新版");
  put("next",p?p.sha.slice(0,7)||"退避版":busy?"…":"未確認");
  put("title",p?.title||"");
  el("check").disabled=busy||s.interrupted;
  el("undo").disabled=busy||s.interrupted||!s.backup;
  el("interrupted").hidden=!s.interrupted;
  notice(s.message||s.warning||"",busy?"busy":s.status==="error"||s.warning?"error":"");
  const show=!!p?.ticket&&s.status==="confirm";
  el("changes").hidden=!show;
  if(show){
    if(ticket!==p.ticket)el("agree").checked=false;
    ticket=p.ticket;
    el("apply").disabled=!el("agree").checked;
    put("apply",p.rollback?"直前の版に戻して再起動":"この版に更新して再起動");
    put("count",p.files.length+"件の変更");
    el("files").replaceChildren();
    for(const f of p.files){
      const div=document.createElement("div"),name=document.createElement("code"),kind=document.createElement("span");
      name.textContent=f.name;
      kind.textContent=f.action;
      kind.className=f.action==="変更"?"edit":f.action==="削除"?"remove":"";
      div.className="file";div.append(name,kind);el("files").append(div);
    }
    el("link").hidden=!p.sha;
    if(p.sha)el("link").href="https://github.com/Charlotte5227/EgruI/commit/"+p.sha;
    put("transfer","構文・依存ファイルの検査済み　"+(p.rollback?"VM内のバックアップを使用":"取得したJS "+(p.bytes/1024).toFixed(1)+" KiB"));
    put("local",p.unknown?"現在の版を特定できません。VMで直接編集した内容も置き換わる可能性があります。":"");
  }else ticket="";
  el("history").replaceChildren();
  el("past").hidden=!s.history.length;
  for(const [when,result] of s.history){
    const line=document.createElement("p"),date=document.createElement("small");
    date.textContent=new Date(when*1000).toLocaleString("ja-JP",{timeZone:"Asia/Tokyo"})+" JST";
    line.append(date,document.createTextNode(result));el("history").append(line);
  }
  if(busy)timer=setTimeout(()=>request(),1500);
}
async function request(action){
  if(active)return;
  active=true;
  clearTimeout(timer);
  try{
    if(action){
      el("check").disabled=el("undo").disabled=el("apply").disabled=true;
      await api(action,{ticket});
    }
    const s=await api("status");
    sessionStorage.setItem("egrui-key",key);
    draw(s);
  }catch(e){
    const msg=e.name==="Error"?e.message:"接続できません。更新中は再実行せず、再読み込みで確認してください。";
    if(!el("login").hidden)put("loginError",msg);
    else notice(msg,"error");
  }finally{active=false}
}
el("auth").onsubmit=e=>{e.preventDefault();key=el("key").value.trim();el("key").value="";request()};
el("logout").onclick=logout;
el("agree").onchange=()=>{el("apply").disabled=!el("agree").checked};
el("check").onclick=()=>request("check");
el("undo").onclick=()=>request("previous");
el("apply").onclick=()=>{if(el("agree").checked&&ticket)request("apply")};
el("recover").onclick=()=>{if(confirm("直前の版に戻して再起動しますか？"))request("recover")};
if(key)request();
