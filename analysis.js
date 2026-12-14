function subscriptionFeed(){
  return /(^|\.)youtube\.com$/.test(location.hostname) && /^\/feed\/subscriptions(?:\/|$)/.test(location.pathname);
}
function subscriptionTitle(el){
  const title=el.querySelector('#video-title,.yt-lockup-metadata-view-model__title,.shortsLockupViewModelHostMetadataTitle,.yt-core-attributed-string[role=heading],.media-item-headline,.compact-media-item-headline,h3') ||
    el.querySelector('a[title][href*="watch"],a[title][href*="/shorts/"]');
  return (title?.textContent?.trim() || title?.getAttribute('title') || title?.getAttribute('aria-label') || '').replace(/\s+/g,' ').trim();
}
function createAnalysis({hide,signature,isOpen,matches,ignore,video}) {
  const youtube=/(^|\.)youtube\.com$/.test(location.hostname);
  const posts='article,[role=article],shreddit-post,shreddit-comment,ytd-comment-view-model,ytd-comment-renderer,.comment,.reply,.comment-item,.CommentItem,.cmt_info,.post,.post-item,[data-testid=tweet],p,h1,h2,h3,li,td,[role=heading],#content-text,.comment_body,.reply_content';
  const selector=youtube?video+','+posts:posts;
  let observed=new WeakMap(),pending=new Set(),active=0,settings;
  const requests=new Map();
  const runtime=(globalThis.browser || chrome).runtime;
  const io=new IntersectionObserver(entries=>{
    for(const {target:el,isIntersecting} of entries){
      const state=observed.get(el);
      if(!state) continue;
      if(isIntersecting) pending.add(el); else pending.delete(el);
    }
    pump();
  },{rootMargin:'350px'});
  function reset(){
    io.disconnect();
    pending.clear();
    requests.clear();
    observed=new WeakMap();
    document.querySelectorAll('[data-dg-check]').forEach(el=>el.removeAttribute('data-dg-check'));
  }
  function data(el,yt){
    if(subscriptionFeed()) return {text:subscriptionTitle(el),image:''};
    const title=yt ? el.querySelector('#video-title,.yt-lockup-metadata-view-model__title,.shortsLockupViewModelHostMetadataTitle,h3,a[title]') : null;
    const text=(title?.getAttribute('title')||title?.textContent||title?.getAttribute('aria-label')||el.textContent||'').replace(/\s+/g,' ').trim();
    let image='';
    if(yt) for(const img of el.querySelectorAll('img')){
      const src=[img.getAttribute('src'),img.getAttribute('data-src'),img.currentSrc].find(s=>s && /^(https:)?\/\/i\d?\.ytimg\.com\/(vi|vi_webp|an_webp|sb)\//.test(s));
      if(src){image=new URL(src,location.href).href;break}
    }
    return {text:text.slice(0,1400),image};
  }
  function watch(el){
    if(!el?.isConnected || el.closest(ignore+', [data-dg-hide], [data-dg-replace]') ||
       el.querySelector('textarea,[contenteditable=true],[role=textbox]')) return;
    const yt=youtube && el.matches(video);
    if(subscriptionFeed() && !yt) return;
    if(youtube && el.parentElement?.closest(video)) return;
    const container=el.parentElement?.closest('article,[role=article],.comment,.post,shreddit-post');
    if(!yt && container && container.textContent.length<350 && el.matches('p,h2,h3')) return;
    const d=data(el,yt);
    if(subscriptionFeed() && !d.text){
      observed.delete(el);pending.delete(el);io.unobserve(el);
      el.removeAttribute('data-dg-check');return;
    }
    if(!yt && (d.text.length<4 || el.matches('li,td') && el.querySelector('li,article'))) return;
    const key=d.text+'|'+d.image;
    const previous=observed.get(el);
    if(previous?.key===key){
      if(previous.reason && !isOpen(el)) hide(el,signature(el),previous.reason);
      return;
    }
    const state={...d,key,yt};
    observed.set(el,state);
    if(isOpen(el)){el.removeAttribute('data-dg-check');return}
    if(yt) el.setAttribute('data-dg-check','');
    io.unobserve(el);io.observe(el);
  }
  function inspect(base,config){
    settings=config;
    if(!settings.ai || !base?.isConnected) return;
    if(subscriptionFeed()){if(base.matches(video)) watch(base);return}
    const parent=base.closest(selector);
    if(parent) watch((youtube && parent.closest(video))||parent);
    for(const el of base.querySelectorAll(selector)) watch(el);
  }
  function classify(el,state){
      const key=JSON.stringify([state.text,state.image]);
      if(requests.has(key)) return requests.get(key);
      let pixels='';
      if(state.image && subscriptionFeed()) return Promise.resolve({error:true});
      if(state.image){
        const img=Array.from(el.querySelectorAll('img')).find(x=>x.src===state.image || x.currentSrc===state.image);
        if(img?.naturalWidth && (img.currentSrc||img.src)===state.image){
          try{
            const canvas=document.createElement('canvas');
            canvas.width=Math.min(img.naturalWidth,960);
            canvas.height=Math.min(1200,Math.round(canvas.width*img.naturalHeight/img.naturalWidth));
            canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
            pixels=canvas.toDataURL('image/jpeg',.94);
          }catch{} // Cross-origin images require the extension's ytimg permission.
        }
      }
      let timer;
      const job=Promise.race([
        runtime.sendMessage({to:'classify',text:state.text,image:state.image,pixels}),
        new Promise(resolve=>timer=setTimeout(()=>resolve({error:true}),30000))
      ]).catch(()=>({error:true})).then(result=>{
        clearTimeout(timer);
        if((!result || result.error || result.partial) && requests.get(key)===job) requests.delete(key);
        return result;
      });
      if(requests.size>=128) requests.delete(requests.keys().next().value);
      requests.set(key,job);
      return job;
  }
  async function check(el,state){
    try{
      if(state.image && !subscriptionFeed()){
        const img=Array.from(el.querySelectorAll('img')).find(x=>x.src===state.image);
        if(img && !img.complete && img.crossOrigin!==null){
          await Promise.race([img.decode().catch(()=>{}),new Promise(r=>setTimeout(r,500))]);
          if(observed.get(el)!==state || !el.isConnected) return;
        }
      }
      const r=await classify(el,state);
      if(observed.get(el)!==state || !el.isConnected || isOpen(el)) return;
      const current=data(el,state.yt);
      if(current.text!==state.text || current.image!==state.image){watch(el);return}
      const score=Math.max(r?.text||0,r?.visual||0,r?.reading||0);
      if(r?.ocr && matches(r.ocr)) state.reason='썸네일 문구 감지';
      else if(score>=settings.threshold) state.reason='AI 관련도 '+score+'점';
      else if(state.yt && (!r || r.error || r.partial)) state.reason='검사 미완료';
      if(state.reason) hide(el,signature(el),state.reason);
    }catch{
      if(state.yt && observed.get(el)===state && el.isConnected) hide(el,signature(el),'검사 미완료');
    }finally{
      if(observed.get(el)===state) el.removeAttribute('data-dg-check');
    }
  }
  function pump(){
    while(active<3 && pending.size){
      const el=pending.values().next().value;
      pending.delete(el);
      const state=observed.get(el);
      if(!state || !el.isConnected || el.closest('[data-dg-hide]')) {observed.delete(el);io.unobserve(el);continue}
      io.unobserve(el);
      active++;
      check(el,state).finally(()=>{active--;pump()});
    }
  }
  return {inspect,reset};
}

