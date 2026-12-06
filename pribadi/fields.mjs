// Native controls remain the source of form values and constraints; custom UI is local.
export const months=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
export function shortDate(value){const [y,m,d]=String(value||"").split("-");return y&&months[Number(m)-1]?(d?Number(d)+" ":"")+months[Number(m)-1]+" "+y:""}
export function calendarDays(year,month){
 const first=new Date(Date.UTC(year,month-1,1)).getUTCDay(),count=new Date(Date.UTC(year,month,0)).getUTCDate();
 return [...Array(first).fill(null),...Array.from({length:count},(_,i)=>year+"-"+String(month).padStart(2,"0")+"-"+String(i+1).padStart(2,"0"))];
}
const states=new WeakMap();let opened=null,observer=null,scheduled=false;
const svgNS="http://www.w3.org/2000/svg";
function icon(path){const s=document.createElementNS(svgNS,"svg");s.setAttribute("viewBox","0 0 24 24");s.setAttribute("aria-hidden","true");const p=document.createElementNS(svgNS,"path");p.setAttribute("d",path);s.append(p);return s}
function btn(text,fn,cls=""){const b=document.createElement("button");b.type="button";b.className=cls;b.textContent=text;b.addEventListener("click",fn);return b}
function close(restore=false){if(!opened)return;const s=opened;opened=null;if(typeof s.pop.hidePopover==="function"&&s.pop.matches(":popover-open"))s.pop.hidePopover();s.pop.hidden=true;s.trigger.setAttribute("aria-expanded","false");if(restore&&s.trigger.isConnected)s.trigger.focus()}
export function closeFields(){close()}
function sync(s){const n=s.native,selected=n.tagName==="SELECT"?n.selectedOptions[0]:null;
 const value=n.tagName==="SELECT"?(selected?.value?selected.textContent:""):shortDate(n.value);
 const compact=n.dataset.compactDate==="true"&&n.dataset.fullDate!=="true"&&n.value?.length===10?shortDate(n.value).replace(/ \d{4}$/,""):value;
 s.caption.textContent=compact||s.label;s.caption.classList.toggle("placeholder",!value);s.trigger.removeAttribute("title");
 const label=n.getAttribute("aria-label")||s.label;s.trigger.disabled=n.disabled;s.trigger.setAttribute("aria-label",label+(value?": "+value:""));if(s.fixed){const single=[...n.options].filter(o=>o.value&&!o.disabled&&!o.hidden).length===1&&!!n.value;s.trigger.hidden=single;s.fixed.hidden=!single;s.fixed.querySelector("span").textContent=value;s.fixed.setAttribute("aria-label",label+": "+value)}s.trigger.setAttribute("aria-invalid",String(!n.validity.valid&&n.dataset.fieldInvalid==="1"));
}
function pick(s,value){s.native.value=value;s.native.dataset.fieldInvalid="";sync(s);close(true);s.native.dispatchEvent(new Event("input",{bubbles:true}));s.native.dispatchEvent(new Event("change",{bubbles:true}));refreshFields()}
function focusFirst(s){const target=s.pop.querySelector('[aria-selected="true"]:not(:disabled)')||s.pop.querySelector("button:not(:disabled)");target?.focus({preventScroll:true});if(target){const box=s.pop.querySelector(".field-options")||s.pop;const r=target.getBoundingClientRect(),b=box.getBoundingClientRect();if(r.top<b.top)box.scrollTop+=r.top-b.top;else if(r.bottom>b.bottom)box.scrollTop+=r.bottom-b.bottom}}
function place(s){
 const rect=s.trigger.getBoundingClientRect(),dialog=s.trigger.closest("dialog"),bounds=dialog?.getBoundingClientRect(),vv=window.visualViewport,layer=typeof s.pop.showPopover==="function";
 const v={top:(vv?.offsetTop||0)+8,bottom:(vv?.offsetTop||0)+(vv?.height||innerHeight)-8,left:(vv?.offsetLeft||0)+8,right:(vv?.offsetLeft||0)+(vv?.width||innerWidth)-8};
 // A top-layer popover is constrained by the visible viewport, not its dialog.
 // Only the legacy non-popover fallback must respect the clipping ancestor.
 const clip=layer?null:bounds||s.trigger.closest("body>main")?.getBoundingClientRect();
 const top=Math.max(v.top,clip?clip.top+8:v.top),bottom=Math.min(v.bottom,clip?clip.bottom-8:v.bottom),left=Math.max(v.left,clip?clip.left+8:v.left),right=Math.min(v.right,clip?clip.right-8:v.right);
 s.pop.style.removeProperty("--field-available");s.pop.style.setProperty("--field-width",Math.max(0,right-left)+"px");s.pop.style.setProperty("--field-trigger-width",rect.width+"px");
 const below=Math.max(0,bottom-rect.bottom-4),above=Math.max(0,rect.top-top-4),h=s.pop.getBoundingClientRect().height,up=below<h&&above>below;
 s.wrap.classList.toggle("field-up",up);s.pop.style.setProperty("--field-available",Math.max(0,up?above:below)+"px");
 const width=s.pop.offsetWidth,x=Math.max(left,Math.min(rect.left,right-width));
 s.wrap.classList.toggle("field-align-end",rect.left+width>right);
 if(layer){s.pop.style.setProperty("--field-x",x+"px");s.pop.style.setProperty("--field-y",(up?rect.top-4-s.pop.offsetHeight:rect.bottom+4)+"px")}
}
function draw(s){
 s.pop.replaceChildren();const n=s.native;
 if(n.tagName==="SELECT"){
  const list=document.createElement("div");list.className="field-options";list.setAttribute("role","listbox");list.setAttribute("aria-label",s.label);
  for(const o of n.options){if(o.hidden)continue;const b=btn(o.textContent,()=>pick(s,o.value),"field-option");b.disabled=o.disabled||o.parentElement?.disabled;b.setAttribute("role","option");b.setAttribute("aria-selected",String(o.selected));b.title=o.textContent;list.append(b)}
  s.pop.append(list);
 }else{
  const bar=document.createElement("div");bar.className="field-calendar-head";
  const prev=btn("",()=>move(-1),"field-arrow"),next=btn("",()=>move(1),"field-arrow");
  prev.setAttribute("aria-label","Sebelumnya");next.setAttribute("aria-label","Berikutnya");prev.append(icon("m15 18-6-6 6-6"));next.append(icon("m9 18 6-6-6-6"));
  function move(dir){if(n.type==="month"){if(s.year+dir<2000||s.year+dir>2099)return;s.year+=dir}else{const d=new Date(Date.UTC(s.year,s.month-1+dir,1));if(d.getUTCFullYear()<2000||d.getUTCFullYear()>2099)return;s.year=d.getUTCFullYear();s.month=d.getUTCMonth()+1}draw(s);place(s);(dir<0?s.pop.querySelector(".field-arrow"):s.pop.querySelectorAll(".field-arrow")[1])?.focus()}
  const heading=document.createElement("strong");heading.textContent=n.type==="month"?String(s.year):months[s.month-1]+" "+s.year;
  bar.append(prev,heading,next);s.pop.append(bar);
  const grid=document.createElement("div");grid.className=n.type==="month"?"field-month-grid":"field-day-grid";
  const valid=v=>/^20\d{2}-/.test(v)&&(!n.min||v>=n.min)&&(!n.max||v<=n.max);
  const add=(label,value)=>{const b=btn(label,()=>pick(s,value),"field-option");b.disabled=!valid(value);b.setAttribute("aria-selected",String(value===n.value));b.title=shortDate(value);grid.append(b)};
  if(n.type==="month")months.forEach((m,i)=>add(m,s.year+"-"+String(i+1).padStart(2,"0")));
  else{for(const d of ["Min","Sen","Sel","Rab","Kam","Jum","Sab"]){const t=document.createElement("span");t.className="field-weekday";t.textContent=d;grid.append(t)}for(const d of calendarDays(s.year,s.month)){if(d)add(String(Number(d.slice(-2))),d);else grid.append(document.createElement("span"))}}
  s.pop.append(grid);
  if(!n.required)s.pop.append(btn("Kosongkan",()=>pick(s,""),"field-clear"));
 }
}
function open(s){if(opened===s){close(true);return}close();opened=s;const n=s.native;const base=n.value||new Date().toLocaleDateString("en-CA");const m=/^(\d{4})-(\d{2})/.exec(base);s.year=m?Number(m[1]):new Date().getFullYear();s.month=m?Number(m[2]):new Date().getMonth()+1;
 draw(s);s.pop.hidden=false;if(typeof s.pop.showPopover==="function")s.pop.showPopover();s.trigger.setAttribute("aria-expanded","true");place(s);focusFirst(s)}
function enhance(n){
 if(states.has(n)){sync(states.get(n));return}
 // Already enhanced by another instance (e.g. cached module URL). Never wrap twice.
 if(n.classList.contains("field-native")&&n.parentElement?.classList.contains("field-wrap"))return;
 const label=n.closest("label"),name=n.getAttribute("aria-label")||label?.textContent.split(n.tagName==="SELECT"?n.options[0]?.textContent||"\u0000":"\u0000")[0].trim()||n.name||"Pilih";
 let container=label;
 if(label&&label.querySelectorAll("input,select").length===1){
  container=document.createElement("div");for(const a of [...label.attributes])container.setAttribute(a.name,a.value);container.classList.add("field-container");
  label.replaceWith(container);container.append(n);
 }
 n.setAttribute("aria-label",name);n.tabIndex=-1;n.classList.add("field-native");n.setAttribute("aria-hidden","true");
 const wrap=document.createElement("div");wrap.className="field-wrap";n.before(wrap);wrap.append(n);
 const trigger=btn("",()=>open(s),"field-trigger");const caption=document.createElement("span");
 const calendarIcon="M7 3v4m10-4v4M4 10h16M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1z";
 if(n.dataset.fieldIcon==="wallet"||n.dataset.fieldIcon==="category"||n.dataset.compactDate==="true"){const leading=icon(n.dataset.fieldIcon==="category"?"M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z":n.dataset.fieldIcon==="wallet"?"M4 5h15a2 2 0 0 1 2 2v12H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm17 5h-5a3 3 0 0 0 0 6h5":calendarIcon);leading.setAttribute("class","field-leading");trigger.append(leading)}
 trigger.append(caption);if(n.dataset.compactDate!=="true")trigger.append(icon(n.tagName==="SELECT"?"m6 9 6 6 6-6":calendarIcon));
 trigger.setAttribute("aria-haspopup",n.tagName==="SELECT"?"listbox":"dialog");trigger.setAttribute("aria-expanded","false");
 const pop=document.createElement("div");pop.className="field-pop"+(n.tagName==="SELECT"?"":" field-calendar");pop.hidden=true;if(typeof pop.showPopover==="function")pop.setAttribute("popover","manual");if(n.tagName!=="SELECT"){pop.setAttribute("role","dialog");pop.setAttribute("aria-label",name)}
 let fixed=null;if(n.dataset.singleStatic==="true"){fixed=document.createElement("div");fixed.className="field-fixed";fixed.hidden=true;const glyph=trigger.querySelector(".field-leading");if(glyph)fixed.append(glyph.cloneNode(true));fixed.append(document.createElement("span"));}wrap.append(trigger,pop);if(fixed)wrap.append(fixed);const s={native:n,wrap,trigger,caption,pop,label:name,fixed};states.set(n,s);
 n.addEventListener("invalid",()=>{n.dataset.fieldInvalid="1";sync(s);trigger.focus()});
 n.addEventListener("input",()=>sync(s));n.addEventListener("change",()=>sync(s));
 trigger.addEventListener("keydown",e=>{if(["ArrowDown","ArrowUp"].includes(e.key)){e.preventDefault();open(s)}});
 pop.addEventListener("keydown",e=>{if(!["ArrowDown","ArrowUp","ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;const buttons=[...pop.querySelectorAll(".field-option:not(:disabled)")];if(!buttons.length)return;e.preventDefault();let i=buttons.indexOf(document.activeElement),step=["ArrowDown","ArrowUp"].includes(e.key)&&n.type==="date"?7:1;let next=e.key==="Home"?0:e.key==="End"?buttons.length-1:i+(["ArrowDown","ArrowRight"].includes(e.key)?step:-step);buttons[Math.max(0,Math.min(buttons.length-1,next))].focus()});
 sync(s);
}
export function refreshFields(){
 if(opened&&!opened.wrap.isConnected)close();
 document.querySelectorAll("#app select,#app input[type=date],#app input[type=month],dialog select,dialog input[type=date],dialog input[type=month]").forEach(enhance);
}
function schedule(){if(scheduled)return;scheduled=true;queueMicrotask(()=>{scheduled=false;refreshFields()})}
export function installFields(){
 refreshFields();
 observer=new MutationObserver(records=>{if(records.some(r=>!r.target.closest?.(".field-wrap")||r.target.tagName==="SELECT"))schedule()});
 observer.observe(document.getElementById("app"),{childList:true,subtree:true});for(const dialog of document.querySelectorAll("dialog"))if(!document.getElementById("app").contains(dialog))observer.observe(dialog,{childList:true,subtree:true});
 document.addEventListener("click",e=>{if(opened&&!opened.wrap.contains(e.target))close();schedule()});
 document.addEventListener("focusin",e=>{if(opened&&!opened.wrap.contains(e.target))close()});document.addEventListener("change",schedule);document.addEventListener("reset",()=>setTimeout(refreshFields,0));document.addEventListener("keydown",e=>{if(e.key==="Escape"&&opened){e.preventDefault();e.stopPropagation();close(true)}},true);
 document.addEventListener("scroll",e=>{if(opened&&!opened.pop.contains(e.target))close()},{capture:true,passive:true});window.visualViewport?.addEventListener("resize",()=>{if(opened)place(opened)});window.visualViewport?.addEventListener("scroll",()=>{if(opened)place(opened)});window.addEventListener("resize",()=>close());document.addEventListener("visibilitychange",()=>{if(document.hidden)close()});
}
