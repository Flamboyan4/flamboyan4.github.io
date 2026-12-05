/* Donatur Flamboyan 4 — satu akun, satu pemilik laporan, ditetapkan oleh server. */
(()=>{
'use strict';
const API='https://api.flamboyan4.web.id';
const $=id=>document.getElementById(id);
const view=window.F4DonorView(document),{render,show,tab}=view;
async function api(path,options={}){
 const response=await fetch(API+path,{credentials:'include',cache:'no-store',...options});
 const data=await response.json().catch(()=>({error:'Respons server tidak valid.'}));
 if(!response.ok||!data.ok){
   const error=new Error(data.error||'Permintaan gagal.');
   error.status=response.status;
   throw error;
 }
 return data;
}
async function load(){
 show('startup');
 try{render(await api('/api/donor/dashboard'))}
 catch(e){
  if(e.status===401){show('signin');return}
  $('denied-message').textContent=e.message||'Silakan hubungi pengurus Flamboyan 4.';
  show('denied');
 }
}
$('login-form').addEventListener('submit',async event=>{
 event.preventDefault();
 const submit=event.target.querySelector('[type=submit]');
 submit.disabled=true;$('login-error').textContent='';
 try{
  await api('/api/auth/login',{method:'POST',headers:{'content-type':'application/json'},
   body:JSON.stringify({username:$('username').value.trim(),password:$('password').value})});
  $('password').value='';await load();
 }catch(e){$('login-error').textContent=e.message||'Login gagal.'}
 finally{submit.disabled=false}
});
$('change-password-form').addEventListener('submit',async event=>{
 event.preventDefault();
 const form=event.currentTarget,status=$('password-status');
 const current=form.elements.currentPassword.value;
 const next=form.elements.newPassword.value;
 const confirm=form.elements.confirmPassword.value;
 if(next!==confirm){status.textContent='Pengulangan password belum sama.';return}
 const button=form.querySelector('[type=submit]');button.disabled=true;status.textContent='';
 try{
  await api('/api/auth/change-password',{method:'POST',headers:{'content-type':'application/json'},
   body:JSON.stringify({currentPassword:current,newPassword:next})});
  form.reset();$('username').value='';$('password').value='';
  show('signin');$('login-error').textContent='Password berhasil diganti. Silakan login kembali.';
 }catch(e){status.textContent=e.message||'Password belum berhasil diubah.'}
 finally{button.disabled=false}
});
$('logout').addEventListener('click',async()=>{
 try{await api('/api/auth/logout',{method:'POST'})}catch{}
 $('username').value='';$('password').value='';
 show('signin');
});
for(const button of document.querySelectorAll('[data-page]'))button.addEventListener('click',()=>tab(button.dataset.page));
const print=()=>{
 document.body.classList.add('printing-report');
 const clear=()=>document.body.classList.remove('printing-report');
 window.addEventListener('afterprint',clear,{once:true});
 window.print();
};
$('print-header').addEventListener('click',print);
$('print-report').addEventListener('click',print);
void load();
})();