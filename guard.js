(() => {
  const defaults = {enabled:true, solo:true, extra:'', ai:false, threshold:75};
  const video='ytd-rich-item-renderer,ytd-video-renderer,ytd-compact-video-renderer,ytd-grid-video-renderer,ytd-reel-item-renderer,yt-lockup-view-model,ytm-shorts-lockup-view-model,ytm-video-with-context-renderer,ytm-compact-video-renderer,ytd-playlist-video-renderer,ytd-playlist-panel-video-renderer,.ytp-videowall-still';
  let settings, words, url = location.href, pageWarning, pageOpen = false;
  const hidden = new Map();
  let opened = new WeakMap();
  const own = 'dg-warning,dg-standalone,dg-page';
  const ignore = own + ',script,style,template,noscript,input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox]';
  const card = 'article,[role=article],shreddit-post,shreddit-comment,ytd-rich-item-renderer,ytd-video-renderer,ytd-compact-video-renderer,ytd-comment-view-model,ytd-comment-renderer,ytd-reel-item-renderer,yt-lockup-view-model,[data-testid=tweet],.comment,.reply,.comment-item,.CommentItem,.cmt_info,.post,.post-item,.card,.result,.g,.tF2Cxc,.news_wrap,.list_item,figure';
  const block = 'li,td,th,p,h1,h2,h3,h4,h5,h6,blockquote,figcaption,pre,div,section,a';
  const attrs = ['alt','title','aria-label','src','srcset','data-src','data-original','poster','href','data-thumb'];
  const compact = s => s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{Cf}+#|~]/gu,'');
  const memo = new Map();
  function matches(s) {
    if(!s || !s.trim()) return false;
    if(s.length>256) return evaluateText(s);
    if(memo.has(s)) return memo.get(s);
    const result=evaluateText(s);
    if(memo.size>=1024) memo.delete(memo.keys().next().value);
    memo.set(s,result);
    return result;
  }
  function evaluateText(s) {
    if (!s) return false;
    if (s.includes('%')) { try {s = decodeURIComponent(s)} catch {} }
    const t = compact(s);
    if (words.some(w => t.includes(w))) return true;
    const marvel = /어벤[져저]스|에벤져스|마블|avengers?|marvel|mcu|アベンジャーズ|復仇者聯盟|复仇者联盟/.test(t);
    return /어벤[져저]스5(?!\d)|avengers5(?!\d)|복수자연맹5|复仇者联盟5|復仇者聯盟5/.test(t)
      || ((settings.solo || marvel) && /둠[스즈쓰]데이|둠데이|둠스대이|dooms?day|ドゥームズデイ/.test(t))
      || (marvel && /닥터둠|닥터둠스|drdoom|doctordoom|末日之战|末日之戰|末日浩劫/.test(t));
  }
  function relatedPage() {
    if(subscriptionFeed()) return false;
    const title = document.title;
    if (/검색결과|검색 결과| - 검색|검색 :|: 검색|google search|search results| - google| - bing/i.test(title)
      || /\/(search|results)(\/|$)/i.test(location.pathname)) return false;
    if (matches(title)) return true;
    const h = document.querySelector('h1');
    return h && !h.closest(ignore) && !h.closest('li,[role=feed],aside,nav') &&
      document.querySelectorAll('h1').length === 1 && matches(h.textContent) &&
      (!h.closest('article') || document.querySelectorAll('article').length === 1);
  }
  const analysis=createAnalysis({hide,signature,isOpen:el=>opened.get(el)===signature(el),matches,ignore,video});
  function warning(tag, reveal, reason) {
    const host = document.createElement(tag);
    const page = tag === 'dg-page';
    const inline = tag === 'dg-standalone';
    host.style.cssText = 'all:initial;display:grid;place-items:center;z-index:2147483647;' +
      (inline ? 'position:relative;min-height:44px;' :
       'inset:0;position:' + (page?'fixed;background:#0c191c;visibility:visible;pointer-events:auto':'absolute;background:#13272a;border-radius:8px;overflow:hidden;container-type:inline-size'));
    const root = host.attachShadow({mode:'closed'});
    root.innerHTML = `<style>
      *{box-sizing:border-box;font-family:"Malgun Gothic",sans-serif;letter-spacing:-.3px}
      section{text-align:center;color:#f3fffc;padding:32px 16px}
      strong{font-size:12px;color:#79f2cf;letter-spacing:2px}
      h2{font-size:clamp(20px,4vw,30px);margin:17px 0 10px}
      p{color:#c2d2d1;margin:0 0 28px;font-size:15px}
      button{border:0;cursor:pointer;font-weight:700;background:#85f2d3;color:#0c2826;border-radius:9px;padding:12px 20px;font-size:14px}
      button:hover,button:focus-visible{background:#bdffea;outline:2px solid white;outline-offset:2px}
      .item{background:#13272a;color:#f6fffc;font-size:13px;line-height:1.4;width:100%;height:100%;padding:2px;overflow-wrap:anywhere}
      .item:hover,.item:focus-visible{background:#1e4141}
      b{color:#85f2d3;margin-left:8px;white-space:nowrap}
      @container(max-width:155px){span{display:none}b{margin:0;font-size:11px}}
    </style>` + (page ?
      '<section><strong>DOOM GUARD</strong><h2>둠스데이 관련 페이지입니다</h2><p>본문과 댓글에 스포일러가 있을 수 있습니다.</p><button>페이지 전체 보기</button></section>' :
      '<button class="item" aria-label="둠스데이 관련 내용 경고, 이 항목만 보기"><span>둠스데이 관련 내용</span><b>⚠ 보기</b></button>');
    if(reason) {
      host.setAttribute('data-reason',reason);
      root.querySelector('span').textContent=reason;
      root.querySelector('button').setAttribute('aria-label',reason+' · 이 항목만 보기');
    }
    root.querySelector('button').onclick = e => {
      e.preventDefault(); e.stopPropagation(); reveal();
    };
    return host;
  }
  function restore(el) {
    const host = hidden.get(el);
    if (!host) return;
    host.remove();
    hidden.delete(el);
    for (const a of ['data-dg-hide','data-dg-relative','data-dg-replace']) el.removeAttribute(a);
  }
  function hide(el, key, reason) {
    el.removeAttribute('data-dg-check');
    if (opened.get(el) === key || hidden.has(el)) return;
    const replace = el.matches('img,video,iframe,br,picture,embed,object,canvas,svg');
    const host = warning(replace?'dg-standalone':'dg-warning', () => {
      opened.set(el,key);
      restore(el);
    },reason);
    hidden.set(el,host);
    if (replace) {
      el.setAttribute('data-dg-replace','');
      el.before(host);
    } else {
      if (getComputedStyle(el).position === 'static') el.setAttribute('data-dg-relative','');
      el.setAttribute('data-dg-hide','');
      el.append(host);
    }
  }
  function target(el) {
    const yt=el.closest(video);
    if(yt) return yt.closest('ytd-rich-item-renderer')||yt;
    const unit = el.closest(card + ',li,td,th');
    if (unit && unit.textContent.length < 16000 && !unit.querySelector('[role=feed],textarea,[contenteditable=true],[role=textbox]')) return unit;
    const b = el.closest(block);
    if (b && b.textContent.length < 4000 && !b.matches('main,#app,#root')) {
      if (b.matches('h2,h3,h4,a,p,figcaption') && b.parentElement?.matches('div,section') &&
        b.parentElement.textContent.length < 1200 && b.parentElement.querySelectorAll('img,video').length === 1 &&
        b.parentElement.querySelectorAll('h2,h3,h4').length <= 1) return b.parentElement;
      if (!el.matches('img,video,iframe') || b.matches('a,p') || b.querySelectorAll('img,video,iframe').length === 1) return b;
    }
    return el;
  }
  function signature(el) {
    if(subscriptionFeed()) return subscriptionTitle(el);
    const media = el.matches('img,video') ? el : el.querySelector('img,video');
    return [el.textContent,el.getAttribute('href'),media?.getAttribute('src'),media?.getAttribute('alt')].join('|');
  }
  function scan(base) {
    if (!base || !base.isConnected || base.closest(ignore)) return;
    if(subscriptionFeed()){
      const items=new Set(base.querySelectorAll(video));
      const parent=base.closest(video);
      if(parent) items.add(parent);
      for(let el of items){
        while(el.parentElement?.closest(video)) el=el.parentElement.closest(video);
        const title=subscriptionTitle(el);
        if(title && matches(title)) hide(el,title);
        else analysis.inspect(el,settings);
      }
      return;
    }
    const candidates = new Set(), loose = [];
    function inspect(el) {
      if (!(el instanceof HTMLElement) || el === document.body || el === document.documentElement) return;
      if (!settings.solo && el.matches(card) && el.textContent.length < 3000 && matches(el.textContent)) candidates.add(el);
      if (el.matches('a,img,video,iframe,source,[title],[aria-label],[data-src],[data-original],[data-thumb]') &&
        attrs.some(a => matches(el.getAttribute(a)))) candidates.add(target(el.closest('picture,video') || el));
      if (el.matches('p,h1,h2,h3,h4,a,span,button,div,li,td') && el.childElementCount > 0 &&
          el.childElementCount <= 8 && !el.querySelector('div,section,article,li,p') &&
          el.textContent.length < 1000 && matches(el.textContent)) candidates.add(target(el));
    }
    inspect(base);
    const walker = document.createTreeWalker(base,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{
      acceptNode:n => n.nodeType===1 && n.matches(ignore) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    let n;
    while ((n=walker.nextNode())) {
      if (n.nodeType===1) inspect(n);
      else if (matches(n.data)) {
        if (n.parentElement.matches('body,main,#root,#app')) loose.push(n);
        else candidates.add(target(n.parentElement));
      }
    }
    for (const node of loose) {
      const line = document.createElement('div');
      node.replaceWith(line);
      line.append(node);
      candidates.add(line);
    }
    for (const el of candidates) {
      if (!(el instanceof HTMLElement) || el.matches('body,html,main,head,script,style') || el.closest(ignore) ||
          el.querySelector('textarea,[contenteditable=true],[role=textbox]')) continue;
      hide(el,signature(el));
    }
    analysis.inspect(base,settings);
  }
  function refresh(roots) {
    const html = document.documentElement;
    if (!html || !settings) return;
    if (url !== location.href) {
      url = location.href; pageOpen = false; opened = new WeakMap(); roots = null;
    }
    if (!roots || !settings.enabled) {
      analysis.reset();
      for (const el of hidden.keys()) restore(el);
    }
    if (settings.enabled && !pageOpen && relatedPage()) {
      if(!pageWarning) analysis.reset();
      html.setAttribute('data-dg-page','');
      if (!pageWarning?.isConnected) {
        pageWarning = warning('dg-page', () => {pageOpen=true; refresh(null)});
        html.append(pageWarning);
      }
      return;
    }
    if (pageWarning) roots = null;
    html.removeAttribute('data-dg-page');
    pageWarning?.remove(); pageWarning=null;
    if (!settings.enabled || pageOpen || !document.body) return;
    if (!roots) scan(document.body);
    else {
      for (const [el,host] of hidden) {
        if (!el.isConnected || !host.isConnected) {restore(el); if(el.isConnected) roots.add(el)}
      }
      // Inspect only the outermost changed subtrees in a mutation batch.
      const checked=new Set();
      for (const r of roots) {
        if (!r?.isConnected || !document.body.contains(r)) continue;
        let ancestor=r.parentElement;
        while(ancestor && !roots.has(ancestor)) ancestor=ancestor.parentElement;
        if(ancestor && document.body.contains(ancestor)) continue;
        const old = r.closest('[data-dg-hide],[data-dg-replace]');
        if (old) {
          if(checked.has(old)) continue;
          checked.add(old);restore(old);scan(old);
        }
        else scan(r);
      }
    }
  }
  new MutationObserver(records => {
    if (!settings) return;
    const roots = new Set();
    let changed = false;
    for (const m of records) {
      const el = m.target.nodeType===1 ? m.target : m.target.parentElement;
      if (!el || el.closest(ignore)) continue;
      if (m.type==='childList') {
        const nodes = [...m.addedNodes,...m.removedNodes];
        if (nodes.every(n=>n.nodeType===1 && n.matches(own))) continue;
        if ((subscriptionFeed() && el.closest(video)) || el.closest('[data-dg-hide]') || nodes.some(n=>n.nodeType===3)) roots.add(el);
        else for(const n of m.addedNodes) if(n.nodeType===1) roots.add(n);
      } else roots.add(el);
      changed=true;
    }
    if(changed) refresh(roots);
  }).observe(document,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attrs});
  function load() {
    chrome.storage.local.get(defaults, value => {
      settings=value;
      memo.clear();
      words=value.extra.split('\n').map(compact).filter(Boolean);
      opened=new WeakMap(); pageOpen=false; refresh(null);
      document.documentElement?.removeAttribute('data-dg-loading');
    });
  }
  chrome.storage.onChanged.addListener(load);
  addEventListener('popstate',()=>refresh(null));
  if(/(^|\.)youtube\.com$/.test(location.hostname)){
    const route=()=>{if(url!==location.href) refresh(null)};
    window.navigation?.addEventListener('currententrychange',route);
    document.addEventListener('yt-navigate-finish',route);
  }
  addEventListener('pageshow',e=>{if(e.persisted) refresh(null)});
  const first = document.documentElement;
  first?.setAttribute('data-dg-loading','');
  setTimeout(()=>first?.removeAttribute('data-dg-loading'),1000);
  load();
})();


