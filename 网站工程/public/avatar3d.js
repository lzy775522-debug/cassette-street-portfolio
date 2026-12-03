(function () {
  'use strict';

  // Offsets from the crown centre, footprint at full coverage and exposure at first contact.
  const crownSnow = [
    [-.115, .078, .110, .086, .00], [.115, -.080, .129, .104, .12],
    [.091, .109, .119, .096, .28], [-.095, -.104, .143, .099, .49],
    [-.008, -.014, .134, .109, .63], [.232, .013, .067, .085, .73],
  ];
  const snowEdge = [[1,.05],[.67,.61],[.15,1],[-.54,.80],[-1,.18],[-.80,-.53],[-.15,-.93],[.64,-.76]];

  // A face is small enough to cache separately from the head, clothing and street.
  const eyeShapes = {
    lin: {gap: .105, y: 1.053, z: .305, width: .024, height: .033, depth: .017, color: '#423834'},
    nana: {gap: .098, y: 1.231, z: .320, width: .019, height: .025, depth: .012, color: '#453638'},
  };

  const nuanSkin = '#ffdfc8';
  function facialDepth(x,y) {
    return .084 + .272*Math.sqrt(Math.max(0,1-(x/.329)**2-((y-1.04)/.306)**2));
  }
  function nuanEyes(draw,opening,x,z,yaw,bob) {
    const sn=Math.sin(yaw),cs=Math.cos(yaw);
    const outward=[sn,.19,cs], normals=[outward,outward,outward];
    for(const side of [-1,1]) {
      const cx=side*.132;
      const centerY=1.077-.014*(1-opening);
      const pt=(dx,dy,layer)=>{
        const px=cx+dx, py=centerY+dy, depth=facialDepth(px,py)+layer;
        return [x+px*cs+depth*sn,py+bob,z-px*sn+depth*cs];
      };
      function patch(outline,layer,color) {
        const mid=outline.reduce((m,[dx,dy])=>[m[0]+dx/outline.length,m[1]+dy/outline.length],[0,0]);
        const c=pt(...mid,layer);
        for (let i=0;i<outline.length;i++) {
          draw.triangle(c,pt(...outline[i],layer),pt(...outline[(i+1)%outline.length],layer),color,0,normals);
        }
      }
      function oval(dx,dy,rx,ry,layer,color) {
        const outline=[];
        for(let i=0;i<16;i++){
          const angle=i*Math.PI/8;
          outline.push([dx+rx*Math.cos(angle),(dy+ry*Math.sin(angle))*opening]);
        }
        patch(outline,layer,color);
      }
      if(opening>0) {
        oval(0,-.001,.057,.065,.004,'#78554e');
        oval(0,-.004,.054,.060,.007,'#fff6e8');
        oval(-.001,.004,.044,.058,.009,'#795444');
        oval(-.001,-.022,.036,.028,.011,'#c48960');
        oval(-.001,.012,.028,.038,.014,'#523936');
        oval(-.014,.023,.013,.015,.018,'#fff6e9');
        oval(.017,-.030,.005,.006,.018,'#f8d8b3');
      }
      const lid=[];
      for(let n=0;n<8;n++){
        const dx=(-1+n*2/7)*.061, arc=Math.sin(n*Math.PI/7);
        lid.push([dx,.004 + .019*arc + opening*(.017+.024*arc) + side*dx*.065]);
      }
      const lower=lid.map(([dx,dy],i)=>[dx,dy-(.008+.003*Math.sin(i*Math.PI/7))]);
      patch([...lid,...lower.reverse()],.021,'#6d4b45');
    }
  }

  function damiaoEyes(draw,opening,x,z,yaw,bob) {
    const sin=Math.sin(yaw), cos=Math.cos(yaw);
    const light=[sin,0,cos], normal=[light,light,light];
    // Place the eyes on the curved face, so the far one also hugs the cheek
    // as the cat turns. The open shape has a flat upper lid and rounded iris.
    function point(a,y,offset) {
      const h=(y-1.126)/.297, u=a/(.358*(1-.13*h));
      const d=.196+.158*Math.sqrt(Math.max(0,1-u*u-h*h))+offset;
      return [x+a*cos+d*sin,y+bob,z-a*sin+d*cos];
    }
    for(const side of [-1,1]) {
      const cx=side*.153, base=1.165-(1-opening)*.032;
      const pt=(dx,dy,depth)=>point(cx+dx,base+dy+side*dx*.075,depth);
      function patch(contour,depth,color) {
        const middle=contour.reduce((sum,p)=>[sum[0]+p[0]/contour.length,sum[1]+p[1]/contour.length],[0,0]);
        const c=pt(middle[0],middle[1],depth);
        for(let i=0;i<contour.length;i++) {
          const a=contour[i],b=contour[(i+1)%contour.length];
          draw.triangle(c,pt(...a,depth),pt(...b,depth),color,0,normal);
        }
      }
      function iris(dx,width,height,depth,color) {
        const outline=[[-width+dx,0],[width+dx,0]];
        for(let i=1;i<12;i++) {
          const angle=i*Math.PI/12;
          outline.push([dx+Math.cos(angle)*width,-Math.sin(angle)*height*opening]);
        }
        patch(outline,depth,color);
      }
      if(opening>0) {
        iris(0,.058,.067,.003,'#f7e8df');
        iris(.001,.048,.070,.007,'#8f7581');
        iris(.001,.039,.063,.011,'#c2a5b2');
        iris(.002,.022,.048,.016,'#775e71');
        const glintY=-.018*opening;
        patch([[-.031,glintY],[-.024,glintY+.009*opening],[-.013,glintY+.005*opening],[-.014,glintY-.004*opening],[-.025,glintY-.009*opening]],.021,'#fff7ee');
      }
      patch([[-.070,.001],[-.047,.007],[.027,.008],[.069,.006],[.053,-.002],[.029,-.004],[-.047,-.004]],.023,'#755e66');
    }
  }

  function eyes(draw, id, opening = 1, x = 0, z = 0, facing = 0, bob = 0) {
    if(id==='visitor') return nuanEyes(draw,opening,x,z,facing,bob);
    if(id==='mio') return damiaoEyes(draw,opening,x,z,facing,bob);
    const eye = eyeShapes[id], sin = Math.sin(facing), cos = Math.cos(facing);
    const closed = 1 - opening;
    function oval(dx, y, dz, rx, ry, rz, color) {
      draw.ellipsoid(x + dx*cos + dz*sin, y + bob, z - dx*sin + dz*cos, rx, ry, rz, color, facing);
    }
    for (const side of [-1, 1]) {
      // Lower the upper lid until the oval reads as a short lash.
      const y = eye.y - closed * eye.height * .29;
      oval(side*eye.gap, y, eye.z, eye.width*(1 + closed*.35),
        eye.height*(.18 + opening*.82), eye.depth*(.60 + opening*.40), eye.color);
    }
  }

  // A single swept cap continues into the blunt fringe, cheek locks and long back.
  // The lower ring curls inward so its ends have volume when the player turns.
  function pinkHair(draw, point, normal, stride) {
    const sectors = 64, rows = 10, crown = 1.165, swell = .347;
    const sections = [];
    function smooth(a,b,value) {
      const t = Math.max(0,Math.min(1,(value-a)/(b-a)));
      return t*t*(3-2*t);
    }
    function surface(angle, row) {
      const abs = Math.abs(angle), sx = Math.sin(angle), cz = Math.cos(angle);
      const fall = smooth(.76,1.20,abs);
      const notch = Math.max(0,1-Math.abs(angle-.105)/.052)*.037 +
        Math.max(0,1-Math.abs(angle+.52)/.067)*.019;
      const hem = 1.184 + .023 * cz + notch - fall*(.626 + .052*Math.cos(6*angle));
      let ry, radius, wind = 0, shift = 0, inward = 0;
      if (row <= 5) {
        const polar = .014 + (1.365-.014) * row / 5;
        radius = Math.sin(polar);
        ry = crown + swell * Math.cos(polar);
      } else {
        const t = Math.min(1,(row-5)/4);
        ry = crown + swell*Math.cos(1.365) + (hem - crown - swell*Math.cos(1.365))*t;
        radius = Math.sin(1.365) + .02*t + fall*(.025*Math.sin(t*Math.PI*2) + .061*Math.sin(t*Math.PI));
        radius += fall*.038*Math.sin(angle*7)*t*t;
        shift = -.052*fall*t;
        wind = stride*.018*fall*t*t;
        if (row === rows) { inward = .045; ry += .028; }
      }
      const dx = (.374*radius-inward)*sx + wind;
      const dz = -.004 + (.333*radius-inward)*cz + shift;
      const ny = row<=5 ? Math.cos(.014+(1.365-.014)*row/5) : row===rows ? -.54 : .02;
      return {p:point(dx,ry,dz), n:normal(sx,ny/Math.max(.025,radius),cz)};
    }
    for (let row=0; row<=rows; row++) {
      const ring=[];
      for (let i=0; i<sectors; i++) ring.push(surface((i/sectors*2-1)*Math.PI,row));
      sections.push(ring);
    }
    for(let row=0;row<rows;row++) {
      for(let i=0;i<sectors;i++) {
        const j=(i+1)%sectors;
        const a=sections[row][i], b=sections[row+1][i], c=sections[row+1][j], d=sections[row][j];
        const color = row===9 ? '#d5809b' : '#feb6ca';
        draw.triangle(a.p,b.p,c.p,color,0,[a.n,b.n,c.n]);
        draw.triangle(a.p,c.p,d.p,color,0,[a.n,c.n,d.n]);
      }
    }
    // A few tapered, tone-on-tone strands articulate the cut on front and back.
    for (const [angle,first,last,width,color] of [
      [-.54,3,9,.040,'#e79bab'],[.13,3,9,.045,'#e399ac'],[.78,5,9,.022,'#ea9eaf'],
      [-1.62,3,9,.045,'#ffcada'],[1.70,4,9,.041,'#ffd0db'],
      [-2.34,4,9,.028,'#e6a0b4'],[2.68,5,9,.035,'#e7a0b3']
    ]) {
      let previous;
      for(let row=first;row<=last;row++) {
        const t=(row-first)/(last-first);
        const offset=width*Math.sin(Math.PI*t)**.6;
        const center=angle + (Math.abs(angle)<1 ? -.071 : .085)*Math.sin(Math.PI*t);
        const edge=[center-offset,center+offset].map(a=>{
          const v=surface(a,row);
          return {p:v.p.map((p,index)=>p+.0028*v.n[index]),n:v.n};
        });
        if(previous) {
          const [a,b]=previous,[c,d]=edge;
          draw.triangle(a.p,c.p,d.p,color,0,[a.n,c.n,d.n]);
          draw.triangle(a.p,d.p,b.p,color,0,[a.n,d.n,b.n]);
        }
        previous=edge;
      }
    }

    // Long face-framing locks curve outwards at the shoulders and turn back
    // towards the dress. Cross sections narrow to a point rather than a flat band.
    for(const side of [-1,1]) {
      const curl = [
        [.292,1.263,.141,.055,.066],
        [.330,1.149,.142,.054,.084],
        [.338,.942,.143,.052,.090],
        [.359,.820,.106,.058,.101],
        [.374,.715,.083,.064,.098],
        [.366,.630,.100,.051,.078],
        [.342,.565,.132,.031,.048],
        [.311,.528,.155,.005,.008]
      ];
      let prior;
      for(let row=0;row<curl.length;row++) {
        const [cx,y,cz,rx,rz]=curl[row];
        const ring=[];
        for (let i=0;i<12;i++) {
          const a=i*Math.PI/6, sx=Math.cos(a), sz=Math.sin(a);
          ring.push({p:point(side*cx+rx*sx+stride*.013*row/7,y,cz+rz*sz),
            n:normal(sx,.06,sz*.77)});
        }
        if(prior) {
          for(let i=0;i<12;i++){
            const j=(i+1)%12,[a,b,c,d]=[prior[i],ring[i],ring[j],prior[j]];
            const color=side*Math.cos((i+.5)*Math.PI/6)>.9 ? '#ffd0d9' : '#f7acc2';
            draw.triangle(a.p,b.p,c.p,color,0,[a.n,b.n,c.n]);
            draw.triangle(a.p,c.p,d.p,color,0,[a.n,c.n,d.n]);
          }
        }
        prior=ring;
      }
    }
  }

  function avatar(draw, x, z, facing, walkTime, moving, outfit = {}, snowCover = 0, withEyes = true) {
    const sin = Math.sin(facing);
    const cos = Math.cos(facing);
    const phase = moving ? walkTime * 12 : 0;
    const stride = moving ? Math.sin(phase) : 0;
    const bob = moving ? Math.abs(Math.sin(phase)) * 0.039 : 0;
    const local = (dx, dz) => [x + dx * cos + dz * sin, z - dx * sin + dz * cos];
    function ball(dx, y, dz, rx, ry, rz, color) {
      const [wx, wz] = local(dx, dz);
      draw.ellipsoid(wx, y, wz, rx, ry, rz, color, facing);
    }

    function point(dx,y,dz) {
      const [wx,wz]=local(dx,dz);
      return [wx,y+bob,wz];
    }
    function normal(dx,dy,dz) {
      const length=Math.hypot(dx,dy,dz)||1;
      return [(cos*dx+sin*dz)/length,dy/length,(cos*dz-sin*dx)/length];
    }

    // Follow the curved surface even when neighbouring flecks grow into the same patch.
    function snowPatch(cx, cy, cz, rx, ry, rz, dx, dz, width, depth, onset) {
      if (snowCover <= onset) return;
      const growth = Math.sqrt(Math.min(1, (snowCover - onset) / (1 - onset)));
      function surface(ex, ez, lift) {
        const px = dx + ex * width * growth, pz = dz + ez * depth * growth;
        const [wx, wz] = local(cx + px, cz + pz);
        const y = cy + ry * Math.sqrt(Math.max(0, 1 - (px/rx)**2 - (pz/rz)**2));
        return [wx, y + bob + lift, wz];
      }
      const center = surface(0, 0, .005 + .014 * growth);
      const rim = snowEdge.map(([ex, ez]) => surface(ex, ez, .004));
      for (let i = 0; i < rim.length; i++) {
        draw.triangle(center, rim[(i + 1) % rim.length], rim[i], '#f3faff');
      }
    }

    for (const side of [-1,1]) {
      const swing=stride*side;
      const lift=Math.max(0,swing)*.077, shoeZ=.048+swing*.119;
      ball(side*.107,.078+lift,shoeZ,.080,.052,.124,'#bd6777');
      ball(side*.107,.100+lift,shoeZ+.004,.079,.047,.118,'#df8395');
      ball(side*.106,.195+lift*.65,.014+swing*.063,.063,.142,.068,'#fff5e6');
      ball(side*.106,.270+lift*.4,.011+swing*.051,.073,.031,.076,'#fff9ed');
      ball(side*.106,.273+lift*.4,.011+swing*.051,.069,.013,.076,'#eedcdb');
      ball(side*.107,.123+lift,shoeZ+.030,.079,.017,.019,'#d0788b');

      ball(side*.229,.510+bob,-swing*.090,.084,.114,.078,'#fff1e2');
      ball(side*.244,.429+bob,-swing*.104,.061,.083,.061,'#fff6ec');
      snowPatch(side*.229,.510,-swing*.090,.084,.114,.078,side*.024,.012,.057,.053,side<0?.025:.14);
      const handY=.342+bob+Math.abs(swing)*.035, handZ=-swing*.13+.009;
      if(outfit.mittens) {
        ball(side*.262,handY+.067,handZ*.85,.084,.043,.077,'#af3853');
        ball(side*.274,handY-.010,handZ+.020,.094,.098,.086,'#fff1cd');
        ball(side*.223,handY,handZ+.080,.043,.049,.042,'#ffe4b8');
      } else {
        ball(side*.255,handY,handZ,.055,.059,.056,nuanSkin);
      }
    }

    ball(0,.543+bob,.002,.192,.200,.146,'#fff3e5');
    ball(0,.714+bob,.018,.080,.089,.071,nuanSkin);
    // Each pleat tapers into the waistband and opens again at the hem.
    const rings = [[.278,.270,.196],[.289,.275,.199],[.458,.159,.133],[.481,.149,.128]];
    const skirt=rings.map(([y,rx,rz],row)=>Array.from({length:32},(_,i)=>{
      const angle=2*Math.PI*i/32, ray=(i%4===0?-.017:i%4===2?.012:.005)*(row<2?1:.2);
      const bounce=row<2?.004:.002;
      return point((rx+ray)*Math.sin(angle),y+bounce*Math.cos(angle*8)+stride*bounce*Math.sin(angle),
        .010+(rz+ray)*Math.cos(angle)+stride*.006*Math.sin(2*angle));
    }));
    for(let row=0;row<3;row++) {
      for(let i=0;i<32;i++) {
        const j=(i+1)%32;
        const fabric=row===0 ? '#f2bac4' : row===2 ? '#da899f' : ['#e194a9','#f3afbf','#f3b3c3','#e9a0b3'][i%4];
        draw.quad(skirt[row][i],skirt[row][j],skirt[row+1][j],skirt[row+1][i],fabric);
      }
    }
    // Flakes also settle on the outward-sloping pleats, visible below her long hair.
    for(const [index,onset] of [[2,.035],[27,.13],[7,.28],[18,.42],[29,.58]]) {
      if(snowCover<=onset) continue;
      const next=(index+1)%32, growth=Math.sqrt((snowCover-onset)/(1-onset));
      function fleck(u,v,lift) {
        const out=[];
        for(let axis=0;axis<3;axis++) {
          const hem=skirt[1][index][axis]*(1-u)+skirt[1][next][axis]*u;
          const waist=skirt[2][index][axis]*(1-u)+skirt[2][next][axis]*u;
          out.push(hem*(1-v)+waist*v);
        }
        const radius=Math.hypot(out[0]-x,out[2]-z);
        out[0]+=lift*(out[0]-x)/radius;
        out[2]+=lift*(out[2]-z)/radius;
        out[1]+=lift;
        return out;
      }
      const center=fleck(.5,.48,.005);
      const rim=snowEdge.map(([u,v])=>fleck(.5+u*.49*growth,.48+v*.16*growth,.003));
      for(let k=0;k<rim.length;k++) draw.triangle(center,rim[k],rim[(k+1)%rim.length],'#f3faff');
    }
    // Two white collar tips and a soft ribbon above the skirt.
    for(const side of [-1,1]) {
      draw.triangle(point(side*.008,.622,.153),point(side*.062,.579,.157),point(side*.115,.652,.128),'#f7deda');
      ball(side*.048,.594+bob,.159,.050,.033,.025,'#e995aa');
    }
    ball(0,.591+bob,.175,.027,.023,.020,'#cc7791');

    if (outfit.scarf) {
      const cherry = '#d73853', berry = '#ae2948', stripe = '#ffe2c4';
      // The lower edge of the wrap curves down at the throat.
      const loops = [
        [0.638, 0.224, 0.179], [0.665, 0.247, 0.205],
        [0.696, 0.251, 0.214], [0.724, 0.250, 0.213],
        [0.753, 0.233, 0.198], [0.764, 0.197, 0.154],
      ].map(([y, rx, rz]) => Array.from({length: 14}, (_, i) => {
        const angle = 2 * Math.PI * i / 14;
        return point(rx * Math.cos(angle), y - 0.012 * Math.sin(angle), 0.034 + rz * Math.sin(angle));
      }));
      const wrapColors = [berry, cherry, stripe, cherry, berry];
      for (let row = 0; row < wrapColors.length; row++) {
        for (let i = 0; i < loops[row].length; i++) {
          const j = (i + 1) % loops[row].length;
          draw.quad(loops[row][i], loops[row + 1][i], loops[row + 1][j], loops[row][j], wrapColors[row]);
        }
      }
      // A flattened strip wraps over the left shoulder and hangs clear of the coat.
      const drape = [
        [-0.124, 0.727, 0.203, 0.065], [-0.139, 0.664, 0.232, 0.075],
        [-0.146, 0.566, 0.238, 0.079], [-0.151, 0.533, 0.234, 0.079],
        [-0.166, 0.446, 0.226, 0.077], [-0.175, 0.409, 0.225, 0.078],
        [-0.187, 0.356, 0.232, 0.079],
      ].map(([dx,y,dz,w]) => [
        point(dx-w, y, dz-0.011), point(dx-w*0.75, y, dz+0.014),
        point(dx+w*0.75, y, dz+0.020), point(dx+w, y, dz-0.008),
        point(dx+w*0.75, y, dz-0.032), point(dx-w*0.75, y, dz-0.032),
      ]);
      const bands = [cherry, cherry, stripe, cherry, stripe, cherry];
      for (let row=0; row<bands.length; row++) {
        for (let i=0; i<6; i++) {
          const j=(i+1)%6;
          draw.quad(drape[row][i], drape[row+1][i], drape[row+1][j], drape[row][j], bands[row]);
        }
      }
      for (const offset of [-0.048, 0, 0.048]) {
        const [wx,wz] = local(-0.187 + offset, 0.226);
        draw.box(wx, 0.337 + bob, wz, 0.024, 0.053, 0.032, cherry, facing);
      }
    }

    // Her face is tucked into the same crown and cheek locks from every angle.
    const segments=24, faceRows=12;
    let previousFaceRing;
    for(let row=0;row<=faceRows;row++) {
      const phi=row*Math.PI/faceRows, sy=Math.cos(phi), radius=Math.sin(phi);
      const ring=[];
      for(let i=0;i<segments;i++){
        const theta=i*Math.PI*2/segments, sx=radius*Math.sin(theta), sz=radius*Math.cos(theta);
        ring.push({p:point(.329*sx,1.04+.306*sy,.084+.272*sz),n:normal(sx/.329,sy/.306,sz/.272)});
      }
      if(previousFaceRing) {
        for(let i=0;i<segments;i++){
          const j=(i+1)%segments,[a,b,c,d]=[previousFaceRing[i],ring[i],ring[j],previousFaceRing[j]];
          if(row<faceRows) draw.triangle(a.p,b.p,c.p,nuanSkin,0,[a.n,b.n,c.n]);
          if(row>1) draw.triangle(a.p,c.p,d.p,nuanSkin,0,[a.n,c.n,d.n]);
        }
      }
      previousFaceRing=ring;
    }
    function faceMark(cx,cy,outline,color) {
      const outward=normal(0,.18,1), normals=[outward,outward,outward];
      const cheekPoint=(dx,dy)=>point(cx+dx,cy+dy,facialDepth(cx+dx,cy+dy)+.003);
      const center=cheekPoint(0,0);
      for(let i=0;i<outline.length;i++){
        draw.triangle(center,cheekPoint(...outline[i]),cheekPoint(...outline[(i+1)%outline.length]),color,0,normals);
      }
    }
    for(const side of [-1,1]) {
      ball(side*.312,1.03+bob,.046,.041,.061,.040,'#f6c8b1');
      const blush=Array.from({length:14},(_,i)=>[.040*Math.cos(i*Math.PI/7),.016*Math.sin(i*Math.PI/7)]);
      faceMark(side*.199,1.014,blush,'#f5b2ad');
    }
    if(withEyes) eyes(draw,'visitor',1,x,z,facing,bob);
    ball(0,1.028+bob,.350,.019,.015,.012,'#f5c7af');
    faceMark(0,.967,[[-.040,.009],[-.017,.004],[.016,.003],[.040,.011],[.027,-.004],[.014,-.009],[-.007,-.011],[-.026,-.004]],'#ae7071');
    pinkHair(draw,point,normal,stride);
    if(snowCover>0) {
      for(const patch of crownSnow) snowPatch(0,1.165,-.004,.374,.347,.333,...patch);
    }
  }

  const treePalettes = [
    ['#5ea456', '#79b863', '#8cc86d'],
    ['#669963', '#829f5f', '#a4bd6d'],
    ['#689986', '#78ae90', '#92c194'],
    ['#c78d63', '#d9a66f', '#e7b977'],
  ];

  function tree(draw, x, z, s = 1, variant = 0) {
    const paletteIndex = Math.abs(Math.trunc(variant)) % treePalettes.length;
    const [shade, medium, light] = treePalettes[paletteIndex];
    draw.cylinder(x, 0.65 * s, z, 0.205 * s, 0.108 * s, 1.29 * s, '#8c6a4f');
    draw.ellipsoid(x, 1.64 * s, z, 0.795 * s, 0.80 * s, 0.73 * s, shade);
    draw.ellipsoid(x - 0.49 * s, 1.89 * s, z + 0.029 * s, 0.56 * s, 0.61 * s, 0.54 * s, medium);
    draw.ellipsoid(x + 0.47 * s, 1.86 * s, z + 0.11 * s, 0.57 * s, 0.56 * s, 0.56 * s, medium);
    draw.ellipsoid(x + 0.07 * s, 2.33 * s, z - 0.12 * s, 0.68 * s, 0.64 * s, 0.59 * s, light);
    if (paletteIndex === 1 || paletteIndex === 3) {
      const fruit = paletteIndex === 1 ? '#f3b96e' : '#ef8467';
      draw.ellipsoid(x - 0.57 * s, 1.59 * s, z + 0.48 * s, 0.102 * s, 0.109 * s, 0.101 * s, fruit);
      draw.ellipsoid(x + 0.43 * s, 1.55 * s, z + 0.52 * s, 0.105 * s, 0.113 * s, 0.107 * s, fruit);
      draw.ellipsoid(x - 0.03 * s, 2.063 * s, z + 0.515 * s, 0.106 * s, 0.110 * s, 0.103 * s, fruit);
    }
  }

  const flowerPalettes = [
    ['#fff0c0', '#e9a857'], ['#f3a9a0', '#f8d678'],
    ['#c5afe5', '#f5dc9c'], ['#f5d071', '#b2805d'],
  ];

  function flowers(draw, x, z, s = 1, variant = 0) {
    const [petal, pollen] = flowerPalettes[Math.abs(Math.trunc(variant)) % flowerPalettes.length];
    const stems = [[0, 0, 0.32], [-0.17, 0.09, 0.24], [0.18, 0.046, 0.26]];
    for (const [dx, dz, height] of stems) {
      const wx = x + dx * s;
      const wz = z + dz * s;
      draw.cylinder(wx, height * s * 0.5, wz, 0.023 * s, 0.014 * s, height * s, '#669459');
      draw.ellipsoid(wx + 0.044 * s, height * s * 0.4, wz + 0.015 * s, 0.062 * s, 0.024 * s, 0.031 * s, '#82b363', 0.36);
      for (let i = 0; i < 5; i++) {
        const angle = i * Math.PI * 2 / 5;
        draw.ellipsoid(wx + Math.sin(angle) * 0.059 * s, height * s, wz + Math.cos(angle) * 0.059 * s, 0.037 * s, 0.026 * s, 0.05 * s, petal, angle);
      }
      draw.ellipsoid(wx, (height + 0.017) * s, wz, 0.035 * s, 0.027 * s, 0.035 * s, pollen);
    }
  }

  function lantern(draw, x, z, s = 1) {
    const metal = '#506b64';
    draw.cylinder(x, 0.055 * s, z, 0.18 * s, 0.16 * s, 0.11 * s, metal);
    draw.cylinder(x, 0.143 * s, z, 0.127 * s, 0.082 * s, 0.13 * s, metal);
    draw.cylinder(x, 0.72 * s, z, 0.06 * s, 0.047 * s, 1.13 * s, metal);
    draw.box(x, 1.269 * s, z, 0.271 * s, 0.075 * s, 0.271 * s, metal);
    draw.box(x, 1.442 * s, z, 0.224 * s, 0.275 * s, 0.224 * s, '#ffe7a2');
    for (const dx of [-0.111, 0.111]) {
      for (const dz of [-0.111, 0.111]) {
        draw.box(x + dx * s, 1.442 * s, z + dz * s, 0.027 * s, 0.294 * s, 0.027 * s, metal);
      }
    }
    draw.box(x, 1.605 * s, z, 0.27 * s, 0.047 * s, 0.27 * s, metal);
    draw.cylinder(x, 1.675 * s, z, 0.173 * s, 0.048 * s, 0.13 * s, metal, Math.PI / 4);
    draw.ellipsoid(x, 1.76 * s, z, 0.043 * s, 0.065 * s, 0.043 * s, '#d7a86a');
  }

  window.KadaiModels = { avatar, eyes, tree, flowers, lantern };
}());
