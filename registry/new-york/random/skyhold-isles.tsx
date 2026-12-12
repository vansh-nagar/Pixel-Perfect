/**
 * Build a floating village, train a squad and raid rival islands in 3D.
 */
"use client";

import { useEffect, useRef } from "react";
import type * as Three from "three";

type GameWindow = Window & {
  startSkyhold?: (engine: typeof Three) => void;
  skyholdVisible?: boolean;
};

// Keep the game's styles, controls and animation loop local to this card.
// Load Three only when the card approaches the viewport.
export default function SkyholdIsles() {
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    let visible = false;
    let disposed = false;

    async function update() {
      const game = element?.contentWindow as GameWindow | null;
      if (!game || disposed) return;
      game.skyholdVisible = visible;
      if (!visible || !game.startSkyhold) return;
      try {
        const engine = await import("three");
        if (disposed || !game.startSkyhold || !visible) return;
        const start = game.startSkyhold;
        delete game.startSkyhold;
        start(engine);
      } catch {
        if (!disposed) {
          game.document.body.textContent =
            "Skyhold Isles needs WebGL 2. Enable hardware acceleration and reload.";
        }
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      void update();
    });
    observer.observe(element);
    element.addEventListener("load", update);
    return () => {
      disposed = true;
      observer.disconnect();
      element.removeEventListener("load", update);
    };
  }, []);

  return (
    <iframe
      ref={frame}
      title="Skyhold Isles"
      loading="lazy"
      allow="fullscreen"
      allowFullScreen
      srcDoc={gameDocument}
      style={{ display: "block", width: "100%", height: "100%", border: 0 }}
    />
  );
}

// The frame runs entirely from this document. It needs no public asset folder.
const gameDocument = String.raw`<!doctype html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover"><title>Skyhold Isles</title><style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;user-select:none}
body,button,dialog,input{font:900 16px "Arial Rounded MT Bold",system-ui,Arial,sans-serif;color:white;margin:0}
body{overflow:hidden;background:linear-gradient(#459ce9,#7ddaf9 51%,#cdecff);--pad:clamp(16px,2.4vw,38px);--ink:#222139;--line:#152443;--shadow:0 3px 0 #252139}
canvas,#marks{display:block;position:fixed;inset:0;width:100%;height:100%;touch-action:none}
#marks{pointer-events:none}
button{cursor:pointer;padding:0;background:none;border:0;display:inline-flex;align-items:center;justify-content:center;transition:filter .13s,scale .13s;line-height:1.15}
button:enabled:hover{filter:brightness(1.1);scale:1.045}
button:enabled:active{scale:.945;filter:brightness(.93)}
button:disabled{filter:grayscale(.85);opacity:.67;cursor:default}
button:focus-visible{outline:3px solid white;outline-offset:4px}
svg,i{display:inline-flex;flex-shrink:0;vertical-align:middle;overflow:visible}
i{align-items:center;justify-content:center}
[hidden]{display:none!important}
.blue{--a:#79d9ff;--b:#4096e8;--c:#2063c1;--d:#153f93}
.orange{--a:#ffe666;--b:#ffac13;--c:#ff7b05;--d:#bf4209}
.lime{--a:#ddff67;--b:#8bde25;--c:#56bc1f;--d:#288216}
.violet{--a:#f9a1ff;--b:#c85df4;--c:#8e3fd0;--d:#572892}
.square,.big,.cta,.avatar,.add{
 background:linear-gradient(var(--a),var(--b) 49%,var(--c) 51%,var(--b) 105%);
 border:3px solid var(--ink);border-radius:17px;box-shadow:inset 0 3px #ffffff8c,inset 0 -5px var(--d),inset 0 -7px #ffffff46,0 3px #172039,0 6px 4px #16397647;
 text-shadow:var(--shadow);-webkit-text-stroke:3.5px var(--ink);paint-order:stroke fill}
.big,.cta{letter-spacing:-.8px;gap:9px;padding:0 23px 6px 14px;font-size:27px;height:76px}
.big svg,.square svg,.avatar svg{filter:drop-shadow(0 2px #1c163950)}
.big i{transform:rotate(-5deg)}
#attack,.right,.side,.top,.player,.camera{position:fixed;display:flex;align-items:center}
.player,.top{top:var(--pad)}
.player{left:var(--pad);padding-right:19px;height:74px;gap:11px;border-radius:19px;background:linear-gradient(#304f77e6,#163359ed);border:3px solid #162745;box-shadow:inset 0 2px #ffffff48,0 3px #1430536e}
.avatar{width:76px;height:78px;background:radial-gradient(#71d8ff,#2465c0);--d:#175194;margin-left:-5px}
.player strong{position:absolute;bottom:-12px;left:-9px;background:linear-gradient(#4ddfff,#0b6ce4);font-size:17px;border:2px solid var(--line);border-radius:13px;min-width:33px;line-height:29px;text-shadow:0 2px #183977;box-shadow:inset 0 2px #c5f5ff,0 2px #1b2a49}
.info{display:grid;gap:4px;text-align:left;min-width:94px;font-size:21px;text-shadow:0 2px #16213d}
.info b{max-width:170px;overflow:hidden;text-overflow:ellipsis}
.rank{display:flex;gap:6px;align-items:center;font-size:16px;color:#ffdf67}
.top{right:var(--pad);gap:22px}
#wallet{display:flex;gap:30px}
.resource{display:flex;align-items:center;justify-content:flex-end;background:#19345af0;box-shadow:0 2px #20335380,inset 0 2px 3px #101b38;border:2.5px solid #17233c;border-radius:14px;height:43px;min-width:145px;position:relative;padding-left:26px;gap:9px;text-shadow:0 2px #0e142c;font-size:19px}
.resource:last-child{min-width:108px}
.resource>svg{position:absolute;left:-19px;filter:drop-shadow(0 2px #2b265854)}
.add{width:33px;height:34px;border-width:2px;border-radius:10px;margin-right:2px;box-shadow:inset 0 2px #ffffff80,inset 0 -3px #338327;padding-bottom:2px}
.square{width:57px;height:57px;padding-bottom:4px;position:relative}
.side{left:var(--pad);top:39%;flex-direction:column;gap:37px}
.side .square{width:62px;height:62px}
small,.big,.cta,.meter,.hint,.action,.total{paint-order:stroke fill}
small{position:absolute;font-size:15px;bottom:-11px;text-shadow:0 2px #202038;letter-spacing:-.4px}
em{width:18px;height:18px;position:absolute;top:-6px;right:-6px;border:2px solid #2a2035;background:linear-gradient(#ff8d77,#ff2726 55%);border-radius:100%}
.right,#attack{bottom:var(--pad)}
.right{right:var(--pad);gap:15px}
#attack{left:var(--pad);height:83px;font-size:32px;padding-right:29px}
#army{font-size:23px;height:65px;padding:0 16px 5px 10px}
.camera{bottom:calc(var(--pad) + 5px);padding:3px 6px;left:50%;transform:translateX(-50%);background:#142d50be;border:2px solid #192b4c;border-radius:16px;box-shadow:inset 0 2px #ffffff36,0 2px #15234456}
.camera button{width:43px;height:38px}
.camera svg{width:26px;height:26px}
.camera button:first-child{transform:scaleX(-1)}
.camera button:hover{background:#ffffff21;border-radius:10px}
.marker{pointer-events:auto;position:absolute;transform:translate(-50%,-100%);width:55px;height:52px;border:3px solid #35283b;border-radius:16px;background:linear-gradient(white,#fff2bd);box-shadow:inset 0 -4px #efc486,0 4px #0002;animation:bob 2.7s ease-in-out infinite}
.marker:after{content:"";width:12px;height:12px;position:absolute;bottom:-8px;transform:rotate(45deg);border:solid #35283b;border-width:0 3px 3px 0;background:#efc486}
.marker:nth-child(2){animation-delay:-1.2s}
@keyframes bob{50%{translate:0 -6px}}
#toast,.hint,.meter,.action,.total{position:fixed;left:50%;transform:translateX(-50%);text-align:center;padding:10px 19px;border:2px solid var(--line);border-radius:15px;background:#172e51ed;text-shadow:0 2px #111e3d;max-width:94vw;width:max-content}
#toast{bottom:22%;pointer-events:none;opacity:0;transition:opacity .16s;z-index:4}
#toast.show{opacity:1}
dialog{margin:auto;padding:0 17px 19px;border:4px solid #232038;border-radius:25px;width:min(460px,93vw);max-height:88dvh;background:#fff2cd;color:#36263b;box-shadow:inset 0 -6px #dbac71,0 6px #17162d,0 20px 80px #0a163c66;overscroll-behavior:contain}
dialog::backdrop{background:#0f1d41a3;backdrop-filter:blur(3px)}
dialog[open]{animation:enter .2s ease-out}
@keyframes enter{from{opacity:.1;scale:.92}}
header{background:linear-gradient(#428ad7,#254b99);margin:0 -17px 16px;padding:16px 55px 16px 20px;color:white;font-size:24px;letter-spacing:-.8px;text-shadow:0 3px #172c5c;border-bottom:3px solid var(--ink);box-shadow:inset 0 3px #8bcaff;position:sticky;top:0;z-index:2}
.close{position:absolute;right:12px;top:12px;background:#e4473b;width:39px;height:39px;font-size:25px;--d:#ab2131;border-radius:11px}
.row,.pair,.price,.bar{display:flex;align-items:center;gap:10px}
.row{padding:12px 10px;border-radius:14px;background:#efd9aa;box-shadow:inset 0 2px #c39b634d;margin:9px 0}
.text{flex:1;min-width:0}
p,.sub{font-size:15px;font-weight:700;line-height:1.45;color:#74523b;margin:6px 0 14px}
.sub{margin:3px 0 0;font-size:14px}
.price{gap:4px}
.cta{width:100%;height:57px;padding:0 12px 5px;font-size:19px;border-radius:14px;letter-spacing:-.45px;margin:6px 0 3px}
.row .cta{width:auto;flex-shrink:0;min-width:82px;font-size:17px;height:47px;margin:0;padding:0 10px 5px;gap:4px}
.bar{background:#d8b77f;border-radius:11px;height:11px;overflow:hidden;margin:8px 0}
.bar span{background:linear-gradient(#9ddd3a,#59a629);height:100%}
input{background:#fffaf0;color:var(--ink);border:2px solid #bf945e;border-radius:10px;padding:11px;width:100%;user-select:text}
h3{margin:12px 0 4px}
.hint{top:14%;display:flex;align-items:center;gap:12px}
.hint button{color:#ffda74}
.meter{top:20px;min-width:min(370px,94vw)}
.total{top:140px;font-size:21px}
.action{bottom:24px;display:flex;gap:9px;padding:9px}
.action .cta{width:auto;margin:0}
@media(max-width:1000px){
 #wallet{gap:19px}.resource{min-width:119px;font-size:16px;gap:5px;height:38px}.resource:last-child{min-width:99px}.resource>svg{width:39px;left:-13px}.add{width:29px;height:30px}
 .big,#attack,#army{font-size:22px;padding:0 15px 4px 8px;height:63px;gap:5px}.big svg,#attack svg{width:43px}
 .camera button{width:34px}.top{gap:12px}.player{scale:.88;transform-origin:top left}.player:enabled:hover{scale:.9}
}
@media(max-width:740px){
 body{--pad:12px}.top{align-items:flex-start;flex-direction:row-reverse}.player,.player:enabled:hover{scale:.75}.info{min-width:79px}#wallet{flex-direction:column;gap:7px}.resource{min-width:113px;height:31px;border-radius:10px;font-size:15px}.resource>svg{width:34px}.add{height:26px;width:25px;border-radius:8px}.add svg{width:19px}
 .square,.side .square{width:45px;height:45px;border-radius:13px}.square svg{width:33px;height:33px}.side{top:104px;gap:29px}small{font-size:12px}em{width:14px;height:14px}
 .camera{bottom:89px}.camera button{height:29px;width:35px}.camera svg{width:21px}
 .big,#attack,#army{font-size:18px;padding:0 10px 4px 6px;height:54px;border-radius:14px;gap:3px}.big svg,#attack svg{width:35px}.right{gap:7px}.marker{width:39px;height:38px;border-radius:12px}.marker svg{width:28px}.hint{top:22%;font-size:14px}
 .action{flex-wrap:wrap;justify-content:center}.action .cta{font-size:16px;padding:0 9px 4px;height:47px}
 .row{padding:9px 8px;gap:6px}.row>svg{width:32px}
}
@media(max-height:530px){.camera{bottom:16px}.side{top:32%;gap:23px}.side .square{width:42px;height:42px}.side svg{width:33px}.player,.player:enabled:hover{scale:.67}.top{scale:.81;transform-origin:top right}.hint{top:17%}.meter{top:7px;padding:6px 12px}.action{bottom:9px}.marker{width:40px;height:38px}.marker svg{width:28px}}
@media(max-width:740px) and (max-height:530px){.camera{display:none}.top{scale:.74}}
@media(max-width:368px){.big,#attack,#army{font-size:16px;padding:0 7px 4px 5px}.big svg,#attack svg{width:30px}}
.health{width:114px;height:auto;display:block;background:#28375a;color:white;font-size:14px;padding:5px 8px;animation:none;box-shadow:0 3px #172242;border-radius:12px}.health:after{display:none}.health.aim{border-color:#ffdb34}.health .bar{margin:3px 0;height:7px;background:#642438}.health .bar span{background:#ff6151}.row button[data-do^="more"],.row button[data-do^="less"]{min-width:36px;padding:0 7px 4px;font-size:23px;height:39px;border-radius:11px}.meter{font-size:16px}.meter .bar{margin:4px 0}
@media(max-width:650px){.health{width:88px;font-size:12px}.meter{top:10px}.row button[data-do^="more"],.row button[data-do^="less"]{min-width:30px}}

</style></head>
<body>
<canvas id="sky"></canvas><canvas id="view" aria-label="Skyhold Isles, three-dimensional village. Drag to rotate and scroll to zoom."></canvas>
<div id="marks"></div><div id="hud">
<button class="player" data-do="profile" aria-label="Player profile"><span class="avatar" data-icon="helm" data-size="65"></span><strong id="level"></strong><span class="info"><b id="name">Captain</b><span class="rank"><i data-icon="cup" data-size="26"></i><span id="trophies"></span></span></span></button>
<div class="top"><div id="wallet"></div><button class="square blue" aria-label="Settings" data-do="settings" data-icon="gear"></button></div>
<div class="side"><button class="square blue" data-do="quests" aria-label="Quests"><i data-icon="quests" data-size="45"></i><em id="qdot"></em><small>Quests</small></button>
<button class="square blue" data-do="gifts" aria-label="Treasure"><i data-icon="chest" data-size="45"></i><em id="gdot"></em><small>Treasure</small></button></div>
<button class="big orange" id="attack" data-do="battle"><i data-icon="battle" data-size="62"></i>Battle</button>
<div class="right"><button class="big blue" id="army" data-do="army"><i data-icon="helm" data-size="48"></i>Army</button><button class="big lime" data-do="build"><i data-icon="hammer" data-size="57"></i>Build</button></div></div>
<div class="camera"><button aria-label="Rotate left" data-do="left" data-icon="rotate"></button><button aria-label="Zoom out" data-do="minus" data-icon="minus"></button><button aria-label="Center village" data-do="home" data-icon="home"></button><button aria-label="Zoom in" data-do="plus" data-icon="plus"></button><button aria-label="Rotate right" data-do="right" data-icon="rotate"></button><button class="full" aria-label="Enter fullscreen" data-do="full" data-icon="expand"></button></div>
<div id="combat" hidden></div><div id="toast" role="status"></div>
<dialog id="panel"></dialog>
<script>
window.startSkyhold = function (T) {
  const W = (() => {
const scene=new T.Scene(), camera=new T.OrthographicCamera(-15,15,10,-10,.1,160)
const canvas=document.querySelector('#view'),renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate=false
const sun=new T.DirectionalLight(0xfff2cd,2.17)
sun.position.set(-10,18,7);sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-15,right:15,top:15,bottom:-15,near:1,far:55})
sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.025;sun.shadow.bias=-.0003
scene.add(sun,new T.HemisphereLight(0xfffaff,0xc2caff,1.87))
const PI=Math.PI,tau=PI*2,{cos,sin}=Math
let seed=77
function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
const pick=a=>a[Math.floor(rand()*a.length)]
const group=(p,x=0,y=0,z=0,rot=0)=>{let g=new T.Group();g.position.set(x,y,z);g.rotation.y=rot;p.add(g);return g}
const mat=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.93})
const geoCache={}
function geom(key,fn){return geoCache[key]??=fn().toNonIndexed()}
const cube=geom('cube',()=>new T.BoxGeometry())
const rockGeo=new T.DodecahedronGeometry(1),oct=new T.OctahedronGeometry(1),ico=new T.IcosahedronGeometry(1)
function put(p,geo,c,x,y,z,w,h,d,r=0){let o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.y=r;o.userData.c=c;p.add(o);return o}
const box=(p,c,x,y,z,w,h,d,r)=>put(p,cube,c,x,y,z,w,h,d,r)
function cyl(p,c,x,y,z,b,t,h,n=10,r=0){return put(p,geom(n+':'+t/b,()=>new T.CylinderGeometry(t/b,1,1,n)),c,x,y,z,b,h,b,r)}
function blob(p,c,x,y,z,w,h=w,d=w,geo=rockGeo){return put(p,geo,c,x,y,z,w,h,d,rand()*tau)}
function beam(p,c,a,b,w,d=w){
 let v=new T.Vector3(...a),u=new T.Vector3(...b),mid=v.clone().lerp(u,.5)
 let o=box(p,c,...mid.toArray(),w,v.distanceTo(u),d);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),u.sub(v).normalize());return o
}
function bake(g,shade=true){
 g.updateWorldMatrix(true,true)
 const inv=g.matrixWorld.clone().invert(),v=new T.Vector3(),m=new T.Matrix4(),col=new T.Color(),xyz=[],colors=[]
 g.traverse(o=>{if(!o.isMesh)return
 let a=o.geometry.attributes.position
 m.multiplyMatrices(inv,o.matrixWorld);col.set(o.userData.c)
 for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(m);xyz.push(v.x,v.y,v.z);colors.push(col.r,col.g,col.b)}
 })
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
 let mesh=new T.Mesh(geo,mat);mesh.castShadow=shade;mesh.receiveShadow=shade;g.clear();g.add(mesh);return mesh
}
const stone=0xffebc4,gray=0x778299,dark=0x413241,wood=0x9c512a,log=0x703520,honey=0xe48a42,gold=0xffb518,light=0xffdd54,red=0xdc3425,blue=0x1756cc,sky=0x359dff,navy=0x223777,purple=0xb52dff
const lawn=[0x8ece38,0x9bdc41,0x95d539,0x85c836],leaf=[0x188454,0x25974c,0x49b143,0x63bb36],slate=[0x67758d,0x8892a3,0x99a2ab,0x717589]
function tree(p,x,z,s,y=0){
 let t=group(p,x,y,z);t.scale.setScalar(s)
 cyl(t,log,0,.47,0,.15,.115,.94,7)
 let k=rand()>.48
 ;[k?0x11694b:0x198041,k?0x128453:0x36a439,k?0x1a995b:0x67bc34].forEach((c,i)=>{
 cyl(t,c,0,1+i*.49,0,.79-.129*i,.04,1.16,8,i*.38)})
}
function bush(p,x,z,s,y=0){for(let i=0;i<4;i++)blob(p,pick(leaf),x+(rand()-.5)*s,y+s*.23,z+(rand()-.5)*s,s*(.32+rand()*.25))}
function isle(p,rx,rz,n,depth){
 const ring=Array.from({length:n},(_,i)=>{let a=i*tau/n,k=.962+.075*rand();return [cos(a)*k*rx,sin(a)*k*rz]})
 let layers=[[1,0,lawn],[1.005,-.34,[0x76af31,0x679b2f,0x76ba31]],[.98,-.58,[0x9a673c,0xb58852]],[.96,-.83,[0x805039,0x875739]],[.9,-depth*.54,[0x726071,0x594f62,0x706572,0x766471]],[.68,-depth*.83,[0x47405a,0x514962,0x64536a]],[.03,-depth,[0x393551]]]
 let prev=ring.map(()=>[0,0,0])
 for(let [k,y,cs] of layers){
 let next=ring.map(([x,z])=>[x*k,y*(1+(rand()-.5)*.31),z*k])
 for(let i=0;i<n;i++){
 let j=(i+1)%n
 for(let pts of [[prev[i],next[j],next[i]],[prev[i],prev[j],next[j]]]){
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3))
 put(p,geo,pick(cs),0,0,0,1,1,1)
 }}
 prev=next
 }
 return ring
}
const terrain=group(scene)
const edge=isle(terrain,11.4,9.2,62,4.8)
edge.forEach(([x,z],i)=>{
 if(z>7.2&&x>-4.2&&x<-.6)return
 let s=.53+rand()*.7
 blob(terrain,pick([0x655465,0x796774,0x605466,0x4d465e]),x*.87,-1.63,z*.88,s,1.06+rand()*1.75,s,ico)
 if(rand()<.56){bush(terrain,x*.97,z*.97,.45+rand()*.5,-.19)
 for(let j=0;j<rand()*6;j++)blob(terrain,pick(leaf),x,-.32-j*.23,z,.29-j*.023,.31,.26,ico)}
 if((z<1.5||Math.abs(x)>7.4)&&Math.abs(x-.4)>1.3){
 tree(terrain,x*.89,z*.89,.46+rand()*.83)
 if(z<0||rand()<.4)tree(terrain,x*.77+.45,z*.77,.46+rand()*.68)
 }else if(i%2===0)blob(terrain,pick(slate),x*.94,.09,z*.94,.32+rand()*.42)
})
function path(x,z,X,Z,w=1){
 let n=Math.ceil(Math.hypot(X-x,Z-z)*3)
 for(let i=0;i<=n;i++){
 let a=i/n,b=x+(X-x)*a,c=z+(Z-z)*a
 cyl(terrain,pick([0xeebc70,0xf0bf77,0xefbc72]),b,.019+rand()*.012,c,w*.59,w*.58,.033,8,rand()).scale.z*=.96
 if(rand()>.22)blob(terrain,pick([0xffd996,0xcf975b]),b+(rand()-.5)*w,.055,c+(rand()-.5)*w,.09+rand()*.13,.023,.11)
 }}
path(0,1,0,4.2,1.58);path(0,3.9,-5.5,3.7);path(-5.5,3.7,-5.8,-1.2);path(-5.8,-1.2,5.8,-1.2);path(5.8,-1.2,5.5,3.7);path(5.5,3.7,0,3.9);path(0,4,2.2,8,1.26)
for(let i=0;i<470;i++){
 let x=rand()*21-10.5,z=rand()*16.6-8.3
 if((x/10.6)**2+(z/8.6)**2>1||Math.abs(z-3.8)<.62||Math.abs(Math.abs(x)-5.6)<.71||Math.abs(z+1)<.63||Math.abs(x)<1||Math.abs(x-1)<1.6&&z>4)continue
 cyl(terrain,pick([0x80c332,0xace548,0x96d038]),x,.009,z,.07+rand()*.19,.14,.014,6)
 if(i%4===0)for(let j=0;j<4;j++)blob(terrain,pick([0xfffbdb,0xffd125,0xfc762c,0xffffff]),x+rand()*.43,.083,z+rand()*.42,.078,.089,.078,ico)
 else for(let j=0;j<3;j++)cyl(terrain,pick([0x67a629,0x70b336]),x+rand()*.26,.09,z+rand()*.24,.056,0,.13+rand()*.16,4)
}
function fence(x,z,r,n){
 let p=group(terrain,x,0,z,r)
 for(let i=0;i<=n;i++){box(p,wood,i*.69,.31,0,.14,.62,.15);box(p,honey,i*.69,.63,0,.16,.06,.17)}
 for(let y of [.21,.45])box(p,honey,n*.345,y,0,n*.69,.1,.087)
}
fence(-7.6,5.3,-.48,4);fence(3.9,6.88,.39,4);fence(-8.4,2.65,1.41,4);fence(7.8,2.9,1.54,4);fence(-6.4,-4.55,0,5);fence(3,-4.5,0,5)
for(let [x,z] of [[-7,4.6],[7.4,3],[-8,-2],[7,-3],[-3.9,6.7],[3.6,6.9],[-8.6,1.1],[8.6,.8],[-3,-4],[3,-4]]){
 bush(terrain,x,z,.94);blob(terrain,pick(slate),x+.59,.19,z+.15,.54,.51,.47);tree(terrain,x-.51,z-.29,.47+rand()*.34)
}
// Spring and waterfall
for(let i=0;i<14;i++){
 let z=5.92+i*.24,x=-2.56+.13*sin(i*.49)
 cyl(terrain,0x2ac9f6,x,.065,z,1.24,1.24,.078,12)
 for(let j of [-1,1])if(i%2===0)blob(terrain,pick(slate),x+j*1.18,.138,z,.19+rand()*.29)
}
for(let i=0;i<13;i++){
 let x=-3.64+i*.184
 box(terrain,pick([0x3ddaff,0x69eaff,0x22c8f7,0x24b6ef]),x,-4.97,8.99+.1*rand(),.23,10.14,.65)
 blob(terrain,0xc5faff,x,.086,9.21,.18,.13,.26)
}
let pier=group(terrain,2.1,0,7.61,-.18)
for(let i=0;i<11;i++)box(pier,i%2?honey:0xcb7537,0,.16,i*.34,1.93+rand()*.18,.23,.316)
for(let j of [-1,1])for(let i=0;i<3;i++){
 let z=.25+i*1.52
 cyl(pier,wood,j*.93,.04,z,.133,.134,1.56,8)
 cyl(pier,0xffcf89,j*.93,.82,z,.139,.139,.05,8)
 cyl(pier,0xf2bc68,j*.93,.62,z,.152,.152,.134,8)
 if(i<2)for(let k of [0,1])beam(pier,0x804327,[j*.93,k?.36:.62,z+k*.76],[j*.93,k?.62:.36,z+(k+1)*.76],.066)
}
bake(terrain)

const world=group(scene)
let animations=[],picks=[],markers=[],foes=false
function moving(p,x,y,z,fn){let a=group(p,x,y,z);animations.push(()=>fn(a,performance.now()/1000));return a}
function flag(p,x,y,z,color=red){
 cyl(p,wood,x,y+.6,z,.048,.04,1.26,8);blob(p,gold,x,y+1.29,z,.108)
 let a=moving(p,x,y+1.16,z,(g,t)=>{g.rotation.y=.24*sin(t*2.8+x);g.rotation.z=.055*sin(t*3.4+z)})
 for(let i=0;i<10;i++)box(a,color,.058+.103*i,-.24+.06*sin(i*.62),.08*sin(i*.83),.115,.55-.027*i,.057)
 bake(a,false)
}
function slit(p,x,y,z,w=.22,h=.46){
 box(p,dark,x,y,z,w,h,.06);cyl(p,dark,x,y+h/2,z,w/2,w/2,.062,10).rotation.x=PI/2
 box(p,stone,x,y-h/2,z,w*1.45,.08,.1)
}
function gate(p,x,y,z,s){
 const a=group(p,x,y,z);a.scale.setScalar(s)
 for(let [c,r,d] of [[0xb78457,.73,0],[dark,.61,.04],[wood,.51,.08]]){
 box(a,c,0,.45,d,r*2,.91,.13);cyl(a,c,0,.9,d,r,r,.14,14).rotation.x=PI/2
 }
 for(let i=-2;i<=2;i++)box(a,log,i*.186,.62,.159,.027,1.18,.03)
 for(let h of [.26,.94])box(a,dark,0,h,.18,1.06,.089,.05)
 blob(a,gold,.13,.64,.21,.08)
}
function roof(p,x,y,z,r,h,c,b){
 cyl(p,b,x,y,z,r*1.02,r*1.02,.15,8,PI/8)
 for(let i=0;i<3;i++){let a=1-i*.315;cyl(p,c,x,y+h*(i+.5)/3,z,r*(a+.045),r*(a-.315),h/3+.026,8,PI/8)}
 cyl(p,gold,x,y+h,z,.116*r,.069*r,.24,8);blob(p,gold,x,y+h+.16,z,.115*r)
}
function tower(p,x,z,h,r,c,b){
 let t=group(p,x,0,z)
 cyl(t,0x9e8e85,0,.29,0,r*1.07,r,.56,8,PI/8);cyl(t,stone,0,h*.5,0,r,r*.91,h,8,PI/8)
 for(let a of [0,PI/2,-PI/2,PI])slit(group(t,0,0,0,a),0,h-.69,r*.88,r*.33,.48)
 cyl(t,0xc99860,0,h-.27,0,r*.92,r*1.16,.27,8,PI/8)
 cyl(t,stone,0,h-.076,0,r*1.15,r*1.15,.24,8,PI/8)
 cyl(t,gold,0,h+.09,0,r*1.17,r*1.17,.11,8,PI/8)
 roof(t,0,h+.21,0,r*1.32,r*1.99,c,b)
}
function castle(p,base){
 let c=foes?red:blue,b=foes?0x81263b:navy
 box(p,gray,0,.15,0,4.28,.3,3.42)
 box(p,stone,0,1.16,0,3.86,2.1,2.99)
 box(p,0xba865b,0,1.88,0,4,.16,3.13)
 box(p,stone,0,2.12,0,4.08,.35,3.23)
 for(let i=-3;i<=3;i++)for(let j of [-1,1])box(p,stone,i*.54,2.45,j*1.47,.32,.39,.33)
 box(p,stone,0,2.76,-.48,2.27,1.6,1.79)
 for(let i=-1;i<=1;i++)slit(p,i*.58,2.91,.43,.26,.52)
 box(p,gold,0,3.48,-.48,2.43,.16,1.91)
 for(let i=0;i<4;i++)box(p,c,0,3.68+i*.254,-.48,2.76-i*.44,.32,2.24-i*.44)
 box(p,gold,0,4.62,-.48,1.22,.09,.52)
 flag(base,0,4.59,-.48,foes?0x341d54:red)
 for(let s of [-1,1]){
 tower(p,s*1.68,-1.15,3.21,.61,c,b);tower(p,s*1.86,1.34,2.41,.61,c,b)
 box(p,c,s*.994,1.45,1.56,.4,.98,.095)
 box(p,gold,s*.994,1.9,1.61,.51,.084,.14)
 box(p,light,s*.994,1.46,1.624,.183,.183,.043).rotation.z=.785
 }
 gate(p,0,.1,1.54,1.13)
 for(let i=0;i<3;i++)box(p,0xc0b6a2,0,.09+i*.092,2.31-i*.27,1.71,.19,.324)
 for(let side of [-1,1]){
 let wall=group(p,side*2.58,0,.04)
 for(let i=-3;i<=3;i++){
 box(wall,0x9e9390,0,.35,i*.567,.46,.67,.55)
 box(wall,stone,0,.72,i*.567,.49,.15,.56)
 box(wall,stone,0,.88,i*.567,.45,.22,.33)
 }}
}
function house(p,w,d,h,c){
 box(p,0x827987,0,.18,0,w+.2,.36,d+.15)
 box(p,0xffcd87,0,h/2+.17,0,w,h,d)
 for(let s of [-1,1])for(let j of [-1,1])box(p,wood,(w-.08)/2*s,h/2+.09,j*d/2,.175,h+.18,.19)
 for(let j of [-1,1]){
 let a=group(p,0,h+.85,0);a.rotation.z=j*.636
 for(let k=0;k<4;k++)box(a,c,-j*(.12+k*.222),-k*.043,0,.35,.2,d+.5)
 }
 for(let i=0;i<5;i++)box(p,honey,0,h+.19+i*.145,0,w*(1-i*.186),.174,d)
 for(let s of [-1,1])beam(p,wood,[0,h+.986,d/2+.24],[s*(w/2+.24),h+.02,d/2+.24],.162)
 box(p,c,0,h+.98,0,.224,.21,d+.56)
}
function mill(p,base){
 cyl(p,wood,0,.22,0,1.03,.96,.44,10)
 cyl(p,stone,0,1.29,0,.91,.66,2.06,10);roof(p,0,2.39,0,1.031,1.17,0xe44423,0x8c3826)
 for(let y of [.52,1.67,2.27])cyl(p,wood,0,y,0,1.01-y*.115,1.01-y*.115,.109,10)
 gate(p,0,.05,.84,.69)
 let sail=moving(base,0,2.32,1.02,(g,t)=>g.rotation.z=t*.41)
 for(let j=0;j<4;j++){
 let a=group(sail);a.rotation.z=j*PI/2;box(a,wood,0,.91,0,.116,1.92,.112)
 box(a,0xfff6d8,.217,1.24,0,.36,1.23,.07);for(let y of [.69,1.12,1.51,1.82])box(a,honey,.202,y,.046,.463,.056,.05)
 }
 blob(sail,gold,0,0,.06,.24);bake(sail,false)
 for(let i=0;i<3;i++){let x=-1.24-.52*i
 box(p,0x985833,x,.054,0,.49,.15,2.42)
 for(let j=0;j<10;j++)blob(p,pick([0xffc326,0xffdf50,0xffa726]),x,.257,j*.23-1,.28,.39,.25,ico)}
}
function mine(p){
 for(let i=0;i<22;i++){let a=i*2.4,r=1.18*(1-i/31);blob(p,pick(slate),r*cos(a),.31+i*.081,r*sin(a)-.39,.69+rand()*.28,.7,.72)}
 box(p,dark,0,.72,.91,1.68,1.42,.49)
 for(let i of [-1,1]){
 box(p,wood,i*.83,.79,1.19,.239,1.62,.32).rotation.z=i*.135
 box(p,gray,i*.43,.105,1.83,.091,.09,1.49)
 for(let j=0;j<4;j++)box(p,wood,0,.05,1.31+j*.39,1.3,.12,.167)
 }
 box(p,honey,0,1.57,1.21,2.44,.31,.4)
 for(let i=0;i<22;i++){let a=rand()*tau
 blob(p,pick([0xff9a09,0xffcc00,0xffde35]),1.18*cos(a),1.56+rand()*.76,1.11*sin(a)-.32,.19+rand()*.22,.45,.256,ico)}
 let cart=group(p,1.42,0,1.45,.21)
 box(cart,wood,0,.55,0,1.08,.65,.87)
 for(let y of [.31,.74])box(cart,dark,0,y,0,1.13,.1,.92)
 for(let j of [-1,1])cyl(cart,dark,j*.36,.22,.47,.211,.211,.11).rotation.x=PI/2
 for(let i=0;i<11;i++)blob(cart,pick([light,gold]),rand()*.84-.42,.94,rand()*.69-.35,.24)
}
function well(p){
 for(let [x,z,s] of [[-.91,-.46,.71],[.95,-.45,.78],[0,.42,1]]){
 let t=group(p,x,0,z);t.scale.setScalar(s)
 cyl(t,navy,0,.29,0,1.01,.97,.51,12);cyl(t,gold,0,.55,0,.98,.94,.16,12)
 blob(t,0xa223ee,0,1.31,0,.96,1.12,.96)
 cyl(t,0xd641ff,0,1.73,0,.89,.64,.54,12);cyl(t,0xf484ff,0,2.046,0,.649,.35,.2,12)
 cyl(t,gold,0,2.22,0,.43,.43,.15);cyl(t,navy,0,2.34,0,.33,.27,.17)
 blob(t,0xe967ff,0,2.68,0,.29,.41,.29,oct)
 for(let j=0;j<6;j++){let a=group(t,0,0,0,j*PI/3)
 box(a,gold,0,1,.92,.108,.85,.12);blob(a,light,0,1.42,.92,.117,.23,.113,oct)}
 blob(t,0xffcaff,-.365,1.83,.655,.108,.21,.117)
 }}
function camp(p,base){
 house(p,2.12,1.85,1.23,red);gate(p,0,.084,.95,.846)
 for(let s of [-1,1]){
 flag(base,s*1.24,1.21,.77)
 box(p,wood,s*1.34,.39,.98,.16,.77,.17)
 cyl(p,0x9a3628,s*1.34,.82,1.11,.404,.404,.14,8).rotation.x=PI/2
 cyl(p,gold,s*1.34,.82,1.19,.27,.27,.04,8).rotation.x=PI/2
 }
 for(let i=0;i<8;i++)blob(p,gray,.43*cos(i*.785),.13,1.86+.36*sin(i*.785),.17)
 let flame=moving(base,0,.19,1.86,(g,t)=>g.scale.y=.86+sin(t*10)*.16)
 blob(flame,0xff6810,0,.21,0,.31,.43,.31,ico);blob(flame,0xffdf19,0,.19,.148,.22,.36,.2,ico);bake(flame,false)
}
function spire(p){tower(p,0,0,2.29,.93,foes?0x932050:0x1168cb,navy);gate(p,0,0,.877,.74)}
function shrine(p){for(let i=0;i<3;i++)cyl(p,i===1?gold:gray,0,.18+i*.26,0,1.18-i*.21,1.12-i*.22,.29,8)
 for(let j=-1;j<2;j++)blob(p,j?0x1eb471:0x30f284,.54*j,1.41-.26*Math.abs(j),0,.49,j?.71:1.1,.51,oct)}
const models={castle,mill,mine,well,camp,spire,shrine}
const slots=[[0,-.92,-.13],[-5.57,-1.54,.31],[5.51,-1.57,-.37],[-4.95,3.51,.34],[4.99,3.69,-.39],[-3.04,-4.66,.26],[3.04,-4.66,-.22],[.08,6.35,-.14],[-8.21,.99,.46],[8.27,1,-.29]]
let modelsOnMap=[]
function model(i,type,level,enemy=false){
 foes=enemy
 let [x,z,r]=slots[i],base=group(world,x,0,z,r),p=group(base)
 models[type](p,base)
 if(level>1)for(let j=0;j<Math.min(level-1,5);j++)blob(p,gold,(j-(Math.min(level-1,5)-1)/2)*.3,.21,type==='castle'?2.55:1.48,.136,.215,.136,oct)
 let m=bake(p);m.userData.id=i;picks.push(m);modelsOnMap[i]=base;renderer.shadowMap.needsUpdate=true
 return base
}
function clear(){
 world.traverse(o=>{if(o.isMesh)o.geometry.dispose()});world.clear();animations=[];picks=[];markers=[];modelsOnMap=[];renderer.shadowMap.needsUpdate=true
}
function marker(el,x,y,z){markers.push({el,pos:new T.Vector3(x,y,z)})}
function person(x,z,i=0,role=0){
 let root=group(world,x,.07,z),p=group(root),c=[blue,0x8b29b6,0xc23817][role]
 box(p,log,-.103,.12,0,.15,.23,.18);box(p,log,.103,.12,0,.15,.23,.18)
 cyl(p,c,0,.36,0,.22,.184,.36,7);blob(p,0xffb774,0,.66,0,.233)
 cyl(p,c,0,.794,0,.274,.19,.229,8);cyl(p,gold,0,.709,0,.271,.271,.054,8)
 blob(p,red,0,.96,-.055,.093,.177,.18)
 for(let s of [-1,1]){blob(p,dark,s*.091,.634,.199,.031,.054,.036);blob(p,0xffbc73,s*.228,.396,.034,.087)}
 box(p,c,0,.39,-.19,.41,.45,.066).rotation.x=-.26
 if(role===1){cyl(p,wood,.294,.52,.073,.026,.026,1.02,6);blob(p,purple,.294,1.07,.073,.12,.17,.12,oct)}
 if(role===2){cyl(p,gold,0,.39,.207,.23,.23,.11,8).rotation.x=PI/2;root.scale.setScalar(1.19)}
 bake(p,false)
 animations.push(()=>{let t=performance.now()*.007+i*12;p.position.y=Math.abs(sin(t))*.096;p.rotation.z=.094*sin(t)})
 return root
}
function villagers(){
 for(let i=0;i<9;i++){
 let a=person(0,0,i,i%3);a.scale.setScalar(.76)
 animations.push(()=>{let t=performance.now()*.00029+i*3.7
 if(i<5){a.position.x=3.71*sin(t);a.position.z=3.68+.55*cos(i*5);a.rotation.y=cos(t)>0?1.34:-1.34}
 else{a.position.x=(i%2?1:-1)*(3.71+.25*cos(i));a.position.z=.53+2.33*sin(t);a.rotation.y=cos(t)>0?0:PI}
 })
 }}

// Floating scenery
let far=group(scene),islands=[]
for(let [x,y,z,s] of [[-14,1,-7,.24],[14,.4,-7,.22],[-17,-3,4,.18],[18,-4,3,.27],[-9,2.5,-11,.105],[7,2,-12,.125]]){
 let p=group(far,x,y,z);p.scale.setScalar(s);isle(p,10,8,19,9)
 for(let j=0;j<13;j++)tree(p,rand()*12-6,rand()*8-4,1+rand()*1.9)
 let m=bake(p,false);m.material=mat.clone();m.material.transparent=true;m.material.opacity=.68;islands.push(p)
}
let balloon=group(scene,-10.58,3,-3)
for(let j=0;j<12;j++){
 let a=group(balloon,0,0,0,j*PI/6)
 blob(a,j%2?0xfff0bf:0xf04b33,0,1.08,.55,.335,1.21,.553)
 if(!(j%3))beam(a,log,[0,-.68,.24],[0,.55,.67],.034)}
cyl(balloon,wood,0,-.776,0,.294,.363,.41,8);cyl(balloon,honey,0,-.57,0,.398,.398,.087,8);cyl(balloon,gold,0,.05,0,.37,.37,.18)
bake(balloon,false)
let mist=[]
for(let i=0;i<45;i++){
 let a=group(scene,-3.71+rand()*2.38,0,9.42+rand()*.081)
 blob(a,0xe0ffff,0,0,0,.038+rand()*.04,.167+rand()*.24,.053,ico);bake(a,false);mist.push(a)
}
let yaw=0,pitch=.604,zoom=1,goal=1,angle=0,tilt=pitch,cx=0,cz=0,focusX=0,focusZ=0
function home(){angle=Math.round(yaw/tau)*tau;goal=1;tilt=.604;focusX=focusZ=0}
function magnify(k){goal=T.MathUtils.clamp(goal*k,.71,2.6)}
function turn(k){angle+=k*PI/4}
function focus(i){focusX=slots[i][0]*.76;focusZ=slots[i][1]*.8;goal=1.45}
let ray=new T.Raycaster(),mouse=new T.Vector2(),touches=new Map(),drag=false,dist=0
function hit(e){mouse.set(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);ray.setFromCamera(mouse,camera);return ray.intersectObjects(picks,false).find(i=>i.object.parent.parent.visible)?.object.userData.id}
const gap=()=>{let [a,b]=touches.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,e);drag=touches.size>1;if(drag)dist=gap()}
canvas.onpointermove=e=>{
 let from=touches.get(e.pointerId)
 if(!from){canvas.style.cursor=hit(e)!=null?'pointer':'grab';return}
 let dx=e.clientX-from.clientX,dy=e.clientY-from.clientY
 if(Math.abs(dx)+Math.abs(dy)<4&&!drag)return
 drag=true;touches.set(e.pointerId,e)
 if(touches.size>1){let d=gap();magnify(d/(dist||d));dist=d;return}
 if(e.shiftKey||e.buttons===2){focusX=T.MathUtils.clamp(focusX-(dx*cos(angle)+dy*sin(angle))*.022,-8,8);focusZ=T.MathUtils.clamp(focusZ+(dx*sin(angle)-dy*cos(angle))*.022,-6,6)}
 else{angle-=dx*.006;tilt=T.MathUtils.clamp(tilt+dy*.004,.28,1.23)}
}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointercancel=e=>touches.delete(e.pointerId)
canvas.onpointerup=e=>{touches.delete(e.pointerId);if(!drag)canvas.dispatchEvent(new CustomEvent('pick',{detail:hit(e)??-1}))}
canvas.onwheel=e=>{if(!document.hasFocus())return;e.preventDefault();magnify(Math.exp(-e.deltaY*.0012))}
let span
function resize(){
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(innerWidth,innerHeight,false)
 span=Math.max(16.65,25.55*innerHeight/innerWidth)
}
resize();window.addEventListener('resize',resize)
let last=0
function frame(ms){
 requestAnimationFrame(frame)
 if(!window.skyholdVisible||ms-last<15)return
 let f=1-Math.exp(-Math.min(60,ms-last)*.012);last=ms
 let time=ms/1000
 yaw+=(angle-yaw)*f;pitch+=(tilt-pitch)*f;zoom+=(goal-zoom)*f;cx+=(focusX-cx)*f;cz+=(focusZ-cz)*f
 let h=span/zoom/2,w=h*innerWidth/innerHeight
 Object.assign(camera,{left:-w,right:w,top:h,bottom:-h});camera.updateProjectionMatrix()
 let y=-.65+(zoom-1)*1.37
 camera.position.set(cx+cos(pitch)*sin(yaw)*50,y+sin(pitch)*50,cz+cos(pitch)*cos(yaw)*50)
 camera.lookAt(cx,y,cz);camera.updateMatrixWorld()
 far.rotation.y=yaw;balloon.position.y=3.2+.32*sin(time*.76);balloon.rotation.z=sin(time*.62)*.064
 mist.forEach((g,i)=>{g.position.y=.13-((time*4.38+i*1.22)%10)})
 for(let fn of animations)fn()
 for(let {el,pos} of markers){let a=pos.clone().project(camera);el.style.left=(a.x+1)*50+'%';el.style.top=(1-a.y)*50+'%'}
 renderer.render(scene,camera)
}
requestAnimationFrame(frame)


    window.addEventListener('pagehide', () => {
      renderer.dispose()
      renderer.forceContextLoss()
    }, {once:true})
    return {slots,model,clear,marker,person,villagers,home,turn,magnify,
            get modelsOnMap(){ return modelsOnMap }}
  })()
const art={
gold:'<g transform="rotate(18 32 32)"><ellipse fill="#e27a10" cx="32" cy="34" rx="25" ry="27"/><ellipse fill="#ffda32" stroke="#893f14" cx="32" cy="30" rx="25" ry="26"/><circle fill="#f59c11" stroke="#ffee71" cx="32" cy="30" r="19"/><path fill="#ffeb48" stroke="#da7110" d="M32 14 45 27 32 46 19 27Z"/><path stroke="none" fill="#fff589" d="M32 15v15l-12-3Z"/></g><path fill="none" stroke="white" d="M14 20Q17 13 25 11"/>',
mana:'<path fill="#7b24ce" d="M32 3C28 16 9 27 9 41a23 20 0 0 0 46 0C55 27 40 17 32 3Z"/><path fill="#d650ff" stroke="none" d="M32 9C25 22 13 29 13 40c1 16 29 17 35 2 4-8-9-20-16-33"/><path stroke="#ffa8ff" stroke-width="6" d="M20 39q1-5 6-10"/><circle fill="white" stroke="none" cx="28" cy="24" r="3"/>',
gem:'<path fill="#0ba453" d="M4 25 17 8h31l13 17-29 33Z"/><path fill="#74ff42" stroke="#14562e" stroke-width="2" d="M5 25h55L47 10H18Z"/><path fill="#45ef48" stroke="none" d="M19 26h26L32 55Z"/><path fill="#bcff78" stroke="none" d="M20 24 28 10h8l9 14Z"/><path fill="#efffbf" stroke="none" d="M8 24 19 11h8l-9 13Z"/>',
cup:'<path fill="#ffc41b" d="M20 15H4q0 22 21 23h13q21-1 22-23H45v7h7q-2 8-11 8H22q-9 0-10-8h8Z"/><path fill="#ffb611" d="M15 8h34c0 22-5 30-13 33v7l9 4v5H19v-5l9-4v-7Q15 37 15 8Z"/><path stroke="#ffef7c" d="M21 15q0 13 5 16"/><path fill="#ffe559" d="M13 7h38v7H13Z"/>',
helm:'<path fill="#d53320" d="M31 16C24 4 46-3 57 9 48 6 46 15 48 19Z"/><path fill="#628bc3" d="M10 34Q10 12 32 11q22 1 22 23l3 16-14 8-11-5-12 5-13-8Z"/><path fill="#162548" d="M12 32 32 38 53 32 51 43 40 46 38 57 26 57 23 46 13 43Z"/><path fill="#b7dcff" stroke="none" d="M14 29Q17 13 33 14l-7 4-4 12Z"/><path fill="#ffbd24" d="M26 12 32 8l6 4-3 22 21-6v7l-19 7-5 18-5-18-19-7v-7l21 6Z"/><path stroke="#fff6a1" d="m31 15 1 14"/>',
hammer:'<g transform="rotate(38 32 32)"><rect x="25" y="16" width="14" height="46" rx="4" fill="#b75921"/><path stroke="#ffb940" d="M30 32v23"/><path fill="#a1bed7" d="M7 7h45l5 5v15l-5 4H7Z"/><path fill="#e6f8ff" stroke="none" d="M9 9h41l5 5H9Z"/><path fill="#5d759b" stroke="none" d="M9 23h46v3l-4 3H9Z"/><rect x="21" y="5" width="19" height="28" rx="3" fill="#ffac21"/><path fill="#fff085" stroke="#995526" d="m30 11 6 8-6 7-6-7Z"/></g>',
quests:'<path fill="#b26b24" d="M11 15Q10 4 18 5h37q9 0 5 13H38L20 52H7Z"/><path fill="#ffe6a2" d="M53 5Q47 5 48 16l-3 37-4 5H13L17 9l-3-4Z"/><path fill="#edac54" d="M38 58H10Q2 57 5 45h32q-3 9 5 12Z"/><path stroke="#a96a35" d="M24 16h16M23 23h13M22 30h11"/><path fill="#e12725" d="M39 39 34 57l8-4 6 6 2-20Z"/><circle cx="45" cy="37" r="10" fill="#ff4730"/><circle cx="45" cy="37" r="5" fill="#ffd557" stroke="none"/>',
gear:'<path fill="#fff9e8" d="M26 5h12l2 7 6 3 7-3 6 11-6 5v8l6 5-6 11-7-3-6 3-2 7H26l-2-7-6-3-7 3-6-11 6-5v-8l-6-5 6-11 7 3 6-3Z"/><circle cx="32" cy="32" r="10" fill="#5679a6"/>',
chest:'<path d="M5 30V19Q5 8 17 8h30q12 0 12 11v11Z" fill="#bf5525"/><path fill="#894221" d="M6 30h52v25H6Z"/><path fill="#ffbe22" d="M8 9h9v45H8zM47 9h9v45h-9z"/><path fill="#ffdd41" d="M3 25h58v9H3zM4 49h56v8H4z"/><path fill="#ffbf21" d="M23 25h18v16H23Z"/><circle cx="32" cy="32" r="3"/>',
plus:'<path fill="white" d="M24 8h16v16h16v16H40v16H24V40H8V24h16Z"/>',
minus:'<path fill="white" d="M7 24h50v16H7Z"/>',
rotate:'<path fill="#fff" stroke="none" d="M6 34c0-15 21-22 40-15V9l14 16-17 10 2-9C29 20 14 27 14 34s15 11 27 8l3 7C25 55 6 47 6 34"/>',
home:'<path fill="white" d="M3 30 32 6l29 24-8 1v25H37V40H27v16H11V31Z"/>',
expand:'<path fill="white" d="M6 6h20v10H16v10H6Zm32 0h20v20H48V16H38ZM6 38h10v10h10v10H6Zm42 0h10v20H38V48h10Z"/>'
}
let blade='<path fill="#bd7731" d="M27 39h10v23H27Z"/><path fill="#accbea" d="M24 37V10l8-10 8 10v27Z"/><path fill="white" stroke="none" d="M26 35V11l6-8v32Z"/><rect x="15" y="35" width="34" height="8" rx="3" fill="#ffc21d"/><path fill="#ffd12c" d="m32 32 7 7-7 7-7-7Z"/><path stroke="#ffdc64" d="M28 56h8"/>'
art.battle='<g transform="rotate(-43 32 32)">'+blade+'</g><g transform="rotate(43 32 32)">'+blade+'</g>'
const icon=(n,s=36)=>'<svg aria-hidden="true" width="'+s+'" height="'+s+'" viewBox="0 0 64 64" fill="#39233a" stroke="#302238" stroke-width="3.3" stroke-linejoin="round" stroke-linecap="round">'+art[n]+'</svg>'

const $=s=>document.querySelector(s),num=n=>Math.floor(n).toLocaleString('en-US')
for(let el of document.querySelectorAll('[data-icon]'))el.innerHTML=icon(el.dataset.icon,+(el.dataset.size||36))
function clouds(){
 const c=$('#sky'),ctx=c.getContext('2d'),w=c.width=innerWidth*1.5,h=c.height=innerHeight*1.5
 let seed=42,r=()=>((seed=seed*16807%2147483647)/2147483647)
 function cloud(x,y,s,alpha){
 ctx.globalAlpha=alpha
 for(let j=0;j<13;j++){
 let a=(j*5%13)/12,xx=x+(a-.5)*s*3.55,yy=y+s*(r()*.27-.15),size=s*(.23+r()*.53)*(.5+Math.sin(a*Math.PI)*.65)
 let fill=ctx.createLinearGradient(xx,yy-size,xx,yy+size);fill.addColorStop(0,'#fff');fill.addColorStop(.53,'#eefbff');fill.addColorStop(1,'#b4e3ff')
 ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(xx,yy,size*1.29,size,0,0,Math.PI*2);ctx.fill()
 }}
 for(let i=0;i<20;i++)cloud(w*r(),h*(.02+r()*.82),w*(.025+r()*.052),.18)
 for(let [x,y,s,a] of [[.21,.18,.068,.72],[.76,.22,.08,.62],[.01,.51,.091,.84],[1,.58,.112,.88],[.18,.93,.149,.86],[.89,.94,.142,.9],[.53,1.08,.11,.76]])cloud(w*x,h*y,w*s,a)
}
clouds();window.addEventListener('resize',clouds)
let S={name:'Captain',gold:2450,mana:1280,gem:75,trophies:120,xp:0,wins:0,collect:0,up:0,built:0,army:[1,1,1],chest:0,sound:true,done:[],town:['castle','mine','well','mill','camp'].map((type,i)=>({type,lv:1,last:Date.now()-80000}))}
const key='pixel-perfect:skyhold:v1'
try{Object.assign(S,JSON.parse(localStorage.getItem(key)))}catch{}
function save(){try{localStorage.setItem(key,JSON.stringify(S))}catch{}}
const types={
castle:['Sky Keep','cup','Powers every squad and raises the building level limit.',700],
mine:['Gold Mine','gold','Produces gold for construction and upgrades.',300],
well:['Arcane Well','mana','Produces mana for troop training.',300],
mill:['Windmill','gold','Sells grain for extra gold.',240],
camp:['Barracks','helm','Adds a recruit to each raid per level.',500],
spire:['Storm Tower','battle','Strikes the enemy every two seconds during raids.',600],
shrine:['Gem Garden','gem','Grows gems for the trading post.',900]}
const troops=[['Knights','helm','Steady damage'],['Mages','mana','High damage'],['Guardians','gear','Extra health']]
const quests=[['First harvest','Collect from two buildings','collect',2,15],['Higher ground','Upgrade a building','up',1,20],['Island architect','Build a new structure','built',1,20],['Cloud raider','Win your first raid','wins',1,25],['Sky captain','Win five raids','wins',5,60]]
const panel=$('#panel'),marks=$('#marks'),combat=$('#combat')
let raid=null,place=null,ac,timer
const money=(k,n)=>icon(k,24)+num(n)
const level=()=>1+Math.floor(S.xp/100)
const count=t=>S.town.reduce((n,b)=>n+(b?.type===t?b.lv:0),0)
const rank=()=>count('castle')
function beep(p=450){
 if(!S.sound)return
 try{ac??=new AudioContext();if(ac.state==='suspended')ac.resume()
 let o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=p;o.frequency.exponentialRampToValueAtTime(p*1.47,ac.currentTime+.12);o.connect(g);g.connect(ac.destination);g.gain.setValueAtTime(.065,ac.currentTime);g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+.24);o.start();o.stop(ac.currentTime+.25)}catch{}}
function toast(msg){let e=$('#toast');e.innerHTML=msg;e.className='show';clearTimeout(timer);timer=setTimeout(()=>e.className='',2000)}
function hud(){
 $('#level').textContent=level();$('#trophies').textContent=num(S.trophies);$('#name').textContent=S.name
 $('#wallet').innerHTML=['gold','mana','gem'].map(k=>'<div class="resource">'+icon(k,48)+num(S[k])+'<button class="add lime" aria-label="Get '+k+'" data-do="shop:'+k+'">'+icon('plus',25)+'</button></div>').join('')
 $('#qdot').hidden=!quests.some((q,i)=>S[q[2]]>=q[3]&&!S.done.includes(i))
 $('#gdot').hidden=Date.now()<S.chest
}
const rate=b=>({mine:2,well:1.7,mill:1,shrine:1/90}[b.type]||0)*b.lv
const amount=b=>Math.floor(Math.min(300,(Date.now()-b.last)/1000)*rate(b))
function refresh(){
 if(raid||place)return
 S.town.forEach((b,i)=>{let el=$('#m'+i);if(el)el.hidden=amount(b)<(b.type==='shrine'?1:30)})
 $('#gdot').hidden=Date.now()<S.chest
}
function mark(i,label,action,img,y){
 let el=document.createElement('button');el.className='marker';el.id='m'+i;el.dataset.do=action;el.setAttribute('aria-label',label);el.innerHTML=img;marks.append(el)
 let [x,z]=W.slots[i];W.marker(el,x,y,z)
}
function map(){
 W.clear();marks.replaceChildren()
 S.town.forEach((b,i)=>{if(!b)return;W.model(i,b.type,b.lv)
 if(!place&&rate(b)&&b.type!=='mill')mark(i,'Collect '+types[b.type][0],'collect:'+i,icon(types[b.type][1],38),b.type==='mine'?2.95:3.48)
 })
 if(place){
 W.slots.forEach((s,i)=>{if(!S.town[i])mark(i,'Build here','put:'+i,icon('plus',35),.56)})
 marks.insertAdjacentHTML('beforeend','<div class="hint" style="pointer-events:auto">Choose a plot for your '+types[place][0]+'<button data-do="cancel">Cancel</button></div>')
 }else W.villagers()
 refresh();hud();save()
}
map();setInterval(refresh,1000)
function modal(title,body){
 panel.innerHTML='<header>'+title+'<button class="close square" aria-label="Close" data-do="close">×</button></header>'+body
 if(!panel.open)panel.showModal();panel.scrollTop=0
}
const btn=(a,t,c='lime',off=false)=>'<button class="cta '+c+'" data-do="'+a+'" '+(off?'disabled':'')+'>'+t+'</button>'
const row=(img,title,desc,act='')=>'<div class="row">'+icon(img,42)+'<div class="text">'+title+'<div class="sub">'+desc+'</div></div>'+act+'</div>'
const bar=n=>'<div class="bar"><span style="width:'+Math.min(100,Math.max(0,n))+'%"></span></div>'
function gain(k,n,xp){S[k]+=n;S.xp+=xp;beep(880);panel.close();toast('+'+money(k,n)+' &nbsp; +'+xp+' XP');save();hud();refresh()}
function pay(k,n){
 if(S[k]<n){modal('Need more '+(k==='gem'?'gems':k),'<p>You need '+money(k,n-S[k])+' more.</p>'+btn('shop:'+k,'Trading post','blue')+btn('close','Back to village'));return false}
 S[k]-=n;return true
}
function building(i){
 let b=S.town[i],t=b.type,[name,img,description,cost]=types[t],max=b.lv>=(t==='castle'?6:rank()+1),limit=b.lv>=7||t==='castle'&&b.lv>=6
 modal(name,row(img,'Level '+b.lv,description)+(rate(b)?'<p>'+num(rate(b)*60)+' per minute · Stores up to '+num(rate(b)*300)+'</p>'+btn('collect:'+i,'Collect '+money(img,amount(b)),'orange',amount(b)<1):'')+(t==='camp'?btn('army','Train troops','blue'):'')+btn('upgrade:'+i,limit?'Max level':max?'Upgrade Sky Keep first':'Upgrade '+money('gold',cost*b.lv),'lime',max)+(i?btn('move:'+i,'Move','blue'):''))
}
$('#view').addEventListener('pick',e=>{let i=e.detail;if(!raid&&!place&&i>=0)building(i)})
panel.addEventListener('click',e=>{if(e.target===panel&&(!panel.getBoundingClientRect().toJSON||e.clientX<panel.getBoundingClientRect().left||e.clientX>panel.getBoundingClientRect().right||e.clientY<panel.getBoundingClientRect().top||e.clientY>panel.getBoundingClientRect().bottom))panel.close()})
let moving=-1
const capacity=()=>7+count('camp')
function act(action){
 let [a,arg]=action.split(':'),i=+arg,b=S.town[i]
 beep(330)
 if(['left','right','home','plus','minus'].includes(a)){if(a==='home')W.home();else if(a==='left'||a==='right')W.turn(a==='left'?-1:1);else W.magnify(a==='plus'?1.19:.84);return}
 if(a==='full'){fullscreen();return}
 if(a==='close'){panel.close();return}
 if(a==='cancel'){place=null;moving=-1;map();return}
 if(a==='put'&&place&&!S.town[i]){
 if(moving!==-1){S.town[i]=S.town[moving];S.town[moving]=null}
 else{if(!pay('gold',types[place][3]))return;S.town[i]={type:place,lv:1,last:Date.now()};S.built++;S.xp+=35}
 toast(types[place][0]+' placed');beep(700);place=null;moving=-1;map();return
 }
 if(place)act('cancel')
 switch(a){
 case 'profile':
 modal('Captain profile',row('helm','Level '+level(),(S.xp%100)+' / 100 XP'+bar(S.xp%100))+row('cup',num(S.trophies)+' trophies',S.wins+' raids won')+'<p>Captain name</p><input maxlength="14" id="captain" aria-label="Captain name">'+btn('rename','Save name'));$('#captain').value=S.name;break
 case 'rename':S.name=$('#captain').value.trim()||S.name;panel.close();hud();save();break
 case 'settings':
 modal('Settings',row('gear','Sound effects','Game actions and rewards',btn('sound',S.sound?'On':'Off',S.sound?'lime':'blue'))+'<h3>How to play</h3><p>Tap resource bubbles to collect. Tap any building to upgrade it or move it. Your windmill also stores gold. Train a squad in Army, then choose Battle to raid a rival island.</p><p>Drag to orbit. Pinch or scroll to zoom. Shift-drag to pan. Use the home button to reset your view.</p><p>Skyhold Isles saves progress in this browser.</p>'+(canFull?btn('full',fsEl()?'Exit fullscreen':'Play fullscreen','orange'):'')+btn('homeClose','Reset camera','blue'));break
 case 'sound':S.sound=!S.sound;save();act('settings');break
 case 'homeClose':W.home();panel.close();break
 case 'gifts':modal('Sky treasure',row('chest','Supply chest','Opens every 5 minutes')+'<p class="pair">'+money('gold',450)+money('mana',250)+money('gem',10)+'</p>'+btn('claim',Date.now()<S.chest?'Ready in '+Math.ceil((S.chest-Date.now())/1000)+'s':'Open chest','orange',Date.now()<S.chest));break
 case 'claim':if(Date.now()>=S.chest){S.chest=Date.now()+300000;S.gold+=450;S.mana+=250;gain('gem',10,10);toast('+450 gold · +250 mana · +10 gems')}break
 case 'quests':modal('Quests',quests.map(([name,desc,k,n,v],j)=>row('quests',name,desc+' · '+Math.min(S[k],n)+'/'+n,btn('reward:'+j,S.done.includes(j)?'Done':money('gem',v),'lime',S.done.includes(j)||S[k]<n))).join(''));break
 case 'reward':{let q=quests[i];if(!S.done.includes(i)&&S[q[2]]>=q[3]){S.done.push(i);gain('gem',q[4],25)}break}
 case 'shop':modal('Trading post','<p class="pair">Available '+money('gem',S.gem)+'</p>'+['gold','mana'].map(k=>row(k,'600 '+k,'Instant delivery',btn('buy:'+k,money('gem',12)))).join('')+row('gem','Earn gems','Complete quests or win raids.',btn('quests','Quests','blue'))+btn('gifts','Sky treasure','orange'));break
 case 'buy':if(S.gem>=12){S.gem-=12;gain(arg,600,0)}else act('quests');break
 case 'collect':{let n=amount(b);if(n){b.last=Date.now();S.collect++;gain(types[b.type][1],n,5)}break}
 case 'upgrade':if(pay('gold',types[b.type][3]*b.lv)){b.lv++;S.up++;S.xp+=40;panel.close();map();toast(types[b.type][0]+' reached level '+b.lv);beep(730)}break
 case 'build':{
 let n=W.slots.filter((_,j)=>!S.town[j]).length
 modal('Build','<p class="pair">'+money('gold',S.gold)+' gold · '+n+' open plots</p>'+['spire','shrine','mine','well','camp','mill'].map(t=>row(types[t][1],types[t][0],types[t][2],btn('place:'+t,money('gold',types[t][3]),'lime',!n))).join(''));break}
 case 'move':case 'place':
 if(!W.slots.some((_,j)=>!S.town[j])){swapMenu(i);break}
 if(a==='place'&&S.gold<types[arg][3]){pay('gold',types[arg][3]);break}
 moving=a==='move'?i:-1;place=a==='move'?b.type:arg;panel.close();W.home();map();break
 case 'swap':{let [j,k]=arg.split(',').map(Number);[S.town[j],S.town[k]]=[S.town[k],S.town[j]];panel.close();map();break}
 case 'army':
 modal('Army','<p>'+capacity()+' troops per raid · '+money('mana',S.mana)+' mana</p>'+troops.map(([name,img,desc],j)=>row(img,name+' · Lv. '+S.army[j],desc+'<br>'+stats(j).hp+' HP · '+stats(j).power+' damage',btn('train:'+j,S.army[j]>=10?'Max':money('mana',S.army[j]*160),'violet',S.army[j]>=10))).join('')+'<p>Train a troop type to upgrade it permanently. Each raid starts with a fresh squad.</p>'+btn('battle','Choose a raid','orange'));break
 case 'train':if(pay('mana',S.army[i]*160)){S.army[i]++;S.xp+=20;save();hud();act('army')}break
 default:battleAction(a,i)
 }}
// Fullscreen needs the frame's allowfullscreen. iPhone Safari has no element
// fullscreen, so the controls stay hidden there.
const fsEl=()=>document.fullscreenElement||document.webkitFullscreenElement
const canFull=!!(document.fullscreenEnabled||document.webkitFullscreenEnabled)
function fullscreen(){
 const d=document.documentElement
 try{if(fsEl())(document.exitFullscreen||document.webkitExitFullscreen).call(document)
 else{let p=(d.requestFullscreen||d.webkitRequestFullscreen).call(d);p&&p.catch&&p.catch(()=>{})}}catch{}
}
function syncFull(){for(let el of document.querySelectorAll('[data-do="full"]')){el.hidden=!canFull;el.setAttribute('aria-label',fsEl()?'Exit fullscreen':'Enter fullscreen')}}
document.addEventListener('fullscreenchange',syncFull);document.addEventListener('webkitfullscreenchange',syncFull);syncFull()
function swapMenu(i){modal('Swap positions',S.town.map((b,j)=>j&&i!==j?row(types[b.type][1],types[b.type][0],'Plot '+j,btn('swap:'+i+','+j,'Swap')):'').join(''))}
document.addEventListener('click',e=>{let control=e.target.closest('[data-do]');if(control)act(control.dataset.do)})
window.addEventListener('keydown',e=>{if(panel.open)return;if(e.key==='Escape'&&place)act('cancel');let k={ArrowLeft:'left',ArrowRight:'right','+':'plus','-':'minus',Home:'home'}[e.key];if(k)act(k)})

// Island raids
const rivals=['Ember Camp','Iron Ridge','Cinder Crown']
function stats(i){
 const f=1+(S.army[i]-1)*.22+(rank()-1)*.16
 return {hp:Math.round([68,34,128][i]*f),power:Math.round([10,16,6][i]*f)}
}
function rival(i){return {scale:[1,1.65,2.5][i]*(1+Math.min(30,S.wins)*.075),gold:[420,800,1450][i],mana:[200,420,720][i],gem:[5,10,18][i]}}
let team,choice
function battleAction(a,i){
 if(a==='battle'){
 modal('Choose a raid','<p>Break the rival keep to win. Destroying its towers first reduces incoming damage.</p>'+rivals.map((name,j)=>row('battle',name,['Easy','Veteran','Elite'][j]+' · '+money('gold',rival(j).gold),btn('scout:'+j,'Scout','orange'))).join('')+btn('army','Train troops','blue'));return
 }
 if(a==='scout'){
 choice=i;let n=capacity();team=[n-Math.floor(n*.4)-Math.floor(n*.25),Math.floor(n*.4),Math.floor(n*.25)]
 plan();return
 }
 if(a==='more'||a==='less'){if(a==='more'&&team.reduce((x,y)=>x+y)<capacity())team[i]++;if(a==='less'&&team[i])team[i]--;plan();return}
 if(a==='launch'){panel.close();start();return}
 if(!raid)return
 if(a==='aim'&&raid.hp[i]>0){raid.target=i;meter();return}
 if(a==='heal'&&!raid.heal){raid.heal=true;raid.life=Math.min(raid.max,raid.life+raid.max*.39);$('#heal').disabled=true;toast('Squad healed');meter()}
 if(a==='rush'&&!raid.rush){raid.rush=raid.time+5;$('#rush').disabled=true;toast('Double damage for 5s');meter()}
 if(a==='retreat')finish(false)
}
function plan(){
 let n=team.reduce((x,y)=>x+y),r=rival(choice)
 modal(rivals[choice],'<p class="pair">Loot '+money('gold',r.gold)+money('mana',r.mana)+money('gem',r.gem)+'</p><h3>Squad · '+n+' / '+capacity()+'</h3><p>Remove a unit to make space for another.</p>'+troops.map(([name,img,desc],j)=>row(img,name,desc,btn('less:'+j,'−','blue',!team[j])+'<span>'+team[j]+'</span>'+btn('more:'+j,'+','lime',n===capacity()))).join('')+btn('launch','Launch raid','orange',!n)+btn('battle','Choose another island','blue'))
}
function start(){
 const r=rival(choice)
 W.home();W.clear();marks.replaceChildren();$('#hud').hidden=true;$('.camera').hidden=true;combat.hidden=false
 let hp=[620,155,155].map(n=>Math.round(n*r.scale))
 raid={hp,full:[...hp],target:1,units:[],time:0,max:0,power:0,heal:false,rush:0,clock:0,strike:0}
 for(let j=0;j<3;j++){
 W.model(j,j?'spire':'castle',choice+1,true)
 mark(j,'Target '+(j?'tower':'keep'),'aim:'+j,'',j?4.7:6.12)
 }
 for(let j of [3,4])W.model(j,'camp',1,true)
 team.forEach((n,k)=>{for(let u=0;u<n;u++){
 let j=raid.units.length
 raid.units.push(W.person(2.1+(j%3-1)*.61,7.3-Math.floor(j/3)*.65,j,k))
 raid.max+=stats(k).hp;raid.power+=stats(k).power
 }})
 raid.life=raid.max
 combat.innerHTML='<div class="meter"></div><div class="action">'+btn('retreat','Retreat','blue')+btn('heal','Heal','lime') .replace('<button','<button id="heal"')+btn('rush','Fury','orange').replace('<button','<button id="rush"')+'</div>'
 meter();let last=performance.now()
 const current=raid
 function tick(ms){
 if(!raid||raid!==current)return
 if(!window.skyholdVisible){last=ms;requestAnimationFrame(tick);return}
 let dt=Math.min(.075,(ms-last)/1000);last=ms;raid.time+=dt
 let t=raid.target,[x,z]=W.slots[t],near=0
 raid.units.forEach((unit,j)=>{
 let a=(j/(raid.units.length-1||1)-.5)*2.5
 let dx=x+Math.sin(a)*(t?1.92:3.41)-unit.position.x,dz=z+Math.cos(a)*(t?1.92:3.41)-unit.position.z
 let d=Math.hypot(dx,dz),step=Math.min(1,dt*4.32/(d||1))
 unit.position.x+=dx*step;unit.position.z+=dz*step
 unit.rotation.y=Math.atan2(x-unit.position.x,z-unit.position.z)
 unit.position.y=.1+Math.max(0,Math.sin(ms*.015+j))*.23
 if(d<.49)near++
 })
 raid.clock+=dt;raid.strike+=dt
 if(raid.clock>.25){
 let f=raid.clock;raid.clock=0
 let incoming=(20+raid.hp.slice(1).filter(n=>n>0).length*11)*r.scale
 raid.life=Math.max(0,raid.life-incoming*f)
 let damage=raid.power*near/raid.units.length*f*(raid.time<raid.rush?2:1)
 if(raid.strike>=2){damage+=count('spire')*37;raid.strike=0}
 raid.hp[t]=Math.max(0,raid.hp[t]-damage)
 if(damage){let el=$('#m'+t);el.animate([{scale:'1.18'},{scale:'1'}],{duration:210});W.modelsOnMap[t].rotation.z=.043*Math.sin(ms)}
 if(!raid.hp[t]){
 if(!t){finish(true);return}
 W.modelsOnMap[t].visible=false;$('#m'+t).hidden=true;beep(167)
 raid.target=raid.hp[3-t]>0?3-t:0
 }
 if(!raid.life){finish(false);return}
 meter()
 }
 requestAnimationFrame(tick)
 }
 requestAnimationFrame(tick)
}
function meter(){
 $('.meter').innerHTML=rivals[choice]+' · Squad '+Math.ceil(raid.life)+' HP'+bar(100*raid.life/raid.max)+'<span style="font-size:14px">Tap a health bar to change target</span>'
 raid.hp.forEach((hp,j)=>{let el=$('#m'+j);el.classList.add('health');el.classList.toggle('aim',raid.target===j);el.innerHTML=(j?'Tower':'Keep')+' '+Math.ceil(hp)+bar(hp/raid.full[j]*100)})
}
function finish(won){
 let r=rival(choice),cups=10*(choice+1)
 if(won){S.gold+=r.gold;S.mana+=r.mana;S.gem+=r.gem;S.trophies+=cups;S.wins++;S.xp+=60;beep(940)}
 raid=null;combat.hidden=true;combat.replaceChildren();$('#hud').hidden=false;$('.camera').hidden=false;W.home();map()
 modal(won?'Victory!':'Raid ended',won?row('cup','+'+cups+' trophies','Your crew earned 60 XP.')+'<p class="pair">'+money('gold',r.gold)+money('mana',r.mana)+money('gem',r.gem)+'</p>':'<p>Your crew returned safely. Try adding Guardians for more health, or use Fury when your squad reaches the keep.</p>'+btn('scout:'+choice,'Try again','orange'),)
 panel.insertAdjacentHTML('beforeend',btn('close','Return to village'))
}


}
</script></body></html>
`;
