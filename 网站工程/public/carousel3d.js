(() => {
  'use strict';

  const turn = Math.PI * 2;
  const radius = 2.38, height = 3.98, track = 1.60, count = 5;
  const brass = '#c68a3e', gold = '#e8b65c', gleam = '#ffe29a';
  const cream = '#fff0d5', rose = '#d87590', blush = '#f5b9be';
  const tack = ['#bd526a', '#48968d', '#627ea5', '#a073a3', '#4c8ca1'];
  const ivory = '#ffecd0', hoof = '#92694d';

  function strip(draw, rings, colors, material=0) {
    for (let j=0; j<rings.length-1; j++) {
      const low = rings[j], high = rings[j+1];
      for (let i=0; i<low.length; i++) {
        const next = (i+1)%low.length;
        draw.quad(low[i], low[next], high[next], high[i], colors[j], material);
      }
    }
  }

  // A tapered round length between arbitrary points, used for carving the legs
  // and the bridle. Adjacent rings share the tangent at their joints.
  function sweep(draw, points, sides, color, material=0) {
    const rings = points.map(([x,y,z,r], i) => {
      const a = points[Math.max(0,i-1)], b = points[Math.min(points.length-1,i+1)];
      const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2], length=Math.hypot(dx,dy,dz);
      const tangent=[dx/length,dy/length,dz/length];
      const s=Math.hypot(tangent[1],tangent[2]);
      const v=s ? [0,tangent[2]/s,-tangent[1]/s] : [0,1,0];
      const w=[tangent[1]*v[2]-tangent[2]*v[1],-tangent[0]*v[2],tangent[0]*v[1]];
      return Array.from({length:sides},(_,k)=>{
        const a=turn*k/sides, u=r*Math.cos(a), h=r*Math.sin(a);
        return [x+u*v[0]+h*w[0],y+u*v[1]+h*w[1],z+u*v[2]+h*w[2]];
      });
    });
    strip(draw,rings,points.slice(1).map(()=>color),material);
    for(let i=1;i<sides-1;i++) {
      draw.triangle(rings[0][0],rings[0][i+1],rings[0][i],color,material);
      const last=rings[rings.length-1];
      draw.triangle(last[0],last[i],last[i+1],color,material);
    }
  }

  function pavilion(draw, x, z) {
    // Bearing zero is the facade that looks towards the main street.
    const polar=(r,y,a)=>[x+r*Math.sin(a),y,z+r*Math.cos(a)];
    const rings=(sections,n=48)=>sections.map(([r,y])=>Array.from({length:n},(_,i)=>polar(r,y,turn*i/n)));
    function mold(sections,n=48) {
      strip(draw,rings(sections,n),sections.slice(1).map(s=>s[2]));
    }

    // The drum has a broad first step and a varnished, inlaid wooden deck.
    mold([[2.25,.012],[radius,.065,'#beaa9e'],[radius,.125,'#e6d6c5'],
          [2.26,.147,cream],[2.25,.18,'#c28f5d'],[2.19,.20,brass],
          [2.19,.305,rose],[2.23,.327,gold],[2.23,.369,'#e6aa76'],
          [2.15,.393,'#f4c88e'],[2.10,.405,'#976949']]);
    const boards=['#e9c49a','#efd0a8','#e5bf94','#ecd0a8'];
    for (let i=0;i<48;i++) {
      const a=turn*i/48,b=turn*(i+1)/48;
      draw.triangle([x,.405,z],polar(2.105,.405,a),polar(2.105,.405,b),boards[Math.floor(i/3)%4]);
    }
    mold([[1.92,.408],[1.885,.408,'#c6996a']]);
    mold([[.65,.408],[.622,.408,'#c6996a']]);

    // Fluted baluster with gilt collars, around a painted central mirror drum.
    mold([[.52,.405],[.59,.448,brass],[.59,.505,gleam],[.50,.55,gold],
          [.425,.62,rose],[.375,.72,blush],[.32,.78,cream],[.33,.84,gold],
          [.365,.89,brass],[.365,1.95,'#f7d8bf'],[.405,2.01,gold],
          [.43,2.07,cream],[.36,2.13,blush],[.30,2.19,rose],
          [.32,2.27,gold],[.54,2.42,cream],[.67,2.51,gold]],20);

    // A cameo is a small beveled oval on a tangent plane, with a warm lamp
    // nested inside. Flat facets keep these ornaments legible at map scale.
    function cameo(a,r,cy,w,h,centerColor,lit=false) {
      const base=polar(r,cy,a), sn=Math.sin(a),cs=Math.cos(a), steps=w<.05?8:16;
      const pt=(u,v,offset)=>[base[0]+u*cs+offset*sn,cy+v,base[2]-u*sn+offset*cs];
      function oval(size,offset) {
        return Array.from({length:steps},(_,i)=>{
          const angle=turn*i/steps;
          return pt(w*size*Math.cos(angle),h*size*Math.sin(angle),offset);
        });
      }
      const outer=oval(1,0), ridge=oval(.91,.020), inner=oval(.73,.022);
      for(let i=0;i<steps;i++) {
        const j=(i+1)%steps;
        draw.quad(outer[i],outer[j],ridge[j],ridge[i],brass);
        draw.quad(ridge[i],ridge[j],inner[j],inner[i],gleam);
        draw.triangle(inner[i],inner[j],pt(0,0,.029),centerColor,lit?5:8);
      }
    }
    for(let i=0;i<8;i++) {
      const a=turn*i/8;
      cameo(a,.362,1.41,.132,.392,i%2?'#ebadaf':'#a4c3bf');
    }

    const panels=12,rim=2.155, delta=turn/panels;
    const tent=[
      [2.19,2.71,.02],[2.05,2.82,.021],[1.60,2.993,.042],[1.095,3.19,.061],
      [.68,3.39,.051],[.35,3.58,.033],[.129,3.74,.008]
    ];
    const fabrics=['#ef9bb0','#ffebce','#ed9da6','#ffe6d1'];
    for(let panel=0;panel<panels;panel++) {
      const start=(panel-.5)*delta;
      const bearing=u=>start+u*delta;
      // Each panel of canvas sags slightly between raised piped seams.
      const tentPoint=(level,u)=>{
        const [r,y,slack]=tent[level];
        return polar(r,y-slack*Math.sin(Math.PI*u),bearing(u));
      };
      for(let j=0;j<tent.length-1;j++) {
        for(let k=0;k<4;k++) {
          draw.quad(tentPoint(j,k/4),tentPoint(j,(k+1)/4),tentPoint(j+1,(k+1)/4),tentPoint(j+1,k/4),fabrics[panel%4],j===0?8:0);
        }
        const seam=(row,bias)=>polar(tent[row][0]+.006,tent[row][1]+.009,bearing(bias));
        draw.quad(seam(j,-.014),seam(j,.014),seam(j+1,.014),seam(j+1,-.014),'#f4c27f');
      }
      const cornice = u => 2.68+.133*Math.sin(Math.PI*u)**2;
      const valance = u => 2.415-.126*Math.sin(Math.PI*u)**2+.014*Math.cos(4*Math.PI*u);
      for(let k=0;k<8;k++) {
        const a=k/8,b=(k+1)/8;
        const low=[valance(a),valance(b)], high=[cornice(a),cornice(b)];
        const rows=[
          [rim-.018,low.map(y=>y-.023)], [rim+.018,low],
          [rim+.015,low.map(y=>y+.043)], [rim,low.map(y=>y+.062)],
          [rim,high.map(y=>y-.055)], [rim+.031,high.map(y=>y-.03)],
          [rim+.024,high], [rim-.004,high.map(y=>y+.019)]
        ];
        const colors=[brass,gold,'#fff0c7',panel%2?'#ffd8c7':'#f4b8bd',cream,gold,gleam];
        for(let n=0;n<rows.length-1;n++) {
          const l=rows[n],h=rows[n+1];
          draw.quad(polar(l[0],l[1][0],bearing(a)),polar(l[0],l[1][1],bearing(b)),
                    polar(h[0],h[1][1],bearing(b)),polar(h[0],h[1][0],bearing(a)),colors[n],8);
        }
        // Bottom lip and ceiling, visible through the gap above the horses.
        draw.quad(polar(rim-.018,low[0]-.023,bearing(a)),polar(.45,2.53,bearing(a)),
                  polar(.45,2.53,bearing(b)),polar(rim-.018,low[1]-.023,bearing(b)),'#eac9a2',8);
      }

      const center=bearing(.5);
      cameo(center,rim+.018,2.558,.168,.187,'#efa1ad');
      cameo(center,rim+.046,2.565,.089,.109,'#ffdb8e',true);
      for(const side of [-1,1]) {
        // Enameled S-scrolls sweep away from the gilt oval, following the drum.
        const scroll=[[.135,2.50],[.20,2.507],[.28,2.553],[.345,2.587],[.41,2.573],[.436,2.54]];
        for(let j=1;j<scroll.length;j++) {
          const [u,y1]=scroll[j-1],[v,y2]=scroll[j], width=j<4?.014:.009;
          const a=center+side*u*delta,b=center+side*v*delta;
          const face=[polar(rim+.009,y1-width,a),polar(rim+.009,y2-width,b),
                      polar(rim+.009,y2+width,b),polar(rim+.009,y1+width,a)];
          if(side<0) face.reverse();
          draw.quad(...face,'#d89a56',8);
        }
        cameo(center+side*.40*delta,rim+.014,2.64,.035,.035,'#ffe19a',true);
      }
    }

    mold([[.135,3.725],[.153,3.749,brass],[.137,3.783,gleam],
          [.078,3.805,gold],[.055,3.837,brass],[.092,3.883,gold],
          [.069,3.922,gleam],[.013,height,gold]],16);
  }

  function rotation(seconds) { return seconds * .235; }
  function mounts(seconds) {
    const rotationAngle=rotation(seconds);
    return Array.from({length:count},(_,i)=>{
      const a=rotationAngle+turn*i/count+.12;
      return {x:track*Math.sin(a), z:track*Math.cos(a),
        y:1.085+.124*Math.sin(seconds*.98+i*turn/count),
        heading:a+Math.PI/2, variant:i};
    });
  }

  function pole(draw,x=0,z=0,coarse=false) {
    draw.cylinder(x,1.49,z,.031,.031,2.18,gold);
    for(const y of [.415,.485,2.41,2.48])
      draw.cylinder(x,y,z,.063,.058,.060,brass);
    const steps=coarse?12:22;
    const spiral=Array.from({length:steps+1},(_,k)=>{
      const t=k/steps, a=t*turn*3.3;
      return [x+.032*Math.cos(a),.53+t*1.82,z+.032*Math.sin(a),.009];
    });
    sweep(draw,spiral,4,gleam,8);
  }
  function rotor(draw,coarse=false) {
    for(const m of mounts(0)) pole(draw,m.x,m.z,coarse);
  }

  function horse(draw,variant=0,coarse=false) {
    const silk=tack[variant%tack.length], mane=variant%2?'#ac7957':'#cd9868';
    function carve(points,sides,color) {
      sweep(draw,points,coarse?Math.max(4,Math.round(sides*.65)):sides,color,8);
    }
    function smallOval(x,y,z,rx,ry,rz,color) {
      if(!coarse) {draw.ellipsoid(x,y,z,rx,ry,rz,color,0,8);return;}
      const ring=Array.from({length:6},(_,i)=>{
        const a=turn*i/6;
        return [x+rx*Math.sin(a),y,z+rz*Math.cos(a)];
      });
      for(let i=0;i<6;i++) {
        const a=ring[i],b=ring[(i+1)%6];
        draw.triangle(a,b,[x,y+ry,z],color,8);
        draw.triangle(b,a,[x,y-ry,z],color,8);
      }
    }
    // Sections are closed along the horse's longitudinal (+Z) axis, so the
    // muzzle, belly, poll and hips each retain their own profile in silhouette.
    function body(sections,color) {
      const n=coarse?8:12;
      const loops=sections.map(([cy,z,rx,ry])=>Array.from({length:n},(_,i)=>{
        const a=turn*i/n;
        return [rx*Math.cos(a),cy+ry*Math.sin(a),z];
      }));
      for(let i=0;i<sections.length-1;i++) {
        const a=loops[i],b=loops[i+1];
        for(let k=0;k<n;k++) {
          const j=(k+1)%n;
          draw.quad(a[k],a[j],b[j],b[k],color,8);
        }
      }
      const first=loops[0],last=loops[loops.length-1];
      for(let k=1;k<n-1;k++) {
        draw.triangle(first[0],first[k+1],first[k],color,8);
        draw.triangle(last[0],last[k],last[k+1],color,8);
      }
    }
    body([[.045,-.335,.047,.081],[.035,-.28,.139,.143],[.010,-.14,.173,.170],
      [-.006,.03,.150,.151],[.018,.17,.150,.163],[.066,.24,.114,.143],[.09,.27,.064,.094]],ivory);
    carve([[0,.063,.158,.128],[0,.17,.221,.134],[0,.29,.262,.109],
      [0,.374,.295,.088],[0,.42,.321,.069]],10,ivory);
    body([[.394,.224,.050,.085],[.406,.278,.099,.110],[.405,.365,.109,.106],
      [.366,.446,.087,.081],[.333,.533,.066,.061],[.330,.585,.064,.051],[.34,.607,.037,.039]],ivory);
    carve([[0,.418,.284,.069],[0,.393,.227,.076],[0,.312,.193,.075],[0,.239,.154,.070],
      [0,.163,.121,.067],[0,.124,.074,.035],[0,.092,.057,.012]],8,mane);
    carve([[0,.089,-.269,.055],[0,.115,-.338,.070],[0,.087,-.414,.068],
      [0,-.007,-.464,.055],[0,-.092,-.492,.041],[0,-.131,-.551,.025],[0,-.126,-.581,.006]],8,mane);
    for(const side of [-1,1]) {
      const root=[side*.055,.467,.267], outer=[side*.098,.493,.266], tip=[side*.080,.599,.244],
            front=[side*.072,.499,.305];
      draw.triangle(root,outer,tip,ivory);
      draw.triangle(outer,front,tip,'#e9c4a3');
      draw.triangle(front,root,tip,'#fbdcc1');
      smallOval(side*.094,.426,.387,.017,.024,.020,'#4e3b38');
      if(!coarse) smallOval(side*.104,.434,.390,.006,.007,.007,'#fff5de');
      smallOval(side*.060,.346,.570,.009,.010,.018,'#aa846c');
      const forward=side===1;
      const upper=[side*.097,-.035,.183,.065];
      const knee=[side*.115,forward?-.122:-.201,forward?.338:.16,.045];
      const fetlock=[side*.121,forward?-.209:-.29,forward?.295:.11,.032];
      const shoe=[side*.127,forward?-.225:-.305,forward?.253:.137];
      carve([upper,knee,fetlock,[...shoe,.032]],7,ivory);
      smallOval(shoe[0],shoe[1]-.011,shoe[2]+.010,.045,.032,.060,hoof);
      const hock=[side*.103,forward?-.195:-.125,forward?-.366:-.279,.048];
      const hoofPos=[side*.119,forward?-.347:-.272,forward?-.354:-.165];
      carve([[side*.097,.031,-.216,.087],[side*.104,-.072,-.216,.065],hock,
        [hoofPos[0],hoofPos[1]+.022,hoofPos[2]-.019,.029],[...hoofPos,.032]],7,ivory);
      smallOval(hoofPos[0],hoofPos[1]-.014,hoofPos[2]+.012,.045,.032,.060,hoof);
      // Leather reins hang in a shallow loop between the brow and the pommel.
      carve([[side*.093,.422,.376,.011],[side*.095,.351,.432,.013],[side*.077,.314,.511,.014],
        [side*.129,.190,.315,.011],[side*.145,.179,.154,.009],[side*.090,.198,.073,.009]],5,brass);
    }
    // Saddlecloth drapes over the curvature of the body, with a scalloped gilt hem.
    const cloth=(angle,z,edge=0)=>[.183*Math.sin(angle),.012+.19*Math.cos(angle)+edge,z];
    for(let i=0;i<12;i++) {
      const a=-1.68+i*3.36/12,b=a+3.36/12;
      const near=angle=>-.17-.028*Math.cos(angle*3);
      const far=angle=>.096+.022*Math.cos(angle*2);
      draw.quad(cloth(a,near(a)),cloth(a,far(a)),cloth(b,far(b)),cloth(b,near(b)),silk,8);
      draw.quad(cloth(a,near(a),.003),cloth(a,near(a)+.024,.003),
                cloth(b,near(b)+.024,.003),cloth(b,near(b),.003),gold);
    }
    smallOval(0,.181,-.030,.111,.047,.134,'#8b5944');
    smallOval(0,.203,.067,.107,.045,.053,'#a86c4b');
    for(const side of [-1,1]) {
      carve([[side*.11,.181,-.007,.013],[side*.171,.091,.008,.012],[side*.184,.017,.005,.009]],5,brass);
      carve([[side*.185,.029,.004,.009],[side*.188,-.039,-.026,.010],
        [side*.188,-.042,.036,.010],[side*.185,.029,.004,.009]],5,gold);
    }
  }

  window.KadaiCarousel={radius,height,pavilion,rotor,pole,horse,rotation,mounts};
})();
