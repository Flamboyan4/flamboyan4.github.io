(()=>{"use strict";
const API="https://api.flamboyan4.web.id/api/public/donations",$=id=>document.getElementById(id),form=$("donation-form");
let catalog=[],enabled=false,siteKey="",widget=null,token="",challengeLoaded=null,busy=false;
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);if(cls)e.className=cls;return e};
function safeImage(value){try{const u=new URL(String(value||""),location.origin);return u.protocol==="https:"&&u.username===""&&u.password===""&&value?u.href:null}catch{return null}}
function sync(){const money=form.elements.kind.value==="money";$("money-field").hidden=!money;$("goods-field").hidden=money;form.elements.amountRp.required=money;form.elements.amountRp.disabled=!money;form.elements.goods.required=!money;form.elements.goods.disabled=money;$("submit").disabled=!enabled||!token||busy}
form.elements.kind.addEventListener("change",sync);
function challenge(){
 if(challengeLoaded)return challengeLoaded;
 challengeLoaded=new Promise((resolve,reject)=>{const script=document.createElement("script");script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";script.async=true;script.onload=resolve;script.onerror=reject;document.head.append(script)}).catch(e=>{challengeLoaded=null;throw e});
 return challengeLoaded;
}
async function open(p){
 form.reset();form.elements.programId.value=p.programId;$("selected-program").textContent=p.title;$("request").hidden=false;$("form-status").textContent="";token="";sync();$("request").scrollIntoView({block:"start"});
 try{await challenge();if($("request").hidden)return;if(widget!==null)window.turnstile.remove(widget);
 widget=window.turnstile.render("#challenge",{sitekey:siteKey,action:"donor_intake",callback:t=>{token=t;sync()},"expired-callback":()=>{token="";sync()},"error-callback":()=>{token="";sync();$("form-status").textContent="Verifikasi keamanan gagal. Coba lagi."}});
 }catch{$("form-status").textContent="Verifikasi keamanan belum tersedia. Muat ulang halaman."}
}
$("cancel").addEventListener("click",()=>{if(busy)return;$("request").hidden=true;token="";if(widget!==null){window.turnstile.remove(widget);widget=null}sync()});
async function load(){
 const target=$("programs");
 try{const r=await fetch(API,{cache:"no-store",credentials:"omit"}),d=await r.json();if(!r.ok||!d.ok)throw Error("Program belum dapat dimuat.");
 catalog=Array.isArray(d.programs)?d.programs:[];enabled=d.intakeEnabled===true;siteKey=d.siteKey||"";target.replaceChildren();
 if(!catalog.length){target.append(node("p","Belum ada program donasi yang dibuka."));return}
 for(const p of catalog){const card=node("article",undefined,"program-card"),body=node("div",undefined,"program-body"),image=safeImage(p.imageRef);
 if(image){const img=node("img");img.src=image;img.alt="";img.loading="lazy";img.addEventListener("error",()=>img.remove());card.append(img)}
 body.append(node("h3",p.title));if(p.description)body.append(node("p",p.description));
 if(Number(p.targetRp)>0)body.append(node("p","Target program: Rp "+Number(p.targetRp).toLocaleString("id-ID"),"target"));
 const btn=node("button",enabled?"Ajukan donasi":"Pengajuan belum dibuka","primary");btn.type="button";btn.disabled=!enabled;btn.addEventListener("click",()=>open(p));body.append(btn);card.append(body);target.append(card)}
 }catch(e){target.replaceChildren(node("p",e.message||"Program tidak tersedia."));const btn=node("button","Coba lagi","secondary");btn.type="button";btn.addEventListener("click",load);target.append(btn)}
}
form.addEventListener("submit",async e=>{
 e.preventDefault();if(busy||!enabled||!token||!form.reportValidity())return;
 const f=Object.fromEntries(new FormData(form)),payload={programId:f.programId,donorType:f.donorType,name:f.name,contactEmail:f.contactEmail,kind:f.kind,amountRp:f.kind==="money"?Number(f.amountRp):0,goods:f.kind==="goods"?f.goods:"",note:f.note||"",consent:form.elements.consent.checked,challengeToken:token};
 busy=true;sync();$("cancel").disabled=true;$("form-status").textContent="Mengirim pengajuan...";
 try{const r=await fetch(API,{method:"POST",credentials:"omit",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}),d=await r.json();if(!r.ok||!d.ok)throw Error(d.error||"Pengajuan belum terkirim.");
 form.reset();$("selected-program").textContent="Pengajuan terkirim. Simpan nomor referensi Anda.";const confirmation=node("p","Referensi: "+d.id+". Pengelola akan meninjau pengajuan. Ini bukan bukti pembayaran.","notice");form.replaceWith(confirmation);enabled=false;document.querySelectorAll(".program-body button").forEach(b=>b.disabled=true);
 }catch(e){$("form-status").textContent=e.message||"Pengajuan belum terkirim. Silakan coba lagi.";token="";if(widget!==null)window.turnstile.reset(widget)}
 finally{busy=false;if(form.isConnected){$("cancel").disabled=false;sync()}}
});
sync();void load();
})();