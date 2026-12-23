"use strict";
window.LongyouWaterTravel = function({state, waterCamera, walkCamera, cross, support, invalidate}) {
  const actions=document.getElementById("water-actions");
  const buttons=[...actions.querySelectorAll("button")];
  let activity=null, boat=null, version=0;
  const near=(a,b,r)=>Math.hypot(a[0]-b[0],a[1]-b[1])<=r;
  const depthInside=(p,b,r)=>p[0]>b[0]-r && p[0]<b[2]+r && p[1]>b[1]-r && p[1]<b[3]+r &&
    p[2]>b[4] && p[2]<b[5];
  // hull, lantern and pier coordinates are in the same world frame as the hall.
  const vessels=[[43.76,-29.17,5.2,1.8],[53.9,-33.82,5.8,2.1],[-14.45,-48,4.2,1.7],
    [-37.5,-43.65,4.6,1.4],[54.4,-45.15,3.8,1.3]];
  const shoreSolids=[[-16,-29.05,16,-11,-2,2.45],[-9.4,-47.8,9.4,-29,-.4,2.5],
    [9.4,-41.1,17.34,-35.7,-.4,2.5],[17.34,-44.76,27.45,-32.04,-.4,2.5],
    [-17.34,-41.1,-9.4,-35.7,-.4,2.5],[-27.45,-44.76,-17.34,-32.04,-.4,2.5],
    [-15.72,-33.93,-13.32,-31.53,-.3,4.3],[-14.60,-44.15,-12.94,-42.65,-.3,2.74],
    [-30.64,-40.44,-27.45,-36.36,-.4,2.49],[-84,-41.1,-30.64,-35.7,-.4,1.5],
    [27.45,-40.44,30.64,-36.36,-.4,2.49],[30.64,-41.1,84,-35.7,-.4,1.5],
    [-27.4,-26.2,-16,-20.9,-.35,2.5],[16,-27.1,24.8,-20.9,-.35,2.5],
    [7.62,-52.38,11.08,-48.92,-.3,6.3],[13.32,-33.93,15.72,-31.53,-.3,4.3],
    ...[22.3,30.84,39.38].map(x=>[x-.68,-49.28,x+.68,-47.92,-.3,2.4])];
  const seaSolids=[[-11.5,-8.5,11.5,8.5,-29.5,-8.4],[-37,-7.4,-22.2,4.8,-29.5,-19.5],
    [22.4,-5.1,38,7.7,-23.9,-13.5],[-7.5,20.5,7.5,33.2,-18.2,-8.1],
    [-22.6,-3,-11,.99,-28.6,-21.2],[11,-.6,23,3.7,-23.1,-15.8],[-2.1,8,2.1,21,-17.5,-10.2],
    [-2.12,-14.1,2.12,-8,-29.2,-21.4],[37.4,-.55,46.8,3.65,-23.0,-15.8],[46.4,-9,67.6,12.6,-23.8,-13.1]];
  const hints={swim:"游泳　WASD 移动 · Q 下潜 · E 上浮",skim:"踏水　WASD 移动 · Q 入水",row:"划船　W / S 划桨 · A / D 转舵"};
  function getBoat(w) {
    if (!boat) boat={x:w.berth[0],y:w.berth[1],heading:w.heading??Math.PI/2};
    return boat;
  }
  function setPose(scene,w) {
    if (!scene || scene.slug!=="hall" || !w) return;
    const b=getBoat(w), c=Math.cos(b.heading-(w.heading??Math.PI/2)), s=Math.sin(b.heading-(w.heading??Math.PI/2));
    if (scene.boatVersion!==version) {
      scene.boatPose=[b.x-c*w.berth[0]+s*w.berth[1],b.y-s*w.berth[0]-c*w.berth[1],c,s];
      scene.boatVersion=version;
    }
  }
  function wet(p,w,r,slug,craft=false) {
    const [l,b,rr,t]=w.seaBounds;
    if(p[0]<l+r||p[0]>rr-r||p[1]<b+r||p[1]>t-r)return false;
    if(slug==="underwater" && seaSolids.some(box=>depthInside(p,box,r)))return false;
    if(p[2]<-2.4)return true;
    if(shoreSolids.some(box=>depthInside([p[0],p[1],Math.min(p[2],.25)],box,r)))return false;
    const ellipses=craft ? [...w.land,...vessels] : w.land;
    return !ellipses.some(([x,y,rx,ry])=>((p[0]-x)/(rx+r))**2+((p[1]-y)/(ry+r))**2<1);
  }
  function launch(kind,eye,yaw,pitch=0) {
    waterCamera(eye,yaw,pitch);
    activity=kind;
    refresh();
    invalidate();
  }
  function boatEye(b) {
    return [b.x+1.70*Math.cos(b.heading),b.y+1.70*Math.sin(b.heading),1.95];
  }
  function closestLanding(p,w,spec) {
    const landings=[w.bank,[-80,-36.41,1.31],[-63,-36.41,1.31],[-46.1,-36.41,1.31],[-24.1,-44.03,2.4],[24.1,-44.03,2.40],[6.1,-46.55,2.4],[46.10,-40.39,1.31],[63,-40.39,1.31],[80,-40.39,1.31]];
    return landings.find(a=>near(p,a,4.15)&&Math.abs(p[2]-a[2])<2.25&&support(spec,a,a[2])!==null);
  }
  function offers() {
    const {slug,spec,mode,foot,cam,ready}=state(), w=spec?.waterTravel;
    if(!w||!ready||(!activity && mode!=="walk"))return [];
    if(!activity) {
      if(slug==="underwater")return near(foot,w.entry,2.25)&&Math.abs(foot[2]-w.entry[2])<.7?["exitLock"]:[];
      if(slug!=="hall"||!near(foot,w.bank,4.3)||Math.abs(foot[2]-w.bank[2])>.55)return [];
      const b=getBoat(w);
      return [...(near([b.x,b.y],w.bank,4.4)?["board"]:[]),"swim","skim"];
    }
    const p=cam.eye;
    if(activity==="row")return [...(closestLanding(p,w,spec)?["land"]:[]),"leaveBoat"];
    if(slug==="underwater")return near(p,w.lock,3.8)&&Math.abs(p[2]-(w.lock[2]+1.63))<2.6?["enterLock"]:[];
    const b=getBoat(w);
    return [...(closestLanding(p,w,spec)?["land"]:[]),...(near(p,[b.x,b.y],4.2)?["board"]:[]),activity==="skim"?"swim":"skim"];
  }
  function act(id) {
    if(!offers().includes(id))return false;
    const {slug,spec,cam}=state(),w=spec.waterTravel,b=getBoat(w);
    if(id==="enterLock" || id==="land") {
      const landing=id==="enterLock"?w.entry:closestLanding(cam.eye,w,spec);
      activity=null;walkCamera([...landing],id==="enterLock"?Math.PI/2:0,0);refresh();return true;
    }
    if(id==="exitLock")launch("swim",[0,w.lock[1]-1.5,w.lock[2]+1.63],-Math.PI/2,.12);
    else if(id==="board")launch("row",boatEye(b),b.heading,0);
    else if(id==="leaveBoat") {
      const left=b.heading+Math.PI/2;
      const offsets=[left,left+Math.PI,b.heading,b.heading+Math.PI];
      let pick;
      for(const length of [1.6,2.4,3.3]) {
        pick=offsets.map(a=>[b.x+length*Math.cos(a),b.y+length*Math.sin(a),.31]).find(p=>wet(p,w,.19,slug));
        if(pick)break;
      }
      if(!pick)return false;
      launch("swim",pick,cam.yaw,.02);
    } else {
      const p=activity?[...cam.eye]:[w.bank[0]+3.55,w.bank[1]+2.45,.32];
      p[2]=id==="skim"?1.67:.32;
      launch(id,p,activity?cam.yaw:Math.PI*.82,0);
    }
    return true;
  }
  function refresh() {
    const available=offers();
    actions.hidden=!available.length;
    for(const b of buttons)b.hidden=!available.includes(b.dataset.water);
    const t=state();
    if(activity && t.spec?.waterTravel) {
      let text=hints[activity];
      if(t.slug==="underwater") {
        const lock=t.spec.waterTravel.lock;
        text+=" · 潮闸 "+Math.round(Math.hypot(t.cam.eye[0]-lock[0],t.cam.eye[1]-lock[1],t.cam.eye[2]-lock[2]-1.63))+" 米";
      }
      const help=document.getElementById("help");
      if(help.textContent!==text)help.textContent=text;
    }
  }
  function update(dt,keys,speed) {
    if(!activity)return false;
    const {cam,spec,slug,scene}=state(),w=spec.waterTravel;
    const axis=(a,b,c,d)=>Number(keys.has(a)||keys.has(b))-Number(keys.has(c)||keys.has(d));
    const ahead=axis("w","arrowup","s","arrowdown"),side=axis("d","arrowright","a","arrowleft");
    const rise=Number(keys.has("e"))-Number(keys.has("q"));
    if(!ahead&&!side&&!rise)return true;
    if(activity==="row") {
      const b=getBoat(w),turn=-side*dt*1.03;
      const heading=b.heading+turn;
      const x=b.x+Math.cos(heading)*ahead*dt*Math.min(speed*1.15,7);
      const y=b.y+Math.sin(heading)*ahead*dt*Math.min(speed*1.15,7);
      // Check the bow and stern as well as the midpoint on every steering step.
      if([-2.50,0,2.50].every(d=>wet([x+Math.cos(heading)*d,y+Math.sin(heading)*d,.18],w,.68,slug,true))) {
        b.heading=heading;b.x=x;b.y=y;
        cam.yaw+=turn;cam.eye=boatEye(b);version++;setPose(scene,w);
      }
    } else {
      if(activity==="skim"&&rise<0){launch("swim",[cam.eye[0],cam.eye[1],.32],cam.yaw,0);return true;}
      const scale=dt*Math.min(speed,8)*(activity==="skim"?1:.77)/Math.max(1,Math.hypot(ahead,side,rise));
      const dx=scale*(Math.cos(cam.yaw)*ahead+Math.sin(cam.yaw)*side);
      const dy=scale*(Math.sin(cam.yaw)*ahead-Math.cos(cam.yaw)*side);
      const current=cam.eye;
      const z=activity==="skim"?1.67:Math.max(w.seabed+1.7,Math.min(.32,current[2]+rise*scale));
      for(const p of [[current[0]+dx,current[1]+dy,z],[current[0]+dx,current[1],z],[current[0],current[1]+dy,z], [current[0],current[1],z]]) {
        if(wet(p,w,.22,slug)){cam.eye=p;break;}
      }
      if(activity==="swim" && ((slug==="hall"&&cam.eye[2]<-.68)||(slug==="underwater"&&cam.eye[2]>-.12))) {
        const next=slug==="hall"?"underwater":"hall";
        cross(next,{waterKind:"swim",eye:[...cam.eye],foot:[...cam.eye],yaw:cam.yaw,pitch:cam.pitch});
      }
    }
    invalidate();return true;
  }
  for(const b of buttons)b.onclick=()=>act(b.dataset.water);
  return {get activity(){return activity;},setPose,refresh,update,stop(){activity=null;actions.hidden=true;},
    resume(arrival){if(arrival?.waterKind)launch(arrival.waterKind,arrival.eye,arrival.yaw,arrival.pitch);},
    primary(){const first=offers()[0];return first?act(first):false;}};
};
