/* Original portal source; mount-scoped bindings and resource access. */
window.F4PortalRuntime.define("/index.html#inline-1",function(__f4){


__f4.globals.tailwind.config = { theme: { extend: { borderRadius: { card: "var(--f4-portal-card-radius,12px)" }, colors: { indigo: {50:"#F2F6FF",100:"#DFE9FC",200:"#BCCFF6",300:"#8FADF0",400:"#537ED7",500:"#2451B8",600:"#2451B8",700:"#1C4094",800:"#183575",900:"#172C59",950:"#192B46"}, purple: {50:"#F2F6FF",100:"#DFE9FC",200:"#BCCFF6",300:"#8FADF0",400:"#537ED7",500:"#2451B8",600:"#2451B8",700:"#1C4094",800:"#183575",900:"#172C59",950:"#192B46"} } } } };
});

/* Original portal source; mount-scoped bindings and resource access. */
window.F4PortalRuntime.define("/index.html#inline-2",function(__f4){



/* Payment shortcut no longer follows a footer. */


});

/* Original portal source; mount-scoped bindings and resource access. */
window.F4PortalRuntime.define("/index.html#inline-3",function(__f4){



(function(){
 function alignProject(){
  const image=__f4.globals.document.getElementById('bs-step-img');
  const tag=__f4.globals.document.getElementById('bs-step-tag');
  if(!image||!tag)return;
  const picture=image.parentElement;
  if(!picture||picture.nextElementSibling?.contains(tag))return;
  let badge=tag.parentElement;
  if(badge?.children.length!==1){
   badge=__f4.globals.document.createElement('div');
   badge.className='flex justify-start mb-1.5';
   badge.appendChild(tag);
  }
  picture.after(badge);
  picture.classList.add('mb-2');
 }
 if(__f4.globals.document.readyState==='loading')__f4.globals.document.addEventListener('DOMContentLoaded',alignProject,{once:true});
 else alignProject();
})();

});
