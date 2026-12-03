window.F4PortalRuntime.define("/portal-live/website-page.js",function(__f4){
 const root=__f4.globals.document.getElementById('f4-cms-public');if(!root)return;
 const slug=new __f4.globals.URLSearchParams(__f4.globals.location.search).get('slug')||'';
 async function read(url){const res=await (0,__f4.globals.fetch)(url,{credentials:'omit',cache:'no-store'});const data=await res.json();if(!res.ok||data.ok!==true)throw Error(data.error||'Laman tidak tersedia.');return data}
 (async()=>{try{
  const [renderer,data]=await Promise.all([import('/portal-live/website-renderer.js?v=20261203-cms-v1'),read('https://api.flamboyan4.web.id/api/v2/public/website?slug='+encodeURIComponent(slug))]);
  if(!root.isConnected)return;renderer.renderPage(root,data.page,{read});__f4.globals.document.title=data.page.title+' · Flamboyan 4';
 }catch(error){if(root.isConnected){root.replaceChildren();const h=__f4.globals.document.createElement('h1');h.textContent='Laman belum tersedia';const p=__f4.globals.document.createElement('p');p.textContent=error.message;const a=__f4.globals.document.createElement('a');a.href='/';a.textContent='Kembali ke Beranda';root.append(h,p,a)}}})();
});
