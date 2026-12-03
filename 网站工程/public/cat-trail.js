(() => {
  'use strict';

  const outline = '#ad6171', fill = '#ffe49d';
  const pad = [[-6,-4.5],[-5.1,-2.3],[-3,-.9],[-1.6,1.35],[0,2.12],[1.6,1.35],[3,-.9],
    [5.1,-2.3],[6,-4.5],[5.2,-6.35],[3.4,-6.83],[0,-6.03],[-3.4,-6.83],[-5.2,-6.35]];
  const lobes = [{cx:0,cy:-3.1,ring:pad}];
  for (const [x,y,rx,ry,tilt] of [[-6.38,2.25,1.95,2.53,.44],[-2.40,5.57,2.03,2.70,.18],
    [2.40,5.57,2.03,2.70,-.18],[6.38,2.25,1.95,2.53,-.44]]) {
    const ring = [], cs = Math.cos(tilt), sn = Math.sin(tilt);
    for (let i=0;i<9;i++) {
      const angle=i*2*Math.PI/9, a=rx*Math.cos(angle), b=ry*Math.sin(angle);
      ring.push([x+a*cs-b*sn,y+a*sn+b*cs]);
    }
    lobes.push({cx:x,cy:y,ring});
  }
  const inks=[];
  for(const {cx,cy,ring} of lobes) {
    for(const [scale,color] of [[1,outline],[.69,fill]]) {
      inks.push({cx,cy,color,ring:ring.map(([x,y])=>[cx+(x-cx)*scale,cy+(y-cy)*scale])});
    }
  }

  let marks=[], revision=0, first=0, last=null, walked=0, layer=null, placed=[];
  const namespace='http://www.w3.org/2000/svg';
  function svg(tag,attrs) {
    const node=document.createElementNS(namespace,tag);
    for(const [attr,value] of Object.entries(attrs)) node.setAttribute(attr,value);
    return node;
  }
  function drawPlan() {
    // Software and WebGL draw this geometry themselves with depth testing.
    if (!layer) {
      if (!marks.length || typeof document.createElementNS!=='function') return;
      const harbor=document.querySelector('.plan-harbor');
      if (!harbor) return;
      layer=svg('svg',{'aria-hidden':'true',class:'cat-trail-plan',viewBox:'0 0 1600 900'});
      const defs=svg('defs',{}), template=svg('g',{id:'cat-trail-print'});
      for (const ink of inks) template.append(svg('polygon',{
        points:ink.ring.map(p=>p.join(',')).join(' '),fill:ink.color
      }));
      defs.append(template);layer.append(defs);
      harbor.before(layer);
    }
    for(const mark of placed) mark.remove();
    placed=marks.map(({x,y,dx,dy})=>{
      const angle=Math.atan2(-dx,dy)*180/Math.PI;
      const ref=svg('use',{href:'#cat-trail-print',transform:`translate(${x} ${y}) rotate(${angle}) scale(1.19)`});
      layer.append(ref);
      return ref;
    });
  }

  function setRoute(points) {
    if(!points.length && !marks.length && !last) return;
    const legs=[];
    let total=0;
    for(let i=1;i<points.length;i++) {
      const a=points[i-1],b=points[i],dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
      if (!Number.isFinite(length) || length<.01) continue;
      total+=length;
      legs.push({x:a.x,y:a.y,dx:dx/length,dy:dy/length,end:total,length});
    }
    marks=[]; first=0; walked=0; last=legs.length ? {...points[0]} : null;
    if(legs.length) {
      const lastPrint=Math.max(0,total-4);
      const start=Math.min(18,lastPrint), intervals=Math.max(1,Math.round((lastPrint-start)/31));
      const samples=lastPrint-start<18?1:intervals+1;
      let i=0;
      for(let step=0;step<samples;step++) {
        const distance=samples===1?lastPrint:start+(lastPrint-start)*step/intervals;
        while(i<legs.length-1 && distance>legs[i].end) i++;
        const {x,y,dx,dy,end,length}=legs[i];
        const travel=distance-(end-length), side=step%2?2.6:-2.6;
        marks.push({x:x+dx*travel+dy*side,y:y+dy*travel-dx*side,dx,dy,distance});
      }
    }
    revision++;
    drawPlan();
  }
  function advance(position) {
    if(!last)return;
    walked+=Math.hypot(position.x-last.x,position.y-last.y);
    last={x:position.x,y:position.y};
    while(first<marks.length && marks[first].distance<=walked+3) {
      placed[first]?.remove();first++;
    }
  }

  function floorY(x,z) {
    // Asphalt is lower than both sidewalks. At the kerbs, lift the whole
    // print onto the raised edge so one surface cannot shear the paw in half.
    if(z<=-1.49 || (Math.abs(x)>=1.80 && z>=1.49 && z<=7.40)) return .021;
    return -.112;
  }
  function writeMesh(draw) {
    const factor=1.19/40;
    for(const mark of marks) {
      const {dx,dy}=mark,x=(mark.x-800)/40,z=(mark.y-465)/40;
      for(const ink of inks) {
        const h=floorY(x,z)+(ink.color===fill?.004:0);
        const point=(a,b)=>[x+(dy*a+dx*b)*factor,h,z+(-dx*a+dy*b)*factor];
        const center=point(ink.cx,ink.cy), ring=ink.ring.map(([a,b])=>point(a,b));
        for(let i=0;i<ring.length;i++) {
          const j=(i+1)%ring.length;
          // Ground decals use the same upward normal on both winding orders.
          draw.triangle(center,ring[i],ring[j],ink.color,7,upNormals);
        }
      }
    }
  }
  const upNormals=[[0,1,0],[0,1,0],[0,1,0]];
  window.KadaiCatTrail={setRoute,advance,writeMesh,get revision(){return revision;},
    get first(){return first;},get count(){return marks.length;}};
})();
