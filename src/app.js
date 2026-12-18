// broken images: hide them gracefully (kept out of the HTML so a strict Content-Security-Policy can block inline scripts)
function imgFailed(img){
  const p=img.parentNode;if(!p)return;
  if(p.matches('.show,.slide'))p.classList.add('ph');
  else if(p.matches('.pics figure'))p.classList.add('gone');
  else if(p.matches('.ci'))p.classList.add('none');
  else if(p.matches('.mask-grid .show'))p.remove();
  img.remove();
}
document.querySelectorAll('img').forEach(img=>{
  if(img.complete&&img.getAttribute('src')&&!img.naturalWidth)imgFailed(img);
  else img.addEventListener('error',()=>imgFailed(img),{once:true});
});

// mobile menu
const mb=document.querySelector('.menu-btn'),links=document.getElementById('links');
mb.addEventListener('click',()=>{const o=links.classList.toggle('open');mb.setAttribute('aria-expanded',o)});
links.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{links.classList.remove('open');mb.setAttribute('aria-expanded',false);document.querySelectorAll('.dd.open').forEach(d=>{d.classList.remove('open');d.querySelector('.dd-btn').setAttribute('aria-expanded',false)})}));

// Specialty dropdown: click/tap toggles, Escape or outside click closes
document.querySelectorAll('.dd').forEach(dd=>{
  const b=dd.querySelector('.dd-btn');
  const set=o=>{dd.classList.toggle('open',o);b.setAttribute('aria-expanded',o)};
  b.addEventListener('click',e=>{e.stopPropagation();set(!dd.classList.contains('open'))});
  document.addEventListener('click',e=>{if(!dd.contains(e.target))set(false)});
  dd.addEventListener('keydown',e=>{if(e.key==='Escape'){set(false);b.focus()}});
});

// gallery filter
document.querySelectorAll('.filters button').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('.filters button').forEach(x=>x.setAttribute('aria-pressed',x===b));
  const f=b.dataset.f;
  document.querySelectorAll('[data-c]').forEach(t=>t.classList.toggle('hidden',f!=='all'&&t.dataset.c!==f));
}));

// process timeline: once drawn, highlight steps one after another
document.querySelectorAll('.flow').forEach(fl=>{
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const li=[...fl.children];let k=0,started=false;
  new IntersectionObserver((es,o)=>{if(es[0].isIntersecting&&!started){started=true;o.disconnect();
    setTimeout(()=>{fl.classList.add('ready');setInterval(()=>{li.forEach((x,n)=>x.classList.toggle('on',n===k));k=(k+1)%li.length},1400)},2000)}},{threshold:.4}).observe(fl);
});

// count-up numbers (10,000 / 91% / $3.30 / 53′) when they scroll into view
(()=>{
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const els=[...document.querySelectorAll('.stat b,.statband b,.ph-stat b,.badge-hero b')].filter(b=>/\d/.test(b.textContent)&&!/[→A-Za-z]/.test(b.textContent));
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;io.unobserve(e.target);
    const b=e.target,txt=b.dataset.final||b.textContent,m=txt.match(/^(\D*)([\d,]*\.?\d+)(.*)$/);if(!m)return;
    const pre=m[1],raw=m[2],post=m[3],dec=(raw.split('.')[1]||'').length,comma=raw.includes(','),end=parseFloat(raw.replace(/,/g,''));
    const t0=performance.now(),D=1400;b.style.minWidth=b.offsetWidth+'px';
    (function f(now){const p=Math.min(1,(now-t0)/D),v=end*(1-Math.pow(1-p,3));
      let s=v.toFixed(dec);if(comma)s=Number(s).toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec});
      b.textContent=pre+s+post;if(p<1)requestAnimationFrame(f);else b.textContent=txt})(t0);
  }),{threshold:.6});
  els.forEach(b=>{
    // start from zero right away so the final number doesn't flash first
    const m=b.textContent.match(/^(\D*)([\d,]*\.?\d+)(.*)$/);
    if(m){const dec=(m[2].split('.')[1]||'').length;b.style.minWidth=b.offsetWidth+'px';b.dataset.final=b.textContent;b.textContent=m[1]+(0).toFixed(dec)+m[3];}
    io.observe(b);
  });
})();

// generic "animate when visible" hook for .ba, .car-zones, .spec-grid, .materials (CSS does the motion)
(()=>{
  const els=document.querySelectorAll('.ba,.car-zones,.spec-grid,.materials,.related-row,.icon-grid,.svc-grid');
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('seen');io.unobserve(e.target)}}),{threshold:.05});
  els.forEach(el=>io.observe(el));
})();

// PPF diagram: hover / tap / focus a zone, pin or list item -> highlight it and show why it needs film
document.querySelectorAll('.car-zones').forEach(cz=>{
  const stage=cz.querySelector('.car-stage'),tip=cz.querySelector('.zone-tip');if(!stage||!tip)return;
  const show=z=>{
    const li=cz.querySelector(`.zone-list li[data-z="${z}"]`),pin=cz.querySelector(`.pin[data-z="${z}"]`);
    cz.querySelectorAll('.hot').forEach(e=>e.classList.remove('hot'));
    cz.querySelectorAll(`[data-z="${z}"]`).forEach(e=>e.classList.add('hot'));cz.classList.add('focus');
    tip.querySelector('b').textContent=li.querySelector('b').textContent;
    tip.querySelector('span').textContent=li.dataset.why;
    const r=pin.getBoundingClientRect(),s=stage.getBoundingClientRect();
    const x=Math.min(Math.max(r.left+r.width/2-s.left,150),s.width-150);
    tip.style.left=x+'px';tip.style.top=(r.top-s.top)+'px';tip.hidden=false;
  };
  const hide=()=>{tip.hidden=true;cz.classList.remove('focus');cz.querySelectorAll('.hot').forEach(e=>e.classList.remove('hot'))};
  cz.querySelectorAll('[data-z]').forEach(el=>{
    el.addEventListener('mouseenter',()=>show(el.dataset.z));
    el.addEventListener('focus',()=>show(el.dataset.z));
    el.addEventListener('click',e=>{e.stopPropagation();show(el.dataset.z)});
  });
  cz.addEventListener('mouseleave',hide);
  document.addEventListener('click',e=>{if(!cz.contains(e.target))hide()});
});

// price table tabs (single / double sided)
document.querySelectorAll('.price-tabs').forEach(tabs=>{
  const tables=tabs.parentNode.querySelectorAll('table.price');
  tabs.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{
    tabs.querySelectorAll('button').forEach(x=>x.setAttribute('aria-selected',x===b));
    tables.forEach(t=>t.hidden=t.dataset.t!==b.dataset.t);
  }));
});

// hero slider: autoplay, dots, arrows, swipe; pauses on hover/focus and when the tab is hidden
function initSlider(sl){
  const slides=[...sl.querySelectorAll('.slide')],dots=sl.querySelector('.sl-dots'),bar=sl.querySelector('.sl-bar i');
  if(slides.length<2)return slides[0]?.classList.add('on');
  const DUR=5500,still=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let i=0,t0=0,left=DUR,paused=still,raf;
  slides.forEach((s,n)=>{
    const b=document.createElement('button');
    b.setAttribute('aria-label','Show project '+(n+1)+': '+(s.querySelector('.cap')?.lastChild.textContent||''));
    b.addEventListener('click',()=>go(n));dots.appendChild(b);
  });
  function go(n){
    slides[i].classList.remove('on');
    i=(n+slides.length)%slides.length;
    slides[i].classList.add('on');
    const im=slides[i].querySelector('img');if(im&&im.loading==='lazy')im.loading='eager';
    [...dots.children].forEach((d,k)=>d.setAttribute('aria-current',k===i));
    left=DUR;t0=performance.now();
  }
  function tick(now){
    if(!sl.isConnected)return; // block was redrawn by the visual editor
    if(!paused){const p=1-Math.max(0,left-(now-t0))/DUR;if(bar)bar.style.width=(p*100)+'%';if(p>=1)go(i+1);}
    raf=requestAnimationFrame(tick);
  }
  function pause(){if(paused)return;paused=true;left=Math.max(0,left-(performance.now()-t0))}
  function resume(){if(still||!paused)return;paused=false;t0=performance.now()}
  sl.querySelector('.sl-prev').addEventListener('click',()=>go(i-1));
  sl.querySelector('.sl-next').addEventListener('click',()=>go(i+1));
  sl.addEventListener('mouseenter',pause);sl.addEventListener('mouseleave',resume);
  sl.addEventListener('focusin',pause);sl.addEventListener('focusout',resume);
  document.addEventListener('visibilitychange',()=>document.hidden?pause():resume());
  new IntersectionObserver(es=>es[es.length-1].isIntersecting?resume():pause(),{threshold:.25}).observe(sl); // several sliders on a page: only the ones in view move
  sl.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')go(i-1);if(e.key==='ArrowRight')go(i+1)});
  let x0=null;
  sl.addEventListener('pointerdown',e=>{x0=e.clientX});
  sl.addEventListener('pointerup',e=>{if(x0!==null&&Math.abs(e.clientX-x0)>40){go(e.clientX<x0?i+1:i-1);sl.dataset.swiped=1}x0=null});
  sl.addEventListener('click',e=>{if(sl.dataset.swiped){e.preventDefault();e.stopImmediatePropagation();delete sl.dataset.swiped}},true);
  go(0);raf=requestAnimationFrame(tick);
}
document.querySelectorAll('.slider').forEach(initSlider);
// the visual editor (/admin/edit/) redraws a block and calls this to start its slider again
window.xtInit=root=>root.querySelectorAll('.slider').forEach(initSlider);

// work lightbox (without JS the link just opens the photo)
const lb=document.getElementById('lb');
if(lb){
  const li=lb.querySelector('img'),lc=lb.querySelector('.lb-cap');
  document.querySelectorAll('a.show').forEach(a=>a.addEventListener('click',e=>{
    e.preventDefault();
    const im=a.querySelector('img');
    li.src=a.href;li.alt=im?im.alt:'';
    const cap=a.querySelector('.cap'),kind=cap?.querySelector('small')?.textContent||'';
    lc.textContent=cap?cap.textContent.replace(kind,'').trim()+(kind?' — '+kind:''):'';
    lb.showModal();
  }));
  lb.querySelector('.lb-x').addEventListener('click',()=>lb.close());
  lb.addEventListener('click',e=>{if(e.target===lb)lb.close()});
}

// reveal on scroll
const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12});
document.querySelectorAll('.reveal').forEach(el=>io.observe(el));

// quote form: with a Web3Forms key (data-key, set in the admin) it emails info@xtremesign.ca directly;
// without one it opens the visitor's email app with everything filled in
document.getElementById('qf')?.addEventListener('submit',async e=>{
  e.preventDefault();
  const f=e.target,d=new FormData(f),ok=document.getElementById('ok'),err=document.getElementById('qf-err'),btn=f.querySelector('button[type=submit]');
  if(!f.n.value||!f.e.value||!f.e.checkValidity()){(f.querySelector(':invalid')||f.n).focus();return}
  const other=(d.get('other')||'').trim();
  const svcs=d.getAll('svc').map(s=>s==='Other'&&other?'Other: '+other:s).join(', ')||'—';
  const subject='Quote request — '+d.get('name')+(d.get('company')?' ('+d.get('company')+')':'');
  const body=`Name: ${d.get('name')}\nCompany: ${d.get('company')||'—'}\nEmail: ${d.get('email')}\nPhone: ${d.get('phone')||'—'}\nServices: ${svcs}\n\n${d.get('details')||''}`;
  const mail=()=>{location.href='mailto:info@xtremesign.ca?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body)};
  if(!f.dataset.key){mail();ok.style.display='block';return}
  err.hidden=true;btn.disabled=true;const label=btn.textContent;btn.textContent='Sending…';
  try{
    const r=await fetch('https://api.web3forms.com/submit',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},
      body:JSON.stringify({access_key:f.dataset.key,subject,from_name:'xtremesign.ca quote form',botcheck:f.botcheck.checked,
        Name:d.get('name'),Company:d.get('company')||'—',email:d.get('email'),Phone:d.get('phone')||'—',Services:svcs,'Project details':d.get('details')||'—'})});
    const j=await r.json().catch(()=>({}));
    if(!r.ok||!j.success)throw new Error(j.message||r.status);
    if(window.gtag)gtag('event','generate_lead'); // Google Analytics (only after Accept): a quote request was sent
    f.querySelectorAll('input,textarea').forEach(i=>{if(i.type==='checkbox')i.checked=false;else i.value=''});
    document.getElementById('other-f').hidden=true;ok.style.display='block';ok.scrollIntoView({block:'nearest',behavior:'smooth'});
  }catch(x){err.hidden=false}
  finally{btn.disabled=false;btn.textContent=label}
});
const yr=document.getElementById('yr');if(yr)yr.textContent=new Date().getFullYear();

// "Other" chip shows a text field for anything not in the list
(()=>{const cb=document.getElementById('svc-other'),f=document.getElementById('other-f');if(!cb||!f)return;
  const sync=()=>{f.hidden=!cb.checked;if(cb.checked)f.querySelector('input').focus()};cb.addEventListener('change',sync)})();

// preselect a service in the quote form from ?s=
try{const want=new URLSearchParams(location.search).get('s');
if(want){document.querySelectorAll('.chips input').forEach(i=>{if(i.value===want)i.checked=true})}
const of=document.getElementById('other-f'),oc=document.getElementById('svc-other');
if(of&&oc&&oc.checked){of.hidden=false;const o=new URLSearchParams(location.search).get('o');if(o)of.querySelector('input').value=o}}catch(e){}

// before/after drag slider: drag anywhere on the photo, arrow keys on the handle, tabs swap the view
document.querySelectorAll('.cmp-block').forEach(bl=>{
  const c=bl.querySelector('.cmp'),line=c.querySelector('.cmp-line'),ia=c.querySelector('.cmp-a'),ib=c.querySelector('.cmp-b');
  let pos=50,drag=false,anim=0;
  const set=p=>{pos=Math.max(0,Math.min(100,p));c.style.setProperty('--pos',pos+'%');line.setAttribute('aria-valuenow',Math.round(pos));
    c.classList.toggle('hide-b',pos<16);c.classList.toggle('hide-a',pos>84)};
  const at=e=>{const r=c.getBoundingClientRect();set((e.clientX-r.left)/r.width*100)};
  c.addEventListener('pointerdown',e=>{cancelAnimationFrame(anim);drag=true;c.classList.add('dragging');c.setPointerCapture(e.pointerId);if(e.pointerType==='mouse')at(e)});
  c.addEventListener('pointermove',e=>{if(drag)at(e)});
  ['pointerup','pointercancel'].forEach(t=>c.addEventListener(t,()=>{drag=false;c.classList.remove('dragging')}));
  line.addEventListener('keydown',e=>{const k={ArrowLeft:-5,ArrowDown:-5,ArrowRight:5,ArrowUp:5,Home:-100,End:100}[e.key];
    if(k!==undefined){e.preventDefault();cancelAnimationFrame(anim);set(pos+k)}});
  // one gentle sweep the first time it scrolls into view, so people see it moves
  const sweep=()=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;const t0=performance.now(),D=2200;
    const step=t=>{const k=Math.min(1,(t-t0)/D);set(50+Math.sin(k*Math.PI*2)*30*(1-k*.4));if(k<1)anim=requestAnimationFrame(step);else set(50)};anim=requestAnimationFrame(step)};
  new IntersectionObserver((es,o)=>{if(es[0].isIntersecting){o.disconnect();setTimeout(sweep,500)}},{threshold:.6}).observe(c);
  const tabs=bl.querySelectorAll('.cmp-tabs button');
  tabs.forEach(b=>b.addEventListener('click',()=>{
    if(b.getAttribute('aria-pressed')==='true')return;
    tabs.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
    const na=new Image(),nb=new Image();let n=0;c.classList.add('fading');
    const done=()=>{if(++n<2)return;ia.src=na.src;ib.src=nb.src;ia.alt=b.dataset.altA;ib.alt=b.dataset.altB;c.classList.remove('fading')};
    na.onload=na.onerror=nb.onload=nb.onerror=done;na.src=b.dataset.a;nb.src=b.dataset.b;
  }));
});

// Site editor "split" background: top half takes the colour of the block above, bottom half the block below,
// so an in-between block (like the moving band) sits on the seam.
function xtBlend(){
  const bg=el=>{for(let n=el;n&&n.nodeType===1;n=n.parentElement){const c=getComputedStyle(n).backgroundColor;if(c&&c!=='transparent'&&!/rgba\(.*,\s*0\)$/.test(c))return c}return getComputedStyle(document.body).backgroundColor};
  document.querySelectorAll('.xb-split').forEach(el=>{
    const p=el.previousElementSibling,n=el.nextElementSibling;
    el.style.background='linear-gradient('+(p?bg(p):bg(el.parentElement))+' 50%,'+(n?bg(n):bg(el.parentElement))+' 50%)';
  });
  // the moving band's own space: each half looks like the neighbouring block (its colour, or see-through if it has none)
  const own=el=>{if(!el)return 'transparent';const c=getComputedStyle(el).backgroundColor;return c&&c!=='transparent'&&!/rgba\(.*,\s*0\)$/.test(c)?c:'transparent'};
  document.querySelectorAll('.marquee-bridge:not(.xb-split):not(.xb-bg)').forEach(el=>{
    el.style.background='linear-gradient('+own(el.previousElementSibling)+' 50%,'+own(el.nextElementSibling)+' 50%)';
  });
}
xtBlend();window.xtBlend=xtBlend;

// Statistics: Google Analytics loads only after the visitor clicks Accept on the cookie notice.
// The choice is kept in this browser (localStorage); "Cookie settings" in the footer asks again.
(()=>{
  const box=document.getElementById('cookie');if(!box)return;
  const id=box.dataset.ga,KEY='xt-consent';
  const start=()=>{
    if(window.gtag||!/^G-[A-Z0-9]+$/.test(id))return;
    window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};
    gtag('js',new Date());gtag('config',id);
    const s=document.createElement('script');s.async=true;s.src='https://www.googletagmanager.com/gtag/js?id='+id;document.head.appendChild(s);
  };
  const choice=localStorage.getItem(KEY);
  if(choice==='yes')start();else if(!choice)box.hidden=false;
  box.addEventListener('click',e=>{const b=e.target.closest('[data-consent]');if(!b)return;localStorage.setItem(KEY,b.dataset.consent);box.hidden=true;if(b.dataset.consent==='yes')start();else if(window.gtag)location.reload()});
  document.querySelectorAll('.cookie-open').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();box.hidden=false}));
})();

// a top bar that stays on screen: the menu bar sits right under it
(()=>{const tb=document.querySelector('.topbar.xb-sticky');if(!tb)return;const set=()=>document.documentElement.style.setProperty('--tb-h',tb.offsetHeight+'px');set();addEventListener('resize',set)})();

// cards marked "Under construction" in the site editor: their links are switched off
if(!document.documentElement.classList.contains('xt-editing'))document.querySelectorAll('[data-xli].xt-uc').forEach(c=>{
  [c,...c.querySelectorAll('a[href]')].forEach(a=>{if(a.tagName==='A'){a.removeAttribute('href');a.setAttribute('aria-disabled','true')}});
});
