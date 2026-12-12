
'use strict';
const TBBS_CONFIG={pages:Array.from({length:140},(_,i)=>'pages/'+String(i+1).padStart(3,'0')+'.webp'),thumbs:Array.from({length:140},(_,i)=>'thumbs/'+String(i+1).padStart(3,'0')+'.webp'),pageHeight:1333.3333333333,sound:false,landscape:false,shadow:true,maxZoom:3,introMs:3000};
const $=id=>document.getElementById(id),N=TBBS_CONFIG.pages.length,W=1000,H=TBBS_CONFIG.pageHeight,app=$('app'),book=$('book'),viewport=$('viewport');let canvas=$('gl');
const paths={list:"M4 6h16M4 12h16M4 18h16",search:"M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm4.5 10.5L21 21",share:"M12 16V3m-5 5 5-5 5 5M5 13v8h14v-8",heart:"M20.8 8.5c0 4-8.8 10-8.8 10s-8.8-6-8.8-10a4.6 4.6 0 0 1 8.8-2 4.6 4.6 0 0 1 8.8 2Z",back:'M19 12H5m7-7-7 7 7 7',prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',first:'M17 5l-7 7 7 7M7 5v14',last:'M7 5l7 7-7 7m10-14v14',rotate:'M20 9a8 8 0 1 0 0 6M20 3v6h-6',grid:'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',mute:'M3 9h4l5-5v16l-5-5H3zm13 0 5 6m0-6-5 6',volume:'M3 9h4l5-5v16l-5-5H3zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',full:'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6',exitFull:'M3 9h6V3m12 6h-6V3M3 15h6v6m12-6h-6v6',minus:'M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm4.5 10.5L21 21M7 10h6',plus:'M10 4a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm4.5 10.5L21 21M7 10h6m-3-3v6',fit:'M3 6h18v12H3zm5 3-3 3 3 3m8-6 3 3-3 3',close:'M6 6l12 12M18 6 6 18'};
function icon(el,name){el.innerHTML='<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[name]+'"/></svg>'}document.querySelectorAll('[data-icon]').forEach(e=>icon(e,e.dataset.icon));
function normalInitial(){let n=1;try{n=Number(location.hash.match(/p=(\d+)/)?.[1]||JSON.parse(localStorage.getItem('mcu.archive.v1.page'))||1)}catch{}n=Math.max(1,Math.min(140,Math.round(n)||1));return n;}
const src=n=>TBBS_CONFIG.pages[n-1]||'';
let current=normalInitial(),zoom=1,manualLandscape=null,rotated=false,single=false,turn=null,drag=null,raf=0,sound=TBBS_CONFIG.sound,audio=null,thumbBuilt=false,hover=false,offset= -W/2;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
// Portrait keeps a single page in the center of the original two-leaf render surface.
const spread=n=>single?(turn&&!turn.forward?[n,0]:[0,n]):n===1?[0,1]:n===N?[N,0]:[n,n+1],normal=n=>{n=clamp(Math.round(Number(n)||1),1,N);return single||n===1||n===N?n:n-n%2;},next=()=>single?Math.min(N,current+1):current===1?2:Math.min(N,current+2),prev=()=>single?Math.max(1,current-1):current<=2?1:current-2,shift=n=>single?(turn&&!turn.forward?W/2:-W/2):n===1?-W/2:n===N?W/2:0;
let gl,program,buffer,indices,white,loc,ok=false,ctx=null,engine="none";const textures=new Map(),NX=48,NY=64,verts=new Float32Array((NX+1)*(NY+1)*6);let renderQueued=false;
// V10: continuous fold-aligned geometry and surface shadows.
const coverColors={front:[.38,.34,.30],back:[.38,.34,.30]};
const rgb=(c)=>`rgb(${c.slice(0,3).map(v=>Math.round(clamp(v,0,1)*255)).join(',')})`;
const tone=(c,k)=>c.map(v=>clamp(v*k,0,1));
function dominantCover(img){
 const sample=document.createElement('canvas');sample.width=sample.height=96;
 const g=sample.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,96,96);
 const d=g.getImageData(0,0,96,96).data,bins=new Map();
 for(let y=0;y<96;y++)for(let x=0;x<96;x++){
  const i=(y*96+x)*4,r=d[i],g=d[i+1],b=d[i+2];if(d[i+3]<220)continue;
  // Weight the outer edge more than interior graphics: it is the visible cloth/board edge.
  const dist=Math.min(x,y,95-x,95-y),w=dist<12?3:dist<22?1.5:1;
  const key=(r>>5)*64+(g>>5)*8+(b>>5);let q=bins.get(key)||[0,0,0,0];q[0]+=w;q[1]+=r*w;q[2]+=g*w;q[3]+=b*w;bins.set(key,q);
 }
 const ranked=[...bins.values()].sort((a,b)=>b[0]-a[0]);if(!ranked.length)return null;
 const q=ranked[0],c=q.slice(1).map(v=>v/q[0]/255),lum=.2126*c[0]+.7152*c[1]+.0722*c[2];
 return tone(c,lum>.8?.78:lum>.5?.86:.88);
}
function readCovers(){for(const [key,n] of [['front',1],['back',N]]){let im=new Image();im.onload=()=>{try{const c=dominantCover(im);if(c){coverColors[key]=c;requestPaint();}}catch(e){console.warn('Cover colour unavailable:',e.message);}};im.src=src(n);}}
function boardColor(side,n){return n===1?coverColors.front:n===N?coverColors.back:side<0?coverColors.front:coverColors.back;}
function hardTurn(t){return t&&(current===1||current===N||t.target===1||t.target===N);}
function boardParts(n,x,s){if(!n)return [];let c=boardColor(s,n),closed=n===1||n===N,count=closed?N-2:Math.max(0,s<0?n-1:N-n),edge=2+Math.min(27,count/Math.max(1,N-2)*27),over=10,outer=x+(s<0?-edge:0),parts=[];
 // Two-colour board edge (outer bevel and inner cover), then the paper block.
 parts.push([outer-over,-over,W+edge+over*2,H+over*2,-25,tone(c,.69)]);
 parts.push([outer-over+2,-over+2,W+edge+over*2-4,H+over*2-4,-24,c]);
 if(count>0){parts.push([outer,3,W+edge,H+3,-18,[.78,.77,.74]]);parts.push([outer+1,1,W+edge-2,H+2,-17,[.93,.92,.89]]);
  const lines=Math.min(9,Math.max(2,Math.ceil(edge/3)));
  for(let i=0;i<lines;i++){let v=(i+1)/(lines+1),xx=s<0?x-edge*v:x+W+edge*v;parts.push([xx,2,.8,H-1,-15,i%2?[.80,.79,.76]:[.70,.69,.66]]);}
  for(let j=0;j<3;j++)parts.push([outer+1,H+1+j*.85,W+edge-2,.65,-15,[.70,.69,.66]]);
 }
 return parts;
}
// Continuous clipping in source-page coordinates: the fold never follows a grid staircase.
const sheetRect=x=>[[x,0],[x+W,0],[x+W,H],[x,H]];
function clipPoly(poly,dist,limit,keepAbove=true){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=(dist(a)-limit)*(keepAbove?1:-1),db=(dist(b)-limit)*(keepAbove?1:-1);if(da>=0)out.push(a);if((da>=0)!==(db>=0)){const k=da/(da-db);out.push([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]);}}return out;}
function stripPolys(fn,x){const rect=sheetRect(x);if(!fn.fold)return [{poly:rect,flat:false}];const {dist,R}=fn.fold,vals=rect.map(dist),lo=Math.min(...vals),hi=Math.max(...vals),out=[];
 const flat=clipPoly(rect,dist,0,false);if(flat.length>=3)out.push({poly:flat,flat:true});
 const cuts=[Math.max(0,lo)];for(let i=1;i<=48;i++){let v=Math.PI*R*i/48;if(v>cuts[0]&&v<hi)cuts.push(v);}if(hi>cuts[0])cuts.push(hi);
 for(let i=0;i<cuts.length-1;i++){let a=cuts[i],b=cuts[i+1];if(b-a<.00001)continue;const poly=clipPoly(clipPoly(rect,dist,a),dist,b,false);if(poly.length>=3)out.push({poly,flat:false});}return out;}
function pathPoly(g,q){g.moveTo(q[0][0],q[0][1]);for(let i=1;i<q.length;i++)g.lineTo(q[i][0],q[i][1]);g.closePath();}
function oriented(q){let a=0;for(let i=0;i<q.length;i++){let p=q[i],r=q[(i+1)%q.length];a+=p[0]*r[1]-r[0]*p[1];}return a<0?q.slice().reverse():q;}
const shadowMask=document.createElement('canvas'),shadowCast=document.createElement('canvas'),shadowCanvas=document.createElement('canvas');
const sm=shadowMask.getContext('2d'),sp=shadowCast.getContext('2d'),sc=shadowCanvas.getContext('2d');let shadowTex=null;
function projectedShadow(t,fn,x,l,r){if(!TBBS_CONFIG.shadow)return false;
 const travel=Math.abs(t.p.x-t.corner.x),progress=clamp(travel/(2*W),0,1);if(travel<.6||progress>.9998)return false;
 const k=clamp(canvas.width/2140,.65,1.4),sw=Math.round(2140*k),sh=Math.round((H+142)*k);for(const c of [shadowMask,shadowCast,shadowCanvas])if(c.width!==sw||c.height!==sh){c.width=sw;c.height=sh;}
 const hard=hardTurn(t),strips=stripPolys(fn,x).filter(q=>!q.flat),dx=t.p.x-t.corner.x,dy=t.p.y-t.corner.y,L=Math.max(1,Math.hypot(dx,dy));let maxZ=0;
 // Direction of projected light follows the lift, toward the exposed flat page. A second soft rim shadow runs along the diagonal fold itself.
 const castX=dx/L*1.12,castY=dy/L*.75;
 for(const g of [sm,sp]){g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,sw,sh);g.setTransform(k,0,0,k,70*k,71*k);g.fillStyle='#000';g.beginPath();}
 for(const {poly} of strips){let q=poly.map(p=>fn(...p));maxZ=Math.max(maxZ,...q.map(p=>p[2]-1));pathPoly(sm,oriented(q.map(p=>p.slice(0,2))));pathPoly(sp,oriented(q.map(p=>[p[0]+Math.max(0,p[2]-1)*castX,p[1]+Math.max(0,p[2]-1)*castY])));}
 if(maxZ<.03)return false;sm.fill();sp.fill();
 sc.setTransform(1,0,0,1,0,0);sc.clearRect(0,0,sw,sh);sc.save();sc.beginPath();if(l||!t.forward)sc.rect(70*k,71*k,W*k,H*k);if(r||t.forward)sc.rect((70+W)*k,71*k,W*k,H*k);sc.clip();
 const fade=clamp(travel/14,0,1)*clamp((1-progress)/.025,0,1),strength=fade*(.8+.2*Math.sin(Math.PI*progress));
 sc.globalAlpha=(hard?.32:.32)*strength;sc.filter=`blur(${Math.max(2,Math.min(30,9+maxZ*.075)*k)}px)`;sc.drawImage(shadowCast,0,0);
 sc.globalAlpha=.23*strength;sc.filter=`blur(${Math.max(1.6,Math.min(8,4+maxZ*.025)*k)}px)`;sc.drawImage(shadowMask,castX*5*k,castY*5*k);
 // Analytic diagonal crease shadow: a continuous feathered stroke on the receiver, not a row of mesh cells.
 if(fn.fold){const {dist,R}=fn.fold,rect=sheetRect(x),ridge=Math.PI*R/2,pts=[];for(let i=0;i<4;i++){let a=rect[i],b=rect[(i+1)%4],da=dist(a)-ridge,db=dist(b)-ridge;if(Math.abs(da)<1e-7)pts.push(a);if(da*db<0){let f=da/(da-db);pts.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]);}}
 if(pts.length>=2){let a=fn(...pts[0]),b=fn(...pts[1]);const {nx,ny}=fn.fold,reach=clamp(12+R*.65,16,74);sc.setTransform(k,0,0,k,70*k,71*k);sc.lineCap='round';sc.strokeStyle='#000';sc.globalAlpha=.30*strength;sc.filter=`blur(${Math.max(1.5,reach*.32*k)}px)`;sc.lineWidth=reach;sc.beginPath();sc.moveTo(a[0]+nx*reach*.25,a[1]+ny*reach*.25);sc.lineTo(b[0]+nx*reach*.25,b[1]+ny*reach*.25);sc.stroke();sc.globalAlpha=.17*strength;sc.filter=`blur(${Math.max(1,reach*.12*k)}px)`;sc.lineWidth=reach*.24;sc.beginPath();sc.moveTo(a[0]+nx*reach*.11,a[1]+ny*reach*.11);sc.lineTo(b[0]+nx*reach*.11,b[1]+ny*reach*.11);sc.stroke();}}
 sc.restore();return true;
}
function shadowGL(t,fn,x,l,r){if(!projectedShadow(t,fn,x,l,r))return;if(!shadowTex)shadowTex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,shadowTex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,shadowCanvas);quad(-70,-71,2140,(H+142),1.025);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);draw(shadowTex,null,4,0,undefined,true);gl.depthMask(true);gl.disable(gl.BLEND);}
function movingRim(t,x,fn,drawPoly){if(!hardTurn(t))return;let c=(current===1||t.target===1)?coverColors.front:coverColors.back;let rects=[[x-9,-9,W+18,9],[x-9,H,W+18,9],[x-9,0,9,H],[x+W,0,9,H]];for(const [a,b,w,h] of rects)drawPoly([[a,b],[a+w,b],[a+w,b+h],[a,b+h]].map(p=>fn(...p)),tone(c,.86));}
function init(){try{gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,depth:true});if(!gl)throw Error('WebGL unavailable');const shader=(type,source)=>{let s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,`attribute vec3 aPos;attribute vec2 aUV;attribute float aLight;uniform float uOffset;varying vec2 vUV;varying float vLight;varying float vZ;void main(){gl_Position=vec4((aPos.x+uOffset-1000.0)/1070.0,(${(H/2).toFixed(4)}-aPos.y)/${((H+142)/2).toFixed(4)},-aPos.z/2400.0,1.0);vUV=aUV;vLight=aLight;vZ=aPos.z;}`));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uFront;uniform sampler2D uBack;uniform int uMode;uniform float uSide;uniform vec4 uColor;varying vec2 vUV;varying float vLight;varying float vZ;void main(){if(uMode==2){gl_FragColor=vec4(0.12,0.10,0.08,0.15*clamp(vZ/100.0,0.0,1.0));return;}if(uMode==3){gl_FragColor=uColor;return;}if(uMode==4){gl_FragColor=texture2D(uFront,vUV);return;}vec4 c;if(uMode==1&&!gl_FrontFacing)c=texture2D(uBack,vec2(1.0-vUV.x,vUV.y));else c=texture2D(uFront,vUV);float d=uSide>0.0?vUV.x:1.0-vUV.x;float spine=1.0-0.14*exp(-d*22.0);float light=uMode==1?vLight:spine;gl_FragColor=vec4(c.rgb*light,1.0);}`));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);loc={};['aPos','aUV','aLight'].forEach(k=>loc[k]=gl.getAttribLocation(program,k));['uOffset','uFront','uBack','uMode','uSide','uColor'].forEach(k=>loc[k]=gl.getUniformLocation(program,k));buffer=gl.createBuffer();indices=gl.createBuffer();let idx=[];for(let y=0;y<NY;y++)for(let x=0;x<NX;x++){let a=y*(NX+1)+x,b=a+1,c=a+NX+1,d=c+1;idx.push(a,c,b,b,c,d);}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);gl.uniform1i(loc.uFront,0);gl.uniform1i(loc.uBack,1);white=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,white);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);ok=true;engine='webgl';canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();turn=null;drag=null;switch2D();layout();paint();});}catch(e){console.warn(e);switch2D();}}
function switch2D(){try{if(gl){let c=document.createElement('canvas');c.id='gl';canvas.replaceWith(c);canvas=c;}textures.clear();shadowTex=null;gl=null;ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');ok=true;engine='canvas2d';canvas.hidden=false;$('fallback').hidden=true;}catch(e){ok=false;engine='none';fallback();status('Mode baca tanpa animasi aktif.');}}
function load2(n){if(n<1||n>N)return null;if(textures.has(n)){let t=textures.get(n);t.time=performance.now();return t.ready?t.img:null;}let t={img:new Image(),ready:false,time:performance.now()};textures.set(n,t);t.img.onload=()=>{if(textures.get(n)!==t)return;t.ready=true;requestPaint();};t.img.onerror=()=>status('Gambar halaman '+n+' gagal dimuat.');t.img.src=src(n);return null;}
function render2(){let c=ctx,scaleX=canvas.width/2140,scaleY=canvas.height/(H+142);c.imageSmoothingEnabled=true;c.imageSmoothingQuality="high";c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,canvas.width,canvas.height);let [l,r]=spread(current),t=turn,dl=0,dr=0;offset=shift(current);if(t){[dl,dr]=spread(t.target);let p=clamp(Math.abs(t.p.x-t.corner.x)/(2*W),0,1);offset+=(shift(t.target)-offset)*p;l=t.forward?l:dl;r=t.forward?dr:r;}c.setTransform(scaleX,0,0,scaleY,(70+offset)*scaleX,71*scaleY);
 function flat(n,x){if(!n)return;c.fillStyle='#fff';c.fillRect(x,0,W,H);let im=load2(n);if(im)c.drawImage(im,x,0,W,H);let g=c.createLinearGradient(x===0?x+W-55:x,0,x===0?x+W:x+55,0);g.addColorStop(x===0?0:1,'rgba(0,0,0,0)');g.addColorStop(x===0?1:0,'rgba(0,0,0,.14)');c.fillStyle=g;c.fillRect(x===0?x+W-55:x,0,55,H);}
 for(const [n,x,side] of [[l,0,-1],[r,W,1]])for(const [a,b,w,h,z,col] of boardParts(n,x,side)){c.fillStyle=rgb(col);c.fillRect(a,b,w,h);}
 flat(l,0);flat(r,W);if(!t)return;let x=t.forward?W:0,old=spread(current),f=load2(t.forward?old[1]:old[0]),b=load2(t.forward?dl:dr),fn=geometry(t),strips=stripPolys(fn,x);
 movingRim(t,x,fn,(points,col)=>{c.beginPath();pathPoly(c,points);c.fillStyle=rgb(col);c.fill();});
 // Draw the exact unlifted polygon once; shadow stays above it and below the raised leaf.
 for(const {poly,flat:isFlat} of strips){if(!isFlat)continue;c.save();c.beginPath();pathPoly(c,poly);c.clip();c.fillStyle='#fff';c.fillRect(x,0,W,H);if(f)c.drawImage(f,x,0,W,H);c.restore();}
 if(projectedShadow(t,fn,x,l,r))c.drawImage(shadowCanvas,-70,-71,2140,(H+142));
 const raised=strips.filter(q=>!q.flat).map(q=>{let v=q.poly.map(p=>{let a=fn(...p);return{x:a[0],y:a[1],z:a[2],light:a[3],u:(p[0]-x)/W,v:p[1]/H};});return {v,z:v.reduce((s,p)=>s+p.z,0)/v.length};}).sort((a,b)=>a.z-b.z);
 // A continuous silhouette clips all strip overlap; no protruding stair-step cells.
 if(raised.length){c.save();c.beginPath();for(const {v} of raised)pathPoly(c,oriented(v.map(p=>[p.x,p.y])));c.clip();}
 for(const {v} of raised){let a=v[0],d=null,e=null,div=0;for(let i=1;i<v.length-1&&!d;i++)for(let j=i+1;j<v.length;j++){let b=v[i],q=v[j],vdiv=(b.u-a.u)*(q.v-a.v)-(q.u-a.u)*(b.v-a.v);if(Math.abs(vdiv)>1e-10){d=b;e=q;div=vdiv;break;}}if(!d)continue;
 let det=(d.x-a.x)*(e.y-a.y)-(e.x-a.x)*(d.y-a.y);if(Math.abs(det)<.00001)continue;let back=det/div<0,img=back?b:f,u0=back?1-a.u:a.u,u1=back?1-d.u:d.u,u2=back?1-e.u:e.u,v0=a.v,v1=d.v,v2=e.v;div=(u1-u0)*(v2-v0)-(u2-u0)*(v1-v0);let aa=((d.x-a.x)*(v2-v0)-(e.x-a.x)*(v1-v0))/div,bb=((d.y-a.y)*(v2-v0)-(e.y-a.y)*(v1-v0))/div,cc=((e.x-a.x)*(u1-u0)-(d.x-a.x)*(u2-u0))/div,dd=((e.y-a.y)*(u1-u0)-(d.y-a.y)*(u2-u0))/div,tx=a.x-aa*u0-cc*v0,ty=a.y-bb*u0-dd*v0;
 // Fill slight subpixel seams inside the silhouette, but never outside the page outline.
 const mx=v.reduce((s,p)=>s+p.x,0)/v.length,my=v.reduce((s,p)=>s+p.y,0)/v.length,bleed=Math.min(2,.65/Math.min(scaleX,scaleY));c.save();c.beginPath();pathPoly(c,v.map(p=>{let dx=p.x-mx,dy=p.y-my,len=Math.hypot(dx,dy)||1;return[p.x+dx/len*bleed,p.y+dy/len*bleed];}));c.clip();c.transform(aa,bb,cc,dd,tx,ty);if(img)c.drawImage(img,0,0,1,1);else{c.fillStyle='#fff';c.fillRect(-.01,-.01,1.02,1.02);}let light=clamp(v.reduce((s,p)=>s+p.light,0)/v.length,0,1);if(light<1){c.fillStyle='rgba(0,0,0,'+(1-light)+')';c.fillRect(-.01,-.01,1.02,1.02);}c.restore();}
 if(raised.length)c.restore();
}

function requestPaint(){if(!renderQueued){renderQueued=true;requestAnimationFrame(()=>{renderQueued=false;render();});}}
function load(n){if(engine==='canvas2d')return load2(n);if(n<1||n>N||!ok)return white;if(textures.has(n)){const t=textures.get(n);t.time=performance.now();return t.ready?t.tex:white;}const t={tex:gl.createTexture(),ready:false,time:performance.now(),img:new Image()};textures.set(n,t);t.img.onload=()=>{if(!ok||textures.get(n)!==t)return;gl.bindTexture(gl.TEXTURE_2D,t.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);let img=t.img,max=gl.getParameter(gl.MAX_TEXTURE_SIZE),limit=Math.min(max,2600);if(Math.max(img.width,img.height)>limit){let c=document.createElement('canvas'),s=limit/Math.max(img.width,img.height);c.width=img.width*s;c.height=img.height*s;c.getContext('2d').drawImage(img,0,0,c.width,c.height);img=c;}gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);t.ready=true;t.img=null;requestPaint();};t.img.onerror=()=>{t.failed=true;status('Gambar halaman '+n+' gagal dimuat. Periksa folder books.');};t.img.src=src(n);return white;}
function warm(){if(!ok)return;let keep=new Set();for(let i=Math.max(1,current-3);i<=Math.min(N,current+4);i++){keep.add(i);load(i);}if(textures.size>12){[...textures].sort((a,b)=>a[1].time-b[1].time).forEach(([n,t])=>{if(textures.size>12&&!keep.has(n)){if(gl&&t.tex)gl.deleteTexture(t.tex);textures.delete(n);}});}}
function mesh(x0,y0,w,h,z,fn){let i=0;for(let iy=0;iy<=NY;iy++)for(let ix=0;ix<=NX;ix++){let u=ix/NX,v=iy/NY,x=x0+w*u,y=y0+h*v;const p=fn?fn(x,y):[x,y,z,1];verts[i++]=p[0];verts[i++]=p[1];verts[i++]=p[2];verts[i++]=u;verts[i++]=v;verts[i++]=p[3];}}
function draw(front,back,mode,side,color=[1,1,1,1],isQuad=false,custom=null){gl.uniform1f(loc.uOffset,offset);gl.uniform1i(loc.uMode,mode);gl.uniform1f(loc.uSide,side);gl.uniform4fv(loc.uColor,color);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,front||white);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,back||white);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,custom|| (isQuad?verts.subarray(0,24):verts),gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(loc.aPos);gl.vertexAttribPointer(loc.aPos,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(loc.aUV);gl.vertexAttribPointer(loc.aUV,2,gl.FLOAT,false,24,12);gl.enableVertexAttribArray(loc.aLight);gl.vertexAttribPointer(loc.aLight,1,gl.FLOAT,false,24,20);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);if(custom)gl.drawArrays(gl.TRIANGLES,0,custom.length/6);else if(isQuad)gl.drawArrays(gl.TRIANGLE_STRIP,0,4);else gl.drawElements(gl.TRIANGLES,NX*NY*6,gl.UNSIGNED_SHORT,0);}
function quad(x,y,w,h,z){verts.set([x,y,z,0,0,1,x,y+h,z,0,1,1,x+w,y,z,1,0,1,x+w,y+h,z,1,1,1]);}
function solid(x,y,w,h,z,c){quad(x,y,w,h,z);draw(white,white,3,0,[...c.slice(0,3),1],true);}
function stack(l,r){for(const [n,x,side] of [[l,0,-1],[r,W,1]])for(const [a,b,w,h,z,col] of boardParts(n,x,side))solid(a,b,w,h,z,col);}
function page(n,x){if(!n)return;quad(x,0,W,H,0);draw(load(n),null,0,x===0?-1:1,undefined,true);}
function constrain(t,p){const c=t.corner,sign=t.forward?-1:1;let dx=clamp((p.x-c.x)*sign,.2,2*W),dy=clamp(p.y-c.y,-dx*.82,dx*.82);let q={x:c.x+sign*dx,y:c.y+dy}; // constrain the moving corner to both binding-end circles
 for(let iter=0;iter<3;iter++)for(const cy of [c.y,H-c.y]){let radius=cy===c.y?W:Math.hypot(W,H),vx=q.x-W,vy=q.y-cy,d=Math.hypot(vx,vy);if(d>radius){q.x=W+vx*radius/d;q.y=cy+vy*radius/d;}}
 q.x=clamp(q.x,0,2*W);return q;}
function geometry(t){if(hardTurn(t)){const p=clamp(Math.abs(t.p.x-t.corner.x)/(2*W),0,1),angle=Math.acos(clamp(1-2*p,-1,1)),co=Math.cos(angle),si=Math.sin(angle);return(x,y)=>[W+(x-W)*co,y,1+Math.abs(x-W)*si,.84+.16*Math.abs(co)];}const c=t.corner,p=t.p,dx=c.x-p.x,dy=c.y-p.y,L=Math.max(.2,Math.hypot(dx,dy)),nx=dx/L,ny=dy/L;let maxS=Math.min((c.x-W)*nx+c.y*ny,(c.x-W)*nx+(c.y-H)*ny);maxS=Math.max(.01,maxS);let progress=clamp(Math.abs(dx)/(2*W),0,1),R=Math.max(.35,Math.min(L*.12,85*Math.sin(Math.PI*progress)+.35,maxS*.25));let s=Math.min(maxS, (L+Math.PI*R)/2),mx=c.x-s*nx,my=c.y-s*ny;
 const dist=p=>(p[0]-mx)*nx+(p[1]-my)*ny;const fn=(x,y)=>{let d=dist([x,y]);if(d<=0)return[x,y,1,1];let theta=Math.min(Math.PI,d/R),f=R*Math.sin(theta)-Math.max(0,d-Math.PI*R),z=R*(1-Math.cos(theta))+1,delta=f-d;let light=1-.25*Math.pow(Math.sin(theta),.7)-.09*Math.sin(theta/2);return[x+delta*nx,y+delta*ny,z,light];};fn.fold={dist,R,nx,ny,mx,my};return fn;}
// V17: idle pages are native HTML images, without canvas resizing, sharpening or texture filtering.
const hd=document.createElement('div');hd.id='hd-reading';hd.hidden=true;hd.setAttribute('aria-hidden','true');book.appendChild(hd);
const hdImages=new Map();let hdKey='';
function hdImage(n){if(!n)return null;if(hdImages.has(n))return hdImages.get(n);const im=new Image(),entry={im,ready:false,failed:false};hdImages.set(n,entry);im.className='native-page';im.alt='';im.draggable=false;im.onload=()=>{entry.ready=true;requestPaint()};im.onerror=()=>{entry.failed=true;requestPaint()};im.src=src(n);return entry;}
function hideHD(){hd.hidden=true;canvas.style.visibility='';}
function renderHD(){if(turn){hideHD();return false;}const [l,r]=spread(current),entries=[hdImage(l),hdImage(r)];for(const [n] of hdImages)if(n!==l&&n!==r&&Math.abs(n-current)>3)hdImages.delete(n);if(entries.some(e=>e&&!e.ready)){hideHD();return false;}
 offset=shift(current);
 // Position each image at actual CSS dimensions; no intermediary pixel buffer or scaling transform.
 const bw=parseFloat(book.style.width)||book.clientWidth,bh=parseFloat(book.style.height)||book.clientHeight;
 if(!bw||!bh){hideHD();return false;}
 const key=[current,single,bw,bh,devicePixelRatio,...coverColors.front,...coverColors.back].join(':');
 if(hdKey!==key){const sx=bw/2140,sy=bh/(H+142),ox=70+offset,oy=71,dpr=devicePixelRatio||1;
 const snap=v=>Math.round(v*dpr)/dpr;
 function place(el,x,y,w,h){const left=snap((x+ox)*sx),top=snap((y+oy)*sy),right=snap((x+w+ox)*sx),bottom=snap((y+h+oy)*sy);Object.assign(el.style,{left:left+'px',top:top+'px',width:Math.max(0,right-left)+'px',height:Math.max(0,bottom-top)+'px'});return el;}
 const frag=document.createDocumentFragment();
 for(const [n,x,side] of [[l,0,-1],[r,W,1]])for(const [a,b,w,h,z,col] of boardParts(n,x,side)){const el=document.createElement('div');el.className='native-board';el.style.background=rgb(col);frag.append(place(el,a,b,w,h));}
 for(const [n,x,e] of [[l,0,entries[0]],[r,W,entries[1]]]){if(!n)continue;frag.append(place(e.im,x,0,W,H));const sh=document.createElement('div');sh.className='native-spine';sh.style.background='linear-gradient(to '+(x===0?'right':'left')+',transparent,rgba(0,0,0,.14))';frag.append(place(sh,x===0?x+W-55:x,0,55,H));}
 hd.replaceChildren(frag);hdKey=key;}
 $('fallback').hidden=true;hd.hidden=false;canvas.style.visibility='hidden';return true;}

function render(){if(renderHD())return;if(!ok){fallback();return;}if(engine==='canvas2d'){render2();return;}gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);let [l,r]=spread(current);offset=shift(current);if(!turn){stack(l,r);page(l,0);page(r,W);return;}let t=turn,[dl,dr]=spread(t.target),p=clamp(Math.abs(t.p.x-t.corner.x)/(2*W),0,1);offset=shift(current)+(shift(t.target)-shift(current))*p;let left=t.forward?l:dl,right=t.forward?dr:r;stack(left,right);page(left,0);page(right,W);let x=t.forward?W:0,fn=geometry(t),front=t.forward?r:l,back=t.forward?dl:dr;

 movingRim(t,x,fn,(pts,col)=>{let [a,b,c,d]=pts;verts.set([...a.slice(0,3),0,0,1,...d.slice(0,3),0,1,1,...b.slice(0,3),1,0,1,...c.slice(0,3),1,1,1]);draw(white,white,3,0,[...col,1],true);});
 const data=[];for(const {poly} of stripPolys(fn,x)){for(let i=1;i<poly.length-1;i++){for(const p of [poly[0],poly[i+1],poly[i]]){const a=fn(...p);data.push(a[0],a[1],a[2],(p[0]-x)/W,p[1]/H,a[3]);}}}draw(load(front),load(back),1,t.forward?1:-1,undefined,false,new Float32Array(data));
 // Depth test lets shadow hit flat surfaces (z <= 1) but not the lifted paper.
 shadowGL(t,fn,x,left,right);}
function fallback(){canvas.hidden=true;$('fallback').hidden=false;let [l,r]=spread(current);for(const [id,n] of [['fl',l],['fr',r]]){let im=$(id);im.hidden=!n;if(n&&im.getAttribute('src')!==src(n))im.src=src(n);}}
function ui(){let [l,r]=spread(current);$('page').value=current;$('zoomValue').textContent=Math.round(zoom*100)+'%';document.querySelectorAll('[data-nav]').forEach(b=>b.disabled=!!(turn&&!hover)||(['first','prev'].includes(b.dataset.nav)?current===1:current===N));if(thumbBuilt)document.querySelectorAll('.thumb-grid button').forEach((b,i)=>b.classList.toggle('active',i+1===l||i+1===r));book.classList.toggle('zoomed',zoom>1);}
function paint(){turn=null;hover=false;offset=shift(current);ui();warm();render();window.mcuPageChanged?.();}
// V19: viewport/orientation changes are independent from book-scale changes.
let viewState=null,resizePending=false,orientationPending=false,simulatedFull=false,fullBusy=false;
function physicalOrientation(){const t=screen.orientation?.type;if(t)return t.startsWith('landscape')?'landscape':'portrait';if(typeof window.orientation==='number')return Math.abs(window.orientation)%180===90?'landscape':'portrait';return null;}
function fullscreenNode(){return document.fullscreenElement||document.webkitFullscreenElement||null;}
function isFullscreen(){return !!fullscreenNode()||simulatedFull;}
function viewportSize(){const root=document.documentElement;return {vw:root.clientWidth||window.innerWidth,vh:root.clientHeight||window.innerHeight};}
function mobileDevice(vw,vh){return matchMedia('(any-pointer:coarse)').matches||Math.min(vw,vh)<600||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);}
function syncViewport(forceOrientation=false){
 const {vw,vh}=viewportSize(),mobile=mobileDevice(vw,vh),physical=physicalOrientation();
 const physicalChanged=!!(viewState&&physical&&viewState.physical&&physical!==viewState.physical),full=isFullscreen();
 const fullChanged=!!(viewState&&full!==viewState.full);
 const aspectChanged=!!(viewState&&(vh>vw)!==(viewState.vh>viewState.vw));
 // Use the actual layout viewport, not screen.orientation (which can lag fullscreen).
 // The root viewport never changes during custom book zoom.
 if(fullChanged||!viewState)manualLandscape=null;
 const landscape=manualLandscape??full;
 rotated=mobile&&((vh>vw&&landscape)||(vw>vh&&!landscape));
 const wasSingle=single;single=mobile&&!landscape;current=normal(current);app.classList.toggle('single',single);app.classList.toggle('mobile',mobile);app.classList.toggle('rotated',rotated);$('rotate').setAttribute('aria-label',single?'Baca landscape':'Baca portrait');$('rotate').title=single?'Baca landscape':'Baca portrait';$('rotate').setAttribute('aria-pressed',String(mobile&&!single));if(wasSingle!==single)window.mcuPageChanged?.();
 app.style.setProperty('--screen-w',vw+'px');app.style.width=(rotated?vh:vw)+'px';app.style.height=(rotated?vw:vh)+'px';
 viewState={vw,vh,mobile,physical,full};
}
function layout(){if(!viewState)syncViewport();let h=Math.max(60,Math.min(viewport.clientHeight*(H+142)/(H+20),viewport.clientWidth*(H+142)/(single?1080:2080)))*zoom,w=h*2140/(H+142);book.style.width=w+'px';book.style.height=h+'px';book.style.margin='0';const area=viewport.firstElementChild;area.style.width=Math.max(viewport.clientWidth,w*(single?1080:2080)/2140)+'px';area.style.height=Math.max(viewport.clientHeight,h*(H+20)/(H+142))+'px';let dpr=Math.min(devicePixelRatio||1,2,4096/Math.max(w,h));const cw=Math.max(1,Math.round(w*dpr)),ch=Math.max(1,Math.round(h*dpr));if(canvas.width!==cw)canvas.width=cw;if(canvas.height!==ch)canvas.height=ch;render();}
function bookAnchor(p){const r=book.getBoundingClientRect();return rotated?{u:(p.y-r.top)/r.height,v:(r.right-p.x)/r.width}:{u:(p.x-r.left)/r.width,v:(p.y-r.top)/r.height};}
function keepAnchor(a,p){const r=book.getBoundingClientRect();const x=rotated?r.right-a.v*r.width:r.left+a.u*r.width,y=rotated?r.top+a.u*r.height:r.top+a.v*r.height;viewport.scrollLeft+=rotated?y-p.y:x-p.x;viewport.scrollTop+=rotated?p.x-x:y-p.y;}
function changeZoom(z){if(turn&&!hover)return;if(hover)paint();zoom=clamp(z,.75,TBBS_CONFIG.maxZoom);layout();ui();requestAnimationFrame(()=>{viewport.scrollLeft=(viewport.scrollWidth-viewport.clientWidth)/2;viewport.scrollTop=(viewport.scrollHeight-viewport.clientHeight)/2;});}
// V18: mouse-wheel zoom around the cursor; no page scroll or page-turn gesture.
let wheelFrame=0,wheelDelta=0,wheelPoint=null;
viewport.addEventListener('wheel',e=>{
 if(app.classList.contains('mobile')||e.ctrlKey||e.metaKey||!e.deltaY)return;
 e.preventDefault();if(drag||(turn&&!hover))return;
 let delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?viewport.clientHeight:1);
 wheelDelta=clamp(wheelDelta+delta,-300,300);wheelPoint={x:e.clientX,y:e.clientY};
 if(wheelFrame)return;wheelFrame=requestAnimationFrame(()=>{
  wheelFrame=0;const delta=wheelDelta,p=wheelPoint;wheelDelta=0;wheelPoint=null;
  if(drag||(turn&&!hover))return;if(hover)paint();
  const z=clamp(zoom*Math.exp(-delta*.0018),.75,TBBS_CONFIG.maxZoom);if(Math.abs(z-zoom)<.0001)return;
  const r=book.getBoundingClientRect(),point={x:clamp(p.x,r.left,r.right),y:clamp(p.y,r.top,r.bottom)},anchor=bookAnchor(point);
  zoom=z;layout();ui();keepAnchor(anchor,point);
 });
},{passive:false});
function start(forward,top=false,isHover=false){let target=forward?next():prev();if(target===current||!ok)return false;let c={x:forward?2*W:0,y:top?0:H};turn={forward,target,corner:c,p:{x:c.x+(forward?-.2:.2),y:c.y}};hover=isHover;let [a,b]=spread(target);load(a);load(b);ui();return true;}
function setPoint(p){if(!turn)return;turn.p=constrain(turn,p);render();}
let openSoundPlayed=false;
function audioReady(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;audio=audio||new AC();return audio;}catch(_){return null;}}
function emitPaper(opening=false){if(!sound||!audio||audio.state!=='running')return false;try{const duration=opening?.46:.24,count=Math.floor(audio.sampleRate*duration),buf=audio.createBuffer(1,count,audio.sampleRate),data=buf.getChannelData(0);for(let i=0;i<count;i++){const t=i/count,env=opening?Math.sin(Math.PI*t)*(.7+.3*Math.sin(8*Math.PI*t)):Math.sin(Math.PI*t);data[i]=(Math.random()*2-1)*env*.25;}const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();source.buffer=buf;filter.type='bandpass';filter.frequency.value=opening?950:1400;filter.Q.value=.7;gain.gain.value=opening?.42:.3;source.connect(filter);filter.connect(gain);gain.connect(audio.destination);source.start();return true;}catch(_){return false;}}
function playOpening(){if(openSoundPlayed||!sound)return;const a=audioReady();if(!a)return;const done=()=>{if(!openSoundPlayed&&sound&&emitPaper(true)){openSoundPlayed=true;}};if(a.state==='running')done();else try{a.resume().then(done).catch(()=>{});}catch(_){} }
function paperSound(){if(!sound)return;const a=audioReady();if(!a)return;if(a.state==='running'){if(!openSoundPlayed)playOpening();else emitPaper();}else try{a.resume().then(()=>{if(!openSoundPlayed)playOpening();else emitPaper();}).catch(()=>{});}catch(_){} }
function finish(commit){if(!turn)return;hover=false;const t=turn,from={...t.p},to=commit?{x:t.forward?0:2*W,y:t.corner.y}:t.corner,ts=performance.now(),dur=reduced?1:commit?(hardTurn(t)?780:560):300;if(commit)paperSound();function tick(now){if(turn!==t)return;let k=clamp((now-ts)/dur,0,1),e=1-Math.pow(1-k,3),arc=commit?Math.sin(Math.PI*k)*H*.065:0;setPoint({x:from.x+(to.x-from.x)*e,y:from.y+(to.y-from.y)*e+(t.corner.y===0?arc:-arc)});if(k<1)raf=requestAnimationFrame(tick);else{if(commit)current=t.target;paint();}}raf=requestAnimationFrame(tick);}
function flip(forward){if(hover)paint();if(turn)return;if(!ok){current=forward?next():prev();paint();return;}if(start(forward))finish(true);}
function go(n){if(turn&&!hover)return;current=normal(n);paint();}
function logical(e){let r=book.getBoundingClientRect();let u=rotated?(e.clientY-r.top)/r.height:(e.clientX-r.left)/r.width,v=rotated?(r.right-e.clientX)/r.width:(e.clientY-r.top)/r.height;return{x:u*2140-70-offset,y:v*(H+142)-71};}
function region(p){if(single){if(p.x<W-20||p.x>2*W+20||p.y< -20||p.y>H+20)return null;const forward=p.x>=1.5*W;if(forward?current===N:current===1)return null;return{forward,top:p.y<H/2,corner:Math.abs(p.x-(forward?2*W:W))<W*.17&&Math.min(p.y,H-p.y)<H*.20};}let [l,r]=spread(current),forward=p.x>=W;if((forward&&!r)||(!forward&&!l))return null;if(p.x< -20||p.x>2*W+20||p.y< -20||p.y>H+20)return null;return{forward,top:p.y<H/2,corner:Math.abs(p.x-(forward?2*W:0))<W*.17&&Math.min(p.y,H-p.y)<H*.20};}
function pointerDown(e,capture=book){if(!e.isPrimary||e.button!==0||turn&&!hover)return;let p=logical(e),zone=region(p);if(hover)paint();if(!zone&&zoom<=1&&!single)return;drag={id:e.pointerId,x:p.x,y:p.y,cx:e.clientX,cy:e.clientY,sx:viewport.scrollLeft,sy:viewport.scrollTop,forward:zone?.forward??true,top:zone?.top??false,started:false,offset};capture.setPointerCapture(e.pointerId);book.classList.add('dragging');}
function pointerMove(e){if(!drag){if(single||e.pointerType!=='mouse'||zoom>1||turn&&!hover||!ok||reduced)return;let p=logical(e),z=region(p);if(z&&z.corner){if(hover&&(turn.forward!==z.forward||(turn.corner.y===0)!==z.top))paint();if(!hover)start(z.forward,z.top,true);if(hover){let t=turn;setPoint({x:t.corner.x+(t.forward?-1:1)*Math.max(25,Math.abs(p.x-t.corner.x)*.65),y:t.corner.y+(t.corner.y===0?1:-1)*Math.max(18,Math.abs(p.y-t.corner.y)*.55)});}}else if(hover)paint();return;}if(e.pointerId!==drag.id)return;let d=drag,dx=e.clientX-d.cx,dy=e.clientY-d.cy;if(zoom>1){viewport.scrollLeft=d.sx-(rotated?dy:dx);viewport.scrollTop=d.sy-(rotated?-dx:dy);return;}let p=logical(e);p.x+=offset-d.offset;if(!d.started&&Math.hypot(p.x-d.x,p.y-d.y)>18){if(single){if(Math.abs(dx)<Math.abs(dy))return;d.forward=dx<0;}d.started=start(d.forward,d.top);}if(d.started&&turn){let c=turn.corner;setPoint({x:c.x+p.x-d.x,y:c.y+p.y-d.y});}}
book.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')pointerDown(e);});
book.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')pointerMove(e);});
book.addEventListener('pointerleave',()=>{if(hover&&!drag)paint();});
function followPageLink(e){const p=logical(e),side=p.x>=W?1:0,n=spread(current)[side];if(!n)return false;const x=(p.x-side*W)/W,y=p.y/H;const link=window.BOOK_DATA.pages[n-1].links.find(l=>x>=l.x&&x<=l.x+l.w&&y>=l.y&&y<=l.y+l.h);if(!link)return false;if(link.page)go(link.page);else if(/^https?:\/\//i.test(link.url||''))window.open(link.url,'_blank','noopener,noreferrer');return true;}
function release(e,cancel=false){if(!drag||e.pointerId!==drag.id)return;let d=drag;drag=null;book.classList.remove('dragging');if(d.started&&turn){let travel=Math.abs(turn.p.x-turn.corner.x);finish(!cancel&&travel>W*.28);}else if(!cancel&&!turn&&Math.hypot(e.clientX-d.cx,e.clientY-d.cy)<10&&followPageLink(e)){return;}else if(!cancel&&zoom<=1&&!turn){let delta=rotated?e.clientY-d.cy:e.clientX-d.cx;if(!ok&&Math.abs(delta)>12)flip(delta<0);else flip(d.forward);}}
book.addEventListener('pointerup',e=>{if(e.pointerType!=='touch')release(e);});book.addEventListener('pointercancel',e=>{if(e.pointerType!=='touch')release(e,true);});book.addEventListener('lostpointercapture',e=>{if(e.pointerType!=='touch')release(e,true);});
// V11: two-finger book zoom independent of browser scaling; use the actual rotated coordinate system.
const fingers=new Map();let pinch=null,pinchFrame=0,multi=false,tapCandidate=null,lastTap=null;
const touchPos=e=>({x:e.clientX,y:e.clientY});
function pinchPair(){const [a,b]=[...fingers.values()];return a&&b?{mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2},dist:Math.hypot(b.x-a.x,b.y-a.y)}:null;}
function stopPaperDrag(){cancelAnimationFrame(raf);drag=null;book.classList.remove('dragging');if(turn||hover)paint();}
function startPinch(){stopPaperDrag();const p=pinchPair();if(!p)return;multi=true;pinch={distance:Math.max(12,p.dist),zoom,anchor:bookAnchor(p.mid)};viewport.classList.add('pinching');}
function applyPinch(){pinchFrame=0;if(!pinch)return;const p=pinchPair();if(!p)return;const z=clamp(pinch.zoom*p.dist/pinch.distance,1,TBBS_CONFIG.maxZoom);if(Math.abs(z-zoom)>.001){zoom=z;layout();ui();}keepAnchor(pinch.anchor,p.mid);}
function finishPinch(){if(pinchFrame){cancelAnimationFrame(pinchFrame);pinchFrame=0;}pinch=null;viewport.classList.remove('pinching');}
function clearTouches(){finishPinch();fingers.clear();multi=false;tapCandidate=null;lastTap=null;}
viewport.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;e.stopPropagation();fingers.set(e.pointerId,touchPos(e));try{viewport.setPointerCapture(e.pointerId);}catch(_){}if(fingers.size===2){tapCandidate=null;lastTap=null;startPinch();return;}if(fingers.size>2||multi)return;tapCandidate={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),moved:false};if(book.contains(e.target)||zoom>1)pointerDown(e,viewport);},{capture:true});
viewport.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'||!fingers.has(e.pointerId))return;e.stopPropagation();fingers.set(e.pointerId,touchPos(e));if(pinch&&fingers.size>=2){if(!pinchFrame)pinchFrame=requestAnimationFrame(applyPinch);return;}if(tapCandidate&&tapCandidate.id===e.pointerId){if(Math.hypot(e.clientX-tapCandidate.x,e.clientY-tapCandidate.y)>10){tapCandidate.moved=true;lastTap=null;}if(!tapCandidate.moved)return;}if(!multi&&drag)pointerMove(e);},{capture:true});
function endTouch(e,cancel=false){if(e.pointerType!=='touch'||!fingers.has(e.pointerId))return;e.stopPropagation();if(pinch&&!cancel){fingers.set(e.pointerId,touchPos(e));if(pinchFrame){cancelAnimationFrame(pinchFrame);pinchFrame=0;}applyPinch();}fingers.delete(e.pointerId);if(multi){finishPinch();if(fingers.size>=2)startPinch();if(!fingers.size){multi=false;flushResize();}return;}const tap=tapCandidate;tapCandidate=null;if(tap&&!tap.moved){if(drag||hover)stopPaperDrag();if(!cancel&&performance.now()-tap.t<320){if(followPageLink(e)){lastTap=null;flushResize();return;}const now=performance.now();if(lastTap&&now-lastTap.t<=320&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<=38){lastTap=null;revealMobile();}else lastTap={x:e.clientX,y:e.clientY,t:now};}else lastTap=null;flushResize();return;}lastTap=null;release(e,cancel);flushResize();}
viewport.addEventListener('pointerup',e=>endTouch(e),{capture:true});viewport.addEventListener('pointercancel',e=>endTouch(e,true),{capture:true});viewport.addEventListener('lostpointercapture',e=>endTouch(e,true),{capture:true});
// Safari may still emit its own gesture events. Suppress only inside the book viewport.
for(const type of ['gesturestart','gesturechange','gestureend'])viewport.addEventListener(type,e=>e.preventDefault(),{passive:false});
// Safari's native pinch must not compete with the reader's two-finger zoom.
for(const type of ['touchstart','touchmove'])viewport.addEventListener(type,e=>{if(e.touches.length>1&&e.cancelable)e.preventDefault();},{passive:false});
document.querySelectorAll('[data-nav]').forEach(b=>b.onclick=()=>{switch(b.dataset.nav){case'prev':flip(false);break;case'next':flip(true);break;case'first':go(1);break;case'last':go(N);}});$('page').onchange=e=>go(e.target.value);$('page').onkeydown=e=>{if(e.key==='Enter'){go(e.target.value);e.target.blur();}};$('minus').onclick=()=>changeZoom(zoom-.25);$('plus').onclick=()=>changeZoom(zoom+.25);$('fit').onclick=()=>changeZoom(1);$('rotate').onclick=()=>{if(turn&&!hover)return;if(hover)paint();manualLandscape=single;clearTouches();syncViewport(true);layout();viewport.scrollLeft=(viewport.scrollWidth-viewport.clientWidth)/2;viewport.scrollTop=(viewport.scrollHeight-viewport.clientHeight)/2;};
function status(msg){$('status').textContent=msg;clearTimeout(status.timer);status.timer=setTimeout(()=>$('status').textContent='',4000);}
$('sound').onclick=()=>{sound=!sound;try{localStorage.setItem('mcu.archive.v1.sound',JSON.stringify(sound))}catch{};$('sound').setAttribute('aria-pressed',sound);$('sound').title=sound?'Matikan suara halaman':'Aktifkan suara halaman';$('sound').setAttribute('aria-label',$('sound').title);icon($('sound'),sound?'volume':'mute');if(sound)playOpening();};
// Fullscreen controls orientation independently of zoom. CSS rotation is the
// fallback on mobile browsers that cannot enter native fullscreen (e.g. iPhone).
$('full').onclick=async()=>{
 if(fullBusy||drag||(turn&&!hover))return;if(hover)paint();fullBusy=true;
 const exiting=isFullscreen(),root=document.documentElement,{vw,vh}=viewportSize();
 try{
  if(simulatedFull){simulatedFull=false;}
  else if(exiting){const exit=document.exitFullscreen||document.webkitExitFullscreen;if(!exit)throw Error('exit unavailable');await exit.call(document);}
  else {const enter=root.requestFullscreen||root.webkitRequestFullscreen;
   if(!enter)throw Error('fullscreen unavailable');await enter.call(root);
   if(!fullscreenNode()&&mobileDevice(vw,vh))simulatedFull=true;
  }
 }catch(_){
  if(!exiting&&mobileDevice(vw,vh)&&!fullscreenNode()){simulatedFull=true;status('Mode layar penuh pembaca aktif.');}
  else status('Layar penuh tidak tersedia pada browser ini.');
 }finally{fullBusy=false;fullscreenChanged();}
};
function thumbs(open){$('thumbs').hidden=!open;$('thumbToggle').setAttribute('aria-expanded',open);if(open&&!thumbBuilt){let f=document.createDocumentFragment();for(let n=1;n<=N;n++){let b=document.createElement('button'),im=document.createElement('span'),label=document.createElement('span');im.className='thumb-art';im.style.backgroundImage='none';im.style.aspectRatio=W+'/'+H;let thumb=new Image();thumb.loading='lazy';thumb.decoding='async';thumb.alt='';thumb.onerror=()=>{if(thumb.dataset.retried){thumb.onerror=null;thumb.src=src(n)}else{thumb.dataset.retried='1';thumb.src='thumb/'+String(n).padStart(3,'0')+'.webp'}};thumb.src=TBBS_CONFIG.thumbs[n-1]||src(n);thumb.style.cssText='width:100%;height:100%;object-fit:contain;display:block';im.append(thumb);label.textContent=n;b.append(im,label);b.setAttribute('aria-label','Halaman '+n);b.onclick=()=>{go(n);thumbs(false)};f.append(b);}$('thumbGrid').append(f);thumbBuilt=true;}ui();} $('thumbToggle').onclick=()=>thumbs($('thumbs').hidden);$('closeThumb').onclick=()=>thumbs(false);
document.addEventListener('keydown',e=>{if(e.target.matches('input,textarea')||document.querySelector('dialog[open]')||!$('drawer').hidden)return;if(e.key==='ArrowRight'){e.preventDefault();flip(true)}if(e.key==='ArrowLeft'){e.preventDefault();flip(false)}if(e.key==='Home')go(1);if(e.key==='End')go(N);if(e.key==='Escape'){thumbs(false);if(simulatedFull){simulatedFull=false;fullscreenChanged();}}if(e.key==='+')changeZoom(zoom+.25);if(e.key==='-')changeZoom(zoom-.25);});

function flushResize(){if(!resizePending||fingers.size)return;requestAnimationFrame(()=>{if(resizePending&&!fingers.size)resize();});}
function resize(){
 // Ignore visual-viewport pinch resize; never cancel an active custom gesture.
 if(fingers.size||pinch||((window.visualViewport?.scale||1)>1.01)){resizePending=true;return;}
 const {vw,vh}=viewportSize(),physical=physicalOrientation(),force=orientationPending,full=isFullscreen();
 if(!force&&viewState&&vw===viewState.vw&&vh===viewState.vh&&physical===viewState.physical&&full===viewState.full){resizePending=false;return;}
 resizePending=false;orientationPending=false;
 const center={x:window.innerWidth/2,y:window.innerHeight/2},anchor=bookAnchor(center);
 if(wheelFrame)cancelAnimationFrame(wheelFrame);wheelFrame=0;wheelDelta=0;wheelPoint=null;clearTouches();cancelAnimationFrame(raf);turn=null;hover=false;drag=null;book.classList.remove('dragging');syncViewport(force);layout();ui();if(zoom>1)keepAnchor(anchor,center);
}
let orientationTimer=0;
function deviceTurn(){orientationPending=true;resizePending=true;clearTimeout(orientationTimer);orientationTimer=setTimeout(resize,180);}
let fullscreenTimers=[];
function fullscreenChanged(){
 if(fullscreenNode())simulatedFull=false;
 const active=isFullscreen(),b=$('full');
 b.setAttribute('aria-pressed',String(active));icon(b,active?'exitFull':'full');b.title=active?'Keluar layar penuh':'Layar penuh';b.setAttribute('aria-label',b.title);
 for(const id of fullscreenTimers)clearTimeout(id);
 // Mobile browsers update the fullscreen viewport asynchronously, sometimes in several steps.
 // Each pass uses the latest geometry and defers until any active pinch is released.
 const refresh=()=>{orientationPending=true;resizePending=true;resize();};
 refresh();fullscreenTimers=[80,250,550].map(ms=>setTimeout(resize,ms));
}
window.addEventListener('resize',resize);
document.addEventListener('fullscreenchange',fullscreenChanged);
document.addEventListener('webkitfullscreenchange',fullscreenChanged);
if(screen.orientation?.addEventListener)screen.orientation.addEventListener('change',deviceTurn);else window.addEventListener('orientationchange',deviceTurn);
window.visualViewport?.addEventListener('resize',()=>{if(resizePending&&(window.visualViewport.scale||1)<=1.01)flushResize();});
try{sound=JSON.parse(localStorage.getItem('mcu.archive.v1.sound'))??false}catch{}
if(!sound){icon($('sound'),'mute');$('sound').setAttribute('aria-pressed','false');$('sound').title='Aktifkan suara halaman';$('sound').setAttribute('aria-label',$('sound').title);}init();readCovers();layout();paint();

// V13: independent desktop edge reveal, touch double-tap, and autoplay fallback.
const topBar=app.querySelector('.top'),bottomBar=app.querySelector('.bottom');
let controlsTimer=0,keyboardMode=false,introActive=true,desktopBottomHover=false;
function setBars(top,bottom){app.classList.add('reveal-top');app.classList.toggle('reveal-bottom',introActive||bottom);}
function mobileNow(){return app.classList.contains('mobile');}
function hideMobile(){clearTimeout(controlsTimer);if(introActive||!mobileNow())return;if(!$('thumbs').hidden||document.activeElement===$('page')){controlsTimer=setTimeout(hideMobile,700);return;}setBars(false,false);}
function revealMobile(){if(!mobileNow())return;setBars(true,true);clearTimeout(controlsTimer);if(!introActive)controlsTimer=setTimeout(hideMobile,2600);}
function desktopEdge(e){if(mobileNow()||e.pointerType!=='mouse')return;keyboardMode=false;app.classList.remove('keyboard-controls');const r=app.getBoundingClientRect(),y=e.clientY-r.top;desktopBottomHover=y>=r.height-bottomBar.offsetHeight&&y<=r.height;setBars(y>=0&&y<=topBar.offsetHeight,desktopBottomHover);}
app.addEventListener('pointermove',desktopEdge,{capture:true,passive:true});
app.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!mobileNow()){desktopBottomHover=false;setBars(false,false);}});
for(const bar of [topBar,bottomBar]){bar.addEventListener('pointerdown',()=>{if(mobileNow())revealMobile();},{capture:true});bar.addEventListener('focusin',()=>{if(keyboardMode){setBars(bar===topBar,bar===bottomBar);}});}
document.addEventListener('keydown',e=>{if(e.key==='Tab'){keyboardMode=true;app.classList.add('keyboard-controls');setBars(true,true);}}, {capture:true});
app.addEventListener('focusout',e=>{if(keyboardMode&&!app.contains(e.relatedTarget)){keyboardMode=false;app.classList.remove('keyboard-controls');setBars(false,false);}});
window.addEventListener('blur',()=>{desktopBottomHover=false;clearTimeout(controlsTimer);setBars(false,false);});
window.addEventListener('resize',()=>{desktopBottomHover=false;clearTimeout(controlsTimer);setBars(false,false);});
// An initial attempt may be blocked. Retry once the first trusted gesture grants audio access.
for(const type of ['pointerdown','pointerup','touchend','keydown'])document.addEventListener(type,e=>{if(e.isTrusted&&!e.target.closest?.('#sound'))playOpening();},{capture:true,passive:true});
playOpening();
// Show the navigation immediately, then return to the normal V19 controls.
setBars(true,true);
setTimeout(()=>{
 introActive=false;
 if(mobileNow()){hideMobile();return;}
 setBars(true,desktopBottomHover||bottomBar.contains(document.activeElement));
},TBBS_CONFIG.introMs);

(()=>{
const C=window.MCU_CONFIG,D=window.BOOK_DATA;
const L='mcu.archive.v1.',S='mcu.archive.session.v1.';const get=(k,d,session=false)=>{try{return JSON.parse((session?sessionStorage:localStorage).getItem((session?S:L)+k))??d}catch{return d}},put=(k,v,session=false)=>{try{(session?sessionStorage:localStorage).setItem((session?S:L)+k,JSON.stringify(v))}catch{}};
try{localStorage.removeItem(L+'supportUntil')}catch{}
let p=current,active=get('active',0,true),seen=new Set(get('seen',[],true)),shown=get('shown',{},true),lastClose=get('lastClose',-1000,true),lastTick=performance.now(),promoType='',analytics=false,toastTimer,drawerTab='toc',lastPage=0;
const ready=()=>spread(current).filter(Boolean).every(n=>hdImages.get(n)?.ready);
const visiblePage=()=>Math.max(...spread(current));
function track(name,params={}){const e={event:name,at:new Date().toISOString(),page:p,seconds:Math.floor(active),...params};let log=get('events',[]);log.push(e);put('events',log.slice(-500));if(analytics&&typeof window.gtag==='function'){const {event,at,...payload}=e;window.gtag('event',event,payload)}}
function initAnalytics(){if(!/^G-[A-Z0-9]+$/i.test(C.analyticsId)||!get('consent',false)||analytics)return;window.dataLayer=window.dataLayer||[];window.gtag=function(){window.dataLayer.push(arguments)};gtag('js',new Date());gtag('config',C.analyticsId,{send_page_view:true,allow_google_signals:false,allow_ad_personalization_signals:false});const script=document.createElement('script');script.async=true;script.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(C.analyticsId);document.head.append(script);analytics=true}
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,2500)}
function closeDrawer(){$('drawer').hidden=true;$('drawerShade').hidden=true}function showDrawer(tab){if(turn&&!hover)return;if(hover)paint();thumbs(false);drawerTab=tab;$('drawer').hidden=false;$('drawerShade').hidden=false;renderDrawer(tab)}function entry(n,title,sub=''){const b=document.createElement('button');b.className='entry';const num=document.createElement('span');num.className='num';num.textContent=n;const t=document.createElement('span');t.textContent=title;if(sub){const s=document.createElement('small');s.textContent=sub;t.append(s)}b.append(num,t);b.onclick=()=>{closeDrawer();go(n)};return b}function norm(s){return s.toLowerCase().normalize('NFKC').replace(/[‐‑‒–—]/g,'-').replace(/\s+/g,' ').trim()};function renderDrawer(tab){drawerTab=tab;$('drawerTitle').textContent={toc:'Daftar isi',search:'Cari dalam buku',thumb:'Semua halaman'}[tab];document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));const c=$('drawerContent');c.replaceChildren();if(tab==='toc'){c.append(entry(1,'Cover'));D.toc.forEach(x=>c.append(entry(x[2],x[1])))}else if(tab==='thumb'){const g=document.createElement('div');g.className='thumb-grid';for(let n=1;n<=N;n++){let b=document.createElement('button'),im=new Image();im.src=TBBS_CONFIG.thumbs[n-1];im.onerror=()=>{if(im.dataset.retry){im.onerror=null;im.src=src(n)}else{im.dataset.retry='1';im.src='thumb/'+String(n).padStart(3,'0')+'.webp'}};im.loading='lazy';im.alt='';b.classList.toggle('current',spread(current).includes(n));b.append(im,document.createTextNode(n));b.onclick=()=>{closeDrawer();go(n)};g.append(b)}c.append(g);requestAnimationFrame(()=>g.querySelector('.current')?.scrollIntoView({block:'center'}))}else{let inp=document.createElement('input');inp.id='query';inp.type='search';inp.placeholder='Contoh: Loki, Doctor Doom…';inp.setAttribute('aria-label','Cari dalam buku');let out=document.createElement('div');c.append(inp,out);inp.oninput=()=>{out.replaceChildren();let q=norm(inp.value);if(q.length<2){out.textContent='Masukkan minimal 2 karakter.';return}let hits=D.pages.filter(x=>norm(x.text).includes(q));let count=document.createElement('small');count.textContent=hits.length+' halaman ditemukan';out.append(count);for(const x of hits){let txt=x.text.replace(/\s+/g,' '),i=norm(txt).indexOf(q);out.append(entry(x.n,x.title,txt.slice(Math.max(0,i-35),i+q.length+90)+'…'))}};inp.focus()}}
$('tocBtn').onclick=()=>showDrawer('toc');$('searchBtn').onclick=()=>showDrawer('search');$('drawerClose').onclick=closeDrawer;$('drawerShade').onclick=closeDrawer;document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>renderDrawer(b.dataset.tab));$('shareBtn').onclick=async()=>{let url=new URL(location.href);url.hash='p='+current;try{if(navigator.share)await navigator.share({title:'THE MCU ARCHIVE — TIO APP',text:'140 halaman panduan Marvel gratis.',url:url.href});else{await navigator.clipboard.writeText(url.href);toast('Link disalin.')}track('share_book')}catch(e){if(e.name!=='AbortError'){window.prompt('Salin link buku:',url.href)}}};
const copy={first:{title:'Bantu gue bertahan di universe ini 😭',text:'140 halaman ini gratis buat lo baca. kalo menurut lo bermanfaat, boleh banget traktir gue kopi.',extra:'',skip:'lanjut baca dulu wkwk'},second:{title:'Di universe lain mungkin gue udah kaya.',text:'tapi sayangnya gue hidup di universe yg ini, in this economy pula 😭',extra:'kalo lo menikmati bukunya, support kecil dari lo berarti banget buat gue.',skip:'lanjut baca dulu wkwk'},final:{title:'Semoga kita ketemu lagi di universe yang sama.',text:'makasih udah meluangkan waktu buat baca buku ini. semoga ada hal baru tentang marvel yg lo dapetin hari ini.',extra:'kalo mau bantu gue bertahan di universe ini, gue sangat mengapresiasi support lo sekecil apapun. ❤️',skip:'ga support juga gapapa, makasih udah baca ♡'}};
function flag(key){shown[key]=true;put('shown',shown,true)}function popup(type){if(shown[type])return;const v=copy[type];if(hover)paint();promoType=type;$('promoTitle').textContent=v.title;$('promoText').textContent=v.text;$('promoExtra').textContent=v.extra;$('promoExtra').hidden=!v.extra;$('promoSkip').textContent=v.skip;$('promo').showModal();flag(type);track('support_impression',{placement:'popup_'+type});if(type==='final')$('banner').hidden=true}
function closePromo(){if($('promo').open)$('promo').close()}$('promo').addEventListener('close',()=>{lastClose=active;put('lastClose',lastClose,true);track('support_dismiss',{placement:'popup_'+promoType});promoType='' });$('promoClose').onclick=closePromo;$('promoSkip').onclick=closePromo;$('promo').addEventListener('cancel',e=>{e.preventDefault();closePromo()});$('bannerClose').onclick=()=>{$('banner').hidden=true;track('support_dismiss',{placement:'banner_10m'})};
function support(source){track('support_click',{placement:source});$('banner').hidden=true;closePromo();window.open(C.saweria,'_blank','noopener,noreferrer')}$('promoSupport').onclick=()=>support('popup_'+promoType);document.querySelectorAll('[data-support]').forEach(b=>b.onclick=()=>support(b.dataset.support));
function checkPromos(){if(!ready()||document.hidden||(turn&&!hover)||drag||$('promo').open||$('privacy').open||!$('drawer').hidden||!$('thumbs').hidden)return;const gap=active-lastClose>=C.minGapSeconds;const finalOK=active>=C.finalSeconds&&visiblePage()>=C.finalPage;if(finalOK&&!shown.final&&gap){flag('banner');popup('final');return}if(active>=C.secondSeconds&&!shown.second&&gap){flag('first');popup('second');return}if(active>=C.firstSeconds&&active<C.secondSeconds&&seen.size>=C.firstPages&&!shown.first&&gap){popup('first');return}if(active>=C.bannerSeconds&&!shown.banner&&!finalOK&&gap){flag('banner');$('banner').hidden=false;track('support_impression',{placement:'banner_10m'})}}
setInterval(()=>{let now=performance.now(),dt=Math.min(1.5,(now-lastTick)/1000);lastTick=now;if(!document.hidden&&document.hasFocus()&&ready()&&!$('promo').open&&!$('privacy').open&&(!turn||hover)&&!drag&&$('drawer').hidden&&$('thumbs').hidden){active+=dt;put('active',active,true);if(Math.floor(active)%30===0&&Math.floor(active)!==Math.floor(active-dt))track('reading_time',{active_seconds:Math.floor(active)});checkPromos()}},500);
document.addEventListener('visibilitychange',()=>{if(document.hidden){put('active',active,true);track('reading_pause',{active_seconds:Math.floor(active)})}else lastTick=performance.now()});
$('privacyBtn').onclick=()=>{$('analyticsNote').textContent=C.analyticsId?'Google Analytics opsional mengukur kunjungan, halaman, durasi dan klik dukungan. Izin dapat diubah kapan saja.':'Analytics agregat belum dikonfigurasi. Catatan interaksi hanya lokal.';$('analyticsToggle').hidden=!C.analyticsId;$('analyticsToggle').textContent=get('consent',false)?'Nonaktifkan analytics':'Aktifkan analytics opsional';$('privacy').showModal()};$('privacyClose').onclick=()=>$('privacy').close();$('analyticsToggle').onclick=()=>{put('consent',!get('consent',false));if(!get('consent',false)&&C.analyticsId)window['ga-disable-'+C.analyticsId]=true;location.reload()};$('clearData').onclick=()=>{for(const store of [localStorage,sessionStorage])try{for(let i=store.length-1;i>=0;i--){let k=store.key(i);if(k?.startsWith(L)||k?.startsWith(S))store.removeItem(k)}}catch{}location.hash='p=1';location.reload()};

function markPage(){p=current;put('page',p);history.replaceState(null,'','#p='+p);if(p!==lastPage){track('page_view_book',{page:p});if(lastPage)track('page_flip',{from:lastPage,to:p});lastPage=p;} }
window.mcuPageChanged=markPage;
setInterval(()=>{if(ready()&&!turn){spread(current).filter(Boolean).forEach(n=>seen.add(n));put('seen',[...seen],true)}},250);
window.addEventListener('hashchange',()=>{let n=Number(location.hash.match(/p=(\d+)/)?.[1]);if(n&&normal(n)!==current)go(n)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeDrawer()});
initAnalytics();markPage();track('book_open');
const gaChoice=$('gaChoice');
if(/^G-[A-Z0-9]+$/i.test(C.analyticsId)&&get('consent',null)===null)gaChoice.hidden=false;
$('gaAllow').onclick=()=>{put('consent',true);gaChoice.hidden=true;initAnalytics();track('book_open');track('page_view_book',{page:current});};
$('gaReject').onclick=()=>{put('consent',false);gaChoice.hidden=true;};
window.MCU_DEBUG={get state(){return {p:current,active,seen:[...seen],shown:{...shown},turning:!!turn&&!hover,engine,rotated,single,fullscreen:isFullscreen(),simulatedFull,suppressed:false}},events:()=>get('events',[])};
})();
