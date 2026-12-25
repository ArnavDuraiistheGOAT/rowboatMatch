const samples=[
{id:"analyst",name:"Data Analyst Agent",description:"Cleans datasets, finds patterns, and communicates findings with charts.",skills:["python","pandas","data analysis","csv","statistics","visualization","charts"],tools:["code execution","file access","python"]},
{id:"python",name:"Python Specialist",description:"Builds, debugs, and refactors Python scripts and automation.",skills:["python","debugging","scripting","automation","pandas","testing"],tools:["code execution","file access","python"]},
{id:"research",name:"Research Agent",description:"Finds information across sources and writes structured research summaries.",skills:["research","web search","summarization","citations","analysis"],tools:["web search","browser"]},
{id:"general",name:"General Assistant",description:"Handles broad writing, planning, explanations, and knowledge work.",skills:["writing","planning","reasoning","summarization","communication"],tools:["text generation"]}
];
let agents=[...samples];
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const list=v=>Array.isArray(v)?v.filter(x=>typeof x==="string").slice(0,30):[];
function renderResults(data,task){
 const ranked=Array.isArray(data.rankings)?data.rankings:[];
 const byId=new Map(agents.map(a=>[a.id,a]));
 const valid=ranked.filter(r=>byId.has(String(r.id))).map(r=>({...r,a:byId.get(String(r.id)),score:Math.max(0,Math.min(100,Math.round(Number(r.score)||0)))})).sort((a,b)=>b.score-a.score);
 const qualified=valid.filter(r=>r.qualified);
 $("results").hidden=false;$("summary").textContent=data.taskUnderstanding||task;
 $("count").textContent=agents.length+" AGENTS ANALYZED · "+qualified.length+" QUALIFIED";
 const reqs=Array.isArray(data.requirements)?data.requirements:[];
 const reqHtml=reqs.slice(0,8).map(r=>'<span class="tag">'+esc(r.name)+' · '+esc(r.importance||"needed")+'</span>').join("");
 const intro='<div class="ai-understanding"><b>WHAT THE AI UNDERSTOOD</b><div class="tags">'+reqHtml+'</div><p>'+esc(data.recommendation||"Rankings are based on the available agent profiles.")+'</p></div>';
 const cards=valid.map((r,i)=>'<article class="rank"><div class="num">'+String(i+1).padStart(2,"0")+'</div><div><div class="rname">'+esc(r.a.name)+' '+(r.qualified?'<span class="qualified">QUALIFIED</span>':'<span class="not-qualified">NOT QUALIFIED</span>')+'</div><div class="desc">'+esc(r.matchSummary||r.a.description||"No explanation returned.")+'</div><div class="bar"><span style="width:'+r.score+'%"></span></div><div class="tags">'+list(r.strengths).slice(0,4).map(x=>'<span class="tag">'+esc(x)+'</span>').join("")+'</div>'+(list(r.gaps).length?'<div class="gaps">Missing: '+list(r.gaps).map(esc).join(", ")+'</div>':"")+'</div><div class="score">'+r.score+'<small>FIT / 100</small><small class="confidence">'+esc(r.confidence||"unknown")+' confidence</small></div></article>').join("");
 const empty=qualified.length?"":'<div class="no-match"><b>No suitable agent found.</b><p>None of the available profiles meets the task requirements. Add more agents with relevant capabilities and try again.</p></div>';
 $("rankings").innerHTML=intro+empty+cards;$("results").scrollIntoView({behavior:"smooth"});
}
async function matchTask(){
 const task=$("task").value.trim();if(!task){$("task").focus();return}
 if(!agents.length){alert("Import an agent list first.");return}
 if(agents.length>50){alert("For this beta, import 50 agents or fewer per match.");return}
 const button=$("match");button.disabled=true;button.textContent="Understanding task…";
 $("results").hidden=false;$("summary").textContent="The AI is identifying the task's core requirements and comparing your agents…";
 $("count").textContent="ANALYZING";$("rankings").innerHTML='<div class="loading">Understanding the task and evaluating agent capabilities…</div>';
 try{
  const response=await fetch("/api/match",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({task,agents})});
  const payload=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(payload.error||"AI matching request failed ("+response.status+").");
  renderResults(payload,task);
 }catch(error){
  $("rankings").innerHTML='<div class="no-match"><b>AI matching is not available yet.</b><p>'+esc(error.message)+'</p><p>Open the Vercel deployment after the backend is configured. The site will not silently fall back to misleading keyword scores.</p></div>';
  $("count").textContent="AI OFFLINE";
 }finally{button.disabled=false;button.textContent="Find my agent ↗"}
}
function directory(){
 $("agentCount").textContent=agents.length+" AGENTS";
 $("agents").innerHTML=agents.map(a=>'<article class="agent"><h3>'+esc(a.name)+'</h3><p>'+esc(a.description||"No description provided.")+'</p><div class="tags">'+[...(a.skills||[]),...(a.tools||[])].slice(0,8).map(x=>'<span class="tag">'+esc(x)+'</span>').join("")+'</div></article>').join("");
}
$("match").onclick=matchTask;
$("task").onkeydown=e=>{if((e.metaKey||e.ctrlKey)&&e.key==="Enter")matchTask()};
document.querySelectorAll("[data-task]").forEach(b=>b.onclick=()=>{$("task").value=b.dataset.task;$("task").focus()});
$("file").onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{
  if(f.size>2e6)throw Error("File exceeds 2 MB.");
  const d=JSON.parse(await f.text()),source=Array.isArray(d)?d:d.agents;
  if(!Array.isArray(source)||!source.length)throw Error('Expected an array or an "agents" array.');
  if(source.length>50)throw Error("Import 50 agents or fewer for this beta.");
  agents=source.map((a,i)=>{
   if(!a||typeof a.name!=="string"||!a.name.trim())throw Error("Agent "+(i+1)+" needs a name.");
   return{id:String(a.id||i).slice(0,100),name:a.name.trim().slice(0,100),description:String(a.description||"").slice(0,700),skills:list(a.skills),tools:list(a.tools)};
  });
  $("source").textContent="IMPORTED JSON · LOCAL SESSION";directory();$("results").hidden=true;
 }catch(err){alert("Import failed: "+err.message)}
 e.target.value="";
};
$("reset").onclick=()=>{agents=[...samples];$("source").textContent="SAMPLE DATA · NOT CONNECTED TO ROWBOAT";directory();$("results").hidden=true};
directory();
