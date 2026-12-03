(() => {
  'use strict';

  const turn = Math.PI * 2;

  function frame(x,z,angle) {
    const cs=Math.cos(angle), sn=Math.sin(angle);
    return (dx,y,dz) => [x+dx*cs+dz*sn,y,z-dx*sn+dz*cs];
  }

  // A short length of tubing in any direction. The sections of the crook meet
  // behind the mitten, so the umbrella follows the hand through its whole stride.
  function tube(draw,a,b,r,color) {
    const delta=b.map((v,i)=>v-a[i]), length=Math.hypot(...delta);
    if (!length) return;
    const [vx,vy,vz]=delta.map(v=>v/length);
    const along=Math.hypot(vx,vy);
    const side=along?[-vy/along,vx/along,0]:[1,0,0];
    const other=[vy*side[2]-vz*side[1],vz*side[0]-vx*side[2],vx*side[1]-vy*side[0]];
    const count=6, low=[], high=[];
    for(let i=0;i<count;i++) {
      const t=turn*i/count;
      const rim=side.map((s,axis)=>r*(s*Math.cos(t)+other[axis]*Math.sin(t)));
      low.push(a.map((v,axis)=>v+rim[axis]));
      high.push(b.map((v,axis)=>v+rim[axis]));
    }
    for(let i=0;i<count;i++) {
      const j=(i+1)%count;
      draw.quad(low[i],low[j],high[j],high[i],color);
    }
  }

  // Each deposit sits on one fabric facet. A few small clumps catch near the
  // finial; the broader drifts form at different heights all around the folds.
  const snowRim=[[1,.03],[.73,.53],[.45,.94],[-.10,.78],[-.51,.94],[-.86,.53],
    [-1,-.05],[-.67,-.34],[-.48,-.80],[.04,-.94],[.47,-.65],[.83,-.55]];
  // Panel, band (crown/slope/hem), position within that band, half-size, first snowfall.
  const canopyDeposits=[
    [1,0,.48,.55,.37,.24,.00], [5,0,.68,.81,.25,.17,.29],
    [8,0,.43,.49,.34,.21,.08], [13,0,.49,.67,.44,.25,.17],
    [0,1,.49,.54,.43,.25,.04], [1,1,.23,.78,.17,.10,.33],
    [2,1,.55,.37,.39,.19,.36], [3,1,.55,.65,.37,.26,.00],
    [5,1,.34,.34,.30,.22,.12], [6,1,.55,.79,.42,.18,.05],
    [7,1,.67,.60,.23,.13,.54], [8,1,.47,.53,.38,.24,.00],
    [9,1,.37,.22,.19,.10,.35], [10,1,.49,.75,.44,.21,.18],
    [11,1,.65,.29,.25,.18,.48], [13,1,.47,.67,.42,.21,.04],
    [14,1,.61,.31,.27,.13,.20], [15,1,.65,.48,.22,.12,.50],
    [0,2,.64,.26,.27,.19,.40], [1,2,.48,.60,.41,.28,.00],
    [2,2,.18,.71,.15,.13,.24], [3,2,.56,.35,.33,.22,.16],
    [4,2,.43,.60,.41,.25,.12], [5,2,.21,.43,.14,.12,.53],
    [6,2,.55,.72,.37,.20,.03], [7,2,.69,.28,.22,.16,.27],
    [8,2,.46,.63,.38,.23,.12], [9,2,.57,.30,.23,.14,.43],
    [10,2,.50,.33,.42,.24,.01], [11,2,.39,.70,.26,.18,.26],
    [12,2,.52,.54,.38,.27,.15], [13,2,.26,.19,.18,.11,.42],
    [14,2,.47,.71,.39,.24,.04], [15,2,.39,.48,.31,.18,.33]
  ];
  function canopySnow(draw,apex,high,mid,hem,cover) {
    const rings=[null,high,mid,hem], snow='#f3faff';
    for(const [i,band,u,v,width,length,onset] of canopyDeposits) {
      if(cover<=onset) continue;
      const j=(i+1)%high.length, inner=rings[band], outer=rings[band+1];
      const a=inner?inner[i]:apex, b=inner?inner[j]:apex;
      const c=outer[j], d=outer[i];
      const size=Math.pow((cover-onset)/(1-onset),.38);
      function surface(s,t,lift) {
        // Use the same two triangles and diagonal as the fabric. The crown
        // is a single triangle, with the inset widening towards its base.
        const p=!inner ? a.map((value,k)=>(1-t)*value+t*((1-s)*d[k]+s*c[k]))
          : s>=t ? a.map((value,k)=>(1-s)*value+(s-t)*b[k]+t*c[k])
          : a.map((value,k)=>(1-t)*value+s*c[k]+(t-s)*d[k]);
        p[1]+=lift;
        return p;
      }
      const center=surface(u,v,.006+.005*size);
      const rim=snowRim.map(([side,radial])=>{
        const skew=(i%2?.17:-.17)*side;
        const drift=(i+band)%3===0 ? -side : side;
        return surface(u+drift*width*size,v+(radial+skew)*length*size,.005);
      });
      // Reversing the tangent above mirrors the patch, including its winding.
      if((i+band)%3===0) rim.reverse();
      for(let k=0;k<rim.length;k++) draw.triangle(center,rim[k],rim[(k+1)%rim.length],snow);
    }
  }

  function umbrella(draw,x,z,heading,time,moving,snowCover=0) {
    const p=frame(x,z,heading), stride=moving?Math.sin(time*12):0, bob=Math.abs(stride)*.039;
    const gripZ=.009-stride*.13, pole='#463b38', cx=.38, cz=.10;
    const pTop=p(cx,2.17+bob,cz), grip=p(.274,.349+bob,gripZ);
    tube(draw,grip,pTop,.024,pole);
    const hook=[grip,p(.29,.30+bob,gripZ),p(.337,.274+bob,gripZ),p(.385,.293+bob,gripZ),p(.401,.353+bob,gripZ)];
    for(let i=0;i<hook.length-1;i++) tube(draw,hook[i],hook[i+1],.032,'#8b522a');
    const segments=16, high=[], mid=[], hem=[], border=[];
    const panels=['#ffca52','#f69535','#ffd363','#eda139','#ffc958','#f8a33f','#ffcf64','#eda03e'];
    const point=(theta,r,h)=>p(cx+r*Math.cos(theta),h+bob,cz+r*Math.sin(theta));
    for(let i=0;i<segments;i++) {
      const a=i*turn/segments;
      high.push(point(a,.29,2.143));
      mid.push(point(a,i%2?.635:.61,i%2?2.056:2.04));
      hem.push(point(a,i%2?.834:.868,i%2?1.908:1.867));
      border.push(point(a,i%2?.834:.868,i%2?1.888:1.847));
    }
    const apex=p(cx,2.192+bob,cz);
    for(let i=0;i<segments;i++) {
      const j=(i+1)%segments, color=panels[Math.floor(i/2)];
      draw.triangle(apex,high[j],high[i],color,8);
      draw.quad(high[i],high[j],mid[j],mid[i],color,8);
      draw.quad(mid[i],mid[j],hem[j],hem[i],color,8);
      draw.quad(hem[i],hem[j],border[j],border[i],'#a86931');
    }
    if(snowCover>0) canopySnow(draw,apex,high,mid,hem,snowCover);
    const [px,,pz]=p(cx,0,cz);
    draw.cylinder(px,2.216+bob,pz,.042,.030,.066,'#91612c');
  }

  function gem(draw,x,z,collected=false) {
    if(collected) return;
    const sides=6, crown=[], girdle=[];
    draw.cylinder(x,.053,z,.30,.32,.082,'#9a899b',.3);
    draw.cylinder(x,.104,z,.285,.245,.040,'#ede1db',.3);
    for(let i=0;i<sides;i++) {
      const a=i*turn/sides+.27;
      girdle.push([x+.31*Math.cos(a),.62,z+.31*Math.sin(a)]);
      crown.push([x+.15*Math.cos(a+.24),.76,z+.15*Math.sin(a+.24)]);
    }
    const rose=['#b42e71','#f168a6','#d83d83','#a92d70','#f17aac','#c53876'];
    const glints=['#ffadd0','#ffe0ec','#ff91bf','#ffb6d7','#fff1f6','#ff85b9'];
    for(let i=0;i<sides;i++) {
      const j=(i+1)%sides;
      draw.triangle([x,.245,z],girdle[i],girdle[j],rose[i],7);
      draw.triangle(girdle[i],crown[i],girdle[j],glints[i],7);
      draw.triangle(crown[i],crown[j],girdle[j],rose[j],7);
      draw.triangle([x,.775,z],crown[j],crown[i],glints[i],7);
    }
  }

  function coin(draw,x,z) {
    const p=frame(x,z,-.25);
    const ring=(r,depth)=>Array.from({length:16},(_,i)=>{
      const angle=turn*i/16;
      return p(r*Math.cos(angle),.52+r*Math.sin(angle),depth);
    });
    const back=ring(.29,-.055), rim=ring(.29,.055), face=ring(.238,.063);
    draw.cylinder(x,.047,z,.28,.25,.059,'#b5a28e');
    for(let i=0;i<16;i++) {
      const j=(i+1)%16;
      draw.quad(back[i],back[j],rim[j],rim[i],i%2?'#d48a2d':'#b96e26',7);
      draw.quad(rim[i],rim[j],face[j],face[i],'#ffdc73',7);
      draw.triangle(p(0,.52,.063),face[i],face[j],'#efa23a',7);
      draw.triangle(p(0,.52,-.055),back[j],back[i],'#d99735',7);
    }
    const star=[];
    for(let i=0;i<8;i++) {
      const a=turn*i/8, r=i%2?.058:.17;
      star.push(p(r*.84*Math.cos(a),.52+r*Math.sin(a),.071));
    }
    for(let i=0;i<8;i++) draw.triangle(p(0,.52,.071),star[i],star[(i+1)%8],'#fff3ab',7);
  }

  function gacha(draw,x,z) {
    const white='#fff6e9',shell='#f6e4d7',pink='#ee86a3',berry='#ba4569',rose='#d26383';
    // Extruded rounded rectangles give the casing curved shoulders and a true side profile.
    function panel(dx,y,dz,w,h,d,r,color) {
      const front=[],back=[];
      for(let i=0;i<4;i++) {
        const angle=i*Math.PI/2;
        const cx=(i===0||i===3?1:-1)*(w/2-r);
        const cy=(i<2?1:-1)*(h/2-r);
        for(let j=0;j<=3;j++) {
          const a=angle+j*Math.PI/6;
          const px=x+dx+cx+r*Math.cos(a), py=y+cy+r*Math.sin(a);
          front.push([px,py,z+dz+d/2]); back.push([px,py,z+dz-d/2]);
        }
      }
      for(let i=0;i<front.length;i++) {
        const j=(i+1)%front.length;
        draw.triangle([x+dx,y,z+dz+d/2],front[i],front[j],color);
        draw.triangle([x+dx,y,z+dz-d/2],back[j],back[i],color);
        draw.quad(front[i],back[i],back[j],front[j],color);
      }
    }
    panel(0,.088,0,1.22,.16,.87,.07,pink);
    panel(0,.48,-.01,1.17,.83,.81,.085,shell);
    panel(0,1.30,-.34,1.16,1.16,.16,.07,white);
    panel(0,1.31,-.245,1.03,.74,.052,.065,'#e9a4b7');
    panel(0,.875,0,1.20,.115,.82,.052,pink);
    const capsules=[
      [-.34,1.07,.16,.147,pink],[.01,1.06,.19,.15,'#ee668d'],[.35,1.06,.13,.144,'#efaac5'],
      [-.37,1.12,-.13,.143,'#e25781'],[-.035,1.15,-.13,.154,'#f38eb0'],[.34,1.14,-.13,.136,pink],
      [-.21,1.33,.06,.153,berry],[.15,1.37,.09,.148,pink],[.35,1.39,-.12,.119,'#ec90a9'],
    ];
    for(const [dx,y,dz,r,c] of capsules) {
      const tilt=dx*1.3+.11, cs=Math.cos(tilt), sn=Math.sin(tilt);
      const point=(row,k)=>{
        const a=k*turn/9, b=row*Math.PI/6;
        const u=r*Math.sin(b)*Math.cos(a), v=r*Math.cos(b);
        return [x+dx+u*cs-v*sn,y+u*sn+v*cs,z+dz+r*Math.sin(b)*Math.sin(a)];
      };
      for(let row=0;row<6;row++) for(let k=0;k<9;k++) {
        draw.quad(point(row,k),point(row,k+1),point(row+1,k+1),point(row+1,k),row<3?c:white);
      }
      draw.ellipsoid(x+dx-r*.27,y+r*.47,z+dz+r*.72,r*.22,r*.13,r*.09,'#fff6f4');
    }
    // Slim rails and individual glints leave the capsules visible through the acrylic.
    for(const dx of [-.56,.56]) {
      draw.box(x+dx,1.29,z+.355,.032,.73,.036,'#e9d5dd');
      draw.box(x+dx,1.29,z-.31,.055,.74,.048,white);
    }
    tube(draw,[x-.48,1.54,z+.378],[x-.41,1.60,z+.378],.011,white);
    tube(draw,[x-.48,1.48,z+.378],[x-.36,1.58,z+.378],.008,white);
    panel(0,1.675,0,1.23,.095,.85,.044,pink);
    panel(0,1.771,0,1.25,.15,.91,.067,white);
    panel(0,1.855,-.012,1.07,.025,.74,.011,'#f8edef');
    panel(0,.65,.406,1.00,.27,.04,.055,white);
    draw.ellipsoid(x-.055,.653,z+.448,.139,.141,.053,rose);
    draw.ellipsoid(x-.055,.653,z+.490,.106,.107,.043,pink);
    tube(draw,[x-.11,.595,z+.53],[x+.008,.715,z+.53],.029,berry);
    panel(.340,.660,.437,.168,.096,.040,.031,'#dfad62');
    panel(.340,.660,.462,.107,.020,.017,.009,'#71545c');
    draw.ellipsoid(x-.346,.674,z+.437,.044,.045,.012,'#e7aa57');
    panel(-.023,.34,.407,.57,.225,.05,.055,rose);
    panel(-.023,.338,.44,.477,.14,.044,.043,'#634553');
    panel(-.023,.202,.48,.64,.08,.26,.034,pink);
    for(const dx of [-.31,.265]) panel(dx,.238,.477,.040,.088,.235,.013,pink);
  }

  // The hood has its own opening: the face curves from the stitched lip into
  // the hood, so the two parts still meet naturally when the cat turns.
  function damiao(draw,x,z,pose) {
    const yaw=pose.heading ?? .10, toWorld=frame(x,z,yaw);
    const stride=pose.walking ? pose.stride ?? 0 : 0, bob=Math.abs(stride)*.028;
    const p=(a,y,b)=>toWorld(a,y+bob,b);
    const ivory='#fff5eb', cream='#f7eae4', gold='#f9c460', honey='#e3a249';
    function oval(a,y,b,rx,ry,rz,color,rise=bob) {
      const center=toWorld(a,y+rise,b);
      draw.ellipsoid(...center,rx,ry,rz,color,yaw);
    }
    function line(points,r,color) {
      for(let i=1;i<points.length;i++) tube(draw,p(...points[i-1]),p(...points[i]),r,color);
    }
    // Face markings lie on narrow tapered ribbons, like threads embroidered
    // over the cheek; the outer ends of the whiskers come to a fine point.
    function stroke(points,color) {
      const edge=points.map(([a,y,b,r])=>[p(a,y-r,b),p(a,y+r,b)]);
      for(let i=1;i<edge.length;i++) {
        draw.quad(edge[i-1][0],edge[i][0],edge[i][1],edge[i-1][1],color);
      }
    }
    // Stitch smooth rings into a surface, with one normal per shared vertex.
    function surface(rings,colors,reverse=false) {
      const normals=rings.map((ring,k)=>ring.map((v,i)=>{
        const n=ring.length, a=ring[(i+n-1)%n], b=ring[(i+1)%n];
        const c=rings[Math.max(0,k-1)][i], d=rings[Math.min(rings.length-1,k+1)][i];
        const t=b.map((val,j)=>val-a[j]), u=d.map((val,j)=>val-c[j]);
        const normal=[t[1]*u[2]-t[2]*u[1],t[2]*u[0]-t[0]*u[2],t[0]*u[1]-t[1]*u[0]];
        const length=(Math.hypot(...normal)||1)*(reverse?-1:1);
        return normal.map(val=>val/length);
      }));
      for(let k=0;k<rings.length-1;k++) {
        const a=rings[k], b=rings[k+1], an=normals[k], bn=normals[k+1];
        for(let i=0;i<a.length;i++) {
          const j=(i+1)%a.length;
          draw.triangle(a[i],a[j],b[j],colors[k],0,[an[i],an[j],bn[j]]);
          draw.triangle(a[i],b[j],b[i],colors[k],0,[an[i],bn[j],bn[i]]);
        }
      }
    }
    function loop(count,point) {
      return Array.from({length:count},(_,i)=>point(turn*i/count));
    }

    // White, unshod feet and short paws alternate under the open poncho.
    for(const side of [-1,1]) {
      const step=side*stride;
      oval(side*.116,.130,.012+step*.098,.094,.123,.109,cream,Math.max(0,step)*.052);
      oval(side*.222,.463,-step*.084,.064,.158,.076,ivory);
    }
    oval(0,.398,-.014,.235,.264,.172,ivory);
    line([[-.023,.304,.149],[.020,.260,.141]],.0095,'#8a6566');
    line([[-.021,.261,.141],[.022,.301,.149]],.0095,'#8a6566');
    const cloak=[];
    for(const [rx,rz,y,slit] of [[.171,.144,.844,.03],[.207,.170,.765,.09],[.300,.217,.584,.35],[.348,.248,.525,.39],[.346,.246,.517,.39]]) {
      const row=[];
      for(let i=0;i<=24;i++) {
        const a=slit+(turn-2*slit)*i/24, edge=Math.max(0,Math.cos(a));
        row.push(p(Math.sin(a)*rx,y-edge*edge*.041,Math.cos(a)*rz));
      }
      cloak.push(row);
    }
    for(let k=0;k<cloak.length-1;k++) for(let i=0;i<24;i++) {
      const a=cloak[k], b=cloak[k+1];
      draw.quad(a[i],b[i],b[i+1],a[i+1],k===3?honey:gold);
    }

    const rings=[];
    for(const [rx,ry,y,depth,cheek] of [
      [.026,.030,1.15,-.299,.025],[.25,.23,1.15,-.267,.045],
      [.407,.36,1.15,-.182,.071],[.475,.410,1.15,-.060,.085],
      [.485,.416,1.15,.042,.10],[.463,.390,1.145,.118,.11],
      [.424,.351,1.133,.175,.116],[.375,.311,1.126,.203,.13],
      [.365,.303,1.126,.204,.13],[.358,.297,1.126,.196,.13]
    ]) rings.push(loop(28,a=>p(rx*Math.cos(a)*(1-cheek*Math.sin(a)),y+ry*Math.sin(a),depth)));
    surface(rings,[gold,gold,gold,gold,gold,gold,'#fac767','#efa949','#d08b42']);
    for(let i=0;i<28;i++) draw.triangle(p(0,1.15,-.30),rings[0][(i+1)%28],rings[0][i],gold);

    const faceRings=[];
    for(const phi of [0,.21,.43,.68,.93,1.18,1.40,Math.PI/2-.001]) {
      const r=Math.cos(phi);
      faceRings.push(loop(28,a=>p(.358*r*Math.cos(a)*(1-.13*r*Math.sin(a)),1.126+.297*r*Math.sin(a),.196+.158*Math.sin(phi))));
    }
    surface(faceRings,Array(faceRings.length-1).fill(ivory));

    // Stuffed ears taper toward the outside; an inset of peach-gold fabric
    // sits just above each forward-facing fold.
    for(const side of [-1,1]) {
      const sections=[[1.312,.286,.174,.154,-.016],[1.389,.306,.163,.143,-.015],[1.488,.355,.112,.103,-.017],[1.575,.405,.063,.064,-.019],[1.631,.435,.027,.030,-.021],[1.64,.439,.006,.009,-.019]];
      const ears=sections.map(([y,dx,rx,rz,dz])=>loop(14,a=>p(side*dx+rx*Math.cos(a),y,dz+rz*Math.sin(a))));
      surface(ears,Array(ears.length-1).fill(gold),true);
      // Conform the velvet inset to the rounded front of each ear.
      const rows=[[1.425,-.34,.28],[1.435,-.53,.49],[1.456,-.57,.57],[1.493,-.50,.59],[1.535,-.43,.55],[1.573,-.28,.50],[1.595,-.02,.36],[1.601,.08,.22]];
      let last;
      for(const [y,left,right] of rows) {
        const i=sections.findIndex(s=>s[0]>=y);
        const lo=sections[i-1],hi=sections[i],f=(y-lo[0])/(hi[0]-lo[0]);
        const [,cx,rx,rz,cz]=lo.map((v,k)=>v+f*(hi[k]-v));
        const row=[];
        for(let j=0;j<=4;j++) {
          const u=left+(right-left)*j/4;
          row.push(p(side*(cx+u*rx),y,cz+rz*Math.sqrt(1-u*u)+.003));
        }
        if(last) for(let j=0;j<4;j++) {
          if(side>0) draw.quad(last[j],last[j+1],row[j+1],row[j],'#e6a158');
          else draw.quad(last[j+1],last[j],row[j],row[j+1],'#e6a158');
        }
        last=row;
      }
    }

    // A curved, tapered forelock falls forward over the rim of the hood.
    const lock=[];
    for(const [cx,y,cz,rx,rz] of [[.007,1.402,.225,.006,.007],[-.014,1.423,.226,.024,.021],[-.035,1.466,.203,.035,.033],[-.047,1.514,.169,.031,.028],[-.040,1.562,.128,.020,.023],[-.021,1.601,.101,.009,.010],[-.010,1.621,.090,.002,.002]]) {
      lock.push(loop(10,a=>p(cx+rx*Math.cos(a),y,cz+rz*Math.sin(a))));
    }
    surface(lock,Array(lock.length-1).fill('#f19139'),true);

    for(const side of [-1,1]) {
      const brow=[[side*.092,1.235,.343,.002],[side*.121,1.244,.336,.005],[side*.158,1.255,.326,.0055],[side*.198,1.260,.313,.0015]];
      const upper=[[side*.272,1.067,.300,.003],[side*.352,1.092,.267,.005],[side*.433,1.112,.203,.004],[side*.511,1.122,.150,.0022],[side*.551,1.122,.121,.0008]];
      const lower=[[side*.276,1.042,.295,.003],[side*.358,1.043,.267,.0045],[side*.444,1.034,.201,.004],[side*.505,1.017,.157,.0023],[side*.538,1.004,.137,.0008]];
      for(const [points,color] of [[brow,'#886b70'],[upper,'#705d62'],[lower,'#705d62']]) {
        stroke(side===1?points:points.reverse(),color);
      }
      oval(side*.222,1.059,.309,.030,.010,.007,'#f3c9c4');
    }
    line([[-.068,1.015,.337],[-.052,1.008,.341],[-.035,1.006,.342],[-.019,1.010,.343],[0,1.021,.347],[.020,1.011,.343],[.038,1.008,.342],[.053,1.011,.341],[.064,1.019,.340]],.0075,'#76595e');

    // Each ribbon loop folds back from a high centre ridge.
    for(const side of [-1,1]) {
      const center=p(side*.056,.798,.193), fold=p(side*.062,.806,.218);
      const outline=[[.007,.804,.187],[.077,.835,.177],[.096,.825,.179],[.087,.771,.200],[.073,.749,.204],[.016,.780,.197]];
      for(let i=0;i<outline.length;i++) {
        const [a,y,b]=outline[i], [aa,yy,bb]=outline[(i+1)%outline.length];
        const v=p(side*a,y,b), w=p(side*aa,yy,bb);
        draw.triangle(fold,v,w,i===0||i===1?'#f46083':'#c84267');
        draw.triangle(center,w,v,'#a93353');
      }
    }
    oval(0,.797,.197,.022,.027,.023,'#e94d72');
    if(pose.withEyes!==false) window.KadaiModels.eyes(draw,'mio',1,x,z,yaw,bob);
  }

  function resident(draw,id,x,z,pose={}) {
    if(id==='mio') return damiao(draw,x,z,pose);
    if(id!=='lin') return;
    const yaw=pose.heading ?? -.15, p=frame(x,z,yaw);
    const stride=pose.walking ? (pose.stride ?? 0) : 0;
    const bob=Math.abs(stride)*.028;
    const coat='#ae5538', trim='#784639';
    const scarf='#436f78', hair='#653f30', skin='#e5a678';
    function ball(a,y,b,rx,ry,rz,c,rise=bob) {
      const [px,,pz]=p(a,0,b);
      draw.ellipsoid(px,y+rise,pz,rx,ry,rz,c,yaw);
    }
    function box(a,y,b,w,h,d,c) {
      const [px,,pz]=p(a,0,b);
      draw.box(px,y+bob,pz,w,h,d,c,yaw);
    }
    for(const side of [-1,1]) {
      const step=side*stride, lift=Math.max(0,step)*.055;
      ball(side*.126,.111,.023+step*.131,.11,.105,.155,'#594638',lift);
      ball(side*.12,.258,step*.074,.098,.15,.10,'#484f52',(lift+bob)/2);
      ball(side*.247,.505,.012-step*.058,.09,.183,.096,trim);
      ball(side*.25,.372,.026-step*.115,.082,.077,.086,scarf);
    }
    ball(0,.514,0,.258,.272,.187,coat);
    ball(0,1.028,-.053,.329,.324,.28,hair);
    ball(0,1.02,.059,.305,.279,.263,skin);
    for(const side of [-1,1]) {
      if(pose.withEyes !== false) ball(side*.105,1.053,.305,.024,.033,.017,'#423834');
      ball(side*.172,.979,.285,.042,.023,.013,'#df8c75');
    }
    ball(0,.987,.32,.029,.024,.023,'#ce856a');
    ball(0,.94,.303,.035,.012,.015,'#955744');
    ball(0,.748,.008,.196,.084,.156,scarf);
    box(-.084,.626,.153,.118,.196,.054,scarf);
    // The tilted bill, brass cap badge and cream letter distinguish the post carrier.
    ball(-.015,1.345,-.01,.324,.145,.28,'#ad6240');
    ball(0,1.266,.14,.304,.05,.227,'#714d43');
    ball(0,1.339,.251,.051,.046,.018,'#f3c75e');
    tube(draw,p(-.17,.716+bob,.124),p(.18,.401+bob,.146),.034,'#665443');
    box(.211,.413,.116,.243,.182,.120,'#77543a');
    box(.211,.471,.181,.21,.082,.018,'#b87a45');
    box(.206,.505,.155,.13,.054,.017,'#f8eccc');
  }

  // The long bench faces +z. The snowy seat rises to .55; the boots sit
  // beyond its front edge, beneath the knees of the seated figure.
  function seatedResident(draw,x,z,withEyes=true) {
    const skin='#efbd9e', cheeks='#df9785', hair='#60403a';
    const wool='#9a4c67', seam='#753d54', knit='#f6ddb0', trousers='#4f555d';
    function oval(dx,y,dz,rx,ry,rz,color) {
      draw.ellipsoid(x+dx,y,z+dz,rx,ry,rz,color);
    }
    for(const side of [-1,1]) {
      const xx=side*.118, knee=.315+(side>0?.03:0);
      oval(xx,.619,.186,.102,.087,.212,trousers);
      oval(xx,.386,knee,.084,.218,.088,trousers);
      oval(xx,.25,knee+.006,.092,.046,.095,'#caab8b');
      oval(xx,.133,knee+.021,.098,.118,.106,'#885c4b');
      oval(xx,.112,knee+.085,.101,.082,.146,'#8a6051');
      oval(xx,.064,knee+.087,.105,.038,.148,'#674a42');
    }
    // The hem rests flat on the snowy seat. Its forward edge covers the thighs.
    oval(0,.633,.108,.269,.102,.218,seam);
    oval(0,.817,.069,.251,.248,.181,wool);
    oval(0,.998,.076,.202,.078,.161,'#c68182');
    oval(-.125,.904,.178,.064,.118,.042,'#c68182');
    oval(.02,.867,.246,.026,.026,.012,'#e6b78b');

    // A little stoneware mug is held between the mittens, above her lap.
    for(const side of [-1,1]) {
      oval(side*.213,.824,.116,.092,.127,.104,wool);
      oval(side*.200,.742,.189,.086,.083,.114,seam);
      oval(side*.144,.754,.261,.081,.066,.073,knit);
    }
    draw.cylinder(x,.777,z+.282,.075,.089,.114,'#558882');
    draw.cylinder(x,.835,z+.282,.09,.091,.018,'#b0ccc0');
    draw.cylinder(x,.846,z+.282,.072,.072,.006,'#885f48');

    // A bob below the beret frames the cheeks, leaving the face in front.
    oval(0,1.229,.032,.298,.268,.246,hair);
    oval(0,1.216,.120,.266,.237,.218,skin);
    for(const side of [-1,1]) {
      oval(side*.245,1.185,.092,.073,.138,.116,hair);
      if(withEyes) oval(side*.098,1.231,.320,.019,.025,.012,'#453638');
      oval(side*.165,1.174,.289,.039,.020,.015,cheeks);
    }
    oval(0,1.186,.336,.025,.021,.021,'#d99577');
    oval(.01,1.137,.317,.029,.009,.012,'#a15d59');
    oval(-.013,1.402,.061,.291,.071,.246,'#cfb58c');
    oval(-.045,1.484,.045,.332,.125,.262,knit);
    oval(-.081,1.601,.053,.038,.042,.038,'#cfaa78');
  }

  function offshoreLighthouse(draw,shade,x,z,waterY) {
    const red='#b83f3c', cranberry='#81353b', scarlet='#cf5346', ivory='#f5eddb';
    const iron='#513f45', steel='#66767a', amber='#ffe19a';

    // An angular granite shelf breaks through the water. The footing overlaps
    // its crown and the white wake is interrupted by the outlying boulders.
    const granite=['#657273','#778184','#878d89','#94978d','#727e7b'];
    function crag(dx,dz,rx,rz,height,phase) {
      const bottom=[], ridge=[], cap=[], n=8;
      for(let i=0;i<n;i++) {
        const a=turn*i/n+phase, sn=Math.sin(a), cs=Math.cos(a);
        const r=.89+.12*Math.sin(3*a+.2)+.10*Math.cos(5*a+phase);
        bottom.push([x+dx+rx*r*cs,waterY-.08,z+dz+rz*r*sn]);
        ridge.push([x+dx+rx*r*.85*cs,waterY+height*(.44+.15*Math.sin(a*2)),z+dz+rz*r*.85*sn]);
        cap.push([x+dx+rx*r*.52*cs,waterY+height*(.86+.09*Math.cos(4*a)),z+dz+rz*r*.51*sn]);
      }
      for(let i=0;i<n;i++) {
        const j=(i+1)%n;
        draw.quad(bottom[j],bottom[i],ridge[i],ridge[j],granite[(i+2)%5]);
        draw.quad(ridge[j],ridge[i],cap[i],cap[j],granite[(i+1)%5]);
        draw.triangle([x+dx,waterY+height,z+dz],cap[j],cap[i],granite[i%5]);
      }
    }
    for (const [a0,a1] of [[.12,.94],[1.10,2.20],[2.76,3.34],[3.48,4.66],[5.11,5.69]]) {
      for(let i=0;i<4;i++) {
        const a=a0+(a1-a0)*i/4,b=a0+(a1-a0)*(i+1)/4;
        const p=(t,k)=>[x+1.16*k*Math.cos(t),waterY+.021,z+.79*k*Math.sin(t)];
        draw.quad(p(a,1.07),p(b,1.07),p(b,.92),p(a,.92),'#bcdfd9',3);
      }
    }
    crag(0,0,1.12,.76,.44,.22);
    crag(.70,.19,.37,.36,.25,.64);
    crag(-.70,.26,.38,.29,.19,.19);
    crag(.37,-.58,.40,.27,.19,.38);

    const count=16;
    const baseY=-.075, crownY=2.82, rb=.64, rt=.345;
    function radius(y) { return rb+(rt-rb)*(y-baseY)/(crownY-baseY); }
    const rim=(a,r,y)=>[x+Math.cos(a)*r,y,z+Math.sin(a)*r];
    function band(bottom,top,r1,r2,color) {
      const rise=(r1-r2)/(top-bottom), length=Math.hypot(1,rise);
      const norm=a=>[Math.cos(a)/length,rise/length,Math.sin(a)/length];
      for(let i=0;i<count;i++) {
        const a=turn*i/count,b=turn*(i+1)/count;
        const lowA=rim(a,r1,bottom),lowB=rim(b,r1,bottom),highA=rim(a,r2,top),highB=rim(b,r2,top);
        const na=norm(a),nb=norm(b);
        draw.triangle(lowA,highA,highB,color,0,[na,na,nb]);
        draw.triangle(lowA,highB,lowB,color,0,[na,nb,nb]);
      }
    }
    draw.cylinder(x,-.025,z,.75,.67,.36,'#a3a299');
    draw.cylinder(x,.15,z,.685,.656,.065,'#d4c6ab');
    const bands=[.18,.61,1.12,1.57,2.09,2.53,crownY];
    for(let i=1;i<bands.length;i++) {
      const low=bands[i-1],high=bands[i],c=i%2?red:ivory;
      band(low,high,radius(low),radius(high),c);
      // The slight raised lap in each painted section reads at walking zoom.
      const mid=(low+high)/2;
      band(mid,mid+.020,radius(mid)+.005,radius(mid+.020)+.005,i%2?'#a83e3c':'#e4d9c7');
    }
    function windowAt(y,angle) {
      const r=radius(y);
      function panel(offset,w,h,depth,color) {
        draw.box(x+Math.sin(angle)*(r+offset),y,z+Math.cos(angle)*(r+offset),w,h,depth,color,angle);
      }
      panel(0,.166,.254,.051,'#b3a28b');
      panel(.030,.114,.196,.034,'#435661');
      panel(.052,.018,.166,.012,'#b0bfbc');
    }
    windowAt(.81,.29); windowAt(1.76,-.64); windowAt(2.34,.28);

    // A red keeper's gallery with an open circular rail and an octagonal lantern.
    draw.cylinder(x,2.856,z,.35,.435,.10,cranberry);
    draw.cylinder(x,2.955,z,.435,.570,.105,red);
    draw.cylinder(x,3.044,z,.585,.587,.091,scarlet);
    draw.cylinder(x,3.104,z,.572,.566,.046,'#af4b40');
    draw.cylinder(x,3.262,z,.340,.316,.291,red);
    draw.cylinder(x,3.423,z,.345,.354,.058,cranberry);
    const railRadius=.545, posts=12;
    for(let i=0;i<posts;i++) {
      const a=i*turn/posts,b=(i+1)*turn/posts;
      const low=rim(a,railRadius,3.122),next=rim(b,railRadius,3.122);
      draw.cylinder(low[0],3.265,low[2],.019,.019,.286,red);
      const dx=next[0]-low[0],dz=next[2]-low[2],angle=-Math.atan2(dz,dx);
      for(const [y,thickness] of [[3.36,.022],[3.417,.033]]) {
        draw.box((low[0]+next[0])/2,y,(low[2]+next[2])/2,Math.hypot(dx,dz)+.009,
          thickness,thickness,i%4===0?scarlet:cranberry,angle);
      }
    }
    // Pale back panes and an exposed Fresnel lens keep the lit chamber legible
    // through its mullions without introducing transparent depth sorting.
    const glassR=.302, lampBottom=3.47, lampTop=3.88, panes=8;
    for(let i=0;i<panes;i++) {
      const a=turn*i/panes,b=turn*(i+1)/panes;
      if(Math.sin((a+b)/2)<0) {
        draw.quad(rim(a,glassR,lampBottom),rim(b,glassR,lampBottom),
          rim(b,glassR,lampTop),rim(a,glassR,lampTop),i%2?'#94bac1':'#bfd0cd');
      }
      const [px,,pz]=rim(a,glassR,lampBottom);
      draw.cylinder(px,3.675,pz,.018,.017,.435,iron);
    }
    draw.cylinder(x,3.463,z,.329,.328,.046,iron);
    draw.cylinder(x,3.504,z,.109,.102,.075,steel);
    draw.ellipsoid(x,3.666,z,.171,.158,.158,amber);
    for(const y of [3.59,3.69,3.76]) draw.cylinder(x,y,z,.159,.162,.018,'#ffdc89');
    draw.cylinder(x,3.887,z,.331,.354,.055,iron);
    draw.cylinder(x,3.932,z,.388,.357,.069,red);
    band(3.965,4.112,.356,.275,scarlet);
    band(4.112,4.203,.275,.153,red);
    band(4.203,4.243,.153,.055,cranberry);
    draw.cylinder(x,4.263,z,.042,.032,.07,'#a54a40');
    draw.ellipsoid(x,4.316,z,.061,.073,.060,red);
    draw.cylinder(x,4.412,z,.018,.004,.092,iron);
    shade.glow(x,3.695,z+.18,.62,'#ffbf64');
    for (const [depth,width] of [[.91,.22],[1.09,.32],[1.29,.20]]) {
      shade.shadow(x+.08,z+depth,width,.047,.40,waterY+.031,true);
    }
  }

  // Everything on the water is set below the promenade so its railing and
  // snowbank occlude boats and reflections naturally as the camera follows.
  function harbor(draw,shade) {
    const edge=-9.5, waterY=-.50;
    const waterNear=[104,182,184], waterFar=[63,135,161];
    const waterColor=t=>waterNear.map((c,i)=>(c+(waterFar[i]-c)*t)/255).concat(1);
    const depths=[0,2.8,6,14,67];
    const seaShade=depth=>waterColor(1-Math.exp(-depth*.23));
    for(let i=1;i<depths.length;i++) {
      const near=edge-depths[i-1], far=edge-depths[i];
      draw.gradientQuad([-76,waterY,near],[76,waterY,near],[76,waterY,far],[-76,waterY,far],
        seaShade(depths[i-1]),seaShade(depths[i]),3);
    }

    // Broken crescents give the water a scale between the longer blue swells.
    const ripples=['#a0ced0','#85bdc3','#b1d8d5','#83b9c2'];
    for(let row=0;row<10;row++) for(let i=0;i<21;i++) {
      const seed=row*37+i*13, x=-32+i*3.1+1.37*Math.sin(seed*.89);
      const z=edge-1-row*1.13+.34*Math.cos(seed*1.17), span=.29+.34*(1+Math.sin(seed*.51));
      const front=[x,waterY+.022,z+.035], back=[x+.06*span,waterY+.022,z-.024];
      const color=ripples[(row+i)%4];
      draw.triangle([x-span,waterY+.022,z-.080],front,back,color,3);
      draw.triangle(front,[x+span,waterY+.022,z-.035],back,color,3);
    }

    const slate='#567786', pale='#cfdfde', timber='#a78260', iron='#477678';
    draw.box(0,-.28,-8.89,134,.51,1.53,slate);
    draw.box(0,-.028,-8.87,134,.07,1.52,'#c1ccc6');
    for(let x=-34;x<35;x+=1.42) draw.box(x,.010,-8.86,.018,.013,1.43,'#a2b4b3');
    draw.box(0,.046,edge,134,.12,.23,pale);
    draw.box(0,.49,edge+.05,115,.057,.05,iron);
    draw.box(0,.24,edge+.05,115,.044,.046,'#658787');
    for(let x=-37;x<=37;x+=2.05) {
      draw.box(x,.27,edge+.05,.086,.52,.086,iron);
      draw.box(x,.559,edge+.05,.114,.059,.11,'#f0f1e4');
    }
    function lifering(x) {
      const r=.245, tubeRadius=.069, z=edge+.148, y=.43;
      draw.box(x,y,z-.03,.081,.57,.07,iron);
      for(let i=0;i<20;i++) {
        const a=i*turn/20,b=(i+1)*turn/20;
        const at=(angle,radius,depth)=>[x+radius*Math.cos(angle),y+radius*Math.sin(angle),z+depth];
        const color=i%5<2?'#f2e8cf':'#df7450';
        draw.quad(at(a,r+tubeRadius,0),at(a,r+tubeRadius*.65,.065),
          at(b,r+tubeRadius*.65,.065),at(b,r+tubeRadius,0),color);
        draw.quad(at(a,r+tubeRadius*.65,.065),at(b,r+tubeRadius*.65,.065),
          at(b,r-tubeRadius*.75,.065),at(a,r-tubeRadius*.75,.065),color);
        draw.quad(at(a,r-tubeRadius*.75,.065),at(a,r-tubeRadius,0),
          at(b,r-tubeRadius,0),at(b,r-tubeRadius*.75,.065),color);
      }
    }
    for(const x of [-13.3,3.55,14.3]) lifering(x);

    const jettyX=-5.6, tip=-12.65;
    draw.box(jettyX,-.077,(edge+tip)/2,1.28,.19,edge-tip+.2,'#7f6857');
    for(let i=0;i<16;i++) draw.box(jettyX,.010,tip+i*.204,1.30,.06,.188,i%4===0?'#bea084':timber);
    for(const z of [tip+.13,-10.8]) for(const dx of [-.62,.62]) {
      draw.cylinder(jettyX+dx,-.21,z,.085,.08,.81,'#725d50');
      draw.cylinder(jettyX+dx,.206,z,.102,.091,.057,'#ddd8c5');
    }
    offshoreLighthouse(draw,shade,-3.75,-12.65,waterY);

    // One workboat in the inner harbor. Sections narrow into a pointed bow,
    // and the wheelhouse, timber deck and mast share the hull's heading.
    function workboat(x,z,angle,scale) {
      const transform=frame(x,z,angle);
      const p=(a,y,b)=>transform(a*scale,waterY+y*scale,b*scale);
      function box(a,y,b,w,h,d,color) { const v=p(a,y,b); draw.box(...v,w*scale,h*scale,d*scale,color,angle); }
      function pole(a,y,b,rb,rt,h,color) { const v=p(a,y,b); draw.cylinder(...v,rb*scale,rt*scale,h*scale,color); }
      const reflection=[[-1.55,.41],[-1.38,.60],[.47,.68],[1.12,.54],[1.68,.17],[.83,.25],[-1.16,.25]];
      for(let i=1;i<reflection.length-1;i++)
        draw.triangle(p(reflection[0][0],.009,reflection[0][1]),
          p(reflection[i][0],.009,reflection[i][1]),p(reflection[i+1][0],.009,reflection[i+1][1]),'#609ca8',3);
      const sections=[[-1.50,.37,.49],[-1.08,.50,.52],[.54,.52,.53],[1.07,.40,.63],[1.68,0,.78]];
      for(let i=1;i<sections.length;i++) {
        const [a,w,h]=sections[i-1], [b,v,j]=sections[i];
        draw.quad(p(a,h,-w),p(a,h,w),p(b,j,v),p(b,j,-v),'#d8b58a');
        for(const side of [-1,1]) {
          const wall=(lowA,lowB,wide,highA,highB,top,color)=>{
            const pts=[p(a,lowA,w*side*wide),p(b,lowB,v*side*wide),
              p(b,highB,v*side*top),p(a,highA,w*side*top)];
            if(side<0) pts.reverse();
            draw.quad(...pts,color);
          };
          wall(0,0,.66,.13,.13,.80,'#8a6058');
          wall(.13,.13,.80,h-.105,j-.105,1,'#be624f');
          wall(h-.105,j-.105,1,h,j,1,'#f1dfbc');
        }
      }
      draw.quad(p(-1.50,0,-.23),p(-1.50,0,.23),p(-1.50,.49,.37),p(-1.50,.49,-.37),'#b96951');
      for(const b of [-.28,.28]) {
        box(-.36,.77,b,.91,.51,.09,'#f4e7c9');
        box(-.35,.82,b*1.17,.65,.25,.029,'#45818e');
        box(-.34,.82,b*1.22,.046,.255,.018,'#f7edd3');
      }
      box(.09,.75,0,.08,.48,.58,'#eddec3');
      box(.141,.83,0,.025,.22,.47,'#598692');
      box(-.36,1.055,0,1.06,.12,.80,'#357783');
      box(-.39,1.124,0,.94,.036,.70,'#d6e5e1');
      box(-.55,.84,.335,.165,.150,.027,'#ffe19a');
      box(-1.05,.61,.075,.37,.17,.40,'#699e9c');
      pole(.54,1.03,0,.029,.023,.96,'#8c7259');
      draw.triangle(p(.54,1.51,.005),p(.54,1.36,.005),p(.26,1.44,.02),'#f2b357',3);
    }
    workboat(1.52,-12.44,-.22,.92);
    workboat(12.4,-17.0,.32,.71);
    for(const [x,z] of [[-1.8,-14.43],[7.15,-13.38],[-12.4,-12.64]]) {
      draw.cylinder(x,waterY+.18,z,.20,.118,.34,'#dd8658');
      draw.cylinder(x,waterY+.38,z,.116,.086,.07,'#eddcbb');
      draw.cylinder(x,waterY+.51,z,.026,.023,.23,'#526c76');
    }
  }

  // Snow never piles into mounds here — it settles as thin patches that hug
  // the surface beneath them, exactly like the protagonist's own snow. A
  // patch is a small triangle fan whose rim samples height(px,pz), so the
  // same routine sits on round hats, flat decks and tent roofs alike.
  const snowEdge=[[1,.05],[.67,.61],[.15,1],[-.54,.80],[-1,.18],[-.80,-.53],[-.15,-.93],[.64,-.76]];
  function snowPatch(draw,height,ox,oz,width,depth,growth,place=(x,y,z)=>[x,y,z]) {
    function surface(ex,ez,lift) {
      const px=ox+ex*width*growth, pz=oz+ez*depth*growth;
      return place(px, height(px,pz)+lift, pz);
    }
    const center=surface(0,0,.005+.014*growth);
    const rim=snowEdge.map(([ex,ez])=>surface(ex,ez,.004));
    for(let i=0;i<rim.length;i++) draw.triangle(center,rim[(i+1)%rim.length],rim[i],'#f3faff');
  }
  const domeAt=(cx,cy,cz,rx,ry,rz)=>(px,pz)=>
    cy+ry*Math.sqrt(Math.max(0,1-((px-cx)/rx)**2-((pz-cz)/rz)**2));
  const flatAt=y=>()=>y;

  // Residents repeat the protagonist's crown layout: same footprints, same
  // exposure thresholds, scaled to each hat or hood. [dx,dz,width,depth,onset]
  const crownSnow=[[-.115,.078,.110,.086,0],[.115,-.080,.129,.104,.12],
    [.091,.109,.119,.096,.28],[-.095,-.104,.143,.099,.49],
    [-.008,-.014,.134,.109,.63],[.232,.013,.067,.085,.73]];
  // Hat/hood top as a dome: centre and radii measured from the models.
  const crownDomes={
    lin:[-.015,1.345,-.01,.324,.145,.28],
    mio:[0,1.15,-.05,.44,.416,.40],
    nana:[-.045,1.484,.045,.332,.125,.262],
  };
  function snowCap(draw,id,level=0) {
    const dome=crownDomes[id];
    if(!dome||level<=0) return;
    const [cx,cy,cz,rx,ry,rz]=dome;
    for(const [ox,oz,w,d,onset] of crownSnow) {
      if(level<=onset) continue;
      const growth=Math.sqrt(Math.min(1,(level-onset)/(1-onset)));
      snowPatch(draw,domeAt(cx,cy,cz,rx,ry,rz),ox*.85,oz*.85,w*.85,d*.85,growth);
    }
  }

  // Stationary props snow over the same way — nothing ever shakes them off,
  // so their patches only spread. Every patch lists offset-x, offset-z,
  // width, depth and the coverage at which it first appears.
  // boat entries match workboat(x,z,angle,scale) calls in harbor();
  // car entries match the cars table in island3d.js (street ground -.145).
  const propBoats={boat:[1.52,-12.44,-.22,.92],boat2:[12.4,-17.0,.32,.71]};
  const propCars={carA:[-11.9,.76,1],carB:[13.5,-.70,-1],carC:[10.9,8.24,1]};
  const boatPatches=[
    // wheelhouse roof — scattered dots across the whole panel
    [-.50,-.14,.11,.11,0],[-.34,.12,.12,.12,.15],[-.22,-.10,.10,.10,.3],
    [-.44,.16,.10,.10,.45],[-.12,.16,.11,.11,.6],[-.05,-.16,.10,.10,.75],
    [-.58,0,.09,.09,.85],
    // mast cap — one small cap
    [.40,0,.06,.06,.35],
    // foredeck — dots fading toward the bow (larger: pale deck hides small ones)
    [.85,.10,.13,.13,.2],[1.0,-.12,.14,.14,.4],[1.2,.08,.13,.13,.55],
    [1.38,0,.12,.12,.7],
    // aft deck
    [-.75,-.12,.12,.12,.25],[-.95,.10,.12,.12,.5],[-1.2,-.06,.11,.11,.8],
    [-1.38,.04,.09,.09,.9]
  ];
  const deckHeight=px=>px<=.54 ? .52 : Math.max(.40,.52-.226*(px-.54));
  function boatTop(px,pz) {
    // Wheelhouse roof, foredeck, mast cap and aft deck each sit at their own
    // height; pick the surface that matches the patch's longitudinal band.
    if(px<-.62) return .695;                    // aft deck
    if(px>-.62&&px<.10) return 1.142;           // wheelhouse roof
    if(px>=.10&&px<=.74) return 1.51;           // mast cap
    return deckHeight(px);                      // foredeck
  }
  function propSnow(draw,target,level=0) {
    if(level<=0) return;
    const grow=(onset)=>Math.sqrt(Math.min(1,(level-onset)/(1-onset)));
    if(target==='lighthouse') {
      const x=-3.75,z=-12.65;
      const cone=(px,pz)=>{
        const r=Math.hypot(px-x,pz-z);
        return r<.055 ? 4.243 : r>.356 ? 3.965 : 3.965+.9236*(.356-r);
      };
      const patches=[
        [.012,0,.055,.055,.05,domeAt(x,4.316,z,.061,.073,.060)],
        [.20,.06,.16,.16,.12,cone],[-.13,-.17,.16,.16,.4,cone],[-.10,.19,.16,.16,.68,cone],
        [.45,0,.20,.20,.2,flatAt(3.127)],[-.23,-.39,.20,.20,.45,flatAt(3.127)],
        [-.23,.39,.20,.20,.7,flatAt(3.127)],
      ];
      for(const [ox,oz,w,d,onset,height] of patches) {
        if(level<=onset) continue;
        snowPatch(draw,height,x+ox,z+oz,w,d,grow(onset));
      }
    } else if(target==='carousel') {
      const cx=4.5,cz=-6.4,apex=2.66,slope=.499;
      const cone=(px,pz)=>apex-slope*Math.hypot(px-cx,pz-cz);
      const patches=[
        [0,0,.15,.15,0],
        [.62,.18,.19,.19,.1],[-.32,.52,.2,.2,.2],[.95,-.35,.19,.19,.3],
        [-.85,-.48,.2,.2,.4],[.25,-.98,.19,.19,.5],[-.42,1.05,.2,.2,.6],
        [1.22,.42,.17,.17,.7],[-1.25,-.18,.17,.17,.8],[.35,1.4,.16,.16,.85],
        [-.3,-1.42,.16,.16,.9],[1.05,-.9,.15,.15,.95],
        [1.5,-.62,.14,.14,.92],[-1.02,-1.14,.14,.14,.94],[.58,1.6,.13,.13,.96]
      ];
      for(const [ox,oz,w,d,onset] of patches) {
        if(level<=onset) continue;
        snowPatch(draw,cone,cx+ox,cz+oz,w,d,grow(onset));
      }
    } else if(propBoats[target]) {
      const [x,z,angle,scale]=propBoats[target];
      const at=frame(x,z,angle);
      const place=(px,y,pz)=>at(px*scale,-.50+y*scale,pz*scale);
      for(const [ox,oz,w,d,onset] of boatPatches) {
        if(level<=onset) continue;
        snowPatch(draw,boatTop,ox,oz,w*scale,d*scale,grow(onset),place);
      }
    } else if(propCars[target]) {
      const [x,z,dir]=propCars[target];
      const roofY=.882, bonnetY=.462;
      const patches=[
        // roof — scattered dots across the whole panel
        [x-.09*dir+.22*dir,z-.10,roofY,.12,.12,0],
        [x-.09*dir-.10*dir,z+.12,roofY,.12,.12,.15],
        [x-.09*dir+.02*dir,z-.16,roofY,.11,.11,.3],
        [x-.09*dir-.26*dir,z-.06,roofY,.11,.11,.45],
        [x-.09*dir+.30*dir,z+.10,roofY,.10,.10,.6],
        [x-.09*dir-.02*dir,z+.18,roofY,.09,.09,.75],
        [x-.09*dir-.30*dir,z+.02,roofY,.09,.09,.85],
        // bonnet
        [x+.55*dir,z-.12,bonnetY,.12,.12,.2],
        [x+.75*dir,z+.10,bonnetY,.12,.12,.35],
        [x+.90*dir,z-.08,bonnetY,.11,.11,.5],
        [x+.45*dir,z+.14,bonnetY,.10,.10,.65],
        [x+1.0*dir,z+.04,bonnetY,.09,.09,.8],
        // boot
        [x-.60*dir,z+.10,bonnetY,.10,.10,.4],
        [x-.78*dir,z-.10,bonnetY,.10,.10,.7],
        [x-.90*dir,z+.02,bonnetY,.08,.08,.9]
      ];
      for(const [ox,oz,y,w,d,onset] of patches) {
        if(level<=onset) continue;
        snowPatch(draw,flatAt(y),ox,oz,w,d,grow(onset));
      }
    }
  }

  window.KadaiWinterModels={harbor,umbrella,gem,coin,gacha,resident,seatedResident,snowCap,propSnow};
})();
