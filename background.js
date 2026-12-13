let starting;
async function start() {
  if (!(await chrome.offscreen.hasDocument())) {
    await chrome.offscreen.createDocument({url:'ai/engine.html', reasons:['WORKERS','BLOBS'], justification:'기기에서 문장과 유튜브 썸네일 분석 및 한영 글자 인식'});
  }
}
async function classify(request,sender) {
  const {ai,enabled}=await chrome.storage.local.get({ai:false,enabled:true});
  if (!enabled || !ai) return {error:true};
  if (request.image) {
    const u=new URL(request.image);
    if (!/(^|\.)youtube\.com$/.test(new URL(sender.url).hostname) ||
      !/^i\d?\.ytimg\.com$/.test(u.hostname) || u.protocol!=='https:' ||
      !/^\/(vi|vi_webp|an_webp|sb)\//.test(u.pathname) || u.port || u.username || u.password) return {error:true};
  }
  await (starting ||= start().finally(()=>starting=null));
  const pixels=request.image && request.pixels?.startsWith('data:image/jpeg;base64,') && request.pixels.length<2000000 ? request.pixels : '';
  return chrome.runtime.sendMessage({to:'engine',text:String(request.text||'').slice(0,1400),image:request.image||'',pixels});
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
  if (m.to!=='classify' || !s.tab) return;
  classify(m,s).then(reply, e=>{console.warn(e.message);reply({error:true})});
  return true;
});
chrome.storage.onChanged.addListener(async c=>{
  if (c.ai?.newValue===false || c.enabled?.newValue===false) {
    if(await chrome.offscreen.hasDocument()) await chrome.offscreen.closeDocument();
  }
});
