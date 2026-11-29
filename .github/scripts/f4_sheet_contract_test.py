import pathlib,re
from playwright.sync_api import sync_playwright
base=pathlib.Path('portal-live')
js=(base/'mobile-bottom-sheets.js').read_text()
css=(base/'mobile-bottom-sheets.css').read_text()
shell=(base/'direct-shell.css').read_text()
registry=re.search(r'const panelSelectors=\[(.*?)\];',js,re.S).group(1)
selectors=re.findall(r"'([^']+)'",registry)
fixtures=[]
for selector in selectors:
    if 'f4-control-panel' in selector:continue
    def node(s,inner=''):
        tag=re.match(r'^[a-z][a-z0-9-]*',s)
        tag=tag.group() if tag else 'div'
        id=re.search(r'#([\w-]+)',s)
        classes=re.findall(r'\.([\w-]+)',s.split(':')[0])
        return '<'+tag+(' id="'+id.group(1)+'"' if id else '')+(' class="'+' '.join(classes)+'"' if classes else '')+'>'+inner+'</'+tag+'>'
    parts=re.split(r'\s*>\s*|\s+',selector)
    panel=parts[-1]
    content='<header>Title <button aria-label="Tutup" onclick="closeFixture()">X</button></header><div class="fixture-content"><input aria-label="Test input"><select><option>A</option><option>B</option></select><p>Content</p></div>'
    if panel.startswith('dialog'):
        markup=node(panel,content)
    else:
        markup=node(panel,content)
        for parent in reversed(parts[:-1]):
            if parent=='#modal-edit':markup='<div class="f4-book-edit-center" style="display:flex;min-height:100%;align-items:center;justify-content:center">'+markup+'</div>'
            markup=node(parent,markup)
    fixtures.append((selector,markup))
base_style='html,body{margin:0}body{background:#eee}#f4-shell-bottom{position:fixed;bottom:0;height:60px;z-index:55} .fixture-root{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#0005} .fixture-root[hidden]{display:none} .fixture-panel{width:280px;max-height:650px;background:#fff;overflow:auto;padding:16px} .fixture-content{min-height:180px} dialog.fixture-panel{position:fixed;inset:auto 0 0;border:0}'
with sync_playwright() as p:
    for engine in [p.chromium,p.firefox]:
        browser=engine.launch()
        for selector,markup in fixtures:
            page=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
            page.set_content('<html data-f4-shell><body class="f4-shared-dock"><main style="height:100%;overflow:auto"><p>Background</p></main><div id="f4-shell-top"><div id="f4-direct-bar">Top</div></div><div id="f4-shell-bottom"><nav id="f4-direct-dock">Dock</nav></div>'+markup+'</body></html>')
            page.add_style_tag(content=base_style+shell+css)
            page.evaluate("""selector=>{
               const panel=document.querySelector(selector);if(!panel)throw Error(selector);
               panel.classList.add('fixture-panel');
               const root=panel.closest('dialog')||panel.parentElement.closest('body > div')||panel.parentElement;
               root.classList.add('fixture-root');if(root.id==='modal-edit')root.querySelector('.f4-book-edit-center').style.removeProperty('min-height');if(root.id==='f4-resident-sheet')root.classList.add('f4-resident-sheet-overlay');window.fixtureRoot=root;window.fixturePanel=panel;
               window.closeFixture=()=>{if(root.matches('dialog'))root.close();else root.hidden=true};
               if(!root.matches('dialog'))root.hidden=true;
            }""",selector)
            page.add_script_tag(content=js)
            page.evaluate("""()=>{if(fixtureRoot.matches('dialog'))fixtureRoot.showModal();else fixtureRoot.hidden=false}""")
            page.wait_for_function("document.body.classList.contains('f4-sheet-active')",timeout=4000)
            page.wait_for_function("""()=>Math.abs(window.fixturePanel.getBoundingClientRect().bottom-(window.visualViewport.offsetTop+window.visualViewport.height))<=2""",timeout=4000)
            assert page.locator('#f4-direct-dock').evaluate("el=>getComputedStyle(el).visibility")=='hidden',selector
            assert page.locator('.f4-sheet-handle').count()==1,selector
            page.get_by_label('Test input').fill('Updated')
            page.locator('select').select_option('B')
            page.evaluate("""()=>{const h=fixturePanel.querySelector('.f4-sheet-handle');window.savedHandle=h;h.remove();fixturePanel.querySelector('.fixture-content').append(document.createElement('span'))}""")
            page.wait_for_function("fixturePanel.querySelector('.f4-sheet-handle')===savedHandle",timeout=4000)
            assert page.locator('.f4-sheet-handle').count()==1
            page.evaluate("closeFixture()")
            page.wait_for_function("!document.body.classList.contains('f4-sheet-active')",timeout=4000)
            assert page.locator('#f4-direct-dock').evaluate("el=>getComputedStyle(el).visibility")!='hidden',selector
            page.evaluate("""()=>{if(fixtureRoot.matches('dialog'))fixtureRoot.showModal();else fixtureRoot.hidden=false}""")
            page.wait_for_function("document.body.classList.contains('f4-sheet-active')",timeout=4000)
            page.wait_for_function("""()=>Math.abs(fixturePanel.getBoundingClientRect().bottom-(visualViewport.offsetTop+visualViewport.height))<=2""",timeout=4000)
            page.emulate_media(reduced_motion='no-preference')
            page.evaluate("closeFixture()")
            page.wait_for_function("!document.body.classList.contains('f4-sheet-active')",timeout=4000)
            motion=page.evaluate("""async()=>{
              if(fixtureRoot.matches('dialog'))fixtureRoot.showModal();else fixtureRoot.hidden=false;
              await new Promise(requestAnimationFrame);
              const a=fixturePanel.getAnimations().find(x=>x.animationName==='f4-sheet-up');
              if(!a)return {error:'missing entry animation'};
              a.pause();a.currentTime=0;
              const start=fixturePanel.getBoundingClientRect().top;
              // A real scrollIntoView call during opening used to scroll the
              // overflow:hidden backdrop itself, moving the sheet above the viewport.
              const content=fixturePanel.querySelector('.fixture-content');
              content.style.maxHeight='100px';content.style.overflowY='auto';
              const row=document.createElement('div');row.style.marginTop='400px';row.textContent='Selected schedule row';content.append(row);
              F4MobileSheets.scrollContent(content,row,'center');
              row.scrollIntoView({block:'center'});
              const root=fixtureRoot;
              const rootScroll=root.scrollTop;
              const afterScroll=fixturePanel.getBoundingClientRect().top;
              a.currentTime=100;const mid=fixturePanel.getBoundingClientRect().top;
              a.finish();const end=fixturePanel.getBoundingClientRect();
              return {start,afterScroll,rootScroll,mid,endTop:end.top,endBottom:end.bottom,viewport:visualViewport.offsetTop+visualViewport.height};
            }""")
            assert 'error' not in motion,(selector,motion)
            assert motion['start']>=motion['viewport']-2,(selector,motion)
            if not selector.startswith('dialog'):assert motion['rootScroll']==0 and motion['afterScroll']>=motion['viewport']-2,(selector,motion)
            assert motion['start']>motion['mid']>motion['endTop'],(selector,motion)
            assert abs(motion['endBottom']-motion['viewport'])<=2,(selector,motion)
            page.locator('button[aria-label="Tutup"]').click()
            assert page.evaluate("fixturePanel.classList.contains('f4-sheet-dismissing')"),selector
            page.wait_for_function("!document.body.classList.contains('f4-sheet-active')",timeout=4000)
            page.close()
            print(engine.name,'SHEET_OK',selector,flush=True)
        browser.close()
print('ALL_REGISTERED_SHEET_FIXTURES_OK',len(fixtures))
