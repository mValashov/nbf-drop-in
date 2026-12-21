/* Archivizer · Drop In Lounge configurator for the NBF product page.
   Two lines on the page:
     <div data-archivizer="dropin-lounge" data-preset="seating-area-2" data-fabric="chestnut"></div>
     <script src="https://…/embed/nbf.js" async></script>
   The widget lives in a Shadow DOM. Everything on it comes from one state, {preset, cfg, fabric}: the view, name,
   sizes, SKU, price, the Share link and the cart lines. It never touches the cart itself: it fires
   archivizer:add-to-cart with the lines and waits for archivizer:cart-result from the site's adapter.
   Optional attributes on the div: data-ab="50" (per cent of visitors who get the configurator; the rest keep the
   page as it is), data-data (another collection file). On the script: data-staging-src (the build that
   ?archivizer=staging loads instead). */
(function(){
 'use strict';
 const script=document.currentScript;
 if(!script)return;
 const params=new URLSearchParams(location.search);
 // Staging: the same two lines load a test build, without touching the NBF page.
 if(params.get('archivizer')==='staging'&&script.dataset.stagingSrc&&!window.__archivizerStaging){
  window.__archivizerStaging=true;const s=document.createElement('script');s.src=script.dataset.stagingSrc;s.async=true;document.head.append(s);return;
 }
 if(window.ArchivizerEmbed)return;
 const BASE=new URL('../',script.src);
 const CLIENT=new URL('assets/clients/nbf/',BASE);
 const LETTER={armless:'A',corner:'C',backless:'B'},KIND={A:'armless',C:'corner',B:'backless'};
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const copy=v=>JSON.parse(JSON.stringify(v));

 function loadScript(src){return new Promise((ok,fail)=>{const s=document.createElement('script');s.src=src;s.async=true;s.onload=ok;s.onerror=fail;document.head.append(s);});}
 let model=null;
 const needModel=()=>model||=(window.ArchivizerModular?Promise.resolve():loadScript(new URL('modular-model.js?v=2',BASE).href)).then(()=>window.ArchivizerModular);
 const dataFiles=new Map();
 const needData=url=>{if(!dataFiles.has(url))dataFiles.set(url,fetch(url).then(r=>{if(!r.ok)throw new Error(r.status);return r.json();}));return dataFiles.get(url);};
 let viewerModule=null;
 const needViewer=()=>viewerModule||=import(new URL('embed/dropin-viewer.mjs?v=16',BASE).href);

 // Analytics: every event goes to the page's dataLayer (GA4 / GTM) with the visitor's A/B group; no personal data.
 function track(name,data){(window.dataLayer=window.dataLayer||[]).push({event:name,archivizer_collection:'drop-in-lounge',...data});}
 // A/B: the visitor keeps a group for 90 days; ?archivizer_ab=configurator|control forces one for checking.
 function abGroup(el){
  const share=Number(el.dataset.ab);if(!(share>=0&&share<=100)||el.dataset.ab==null||el.dataset.ab==='')return 'off';
  const forced=params.get('archivizer_ab');if(forced==='configurator'||forced==='control')return forced;
  const name='archivizer_ab_dropin',saved=document.cookie.split('; ').find(c=>c.startsWith(name+'='))?.split('=')[1];
  if(saved==='configurator'||saved==='control')return saved;
  const group=Math.random()*100<share?'configurator':'control';
  document.cookie=name+'='+group+'; max-age='+90*86400+'; path=/; SameSite=Lax';return group;
 }

 // The Share code of a custom sofa: the row, then each wing, one letter a section (A armless, C corner,
 // B backless) and a digit for its own quarter turns: c:AAAC.R:AB.
 const sectionCode=s=>LETTER[s.kind]+(s.turn?String(s.turn/90):'');
 const code=cfg=>'c:'+cfg.row.map(sectionCode).join('')+(cfg.wings.left.length?'.L:'+cfg.wings.left.map(sectionCode).join(''):'')+(cfg.wings.right.length?'.R:'+cfg.wings.right.map(sectionCode).join(''):'');
 function parseCode(text,M,id){
  const m=/^c:((?:[ACB][1-3]?)+)(?:\.L:((?:[ACB][1-3]?)+))?(?:\.R:((?:[ACB][1-3]?)+))?$/.exec(text||'');if(!m)return null;
  const list=s=>(s||'').match(/[ACB][1-3]?/g)?.map(t=>({id:id(),kind:KIND[t[0]],...(t[1]?{turn:Number(t[1])*90}:{})}))||[];
  const cfg=M.normalize({row:list(m[1]),wings:{left:list(m[2]),right:list(m[3])}});
  return M.check(cfg)?null:cfg;
 }
 const sameShape=(a,b)=>Boolean(a&&b)&&code(a)===code(b);

 const STYLE=`
:host{all:initial;display:block;container-type:inline-size;font-family:var(--archivizer-font,inherit);color:var(--archivizer-ink,#221c18);
 --accent:var(--archivizer-accent,#2b211c);--line:#e4ddd3;--soft:#f6f2ec;--muted:#6f655c;--radius:12px;font-size:15px;line-height:1.4}
*{box-sizing:border-box}
button{font:inherit;color:inherit;cursor:pointer}
.ad{display:grid;gap:28px;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);align-items:start}
@container (max-width:760px){.ad{grid-template-columns:1fr;gap:18px}}
.gallery{position:relative;border:1px solid var(--line);border-radius:var(--radius);background:#fff;overflow:hidden}
.stage{position:relative;aspect-ratio:4/3;overflow:hidden}
@container (max-width:560px){.stage{aspect-ratio:1/1}}
.three,.planview{position:absolute;inset:0;touch-action:none}
.three-canvas{width:100%;height:100%;display:block;cursor:grab}
.three-canvas:active{cursor:grabbing}
.ov{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.dim{position:absolute;left:0;top:0;background:#fff;border:1px solid #ecd3c3;color:#9a4422;font-size:12px;font-weight:600;padding:2px 8px;border-radius:999px;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,.08)}
.plus3d{position:absolute;left:0;top:0;pointer-events:auto;width:40px;height:40px;border-radius:50%;border:2px solid var(--accent);background:#fff;color:var(--accent);font-size:24px;font-weight:500;line-height:1;box-shadow:0 3px 10px rgba(0,0,0,.22);touch-action:manipulation}
.plus3d::before{content:'';position:absolute;inset:-8px;border-radius:50%}
.ov .plus3d{opacity:0;pointer-events:none;transition:opacity .18s}
.ov.show-plus .plus3d{opacity:1;pointer-events:auto}
.planview .slot,.planview .seamdot{opacity:0;pointer-events:none;transition:opacity .18s}
.planview.show-plus .slot,.planview.show-plus .seamdot{opacity:1;pointer-events:auto}
.plus3d:hover,.plus3d:focus-visible{background:var(--accent);color:#fff}
.planview svg{width:100%;height:100%;display:block}
.planview .dt{font-size:13px}
.planview .tbl{fill:#f1efea;stroke:#9c958c;stroke-width:1.2}
.planview .dl{stroke:#b0532c;stroke-width:1.2;fill:none}
.planview .dt{fill:#9a4422;font:600 13px system-ui,sans-serif}
.gbar{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;padding:10px 10px 0;position:relative;z-index:3}
.views{display:flex;gap:0;border:1px solid var(--line);border-radius:999px;background:#fff;padding:3px}
.views button{border:0;background:none;border-radius:999px;padding:7px 14px;font-size:13px;min-height:34px}
.views button[aria-pressed=true]{background:var(--accent);color:#fff}
.views button:disabled{opacity:.45;cursor:not-allowed}
.gtools{display:flex;gap:6px}
.gtools .ic{display:none}
@container (max-width:420px){.views button{padding:7px 11px}.gtools button{padding:7px 10px}.gtools .tx{display:none}.gtools .ic{display:inline}}
.gtools button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:7px 13px;font-size:13px;min-height:36px}
.gtools button[aria-pressed=true]{border-color:#d8b39d;color:#9a4422;background:#fbf3ee}
.gtools .render{background:var(--accent);border-color:var(--accent);color:#fff}
.rend{position:absolute;inset:0;z-index:6;background:rgba(251,249,246,.96);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:18px}
.rend[hidden]{display:none}
.rend .bar{width:min(320px,70%);height:6px;border-radius:999px;background:#eee6dc;overflow:hidden}
.rend .bar i{display:block;height:100%;width:0;background:var(--accent);transition:width .12s linear}
.rend img{max-width:100%;max-height:calc(100% - 56px);border-radius:8px;box-shadow:0 8px 30px rgba(0,0,0,.15)}
.rend .row{display:flex;gap:8px}
.rend a,.rend button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:7px 14px;font-size:13px;color:inherit;text-decoration:none}
.caprow{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px 12px}
.reset{flex:none;border:1px solid var(--line);background:#fff;border-radius:999px;padding:6px 12px;font-size:12px;min-height:32px}
.reset[hidden]{display:none}
.cap{margin:0;color:var(--muted);font-size:12.5px;min-height:1.4em}
.selbar{display:flex;align-items:center;gap:8px;padding:8px 12px;border-top:1px solid var(--line);background:#fbf6f1;overflow-x:auto;scrollbar-width:none}
.selbar[hidden]{display:none}
.selbar img{width:44px;height:33px;object-fit:contain;flex:none}
.selbar b{font-size:12.5px;white-space:nowrap;margin-right:2px}
.selbar .pill{white-space:nowrap;flex:none;min-height:34px}
.selbar .arrow{width:34px;padding:0;font-size:20px;line-height:1}
.selbar .go{background:var(--accent);border-color:var(--accent);color:#fff}
.hint3d{position:absolute;left:0;top:0;z-index:4;background:rgba(36,28,24,.92);color:#fff;font-size:12px;padding:6px 10px;border-radius:8px;pointer-events:none;white-space:nowrap;box-shadow:0 4px 14px rgba(0,0,0,.2)}
.hint3d[hidden]{display:none}
.seltag{position:absolute;left:0;top:0;background:var(--accent);color:#fff;font-size:12px;font-weight:600;padding:4px 10px;border-radius:999px;pointer-events:none;white-space:nowrap;box-shadow:0 3px 10px rgba(0,0,0,.2)}
.seltag[hidden]{display:none}
.bubble{position:absolute;left:0;top:0;pointer-events:none;opacity:0;width:30px;height:30px;border-radius:50%;border:2px solid #fff;background:var(--accent);color:#fff;font-size:19px;font-weight:500;line-height:1;padding:0;box-shadow:0 2px 8px rgba(0,0,0,.25);touch-action:manipulation;transition:transform .12s}
@media (pointer:coarse){.bubble{width:34px;height:34px;font-size:22px}}
.bubble::before{content:'';position:absolute;inset:-8px;border-radius:50%}
.bubble:hover,.bubble[data-state=hot]{box-shadow:0 0 0 5px rgba(176,83,44,.28),0 2px 8px rgba(0,0,0,.25)}
.bubble[data-state=no]{background:#3f7fe0}

.tray{display:flex;align-items:center;gap:8px;padding:8px 12px;border-top:1px solid var(--line);background:#fff;overflow-x:auto;scrollbar-width:none}
.tray[hidden]{display:none}
.tray .lead{font-size:12.5px;color:var(--muted);white-space:nowrap;margin-right:2px}
.chip{flex:none;display:flex;align-items:center;gap:8px;border:1px solid var(--line);background:#fff;border-radius:12px;padding:4px 12px 4px 4px;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;min-height:46px}
.chip img{width:48px;height:36px;object-fit:contain;pointer-events:none}
.gallery{container:gal/inline-size}
@container gal (max-width:640px){.tray .lead{display:none}}
@container gal (max-width:470px){.tray{gap:6px}.chip{flex:1 1 0;min-width:0;flex-direction:column;align-items:center;gap:0;padding:4px 4px 6px;text-align:center}.chip b{font-size:11.5px;white-space:normal;line-height:1.2}.chip small{font-size:11px}}
.chip b{display:block;font-size:12.5px;font-weight:600;white-space:nowrap}
.chip small{font-size:12px;color:var(--muted)}
.chip:hover{border-color:#b9ab9c;box-shadow:0 2px 8px rgba(0,0,0,.07)}
.chip.no{border-color:#9dbcf0;background:#eef4ff;cursor:not-allowed}
.chip.no img{opacity:.55;filter:saturate(.3)}
.chip.no b,.chip.no small{color:#3d6fc4}
.chip.dragging{opacity:.4}
.chip[data-on]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent) inset}
.dragchip{position:fixed;left:0;top:0;z-index:50;pointer-events:none;display:flex;align-items:center;gap:6px;background:#fff;border:1px solid var(--accent);border-radius:12px;padding:4px 10px 4px 4px;box-shadow:0 10px 30px rgba(0,0,0,.22);font-size:12.5px;font-weight:600;transition:opacity .12s}
.dragchip[hidden]{display:none}
.dragchip img{width:48px;height:36px;object-fit:contain}
.dragchip.snapped{opacity:.35}
.buildbar .tools{display:flex;gap:6px;flex:none}
.planview .slot.ok .pc,.planview .seamdot.ok circle:last-of-type{stroke:var(--accent);fill:#fbeee6}
.planview .slot.no .pc,.planview .seamdot.no circle:last-of-type{stroke:#3f7fe0;fill:#eaf1ff}
.planview .slot.no path,.planview .seamdot.no path{stroke:#3f7fe0}
.planview .slot.hot .pc,.planview .seamdot.hot circle:last-of-type{fill:var(--accent)}
.planview .slot.hot path,.planview .seamdot.hot path{stroke:#fff}
.planview.dragging .slot,.planview.dragging .seamdot{opacity:1;pointer-events:none}
.buildbar{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 12px;border-top:1px solid var(--line);background:#fbf6f1;font-size:12.5px;color:var(--muted)}
.buildbar[hidden]{display:none}
.loading{position:absolute;inset:auto 0 46%;text-align:center;color:var(--muted);font-size:13px}
.eyebrow{font-size:11.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin:0 0 4px}
h2{font-family:var(--archivizer-heading,Georgia,serif);font-weight:400;font-size:clamp(26px,4cqi,36px);line-height:1.1;margin:0 0 12px}
.price-row{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 18px;margin-bottom:18px}
.price{font-size:28px;font-weight:600}
.meta{color:var(--muted);font-size:13px}
.demo{display:inline-block;font-size:11px;color:#9a5a2a;border:1px solid #ecd6c2;border-radius:999px;padding:1px 8px;margin-left:4px}
.label{font-size:14px;margin:0 0 10px}.label b{font-weight:600}
.mat{display:inline-flex;border:1px solid var(--line);border-radius:999px;padding:3px;margin:0 0 12px;background:#fff}
.mat button{border:0;background:none;border-radius:999px;padding:7px 16px;font-size:13px;min-height:34px}
.mat button[aria-checked=true]{background:var(--accent);color:#fff}
.swatches{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:22px}
.swatch{width:42px;height:42px;border-radius:50%;border:2px solid transparent;padding:3px;background:none}
.swatch span{display:block;width:100%;height:100%;border-radius:50%;box-shadow:inset 0 0 0 1px rgba(0,0,0,.12)}
.swatch[aria-checked=true]{border-color:var(--accent)}
.sizes{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:12px}
@container (max-width:520px){.sizes{grid-template-columns:repeat(2,minmax(0,1fr))}}
.size{display:flex;flex-direction:column;text-align:left;border:1px solid var(--line);border-radius:10px;background:#fff;padding:8px 10px 10px;min-width:0}
.size img{width:100%;aspect-ratio:178/106;object-fit:contain;margin-bottom:6px}
.size .n{font-weight:600;font-size:13px}
.size .d{display:flex;justify-content:space-between;gap:6px;font-size:12px;color:var(--muted)}
.size .d b{color:var(--ink,#221c18);font-weight:600}
.size[aria-checked=true]{border:2px solid var(--accent);padding:7px 9px 9px}
.size.na{opacity:.45}
:focus-visible{outline:2px solid #3b6fd8;outline-offset:2px}
.build-link{display:inline-flex;align-items:center;gap:8px;border:1px solid var(--accent);background:#fff;border-radius:999px;padding:10px 18px;font-weight:600;margin-bottom:18px;min-height:44px}
.build-link::before{content:'+';font-size:18px;line-height:1}
.build-link:disabled{border-color:var(--line);color:var(--muted);cursor:default;font-weight:400}
.build-link:disabled::before{content:none}
.build{border:1px solid var(--line);border-radius:var(--radius);background:var(--soft);padding:14px;margin-bottom:20px}
.build-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px}
.build-head b{font-weight:600}
.build-head .tools{display:flex;gap:6px}
.pill{border:1px solid var(--line);background:#fff;border-radius:999px;padding:5px 12px;font-size:12.5px}
.pill:disabled{opacity:.45;cursor:not-allowed}
.sub{font-size:12.5px;color:var(--muted);margin:0 0 8px}
.pieces{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:10px}
.piece{position:relative;display:flex;flex-direction:column;gap:1px;text-align:left;background:#fff;border:1px solid var(--line);border-radius:10px;padding:6px 8px 8px;min-width:0}
.piece img{width:100%;aspect-ratio:4/3;object-fit:contain;margin-bottom:2px}
.piece b{font-size:13px;font-weight:600}
.piece small{font-size:11.5px;color:var(--muted);line-height:1.3}
@container (max-width:420px){.piece small{display:none}.piece b{font-size:12.5px}.build-head{flex-wrap:wrap}}
.piece .pp{display:flex;justify-content:space-between;font-size:12px;margin-top:3px}
.piece .pp em{font-style:normal;font-weight:600}
.piece:hover:not(:disabled){border-color:#b9ab9c;box-shadow:0 2px 8px rgba(0,0,0,.06)}
.piece:disabled{opacity:.38;cursor:not-allowed}
.piece .add{position:absolute;top:6px;right:6px;width:22px;height:22px;border-radius:50%;background:var(--accent);color:#fff;display:grid;place-items:center;font-size:15px;line-height:1}
.sel{display:flex;gap:10px;align-items:center;background:#fff;border:1px solid #e3c4b0;border-radius:10px;padding:8px 10px;margin-bottom:8px}
.sel img{width:64px;height:48px;object-fit:contain;flex:none}
.sel b{display:block;font-size:13px}.sel small{color:var(--muted);font-size:12px}
.chooser{position:absolute;z-index:7;width:min(330px,calc(100% - 16px));background:#fff;border:1px solid var(--line);border-radius:12px;box-shadow:0 14px 34px rgba(0,0,0,.2);padding:10px}
.chooser[hidden]{display:none}
.chooser p{margin:0 0 8px;font-size:13px;font-weight:600;display:flex;justify-content:space-between;align-items:center}
.chooser p button{border:0;background:none;font-size:18px;line-height:1;color:var(--muted);padding:0 4px}
.chooser .pieces{margin:0}
.plus3d.seam{width:32px;height:32px;font-size:20px}
.plus3d.seam::before{inset:-7px}
@media (pointer:coarse){.plus3d{width:44px;height:44px}.plus3d.seam{width:36px;height:36px}}
.seamdot circle{fill:#fff;stroke:var(--accent);stroke-width:1.6}
.seamdot path{stroke:var(--accent);stroke-width:1.8}
.seamdot{cursor:pointer}.seamdot:hover circle{fill:#f6efe6}
.tile rect{fill:#e9e3da;stroke:#8f8478;stroke-width:1.2}
.tile.fixed{cursor:default}.tile.fixed:hover rect:first-child{fill:#e9e3da}
.tile .back{fill:#7d7064;stroke:none}
.tile{cursor:pointer}.tile:hover rect:first-child{fill:#ddd4c8}
.tile.picked rect:first-child{fill:#f3d9c4;stroke:var(--accent);stroke-width:2}
.slot rect{fill:#fff;stroke:#b5aa9d;stroke-dasharray:4 3;stroke-width:1.2}
.slot path{stroke:var(--accent);stroke-width:1.8}
.slot .pc{fill:#fff;stroke:var(--accent);stroke-width:1.6;stroke-dasharray:none}
.slot{cursor:pointer}.slot:hover rect{fill:#f6efe6}
.actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;min-height:30px}
.hint{color:var(--muted);font-size:12.5px;align-self:center}
.summary{margin-top:10px;font-size:13px}
.notice{min-height:1.4em;font-size:13px;color:#9a3b1c;margin:6px 0 0}
.buy{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2fr);gap:10px;position:relative}
@container (max-width:760px){.buy{position:sticky;bottom:0;z-index:5;background:#fff;padding:10px 0;box-shadow:0 -10px 14px -12px rgba(0,0,0,.25)}}
.share,.cart{border-radius:10px;padding:15px 12px;font-size:15px;font-weight:600}
.share{border:1px solid var(--line);background:#fff}
.cart{border:0;background:var(--accent);color:#fff}
.cart[aria-busy=true]{opacity:.7;cursor:progress}
.menu{position:absolute;left:0;bottom:calc(100% + 6px);background:#fff;border:1px solid var(--line);border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.12);padding:6px;display:grid;min-width:190px;z-index:6}
.menu[hidden]{display:none}
.menu button{border:0;background:none;text-align:left;padding:9px 10px;border-radius:7px}
.menu button:hover{background:var(--soft)}
.toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#221c18;color:#fff;border-radius:999px;padding:9px 16px;font-size:13px;z-index:10;opacity:0;transition:opacity .2s;pointer-events:none}
.toast.on{opacity:1}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
`;

 class DropIn{
  constructor(el,data,M,group){
   this.el=el;this.data=data;this.M=M;this.group=group;this.seq=0;
   this.modules=data.modules;this.prices=Object.fromEntries(Object.entries(data.modules).map(([k,v])=>[k,v.price]));
   this.fabrics=data.fabrics;this.presets=data.presets;
   this.presetCfg=new Map(this.presets.filter(p=>p.cfg).map(p=>[p.key,this.withIds(p.cfg)]));
   this.thumbs={};this.history=[];this.building=false;this.pick=null;this.view='3d';this.dimsOn=false;this.brush='armless';this.pending=null;this.heightIn=null;this.viewer=null;this.webgl=null;this.cart={state:'idle'};
   const fabric=params.get('fabric')||el.dataset.fabric||data.defaultFabric;
   this.state={preset:null,cfg:null,fabric:this.fabrics.some(f=>f.key===fabric)?fabric:data.defaultFabric};
   // The link wins over the page's own preset; an unknown or broken code falls back to the default without a word.
   const asked=params.get('dropin')||el.dataset.preset||data.defaultPreset;
   const custom=asked?.startsWith('c:')?parseCode(asked,M,()=>this.id()):null;
   if(custom)this.setCustom(custom);else this.state.preset=this.presets.some(p=>p.key===asked)?asked:data.defaultPreset;
   this.root=el.attachShadow({mode:'open'});
   this.root.innerHTML='<style>'+STYLE+'</style><div class="ad"><section class="gallery" aria-label="Product view"><div class="gbar"><div class="views" role="group" aria-label="View"></div><div class="gtools"></div></div><div class="stage"><div class="three"></div><div class="planview" hidden></div><p class="loading" hidden>Loading 3D…</p><div class="rend" hidden></div></div><div class="chooser" role="dialog" aria-label="Choose a piece" hidden></div><div class="tray" hidden></div><div class="selbar" hidden></div><div class="buildbar" hidden></div><div class="dragchip" hidden></div><div class="caprow"><p class="cap"></p><button type="button" class="reset" data-key="reset-view" hidden>Reset view</button></div></section><section class="info"></section></div><div class="toast" role="status"></div><p class="sr" aria-live="polite"></p>';
   this.$=s=>this.root.querySelector(s);
   this.bind();this.render();this.watchStage();this.hookPlan();
   this.watch();
   window.addEventListener('archivizer:cart-result',e=>this.cartResult(e.detail||{}));
  }
  id(){return 's'+(++this.seq);}
  withIds(cfg){const add=s=>({...s,id:this.id()});return this.M.normalize({row:cfg.row.map(add),wings:{left:(cfg.wings?.left||[]).map(add),right:(cfg.wings?.right||[]).map(add)}});}
  get preset(){return this.presets.find(p=>p.key===this.state.preset)||null;}
  get fabric(){return this.fabrics.find(f=>f.key===this.state.fabric)||this.fabrics[0];}
  get look(){return {tint:this.fabric.tint,type:this.fabric.type||'fabric'};}
  uphTypes(){return [...new Set(this.fabrics.map(f=>f.type||'fabric'))];}
  // The sofa on screen: the custom one, or the chosen size's own composition (null for sizes with tables).
  get cfg(){return this.state.cfg||this.presetCfg.get(this.state.preset)||null;}
  // A custom sofa that is one of the sizes counts as that size: its card lights up and its SKU goes to the cart.
  matching(cfg){return this.presets.find(p=>this.presetCfg.has(p.key)&&sameShape(this.presetCfg.get(p.key),cfg))||null;}
  setCustom(cfg){const same=this.matching(cfg);this.state.cfg=cfg;this.state.preset=same?same.key:null;}
  priceOf(p,fabric=this.state.fabric){return p.price[fabric]??p.price[this.data.defaultFabric]??Object.values(p.price)[0];}
  get total(){return this.state.preset?this.priceOf(this.preset):this.M.price(this.cfg,this.prices);}
  available(p,fabric=this.state.fabric){return !p.fabrics||p.fabrics.includes(fabric);}
  money(v){return new Intl.NumberFormat('en-US',{style:'currency',currency:this.data.currency||'USD',maximumFractionDigits:0}).format(v);}
  // The layout on screen, or of a size: sections in cm (from the model for a sofa, from the data for a size with
  // tables), its tables, and a + at every free end when it can be built on.
  size(){return kind=>{const [w,d]=this.modules[kind].sizeCm;return {w,d};};}
  sceneOf(p,cfg){
   cfg=cfg||(p&&this.presetCfg.get(p.key))||null;
   const parts=cfg?this.M.layout(cfg,this.size()):(p?.layout||[]),tables=cfg?[]:(p?.tables||[]);
   return {key:(p?.key||'custom')+'|'+(cfg?code(cfg):''),parts,tables,cfg};
  }
  scene(asBuilding){
   const s=this.sceneOf(this.state.cfg?null:this.preset,this.state.cfg),cfg=this.cfg;
   const on=Boolean(cfg);
   s.slots=on?this.M.openings(cfg,s.parts,this.size()('armless')).map(q=>({key:q.side,x:q.x,y:q.y,w:q.w,d:q.d,label:'Add a seat '+this.where(cfg,q)})):[];
   s.seams=on?this.seams(cfg,s.parts,s.slots):[];
   const ps=this.pick&&cfg&&this.M.find(cfg,this.pick)?.section;s.pickLabel=ps?this.pieceInfo(ps.kind).title:'';
   s.pick=this.pick;s.pending=this.pending?.key||null;s.pickable=Boolean(cfg);return s;
  }
  // Places between two sections where a piece can go in: along the row, and along each wing (its first seat included).
  seams(cfg,parts,ends=[]){
   const at=new Map(parts.map(p=>[p.id,p])),out=[],label='Add a piece between these sections';
   const F=24;
   cfg.row.slice(0,-1).forEach(sec=>{const a=at.get(sec.id);if(a)out.push({key:'after:'+sec.id,x:a.x+a.w,y:a.y+a.d/2,mx:a.x+a.w,my:a.y+a.d+F,label});});
   for(const side of ['left','right']){
    const wing=cfg.wings[side];if(!wing.length)continue;
    const inner=q=>side==='left'?q.x+q.w+F:q.x-F;
    const first=at.get(wing[0].id);if(first)out.push({key:'wing:'+side,x:first.x+first.w/2,y:first.y,mx:inner(first),my:first.y,label});
    wing.slice(0,-1).forEach(sec=>{const a=at.get(sec.id);if(a)out.push({key:'after:'+sec.id,x:a.x+a.w/2,y:a.y+a.d,mx:inner(a),my:a.y+a.d,label});});
   }
   // Each ring lies on the floor in front of its seam. Where it would touch an end mark, a section or another ring, it
   // takes the nearest free spot (further out, or slid along the seam); it is never dropped.
   const R=15,boxes=[...ends.map(q=>({x0:q.x+3,y0:q.y+3,x1:q.x+q.w-3,y1:q.y+q.d-3})),...parts.map(q=>({x0:q.x-2,y0:q.y-2,x1:q.x+q.w+2,y1:q.y+q.d+2}))],kept=[];
   const hits=(x,y)=>boxes.some(b=>x+R>b.x0&&x-R<b.x1&&y+R>b.y0&&y-R<b.y1)||kept.some(k=>Math.hypot(k.mx-x,k.my-y)<2*R+8);
   for(const q of out){
    const dx=q.mx-q.x,dy=q.my-q.y,len=Math.hypot(dx,dy)||1,ox=dx/len,oy=dy/len;let best=null;
    for(const push of [0,8,16,24,36,48,64,80,96])for(const lat of [0,12,-12,24,-24,34,-34]){
     const x=q.mx+ox*push-oy*lat,y=q.my+oy*push+ox*lat,cost=push+Math.abs(lat)*1.5;
     if((!best||cost<best.cost)&&!hits(x,y))best={x,y,cost};}
    if(best){q.mx=best.x;q.my=best.y;}
    kept.push(q);
   }
   return kept;
  }
  where(cfg,q){return q.type==='row'?'at the '+q.side+' end':cfg.wings[q.side].length?'at the end of the '+q.side+' wing':'in front of the '+q.side+' corner';}
  // Width and depth from the footprint, in inches to the half; height from the 3D model once it is in.
  dimsOf(s){
   const all=[...s.parts,...s.tables],r=v=>Math.round(v/2.54);
   if(!all.length)return {w:0,d:0};
   return {w:r(Math.max(...all.map(q=>q.x+q.w))-Math.min(...all.map(q=>q.x))),d:r(Math.max(...all.map(q=>q.y+q.d))-Math.min(...all.map(q=>q.y)))};
  }
  dims(cfg){return this.dimsOf(this.sceneOf(null,cfg));}
  sizeOf(p){const {w,d}=this.dimsOf(this.sceneOf(p));return d>w*0.6||p.tables?.length||p.layout?w+' × '+d+'″':w+'″ W';}
  sizeText(full){
   const {w,d}=this.dimsOf(this.scene()),h=this.heightIn;
   return full?w+'″ W × '+d+'″ D'+(h?' × '+h+'″ H':''):(this.preset&&!this.state.cfg?this.sizeOf(this.preset):w+' × '+d+'″');
  }
  skuText(){
   const f=this.fabric,p=this.preset;
   if(p)return p.sku?p.sku+(f.skuSuffix||''):'';
   return '';
  }
  // The cart lines: a size is one line; a custom sofa is its modules, counted by kind, kept together by its code.
  lines(){
   const f=this.fabric,p=this.preset;
   if(p)return [{sku:p.sku?p.sku+(f.skuSuffix||''):'',qty:1,price:this.priceOf(p),name:'Drop In Lounge '+p.name+', '+f.name}];
   const count={};for(const s of this.M.sections(this.cfg))count[s.kind]=(count[s.kind]||0)+1;
   return Object.entries(count).map(([kind,qty])=>({sku:this.modules[kind].sku?this.modules[kind].sku+(f.skuSuffix||''):'',qty,price:this.modules[kind].price,name:'Drop In Lounge '+this.modules[kind].name+', '+f.name}));
  }
  link(){
   const url=new URL(location.href);url.searchParams.set('dropin',this.state.preset||code(this.cfg));url.searchParams.set('fabric',this.state.fabric);
   url.searchParams.delete('archivizer_ab');return url.href;
  }
  // The address always carries the sofa on screen, without piling up Back steps.
  syncUrl(){try{history.replaceState(history.state,'',this.link());}catch{}}

  // ---------- drawing ----------
  render(){
   const focus=this.root.activeElement?.dataset?.key;
   this.renderInfo();this.renderGallery();this.syncUrl();
   if(focus)this.root.querySelector('[data-key="'+CSS.escape(focus)+'"]')?.focus();
  }
  renderInfo(){
   const p=this.preset,f=this.fabric,cfg=this.cfg,sku=this.skuText(),demo=this.data.demo?'<span class="demo" title="Prices and SKUs are demo values until NBF sends theirs">demo data</span>':'';
   const name=p?p.name:'Custom',sections=cfg?this.M.sections(cfg).length:0;
   const sizeLabel=p?p.name+' · '+this.sizeOf(p):'Custom · '+sections+' sections';
   const types=this.uphTypes(),swatches=this.fabrics.filter(x=>(x.type||'fabric')===(f.type||'fabric')).map((x,i)=>'<button type="button" class="swatch" role="radio" data-key="fabric-'+x.key+'" data-fabric="'+x.key+'" aria-checked="'+(x.key===f.key)+'" tabindex="'+(x.key===f.key?0:-1)+'" aria-label="'+esc(x.name)+'" title="'+esc(x.name)+'"><span style="background:'+esc(x.swatch)+'"></span></button>').join('');
   const sizes=this.presets.map(x=>{
    const on=x.key===this.state.preset,na=!this.available(x),title=na?'Not available in '+f.name:x.name;
    return '<button type="button" class="size'+(na?' na':'')+'" role="radio" data-key="size-'+x.key+'" data-size="'+x.key+'" aria-checked="'+on+'" tabindex="'+(on||(!this.state.preset&&x===this.presets[0])?0:-1)+'" title="'+esc(title)+'"'+(na?' aria-description="'+esc(title)+'"':'')+'><img src="'+esc(this.thumb(x))+'" alt=""><span class="n">'+esc(x.name)+'</span><span class="d"><span>'+esc(this.sizeOf(x))+'</span><b>'+this.money(this.priceOf(x))+'</b></span></button>';}).join('');
   const canBuild=Boolean(cfg);
   const build=this.building&&cfg?'':'<button type="button" class="build-link" data-key="build" data-build'+(canBuild?'':' disabled')+'>'+(canBuild?'Build your own':'Build your own starts from a Loveseat or Sofa')+'</button>';
   const meta=[p?(sku?'SKU '+sku:'SKU from NBF'):'SKU '+this.lines().map(l=>l.qty+' × '+l.sku).join(', '),f.name,this.sizeText(true)].join(' · ');
   const cartText=this.cart.state==='busy'?'Adding…':this.cart.state==='ok'?'Added · View cart':this.cart.state==='error'?'Try again · '+this.money(this.total):'Add to cart · '+this.money(this.total);
   this.$('.info').innerHTML='<p class="eyebrow">Drop In Lounge · Modular Seating</p><h2>'+esc(name)+'</h2>'+
    '<div class="price-row"><span class="price" aria-live="polite">'+this.money(this.total)+'</span><span class="meta">'+esc(meta)+demo+'</span></div>'+
    '<p class="label"><b>Upholstery:</b> '+esc(f.name)+'</p>'+(types.length>1?'<div class="mat" role="radiogroup" aria-label="Material">'+types.map(t=>'<button type="button" role="radio" data-key="mat-'+t+'" data-mat="'+t+'" aria-checked="'+(t===(f.type||'fabric'))+'">'+esc(this.data.upholstery?.[t]?.label||t)+'</button>').join('')+'</div>':'')+'<div class="swatches" role="radiogroup" aria-label="Colour">'+swatches+'</div>'+
    '<p class="label"><b>Size:</b> '+esc(sizeLabel)+'</p><div class="sizes" role="radiogroup" aria-label="Size">'+sizes+'</div>'+build+
    '<div class="buy"><button type="button" class="share" data-key="share" data-share aria-haspopup="menu" aria-expanded="false">Share</button><div class="menu" role="menu" hidden><button type="button" role="menuitem" data-share-to="link">Copy link</button><button type="button" role="menuitem" data-share-to="email">Email</button><button type="button" role="menuitem" data-share-to="pdf">Download PDF</button></div>'+
    '<button type="button" class="cart" data-key="cart" data-cart aria-busy="'+(this.cart.state==='busy')+'">'+esc(cartText)+'</button></div>'+
    '<p class="notice" role="alert">'+esc(this.cart.state==='error'?this.cart.error:this.notice||'')+'</p>';
  }
  // What each piece is, in words a shopper reads at a glance; the picture does the rest.
  pieceInfo(kind){return {armless:{title:'Armless seat',desc:'Seat with a back, no arms'},corner:{title:'Corner seat',desc:'Back on two sides; turns or closes an end'},backless:{title:'Backless seat',desc:'Ottoman: no back, no arms'}}[kind];}
  pieceImg(kind){return this.thumbs['mod|'+kind+'|'+this.state.fabric]||'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(this.plan({parts:[{id:'m',kind,x:0,y:0,...this.size()(kind),rot:0}],tables:[]}));}
  pieceCard(kind,attrs,disabled,reason){
   const m=this.modules[kind],i=this.pieceInfo(kind);
   return '<button type="button" class="piece" '+attrs+(disabled?' disabled title="'+esc(reason)+'"':' title="'+esc(i.title+' · '+i.desc)+'"')+'><span class="add" aria-hidden="true">+</span><img data-mod-img="'+kind+'" src="'+esc(this.pieceImg(kind))+'" alt=""><b>'+esc(i.title)+'</b><small>'+esc(i.desc)+'</small><span class="pp"><span>'+m.widthIn+'″</span><em>'+this.money(m.price)+'</em></span></button>';
  }
  buildPanel(){
   const cfg=this.cfg,found=this.pick&&this.M.find(cfg,this.pick),picked=found?.section;
   const pieces=['armless','corner','backless'].map(k=>this.pieceCard(k,'data-key="add-'+k+'" data-add="'+k+'" aria-label="Add a '+esc(this.pieceInfo(k).title)+', '+this.money(this.modules[k].price)+'"')).join('');
   const act=(key,label)=>'<button type="button" class="pill" data-key="act-'+key+'" data-act="'+key+'">'+label+'</button>';
   let selected='';
   if(picked){
    const i=this.pieceInfo(picked.kind);
    const acts=(picked.kind==='corner'?'':act('turn','↻ Rotate'))+(picked.kind==='corner'?act('unarm','Make it an armless seat'):act('arm','Make it a corner'))+(picked.kind==='backless'?act('back','Add a back'):picked.kind==='armless'?act('unback','Make it an ottoman'):'')+act('remove','Remove');
    selected='<div class="sel"><img data-mod-img="'+picked.kind+'" src="'+esc(this.pieceImg(picked.kind))+'" alt=""><div><b>Selected: '+esc(i.title)+'</b><small>'+esc(i.desc)+'</small><small style="display:block">Change it with the buttons under the view.</small></div></div>';
   }
   const {w,d}=this.dims(cfg),n=this.M.sections(cfg).length,same=this.matching(cfg);
   return '<div class="build" role="group" aria-label="Build your own"><div class="build-head"><b>Build your own</b><span class="tools">'+
    '<button type="button" class="pill" data-key="undo" data-undo'+(this.history.length?'':' disabled')+'>Undo</button><button type="button" class="pill" data-key="reset" data-reset>Reset</button><button type="button" class="pill" data-key="close" data-close aria-label="Close Build your own">Done</button></span></div>'+
    selected+
    '<p class="sub">'+(picked?'Or add a piece next to it:':'Tap a piece to add it at the end, or tap <b>+</b> in the view to put it at an end or between sections. Tap a section to change it.')+'</p>'+
    '<div class="pieces">'+pieces+'</div>'+
    '<p class="summary">'+esc((same?same.name:'Custom')+' · '+n+' section'+(n===1?'':'s')+' · '+w+' × '+d+'″ · '+this.money(this.total))+'</p></div>';
  }
  // The chooser that opens at a +: the three pieces, each greyed out where it can't go, with the reason.
  openChooser(key,rect){
   const cfg=this.cfg;if(!cfg)return;
   const box=this.$('.chooser'),g=this.$('.gallery').getBoundingClientRect();
   const tries=['armless','corner','backless'].map(k=>({k,r:this.placed(cfg,k,key,'try')}));
   const where=key==='left'||key==='right'?'At the '+key+' end':'Between sections';
   box.innerHTML='<p>'+where+' · choose a piece<button type="button" data-key="chooser-close" data-chooser-close aria-label="Close">×</button></p><div class="pieces">'+
    tries.map(({k,r})=>this.pieceCard(k,'data-key="place-'+k+'" data-place="'+k+'" data-at="'+esc(key)+'"',typeof r==='string',typeof r==='string'?r:'')).join('')+'</div>';
   box.hidden=false;
   const bw=box.offsetWidth,bh=box.offsetHeight,cx=(rect?rect.left+rect.width/2:g.left+g.width/2)-g.left,cy=(rect?rect.top:g.top+g.height/2)-g.top;
   box.style.left=Math.max(8,Math.min(g.width-bw-8,cx-bw/2))+'px';
   box.style.top=(cy-bh-10>8?cy-bh-10:Math.min(g.height-bh-8,cy+(rect?rect.height:0)+10))+'px';
   box.querySelector('[data-place]:not(:disabled)')?.focus();
   track('cfg_chooser',{ab_group:this.group,at:key.startsWith('after:')||key.startsWith('wing:')?'between':'end'});
  }
  closeChooser(){const c=this.$('.chooser');if(c&&!c.hidden){c.hidden=true;c.innerHTML='';}}
  // A piece at a + : at an end through the model, or between two sections, then checked by the model's rules.
  placed(cfg,kind,key,id){
   if(key==='left'||key==='right')return this.M.add(cfg,kind,id,{side:key});
   const next=this.M.normalize(cfg),section={id,kind};
   if(key.startsWith('wing:'))next.wings[key.slice(5)].unshift(section);
   else{const f=this.M.find(next,key.slice(6));if(!f)return 'Choose a place first.';(f.where==='row'?next.row:next.wings[f.where]).splice(f.index+1,0,section);}
   if(kind==='corner'&&!(key==='left'||key==='right'))return 'A corner seat goes at an end, not between sections.';
   return this.M.check(next)||this.M.normalize(next);
  }
  place(kind,key){
   this.closeChooser();this.pending=null;this.viewer?.preview(null);this.viewer?.hint(null);const id=this.id();
   this.brush=kind;this.edit(this.placed(this.cfg,kind,key,id),'add',kind,id);
  }
  // ---------- building as in a game: point, scroll, click ----------
  kinds(){return ['armless','backless','corner'];}
  validAt(key){const cfg=this.cfg;return cfg?this.kinds().filter(k=>typeof this.placed(cfg,k,key,'try')!=='string'):[];}
  brushFor(key){const ok=this.validAt(key);return ok.includes(this.brush)?this.brush:ok[0]||null;}
  isEnd(key){return key==='left'||key==='right';}
  // The piece a mark would add, where it would stand in the sofa as it is now (ends only: between sections the rest moves).
  ghostFor(key,kind){
   const cfg=this.cfg;if(!cfg||!kind||!this.isEnd(key))return null;
   const next=this.placed(cfg,kind,key,'ghost');if(typeof next==='string')return null;
   const size=this.size(),before=this.M.layout(cfg,size),after=this.M.layout(next,size),g=after.find(p=>p.id==='ghost');if(!g)return null;
   const a=before.find(p=>after.some(q=>q.id===p.id)),b=a&&after.find(q=>q.id===a.id),dx=a?a.x-b.x:0,dy=a?a.y-b.y:0;
   return [{...g,x:g.x+dx,y:g.y+dy}];
  }
  onTarget(t){
   const v=this.viewer;if(!v)return;
   if(this.pending&&!t){v.hint(null);return;}
   if(!t){v.preview(null);v.hint(null);return;}
   if(t.slot){
    const kind=this.brushFor(t.slot);
    if(!kind){v.preview(null);v.hint('Nothing fits here');return;}
    v.preview(this.ghostFor(t.slot,kind));
    v.hint((this.isEnd(t.slot)?'Add ':'Insert ')+'<b>'+esc(this.pieceInfo(kind).title)+'</b> · scroll to change · click to place');
    return;
   }
   const sec=this.cfg&&this.M.find(this.cfg,t.part)?.section;
   if(!this.pending)v.preview(null);
   v.hint(sec&&this.marksShown?'<b>'+esc(this.pieceInfo(sec.kind).title)+'</b> · scroll to swap · click to select':null);
  }
  onWheel(t,dir){
   if(t.slot){
    const ok=this.validAt(t.slot);if(ok.length<2)return;
    const now=this.brushFor(t.slot);this.brush=ok[(ok.indexOf(now)+dir+ok.length)%ok.length];
    track('cfg_scroll',{ab_group:this.group,on:'mark',module:this.brush});
    if(this.pending?.key===t.slot)this.pending.kind=this.brush;
    this.onTarget(t);this.renderBars();return;
   }
   if(t.part)this.swap(t.part,dir);
  }
  swapTo(id,kind,test){
   const cfg=this.cfg,f=cfg&&this.M.find(cfg,id);if(!f)return 'Choose a section first.';
   if(f.section.kind===kind)return test?true:null;
   const next=this.M.normalize(cfg),list=f.where==='row'?next.row:next.wings[f.where];list[f.index]={...list[f.index],kind};
   const bad=this.M.check(next);if(test)return !bad;
   if(bad)return this.say(bad);
   track('cfg_swap',{ab_group:this.group,module:kind});return this.edit(this.M.normalize(next),'swap',kind,id);
  }
  // Swap a section for the next piece that fits there, as the wheel or the arrows on the bar do.
  swap(id,dir){
   const cfg=this.cfg;if(!cfg)return;
   if(!this.building){this.building=true;this.start={preset:this.state.preset,cfg:this.state.cfg};this.history=[];}
   const order=this.kinds(),f=this.M.find(cfg,id);if(!f)return;
   const at=order.indexOf(f.section.kind);
   for(let step=1;step<order.length;step++){
    const kind=order[(at+dir*step+order.length*3)%order.length],next=this.M.normalize(cfg),list=f.where==='row'?next.row:next.wings[f.where];
    list[f.index]={...list[f.index],kind};
    if(!this.M.check(next)){track('cfg_scroll',{ab_group:this.group,on:'section',module:kind});return this.edit(this.M.normalize(next),'swap',kind,this.pick);}
   }
   this.say('Only this piece fits there.');
  }
  // A click on a mark: with a mouse it places the piece shown; on a touch screen (and on the plan) it shows the piece
  // first, with arrows to change it and Add.
  slotClick(key,type){
   if(!this.cfg)return;
   if(!this.building){this.building=true;this.start={preset:this.state.preset,cfg:this.state.cfg};this.history=[];}
   const kind=this.brushFor(key);if(!kind){this.say('Nothing fits there.');return;}
   // a click on a + puts the piece shown there right away; it is then selected, so ‹ › swap it
   this.marksShown=true;return this.place(kind,key);
   this.viewer?.preview(this.ghostFor(key,kind));
   this.renderInfo();this.updateView();
  }
  // Drag a piece from the tray: marks that take it turn the accent colour, the rest blue; it snaps to the nearest one
  // that takes it, with a see-through preview, and drops there.
  dragStart(kind,e,chip){
   const cfg=this.cfg;if(!cfg)return;
   if(!this.building){this.building=true;this.start={preset:this.state.preset,cfg:this.state.cfg};this.history=[];this.pick=null;this.renderInfo();this.updateView();}
   const s=this.scene(),keys=[...s.slots,...s.seams].map(q=>q.key),ok={};
   for(const key of keys)ok[key]=typeof this.placed(cfg,kind,key,'try')!=='string';
   if(!Object.values(ok).some(Boolean)){this.say('No place for a '+this.pieceInfo(kind).title.toLowerCase()+' in this layout.');return;}
   const ghost=this.$('.dragchip');ghost.innerHTML='<img src="'+esc(this.pieceImg(kind))+'" alt="">'+esc(this.pieceInfo(kind).title);ghost.hidden=false;ghost.classList.remove('snapped');
   chip.classList.add('dragging');
   this.drag={kind,ok,key:null,chip,x:e.clientX,y:e.clientY,moved:false};
   this.viewer?.setMarkStates(Object.fromEntries(keys.map(k=>[k,ok[k]?'ok':'no'])),true);
   this.planMarks();this.dragMove(e);
   track('cfg_drag',{ab_group:this.group,module:kind});
  }
  planMarks(){
   const pv=this.$('.planview');if(!pv)return;const d=this.drag;pv.classList.toggle('dragging',Boolean(d));
   pv.querySelectorAll('[data-slot]').forEach(el=>{el.classList.remove('ok','no','hot');if(d){const k=el.dataset.slot;el.classList.add(d.key===k?'hot':d.ok[k]?'ok':'no');}});
  }
  // The marks on screen: from the 3D view, or from the plan's drawing.
  markPoints(){
   if(this.view==='plan')return [...this.$('.planview').querySelectorAll('[data-slot]')].map(el=>{const r=el.getBoundingClientRect();return {key:el.dataset.slot,x:r.left+r.width/2,y:r.top+r.height/2};});
   return this.viewer?.marks()||[];
  }
  dragMove(e){
   const d=this.drag;if(!d)return;
   if(Math.hypot(e.clientX-d.x,e.clientY-d.y)>4)d.moved=true;
   const g=this.$('.dragchip');g.style.transform='translate('+(e.clientX+12)+'px,'+(e.clientY+12)+'px)';
   const st=this.$('.stage').getBoundingClientRect(),inside=e.clientX>st.left-40&&e.clientX<st.right+40&&e.clientY>st.top-40&&e.clientY<st.bottom+60;
   let best=null,dist=inside?150:0;
   for(const m of this.markPoints()){if(!d.ok[m.key])continue;const dd=Math.hypot(m.x-e.clientX,m.y-e.clientY);if(dd<dist){dist=dd;best=m.key;}}
   if(best===d.key)return;
   d.key=best;g.classList.toggle('snapped',Boolean(best));
   this.viewer?.setMarkStates(Object.fromEntries(Object.keys(d.ok).map(k=>[k,k===best?'hot':d.ok[k]?'ok':'no'])),true);
   this.viewer?.preview(best?this.ghostFor(best,d.kind):null);
   this.planMarks();
  }
  dragEnd(e,cancel){
   const d=this.drag;if(!d)return;this.drag=null;
   this.$('.dragchip').hidden=true;d.chip.classList.remove('dragging');
   this.viewer?.setMarkStates(null,false);this.viewer?.preview(null);this.planMarks();
   if(cancel)return;
   if(d.key)return this.place(d.kind,d.key);
   if(!d.moved){if(this.pick&&this.M.find(this.cfg,this.pick))return this.swapTo(this.pick,d.kind);if(this.pending){const p=this.pending;if(typeof this.placed(this.cfg,d.kind,p.key,'try')==='string')return this.say('A '+this.pieceInfo(d.kind).title.toLowerCase()+' doesn’t fit there.');return this.place(d.kind,p.key);}this.add(d.kind);return;}   // a tap adds it at the chosen place, or at the first free end
  }
  stepPending(dir){
   const p=this.pending;if(!p)return;const ok=this.validAt(p.key);if(!ok.length)return;
   p.kind=ok[(ok.indexOf(p.kind)+dir+ok.length)%ok.length];this.brush=p.kind;
   this.viewer?.preview(this.ghostFor(p.key,p.kind));this.renderBars();
  }
  cancelPending(){this.pending=null;this.viewer?.preview(null);this.renderInfo();this.updateView();}
  // The layout seen from above, with its width and depth in inches. big: the 2D plan view (sections to pick, + on
  // every free end); otherwise a small drawing for a size card until its 3D picture is ready.
  plan(s,big){
   const solid=[...s.parts,...s.tables],all=[...solid,...(big?s.slots||[]:[])];if(!all.length)return '';
   const x0=Math.min(...all.map(q=>q.x)),y0=Math.min(...all.map(q=>q.y)),x1=Math.max(...all.map(q=>q.x+q.w)),y1=Math.max(...all.map(q=>q.y+q.d));
   const st=big&&this.$('.stage'),W=big?Math.round(st?.clientWidth||640):356,H=big?Math.round(st?.clientHeight||480):212,m=big?Math.max(44,Math.min(70,W*0.11)):14,k=Math.min((W-2*m)/(x1-x0),(H-2*m)/(y1-y0)),ox=(W-(x1-x0)*k)/2-x0*k,oy=(H-(y1-y0)*k)/2-y0*k,f=v=>v.toFixed(1);
   const box=(q,cls='',r=3)=>'<rect'+cls+' x="'+f(ox+q.x*k+1)+'" y="'+f(oy+q.y*k+1)+'" width="'+f(q.w*k-2)+'" height="'+f(q.d*k-2)+'" rx="'+r+'"/>';
   const SIDES=['top','right','bottom','left'],backs=q=>(q.kind==='armless'?['top']:q.kind==='corner'?['top','left']:[]).map(x=>SIDES[(SIDES.indexOf(x)+q.rot/90)%4]);
   const t=14,bar=(q,x)=>x==='top'?{x:q.x,y:q.y,w:q.w,d:t}:x==='bottom'?{x:q.x,y:q.y+q.d-t,w:q.w,d:t}:x==='left'?{x:q.x,y:q.y,w:t,d:q.d}:{x:q.x+q.w-t,y:q.y,w:t,d:q.d};
   const can=big&&s.pickable;
   const tiles=s.parts.map(q=>'<g class="tile'+(can?'':' fixed')+(big&&q.id===s.pick?' picked':'')+'"'+(can?' data-key="tile-'+q.id+'" data-tile="'+q.id+'" tabindex="0" role="button" aria-pressed="'+(q.id===s.pick)+'" aria-label="'+esc(this.modules[q.kind].name)+'"':'')+'>'+box(q)+backs(q).map(x=>box(bar(q,x),' class="back"',2)).join('')+'</g>').join('');
   const tables=s.tables.map(q=>box(q,' class="tbl"',q.kind==='cube'?3:6)).join('');
   let extra='';
   if(big){
    extra+=(s.seams||[]).map(q=>{const cx=ox+q.x*k,cy=oy+q.y*k;return '<g class="seamdot" data-key="seam-'+esc(q.key)+'" data-slot="'+esc(q.key)+'" tabindex="0" role="button" aria-label="'+esc(q.label)+'"><circle cx="'+f(cx)+'" cy="'+f(cy)+'" r="22" fill="transparent" stroke="none" style="fill:transparent;stroke:none"/><circle cx="'+f(cx)+'" cy="'+f(cy)+'" r="14"/><path d="M'+f(cx-6)+' '+f(cy)+'h12M'+f(cx)+' '+f(cy-6)+'v12"/></g>';}).join('');
    extra+=(s.slots||[]).map(q=>{const cx=ox+(q.x+q.w/2)*k,cy=oy+(q.y+q.d/2)*k;return '<g class="slot" data-key="slot-'+q.key+'" data-slot="'+q.key+'" tabindex="0" role="button" aria-label="'+esc(q.label)+'">'+box(q)+'<circle class="pc" cx="'+f(cx)+'" cy="'+f(cy)+'" r="14"/><path d="M'+f(cx-6)+' '+f(cy)+'h12M'+f(cx)+' '+f(cy-6)+'v12"/></g>';}).join('');
    const bx0=Math.min(...solid.map(q=>q.x)),by0=Math.min(...solid.map(q=>q.y)),bx1=Math.max(...solid.map(q=>q.x+q.w)),by1=Math.max(...solid.map(q=>q.y+q.d));
    const {w,d}=this.dimsOf(s),L=ox+bx0*k,R=ox+bx1*k,T=oy+by0*k,B=oy+by1*k,ty=Math.min(H-12,oy+y1*k+28),tx=Math.max(30,ox+x0*k-28);
    extra+='<g class="dims"><path class="dl" d="M'+f(L)+' '+f(ty)+'H'+f(R)+'M'+f(L)+' '+f(ty-6)+'v12M'+f(R)+' '+f(ty-6)+'v12M'+f(tx)+' '+f(T)+'V'+f(B)+'M'+f(tx-6)+' '+f(T)+'h12M'+f(tx-6)+' '+f(B)+'h12"/>'+
     '<text class="dt" x="'+f((L+R)/2)+'" y="'+f(ty-8)+'" text-anchor="middle">W '+w+'″</text>'+
     '<text class="dt" transform="translate('+f(tx-10)+' '+f((T+B)/2)+') rotate(-90)" text-anchor="middle">D '+d+'″</text></g>';
   }
   return '<svg viewBox="0 0 '+W+' '+H+'" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="Layout seen from above">'+(big?'':'<style>.tile rect{fill:#e9e3da;stroke:#8f8478;stroke-width:1}.tile .back{fill:#7d7064;stroke:none}.tbl{fill:#f4f2ee;stroke:#9c958c}</style>')+tables+tiles+extra+'</svg>';
  }
  thumb(p){return this.thumbs[p.key+'|'+this.state.fabric]||'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(this.plan(this.sceneOf(p)));}
  planView(s){const pv=this.$('.planview');pv.innerHTML=this.plan(s,true);if(!this.dimsOn)pv.querySelector('.dims')?.remove();this.planPlus();}
  planPlus(){this.$('.planview').classList.toggle('show-plus',Boolean(this.marksShown||this.pick||this.pending));}
  hookPlan(){const pv=this.$('.planview');
   pv.addEventListener('pointerover',e=>{if(e.pointerType!=='mouse')return;if(e.target.closest('.tile,.slot,.seamdot')){clearTimeout(this.planTimer);this.planHover=true;this.planPlus();}else this.planOut();});
   pv.addEventListener('pointerleave',()=>this.planOut());}
  planOut(){clearTimeout(this.planTimer);this.planTimer=setTimeout(()=>{this.planHover=false;this.planPlus();},900);}
  caption(s){
   const hint=this.cfg?(this.marksShown?'Tap a section, then choose below · tap a + on the floor to add':'Tap the sofa to add or change sections · drag to turn'):this.view==='3d'?'Drag to turn · pinch or scroll to zoom':'Seen from above';
   this.$('.cap').textContent=this.sizeText(true)+' · '+hint;
  }
  renderGallery(){
   const can3d=this.webgl!==false;
   if(!can3d)this.view='plan';
   const s=this.scene();
   this.$('.views').innerHTML='<button type="button" data-key="view-3d" data-view="3d" aria-pressed="'+(this.view==='3d')+'"'+(can3d?'':' disabled title="3D needs WebGL"')+'>3D</button><button type="button" data-key="view-plan" data-view="plan" aria-pressed="'+(this.view==='plan')+'">2D plan</button>';
   this.$('.gtools').innerHTML='<button type="button" data-key="dims" data-dims aria-pressed="'+this.dimsOn+'" aria-label="Dimensions" title="Dimensions"><span class="tx">Dimensions</span><span class="ic" aria-hidden="true">W×H</span></button>'+(this.view==='3d'?'<button type="button" class="render" data-key="render" data-render>Render</button>':'');
   this.$('.three').hidden=this.view!=='3d';this.$('.reset').hidden=this.view!=='3d';
   const pv=this.$('.planview');pv.hidden=this.view!=='plan';
   if(this.view==='plan')this.planView(s);else pv.innerHTML='';
   this.caption(s);this.renderBars();
   if(this.viewer)this.show3d();else this.need3d(this.view!=='3d');
  }
  // Under the view: the picked section and what can be done with it, or a line saying Build your own is on.
  syncDims(){const narrow=(this.$('.stage')?.clientWidth||999)<520;this.viewer?.setDims(this.dimsOn&&!(narrow&&this.building));}
  // The pieces under the view: drag one onto a mark, or tap it to add it at the end. A piece that fits nowhere is blue.
  renderTray(){
   const tray=this.$('.tray'),cfg=this.cfg;if(!tray)return;
   if(!cfg||this.view==='none'){tray.hidden=true;tray.innerHTML='';return;}
   const p=this.pending,sel=this.pick&&this.M.find(cfg,this.pick)?.section,keys=p?[p.key]:[...this.scene(true).slots,...this.scene(true).seams].map(q=>q.key);
   tray.innerHTML='<span class="lead">'+(sel?'Change it to:':p?'Add here:':'Tap a section to change it')+'</span>'+this.kinds().map(k=>{
    const can=sel?this.swapTo(this.pick,k,true):keys.some(key=>typeof this.placed(cfg,k,key,'try')!=='string'),i=this.pieceInfo(k);
    return '<div class="chip'+(can?'':' no')+'" role="button" tabindex="0" data-key="chip-'+k+'" data-drag="'+k+'" aria-label="'+esc(i.title)+', '+this.money(this.modules[k].price)+(can?'':' (no place for it)')+'" title="'+esc(can?i.desc:sel?'A '+i.title.toLowerCase()+' can’t go in this place':'No place for a '+i.title.toLowerCase()+' in this layout')+'"'+(can?'':' aria-disabled="true"')+((sel?k===sel.kind:p&&can&&k===p.kind)?' data-on="1"':'')+'><img data-mod-img="'+k+'" src="'+esc(this.pieceImg(k))+'" alt=""><span><b>'+esc(i.title)+'</b><small>'+this.money(this.modules[k].price)+'</small></span></div>';}).join('');
   tray.hidden=false;
  }
  renderBars(){
   this.renderTray();
   const cfg=this.cfg,found=this.building&&this.pick&&cfg&&this.M.find(cfg,this.pick),picked=found?.section,bar=this.$('.selbar'),bb=this.$('.buildbar');
   if(this.pending&&cfg&&this.building){
    const p=this.pending,i=this.pieceInfo(p.kind),n=this.validAt(p.key).length;
    const where=this.isEnd(p.key)?(p.key==='left'?'At the left end':'At the right end'):'Between sections';
    bar.innerHTML='<b>'+where+'</b><span class="sub" style="margin:0;white-space:nowrap">choose a piece below</span><span style="flex:1"></span><button type="button" class="pill" data-key="pend-cancel" data-pend-cancel>Cancel</button>';
    bar.hidden=false;bb.hidden=true;return;
   }
   if(picked){
    const act=(key,label)=>'<button type="button" class="pill" data-key="bar-'+key+'" data-act="'+key+'">'+label+'</button>';
    bar.innerHTML='<button type="button" class="pill arrow" data-key="swap-prev" data-swap="-1" aria-label="Swap for the previous piece">‹</button><img data-mod-img="'+picked.kind+'" src="'+esc(this.pieceImg(picked.kind))+'" alt=""><b>'+esc(this.pieceInfo(picked.kind).title)+'</b><button type="button" class="pill arrow" data-key="swap-next" data-swap="1" aria-label="Swap for the next piece">›</button>'+(picked.kind==='corner'?'':act('turn','↻ Rotate'))+(picked.kind==='corner'?act('unarm','To armless'):act('arm','To corner'))+(picked.kind==='backless'?act('back','Add back'):picked.kind==='armless'?act('unback','To ottoman'):'')+act('remove','Remove');
    bar.hidden=false;
   }else{bar.hidden=true;bar.innerHTML='';}
   bb.hidden=!(this.building&&cfg)||Boolean(picked);
   const tools='<span class="tools"><button type="button" class="pill" data-key="undo" data-undo'+(this.history.length?'':' disabled')+'>Undo</button><button type="button" class="pill" data-key="reset" data-reset>Reset</button><button type="button" class="pill" data-key="bar-done" data-close>Done</button></span>';
   if(!bb.hidden)bb.innerHTML='<span>Tap a <b>+</b>, then choose a piece'+(matchMedia('(pointer:coarse)').matches?'':' · or point at a section and <b>scroll</b> to swap it')+'</span>'+tools;
  }
  watchStage(){if(this.stageWatch)return;this.stageWatch=new ResizeObserver(()=>{if(this.view==='plan')this.planView(this.scene());});this.stageWatch.observe(this.$('.stage'));}
  updateView(){
   const s=this.scene();this.renderBars();this.caption(s);
   if(this.view==='plan')this.planView(s);
   this.viewer?.update({pick:s.pick,pickLabel:s.pickLabel,pending:s.pending,slots:s.slots,seams:s.seams,pickable:s.pickable});this.syncDims();
  }
  // ---------- 3D ----------
  need3d(quiet){
   if(this.viewer||this.loading3d)return this.loading3d;
   if(this.webgl===false)return null;
   if(!quiet)this.$('.loading').hidden=false;
   this.loading3d=needViewer().then(mod=>{
    if(!mod.webglAvailable()){this.webgl=false;this.$('.loading').hidden=true;this.render();return;}
    this.webgl=true;
    this.viewer=mod.createViewer(this.$('.three'),{base:CLIENT,modules:this.modules,upholstery:this.data.upholstery||{},onChange:()=>{},
     onPick:id=>this.pickSection(id),onSlot:(key,pt,type)=>this.slotClick(key,type),onTarget:t=>this.onTarget(t),onWheel:(t,dir)=>this.onWheel(t,dir)});
    this.syncDims();
    track('cfg_3d',{ab_group:this.group});
    this.show3d();this.refreshPieces().then(()=>this.refreshThumbs());
   }).catch(err=>{console.warn(err);this.webgl=false;this.$('.loading').hidden=true;this.render();});
   return this.loading3d;
  }
  show3d(){
   if(!this.viewer)return;
   this.$('.loading').hidden=this.view!=='3d';
   const s=this.scene();
   this.viewer.show(s,this.look).then(size=>{
    this.$('.loading').hidden=true;if(!size)return;
    if(size.h&&size.h!==this.heightIn){this.heightIn=size.h;this.caption(this.scene());this.renderInfo();}
   });
  }
  // Every size card is its 3D model in the chosen fabric.
  async refreshThumbs(){
   if(!this.viewer)return;const fabric=this.state.fabric;
   for(const p of this.presets){
    const key=p.key+'|'+fabric;if(this.thumbs[key])continue;
    const url=await this.viewer.snapshot(this.sceneOf(p),this.look,712,424);
    if(url&&fabric===this.state.fabric){this.thumbs[key]=url;const img=this.root.querySelector('[data-size="'+p.key+'"] img');if(img)img.src=url;}
   }
  }
  async refreshPieces(){
   if(!this.viewer)return;const fabric=this.state.fabric;
   for(const kind of ['armless','corner','backless']){
    const key='mod|'+kind+'|'+fabric;if(this.thumbs[key])continue;
    const url=await this.viewer.snapshot({parts:[{id:'m',kind,x:0,y:0,...this.size()(kind),rot:0}],tables:[]},this.look,320,240);
    if(url&&fabric===this.state.fabric){this.thumbs[key]=url;this.root.querySelectorAll('[data-mod-img="'+kind+'"]').forEach(img=>img.src=url);}
   }
  }
  // A section picked in 3D or on the plan: Build your own opens on it.
  pickSection(id){
   if(!this.cfg)return;
   if(id&&!this.building){this.building=true;this.start={preset:this.state.preset,cfg:this.state.cfg};this.history=[];}
   if(this.pending){this.pending=null;this.viewer?.preview(null);}
   this.pick=id&&this.pick!==id?id:null;this.marksShown=Boolean(id)||(this.pick!==null);this.notice='';
   this.viewer?.showMarks(this.marksShown);this.renderInfo();this.updateView();
  }
  addAt(key){return this.slotClick(key,'plan');}
  addAtOld(key,rect){
   if(!this.cfg)return;
   if(!this.building){this.building=true;this.start={preset:this.state.preset,cfg:this.state.cfg};this.history=[];this.renderInfo();}
   this.openChooser(key,rect);
  }
  // Render: a still of the view at full size after a short wait, standing in for the real render service.
  async fakeRender(){
   if(!this.viewer)return;const box=this.$('.rend');track('cfg_render',{ab_group:this.group});
   box.hidden=false;box.innerHTML='<p style="margin:0">Rendering…</p><div class="bar"><i></i></div><p class="pct" style="margin:0;color:#6f655c;font-size:13px">0%</p>';
   const url=await this.viewer.still(1600,1200),start=performance.now(),T=1700;
   await new Promise(done=>{const step=()=>{if(box.hidden)return done();const t=Math.min(1,(performance.now()-start)/T),v=Math.round(100*(1-Math.pow(1-t,2)));box.querySelector('i').style.width=v+'%';box.querySelector('.pct').textContent=v+'%';t<1?requestAnimationFrame(step):done();};step();});
   if(box.hidden||!url)return;
   const name='Drop In Lounge '+(this.preset?.name||'Custom')+' '+this.fabric.name+'.jpg';
   box.innerHTML='<img src="'+url+'" alt="Render of the configured Drop In Lounge"><div class="row"><a href="'+url+'" download="'+esc(name)+'">Download</a><button type="button" data-key="render-close" data-render-close>Close</button></div>';
  }
  // ---------- changes ----------
  change(fn,event){
   this.notice='';if(this.cart.state!=='busy')this.cart={state:'idle'};
   fn();this.render();
   if(event)track(event[0],{ab_group:this.group,...event[1]});
  }
  chooseFabric(key){
   if(key===this.state.fabric)return;
   this.change(()=>{this.state.fabric=key;},['cfg_fabric',{fabric:key}]);this.refreshPieces().then(()=>this.refreshThumbs());
  }
  chooseSize(key){
   const p=this.presets.find(x=>x.key===key);if(!p)return;
   if(!this.available(p)){
    // The nearest fabric it is made in, by colour.
    const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),now=rgb(this.fabric.swatch),dist=f=>rgb(f.swatch).reduce((s,v,i)=>s+(v-now[i])**2,0);
    const near=this.fabrics.filter(f=>this.available(p,f.key)).sort((a,b)=>dist(a)-dist(b))[0];
    if(!near)return;this.toast(p.name+' comes in '+near.name+'; switched to it.');this.state.fabric=near.key;
   }
   this.start={preset:key,cfg:null};this.change(()=>{this.state.preset=key;this.state.cfg=null;this.pick=null;this.history=[];if(!this.presetCfg.has(key))this.building=false;},['cfg_size',{preset:key,price:this.priceOf(p)}]);
  }
  openBuild(){
   if(!this.cfg)return;this.building=true;this.start={preset:this.state.preset,cfg:this.state.cfg};this.history=[];this.pick=null;this.renderInfo();this.updateView();
   this.marksShown=true;this.viewer?.showMarks(true);this.planPlus();

  }
  // A block change: the model's answer is a new sofa, or one sentence saying why not, shown instead.
  edit(next,action,kind,pick){
   if(typeof next==='string'){this.notice=next;this.renderInfo();this.say(next);return;}
   this.history.push({preset:this.state.preset,cfg:this.state.cfg,pick:this.pick});
   this.change(()=>{this.setCustom(next);this.pick=pick===undefined?this.pick:pick;if(this.pick&&!this.M.find(next,this.pick))this.pick=null;},['cfg_block',{action,module:kind||'',sections:this.M.sections(next).length}]);
  }
  add(kind,side){
   const id=this.id(),cfg=this.cfg;
   const at=side?{side}:this.pick?{after:this.pick}:{};
   this.edit(this.M.add(cfg,kind,id,at),'add',kind,id);
  }
  act(what){
   const cfg=this.cfg,id=this.pick,kind=this.M.find(cfg,id)?.section.kind;
   const next=what==='turn'?this.M.turn(cfg,id):what==='remove'?this.M.remove(cfg,id):what==='arm'?this.M.arm(cfg,id,true):what==='unarm'?this.M.arm(cfg,id,false):what==='back'?this.M.back(cfg,id,true):this.M.back(cfg,id,false);
   this.edit(next,what,kind,what==='remove'?null:id);
  }
  undo(){
   const last=this.history.pop();if(!last)return;
   this.change(()=>{this.state.preset=last.preset;this.state.cfg=last.cfg;this.pick=last.pick;},['cfg_block',{action:'undo'}]);
  }
  reset(){
   const s=this.start||{preset:this.state.preset,cfg:null};
   this.change(()=>{this.state.preset=s.preset;this.state.cfg=s.cfg;this.history=[];this.pick=null;},['cfg_block',{action:'reset'}]);
  }
  // ---------- share and cart ----------
  async share(to){
   const url=this.link(),title='Drop In Lounge · '+(this.preset?.name||'Custom');
   track('cfg_share',{ab_group:this.group,channel:to});
   if(to==='native'){try{await navigator.share({title,url});}catch{}return;}
   if(to==='email'){location.href='mailto:?subject='+encodeURIComponent(title)+'&body='+encodeURIComponent(title+' · '+this.money(this.total)+'\n'+url);return;}
   if(to==='pdf')return this.pdf(url,title);
   try{await navigator.clipboard.writeText(url);this.toast('Link copied');}
   catch{const area=document.createElement('textarea');area.value=url;document.body.append(area);area.select();try{document.execCommand('copy');this.toast('Link copied');}catch{this.toast(url);}area.remove();}
  }
  // A one-page summary (picture, composition, price, link) printed to PDF by the browser.
  async pdf(url,title){
   const w=window.open('','_blank');if(!w){this.toast('Allow pop-ups to save the PDF');return;}
   const p=this.preset,img=this.viewer?await this.viewer.still(1200,900):'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(this.plan(this.scene(),true));
   const rows=this.lines().map(l=>'<tr><td>'+esc(l.name)+'</td><td>'+esc(l.sku||'—')+'</td><td>'+l.qty+'</td><td>'+this.money(l.price*l.qty)+'</td></tr>').join('');
   w.document.write('<!DOCTYPE html><title>'+esc(title)+'</title><style>body{font:14px/1.45 system-ui,sans-serif;margin:32px;color:#221c18}img{max-width:100%;max-height:340px;display:block;margin:12px 0}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ddd;padding:6px 4px;text-align:left}</style>'+
    '<h1 style="font:400 28px Georgia,serif">'+esc(title)+'</h1><p>'+esc(this.fabric.name)+' · '+esc(this.sizeText(true))+'</p>'+(img?'<img src="'+esc(img)+'" alt="">':'')+
    '<table><tr><th>Item</th><th>SKU</th><th>Qty</th><th>Price</th></tr>'+rows+'</table><p><b>Total '+this.money(this.total)+'</b></p><p>'+esc(url)+'</p>'+(this.data.demo?'<p style="color:#9a5a2a">Demo prices and SKUs.</p>':'')+
    '<script>addEventListener("load",()=>setTimeout(()=>print(),300))<\/script>');
   w.document.close();
  }
  addToCart(){
   if(this.cart.state==='busy')return;
   if(this.cart.state==='ok'&&this.cart.url){location.href=this.cart.url;return;}
   const id='ac'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),lines=this.lines(),total=lines.reduce((s,l)=>s+l.price*l.qty,0);
   const detail={id,collection:'drop-in-lounge',currency:this.data.currency||'USD',lines,total,
    configuration:{preset:this.state.preset,code:this.state.preset?null:code(this.cfg),fabric:this.state.fabric,name:this.preset?.name||'Custom'},
    group:this.state.preset?null:{title:'Drop In Lounge, custom',note:this.link()},link:this.link()};
   this.cart={state:'busy',id};this.renderInfo();
   track('cfg_add_to_cart',{ab_group:this.group,value:total,currency:detail.currency,skus:lines.map(l=>(l.sku||'?')+'×'+l.qty).join(','),kind:this.state.preset?'preset':'custom',preset:this.state.preset||''});
   clearTimeout(this.cartTimer);
   this.cartTimer=setTimeout(()=>{if(this.cart.id===id)this.cartResult({id,ok:false,error:'The cart didn’t answer. Try again.'});},20000);
   this.el.dispatchEvent(new CustomEvent('archivizer:add-to-cart',{bubbles:true,composed:true,detail}));
  }
  cartResult(r){
   if(!r.id||r.id!==this.cart.id)return;clearTimeout(this.cartTimer);
   this.cart=r.ok?{state:'ok',url:r.cartUrl||null}:{state:'error',error:r.error||'Couldn’t add to the cart. Try again.'};
   this.renderInfo();if(r.ok)this.say('Added to the cart');
  }
  toast(text){const t=this.$('.toast');t.textContent=text;t.classList.add('on');clearTimeout(this.toastTimer);this.toastTimer=setTimeout(()=>t.classList.remove('on'),2200);}
  say(text){const s=this.$('.sr');s.textContent='';requestAnimationFrame(()=>{s.textContent=text;});}
  // ---------- events ----------
  bindDrag(){
   const r=this.root;
   r.addEventListener('pointerover',e=>{const chip=e.target.closest?.('[data-drag]');const p=this.pending;if(!chip||!p||this.drag||chip.classList.contains('no'))return;
    if(p.kind!==chip.dataset.drag){p.kind=chip.dataset.drag;this.brush=p.kind;this.viewer?.preview(this.ghostFor(p.key,p.kind));r.querySelectorAll('[data-drag]').forEach(c=>c.toggleAttribute('data-on',c===chip));}});
   r.addEventListener('pointerdown',e=>{const chip=e.target.closest('[data-drag]');if(!chip||e.button>0)return;e.preventDefault();
    if(chip.classList.contains('no')){this.say(chip.title);return;}
    if(this.pick&&this.M.find(this.cfg,this.pick)){e.preventDefault();this.swapTo(this.pick,chip.dataset.drag);return;}
    chip.setPointerCapture?.(e.pointerId);this.dragStart(chip.dataset.drag,e,chip);});
   r.addEventListener('pointermove',e=>{if(this.drag)this.dragMove(e);});
   r.addEventListener('pointerup',e=>{if(this.drag)this.dragEnd(e);});
   r.addEventListener('pointercancel',e=>{if(this.drag)this.dragEnd(e,true);});
   r.addEventListener('keydown',e=>{const chip=e.target.closest?.('[data-drag]');if(chip&&(e.key==='Enter'||e.key===' ')&&!chip.classList.contains('no')){e.preventDefault();this.add(chip.dataset.drag);}if(e.key==='Escape'&&this.drag)this.dragEnd(e,true);});
  }
  bind(){
   this.bindDrag();
   const r=this.root;
   r.addEventListener('click',e=>{
    const t=e.target.closest('button,[data-tile],[data-slot],[data-drag]');
    if(!t&&e.target.closest('.planview')&&this.building){this.pick=null;this.pending=null;this.marksShown=false;this.viewer?.preview(null);this.renderInfo();this.updateView();return;}
    if(!t||!t.closest('.chooser'))this.closeChooser();
    if(!t){this.closeMenu();return;}
    if(t.dataset.place)return this.place(t.dataset.place,t.dataset.at);
    if(t.dataset.pend)return this.stepPending(Number(t.dataset.pend));
    if(t.hasAttribute('data-pend-add')&&this.pending)return this.place(this.pending.kind,this.pending.key);
    if(t.hasAttribute('data-pend-cancel'))return this.cancelPending();
    if(t.dataset.swap&&this.pick)return this.swap(this.pick,Number(t.dataset.swap));
    if(t.hasAttribute('data-chooser-close'))return;
    if(t.dataset.mat){const type=t.dataset.mat;if(type===(this.fabric.type||'fabric'))return;this.lastColour=this.lastColour||{};this.lastColour[this.fabric.type||'fabric']=this.state.fabric;
     const next=this.fabrics.find(f=>f.key===this.lastColour[type])||this.fabrics.find(f=>(f.type||'fabric')===type);if(next)this.chooseFabric(next.key);return;}
    if(t.dataset.fabric)return this.chooseFabric(t.dataset.fabric);
    if(t.dataset.size)return this.chooseSize(t.dataset.size);
    if(t.dataset.view){if(this.view!==t.dataset.view){this.view=t.dataset.view;this.$('.rend').hidden=true;this.renderGallery();track('cfg_view_mode',{ab_group:this.group,mode:this.view});}return;}
    if(t.hasAttribute('data-dims')){this.dimsOn=!this.dimsOn;t.setAttribute('aria-pressed',String(this.dimsOn));this.syncDims();if(this.view==='plan')this.planView(this.scene());return;}
    if(t.hasAttribute('data-render'))return this.fakeRender();
    if(t.hasAttribute('data-render-close')){this.$('.rend').hidden=true;return;}
    if(t.dataset.key==='reset-view')return this.viewer?.reset();
    if(t.hasAttribute('data-build'))return this.openBuild();
    if(t.hasAttribute('data-close')){this.building=false;this.pick=null;this.pending=null;this.marksShown=false;this.viewer?.showMarks(false);this.viewer?.preview(null);this.viewer?.hint(null);this.closeChooser();this.renderInfo();this.updateView();r.querySelector('[data-build]')?.focus();return;}
    if(t.hasAttribute('data-undo'))return this.undo();
    if(t.hasAttribute('data-reset'))return this.reset();
    if(t.dataset.add)return this.add(t.dataset.add);
    if(t.dataset.slot)return this.addAt(t.dataset.slot,t.getBoundingClientRect());
    if(t.dataset.tile){this.pickSection(t.dataset.tile);r.querySelector('[data-tile="'+this.pick+'"]')?.focus();return;}
    if(t.dataset.act)return this.act(t.dataset.act);
    if(t.hasAttribute('data-share')){
     if(navigator.share&&matchMedia('(pointer:coarse)').matches)return this.share('native');
     const menu=r.querySelector('.menu'),open=menu.hidden;menu.hidden=!open;t.setAttribute('aria-expanded',String(open));if(open)menu.querySelector('button').focus();return;
    }
    if(t.dataset.shareTo){this.closeMenu();return this.share(t.dataset.shareTo);}
    if(t.hasAttribute('data-cart'))return this.addToCart();
   });
   r.addEventListener('keydown',e=>{
    const t=e.target;
    if((e.key==='Enter'||e.key===' ')&&(t.dataset?.tile||t.dataset?.slot)){e.preventDefault();t.dispatchEvent(new MouseEvent('click',{bubbles:true}));return;}
    if(e.key==='Escape'){this.closeMenu();this.closeChooser();this.$('.rend').hidden=true;return;}
    // Arrow keys move along a radio group (swatches, sizes), as with any radio buttons.
    const group=t.closest?.('[role=radiogroup]');if(!group)return;
    const step={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[e.key];if(!step)return;
    e.preventDefault();const items=[...group.querySelectorAll('[role=radio]')],next=items[(items.indexOf(t)+step+items.length)%items.length];
    next.click();this.root.querySelector('[data-key="'+next.dataset.key+'"]')?.focus();
   });
  }
  closeMenu(){const menu=this.root.querySelector('.menu');if(menu&&!menu.hidden){menu.hidden=true;this.root.querySelector('[data-share]')?.setAttribute('aria-expanded','false');}}
  // The view event once the widget is on screen; the 3D only once its gallery is.
  watch(){
   const seen=new IntersectionObserver(entries=>{
    if(!entries.some(e=>e.isIntersecting))return;seen.disconnect();
    track('cfg_view',{ab_group:this.group,preset:this.state.preset||'custom',fabric:this.state.fabric});
    this.need3d();
   },{threshold:0.25});
   seen.observe(this.$('.gallery'));
  }
 }

 async function mount(el){
  if(el.__archivizer)return el.__archivizer;
  const group=abGroup(el);
  if(group==='control'){
   el.__archivizer={group};track('cfg_ab',{ab_group:group});
   el.dispatchEvent(new CustomEvent('archivizer:ab',{bubbles:true,detail:{group}}));return el.__archivizer;
  }
  const url=el.dataset.data?new URL(el.dataset.data,location.href).href:new URL('dropin.json?v=5',CLIENT).href;
  try{const [M,data]=await Promise.all([needModel(),needData(url)]);el.__archivizer=new DropIn(el,data,M,group);}
  catch(err){console.warn('Archivizer configurator could not start',err);}
  el.dispatchEvent(new CustomEvent('archivizer:ab',{bubbles:true,detail:{group}}));
  return el.__archivizer;
 }
 const mountAll=()=>document.querySelectorAll('[data-archivizer="dropin-lounge"]').forEach(mount);
 window.ArchivizerEmbed={mount,mountAll,code,parseCode};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mountAll);else mountAll();
})();
