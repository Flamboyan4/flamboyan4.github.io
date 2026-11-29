import sys,re,json,pathlib
from playwright.sync_api import sync_playwright
base='https://flamboyan4.web.id'
release='20261129-sheet-scroll-v123'
pages=['/','/rapat/','/bank-sampah/','/dokumentasi/','/agenda/','/keuangan/','/profil/','/pembukuan/','/superadmin/','/cctv.html']
source=pathlib.Path('portal-live/mobile-bottom-sheets.js').read_text()
selectors=re.findall(r"'([^']+)'",re.search(r'const panelSelectors=\[(.*?)\];',source,re.S).group(1))
selectors=[s for s in selectors if 'f4-control-panel' not in s]
errors=[]
with sync_playwright() as p:
 browser=getattr(p,sys.argv[1]).launch()
 for path in pages:
  page=browser.new_page(viewport={'width':390,'height':844},reduced_motion='no-preference',has_touch=True)
  page.on('pageerror',lambda e:print('PAGE_ERROR',path,str(e)[:200],flush=True))
  try:
   for retry in range(4):
    response=page.goto(base+path+'?sheetcheck='+release+'-'+str(retry),wait_until='domcontentloaded',timeout=30000)
    assert response.ok
    try:
     page.wait_for_function("(v)=>window.F4MobileSheets?.version===v",arg=release,timeout=10000)
     break
    except Exception:
     if retry==3:raise
     page.wait_for_timeout(5000)
   page.wait_for_timeout(1200)
   if path in ('/','/rapat/'):
    target='#modal-arisan' if path=='/' else '#modal-doc-rapat'
    trigger=page.locator('[onclick="openModalArisan(\'current\')"]').first if path=='/' else page.get_by_role('button',name='Lihat',exact=True).first
    if trigger.count() and trigger.is_visible():
     page.evaluate("""target=>{
       const root=document.querySelector(target);
       window.sheetOpeningFrames=[];
       root.addEventListener('animationstart',e=>{
        if(e.animationName!=='f4-sheet-up')return;
        const panel=e.target;
        let count=0;
        function sample(){const r=panel.getBoundingClientRect();sheetOpeningFrames.push({top:r.top,bottom:r.bottom,rootScroll:root.scrollTop,viewport:visualViewport.offsetTop+visualViewport.height});if(++count<22)requestAnimationFrame(sample)}
        requestAnimationFrame(sample);
       },{once:true});
     }""",target)
     trigger.click(timeout=10000)
     panel=page.locator(target+' > div').first
     panel.wait_for(state='visible',timeout=10000)
     page.wait_for_function("""s=>{const p=document.querySelector(s+' > div');return Math.abs(p.getBoundingClientRect().bottom-visualViewport.offsetTop-visualViewport.height)<=2}""",arg=target,timeout=5000)
     frames=page.evaluate("window.sheetOpeningFrames")
     assert frames and all(f['rootScroll']==0 for f in frames),frames
     assert all(b['top']<=a['top']+3 for a,b in zip(frames,frames[1:])),frames
     print('LIVE_OPENING_DIRECTION_OK',path,len(frames),flush=True)
     close=page.locator(target+' button[aria-label^="Tutup"],'+target+' button[onclick*="closeModal"]').first
     close.click(timeout=10000)
     page.locator(target).wait_for(state='hidden',timeout=5000)
     print('LIVE_REAL_CLICK_OK',path,flush=True)
    else:print('LIVE_REAL_CLICK_SKIP',path,flush=True)
   panels=page.evaluate("""selectors=>selectors.flatMap(s=>[...document.querySelectorAll(s)].map((p,i)=>({s,i})))""",selectors)
   print('LIVE_PAGE',path,'registered',len(panels),flush=True)
   # Open existing production DOM only, without calling submit/save or changing any server data.
   for item in panels:
    try:
     result=page.evaluate("""async ({s,i})=>{
      const panel=document.querySelectorAll(s)[i];if(!panel)return {skip:'removed'};
      const root=panel.closest('.f4-sheet-overlay-root')||panel;
      if(root.closest('main[hidden],.shell[hidden],#dashboardView.hidden,#f4-account-page[hidden]'))return {skip:'hidden ancestor'};
      if(root!==panel&&root.parentElement.closest('[hidden],.hidden,[inert]'))return {skip:'hidden ancestor'};
      const hidden=root.hidden,cl=root.className,open=root.open;
      try{
       root.hidden=false;root.classList.remove('hidden');
       if(root.matches('dialog')&&!root.open)root.showModal();
       window.F4MobileSheets.sync(panel);
       await new Promise(r=>setTimeout(r,330));
       const r=panel.getBoundingClientRect(),v=visualViewport,st=getComputedStyle(panel);
       if(!r.width||!r.height)return {skip:'empty or not shown'};
       const bottom=v.offsetTop+v.height;
       const dock=document.getElementById('f4-direct-dock');
       return {bottom:r.bottom,expected:bottom,top:r.top,width:r.width,handle:panel.querySelectorAll(':scope > .f4-sheet-handle').length,dock:dock&&!dock.hidden?getComputedStyle(dock).visibility:null,transform:st.transform,rootDirection:getComputedStyle(root).flexDirection,rootBottom:root.getBoundingClientRect().bottom};
      }finally{
       if(root.matches('dialog')&&!open&&root.open)root.close();
       root.hidden=hidden;root.className=cl;window.F4MobileSheets.refresh();
      }
     }""",item)
     if 'skip' in result:print('LIVE_SKIP',path,item,result,flush=True);continue
     assert abs(result['bottom']-result['expected'])<=2 and result['handle']==1 and result['dock'] in (None,'hidden'),result
     print('LIVE_SHEET_OK',path,item['s'],json.dumps(result),flush=True)
    except Exception as e:errors.append((path,item,str(e)));print('LIVE_SHEET_FAILED',path,item,str(e)[:600],flush=True)
  except Exception as e:errors.append((path,str(e)));print('LIVE_PAGE_FAILED',path,str(e)[:400],flush=True)
  finally:page.close()
 browser.close()
assert not errors,errors
