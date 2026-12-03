(() => {
  'use strict';

  const cream = '#ffedc5';
  const ink = '#283e49';
  const light = '#ffe19a';
  const shade = '#31727f';
  const copper = '#b96c43';
  const powder = '#edf5fa';
  const snowEdge = '#c3d8e4';

  // Follow the original roof plane. The lower edge thins where the wind has
  // exposed tiles, while the crown is continuous across adjacent roof faces.
  function snowySlope(m, left, right, crestLeft, crestRight, phase) {
    function onFace(u, v, lift) {
      return left.map((a, axis) => {
        const low = a + (right[axis]-a)*u;
        const high = crestLeft[axis] + (crestRight[axis]-crestLeft[axis])*u;
        return low + (high-low)*v + (axis === 1 ? lift : 0);
      });
    }
    let previous;
    for (let i=0; i<=10; i++) {
      const u=i/10;
      const edge=.13+.048*Math.sin(phase+u*7)+.028*Math.cos(phase+u*18);
      const column=[onFace(u,edge,.024),onFace(u,edge+.026,.076),onFace(u,edge+.085,.106),onFace(u,1,.112)];
      if (previous) {
        m.quad(previous[0],column[0],column[1],previous[1],snowEdge);
        m.quad(previous[1],column[1],column[2],previous[2],'#e6f1f6');
        if (crestLeft===crestRight) m.tri(previous[2],column[2],column[3],powder);
        else m.quad(previous[2],column[2],column[3],previous[3],powder);
      }
      previous=column;
    }
  }

  function snowyGable(m,x,y,z,width,height,depth,color) {
    m.roof(x,y,z,width,height,depth,color);
    const front=z+depth/2, back=z-depth/2, left=x-width/2, right=x+width/2;
    snowySlope(m,[left,y,back],[left,y,front],[x,y+height,back],[x,y+height,front],2.2);
    snowySlope(m,[right,y,front],[right,y,back],[x,y+height,front],[x,y+height,back],4.2);
  }

  // A low cushion of powder, rounded at the corners, on a flat shelf.
  function snowCap(m,x,y,z,width,depth,height=.085) {
    const radius=Math.min(.21,width*.23,depth*.25);
    const top=[x,y+height,z], outline=[];
    for(let quadrant=0;quadrant<4;quadrant++) {
      const sx=quadrant===0||quadrant===3?1:-1;
      const sz=quadrant<2?1:-1;
      for(let step=0;step<=2;step++) {
        const a=(quadrant+step/2)*Math.PI/2;
        outline.push([sx*(width/2-radius)+radius*Math.cos(a),sz*(depth/2-radius)+radius*Math.sin(a)]);
      }
    }
    const ring=outline.map(([dx,dz])=>[x+dx*.97,y+height*.76,z+dz*.96]);
    const hem=outline.map(([dx,dz])=>[x+dx,y+.008,z+dz]);
    for(let i=0;i<ring.length;i++) {
      const j=(i+1)%ring.length;
      m.tri(top,ring[j],ring[i],powder);
      m.quad(hem[i],ring[i],ring[j],hem[j],snowEdge);
    }
  }

  function model(draw, x, z, angle, lights) {
    const c = Math.cos(angle), s = Math.sin(angle);
    function point([a, y, b]) {
      return [x + a*c + b*s, y, z - a*s + b*c];
    }
    const local = {};
    for (const shape of ['box','ellipsoid','cylinder','roof']) {
      local[shape] = (a,y,b,w,h,d,color,rotation=0,material) => {
        const [px,,pz] = point([a,y,b]);
        draw[shape](px,y,pz,w,h,d,color,angle+rotation,material);
      };
    }
    local.tri = (a,b,c,color) => draw.triangle(point(a),point(b),point(c),color);
    local.quad = (a,b,c,d,color,material) => draw.quad(point(a),point(b),point(c),point(d),color,material);
    local.glow = (a,y,b,r,color) => lights?.glow(...point([a,y,b]),r,color);
    return local;
  }

  function stripe(m, ax,ay,bx,by,z,w,color) {
    const length = Math.hypot(bx-ax,by-ay);
    const dx = -(by-ay)/length*w/2, dy = (bx-ax)/length*w/2;
    m.quad([ax+dx,ay+dy,z],[ax-dx,ay-dy,z],[bx-dx,by-dy,z],[bx+dx,by+dy,z],color);
  }

  // Geometric sign-painter lettering, drawn onto the enamel plates.
  const alphabet = {
    A: ['00 25 40','12 32'], B: ['00 05 35 44 43 32 02','32 41 40 00'],
    E: ['40 00 05 45','02 32'], K: ['00 05','45 02 40'],
    L: ['05 00 40'], M: ['00 05 23 45 40'],
    O: ['10 30 41 44 35 15 04 01 10'], P: ['00 05 35 44 43 32 02'],
    R: ['00 05 35 44 43 32 02','22 40'], S: ['44 35 15 04 03 12 32 41 30 10 01'],
    T: ['05 45','25 20'], Y: ['05 22 45','22 20']
  };
  function legend(m, text, x,y,z,height,color) {
    const step = height*0.98;
    let left = x-(step*(text.length-1)+height*.66)/2;
    for (const letter of text) {
      for (const path of alphabet[letter]) {
        const coords = path.split(' ');
        for (let i=1;i<coords.length;i++) {
          const a=coords[i-1], b=coords[i];
          stripe(m,left+Number(a[0])*height*.166,y+Number(a[1])*height*.2,
            left+Number(b[0])*height*.166,y+Number(b[1])*height*.2,z,height*.125,color);
        }
      }
      left+=step;
    }
  }
  function plaque(m,word,x,y,z,width,height,frame,plate,letters) {
    m.box(x,y,z,width,height,.14,frame);
    m.box(x,y,z+.08,width-.12,height-.10,.045,plate);
    const size = Math.min((height-.15)*.86,width/(word.length+1));
    legend(m,word,x,y-size/2,z+.106,size,letters);
  }

  function shopShell(m,w,d,height,wall,base,trim) {
    m.box(0,.13,0,w+.11,.26,d+.08,base);
    m.box(0,(height+.22)/2,0,w,height-.22,d,wall);
    m.box(0,.38,0,w+.025,.10,d+.025,trim);
    m.box(0,height-.07,0,w+.12,.14,d+.09,trim);
    m.box(0,.11,d/2+.21,1.05,.22,.49,base);
    m.box(0,.043,d/2+.44,1.22,.086,.26,'#eacba3');
    return d/2;
  }
  function glazedDoor(m,face,frame,color) {
    m.box(0,.97,face+.03,1.02,1.68,.14,frame);
    m.box(0,.96,face+.109,.82,1.48,.065,color);
    m.box(0,1.22,face+.15,.61,.78,.032,shade);
    m.box(0,1.23,face+.172,.49,.62,.032,light);
    m.box(0,1.27,face+.196,.51,.055,.029,frame);
    m.box(0,.56,face+.151,.6,.27,.033,frame);
    m.box(0,.55,face+.172,.51,.19,.031,color);
    m.box(.29,.87,face+.20,.042,.18,.068,'#ffe4a0');
  }
  function display(m,x,y,z,w,h,frame,glass,panes=2) {
    m.box(x,y,z+.04,w,h,.12,frame);
    m.box(x,y,z+.114,w-.13,h-.13,.065,glass);
    for (let i=1;i<panes;i++) m.box(x-w/2+w*i/panes,y,z+.157,.045,h-.12,.045,frame);
    m.box(x,y+h*.20,z+.153,w-.10,.05,.046,frame);
    m.box(x,y-h/2-.04,z+.10,w+.14,.12,.25,frame);
  }
  function sidePane(m,x,y,z,w,h,frame,glass) {
    m.box(x,y,z,.09,h,w,frame);
    m.box(x+.053,y,z,.045,h-.15,w-.13,glass);
    m.box(x+.087,y,z,.027,h-.12,.06,frame);
  }
  function awning(m,x,y,z,width,depth,colors,bays=8) {
    const step=width/bays, drop=.27;
    for (let i=0;i<bays;i++) {
      const l=x-width/2+i*step, r=l+step+.001, col=colors[i%colors.length];
      m.quad([l,y-drop,z+depth],[r,y-drop,z+depth],[r,y,z],[l,y,z],col);
      m.quad([l,y-drop-.13,z+depth],[r,y-drop-.13,z+depth],[r,y-drop,z+depth],[l,y-drop,z+depth],col);
    }
    for (const edge of [x-width/2,x+width/2]) {
      m.tri([edge,y-drop,z+depth],[edge,y-drop,z],[edge,y,z],colors[0]);
      m.box(edge,y-drop-.14,z+depth*.55,.045,.045,depth*.84,ink);
    }
    // Only the sheltered fold keeps powder; the striped valance remains visible.
    let lastRim, lastRear;
    for (let i=0;i<=bays;i++) {
      const u=i/bays, px=x+(u-.5)*(width-.074);
      const reach=.27+.07*Math.sin(u*11)+.06*Math.cos(u*19);
      const rim=[px,y-drop*reach+.023,z+depth*reach], rear=[px,y+.036,z+.008];
      if (i) m.quad(lastRim,rim,rear,lastRear,powder);
      lastRim=rim; lastRear=rear;
    }
  }
  function hipped(m,x,y,z,width,depth,h,roof,lip,ridge,phase=0) {
    const left=x-width/2,right=x+width/2,back=z-depth/2,front=z+depth/2;
    const run=Math.min(depth*.39,width*.39);
    const a=[left,y,front],b=[right,y,front],c=[right,y,back],d=[left,y,back];
    const peakL=[left+run,y+h,z],peakR=[right-run,y+h,z];
    m.box(x,y-.056,z,width+.04,.12,depth+.04,lip);
    m.quad(a,b,peakR,peakL,roof);
    m.tri(b,c,peakR,roof); m.quad(c,d,peakL,peakR,roof); m.tri(d,a,peakL,roof);
    // Raised standing seams only on the front slope, with a continuous ridge capping.
    for (let i=1;i<5;i++) {
      const t=i/5, x1=left+t*width, x2=peakL[0]+t*(peakR[0]-peakL[0]);
      m.quad([x1-.022,y+.012,front],[x1+.022,y+.012,front],[x2+.021,y+h+.012,z],[x2-.021,y+h+.012,z],ridge);
    }
    m.box(x,y+h+.025,z,width-2*run+.12,.09,.11,ridge);
    snowySlope(m,a,b,peakL,peakR,phase);
    snowySlope(m,b,c,peakR,peakR,phase+1.4);
    snowySlope(m,c,d,peakR,peakL,phase+3.1);
    snowySlope(m,d,a,peakL,peakL,phase+4.5);
  }
  function chimney(m,x,y,z,color) {
    m.box(x,y+.31,z,.39,.74,.36,color);
    m.box(x,y+.69,z,.52,.14,.49,'#edc7a3');
    m.box(x,y+.78,z,.29,.05,.25,'#584c4b');
  }
  function panePlant(m,x,y,z) {
    m.box(x,y,z,.83,.15,.27,'#bb6548');
    m.box(x,y+.097,z,.89,.075,.31,'#ed965b');
    for (const [dx,h] of [[-.25,.1],[-.04,.14],[.18,.12]]) {
      m.ellipsoid(x+dx,y+.16,z,.18,h,.11,'#3b8260');
    }
  }

  function beadLights(m, halfWidth, height, front, sag, bow, count) {
    const colors=['#ff6988','#ffd264','#72e7ad','#7bdcf2'];
    const cord='#495350';
    function onCord(t) {
      const dip=4*t*(1-t);
      return [(2*t-1)*halfWidth,height-sag*dip,front+bow*dip];
    }
    for (const end of [-halfWidth,halfWidth])
      m.box(end,height,front-.027,.07,.075,.095,'#957a56');
    let [lx,ly,lz]=onCord(0);
    for (let i=1;i<=count*2;i++) {
      const [x,y,z]=onCord(i/(count*2));
      m.quad([lx,ly-.014,lz],[x,y-.014,z],[x,y+.014,z],[lx,ly+.014,lz],cord);
      lx=x; ly=y; lz=z;
    }
    for (let i=0;i<count;i++) {
      const [x,y,z]=onCord((i+.5)/count);
      const color=colors[i%colors.length], center=y-.139;
      m.box(x,y-.035,z,.055,.083,.060,cord);
      m.ellipsoid(x,center,z,.088,.101,.080,color,0,7);
      // A small enamel glint sits on the upper, street-facing surface of each bead.
      m.quad([x-.051,center+.053,z+.056],[x-.028,center+.040,z+.071],
        [x-.012,center+.069,z+.060],[x-.033,center+.077,z+.044],'#fff8dc',7);
      m.glow(x,center,z,.259,color);
    }
  }

  function bookshop(m) {
    const f=shopShell(m,4.65,2.76,3.02,'#ffc684','#a65746','#efd897');
    m.box(0,1.13,f+.013,4.51,1.86,.14,'#196761');
    glazedDoor(m,f+.08,cream,'#2f7c6e');
    for (const x of [-1.36,1.36]) {
      display(m,x,1.10,f+.09,1.39,1.18,'#164f4b','#87c4ac');
      m.box(x,.86,f+.263,1.23,.06,.055,'#684637');
      for (let i=0;i<5;i++) {
        const bh=[.29,.36,.24,.33,.27][i];
        m.box(x-.45+i*.20,.90+bh/2,f+.238,.135,bh,.095,['#ffd06b','#b84e45',cream,'#548698','#e89848'][i]);
      }
      display(m,x,2.55,f,1.02,.63,cream,'#508888');
    }
    m.box(0,2.10,f+.08,4.7,.13,.24,'#954c42');
    awning(m,0,2.12,f+.18,4.50,.52,['#21796b','#fff0c4'],9);
    hipped(m,0,3.07,0,4.99,3.13,.99,'#b94e3b','#683f43','#da7754');
    // Front dormer contains the bookstore's gold-letter sign.
    m.box(0,3.16,.78,1.94,.72,1.15,'#e7a465');
    snowyGable(m,0,3.49,.82,2.24,.69,1.33,'#883f3e');
    m.tri([-.91,3.49,1.50],[.91,3.49,1.50],[0,4.04,1.50],cream);
    plaque(m,'BOOKS',0,3.25,1.44,1.90,.44,'#cd9359','#174e49',cream);
    m.box(0,3.70,1.53,.14,.22,.08,copper);
    sidePane(m,2.34,2.20,.05,.96,.83,cream,'#59969a');
    chimney(m,-1.68,3.14,-.46,'#ae5e49');
    beadLights(m,2.39,3.035,1.602,.17,.050,12);
  }

  function arcade(m) {
    const f=shopShell(m,4.75,2.74,2.55,'#227585','#264a61','#73cbb7');
    m.box(0,2.60,0,4.92,.13,2.91,'#214a65');
    m.box(0,2.78,0,4.57,.26,2.62,'#f7a443');
    m.box(0,2.93,0,4.51,.060,2.57,'#ffd27f');
    snowCap(m,-.055,2.96,-.04,4.28,2.39,.14);
    glazedDoor(m,f,'#feeeb2','#bf5746');
    for (const x of [-1.43,1.43]) {
      display(m,x,1.18,f,1.45,1.32,'#f3aa59','#2b535e');
      for(const dx of [-.32,.32]) {
        m.box(x+dx,.96,f+.20,.38,.64,.13,'#21444e');
        m.box(x+dx,1.09,f+.27,.26,.23,.045,dx<0?'#6bceba':'#ffbd68');
        m.box(x+dx,.91,f+.30,.34,.072,.11,'#ed9567');
      }
    }
    // Rooftop marquee, stepped like a neighborhood picture house.
    m.box(-.30,3.27,.70,2.97,.73,.70,'#153f58');
    m.box(-.30,3.63,.70,2.55,.36,.55,'#218e94');
    m.box(-.30,3.83,.69,2.07,.12,.49,'#ffbf55');
    snowCap(m,-.32,3.89,.68,2.03,.46);
    plaque(m,'PLAY',-.30,3.47,1.07,2.75,.68,'#f8c565','#9b4849','#fff8cc');
    for(const y of [2.53,2.64]) m.box(0,y,f+.16,4.68,.05,.28,'#ffc355');
    m.box(0,2.05,f+.26,4.59,.26,.58,'#ff7464');
    snowCap(m,-.04,2.18,f+.29,4.40,.48);
    m.box(0,1.94,f+.27,4.61,.08,.63,cream);
    for (let i=0;i<10;i++) m.box(-1.96+i*.435,2.064,f+.567,.10,.08,.028,light);
    // Radio-mast fin with a bright joystick ball on its upper end.
    m.box(1.77,2.95,.86,.45,1.55,.54,'#15506a');
    m.box(1.77,3.17,1.149,.18,1.03,.045,'#ffe08b');
    m.cylinder(1.77,3.89,.86,.068,.068,.33,ink);
    m.ellipsoid(1.77,4.10,.86,.243,.24,.24,'#f46d53');
    m.ellipsoid(1.75,4.295,.84,.175,.066,.165,powder);
    sidePane(m,2.395,1.27,0,1.30,1.12,'#efb952','#427d86');
  }

  function gallery(m) {
    const f=shopShell(m,4.65,2.75,2.77,'#f7dec2','#baa38e','#f9ead1');
    m.box(0,2.82,0,4.92,.16,2.95,'#ae6259');
    m.box(0,2.95,0,4.72,.11,2.80,'#eb9770');
    m.box(0,3.03,0,4.51,.06,2.58,'#a45c52');
    snowCap(m,0,3.06,0,4.38,2.49);
    // Clerestory windows in two stepped sawtooth bays.
    for (const x of [-.99,.99]) {
      snowyGable(m,x,3.07,-.12,1.90,.63,2.10,'#4f8b91');
      m.tri([x-.67,3.13,.944],[x+.67,3.13,.944],[x,3.57,.944],cream);
    }
    glazedDoor(m,f,'#bd6a51','#537c78');
    for(const [x,dark,accent] of [[-1.44,'#316a71','#ed9355'],[1.44,'#a44952','#559a9a']]) {
      display(m,x,1.33,f,1.39,1.53,'#8a5949','#ecbd8f');
      m.box(x,1.37,f+.182,1.06,1.05,.057,cream);
      m.box(x,1.38,f+.217,.79,.80,.027,dark);
      m.ellipsoid(x+.125,1.56,f+.245,.155,.155,.018,'#fbd764');
      m.tri([x-.373,1.02,f+.261],[x+.388,1.02,f+.261],[x-.17,1.57,f+.261],accent);
    }
    for(const x of [-2.20,-.67,.67,2.20]) {
      m.box(x,1.25,f+.12,.14,2.04,.20,'#fff2d8');
      m.box(x,2.26,f+.14,.25,.15,.25,'#ddaa83');
    }
    m.box(0,2.46,f+.16,4.68,.24,.52,'#d68667');
    m.box(0,2.61,f+.15,4.85,.10,.56,cream);
    snowCap(m,0,2.66,f+.16,4.74,.48);
    plaque(m,'ART',0,2.57,f+.45,1.56,.48,'#995d53','#f4d8b5','#703d46');
    // Raised center crest casts a shadow over the moulded cornice.
    m.box(0,3.15,1.04,1.69,.44,.56,'#bd6963');
    m.box(0,3.40,1.04,1.34,.12,.56,'#efaa80');
    m.ellipsoid(0,3.44,1.03,.49,.49,.19,'#bb695c');
    m.ellipsoid(0,3.46,1.222,.36,.35,.045,'#f8dda4');
    m.ellipsoid(0,3.46,1.264,.17,.17,.033,'#5e9494');
    sidePane(m,2.342,1.52,.12,1.2,1.35,'#ab735b','#83abb0');
  }

  function workshop(m) {
    const f=shopShell(m,4.63,2.73,2.52,'#e8a349','#a9663c','#f8cd7c');
    m.box(0,2.48,0,4.86,.20,2.97,'#3f686d');
    hipped(m,-.12,2.61,-.04,4.74,2.94,.87,'#478589','#2e5c6b','#74a9a4');
    glazedDoor(m,f,'#784d3c','#b6613c');
    for(const x of [-1.42,1.42]) {
      display(m,x,1.18,f,1.37,1.29,'#546966','#a8c7ad',3);
      m.box(x,.61,f+.24,1.49,.18,.36,'#965f43');
      panePlant(m,x,.73,f+.30);
    }
    awning(m,0,2.09,f+.02,4.59,.67,['#d66e36','#f6cd7a'],7);
    // Loft with glazed toolmaker's window, set into the roof slope.
    m.box(-.29,2.98,.62,2.02,.71,.92,'#976744');
    snowyGable(m,-.29,3.29,.66,2.29,.55,1.16,'#315d67');
    display(m,-.29,3.00,1.08,1.54,.49,'#fee2a0','#5b9696',3);
    plaque(m,'MAKE',0,2.41,f+.25,1.92,.41,'#5d5241','#8d4e37',cream);
    chimney(m,1.57,3.14,-.64,'#c26745');
    sidePane(m,2.337,1.37,.02,1.45,1.12,'#815f43','#70a2a2');
  }

  function channelShop(m) {
    const f=shopShell(m,4.63,2.73,2.52,'#a9c7e8','#5a7ca4','#e2eefa');
    m.box(0,2.48,0,4.86,.20,2.97,'#3b5f86');
    hipped(m,-.12,2.61,-.04,4.74,2.94,.87,'#5a86b4','#345779','#9fc2e0');
    glazedDoor(m,f,'#425e83','#7b9dc2');
    for(const x of [-1.42,1.42]) {
      display(m,x,1.18,f,1.37,1.29,'#5a7791','#d6e6f4',3);
      m.box(x,.61,f+.24,1.49,.18,.36,'#6f8bab');
      panePlant(m,x,.73,f+.30);
    }
    awning(m,0,2.09,f+.02,4.59,.67,['#4f7fb0','#e6f1fb'],7);
    m.box(-.29,2.98,.62,2.02,.71,.92,'#6b87a6');
    snowyGable(m,-.29,3.29,.66,2.29,.55,1.16,'#335577');
    display(m,-.29,3.00,1.08,1.54,.49,'#e6f0fb','#4b7ea8',3);
    plaque(m,'MART',0,2.41,f+.25,1.92,.41,'#425878','#3a607f',cream);
    chimney(m,1.57,3.14,-.64,'#7e96b0');
    sidePane(m,2.337,1.37,.02,1.45,1.12,'#6b86a2','#6d9ab8');
  }

  function pillarBox(m,x,z) {
    m.cylinder(x,.13,z,.29,.30,.23,'#773e3c');
    m.cylinder(x,.66,z,.233,.255,.91,'#ca493e');
    m.cylinder(x,1.13,z,.278,.29,.13,'#a53e39');
    m.ellipsoid(x,1.20,z,.29,.16,.29,'#e65b47');
    m.ellipsoid(x-.035,1.315,z-.025,.239,.073,.232,powder);
    m.box(x,.97,z+.235,.24,.081,.051,'#462e36');
    m.box(x,.64,z+.237,.16,.14,.041,cream);
  }
  function postOffice(m) {
    const f=shopShell(m,4.29,2.67,2.78,'#8bcfb0','#5b8884','#f6e3bb');
    m.box(0,.54,0,4.33,.15,2.71,'#367b73');
    hipped(m,0,2.81,0,4.60,2.98,.88,'#2d7e79','#235d61','#459788');
    glazedDoor(m,f,'#fff0ca','#2b7870');
    for (const x of [-1.30,1.30]) {
      display(m,x,1.26,f,1.16,1.16,cream,light);
      m.box(x,1.96,f+.12,1.28,.095,.27,'#e9b882');
    }
    m.box(0,2.08,f+.18,1.20,.105,.59,'#b4644d');
    plaque(m,'POST',0,2.50,f+.07,2.11,.53,'#efcb8d','#2d7369',cream);
    // An envelope medallion stands against the roof, clearly visible from the street.
    m.box(0,3.04,.87,1.08,.67,.73,'#236761');
    snowyGable(m,0,3.37,.89,1.34,.39,.86,'#b85d48');
    m.box(0,3.11,1.25,.97,.54,.062,'#f5cc91');
    m.box(0,3.11,1.30,.79,.39,.044,cream);
    stripe(m,-.38,3.28,0,3.04,1.331,.037,'#b45c44');
    stripe(m,0,3.04,.38,3.28,1.331,.037,'#b45c44');
    sidePane(m,2.162,1.43,.1,.94,.98,cream,'#6ca99d');
    pillarBox(m,1.82,f+.47);
    beadLights(m,2.19,2.76,1.532,.44,.315,10);
  }

  // The second depth is the front tip of the cast-iron bracket, beyond the cornice.
  const doorLampSettings = {
    novel: { spread:.80, height:1.80, wall:1.51, tip:2.15, phase:.30 },
    gallery: { spread:.77, height:2.20, wall:1.54, tip:1.96, phase:2.45 },
  };
  function doorLampAnchors(layout) {
    const anchors=[];
    for(const place of layout) {
      const setting=doorLampSettings[place.id];
      if(!setting) continue;
      for(const side of [-1,1]) anchors.push({
        x:place.x+side*setting.spread, y:setting.height, z:place.z+setting.tip,
        phase:setting.phase+(side===1?1.66:0),
      });
    }
    return anchors;
  }

  function lampBrackets(m,{spread,height,wall,tip}) {
    for(const x of [-spread,spread]) {
      m.box(x,height-.038,wall,.146,.238,.069,'#43515e');
      m.box(x,height-.025,(wall+tip)/2,.068,.072,tip-wall,'#3e4b56');
      m.box(x,height-.008,tip,.092,.085,.092,'#51616c');
      const side=x+.026;
      m.quad([side,height-.137,wall],[side,height-.092,wall],
        [side,height-.023,tip-.064],[side,height-.036,tip-.026],'#455560');
    }
  }

  // Model one lamp in the coordinate system of its hook. The renderer rotates
  // the chain, shade, bulb, glass and finial together around that origin.
  function doorLamp(draw, glass) {
    const metal='#344350', upper='#566776', rim='#657381';
    draw.ellipsoid(0,-.071,0,.062,.099,.058,upper);
    draw.box(0,-.184,0,.033,.088,.032,metal);
    const square=(r,y)=>[[-r,y,r*.64],[r,y,r*.64],[r,y,-r*.64],[-r,y,-r*.64]];
    function band(low,high,a,b,color) {
      const bottom=square(a,low),top=square(b,high);
      for(let i=0;i<4;i++) {const j=(i+1)%4;draw.quad(bottom[i],bottom[j],top[j],top[i],color);}
    }
    draw.cylinder(0,-.279,0,.190,.027,.162,upper);
    draw.cylinder(0,-.373,0,.194,.193,.028,metal);
    band(-.405,-.381,.152,.161,rim);
    const top=square(.148,-.405), bottom=square(.111,-.754);
    for(let i=0;i<4;i++) {
      const j=(i+1)%4;
      const [tx,ty,tz]=top[i], [bx,by,bz]=bottom[i], gauge=.014;
      const crown=square(gauge,ty).map(([x,y,z])=>[x+tx,y,z+tz]);
      const foot=square(gauge,by).map(([x,y,z])=>[x+bx,y,z+bz]);
      for(let rail=0;rail<4;rail++) {
        const next=(rail+1)%4;
        draw.quad(foot[rail],foot[next],crown[next],crown[rail],metal);
      }
      if(i!==2) glass.quad(top[i],top[j],bottom[j],bottom[i],[.81,.90,.97,.17]);
    }
    draw.box(0,-.454,.033,.033,.105,.034,'#9b8165');
    draw.ellipsoid(0,-.577,.043,.084,.096,.075,'#ffe19a');
    band(-.795,-.753,.123,.135,metal);
    draw.box(0,-.800,0,.226,.020,.132,rim);
    draw.ellipsoid(0,-.852,0,.040,.053,.040,metal);
    // The glass remains transparent in daylight; the halo follows the street's dusk curve.
    glass.glow(0,-.577,.126,.293,'#ffd88b');
  }

  const painters = { novel:bookshop, games:arcade, gallery, tools:workshop, channel:channelShop, guestbook:postOffice };
  function building(draw,id,x,z,angle=0,lights) {
    const local=model(draw,x,z,angle,lights);
    painters[id]?.(local);
    if(doorLampSettings[id]) lampBrackets(local,doorLampSettings[id]);
  }

  const residences = [
    ['#da9675','#965d54','#f3cca1','#638e86'],
    ['#d2b677','#736b61','#f4ddad','#738b77'],
    ['#96b5a2','#5c747d','#e5dbb7','#759496'],
    ['#cca89e','#856878','#efcfb5','#829294'],
  ];
  function residence(draw,x,z,variant=0,angle=0) {
    const m=model(draw,x,z,angle);
    const [wall,roof,trim,pane]=residences[variant%residences.length];
    const width=3.34,depth=2.68,face=depth/2,height=3.42+(variant%2)*.39;
    m.box(0,height/2,0,width,height,depth,wall);
    m.box(0,.23,0,width+.035,.34,depth+.04,'#ae9a85');
    m.box(0,1.83,0,width+.052,.10,depth+.05,trim);
    hipped(m,0,height,0,width+.22,depth+.31,.75,roof,'#6b5e57',roof,variant*1.47);
    m.box(-.52,.88,face+.05,.72,1.45,.12,trim);
    m.box(-.52,.86,face+.13,.57,1.31,.058,roof);
    m.box(-.52,1.16,face+.169,.36,.40,.032,pane);
    for(const [wx,wy] of [[.69,1.08],[-.80,2.59],[.69,2.59]]) {
      display(m,wx,wy+(wy>2?(variant%2)*.19:0),face,.78,.82,trim,pane);
    }
    if (variant%2) {
      m.box(-.02,2.27,face+.18,2.53,.11,.40,'#8f8675');
      m.box(-.02,2.48,face+.35,2.49,.16,.070,roof);
      for(const wx of [-1.17,0,1.17]) m.box(wx,2.39,face+.35,.050,.28,.053,roof);
    }
    chimney(m,.92,height+.25,-.50,roof);
  }

  function signpost(draw,x,z,angle=0) {
    const m=model(draw,x,z,angle);
    m.cylinder(0,.72,0,.085,.066,1.44,'#375b62');
    m.box(0,1.40,.01,1.07,.24,.11,'#1b6662');
    m.box(0,1.40,.071,.85,.029,.011,cream);
  }
  function bench(draw,x,z,angle=0) {
    const m=model(draw,x,z,angle);
    for(const side of [-.56,.56]) {
      m.box(side,.22,0,.12,.43,.45,'#316463');
      m.box(side,.59,-.20,.09,.57,.092,'#316463');
    }
    for(let i=-1;i<=1;i++) m.box(0,.45,i*.137,1.63,.085,.13,i===0?'#bb784f':'#cb9257');
    m.box(0,.69,-.215,1.64,.21,.11,'#c58b55');
    snowCap(m,-.05,.493,-.04,1.49,.23,.061);
    snowCap(m,-.06,.795,-.215,1.47,.115,.050);
  }
  function mailbox(draw,x,z,angle=0) { pillarBox(model(draw,x,z,angle),0,0); }

  window.KadaiBuildings = {building,residence,signpost,bench,mailbox,doorLampAnchors,doorLamp};
})();
