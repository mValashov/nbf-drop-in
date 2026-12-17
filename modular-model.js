(function(root){
 'use strict';
 // Modular seating (a client's configurable sofa): a straight row of sections, left to right as seen from the front,
 // and up to two wings of seats running forward, one from each end of the row. A corner section has two full-height
 // sides: in the row it stands only at an end (its arm, 'left' or 'right', closes that end and carries that side's
 // wing); in a wing it stands only last, closing the wing.
 // cfg: {row:[section], wings:{left:[section], right:[section]}, fabric, anchor:{x,y,rot}}; a section is {id, kind}
 // with kind 'armless' (a seat with a back), 'corner' or 'backless' (a pouf), a row corner's arm, and turn (a quarter
 // turn of its own, in degrees). Every change returns a new configuration, or a sentence saying why it can't be made.
 const SIDES=['left','right'];
 const copy=cfg=>JSON.parse(JSON.stringify(cfg));
 // Configurations saved before the wings (a single return {side, seats}) read as wings; row corners get their arm.
 function normalize(cfg){
  const next=copy(cfg);next.wings={left:[],right:[],...(next.wings||{})};
  if(next.ret){next.wings[next.ret.side]=next.ret.seats;}delete next.ret;
  const n=next.row.length;
  next.row.forEach((s,i)=>{if(s.kind!=='corner'){delete s.arm;return;}if(n>1)s.arm=i===0?'left':'right';else if(!s.arm)s.arm=next.wings.left.length?'left':'right';});
  return next;
 }
 const sections=cfg=>[...cfg.row,...(cfg.wings?.left||[]),...(cfg.wings?.right||[])];
 function find(cfg,id){
  const i=cfg.row.findIndex(s=>s.id===id);if(i>=0)return {where:'row',index:i,section:cfg.row[i]};
  for(const side of SIDES){const w=cfg.wings?.[side]||[],j=w.findIndex(s=>s.id===id);if(j>=0)return {where:side,index:j,section:w[j]};}
  return null;
 }
 const rowEnd=(cfg,side)=>side==='left'?cfg.row[0]:cfg.row[cfg.row.length-1];
 // The free end on one side: the tail of its wing, the front of its row corner (a wing to start), the end of the row,
 // or nothing when a corner closes the wing.
 function slot(cfg,side){
  const wing=cfg.wings[side];
  if(wing.length)return wing[wing.length-1].kind==='corner'?null:'wing';
  const end=rowEnd(cfg,side);
  if(end.kind==='corner')return cfg.row.length>1||end.arm===side?'wing':'row';
  return 'row';
 }
 const slots=cfg=>SIDES.map(side=>({side,type:slot(cfg,side)})).filter(s=>s.type);
 // The side a section ends, when it is the outer section there: a row end with no wing, or the last seat of a wing.
 function endOf(cfg,id){
  const at=find(cfg,id);if(!at)return null;
  if(at.where!=='row')return at.index===cfg.wings[at.where].length-1?at.where:null;
  const n=cfg.row.length,s=at.section;
  if(n===1)return s.kind==='corner'?s.arm:'right';
  return at.index===0?'left':at.index===n-1?'right':null;
 }
 function check(cfg){
  const n=cfg.row.length;if(!n)return 'The sofa needs at least one section.';
  for(let i=0;i<n;i++){const s=cfg.row[i];if(s.kind!=='corner')continue;
   if(n>1&&i!==0&&i!==n-1)return 'A corner seat closes an end of the sofa.';
   if(n>1)s.arm=i===0?'left':'right';}
  for(const side of SIDES){
   const wing=cfg.wings[side];if(!wing.length)continue;
   const end=rowEnd(cfg,side);if(end.kind!=='corner'||end.arm!==side)return 'Seats in front need a corner at that end.';
   if(wing.slice(0,-1).some(s=>s.kind==='corner'))return 'A corner seat closes an end of the sofa.';
  }
  if(n===1&&cfg.row[0].kind==='corner'&&cfg.wings[cfg.row[0].arm==='left'?'right':'left'].length)return 'Seats in front need a corner at that end.';
  return null;
 }
 const done=next=>check(next)||next;
 // A new section at one free end (side), next to a section of the row (after: its id), or at the first free end:
 // a corner prefers to close the row, a seat goes right first.
 function add(cfg,kind,id,at={}){
  const next=normalize(cfg),section={id,kind};
  // A section picked at an end extends that end; one inside the row takes the new section beside it.
  if(at.after){
   const side=endOf(next,at.after),f=find(next,at.after);
   if(side)at={side};
   else if(f?.where==='row'){if(kind==='corner')return 'A corner seat closes an end of the sofa.';next.row.splice(f.index+1,0,section);return done(next);}
   else at=f?{side:f.where}:{};
  }
  const open=slots(next),order=at.side?open.filter(s=>s.side===at.side):kind==='corner'?[...open.filter(s=>s.type==='row').reverse(),...open.filter(s=>s.type==='wing').reverse()]:[...open].reverse();
  const free=order[0];
  if(!free)return at.side?'That end is closed by a corner. Remove its arm to go on.':'Both ends are closed by corners. Remove an arm to go on.';
  if(free.type==='wing')next.wings[free.side].push(section);
  else{if(kind==='corner')section.arm=free.side;if(free.side==='left')next.row.unshift(section);else next.row.push(section);}
  return done(next);
 }
 // An end seat becomes a corner, its full-height side closing that end; a corner goes back to a seat with a back.
 function arm(cfg,id,on=true){
  const next=normalize(cfg),at=find(next,id);if(!at)return 'Choose a section first.';
  const s=at.section,side=endOf(next,id);
  if(!side)return 'Only a section at an end takes an arm.';
  if(at.where==='row'&&next.wings[side].length)return on?'That end already has seats in front.':'This corner carries the seats in front of it. Remove them first.';
  if(on){if(s.kind==='corner')return 'That end already has an arm.';s.kind='corner';delete s.turn;if(at.where==='row')s.arm=side;}
  else{if(s.kind!=='corner')return 'That seat has no arm.';s.kind='armless';delete s.arm;}
  return done(next);
 }
 // A seat loses its back and becomes a pouf, or a pouf gets its back again. Corners keep theirs.
 function back(cfg,id,on){
  const next=normalize(cfg),at=find(next,id);if(!at)return 'Choose a section first.';
  if(at.section.kind==='corner')return 'A corner seat keeps its back.';
  const kind=on?'armless':'backless';if(at.section.kind===kind)return on?'That seat has its back.':'That seat has no back.';
  at.section.kind=kind;return done(next);
 }
 // A section turns a quarter on its own; a corner's arm closes its end, so it doesn't.
 function turn(cfg,id){
  const next=normalize(cfg),at=find(next,id);if(!at)return 'Choose a section first.';
  if(at.section.kind==='corner')return 'A corner closes its end. Add or remove its arm instead.';
  at.section.turn=((at.section.turn||0)+90)%360;if(!at.section.turn)delete at.section.turn;
  return done(next);
 }
 // A section leaves; the row keeps at least one, and a corner carrying a wing stays until the wing has gone.
 function remove(cfg,id){
  const next=normalize(cfg),at=find(next,id);if(!at)return 'Choose a section first.';
  if(at.where!=='row'){next.wings[at.where].splice(at.index,1);return done(next);}
  if(next.row.length<2)return 'The sofa needs at least one section.';
  const s=at.section;if(s.kind==='corner'&&next.wings[s.arm]?.length)return 'This corner carries the seats in front of it. Remove them first.';
  next.row.splice(at.index,1);
  if(next.row.length===1&&next.row[0].kind==='corner'&&!next.wings[next.row[0].arm].length){const other=next.row[0].arm==='left'?'right':'left';if(next.wings[other].length)next.row[0].arm=other;}
  return done(next);
 }
 // One section moves: to a free end (to: {side}) or into another section's place, the two changing places (to: {id}).
 function move(cfg,id,to){
  const next=normalize(cfg),at=find(next,id);if(!at)return 'Choose a section first.';
  if(to.id){
   if(to.id===id)return next;const other=find(next,to.id);if(!other)return 'Choose a section first.';
   const list=w=>w==='row'?next.row:next.wings[w],a=at.section,b=other.section;
   list(at.where)[at.index]=b;list(other.where)[other.index]=a;
   for(const s of [a,b])if(s.kind==='corner')delete s.turn;
   return done(next);
  }
  const without=remove(next,id);if(typeof without==='string')return without;
  const section=at.section;delete section.arm;
  const placed=add(without,section.kind,id,{side:to.side});if(typeof placed==='string')return placed;
  const moved=find(placed,id).section;if(section.turn)moved.turn=section.turn;
  return placed;
 }
 const turned=({w,d},rot)=>rot%180?{w:d,d:w}:{w,d};
 // Placement in local centimetres: the row's back runs along y = 0 from x = 0, seats face +y; each wing runs forward
 // from under its end of the row. rot is clockwise in degrees: a corner turns so its two sides close its end, wing
 // seats turn their backs outwards, and a section's own turn comes on top. size(kind) gives a section unturned.
 function layout(cfg,size){
  cfg=cfg.wings&&!cfg.ret?cfg:normalize(cfg);
  const out=[];let x=0;
  for(const s of cfg.row){
   const rot=s.kind==='corner'?(s.arm==='right'?90:0):(s.turn||0),{w,d}=turned(size(s.kind),rot);
   out.push({id:s.id,kind:s.kind,where:'row',x,y:0,w,d,rot});x+=w;
  }
  const rowW=x;
  for(const side of SIDES){
   const end=side==='left'?out[0]:out[cfg.row.length-1];let y=end.d;
   for(const s of cfg.wings[side]){
    const rot=s.kind==='corner'?(side==='left'?270:180):((side==='left'?270:90)+(s.turn||0))%360,{w,d}=turned(size(s.kind),rot);
    out.push({id:s.id,kind:s.kind,where:side,x:side==='left'?0:rowW-w,y,w,d,rot});y+=d;
   }
  }
  return out;
 }
 // The free ends as rectangles on the layout, each the size of a seat: beside the row, or in front of a corner or wing.
 function openings(cfg,parts,seat){
  const n=cfg.row.length,rowW=parts[n-1].x+parts[n-1].w;
  return slots(cfg).map(({side,type})=>{
   if(type==='row'){const {w,d}=seat;return {side,type,x:side==='left'?-w:rowW,y:0,w,d};}
   const wing=parts.filter(p=>p.where===side),last=wing[wing.length-1]||(side==='left'?parts[0]:parts[n-1]),{w,d}=turned(seat,90);
   return {side,type,x:side==='left'?0:rowW-w,y:last.y+last.d,w,d};
  });
 }
 function bounds(parts){return {x0:Math.min(...parts.map(p=>p.x)),y0:Math.min(...parts.map(p=>p.y)),x1:Math.max(...parts.map(p=>p.x+p.w)),y1:Math.max(...parts.map(p=>p.y+p.d))};}
 const norm=a=>((Number(a)||0)%360+360)%360;
 const trig=a=>{const r=norm(a)*Math.PI/180,k=v=>Math.round(v*1e12)/1e12;return [k(Math.cos(r)),k(Math.sin(r))];};
 // Local to room: turned clockwise by anchor.rot about the local origin, then moved to anchor.x, anchor.y.
 const toRoom=(anchor,x,y)=>{const [c,s]=trig(anchor.rot);return [anchor.x+x*c-y*s,anchor.y+x*s+y*c];};
 // Into the room. Each part gives its footprint's top-left corner and size, axis-aligned in the room (x, y, w, d),
 // its rotation, its centre (cx, cy) and its own size along its turned axes (lw, ld).
 function place(parts,anchor){
  const a=norm(anchor.rot),[c,s]=trig(a),C=Math.abs(c),S=Math.abs(s);
  return parts.map(p=>{
   const [cx,cy]=toRoom(anchor,p.x+p.w/2,p.y+p.d/2),w=p.w*C+p.d*S,d=p.w*S+p.d*C;
   return {...p,x:cx-w/2,y:cy-d/2,w,d,rot:(p.rot+a)%360,cx,cy,lw:p.w,ld:p.d,angle:a};
  });
 }
 // The centre of the layout's footprint, about which the whole sofa turns.
 function pivot(parts){const b=bounds(parts);return [(b.x0+b.x1)/2,(b.y0+b.y1)/2];}
 // The anchor that turns the whole sofa to rot (degrees, clockwise) about its own centre, which stays where it is.
 function turnTo(anchor,parts,rot){
  const [px,py]=pivot(parts),[wx,wy]=toRoom(anchor,px,py),[c,s]=trig(rot);
  return {x:wx-(px*c-py*s),y:wy-(px*s+py*c),rot:norm(rot)};
 }
 // After a change, the sections both layouts share keep their place in the room: one of the row (not keep's) stays put.
 function pin(prev,next,size,moved){
  const a=layout(prev,size),b=layout(next,size),before=new Map(a.map(p=>[p.id,p]));
  const shared=b.filter(p=>before.has(p.id)),ref=shared.find(p=>p.where==='row'&&p.id!==moved)||shared.find(p=>p.id!==moved)||shared[0];
  if(!ref)return next;
  const p=before.get(ref.id),[c,s]=trig(prev.anchor.rot),dx=p.x+p.w/2-(ref.x+ref.w/2),dy=p.y+p.d/2-(ref.y+ref.d/2);
  return {...next,anchor:{...prev.anchor,x:prev.anchor.x+dx*c-dy*s,y:prev.anchor.y+dx*s+dy*c}};
 }
 const overlaps=(a,b,gap=0)=>a.x<b.x+b.w+gap&&b.x<a.x+a.w+gap&&a.y<b.y+b.d+gap&&b.y<a.y+a.d+gap;
 const corners=p=>{const [c,s]=trig(p.angle||0),hx=p.lw/2,hy=p.ld/2;return [[-hx,-hy],[hx,-hy],[hx,hy],[-hx,hy]].map(([x,y])=>[p.cx+x*c-y*s,p.cy+x*s+y*c]);};
 // Separating axes between a placed section (turned) and a room rectangle; touching is allowed.
 function meets(p,o,tol=0.5){
  const pc=corners(p),oc=[[o.x,o.y],[o.x+o.w,o.y],[o.x+o.w,o.y+o.d],[o.x,o.y+o.d]],[c,s]=trig(p.angle||0);
  for(const [ax,ay] of [[1,0],[0,1],[c,s],[-s,c]]){
   const pr=pc.map(([x,y])=>x*ax+y*ay),or=oc.map(([x,y])=>x*ax+y*ay);
   if(Math.max(...pr)<=Math.min(...or)+tol||Math.max(...or)<=Math.min(...pr)+tol)return false;
  }
  return true;
 }
 // What a placed sofa runs into: 'wall' when a section leaves the room, the id of another piece, or null. Pieces in
 // skip (already touching it before the change) don't count.
 function hit(placed,others,width,depth,skip=new Set(),tol=0.5){
  for(const p of placed)if(corners(p).some(([x,y])=>x<-tol||y<-tol||x>width+tol||y>depth+tol))return 'wall';
  for(const o of others)if(!skip.has(o.id)&&placed.some(p=>meets(p,o,tol)))return o.id;
  return null;
 }
 // The whole sofa slides along its row, the smallest step first, until it clears the other furniture by gap and
 // stays inside the room; it stays put when nothing clears within reach.
 function settle(parts,anchor,others,width,depth,gap=8,reach=160){
  const [c,s]=trig(anchor.rot);
  for(let k=0;k<=reach;k+=2)for(const step of k?[k,-k]:[0]){
   const a={...anchor,x:anchor.x+c*step,y:anchor.y+s*step},placed=place(parts,a),b=bounds(placed);
   if(b.x0<-0.01||b.y0<-0.01||b.x1>width+0.01||b.y1>depth+0.01)continue;
   if(!placed.some(p=>others.some(o=>overlaps(p,o,gap))))return a;
  }
  return anchor;
 }
 function price(cfg,prices){return sections(cfg).reduce((sum,s)=>sum+(prices[s.kind]||0),0);}
 const api={normalize,add,arm,back,turn,remove,move,slots,openings,layout,place,pivot,turnTo,pin,hit,settle,bounds,price,sections,find,endOf,check};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else root.ArchivizerModular=api;
})(typeof window!=='undefined'?window:null);
