// Deploy separately with the specific route api.flamboyan4.web.id/cctv*.
// Do not change the existing main API worker.
export default {async fetch(request,env){
 const url=new URL(request.url);
 if(url.pathname==='/cctv')return Response.redirect(url.origin+'/cctv/',308);
 if(!url.pathname.startsWith('/cctv/'))return new Response('Not found',{status:404});
 if(url.pathname.startsWith('/cctv/internal/'))return new Response('Not found',{status:404});
 if(!['GET','POST','DELETE','HEAD'].includes(request.method))return new Response('Method not allowed',{status:405});
 if(!env.CCTV_TUNNEL_ORIGIN||!env.F4_PROXY_SECRET||!env.CF_ACCESS_CLIENT_ID||!env.CF_ACCESS_CLIENT_SECRET)
  return new Response('Gateway CCTV belum dikonfigurasi.',{status:503,headers:{'Cache-Control':'no-store'}});
 const upstream=new URL(env.CCTV_TUNNEL_ORIGIN);
 if(upstream.protocol!=='https:'||upstream.hostname===url.hostname)return new Response('Invalid gateway origin',{status:503});
 upstream.pathname=url.pathname.slice('/cctv'.length);upstream.search=url.search;
 const headers=new Headers();
 for(const key of ['Cookie','Origin','Content-Type','Accept','Range']){const v=request.headers.get(key);if(v)headers.set(key,v)}
 headers.set('X-F4-Gateway-Secret',env.F4_PROXY_SECRET);
 headers.set('CF-Access-Client-Id',env.CF_ACCESS_CLIENT_ID);
 headers.set('CF-Access-Client-Secret',env.CF_ACCESS_CLIENT_SECRET);
 try{
  const r=await fetch(upstream,{method:request.method,headers,body:['GET','HEAD'].includes(request.method)?undefined:request.body,redirect:'manual'});
  if(r.status>=300&&r.status<400)return new Response('Gateway belum dapat diakses.',{status:502,headers:{'Cache-Control':'no-store'}});
  const out=new Headers(r.headers);out.set('Cache-Control','private, no-store');out.delete('Set-Cookie');
  return new Response(r.body,{status:r.status,headers:out});
 }catch{return new Response('Gateway CCTV tidak tersedia.',{status:503,headers:{'Cache-Control':'no-store'}})}
}};
