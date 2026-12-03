(function () {
  'use strict';

  const TAU = Math.PI * 2;
  const COLORS = new Map();
  function rgba(hex) {
    if (!COLORS.has(hex)) {
      const value = Number.parseInt(hex.slice(1), 16);
      COLORS.set(hex, [(value >> 16) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255, 1]);
    }
    return COLORS.get(hex);
  }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = (v) => {
    const length = Math.hypot(...v) || 1;
    return v.map(value => value / length);
  };
  const slope = (a, b, c) => {
    const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2];
    const vx=c[0]-a[0], vy=c[1]-a[1], vz=c[2]-a[2];
    const x=uy*vz-uz*vy, y=uz*vx-ux*vz, z=ux*vy-uy*vx;
    const length=Math.sqrt(x*x+y*y+z*z)||1;
    return [x/length,y/length,z/length];
  };
  const worldX = x => (x - 800) / 40;
  const worldZ = y => (y - 465) / 40;

  const lampColor = rgba('#ffe19a');

  // Reuse the sphere's topology across trees, villagers and snow caps.
  const sphereTemplates=new Map();
  function sphereTemplate(segments,rows) {
    const key=segments+':'+rows;
    if(sphereTemplates.has(key)) return sphereTemplates.get(key);
    const points=[], corners=[];
    for(let j=0;j<=rows;j++) {
      const phi=Math.PI*j/rows, radius=Math.sin(phi);
      for(let i=0;i<segments;i++) {
        const theta=TAU*i/segments;
        points.push(radius*Math.cos(theta),Math.cos(phi),radius*Math.sin(theta));
        if(j===rows) continue;
        const a=j*segments+i, d=j*segments+(i+1)%segments, b=a+segments, c=d+segments;
        if(j!==rows-1)corners.push(a,b,c);
        if(j!==0)corners.push(a,c,d);
      }
    }
    const shape={points:new Float64Array(points),corners:new Uint16Array(corners)};
    sphereTemplates.set(key,shape);
    return shape;
  }

  function mesh(segments = 12, rows = 8) {
    let floats=new Float32Array(0), used=0, spherePoints;
    function reserve(extra) {
      if(used+extra<=floats.length) return;
      const next=new Float32Array(Math.max(2048,used+extra,floats.length*2));
      next.set(floats.subarray(0,used));
      floats=next;
    }
    function vertex(pos,n,col,material) {
      reserve(11);
      floats[used++]=pos[0]; floats[used++]=pos[1]; floats[used++]=pos[2];
      floats[used++]=n[0]; floats[used++]=n[1]; floats[used++]=n[2];
      floats[used++]=col[0]; floats[used++]=col[1]; floats[used++]=col[2]; floats[used++]=col[3];
      floats[used++]=material===0 && col===lampColor ? 5 : material;
    }
    function triangle(a,b,c,color,material=0,normals) {
      const col=typeof color==='string'?rgba(color):color;
      const flat=normals?null:slope(a,b,c);
      vertex(a,normals?normals[0]:flat,col,material);
      vertex(b,normals?normals[1]:flat,col,material);
      vertex(c,normals?normals[2]:flat,col,material);
    }
    function quad(a, b, c, d, color, material = 0) {
      triangle(a, b, c, color, material);
      triangle(a, c, d, color, material);
    }
    function gradientQuad(a,b,c,d,front,back,material=0) {
      const normal=slope(a,b,c);
      vertex(a,normal,front,material); vertex(b,normal,front,material); vertex(c,normal,back,material);
      vertex(a,normal,front,material); vertex(c,normal,back,material); vertex(d,normal,back,material);
    }
    function point(x, y, z, angle) {
      const s = Math.sin(angle), c = Math.cos(angle);
      return ([a,b,d]) => [x + a*c + d*s, y + b, z - a*s + d*c];
    }
    function box(x, y, z, w, h, d, color, angle = 0) {
      const p = point(x,y,z,angle), a=w/2, b=h/2, c=d/2;
      const blf=p([-a,-b,c]), brf=p([a,-b,c]), tlf=p([-a,b,c]), trf=p([a,b,c]);
      const blb=p([-a,-b,-c]), brb=p([a,-b,-c]), tlb=p([-a,b,-c]), trb=p([a,b,-c]);
      quad(blf,brf,trf,tlf,color); quad(brb,blb,tlb,trb,color);
      quad(brf,brb,trb,trf,color); quad(blb,blf,tlf,tlb,color);
      quad(tlf,trf,trb,tlb,color); quad(blb,brb,brf,blf,color);
    }
    function ellipsoid(x,y,z,rx,ry,rz,color,angle=0,material=0) {
      const {points,corners}=sphereTemplate(segments,rows);
      if(!spherePoints) spherePoints=new Float64Array(points.length*2);
      const cs=Math.cos(angle), sn=Math.sin(angle);
      for(let i=0,k=0;i<points.length;i+=3) {
        const px=points[i], py=points[i+1], pz=points[i+2];
        spherePoints[k++]=x+px*rx*cs+pz*rz*sn;
        spherePoints[k++]=y+py*ry;
        spherePoints[k++]=z-px*rx*sn+pz*rz*cs;
        const nx=px/rx, ny=py/ry, nz=pz/rz;
        const length=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
        spherePoints[k++]=(nx*cs+nz*sn)/length;
        spherePoints[k++]=ny/length;
        spherePoints[k++]=(nz*cs-nx*sn)/length;
      }
      const col=typeof color==='string'?rgba(color):color;
      if (material===0 && col===lampColor) material=5;
      reserve(corners.length*11);
      for(let i=0;i<corners.length;i++) {
        const from=corners[i]*6;
        for(let j=0;j<6;j++) floats[used++]=spherePoints[from+j];
        floats[used++]=col[0]; floats[used++]=col[1]; floats[used++]=col[2]; floats[used++]=col[3];
        floats[used++]=material;
      }
    }
    function cylinder(x,y,z,rb,rt,h,color,angle=0) {
      for (let i=0;i<segments;i++) {
        const a=TAU*i/segments+angle, b=TAU*(i+1)/segments+angle;
        const ring = (theta, r, height) => [x + Math.cos(theta)*r, height, z + Math.sin(theta)*r];
        const lowA=ring(a,rb,y-h/2), lowB=ring(b,rb,y-h/2), highA=ring(a,rt,y+h/2), highB=ring(b,rt,y+h/2);
        const n = theta => unit([Math.cos(theta),(rb-rt)/h,Math.sin(theta)]);
        const nA=n(a), nB=n(b);
        triangle(lowA,highA,highB,color,0,[nA,nA,nB]);
        triangle(lowA,highB,lowB,color,0,[nA,nB,nB]);
        if (rt > 0) triangle([x,y+h/2,z],highB,highA,color);
        if (rb > 0) triangle([x,y-h/2,z],lowA,lowB,color);
      }
    }
    function roof(x,y,z,w,h,d,color,angle=0) {
      const p=point(x,y,z,angle), a=w/2, c=d/2;
      const lf=p([-a,0,c]), rf=p([a,0,c]), topf=p([0,h,c]);
      const lb=p([-a,0,-c]), rb=p([a,0,-c]), topb=p([0,h,-c]);
      triangle(lf,rf,topf,color); triangle(rb,lb,topb,color);
      quad(lf,topf,topb,lb,color); quad(topf,rf,rb,topb,color); quad(lf,lb,rb,rf,color);
    }
    function disk(x,y,z,rx,rz,color,sides=48,material=0,variation=0) {
      const center=[x,y,z];
      function outline(i) {
        const a=TAU*i/sides;
        const wave=1+variation*(0.44*Math.cos(a*3+0.3)+0.31*Math.sin(a*5-0.7)+0.25*Math.cos(a*7));
        return [x+rx*wave*Math.cos(a),y,z+rz*wave*Math.sin(a)];
      }
      for(let i=0;i<sides;i++) triangle(center,outline(i+1),outline(i),color,material);
    }
    function ribbon(a,b,width,y,color,material=0) {
      const dx=b[0]-a[0], dz=b[1]-a[1], length=Math.hypot(dx,dz);
      if (!length) return;
      const s=-dz/length*width/2, t=dx/length*width/2;
      quad([a[0]+s,y,a[1]+t],[b[0]+s,y,b[1]+t],[b[0]-s,y,b[1]-t],[a[0]-s,y,a[1]-t],color,material);
    }
    function shadow(x,z,rx,rz,opacity=0.24,y=0.039,glow=false) {
      const n=[0,1,0], dark=glow?[1,.68,.23,opacity]:[.095,.116,.143,opacity];
      const mat=glow?4:2;
      for(let i=0;i<32;i++) {
        const angle=i*TAU/32, next=(i+1)*TAU/32;
        vertex([x,y,z],n,dark,mat);
        vertex([x+rx*Math.cos(next),y,z+rz*Math.sin(next)],n,[...dark.slice(0,3),0],mat);
        vertex([x+rx*Math.cos(angle),y,z+rz*Math.sin(angle)],n,[...dark.slice(0,3),0],mat);
      }
    }
    // A camera-facing halo shares the translucent night-light pass and its depth test.
    function glow(x,y,z,radius,color) {
      const [r,g,b]=rgba(color);
      function ring(scale,alpha) {
        const tint=[r,g,b,alpha];
        return Array.from({length:12},(_,i)=>{
          const a=TAU*i/12, dy=radius*scale*Math.sin(a);
          return [[x+radius*scale*Math.cos(a),y+up[1]*dy,z+up[2]*dy],tint];
        });
      }
      let inner=ring(.30,.60);
      for (const [scale,alpha] of [[.63,.17],[1,0]]) {
        const outer=ring(scale,alpha);
        for (let i=0;i<outer.length;i++) {
          const j=(i+1)%outer.length;
          for (const [pos,tint] of [inner[i],outer[i],outer[j],inner[i],outer[j],inner[j]])
            vertex(pos,toward,tint,4);
        }
        inner=outer;
      }
    }
    return {
      get data(){return floats.subarray(0,used);},
      triangle,quad,gradientQuad,box,ellipsoid,cylinder,roof,disk,ribbon,shadow,glow,
    };
  }


  // Buildings face the pedestrian paving on their south (+z) sides.
  const houseHeights = {novel:4.18, games:4.34, gallery:3.93, tools:3.94, channel:4.02, guestbook:3.76};
  const residences = [
    [-19,-5.7,0],[-15,-5.7,1],[15,-5.7,2],[19,-5.7,0],
    [-20,3.8,2],[-16,3.8,0],[20,3.8,2],
  ];
  const treeSpots = [
    [-12.6,-3.4,1,0],[-4.65,-3.6,.82,2],[12.6,-3.4,1,2],
    [-19.4,-2.7,.93,0],[19.1,-2.8,1.1,0],
    [-12.3,4.3,.86,0],[-3.72,4.05,.74,2],[3.68,4.25,.74,0],[12.4,4.6,.9,2],
    [-16.5,10.7,1.14,2],[-11,11.1,1.1,0],[-4.5,11.3,1.12,3],[4.5,11.3,1.09,2],[11.2,11.2,1.2,0],[16.7,10.8,1.16,2],
    [-18.4,-8.54,.85,2],[17.25,-8.56,.88,0],
  ];
  const lampSpots = [
    [-14.4,-1.98,1],[-3.9,-2.03,1],[7.05,-2.04,1],[14,-2.0,1],
    [-14.5,6.93,1],[-3.3,6.93,1],[4.05,6.93,1],[14.1,6.93,1],
    [-11.4,-8.77,1],[7.4,-8.76,1],
  ];
  const cars = [[-11.9,.76,'#ee8b35',1],[13.5,-.70,'#50a6a1',-1],[10.9,8.24,'#c84c48',1]];
  const benches = [[-5.6,-2.68], [11.45,6.08], [-5.9,10.7], [6,10.7], [-12.7,-8.55]];
  const carouselSite = {x:4.50,y:1.4,z:-6.40,scale:.70,ground:-.009};

  function carouselPlaza(draw,shade) {
    const model=window.KadaiCarousel;
    if (!model) return;
    const {x,z,scale,ground}=carouselSite;
    const rim=(model.radius+.23)*scale;
    // A thin, inset ring of masonry sits directly on the existing street paving.
    draw.disk(x,-.010,z,rim,rim,'#ac9b8a',36,3);
    draw.disk(x,-.008,z,rim-.045,rim-.045,'#ddcbb5',36,3);
    for (let i=0;i<18;i++) {
      const angle=TAU*i/18, cs=Math.cos(angle),sn=Math.sin(angle);
      const at=r=>[x+r*cs,z+r*sn];
      draw.ribbon(at(rim-.15),at(rim-.04),.023,-.006,'#aa9989',3);
    }
    shade.shadow(x+.19,z-.10,rim*1.04,rim*.88,.37,.021);
    const place=([px,py,pz])=>[x+px*scale,ground+py*scale,z+pz*scale];
    model.pavilion({
      triangle(a,b,c,...style){draw.triangle(place(a),place(b),place(c),...style);},
      quad(a,b,c,d,...style){draw.quad(place(a),place(b),place(c),place(d),...style);},
      cylinder(px,py,pz,rb,rt,h,color,angle){draw.cylinder(...place([px,py,pz]),rb*scale,rt*scale,h*scale,color,angle);},
      ellipsoid(px,py,pz,rx,ry,rz,color,angle,material){draw.ellipsoid(...place([px,py,pz]),rx*scale,ry*scale,rz*scale,color,angle,material);},
    },0,0);
  }

  function canWalk(wx,wz,places) {
    if (Math.abs(wx)>18.5 || wz< -9 || wz>8.25) return false;
    // Keep a body-radius clearance around props so the avatar walks beside
    // benches, trees and cars instead of clipping through them. Buildings
    // keep their original footprint so their doorways stay reachable.
    const pad=.32;
    const carousel=window.KadaiCarousel;
    if (carousel && Math.hypot(wx-carouselSite.x,wz-carouselSite.z)<carousel.radius*carouselSite.scale+pad) return false;
    if (places.some(p=>!p.kiosk && Math.abs(wx-worldX(p.x))<2.78 && Math.abs(wz-worldZ(p.y))<1.84)) return false;
    if (residences.some(([x,z])=>Math.abs(wx-x)<2.04 && Math.abs(wz-z)<1.75)) return false;
    if (treeSpots.some(([x,z,s])=>Math.abs(wx-x)<s*.63+pad && Math.abs(wz-z)<s*.58+pad)) return false;
    if (lampSpots.some(([x,z])=>Math.hypot(wx-x,wz-z)<.33+pad)) return false;
    if (cars.some(([x,z])=>Math.abs(wx-x)<1.29+pad && Math.abs(wz-z)<.60+pad)) return false;
    if (window.KadaiCollectibles.items.some(item=>item.type==='machine' &&
      Math.abs(wx-item.x)<.76+pad && Math.abs(wz-item.z)<.58+pad)) return false;
    if (benches.some(([x,z])=>Math.abs(wx-x)<.92+pad && Math.abs(wz-z)<.40+pad)) return false;
    return true;
  }

  function districtMeshes(places, make=mesh, splitCarousel=false) {
    const world=make(), shade=make();
    const plaza=splitCarousel?{world:make(),shade:make()}:{world,shade};
    const {building,residence,bench,mailbox}=window.KadaiBuildings;
    const layout=places.map(place=>({...place,x:worldX(place.x),z:worldZ(place.y)}));
    const {tree}=window.KadaiModels;
    const ground=-.145;
    const rect=(x,z,w,d,color,y=ground,material=3)=>{
      world.quad([x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2],color,material);
    };
    const kerb='#9b9faa', road='#5f6e80', sandstone='#d8c8b3';
    rect(0,19,140,57.2,'#d5e1e8',-.225);
    // Two residential blocks stand between a boulevard and a narrow south lane.
    // The boulevard runs parallel to the quay behind the northern shopfronts.
    rect(0,0,87,3.3,road);
    rect(0,8.60,87,2.66,road);
    rect(0,5.0,3.65,10.15,road,ground+.001);
    for (const x of [-22,22]) rect(x,1.7,2.6,20,road,ground+.001);
    function block(x,z,w,d,stone) {
      world.box(x,-.112,z,w,.19,d,kerb);
      rect(x,z,w-.12,d-.12,stone,-.014);
    }
    block(0,-4.97,43.04,6.55,sandstone);
    block(-11.78,4.46,19.63,5.52,'#deccb6');
    block(11.78,4.46,19.63,5.52,'#deccb6');
    window.KadaiWinterModels.harbor(world,shade);
    carouselPlaza(plaza.world,plaza.shade);
    block(0,13.2,43.1,6.38,'#d5e0e6');
    for (const x of [-32.5,32.5]) {
      block(x,-4.98,18.2,6.52,'#ced9dc');
      block(x,4.44,18.2,5.48,'#d5dfe1');
    }
    // Paving borders, segmented curbstones and slab joints along open shopfronts.
    function sidewalk(x1,x2,z1,z2) {
      const w=x2-x1,d=z2-z1, x=(x1+x2)/2, z=(z1+z2)/2;
      rect(x,z,w,d,'#e3d9ca',-.009);
      for(let zz=z1+.57;zz<z2;zz+=.57) rect(x,zz,w,.024,'#b3a99b',-.006);
      for(let row=0;z1+.57*row<z2;row++) {
        const za=z1+.57*row,zb=Math.min(z2,za+.57);
        for(let xx=x1+.65+(row%2)*.62;xx<x2;xx+=1.28) rect(xx,(za+zb)/2,.021,zb-za,'#b3a99b',-.006);
      }
      for(let xx=x1+.56;xx<x2;xx+=1.14) rect(xx,z2-.08,.028,.16,'#947f73',-.001);
    }
    sidewalk(-21.4,21.4,-3.69,-1.76);
    sidewalk(-21.4,-2.08,5.46,7.14);
    sidewalk(2.08,21.4,5.46,7.14);
    for (const [x,z,w] of [[0,-1.77,42.8],[-11.74,7.13,19.42],[11.74,7.13,19.42],[-11.78,1.8,19.4],[11.78,1.8,19.4]]) {
      rect(x,z,w,.13,'#ffebc7',-.002);
    }
    for (const x of [-21,-17,-11.9,-9,-5,5,9,13.5,17,21]) {
      rect(x,-.11,1.75,.046,'#ffd77a',ground+.011);
      rect(x,.006,1.75,.046,'#ffd77a',ground+.011);
    }
    for (const x of [-21,-17,-13,-9,-5,5,9,13,17,21]) rect(x,8.60,1.6,.065,'#ebd8a8',ground+.012);
    function crossing(x,z,d,rotate=false) {
      for(let i=0;i<7;i++) {
        const shift=(i-3)*d/7;
        rect(x+(rotate?shift:0),z+(rotate?0:shift),rotate?d/12:1.21,rotate?1.21:d/12,'#fff3cf',ground+.016);
      }
    }
    for(const x of [-13.6,-2.72,2.72,11.68]) crossing(x,0,3.0);
    crossing(0,2.5,3.28,true); crossing(0,6.6,3.28,true);
    crossing(2.72,8.6,2.37); crossing(-14.0,8.60,2.37);
    for(const x of [-3.74,3.74]) rect(x,x<0?.78:-.78,.105,1.04,'#eee7ce',ground+.013);
    for(const z of [3.65,4.8,5.95]) rect(0,z,.052,.54,'#f3d8a0',ground+.012);
    // Shovelled ridges hug the curb. Gaps line up with crossings and shop steps.
    function snowbank(x,z,halfLength,depth,height,seed) {
      const crossSection = (t,i) => {
        const envelope=.16+.84*Math.sin(Math.PI*t)**.57;
        const center=z+depth*.13*Math.sin(t*8+seed);
        const radius=depth*envelope*(.91+.09*Math.sin(t*12+seed));
        const top=height*envelope*(.9+.1*Math.cos(t*9-seed));
        const xx=x+(2*t-1)*halfLength;
        return [[xx,0,center-radius],[xx,top*.8,center-radius*.38],
          [xx,top,center+radius*.12],[xx,top*.59,center+radius*.66],
          [xx,0,center+radius]][i];
      };
      const colors=['#ccdce5','#e5edf0','#eaf1f1','#d7e5ea'];
      for(let i=0;i<8;i++) for(let j=0;j<4;j++) {
        const t=i/8,n=(i+1)/8;
        world.quad(crossSection(t,j),crossSection(t,j+1),crossSection(n,j+1),crossSection(n,j),colors[j]);
      }
    }
    for(const [x,z,span] of [
      [-17,-1.92,2.6],[-11.73,-1.94,1.08],[-6.4,-1.92,1.85],[5.9,-1.94,1.9],[10.46,-1.92,.44],[13.87,-1.92,1.40],[18.4,-1.93,1.6],
      [-18.0,1.91,2.9],[-11.76,1.92,.96],[-5.3,1.92,1.65],[5.2,1.9,1.4],[10.45,1.93,.45],[13.84,1.93,1.37],[18.6,1.92,1.6],
      [-17.8,6.99,1.9],[-9.8,6.96,2.25],[-4.7,6.99,.76],[5.7,6.98,1.48],[12.7,6.99,2.1],[18.8,6.95,1.78],
      [-17.4,-9.23,2.2],[-6.9,-9.23,2.0],[1.9,-9.23,1.67],[13,-9.23,2.85],
    ]) snowbank(x,z,span,.19+.03*Math.cos(x),.085+.027*Math.sin(x),x);
    function drain(x,z) {
      rect(x,z,.75,.26,'#334650',ground+.011);
      for(let i=-2;i<=2;i++) rect(x+i*.12,z,.036,.19,'#9faaa2',ground+.013);
    }
    for(const x of [-14.6,-6.2,4.1,13.2]) {drain(x,-1.48);drain(x,7.45);}
    for(const [x,z] of [[-6.8,.97],[6.9,8.1]]) {
      world.disk(x,ground+.009,z,.30,.27,'#455561',14,3);
      world.disk(x,ground+.012,z,.23,.20,'#7b888c',14,3);
      for(let i=-1;i<=1;i++) rect(x,z+i*.065,.23,.023,'#535f68',ground+.014);
    }
    for(const place of layout) {
      if (place.kiosk) continue;
      shade.shadow(place.x+.80,place.z-.58,3.9,2.26,.59);
      shade.shadow(place.x+.14,place.z+.02,2.75,1.71,.48);
      building(world,place.id,place.x,place.z,0,shade);
    }
    for(const [x,z,v] of residences) {
      residence(world,x,z,v);
      shade.shadow(x+.61,z-.47,2.63,2.04,.51);
    }

    // Coats of snow follow each rounded crown. The lower hem varies with the branches.
    function crownSnow(cx,cy,cz,rx,ry,rz,wind) {
      const bands=3, sides=10, crown=[cx,cy+ry+.045,cz];
      function ring(k,i) {
        const a=TAU*i/sides;
        const phi=(k/bands)*(1.08+.13*Math.cos(a-wind)+.105*Math.cos(3*a+wind));
        const v=[Math.sin(phi)*Math.cos(a),Math.cos(phi),Math.sin(phi)*Math.sin(a)];
        return {
          point:[cx+rx*1.03*v[0],cy+ry*v[1]+.035,cz+rz*1.03*v[2]],
          normal:unit([v[0]/rx,v[1]/ry,v[2]/rz]),
        };
      }
      for(let i=0;i<sides;i++) {
        let left=ring(1,i),right=ring(1,i+1);
        world.triangle(crown,right.point,left.point,'#e9f1f3',0,[[0,1,0],right.normal,left.normal]);
        for(let k=2;k<=bands;k++) {
          const lower=ring(k,i),next=ring(k,i+1);
          world.triangle(left.point,right.point,next.point,'#e9f1f3',0,[left.normal,right.normal,next.normal]);
          world.triangle(left.point,next.point,lower.point,'#e9f1f3',0,[left.normal,next.normal,lower.normal]);
          left=lower;right=next;
        }
      }
    }
    const festiveTree=window.KadaiFestiveTree;
    for(const [x,z,scale,variant] of treeSpots) {
      world.box(x,.016,z,1.16*scale,.105,1.06*scale,'#956d55');
      rect(x,z,1.04*scale,.94*scale,'#79523c',.071);
      for(const dx of [-.54,.54]) world.box(x+dx*scale,.089,z,.095,.095,1.1*scale,'#e3bf98');
      for(const dz of [-.50,.50]) world.box(x,.089,z+dz*scale,1.06*scale,.095,.088,'#e3bf98');
      world.disk(x,.096,z,.48*scale,.45*scale,'#dbe7eb',12,0,.08);
      shade.shadow(x+.46,z-.38,1.40*scale,1.04*scale,.48);
      if(festiveTree?.x===x && festiveTree.z===z) {
        festiveTree.build(world,shade,x,z,scale);
        continue;
      }
      // The lower leaves remain visible under the top and windward shoulders.
      tree(world,x,z,scale,2);
      const crownParts=[[-.49,1.89,.029,.56,.61,.54],[.47,1.86,.11,.57,.56,.56],
        [.07,2.33,-.12,.68,.64,.59],[0,1.64,0,.795,.80,.73]];
      for(const [dx,dy,dz,rx,ry,rz] of crownParts)
        crownSnow(x+dx*scale,dy*scale,z+dz*scale,rx*scale,ry*scale,rz*scale,variant*.64+x*.2);

    }
    window.KadaiWindChimes?.fittings(world);
    function lamp(x,z) {
      const ink='#29494c', brass='#c09556';
      world.cylinder(x,.078,z,.17,.13,.19,ink);
      world.cylinder(x,.19,z,.099,.079,.19,brass);
      world.cylinder(x,1.05,z,.072,.052,1.83,ink);
      world.box(x,1.92,z,.29,.085,.29,ink);
      world.box(x,2.107,z,.232,.31,.231,'#ffe19a');
      for(const dx of [-.11,.11]) for(const dz of [-.11,.11])
        world.box(x+dx,2.115,z+dz,.028,.34,.028,ink);
      world.cylinder(x,2.34,z,.226,.064,.18,ink,Math.PI/4);
      world.cylinder(x,2.395,z,.153,.057,.095,'#dce8ee',Math.PI/4);
      world.ellipsoid(x,2.46,z,.042,.063,.042,brass);
      shade.shadow(x+.19,z-.18,.59,.40,.29);
      shade.shadow(x,z,1.68,1.32,.36,.028,true);
    }
    for (const [x,z] of lampSpots) lamp(x,z);
    for (const [x,z] of benches) bench(world,x,z);
    function districtSign(x,z) {
      world.cylinder(x,1.02,z,.059,.053,2.06,'#335856');
      world.box(x+.34,1.94,z,.98,.23,.073,'#316f71');
      world.box(x+.34,1.94,z+.043,.74,.033,.015,'#f8db92');
      world.box(x,1.685,z+.16,.074,.22,.74,'#397570');
      world.cylinder(x,2.13,z,.065,.042,.095,'#e6b557');
    }
    districtSign(-1.95,-2.12); districtSign(2.18,6.75);
    function parkedCar(x,z,color,direction) {
      const dark='#34424e', glass='#80b4c0', cream='#f9e3ad';
      const foot=ground+.03;
      shade.shadow(x+.14,z-.1,1.49,.70,.61,foot+.04);
      world.box(x,foot+.32,z,2.07,.36,.89,color);
      world.box(x,foot+.25,z,2.18,.095,.90,'#a6b3a8');
      world.box(x,foot+.515,z,1.94,.12,.84,color);
      world.box(x-.09*direction,foot+.72,z,1.1,.34,.73,glass);
      world.box(x-.09*direction,foot+.912,z,1.14,.095,.76,cream);
      world.box(x-.09*direction,foot+.971,z,1.10,.049,.735,'#deebee');
      for(const dz of [-.376,.376]) for(const dx of [-.53,.05,.53])
        world.box(x+dx-.09*direction,foot+.73,z+dz,.054,.33,.032,color);
      for(const dx of [-.66,.66]) for(const dz of [-.43,.43]) {
        world.ellipsoid(x+dx,foot+.21,z+dz,.214,.214,.097,dark);
        world.ellipsoid(x+dx,foot+.21,z+dz*1.18,.106,.105,.039,cream);
      }
      for(const dz of [-.31,.31]) {
        world.box(x+direction*1.043,foot+.385,z+dz,.043,.105,.17,'#ffe19a');
        world.box(x-direction*1.043,foot+.384,z+dz,.043,.102,.14,'#c94a40');
      }
    }
    for (const [x,z,c,d] of cars) parkedCar(x,z,c,d);
    // Snow between the dark evergreen branches lets a few winter berries show.
    for(const [cx,cz] of [[-4.66,-5.6],[7.25,-3.70],[-12.4,2.6],[12.46,2.68],[-3.7,2.77],[3.65,2.77],[-6.9,12],[6.9,12]]) {
      world.box(cx,.10,cz,1.59,.21,.75,'#a86d56');
      world.box(cx,.21,cz,1.66,.09,.81,'#c28b68');
      world.box(cx,.264,cz,1.57,.065,.72,'#d8e6ea');
      for(let j=0;j<3;j++) {
        const xx=cx+(j-1)*.42, zz=cz+.066*Math.sin(j*3.15+cx), yy=.38+(j%2)*.045;
        world.ellipsoid(xx,yy,zz,.31,.15,.22,'#417466',j*.32);
        world.ellipsoid(xx-.045,yy+.105,zz-.018,.22,.066,.16,'#dce9ea',j*.32);
        world.ellipsoid(xx+.06,yy+.07,zz+.18,.053,.052,.049,'#ac4848');
      }
    }
    // The park lawn is snow-covered, with a cleared gate between the rails.
    rect(0,14.4,42,5.62,'#dce8ee',-.005);
    for(const x of [-18,-12,-6.2,5.8,12.5,18.2]) snowbank(x,10.43,1.64,.29,.115,x);
    for(let x=-20.4;x<21;x+=1.42) {
      if(Math.abs(x)<2.35) continue;
      world.box(x,.43,10.15,.07,.84,.07,'#496456');
      world.box(x+.68,.61,10.15,1.34,.059,.060,'#496456');
      world.box(x+.68,.29,10.15,1.34,.052,.06,'#496456');
    }
    for(const item of window.KadaiCollectibles.items) {
      if(item.type==='machine') {
        window.KadaiWinterModels.gacha(world,item.x,item.z);
        shade.shadow(item.x+.08,item.z-.05,.85,.59,.44,.061);
      } else if(item.seated) {
        window.KadaiWinterModels.seatedResident(world,item.x,item.z,false);
        shade.shadow(item.x+.055,item.z+.36,.36,.26,.24,.041);
      } else if(item.type==='npc' && !window.KadaiStreetLife) {
        window.KadaiWinterModels.resident(world,item.id,item.x,item.z);
        shade.shadow(item.x+.09,item.z-.04,.43,.32,.26,.071);
      }
    }
    return {world,shade,layout,carouselPlaza:splitCarousel?plaza:null};
  }

  function buildPickups(collected) {
    const batch=mesh(8,5);
    for(const item of window.KadaiCollectibles.items) {
      if(collected.has(item.id)) continue;
      if(item.type==='gem') window.KadaiWinterModels.gem(batch,item.x,item.z);
      if(item.type==='coin') window.KadaiWinterModels.coin(batch,item.x,item.z);
    }
    return batch;
  }

  // Translate and turn each walker every frame while reusing the limb geometry.
  function walkingResidents() {
    const life=window.KadaiStreetLife;
    if(!life) return [];
    const actors=[];
    for(const item of window.KadaiCollectibles.items) {
      if(item.type!=='npc' || item.seated) continue;
      const pose=life.pose(item.id);
      if(pose) actors.push({...pose,model:item.id});
    }
    return actors;
  }

  // Walking bodies bake their bob into the cached stride-phase meshes, so
  // the snow caps need the same quantized lift to stay on the head.
  function residentBob(actor) {
    const amount=actor.walking ? actor.stride : 0;
    const phase=Math.round(Math.max(-1,Math.min(1,amount))*5);
    return phase ? Math.abs(phase/5)*.028 : 0;
  }

  function residentModelCache(prepare) {
    const models=new Map();
    return actor=>{
      const amount=actor.walking ? actor.stride : 0;
      const phase=Math.round(Math.max(-1,Math.min(1,amount))*5);
      const key=actor.model+':'+phase;
      if(!models.has(key)) {
        const shape=mesh(8,5);
        window.KadaiWinterModels.resident(shape,actor.model,0,0,{heading:0,stride:phase/5,walking:phase!==0,withEyes:false});
        models.set(key,prepare(shape));
      }
      return models.get(key);
    };
  }

  // A quick close, brief resting lid and slower reopening use four face poses.
  const blinkRhythms = {
    visitor: [12570, 1480, 6640, 10030],
    mio: [13880, 3120, 7170, 11910],
    lin: [11610, 2280, 5860, 9950],
    nana: [14170, 980, 5920, 10860],
  };
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  function eyeOpening(id, time) {
    if (reducedMotion?.matches) return 3;
    const rhythm = blinkRhythms[id], clock = time % rhythm[0];
    for (let i = 1; i < rhythm.length; i++) {
      const t = clock - rhythm[i];
      if (t < 0 || t >= 220) continue;
      if (t < 57) return Math.round(3 * (1 - t/57));
      if (t < 100) return 0;
      return Math.round(3 * (t-100)/120);
    }
    return 3;
  }

  function facePoses(game, actors, time) {
    const faces = [];
    function add(id, x, z, heading, bob) {
      faces.push({id, x, z, heading, bob, lid: eyeOpening(id,time)});
    }
    add('visitor', game.x, game.z, game.heading, game.moving ? .039*Math.abs(Math.sin(time*.012)) : 0);
    for (const actor of actors) {
      // The eyelids must follow the same discrete step as the walking body.
      const stride = actor.walking ? Math.round(actor.stride*5)/5 : 0;
      add(actor.model, actor.x, actor.z, actor.heading, Math.abs(stride)*.028);
    }
    const seat = window.KadaiCollectibles.items.find(item => item.seated);
    if (seat) add(seat.id, seat.x, seat.z, 0, 0);
    return faces;
  }

  function eyeModelCache(prepare) {
    const models = new Map();
    return face => {
      const key = face.id + face.lid;
      if (!models.has(key)) {
        const shape = mesh(8,6);
        window.KadaiModels.eyes(shape,face.id,face.lid/3);
        models.set(key,prepare(shape));
      }
      return models.get(key);
    };
  }

  function carouselCache(prepare, lowDetail=false) {
    const model=window.KadaiCarousel;
    if (!model) return null;
    const site=carouselSite;
    function settle(batch) {
      const data=batch.data;
      for(let i=0;i<data.length;i+=11) {
        data[i]*=site.scale;
        data[i+1]*=site.scale;
        data[i+2]*=site.scale;
      }
      return prepare(batch);
    }
    const supports=mesh(8,6);
    model.rotor(supports,lowDetail);
    const horses=new Map();
    for (const {variant} of model.mounts(0)) {
      if (horses.has(variant)) continue;
      const horse=mesh(8,6);
      model.horse(horse,variant,lowDetail);
      horses.set(variant,settle(horse));
    }
    const rotor=settle(supports);
    return seconds=>[
      {part:rotor,x:site.x,z:site.z,heading:model.rotation(seconds),bob:site.ground},
      ...model.mounts(seconds).map(({x,y,z,heading,variant})=>({
        part:horses.get(variant),x:site.x+x*site.scale,z:site.z+z*site.scale,heading,bob:site.ground+y*site.scale,
      })),
    ];
  }

  function doorLampCache(layout, prepare) {
    const model=window.KadaiBuildings;
    const anchors=model.doorLampAnchors?.(layout) || [];
    const poses=new Map();
    let body, panes;
    function positioned(original,anchor,step) {
      const data=original.data.slice(), angle=step*Math.PI/180;
      const cs=Math.cos(angle),sn=Math.sin(angle);
      for(let i=0;i<data.length;i+=11) {
        const x=data[i], y=data[i+1], nx=data[i+3], ny=data[i+4];
        data[i]=anchor.x+x*cs-y*sn; data[i+1]=anchor.y+x*sn+y*cs;
        data[i+2]+=anchor.z;
        data[i+3]=nx*cs-ny*sn; data[i+4]=nx*sn+ny*cs;
      }
      return prepare({data});
    }
    return (time,focus,zoom,aspect)=>{
      const visible=[];
      for(let i=0;i<anchors.length;i++) {
        const anchor=anchors[i];
        if(!visibleProp(anchor,1,focus,zoom,aspect)) continue;
        const t=time*.001, phase=anchor.phase;
        const step=reducedMotion?.matches ? 0 : Math.round(
          5.1*Math.sin(t*1.85+phase)+1.55*Math.sin(t*.81+phase*1.7));
        const key=i*16+step+7;
        if(!poses.has(key)) {
          if(!body) {
            body=mesh(8,5); panes=mesh(8,5);
            model.doorLamp(body,panes);
          }
          poses.set(key,{key,body:positioned(body,anchor,step),panes:positioned(panes,anchor,step)});
        }
        visible.push(poses.get(key));
      }
      return visible;
    };
  }

  const chimeFrameCount=24, chimePeriod=4800;
  function chimeFrame(time,focus,zoom,aspect) {
    const model=window.KadaiWindChimes;
    if(!model || !visibleProp(model.origin,1.35,focus,zoom,aspect)) return -1;
    if(reducedMotion?.matches) return chimeFrameCount/2;
    return Math.floor((time%chimePeriod)/chimePeriod*chimeFrameCount);
  }
  function windChimeCache(prepare) {
    const frames=new Map();
    return step=>{
      if(frames.has(step)) return frames.get(step);
      const model=window.KadaiWindChimes;
      const phase=step/chimeFrameCount;
      const chime=mesh(8,5), glass=mesh(8,5);
      model.chime(chime,phase);
      model.glass?.(glass,phase);
      const frame={chime:prepare(chime),glass:prepare(glass)};
      frames.set(step,frame);
      return frame;
    };
  }

  // Look straight up the street, keeping enough elevation to see the snowy roofs.
  const right=[1,0,0], toward=unit([0,.92,1]);
  const up=[0,toward[2],-toward[1]];
  function visibleProp({x,y,z},extent,focus,zoom,aspect) {
    const offset=[x-focus[0],y-focus[1],z-focus[2]];
    return Math.abs(dot(offset,right))<=zoom*aspect+extent && Math.abs(dot(offset,up))<=zoom+extent;
  }
  function cameraFor(game,aspect) {
    if(!game.started) {
      // Narrow screens frame the arcade and the nearby carousel court together.
      const portrait=aspect<.88;
      const centerX=portrait?1.55:0;
      return [portrait?Math.max(8.75,6.6/aspect):Math.max(8.65,13.3/aspect), [centerX,.94,-4.5]];
    }
    return [
      aspect<.88?7.0:Math.max(7.55,11.35/aspect),
      [game.x*(aspect<.88?.96:.49),.78,game.z*(aspect<.88?.86:.55)-3.40],
    ];
  }

  // Intersect the view ray with both openable and decorative structures, nearest first.
  function pickBuilding(x,y,width,height,zoom,focus,layout,collected) {
    if (!width || !height) return null;
    const sx=(x/width-.5)*2*zoom*width/height, sy=(.5-y/height)*2*zoom;
    const origin=focus.map((v,i)=>v+right[i]*sx+up[i]*sy+toward[i]*60);
    let nearest=Infinity, id=null;
    function hit(px,pz,halfWidth,halfDepth,roof,placeId,base=0) {
      const lo=[px-halfWidth,base,pz-halfDepth],hi=[px+halfWidth,roof,pz+halfDepth];
      let enter=-Infinity,leave=Infinity;
      for(let i=0;i<3;i++) {
        // A ray parallel to a box face stays inside or outside that slab.
        if(toward[i]===0) {
          if(origin[i]<lo[i] || origin[i]>hi[i]) return;
          continue;
        }
        const a=(lo[i]-origin[i])/-toward[i],b=(hi[i]-origin[i])/-toward[i];
        enter=Math.max(enter,Math.min(a,b)); leave=Math.min(leave,Math.max(a,b));
      }
      if(enter<=leave && leave>0 && enter<nearest) {nearest=enter;id=placeId;}
    }
    layout.forEach(p=>hit(p.x,p.z,2.48,1.47,houseHeights[p.id]||3.8,p.id));
    residences.forEach(([x,z])=>hit(x,z,1.83,1.42,4.3,null));
    for(const item of window.KadaiCollectibles.items) {
      if(item.type==='machine') hit(item.x,item.z,.63,.51,1.88,item.id);
      else if(item.seated) {
        hit(item.x,item.z+.06,.37,.27,1.65,item.id,.50);
        hit(item.x,item.z+.39,.26,.20,.64,item.id,.03);
      }
      else if(item.type==='npc') {
        const position=window.KadaiStreetLife?.pose(item.id) || item;
        if(item.id==='mio') {
          hit(position.x,position.z,.56,.44,1.69,item.id,.77);
          hit(position.x,position.z,.32,.30,.81,item.id);
        } else hit(position.x,position.z,.43,.40,1.62,item.id);
      }
      else if(!collected.has(item.id)) hit(item.x,item.z,.8,.8,.89,item.id);
    }
    return id;
  }

  const stages=[0,.18,.36,.56,.80,1];
  function setStage(game,stage) {
    const value=Math.max(0,Math.min(5,Math.floor(Number(stage)||0)));
    game.weather=value;
  }
  function labelPositions(layout) {
    const labels=layout.map(p=>({id:p.id,x:p.x,y:labelHeight(p),z:p.z+.6}));
    for(const item of window.KadaiCollectibles.items) {
      if(item.type==='machine') labels.push({id:item.id,x:item.x,y:2.05,z:item.z+.34});
    }
    return labels;
  }
  function labelHeight(place) {return (houseHeights[place.id]||4.0)+.20;}

  const VERTEX = `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    attribute vec4 aColor;
    attribute float aMaterial;
    uniform vec3 uFocus;
    uniform vec3 uShift;
    uniform vec2 uTurn;
    uniform vec3 uRight;
    uniform vec3 uUp;
    uniform vec3 uToward;
    uniform vec2 uSize;
    varying vec3 vPosition;
    varying vec3 vNormal;
    varying vec4 vColor;
    varying float vMaterial;
    void main() {
      mat2 rotation=mat2(uTurn.x,-uTurn.y,uTurn.y,uTurn.x);
      vec3 position=aPosition;
      position.xz=rotation*position.xz;
      position+=uShift;
      vec3 q=position-uFocus;
      gl_Position=vec4(dot(q,uRight)/uSize.x,dot(q,uUp)/uSize.y,-dot(q,uToward)/75.0,1.0);
      vPosition=position;
      vec2 horizontalNormal=rotation*aNormal.xz;
      vNormal=vec3(horizontalNormal.x,aNormal.y,horizontalNormal.y);
      vColor=aColor;
      vMaterial=aMaterial;
    }`;
  const FRAGMENT = `
    precision mediump float;
    varying vec3 vPosition;
    varying vec3 vNormal;
    varying vec4 vColor;
    varying float vMaterial;
    uniform float uNight;
    void main() {
      vec3 base=vColor.rgb;
      float sun=max(0.0, dot(normalize(vNormal),normalize(vec3(-.56,.83,.51))));
      float light=.69+.34*sun;
      vec3 c=base*light;
      float alpha=vColor.a;
      if(vMaterial>1.5 && vMaterial<2.5) {
        c=base;
        alpha=pow(max(alpha,.0),1.22)*1.62;
      } else if(vMaterial>3.5 && vMaterial<4.5) {
        c=base;
        alpha*=smoothstep(.24,.96,uNight);
      } else if(vMaterial>7.5) {
        c=mix(c,c*vec3(.64,.56,.64)+vec3(.028,.025,.038),uNight);
      } else if(vMaterial>6.5) {
        c=base*(.82+.18*sun);
      } else if(vMaterial>5.5) {
        c=base;
        alpha*=max(0.,1.-abs((uNight-.43)*3.8));
      } else if(vMaterial>4.5) {
        c=mix(c,vec3(1.,.79,.37),uNight);
      } else {
        vec3 evening=c*vec3(.20,.284,.486)+vec3(.022,.031,.06);
        c=mix(c,evening,uNight);
        // A brief ochre dusk sits between the afternoon snow and blue hour.
        c+=vec3(.061,.006,-.028)*max(0.,1.-abs((uNight-.69)*4.2))*light;
      }
      gl_FragColor=vec4(c,alpha);
    }`;

  function createWebGL(canvas, places, onProjection, onUnavailable) {
    const gl = canvas.getContext('webgl',{alpha:false,antialias:true,depth:true,powerPreference:'default'});
    if(!gl) throw new Error('WebGL is unavailable');
    let active=true, frame=0, seen=true;
    let factor=1, height=0, width=0;
    let focus=[0,0.1,0.0], zoom=11.8;
    const game={x:0,z:0,heading:0,moving:false,started:false,weather:0,snowCover:0,canopyCover:0,inventory:{}};
    let oldPose='', lastDraw=-Infinity, nightAmount=0;
    const ownedBuffers=[];

    function shader(kind,source) {
      const id=gl.createShader(kind);
      gl.shaderSource(id,source); gl.compileShader(id);
      if(!gl.getShaderParameter(id,gl.COMPILE_STATUS)) {
        const reason=gl.getShaderInfoLog(id); gl.deleteShader(id); throw new Error(reason);
      }
      return id;
    }
    const vs=shader(gl.VERTEX_SHADER,VERTEX),fs=shader(gl.FRAGMENT_SHADER,FRAGMENT);
    const program=gl.createProgram();
    gl.attachShader(program,vs); gl.attachShader(program,fs); gl.linkProgram(program);
    gl.deleteShader(vs); gl.deleteShader(fs);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const attrs=['aPosition','aNormal','aColor','aMaterial'].map((name,i)=>({
      loc:gl.getAttribLocation(program,name), size:[3,3,4,1][i], start:[0,3,6,10][i]
    }));
    const u=Object.fromEntries(['uFocus','uRight','uUp','uToward','uSize','uNight','uShift','uTurn']
      .map(name=>[name,gl.getUniformLocation(program,name)]));

    function buffer(source,type=gl.STATIC_DRAW) {
      const id=gl.createBuffer(); ownedBuffers.push(id);
      const batch={id,count:0};
      upload(batch,source,type);
      return batch;
    }
    function upload(batch,source,type) {
      gl.bindBuffer(gl.ARRAY_BUFFER,batch.id);
      const data=source.data;
      gl.bufferData(gl.ARRAY_BUFFER,data,type);
      batch.count=data.length/11;
    }
    function draw(batch,start=0) {
      if(start>=batch.count)return;
      gl.bindBuffer(gl.ARRAY_BUFFER,batch.id);
      for(const {loc,size,start} of attrs) {
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc,size,gl.FLOAT,false,44,start*4);
      }
      gl.drawArrays(gl.TRIANGLES,start,batch.count-start);
    }

    function actorTransform(x=0,z=0,heading=0,bob=0) {
      gl.uniform3f(u.uShift,x,bob,z);
      gl.uniform2f(u.uTurn,Math.cos(heading),Math.sin(heading));
    }
    const residentMesh=residentModelCache(shape=>buffer(shape));
    const eyeMesh=eyeModelCache(shape=>buffer(shape));
    const carousel=carouselCache(shape=>buffer(shape));
    const windChimes=windChimeCache(shape=>buffer(shape));
    // Snow mounds accumulate on residents who stay out in the weather.
    let residentSnow={};
    const capCache=new Map();
    function residentCap(id) {
      const level=residentSnow[id]||0;
      if(level<=.02) return null;
      const key=id+':'+Math.round(level*10)/10;
      if(!capCache.has(key)) {
        const shape=mesh(8,6);
        window.KadaiWinterModels.snowCap(shape,id,level);
        capCache.set(key,buffer(shape));
      }
      return capCache.get(key);
    }
    const seatItem=window.KadaiCollectibles.items.find(item=>item.seated);
    // Stationary props (boats, lighthouse, parked cars, carousel) snow over too.
    let propSnowLevels={};
    const propCapCache=new Map();
    function propCap(target) {
      const level=propSnowLevels[target]||0;
      if(level<=.02) return null;
      const key=target+':'+Math.round(level*10)/10;
      if(!propCapCache.has(key)) {
        const shape=mesh(8,6);
        window.KadaiWinterModels.propSnow(shape,target,level);
        propCapCache.set(key,buffer(shape));
      }
      return propCapCache.get(key);
    }
    const contact=mesh();
    contact.shadow(.09,-.04,.43,.32,.26,.071);
    const residentShadow=buffer(contact);

    const scene=districtMeshes(places);
    const labels=labelPositions(scene.layout);
    const doorLamps=doorLampCache(scene.layout,shape=>buffer(shape));
    const land=buffer(scene.world), shadows=buffer(scene.shade);
    let collected=new Set();
    const gems=buffer(buildPickups(collected),gl.DYNAMIC_DRAW);
    const trail=window.KadaiCatTrail, trailBuffer=buffer(mesh(),gl.DYNAMIC_DRAW);
    let trailVersion=-1, verticesPerPaw=0;
    scene.world=null; scene.shade=null;
    const player=buffer(mesh(),gl.DYNAMIC_DRAW), playerShadow=buffer(mesh(),gl.DYNAMIC_DRAW);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform3fv(u.uRight,right);
    gl.uniform3fv(u.uUp,up);
    gl.uniform3fv(u.uToward,toward);

    function resize() {
      if(!active)return;
      const parent=canvas.parentElement;
      width=parent.clientWidth; height=parent.clientHeight;
      if(!width || !height)return;
      factor=width/height;
      const pixelRatio=Math.min(devicePixelRatio||1,width<650?1.55:1.8);
      const w=Math.round(width*pixelRatio),h=Math.round(height*pixelRatio);

      if(canvas.width!==w) canvas.width=w;
      if(canvas.height!==h) canvas.height=h;
      gl.viewport(0,0,canvas.width,canvas.height);
      if(lastDraw===-Infinity) {
        zoom=idealZoom();
        focus=idealFocus();
      }
    }
    function idealZoom() {return cameraFor(game,factor)[0];}
    function idealFocus() {return cameraFor(game,factor)[1];}
    function projected(x,y,z) {
      const v=[x-focus[0],y-focus[1],z-focus[2]];
      const sx=(0.5+dot(v,right)/(2*zoom*factor))*width;
      const sy=(0.5-dot(v,up)/(2*zoom))*height;
      return {x:sx,y:sy,visible:sx>=54&&sx<=width-54&&sy>=31&&sy<=height-38};
    }
    function render(time) {
      if(!active)return;
      frame=requestAnimationFrame(render);
      if(!seen || !width || !height || time-lastDraw<20)return;
      const first=lastDraw===-Infinity;
      const dt=first?1:Math.min(.12,(time-lastDraw)/1000);
      lastDraw=time;
      const easing=1-Math.exp(-6*dt);
      zoom+=(idealZoom()-zoom)*easing;
      const target=idealFocus();
      focus=focus.map((value,i)=>value+(target[i]-value)*easing);
      nightAmount+=(stages[game.weather]-nightAmount)*easing;
      const seconds=time/1000;
      const pose=`${game.x}:${game.z}:${game.heading}:${game.moving}:${game.inventory.equipped}:${game.inventory.scarf}:${game.inventory.mittens}:${game.snowCover}:${game.canopyCover}`;
      if(first || pose!==oldPose || game.moving) {
        oldPose=pose;
        const model=mesh(12,8), blob=mesh();
        window.KadaiModels.avatar(model,game.x,game.z,game.heading,seconds,game.moving,game.inventory,game.snowCover,false);
        if(game.inventory.equipped) window.KadaiWinterModels.umbrella(model,game.x,game.z,game.heading,seconds,game.moving,game.canopyCover);
        blob.shadow(game.x+0.11,game.z-0.05,.55,.40,.33,0.065);
        upload(player,model,gl.DYNAMIC_DRAW);
        upload(playerShadow,blob,gl.DYNAMIC_DRAW);
      }
      gl.clearColor(.64-.56*nightAmount,.78-.68*nightAmount,.83-.64*nightAmount,1);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform3fv(u.uFocus,focus);
      gl.uniform2f(u.uSize,zoom*factor,zoom);
      gl.uniform1f(u.uNight,nightAmount);
      const actors=walkingResidents();
      actorTransform();
      draw(land); draw(gems);
      if(trail?.count) {
        if(trailVersion!==trail.revision) {
          const stamps=mesh();
          trail.writeMesh(stamps); upload(trailBuffer,stamps,gl.DYNAMIC_DRAW);
          verticesPerPaw=trailBuffer.count/trail.count;trailVersion=trail.revision;
        }
        draw(trailBuffer,verticesPerPaw*trail.first);
      }
      if(carousel && visibleProp(carouselSite,3.3,focus,zoom,factor)) {
        for(const pose of carousel(reducedMotion?.matches?0:seconds)) {
          actorTransform(pose.x,pose.z,pose.heading,pose.bob);
          draw(pose.part);
        }
        actorTransform();
      }
      const chimeStep=chimeFrame(time,focus,zoom,factor);
      const chimes=chimeStep>=0 ? windChimes(chimeStep) : null;
      if(chimes) draw(chimes.chime);
      const doorFixtures=doorLamps(time,focus,zoom,factor);
      for(const lamp of doorFixtures) draw(lamp.body);
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      draw(shadows); draw(playerShadow);
      for(const actor of actors) {
        actorTransform(actor.x,actor.z);
        draw(residentShadow);
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      actorTransform();
      draw(player);
      for(const actor of actors) {
        actorTransform(actor.x,actor.z,actor.heading);
        draw(residentMesh(actor));
      }
      for(const actor of actors) {
        const cap=residentCap(actor.model);
        if(cap) { actorTransform(actor.x,actor.z,actor.heading,residentBob(actor)); draw(cap); }
      }
      if(seatItem) {
        const cap=residentCap(seatItem.id);
        if(cap) { actorTransform(seatItem.x,seatItem.z,0); draw(cap); }
      }
      for(const target of Object.keys(propSnowLevels)) {
        const cap=propCap(target);
        if(cap) { actorTransform(); draw(cap); }
      }
      for(const face of facePoses(game,actors,time)) {
        actorTransform(face.x,face.z,face.heading,face.bob);
        draw(eyeMesh(face));
      }
      if(chimes || doorFixtures.length) {
        actorTransform();
        gl.enable(gl.BLEND);
        gl.depthMask(false);
        if(chimes) draw(chimes.glass);
        for(const lamp of doorFixtures) draw(lamp.panes);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
      onProjection(labels.map(p=>({id:p.id,...projected(p.x,p.y,p.z)})),actors);
    }
    function contextLost(event) {
      event.preventDefault();
      destroy();
      onUnavailable();
    }
    function destroy() {
      if(!active)return;
      active=false;
      cancelAnimationFrame(frame);
      canvas.removeEventListener('webglcontextlost',contextLost);
      ownedBuffers.forEach(id=>gl.deleteBuffer(id));
      gl.deleteProgram(program);
    }
    canvas.addEventListener('webglcontextlost',contextLost);
    function setVisible(value) {
      if(value===seen)return;
      seen=value;
      if(!seen) cancelAnimationFrame(frame);
      else if(active) frame=requestAnimationFrame(render);
    }
    resize();
    frame=requestAnimationFrame(render);
    return {update(state){Object.assign(game,state);},setWeather(stage){setStage(game,stage);},
      project:projected,
      setResidentSnow(levels){residentSnow=levels||{};},
      setPropSnow(levels){propSnowLevels=levels||{};},
      setInventory(state){
        game.inventory=state;
        if(state.collected.length===collected.size && state.collected.every(id=>collected.has(id))) return;
        collected=new Set(state.collected);
        upload(gems,buildPickups(collected),gl.DYNAMIC_DRAW);
      },
      pickPlace(x,y){return pickBuilding(x,y,width,height,zoom,focus,scene.layout,collected);},setVisible,resize,destroy};
  }
  // Rasterize the same 3D models into a depth buffer when WebGL is unavailable.
  function createSoftware(canvas, places, onProjection) {
    const ctx=canvas.getContext('2d',{alpha:false});
    if(!ctx) throw new Error('Canvas 2D is unavailable');
    const sun=unit([-.56,.83,.51]);
    const world=districtMeshes(places,()=>mesh(7,5),true);
    const labels=labelPositions(world.layout);
    const doorLamps=doorLampCache(world.layout,shape=>transform(shape.data));
    const game={x:0,z:0,heading:0,moving:false,started:false,weather:0,snowCover:0,canopyCover:0,inventory:{}};
    let active=true,frame=0,oldRender=-Infinity,lastPaint='',seen=true;
    let width=0,height=0,w=0,h=0,aspect=1,image,pixels32,depth,zoom=11.8,focus=[0,0.1,0];
    let lowResolution=false, nightAmount=0;
    let originX=0,originY=0,scaleX=1,scaleY=1;

    function transform(source,actor) {
      const yaw=actor?.heading || 0, cs=Math.cos(yaw), sn=Math.sin(yaw);
      const dx=actor?.x || 0, dz=actor?.z || 0, dy=actor?.bob || 0;
      const out=new Float32Array(source.length/11*8);
      let k=0;
      for(let i=0;i<source.length;i+=11) {
        if(i%33===0 && source[i+10]===0) {
          const nx=source[i+3]+source[i+14]+source[i+25];
          const ny=source[i+4]+source[i+15]+source[i+26];
          const nz=source[i+5]+source[i+16]+source[i+27];
          if(ny*toward[1]+(nz*cs-nx*sn)*toward[2]<-.12) { i+=22;continue; }
        }
        const x=dx+source[i]*cs+source[i+2]*sn;
        const y=source[i+1]+dy, z=dz+source[i+2]*cs-source[i]*sn;
        out[k]=x*right[0]+z*right[2];
        out[k+1]=x*up[0]+y*up[1]+z*up[2];
        out[k+2]=-x*toward[0]-y*toward[1]-z*toward[2];
        const material=source[i+10];
        const nx=source[i+3]*cs+source[i+5]*sn, nz=source[i+5]*cs-source[i+3]*sn;
        const light=Math.max(0,nx*sun[0]+source[i+4]*sun[1]+nz*sun[2]);
        const multiplier=material===7?.82+.18*light:(material===2||material===4||material===6)?1:.69+.34*light;
        for(let c=0;c<3;c++) out[k+3+c]=source[i+6+c]*multiplier;
        out[k+6]=source[i+9];
        out[k+7]=material;
        k+=8;
      }
      return out.subarray(0,k);
    }
    const land=transform(world.world.data), shadows=transform(world.shade.data);
    const carouselCourt=transform(world.carouselPlaza.world.data);
    const carouselShadow=transform(world.carouselPlaza.shade.data);
    let collected=new Set(), gems=transform(buildPickups(collected).data);
    // Geometry has been copied into buffers, so the large staging lists are no longer needed.
    world.world=null; world.shade=null; world.carouselPlaza=null;

    const residentMesh=residentModelCache(shape=>shape.data.slice());
    const eyeMesh=eyeModelCache(shape=>shape.data.slice());
    const carousel=carouselCache(shape=>shape.data.slice(),true);
    const windChimes=windChimeCache(shape=>transform(shape.data));
    // Snow mounds accumulate on residents who stay out in the weather.
    let residentSnow={};
    const capCache=new Map();
    function residentCap(id) {
      const level=residentSnow[id]||0;
      if(level<=.02) return null;
      const key=id+':'+Math.round(level*10)/10;
      if(!capCache.has(key)) {
        const shape=mesh(8,6);
        window.KadaiWinterModels.snowCap(shape,id,level);
        capCache.set(key,shape.data.slice());
      }
      return capCache.get(key);
    }
    const seatItem=window.KadaiCollectibles.items.find(item=>item.seated);
    // Stationary props (boats, lighthouse, parked cars, carousel) snow over too.
    let propSnowLevels={};
    const propCapCache=new Map();
    function propCap(target) {
      const level=propSnowLevels[target]||0;
      if(level<=.02) return null;
      const key=target+':'+Math.round(level*10)/10;
      if(!propCapCache.has(key)) {
        const shape=mesh(8,6);
        window.KadaiWinterModels.propSnow(shape,target,level);
        propCapCache.set(key,shape.data.slice());
      }
      return propCapCache.get(key);
    }
    let carouselFrame=-1, carouselParts=[];
    const contact=mesh();
    contact.shadow(.09,-.04,.43,.32,.26,.071);
    let basePixels,baseDepth,baseKey='',avatarKey='',avatarMesh,footShadow;
    const trail=window.KadaiCatTrail;
    let trailVersion=-1,trailGeometry=null,valuesPerPaw=0;
    const sizeAndFocus=()=>cameraFor(game,aspect);
    function resize() {
      width=canvas.parentElement.clientWidth;
      height=canvas.parentElement.clientHeight;
      if(!width||!height)return;
      aspect=width/height;
      setResolution(game.moving);
      if(oldRender===-Infinity) [zoom,focus]=sizeAndFocus();
    }
    function setResolution(moving) {
      lowResolution=moving;
      const ratio=Math.min(moving?1:1.25,(moving?780:1500)/width,(moving?530:940)/height);
      const nextW=Math.round(width*ratio),nextH=Math.round(height*ratio);
      if(w===nextW && h===nextH && image) return;
      w=nextW;h=nextH;
      canvas.width=w;canvas.height=h;
      image=ctx.createImageData(w,h);
      pixels32=new Uint32Array(image.data.buffer);
      depth=new Float32Array(w*h);
      baseDepth=new Float32Array(w*h);basePixels=new Uint8ClampedArray(w*h*4);
      baseKey='';lastPaint='';
    }

    function draw(buffer, blend) {
      const pixels=image.data;
      const night=nightAmount;
      const dusk=Math.max(0,1-Math.abs((night-.69)*4.2));
      const shadowLight=Math.max(0,Math.min(1,(night-.24)/.72));
      const wetness=Math.max(0,1-Math.abs((night-.43)*3.8));
      // Weather is constant across a draw call. Index its color transform by material.
      const lit=[255*(1-.80*night),255*(1-.716*night),255*(1-.514*night),
        5.6*night+13*dusk,7.9*night+1.5*dusk,15.3*night-6.8*dusk];
      const plain=[255,255,255,0,0,0];
      const lamp=[255*(1-night),255*(1-night),255*(1-night),255*night,201*night,94*night];
      const fabric=[255*(1-.36*night),255*(1-.44*night),255*(1-.36*night),7.14*night,6.38*night,9.69*night];
      const palette=[lit,lit,plain,lit,plain,lamp,plain,plain,fabric];
      const {min,max,ceil,floor}=Math;
      for(let i=0;i<buffer.length;i+=24) {
        const mat=buffer[i+7];
        if((mat===4 && !shadowLight) || (mat===6 && !wetness)) continue;
        const b=i+8,c=i+16;
        const ax=buffer[i]*scaleX+originX, ay=originY-buffer[i+1]*scaleY;
        const bx=buffer[b]*scaleX+originX, by=originY-buffer[b+1]*scaleY;
        const cx=buffer[c]*scaleX+originX, cy=originY-buffer[c+1]*scaleY;
        const left=min(ax,bx,cx), rightEdge=max(ax,bx,cx);
        const top=min(ay,by,cy), bottom=max(ay,by,cy);
        if(rightEdge<0 || bottom<0 || left>=w || top>=h) continue;
        const x0=max(0,floor(left)), x1=min(w-1,ceil(rightEdge));
        const y0=max(0,floor(top)), y1=min(h-1,ceil(bottom));
        const area=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
        if(area>-.01 && area<.01)continue;
        const inverse=1/area;
        const adx=(by-cy)*inverse, ady=(cx-bx)*inverse;
        const bdx=(cy-ay)*inverse, bdy=(ax-cx)*inverse;
        const a0=adx*(x0+.5-cx)+ady*(y0+.5-cy), b0=bdx*(x0+.5-cx)+bdy*(y0+.5-cy);
        const cz=buffer[c+2], az=buffer[i+2]-cz,bz=buffer[b+2]-cz;
        const shared=(buffer[i+3]===buffer[b+3]&&buffer[b+3]===buffer[c+3]&&buffer[i+4]===buffer[b+4]&&buffer[b+4]===buffer[c+4]&&buffer[i+5]===buffer[b+5]&&buffer[b+5]===buffer[c+5]);
        const baseR=buffer[c+3],baseG=buffer[c+4],baseB=buffer[c+5];
        const dr=buffer[i+3]-baseR,dg=buffer[i+4]-baseG,db=buffer[i+5]-baseB;
        const er=buffer[b+3]-baseR,eg=buffer[b+4]-baseG,eb=buffer[b+5]-baseB;
        const tint=palette[mat]||lit;
        const redScale=tint[0],greenScale=tint[1],blueScale=tint[2];
        const redBias=tint[3],greenBias=tint[4],blueBias=tint[5];
        if(shared && !blend) {
          // Most visible pavement, walls and roofs are flat colored.
          const r=min(255,max(0,Math.round(baseR*redScale+redBias)));
          const g=min(255,max(0,Math.round(baseG*greenScale+greenBias)));
          const bl=min(255,max(0,Math.round(baseB*blueScale+blueBias)));
          const value=(255<<24)|(bl<<16)|(g<<8)|r;
          for(let y=y0;y<=y1;y++) {
            let a=a0+ady*(y-y0),bm=b0+bdy*(y-y0),at=y*w+x0;
            for(let x=x0;x<=x1;x++,a+=adx,bm+=bdx,at++) {
              if(a<-.00001 || bm<-.00001 || a+bm>1.00001) continue;
              const z=cz+a*az+bm*bz;
              if(z<=depth[at]+.000005) {depth[at]=z;pixels32[at]=value;}
            }
          }
          continue;
        }
        for(let y=y0;y<=y1;y++) {
          let a=a0+ady*(y-y0), bMix=b0+bdy*(y-y0), at=y*w+x0;
          for(let x=x0;x<=x1;x++,a+=adx,bMix+=bdx,at++) {
            const cMix=1-a-bMix;
            if(a<-.00001||bMix<-.00001||cMix<-.00001)continue;
            const z=cz+a*az+bMix*bz;
            if(z>depth[at]+.000005)continue;
            const j=at*4;
            const r=(shared?baseR:baseR+a*dr+bMix*er)*redScale+redBias;
            const g=(shared?baseG:baseG+a*dg+bMix*eg)*greenScale+greenBias;
            const bl=(shared?baseB:baseB+a*db+bMix*eb)*blueScale+blueBias;
            if(blend){
              const alpha=Math.min(1,(a*buffer[i+6]+bMix*buffer[b+6]+cMix*buffer[c+6])*(mat===4?shadowLight:mat===6?wetness:1.30));
              pixels[j]+=(r-pixels[j])*alpha;
              pixels[j+1]+=(g-pixels[j+1])*alpha;
              pixels[j+2]+=(bl-pixels[j+2])*alpha;
            }else{
              depth[at]=z;
              pixels[j]=r;pixels[j+1]=g;pixels[j+2]=bl;pixels[j+3]=255;
            }
          }
        }
      }
    }

    function background() {
      const r=Math.round(163-143*nightAmount),g=Math.round(199-173*nightAmount),b=Math.round(212-163*nightAmount);
      pixels32.fill((255<<24)|(b<<16)|(g<<8)|r);
      depth.fill(Infinity);
    }
    function render(time) {
      if(!active)return;
      frame=requestAnimationFrame(render);
      if(!seen||!image||time-oldRender<34)return;
      const ease=oldRender===-Infinity?1:1-Math.exp(-7*Math.min(.15,(time-oldRender)/1000));
      oldRender=time;
      if(game.moving!==lowResolution) setResolution(game.moving);
      const [wanted,target]=sizeAndFocus();
      zoom+=(wanted-zoom)*ease;
      focus=focus.map((value,i)=>value+(target[i]-value)*ease);
      nightAmount+=(stages[game.weather]-nightAmount)*ease;
      const streetKey=[nightAmount.toFixed(2),zoom.toFixed(3),...focus.map(n=>n.toFixed(3))].join();
      const poseKey=[game.x,game.z,game.heading,game.moving,game.snowCover,game.canopyCover,game.inventory.equipped,game.inventory.scarf,game.inventory.mittens].join();
      // A visitor can still address a resident and turn them around with
      // reduced motion enabled, even while the walking clock is stopped.
      const life=window.KadaiStreetLife;
      const actors=walkingResidents(), faces=facePoses(game,actors,time);
      // The carousel and residents share one animation clock in the software renderer.
      const motionFrame=Math.floor(time/72);
      const propsTime=motionFrame*72;
      const lifeFrame=life?.moving ? motionFrame :
        life ? actors.map(actor=>actor.heading).join() : 0;
      const showCarousel=carousel && visibleProp(carouselSite,3.3,focus,zoom,aspect);
      const turnFrame=showCarousel ? (reducedMotion?.matches?0:motionFrame) : -1;
      const chimeStep=chimeFrame(propsTime,focus,zoom,aspect);
      const doorFixtures=doorLamps(propsTime,focus,zoom,aspect);
      const key=streetKey+'|'+(trail?.revision||0)+','+(trail?.first||0)+'|'+poseKey+'|'+lifeFrame+'|'+faces.map(face=>face.lid).join('')+'|'+turnFrame+'|'+chimeStep+'|'+doorFixtures.map(lamp=>lamp.key).join()+'|'+Object.entries(residentSnow).map(([id,v])=>id+Math.round((v||0)*10)).join()+'|'+Object.entries(propSnowLevels).map(([id,v])=>id+Math.round((v||0)*10)).join();
      if(key===lastPaint&&!game.moving)return;
      lastPaint=key;
      scaleX=w/(2*zoom*aspect);scaleY=h/(2*zoom);
      originX=w/2-dot(focus,right)*scaleX;originY=h/2+dot(focus,up)*scaleY;
      if(poseKey!==avatarKey || game.moving) {
        avatarKey=poseKey;
        const player=mesh(8,6),blob=mesh(7,5);
        window.KadaiModels.avatar(player,game.x,game.z,game.heading,time/1000,game.moving,game.inventory,game.snowCover,false);
        if(game.inventory.equipped) window.KadaiWinterModels.umbrella(player,game.x,game.z,game.heading,time/1000,game.moving,game.canopyCover);
        blob.shadow(game.x+.11,game.z-.05,.55,.4,.35,.065);
        footShadow=transform(blob.data);
        avatarMesh=transform(player.data);
      }
      // Preserve the street and its depth buffer while neighbors walk past it.
      if(streetKey!==baseKey) {
        background();
        draw(land,false);
        if(showCarousel) draw(carouselCourt,false);
        draw(gems,false);
        draw(shadows,true);
        if(showCarousel) draw(carouselShadow,true);
        if(!game.moving) {
          baseKey=streetKey;
          baseDepth.set(depth);basePixels.set(image.data);
        }
      } else {
        depth.set(baseDepth);image.data.set(basePixels);
      }
      if(trail?.count && trail.first<trail.count) {
        if(trailVersion!==trail.revision) {
          const stamps=mesh();trail.writeMesh(stamps);
          trailGeometry=transform(stamps.data);
          valuesPerPaw=trailGeometry.length/trail.count;trailVersion=trail.revision;
        }
        draw(trailGeometry.subarray(valuesPerPaw*trail.first),false);
      }
      if(showCarousel) {
        if(turnFrame!==carouselFrame) {
          carouselFrame=turnFrame;
          carouselParts=carousel(turnFrame*.072).map(pose=>transform(pose.part,pose));
        }
        for(const part of carouselParts) draw(part,false);
      }
      for(const lamp of doorFixtures) draw(lamp.body,false);
      draw(footShadow,true);
      for(const actor of actors) draw(transform(contact.data,{x:actor.x,z:actor.z}),true);
      draw(avatarMesh,false);
      for(const actor of actors) draw(transform(residentMesh(actor),actor),false);
      for(const actor of actors) {
        const cap=residentCap(actor.model);
        if(cap) draw(transform(cap,{x:actor.x,z:actor.z,heading:actor.heading,bob:residentBob(actor)}),false);
      }
      if(seatItem) {
        const cap=residentCap(seatItem.id);
        if(cap) draw(transform(cap,{x:seatItem.x,z:seatItem.z}),false);
      }
      for(const target of Object.keys(propSnowLevels)) {
        const cap=propCap(target);
        if(cap) draw(cap,false);
      }
      for(const face of faces) draw(transform(eyeMesh(face),face),false);
      if(chimeStep>=0) {
        const chimes=windChimes(chimeStep);
        draw(chimes.chime,false);
        draw(chimes.glass,true);
      }
      for(const lamp of doorFixtures) draw(lamp.panes,true);
      ctx.putImageData(image,0,0);
      onProjection(labels.map(place=>{
        const pos=[place.x,place.y,place.z];
        const x=(originX+dot(pos,right)*scaleX)*width/w;
        const y=(originY-dot(pos,up)*scaleY)*height/h;
        return {id:place.id,x,y,visible:x>=54&&x<=width-54&&y>=31&&y<=height-38};
      }),actors);
    }

    function setVisible(value) {
      if(value===seen)return;
      seen=value;
      if(!seen) cancelAnimationFrame(frame);
      else if(active) frame=requestAnimationFrame(render);
    }
    resize();
    frame=requestAnimationFrame(render);
    return {
      update(state){Object.assign(game,state);}, setWeather(stage){setStage(game,stage);},
      setResidentSnow(levels){residentSnow=levels||{};lastPaint='';},
      setPropSnow(levels){propSnowLevels=levels||{};lastPaint='';},
      project(x,y,z){
        const p=[x-focus[0],y-focus[1],z-focus[2]],scale=height/(2*zoom);
        return {x:width/2+dot(p,right)*scale,y:height/2-dot(p,up)*scale};
      },
      setInventory(state){
        game.inventory=state;
        lastPaint='';
        if(state.collected.length===collected.size && state.collected.every(id=>collected.has(id))) return;
        collected=new Set(state.collected);
        gems=transform(buildPickups(collected).data);
        baseKey='';
      },
      pickPlace(x,y){return pickBuilding(x,y,width,height,zoom,focus,world.layout,collected);},
      setVisible, resize,
      destroy(){active=false;cancelAnimationFrame(frame);},
    };
  }

  // Snow uses a separate surface so a still street can keep its cached 3D frame.
  function atmosphere(surface, project, getUmbrella, setSceneVisible) {
    const canvas = document.createElement('canvas');
    canvas.className = 'street-weather';
    canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    surface.insertAdjacentElement('afterend',canvas);
    const ctx = canvas.getContext('2d');
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const main = surface.closest('main');
    const rooms = Array.from(document.querySelectorAll('dialog, #detailOverlay'));
    let snowfall=0;
    let stage=0, width=0, height=0, frame=0, previous=0, elapsed=0, visible=true, active=true;
    let seed=32571;
    function random() {
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      return seed/4294967296;
    }
    // Small distant grains, mid-distance flakes and occasional soft flakes close to the lens.
    const layers = [
      {max:195, space:5400, minimum:53, radius:.65, extra:.65, speed:15, wind:4, swing:3, alpha:.67},
      {max:106, space:9400, minimum:28, radius:1.15, extra:1.05, speed:29, wind:8, swing:8, alpha:.82},
      {max:25, space:42000, minimum:8, radius:2.75, extra:1.65, speed:44, wind:13, swing:17, alpha:.61},
    ];
    for (const layer of layers) {
      layer.flakes=Array.from({length:layer.max},()=>({
        x:random(), y:random(), scale:random(), rate:.65+.72*random(),
        sway:.36+.43*random(), phase:random()*Math.PI*2, alpha:.65+.35*random(),
      }));
    }
    const wrap = (n,span)=>n-Math.floor(n/span)*span;

    // Cache the soft, irregular edges once; each frame only stamps small sprites.
    function flakeSprite(warm, close) {
      const stamp=document.createElement('canvas');
      stamp.width=32;stamp.height=32;
      const brush=stamp.getContext('2d');
      if (!brush) return stamp;
      const halo=brush.createRadialGradient(16,16,1,16,16,15);
      halo.addColorStop(0,warm?'#fff4ca':'#fbfdff');
      halo.addColorStop(close?.30:.49,warm?'rgba(255,231,174,.91)':'rgba(247,252,255,.93)');
      halo.addColorStop(close?.77:.84,warm?'rgba(255,220,157,.25)':'rgba(228,243,255,.28)');
      halo.addColorStop(1,warm?'rgba(255,220,157,0)':'rgba(226,242,255,0)');
      brush.fillStyle=halo;
      brush.fillRect(0,0,32,32);
      if(!close) {
        brush.fillStyle=warm?'rgba(255,249,222,.72)':'rgba(255,255,255,.76)';
        brush.beginPath();
        brush.ellipse(15,15,6,4.5,-.58,0,Math.PI*2);
        brush.fill();
      }
      return stamp;
    }
    const cool=[flakeSprite(false,false),flakeSprite(false,true)];
    const warm=[flakeSprite(true,false),flakeSprite(true,true)];
    const lampHalo=document.createElement('canvas');
    lampHalo.width=80;lampHalo.height=80;
    const haloBrush=lampHalo.getContext('2d');
    if(haloBrush) {
      const halo=haloBrush.createRadialGradient(40,40,1,40,40,40);
      halo.addColorStop(0,'rgba(255,224,151,.18)');
      halo.addColorStop(.3,'rgba(255,218,150,.085)');
      halo.addColorStop(1,'rgba(255,214,149,0)');
      haloBrush.fillStyle=halo;haloBrush.fillRect(0,0,80,80);
    }

    function streetLights() {
      if(stage<3 || typeof project!=='function')return [];
      const p=project(0,2.12,0), q=project(1.15,2.12,0);
      const radius=Math.max(15,Math.min(94,Math.hypot(q.x-p.x,q.y-p.y)));
      const lights=[];
      lampSpots.forEach(([wx,wz],i)=>{
        const {x,y}=project(wx,2.12,wz);
        if(x < -radius || x > width+radius || y < -radius || y > height+radius)return;
        lights.push({x,y,radius,i});
      });
      return lights;
    }
    // Clip flakes from the sheltered space below the carried canopy.
    function umbrellaShelter() {
      const owner=getUmbrella?.();
      if(!owner || !project)return null;
      const top=project(owner.x,1.95,owner.z);
      const rim=project(owner.x+.9,1.95,owner.z);
      const feet=project(owner.x,0,owner.z);
      const radius=Math.max(1,Math.hypot(rim.x-top.x,rim.y-top.y));
      return {x:top.x, y:top.y, radius, height:Math.max(radius,feet.y-top.y+radius*.12)};
    }
    function smoothEdge(t) {
      const f=Math.min(1,Math.max(0,t));
      return f*f*(3-2*f);
    }
    function snowTransmission(x,y,shelter) {
      if(!shelter)return 1;
      const dx=(x-shelter.x)/shelter.radius;
      const dy=(y-shelter.y)/shelter.height;
      if(Math.abs(dx)>=1 || dy>=1 || dy<=-.1)return 1;
      const fromRim=smoothEdge((dy+.1)/.19);
      const side=smoothEdge((Math.abs(dx)-.82)/.18);
      const base=smoothEdge((dy-.84)/.16);
      return 1-fromRim*(1-side)*(1-base);
    }
    function paint(shelter=umbrellaShelter()) {
      if(!ctx || !width || !height)return;
      const t=motion.matches?4:elapsed;
      const lights=streetLights();
      // Apply intensity after clamping the viewport budget so every size gets five distinct levels.
      const density=.28+.72*snowfall;
      const size=1+snowfall*.32;
      ctx.clearRect(0,0,width,height);
      ctx.globalAlpha=stage===4?.84:.48;
      for(const l of lights) {
        const glow=l.radius*.72;
        ctx.drawImage(lampHalo,l.x-glow,l.y-glow,glow*2,glow*2);
      }
      for(let depth=0;depth<layers.length;depth++) {
        const layer=layers[depth], near=depth===2?1:0;
        const budget=Math.min(layer.max,Math.max(layer.minimum,width*height/layer.space));
        const count=Math.round(budget*density);
        for(let i=0;i<count;i++) {
          const flake=layer.flakes[i];
          const y=wrap(flake.y*(height+20)+t*layer.speed*flake.rate,height+20)-10;
          const sway=Math.sin(t*flake.sway+flake.phase)*layer.swing;
          const x=wrap(flake.x*(width+36)+t*layer.wind*flake.rate+sway,width+36)-18;
          const r=(layer.radius+layer.extra*flake.scale)*size;
          const transmission=snowTransmission(x,y,shelter);
          if(transmission===0)continue;
          let tint=false;
          for(const l of lights) {
            const dx=x-l.x, dy=(y-l.y-l.radius*.16)*.85;
            if(dx*dx+dy*dy<l.radius*l.radius*.7){tint=true;break;}
          }
          ctx.globalAlpha=transmission*Math.min(1,layer.alpha*flake.alpha+(tint?.15:0));
          ctx.drawImage(tint?warm[near]:cool[near],x-r,y-r,r*2,r*2);
        }
      }
      // Only the portion passing through the lantern's pool of light is visible.
      for(const l of lights) {
        for(let k=0;k<3;k++) {
          const phase=wrap(t*(.20+k*.025)+l.i*.382+k*.317,1);
          const lateral=Math.sin(l.i*4.71+k*2.29)*.48;
          const x=l.x+l.radius*(lateral+phase*.18+.055*Math.sin(phase*4+l.i));
          const y=l.y+l.radius*(-.42+phase*1.36);
          const radius=Math.max(1.1,Math.min(2.25,l.radius*.038));
          ctx.globalAlpha=snowTransmission(x,y,shelter)*(stage===4?.72:.42)*Math.sin(phase*Math.PI);
          ctx.drawImage(warm[0],x-radius,y-radius,radius*2,radius*2);
        }
      }
      ctx.globalAlpha=1;
    }

    function canPaint() {
      return active && visible && !document.hidden && !main?.inert &&
        !rooms.some(el=>el.tagName==='DIALOG'?el.open:!el.hidden);
    }
    function tick(ms) {
      frame=0;
      if(!canPaint()||motion.matches)return;
      if(!previous)previous=ms;
      const delta=ms-previous;
      if(delta>=36) {
        const seconds=Math.min(delta,200)/1000;
        snowfall+=(stage/4-snowfall)*(1-Math.exp(-seconds*2.2));
        elapsed+=seconds*(1+snowfall*.55);
        previous=ms;
        paint();
      }
      frame=requestAnimationFrame(tick);
    }
    function refresh() {
      cancelAnimationFrame(frame);frame=0;previous=0;
      const visible=canPaint();
      setSceneVisible(visible);
      if(!visible)return;
      if(motion.matches)snowfall=stage/4;
      paint();
      if(!motion.matches)frame=requestAnimationFrame(tick);
    }
    let stillProjection='';
    // When snowfall animation is disabled, lights and shelter still follow camera movement.
    function sync() {
      if(!motion.matches || !canPaint())return;
      const shelter=umbrellaShelter();
      const signature=[];
      if(stage>=3 && project) {
        const a=project(0,2.12,0),b=project(4,2.12,0);
        signature.push(Math.round(a.x),Math.round(a.y),Math.round(b.x));
      }
      if(shelter)signature.push(Math.round(shelter.x),Math.round(shelter.y),Math.round(shelter.radius));
      const key=signature.join(',');
      if(key===stillProjection)return;
      stillProjection=key;
      paint(shelter);
    }
    function resize() {
      width=canvas.parentElement.clientWidth;height=canvas.parentElement.clientHeight;
      const ratio=Math.min(window.devicePixelRatio||1,1.4);
      const w=Math.max(1,Math.round(width*ratio)),h=Math.max(1,Math.round(height*ratio));
      if(canvas.width===w && canvas.height===h && frame) return;
      if(canvas.width!==w) canvas.width=w;
      if(canvas.height!==h) canvas.height=h;
      ctx?.setTransform(ratio,0,0,ratio,0,0);
      refresh();
    }
    const observer='IntersectionObserver' in window?new IntersectionObserver(entries=>{
      visible=entries[0].isIntersecting;refresh();
    }):null;
    observer?.observe(canvas);
    const dialogs=new MutationObserver(refresh);
    for(const el of [main,...rooms]) {
      if(el) dialogs.observe(el,{attributes:true,attributeFilter:['open','hidden','inert']});
    }
    document.addEventListener('visibilitychange',refresh);
    motion.addEventListener?.('change',refresh);
    resize();
    return {
      set(value){const next=Math.min(4,Math.max(0,Math.floor(Number(value)||0)));if(next!==stage){stage=next;refresh();}},
      resize, sync,
      destroy(){
        active=false;cancelAnimationFrame(frame);observer?.disconnect();dialogs.disconnect();
        document.removeEventListener('visibilitychange',refresh);motion.removeEventListener?.('change',refresh);canvas.remove();
      },
    };
  }

  function create(canvas, places, onProjection, onUnavailable) {
    let surface=canvas, renderer, air;
    const actor={x:0,z:0,heading:0,equipped:false};
    const projectScene=(markers,actors)=>{
      onProjection(markers);
      window.KadaiCollectibles.projectResidents?.(renderer.project,actors);
      air?.sync();
    };
    try {
      renderer=createWebGL(canvas,places,projectScene,onUnavailable);
    } catch {
      // A fresh canvas also handles graphics drivers that fail after a context was acquired.
      const fallback=canvas.cloneNode();
      canvas.replaceWith(fallback);
      surface=fallback;
      renderer=createSoftware(fallback,places,projectScene);
    }
    air=atmosphere(surface,renderer.project,()=>{
      if(!actor.equipped) return null;
      const cs=Math.cos(actor.heading),sn=Math.sin(actor.heading);
      return {x:actor.x+.38*cs+.10*sn,z:actor.z-.38*sn+.10*cs};
    },renderer.setVisible);
    return {
      update(state){Object.assign(actor,state);renderer.update(state);},
      setInventory(state){actor.equipped=state.equipped;renderer.setInventory(state);air.sync();},
      // Small discrete changes keep the idle avatar mesh cached as snow accumulates.
      setSnowCover(body,canopy=0){
        const level=value=>Math.round(Math.min(1,Math.max(0,value))*32)/32;
        renderer.update({snowCover:level(body),canopyCover:level(canopy)});
      },
      setResidentSnow(levels){renderer.setResidentSnow?.(levels);},
      setPropSnow(levels){renderer.setPropSnow?.(levels);},
      pickPlace:renderer.pickPlace,
      setWeather(stage){renderer.setWeather(stage);air.set(stage);},
      resize(){renderer.resize();air.resize();},
      destroy(){renderer.destroy();air.destroy();},
    };
  }
  window.KadaiIsland={create,canWalk};
}());
