/* Original portal source; mount-scoped bindings and resource access. */
window.F4PortalRuntime.define("/rapat/index.html#inline-1",function(__f4){

__f4.expose("globalRapatData",()=>globalRapatData,value=>globalRapatData=value);
__f4.expose("currentActiveRapatId",()=>currentActiveRapatId,value=>currentActiveRapatId=value);
__f4.expose("isModalOpenStack",()=>isModalOpenStack,value=>isModalOpenStack=value);
__f4.expose("rapatZoom",()=>rapatZoom,value=>rapatZoom=value);
__f4.expose("zoomRapat",()=>zoomRapat,value=>zoomRapat=value);
__f4.expose("enableRapatPinch",()=>enableRapatPinch,value=>enableRapatPinch=value);
__f4.expose("extractDriveFileId",()=>extractDriveFileId,value=>extractDriveFileId=value);
__f4.expose("extractGoogleDocId",()=>extractGoogleDocId,value=>extractGoogleDocId=value);
__f4.expose("openModalDocRapat",()=>openModalDocRapat,value=>openModalDocRapat=value);
__f4.expose("closeModalDocRapat",()=>closeModalDocRapat,value=>closeModalDocRapat=value);
__f4.expose("copyCurrentRapatLink",()=>copyCurrentRapatLink,value=>copyCurrentRapatLink=value);
__f4.expose("rapatFileDetails",()=>rapatFileDetails,value=>rapatFileDetails=value);
__f4.expose("renderRapatCards",()=>renderRapatCards,value=>renderRapatCards=value);

    __f4.window.lucide?.createIcons?.();


    let globalRapatData = [];
    let currentActiveRapatId = '';
    let isModalOpenStack = false;
    let rapatZoom = 1;
    function zoomRapat(delta) {
      rapatZoom=__f4.globals.Math.max(0.6,__f4.globals.Math.min(3,__f4.globals.Math.round((rapatZoom+delta)*10)/10));
      const viewer=__f4.globals.document.getElementById('modal-rapat-body');
      viewer.style.setProperty('--f4-doc-zoom',(0,__f4.globals.String)(rapatZoom));
      __f4.globals.document.getElementById('f4-rapat-zoom-level').textContent=__f4.globals.Math.round(rapatZoom*100)+'%';
    }
    function enableRapatPinch() {
      const viewer=__f4.globals.document.getElementById('modal-rapat-body');
      let distance=0;
      function begin(e){if(e.touches?.length===2)distance=__f4.globals.Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY)}
      function move(e){if(e.touches?.length!==2||!distance)return;
       const next=__f4.globals.Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);
       if(__f4.globals.Math.abs(next-distance)>14){zoomRapat(next>distance?0.1:-0.1);distance=next}
       if(e.cancelable)e.preventDefault();
      }
      viewer.addEventListener('touchstart',begin,{passive:true});
      viewer.addEventListener('touchmove',move,{passive:false});
      const observer=new __f4.globals.MutationObserver(()=>{
        const f=viewer.querySelector('iframe');
        if(!f||f.dataset.f4PinchReady)return;
        f.dataset.f4PinchReady='1';
        f.addEventListener('load',()=>{
          try{const doc=f.contentDocument;doc?.addEventListener('touchstart',begin,{passive:true});doc?.addEventListener('touchmove',move,{passive:false})}catch{}
        },{once:true});
      });
      observer.observe(viewer,{childList:true});
    }
    __f4.globals.document.addEventListener('DOMContentLoaded',enableRapatPinch);

    function extractDriveFileId(url) {
      if (!url) return null;
      let cleanUrl = url.toString().replace(/[\[\]'"]/g, '').trim();
      const match = cleanUrl.match(/\/d\/([a-zA-Z0-9_-]+)/) || cleanUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || cleanUrl.match(/id=([a-zA-Z0-9_-]+)/);
      return match ? match[1] : null;
    }

    function extractGoogleDocId(url) {
      if (!url) return null;
      let cleanUrl = url.toString().replace(/[\[\]'"]/g, '').trim();
      const match = cleanUrl.match(/\/document\/d\/([a-zA-Z0-9_-]+)/) || cleanUrl.match(/id=([a-zA-Z0-9_-]+)/);
      return match ? match[1] : null;
    }

    let trigger=null,priorOverflow='';
    const viewer=__f4.globals.document.getElementById('f4-rapat-fullscreen-viewer');
    const closeButton=viewer.querySelector('[aria-label="Tutup dokumen"]');
    __f4.globals.document.addEventListener('keydown',event=>{
      if(!isModalOpenStack||event.defaultPrevented)return;
      if(event.key==='Escape'){event.preventDefault();closeModalDocRapat();return}
      if(event.key!=='Tab')return;
      const items=[...viewer.querySelectorAll('button:not(:disabled),a[href],iframe')].filter(n=>n.getClientRects().length);
      if(!items.length)return;
      const current=__f4.globals.document.activeElement;
      if(!viewer.contains(current)||current===(event.shiftKey?items[0]:items.at(-1))){
        event.preventDefault();(event.shiftKey?items.at(-1):items[0]).focus();
      }
    });
    __f4.cleanup(()=>{if(isModalOpenStack)closeModalDocRapat(true)});


    // Use the document's actual hierarchy and vertical spacing, with a compact
    // but readable mobile rhythm. Combine margins/padding rather than stacking them.
    function compactMeetingParagraphs(doc){
      const view=doc.defaultView;
      const px=value=>Math.max(0,parseFloat(value)||0);
      const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
      const limit=(value,max)=>clamp(px(value),0,max)+'px';
      const isBlank=node=>node?.tagName==='P'&&!node.textContent.trim()&&!node.querySelector('img,svg,hr,table');
      const allBold=node=>{
        const walker=doc.createTreeWalker(node,4);
        let found=false;
        while(walker.nextNode()){
          const text=walker.currentNode;
          if(!text.nodeValue.trim())continue;
          found=true;
          const weight=view.getComputedStyle(text.parentElement).fontWeight;
          if(!(weight==='bold'||Number(weight)>=600))return false;
        }
        return found;
      };
      const entries=[...doc.body.querySelectorAll('p,h1,h2,h3,h4,h5,h6,ul,ol,li,td,th')].map(node=>{
        const s=view.getComputedStyle(node);
        const top=px(s.marginTop)+px(s.paddingTop),bottom=px(s.marginBottom)+px(s.paddingBottom);
        const inCell=!!node.closest('td,th'),inList=!!node.closest('li');
        const heading=/^H[1-6]$/.test(node.tagName)||
          (node.tagName==='P'&&!inCell&&!inList&&s.textAlign!=='center'&&top>=6&&allBold(node));
        return {node,align:s.textAlign,top,bottom,ml:s.marginLeft,mr:s.marginRight,
          pl:s.paddingLeft,pr:s.paddingRight,indent:s.textIndent,inCell,inList,heading};
      });
      for(const {node,align,top,bottom,ml,mr,pl,pr,indent,inCell,inList,heading} of entries){
        const tag=node.tagName,style=node.style;
        if(align==='justify')style.textAlign='left';
        if(tag==='TD'||tag==='TH'){
          style.paddingTop=clamp(top,4,7)+'px';style.paddingBottom=clamp(bottom,4,7)+'px';
          style.paddingLeft=limit(pl,7);style.paddingRight=limit(pr,7);
          style.lineHeight='1.2';
          continue;
        }
        if(tag==='UL'||tag==='OL'){
          style.marginTop='0';style.marginBottom='0';
          style.paddingTop=clamp(top,0,4)+'px';style.paddingBottom=clamp(bottom,0,4)+'px';
          style.marginLeft=limit(ml,10);style.marginRight=limit(mr,6);
          style.paddingLeft=limit(pl,18);style.paddingRight=limit(pr,5);
          continue;
        }
        if(isBlank(node)){
          style.margin='0';style.padding='0';style.height=inCell?'0px':'8px';
          style.minHeight='0';style.lineHeight='0';style.overflow='hidden';
          if(inCell||isBlank(node.previousElementSibling))style.display='none';
          continue;
        }
        const list=tag==='LI',listParagraph=inList&&!list,centered=align==='center';
        style.marginTop='0';style.marginBottom='0';
        // Preserve the original distinction between body, headings and points.
        // Within table cells and list children the parent owns the spacing.
        let before,after;
        if(inCell||listParagraph){before=0;after=0}
        else if(heading){before=clamp(top,10,14);after=clamp(bottom,4,7)}
        else if(list){before=clamp(top,0,3);after=clamp(bottom,4,6)}
        else if(centered){before=clamp(top,0,8);after=clamp(bottom,0,6)}
        else {before=clamp(top,0,8);after=clamp(bottom,4,6)}
        style.paddingTop=before+'px';style.paddingBottom=after+'px';
        style.marginLeft=limit(ml,inCell?0:list?26:12);
        style.marginRight=limit(mr,inCell?0:8);
        style.paddingLeft=limit(pl,inCell?0:list?4:6);
        style.paddingRight=limit(pr,inCell?0:6);
        const originalIndent=parseFloat(indent)||0;
        style.textIndent=(list?Math.max(-Math.min(24,parseFloat(style.marginLeft)+parseFloat(style.paddingLeft)),Math.min(8,originalIndent)):Math.min(inCell?0:12,Math.max(0,originalIndent)))+'px';
        style.lineHeight=inCell||heading?'1.2':'1.25';
      }
      // Inline runs can carry another line-height copied from Docs. Prevent
      // those runs from inflating a line without changing font, color or emphasis.
      for(const node of doc.body.querySelectorAll('p span,li span,h1 span,h2 span,h3 span,h4 span,h5 span,h6 span,p a,li a,p b,p strong,p em,p i')){
        if(!node.querySelector('img,svg')&&view.getComputedStyle(node).display==='inline')node.style.lineHeight='inherit';
      }
    }

    function openModalDocRapat(rapatId, isFromHash = false) {
      const rapatItem = globalRapatData.find(item => item.id === rapatId || item.recordId === rapatId);
      if (!rapatItem) return;

      if(!isModalOpenStack){
        trigger=__f4.globals.document.activeElement;
        priorOverflow=__f4.globals.document.body.style.overflow;
      }
      currentActiveRapatId = rapatItem.id;
      __f4.globals.document.getElementById('modal-rapat-tgl').innerText = rapatItem.tanggal;
      __f4.globals.document.getElementById('modal-rapat-judul').innerText = rapatItem.judul;
      rapatZoom=1; zoomRapat(0);

      __f4.globals.document.getElementById('modal-rapat-body').innerHTML = `
        <div class="flex flex-col items-center justify-center py-12 space-y-3">
          <div class="w-7 h-7 border-3 border-[#2451B8] border-t-transparent rounded-full animate-spin"></div>
          <p class="text-xs text-slate-500 font-medium">Memuat dokumen...</p>
        </div>
      `;

      __f4.globals.document.getElementById('f4-rapat-fullscreen-viewer').classList.remove('hidden');
      __f4.globals.document.body.style.overflow = 'hidden';

      if (!isFromHash) {
        const address=new __f4.globals.URL(__f4.globals.location.href);
        address.searchParams.delete('record');
        address.searchParams.set('doc',rapatItem.recordId||rapatId);address.hash='';
        __f4.globals.history.pushState({...__f4.globals.history.state,f4Meeting:rapatItem.recordId||rapatId},'',address.pathname+address.search);
      }
      isModalOpenStack = true;
      closeButton.focus({preventScroll:true});

      const rawUrl = rapatItem.docUrl || '';
      const file=rapatFileDetails(rawUrl);
      const host=file.downloadUrl?new URL(file.downloadUrl).hostname:'';
      const docId=host==='docs.google.com'?extractGoogleDocId(rawUrl):null;
      const driveFileId=host==='drive.google.com'?extractDriveFileId(rawUrl):null;

      // Google Docs: preserve the native page preview on desktop. The phone
      // reader adapts only the exported document's layout, not its content.
      if (docId) {
        const embedDocUrl = 'https://docs.google.com/document/d/' + (0,__f4.globals.encodeURIComponent)(docId) + '/preview';
        const body = __f4.globals.document.getElementById('modal-rapat-body');
        const container = __f4.globals.document.createElement('div');
        container.className = 'f4-rapat-drive-container f4-rapat-native-doc';
        const iframe = __f4.globals.document.createElement('iframe');
        iframe.src = embedDocUrl;
        iframe.title = rapatItem.judul || 'Pratinjau dokumen hasil rapat';
        iframe.className = 'w-full h-full border-0 block';
        container.appendChild(iframe);
        body.replaceChildren(container);
        body.scrollTop = 0;
        body.scrollLeft = 0;
        // Use the existing native preview as a fallback if the export fails.
        if(__f4.window.matchMedia('(max-width: 640px)').matches){
          const fetchUrl='https://docs.google.com/feeds/download/documents/export/Export?id='+ (0,__f4.globals.encodeURIComponent)(docId)+'&exportFormat=html';
          (0,__f4.globals.fetch)(fetchUrl,{cache:'no-store',credentials:'omit'})
            .then(res=>{if(!res.ok)throw Error('Export unavailable');return res.text()})
            .then(html=>{
              if(!iframe.isConnected||currentActiveRapatId!==rapatItem.id||!isModalOpenStack)return;
              const doc=new __f4.globals.DOMParser().parseFromString(html,'text/html');
              const images=[...doc.body.querySelectorAll('img')];
              if((!doc.body.textContent.trim()&&!images.length)||doc.querySelector('form[action*="accounts.google.com"]'))return;
              // Keep original colors, text styles, headings, tables and photo
              // proportions; remove fixed print geometry from the phone copy.
              let viewport=doc.querySelector('meta[name="viewport"]');
              if(!viewport){viewport=doc.createElement('meta');viewport.name='viewport';doc.head.prepend(viewport)}
              viewport.content='width=device-width,initial-scale=1';
              Object.assign(doc.body.style,{boxSizing:'border-box',width:'auto',maxWidth:'100%',margin:'0',padding:'14px 16px 24px',overflowWrap:'break-word'});
              doc.documentElement.style.setProperty('-webkit-text-size-adjust','100%');
              doc.documentElement.style.setProperty('text-size-adjust','100%');
              for(const img of images){
                Object.assign(img.style,{maxWidth:'min(300px, 100%)',height:'auto',objectFit:'contain'});
                let wrapper=img.parentElement;
                while(wrapper&&wrapper!==doc.body&&['SPAN','DIV'].includes(wrapper.tagName)&&wrapper.querySelectorAll('img').length===1&&!wrapper.textContent.trim()&&!wrapper.querySelector('table')){
                  Object.assign(wrapper.style,{maxWidth:'min(300px, 100%)',height:'auto',overflow:'visible',boxSizing:'border-box'});
                  wrapper=wrapper.parentElement;
                }
              }
              for(const table of doc.body.querySelectorAll('table')){
                const wrap=doc.createElement('div');
                Object.assign(wrap.style,{maxWidth:'100%',overflowX:'auto',margin:'6px 0'});
                table.before(wrap);wrap.appendChild(table);
                Object.assign(table.style,{width:'100%',maxWidth:'100%',margin:'0',borderCollapse:'collapse',tableLayout:'auto'});
                for(const cell of table.querySelectorAll('td,th')){
                  Object.assign(cell.style,{width:'auto',maxWidth:'none',minWidth:'0',boxSizing:'border-box',overflowWrap:'anywhere'});
                }
                for(const col of table.querySelectorAll('col'))col.style.width='auto';
              }
              // Collapse repeated manual spaces/tabs used for print alignment;
              // leave words, highlights, links and list markers intact.
              const walker=doc.createTreeWalker(doc.body,4);
              while(walker.nextNode()){
                const node=walker.currentNode, parent=node.parentElement;
                if(parent?.closest('p,li,h1,h2,h3,h4,h5,h6,td,th')&&!parent.closest('pre,code,style,script')){
                  node.nodeValue=node.nodeValue.replace(/[ \t\u00a0]{2,}/g,' ').replace(/\t/g,' ');
                }
              }
              const style=doc.createElement('style');
              style.id='f4-meeting-mobile-reader';
              style.textContent='html,body,body *{scrollbar-width:none} ::-webkit-scrollbar{display:none}';
              doc.head.appendChild(style);
              const mobile=__f4.globals.document.createElement('iframe');
              mobile.title=iframe.title;mobile.className=iframe.className;
              mobile.setAttribute('sandbox','allow-same-origin');
              mobile.addEventListener('load',()=>{
                const rendered=mobile.contentDocument;
                if(!mobile.isConnected||!rendered?.body)return;
                compactMeetingParagraphs(rendered);
              },{once:true});
              mobile.srcdoc='<!doctype html>\n'+doc.documentElement.outerHTML;
              container.replaceChildren(mobile);
            }).catch(()=>{/* Preserve native preview when export is unavailable. */});
        }
      }
      // JIKA LINK PDF GOOGLE DRIVE
      else if (driveFileId) {
        const embedPdfUrl = `https://drive.google.com/file/d/${driveFileId}/preview`;
       __f4.globals.document.getElementById('modal-rapat-body').innerHTML = `
  <div class="f4-rapat-drive-container">
    <iframe src="${embedPdfUrl}" title="Pratinjau PDF hasil rapat" class="w-full h-full border-0 block mx-auto my-0" allow="autoplay"></iframe>
  </div>
`;
      } 
      else if(file.downloadUrl){
        const body=__f4.globals.document.getElementById('modal-rapat-body');
        const box=__f4.globals.document.createElement('div');
        box.className='p-6 text-center space-y-3';
        const info=__f4.globals.document.createElement('p');
        info.textContent='Dokumen ini dapat dibuka di tab baru.';
        const link=__f4.globals.document.createElement('a');
        link.textContent='Buka dokumen';link.className='f4-rapat-file-view';
        link.href=file.downloadUrl;link.target='_blank';link.rel='noopener noreferrer';
        box.append(info,link);body.replaceChildren(box);
      }
      else {
        __f4.globals.document.getElementById('modal-rapat-body').innerHTML = `
          <div class="p-6 text-center space-y-3">
            <p class="text-rose-500 text-xs font-semibold">Dokumen tidak bisa dibuka.</p>
            <p class="text-xs text-slate-500">Hubungi pengelola rapat.</p>
          </div>
        `;
      }
    }

    function closeModalDocRapat(isPopState = false) {
      const modal = __f4.globals.document.getElementById('f4-rapat-fullscreen-viewer');
      if (!modal || modal.classList.contains('hidden')) return;

      modal.classList.add('hidden');
      __f4.globals.document.body.style.overflow=priorOverflow;
      isModalOpenStack = false;

      __f4.globals.document.getElementById('modal-rapat-body').innerHTML = '';

      if(trigger?.isConnected&&trigger!==__f4.globals.document.body)trigger.focus({preventScroll:true});
      trigger=null;
      if(!isPopState){
        const address=new URL(__f4.globals.location.href);
        const state=__f4.globals.history.state||{};
        if(state.f4Meeting&&state.f4Meeting===address.searchParams.get('doc')){
          __f4.globals.history.back();
        }else{
          address.searchParams.delete('doc');address.searchParams.delete('record');address.hash='';
          __f4.globals.history.replaceState(state,'',address.pathname+address.search);
        }
      }
    }

    __f4.window.addEventListener('popstate',()=>{
      const params=new URLSearchParams(__f4.globals.location.search);
      const doc=params.get('record')||params.get('doc')||__f4.window.location.hash.slice(1);
      if(doc)openModalDocRapat(doc,true);
      else if(isModalOpenStack)closeModalDocRapat(true);
    });

    async function copyCurrentRapatLink() {
      const item=globalRapatData.find(x=>x.id===currentActiveRapatId);
      try{if(!item?.recordId)throw Error('Rapat tidak tersedia');const api=await import('/portal-live/public-share.js?v=20261216-content-preview-v2');const done=await api.share(await api.contentCode('r',item.recordId),item.judul);if(done){const button=__f4.globals.document.querySelector('[onclick="copyCurrentRapatLink()"]');if(button){button.title='Tautan dibagikan';(0,__f4.globals.setTimeout)(()=>button.title='Bagikan',2000)}}}
      catch{(await import('/portal-live/site-dialog.js?v=20261222-finance-polish-v2')).notify('Tautan pendek rapat belum tersedia. Coba lagi.')}
    }

    function rapatFileDetails(docUrl) {
      const source = (0,__f4.globals.String)(docUrl || '').replace(/[\[\]'"]/g, '').trim();
      let link;
      try { link = new __f4.globals.URL(source); } catch { return { type: 'FILE', downloadUrl: '' }; }
      if (link.protocol !== 'https:' && link.protocol !== 'http:') return { type: 'FILE', downloadUrl: '' };
      const host = link.hostname.toLowerCase();
      const path = link.pathname.toLowerCase();
      const googleId = extractDriveFileId(source);
      if (host === 'docs.google.com' && path.startsWith('/document/d/') && googleId) {
        return { type: 'DOC', downloadUrl: 'https://docs.google.com/document/d/' + (0,__f4.globals.encodeURIComponent)(googleId) + '/export?format=pdf' };
      }
      if (host === 'drive.google.com' && googleId) {
        return { type: 'FILE', downloadUrl: 'https://drive.google.com/uc?export=download&id=' + (0,__f4.globals.encodeURIComponent)(googleId) };
      }
      if (path.endsWith('.pdf')) return { type: 'PDF', downloadUrl: link.href };
      if (path.endsWith('.doc') || path.endsWith('.docx')) return { type: 'DOC', downloadUrl: link.href };
      return { type: 'FILE', downloadUrl: link.href };
    }

    function renderRapatCards() {
      const container = __f4.globals.document.getElementById('container-grid-rapat');
      container.classList.add('f4-rapat-file-grid');
      if (globalRapatData.length === 0) {
        container.innerHTML = '<div class="col-span-full text-center py-12 text-slate-400 text-xs">Belum ada hasil rapat.</div>';
        return;
      }
      container.replaceChildren();
      globalRapatData.forEach(item => {
        const detail = rapatFileDetails(item.docUrl);
        const hasFile = (0,__f4.globals.Boolean)(item.docUrl && detail.downloadUrl);
        const card = __f4.globals.document.createElement('article');
        card.className = 'f4-rapat-file-card';

        const iconPanel = __f4.globals.document.createElement('div');
        iconPanel.className = 'f4-rapat-file-icon';
        const fileIcon = __f4.globals.document.createElement('i');
        fileIcon.setAttribute('data-lucide', 'file-text');
        fileIcon.setAttribute('aria-hidden', 'true');
        const fileType = __f4.globals.document.createElement('span');
        fileType.className = 'f4-rapat-file-type';
        fileType.textContent = detail.type;
        iconPanel.append(fileIcon, fileType);

        const content = __f4.globals.document.createElement('div');
        content.className = 'f4-rapat-file-main';
        const title = __f4.globals.document.createElement('button');
        title.type = 'button';
        title.className = 'f4-rapat-file-title';
        title.textContent = item.judul || 'Hasil rapat warga';
        title.title = title.textContent;
        title.setAttribute('aria-label', 'Lihat hasil rapat: ' + title.textContent);
        title.disabled = !hasFile;
        title.addEventListener('click', () => openModalDocRapat(item.id));

        const meta = __f4.globals.document.createElement('div');
        meta.className = 'f4-rapat-file-meta';
        const category = __f4.globals.document.createElement('span');
        category.textContent = 'Hasil rapat';
        const date = __f4.globals.document.createElement('span');
        date.textContent = item.tanggal || '-';
        meta.append(category, date);
        content.append(title, meta);

        if (item.deskripsi && (0,__f4.globals.String)(item.deskripsi).trim()) {
          const description = __f4.globals.document.createElement('p');
          description.className = 'f4-rapat-file-desc';
          description.textContent = (0,__f4.globals.String)(item.deskripsi).trim();
          content.append(description);
        }
        if (hasFile) {
          const actions = __f4.globals.document.createElement('div');
          actions.className = 'f4-rapat-file-actions';
          const viewButton = __f4.globals.document.createElement('button');
          viewButton.type = 'button';
          viewButton.className = 'f4-rapat-file-view';
          viewButton.textContent = 'Lihat';
          viewButton.setAttribute('aria-label', 'Lihat ' + (item.judul || 'hasil rapat'));
          viewButton.addEventListener('click', () => openModalDocRapat(item.id));
          const download = __f4.globals.document.createElement('a');
          download.className = 'f4-rapat-file-download';
          download.href = detail.downloadUrl;
          download.target = '_blank';
          download.rel = 'noopener noreferrer';
          download.textContent = 'Unduh';
          download.setAttribute('aria-label', 'Unduh ' + (item.judul || 'hasil rapat'));
          actions.append(viewButton, download);
          content.append(actions);
        } else {
          const missing = __f4.globals.document.createElement('span');
          missing.className = 'f4-rapat-file-empty';
          missing.textContent = 'Berkas belum tersedia';
          content.append(missing);
        }
        card.append(iconPanel, content);
        container.append(card);
      });
      if (__f4.window.lucide && typeof __f4.globals.lucide.createIcons === 'function') __f4.globals.lucide.createIcons();

      const params=new __f4.globals.URLSearchParams(__f4.globals.location.search);
      const targetId = params.get('record') || params.get('doc') || __f4.window.location.hash.slice(1);
      if (targetId) openModalDocRapat(targetId, true);
    }

    async function loadMeetings(){
      const area=__f4.globals.document.getElementById('container-grid-rapat');
      const token=__f4.globals.F4Loading.begin('rapat-status-badge','Memuat daftar rapat…');
      try{
        globalRapatData=await __f4.readMeetings();
        if(!area.isConnected)return;
        renderRapatCards();
        __f4.globals.F4Loading.success('rapat-status-badge',token);
      }catch{
        if(!area.isConnected)return;
        __f4.globals.F4Loading.error('rapat-status-badge','Daftar rapat belum dapat dimuat.',token);
        const retry=__f4.globals.document.createElement('button');
        retry.type='button';retry.className='f4-rapat-file-view';retry.textContent='Coba lagi';
        retry.onclick=()=>{retry.remove();void loadMeetings()};
        area.replaceChildren(retry);
      }
    }
    void loadMeetings();
});
