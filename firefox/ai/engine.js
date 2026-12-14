'use strict';
ort.env.wasm.numThreads=1;
ort.env.wasm.wasmPaths=chrome.runtime.getURL('ai/');
const json=path=>fetch(path).then(r=>r.json());
// Firefox package stores local model data in 32 MiB parts.
async function session(path){
  const {parts,length}=await json(path+'.json');
  const buffer=new Uint8Array(length);
  let offset=0;
  for(const part of parts){
    const response=await fetch(part);
    if(!response.ok) throw Error('Missing model data: '+part);
    const chunk=new Uint8Array(await response.arrayBuffer());
    buffer.set(chunk,offset);
    offset+=chunk.length;
  }
  if(offset!==length) throw Error('Incomplete model data: '+path);
  return ort.InferenceSession.create(buffer,{executionProviders:['wasm']});
}
const once=fn=>{let p; return ()=>p ||= fn().catch(e=>{p=null;throw e})};
const language=once(async()=>{
  const [model,refs,vocab]=await Promise.all([session('multi.onnx'),json('text.json'),Promise.all([0,1,2,3].map(i=>json('vocab'+i+'.json'))).then(parts=>parts.flat())]);
  const ids=new Map(), weights=new Float32Array(vocab.length);
  for(let i=0;i<vocab.length;i++){
    ids.set(vocab[i][0],i);
    weights[i]=vocab[i][1];
  }
  return {model,refs,ids,weights};
});
const vision=once(()=>Promise.all([session('vision_model_quantized.onnx'),json('vision.json')]));
const makeReader=lang=>once(async()=>{
  const base=chrome.runtime.getURL('ai/');
  const worker=await Tesseract.createWorker(lang,1,{
    workerPath:base+'worker.min.js',corePath:base+'tesseract-core-simd-lstm.wasm.js',
    langPath:base,workerBlobURL:false,cacheMethod:'none',gzip:false,errorHandler:e=>console.warn(e)
  });
  await worker.setParameters({tessedit_pageseg_mode:'11'});
  return worker;
});
const reader=makeReader('kor+eng'), korean=makeReader('kor');
// Unigram segmentation with a bounded Viterbi search.
function tokenize(text,{ids,weights}) {
  const tokens=[0];
  for (const word of text.normalize('NFKC').trim().split(/\s+/)) {
    const s='▁'+word,n=s.length,score=Array(n+1).fill(-Infinity),prev=[],pick=[];
    score[0]=0;
    for(let i=0;i<n;i++){
      for(let j=i+1;j<=Math.min(n,i+32);j++){
        const id=ids.get(s.slice(i,j));
        if(id===undefined && j>i+1) continue;
        const v=score[i]+(id===undefined?-30:weights[id]);
        if(v>score[j]) {score[j]=v;prev[j]=i;pick[j]=id??3}
      }
    }
    const path=[];
    for(let k=n;k>0;k=prev[k]) path.push(pick[k]);
    tokens.push(...path.reverse());
    if(tokens.length>=127) break;
  }
  return tokens.slice(0,127).concat(2);
}
function similarity(x,refs) {
  const norm=Math.hypot(...x)||1;
  return refs.map(group=>Math.max(...group.map(y=>y.reduce((s,v,i)=>s+v*x[i],0)/norm)));
}
const clamp=v=>Math.round(Math.max(0,Math.min(100,v)));
async function sentence(text){
  if(text.trim().length<3) return 0;
  const l=await language(),ids=tokenize(text,l),n=ids.length;
  const tensor=a=>new ort.Tensor('int64',BigInt64Array.from(a,BigInt),[1,n]);
  const out=await l.model.run({input_ids:tensor(ids),attention_mask:tensor(ids.map(()=>1)),token_type_ids:tensor(ids.map(()=>0))});
  const x=new Float32Array(384);
  out.last_hidden_state.data.forEach((v,i)=>x[i%384]+=v);
  const [pos,neg]=similarity(x,l.refs);
  const lead=/로다주|닥터\s*둠|폰\s*둠|다우니|rdj|von doom|doctor doom|downey|빅터둠|dr\.?\s*doom/i.test(text);
  const team=/어벤[저져]스|avengers/i.test(text);
  const cast=/루소\s*형제|엑스맨|판타스틱\s*(포|4)|x-men|fantastic (four|4)|russo brothers/i.test(text);
  const plot=/가면|악당|빌런|복귀|돌아|차기|신작|합류|멀티버스|초록색|후드|villain|return|mask|next|multiverse/i.test(text);
  const old=/엔드게임|인피니티\s*워|오펜하이머|endgame|infinity war|oppenheimer/i.test(text);
  const evidence=(lead?24:0)+(team?12:0)+(cast?10:0)+(plot?10:0)-(old?22:0);
  return clamp(51*pos+120*(pos-neg)+evidence);
}
async function visual(canvas){
  const [model,refs]=await vision();
  const c=new OffscreenCanvas(224,224),ctx=c.getContext('2d');
  ctx.drawImage(canvas,0,0,224,224);
  const rgb=ctx.getImageData(0,0,224,224).data;
  const size=224*224,p=new Float32Array(3*size);
  for(let k=0;k<3;k++) for(let i=0;i<size;i++)
    p[k*size+i]=(rgb[i*4+k]/255-[.48145466,.4578275,.40821073][k])/[.26862954,.26130258,.27577711][k];
  const out=await model.run({pixel_values:new ort.Tensor('float32',p,[1,3,224,224])});
  const [pos,neg]=similarity(out.image_embeds.data,refs);
  return clamp(48+900*(pos-neg)+180*(pos-.24));
}
async function thumbnail(image,pixels) {
  let blob;
  if(pixels){
    blob=new Blob([Uint8Array.from(atob(pixels.split(',')[1]),c=>c.charCodeAt(0))],{type:'image/jpeg'});
  }else{
    const res=await fetch(image,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:AbortSignal.timeout(8000)});
    if(!res.ok) throw Error('thumbnail '+res.status);
    blob=await res.blob();
  }
  const bitmap=await createImageBitmap(blob);
  const canvas=document.createElement('canvas');
  canvas.width=800;canvas.height=Math.min(1200,Math.round(800*bitmap.height/bitmap.width));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  bitmap.close();
  const [v,o]=await Promise.allSettled([visual(canvas),reader().then(w=>w.recognize(canvas))]);
  let ocr=o.value?.data.text.trim()||'';
  if (/[가-힣]/.test(ocr) && /[a-z]/i.test(ocr)) {
    try {
      const second=await (await korean()).recognize(canvas);
      ocr+='\n'+second.data.text.trim();
    } catch {}
  }
  ocr=ocr.replace(/[돔톰튬둠]\s*스\s*데\s*이/g,'둠스데이');
  return {visual:v.value||0,ocr,partial:v.status==='rejected'||o.status==='rejected'};
}
const cache=new Map();
function cached(key,fn){
  if(!cache.has(key)){
    if(cache.size>=450) cache.delete(cache.keys().next().value);
    cache.set(key,fn().catch(e=>{cache.delete(key);throw e}));
  }
  return cache.get(key);
}
let textQueue=Promise.resolve(),imageQueue=Promise.resolve();
function score(s){
  return cached('t'+s,()=>{
    const job=textQueue.then(()=>sentence(s));
    textQueue=job.catch(()=>{});
    return job;
  });
}
async function analyze({text,image,pixels}){
  const result={text:0,visual:0,ocr:'',reading:0};
  const task=score(text).then(n=>result.text=n).catch(e=>{console.warn(e);result.partial=true});
  if(image) {
    try{
      Object.assign(result,await cached('i'+image,()=>{
        const job=imageQueue.then(()=>thumbnail(image,pixels));
        imageQueue=job.catch(()=>{});
        return job;
      }));
      if(result.ocr) result.reading=await score(result.ocr);
    } catch(e){console.warn(e);result.partial=true}
  }
  await task;
  return result;
}
chrome.runtime.onMessage.addListener((msg,s,reply)=>{
  if(msg.to!=='engine' || s.tab) return;
  analyze(msg).then(reply,e=>{console.warn(e);reply({error:true})});
  return true;
});
