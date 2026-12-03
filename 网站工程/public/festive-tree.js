(() => {
  'use strict';

  const x=-3.72, z=4.05, tau=2*Math.PI;
  const red='#c83241', berry='#98283b', gilt='#e3aa49', cream='#fff5da';
  const tiers=[
    {y:.48,r:.89,h:1.02,lobes:10,phase:.5,green:'#477743',shade:'#305f44'},
    {y:.96,r:.73,h:.95,lobes:9,phase:1.72,green:'#55874a',shade:'#3c6c46'},
    {y:1.43,r:.56,h:.80,lobes:8,phase:.39,green:'#598d4a',shade:'#426e42'},
    {y:1.83,r:.39,h:.59,lobes:7,phase:2.62,green:'#6c964f',shade:'#477446'}
  ];

  function build(draw,shade,cx=x,cz=z) {
    const p=(u,y,v)=>[cx+u,y,cz+v];
    function ball(u,y,v,rx,ry,rz,color,angle=0,material=0) {
      draw.ellipsoid(cx+u,y,cz+v,rx,ry,rz,color,angle,material);
    }
    function box(u,y,v,w,h,d,color,angle=0) {
      draw.box(cx+u,y,cz+v,w,h,d,color,angle);
    }
    function glow(u,y,v,r,color) {
      shade?.glow?.(cx+u,y,cz+v,r,color);
    }

    // Tapered tinsel and ribbon piping. The mostly horizontal rings are given a
    // vertical cross section so the gold line still catches light from above.
    function cord(points,width,color) {
      const rings=points.map(([u,y,v],i)=>{
        const a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
        const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz)||1;
        const nx=dz/length*width,nz=-dx/length*width;
        return [p(u+nx,y,v+nz),p(u,y+width,v),p(u-nx,y,v-nz),p(u,y-width,v)];
      });
      for(let i=1;i<rings.length;i++) for(let k=0;k<4;k++) {
        const j=(k+1)%4,a=rings[i-1],b=rings[i];
        draw.quad(a[k],a[j],b[j],b[k],color);
      }
    }

    draw.cylinder(cx,.405,cz,.146,.112,.633,'#896349',.1);
    draw.disk(cx,.114,cz,.69,.54,'#e8f0ea',24,0,.06);
    for(const [u,v,s] of [[-.40,.20,.25],[.14,.30,.30],[.53,.12,.18]])
      ball(u,.123,v,s,.07,s*.64,'#f0f4ed');

    const sides=48;
    function outline(t,a) {
      return (.5+.5*Math.cos(t.lobes*a+t.phase))*.82+(.5+.5*Math.sin(3*a+t.phase))*.18;
    }
    // Every tier has lobed boughs with rounded, drooping ends. The snow sits on
    // the top of the boughs and breaks into separate drifts around the tier.
    function branch(t,a,frac,extra=0) {
      const leaf=outline(t,a), gain=frac<=.12?.82+frac*1.35:
        frac<=.32?.982-(frac-.12)*.73:Math.max(.013,.836-(frac-.32)*1.208);
      const r=t.r*gain*(.865+.135*leaf)+extra;
      const h=t.y+t.h*frac+(1-leaf)*.162*t.h*Math.max(0,1-frac*2);
      return [r*Math.sin(a),h,r*Math.cos(a)];
    }
    function boughNormal(t,a,f) {
      const left=branch(t,a-.014,f),right=branch(t,a+.014,f);
      const lower=branch(t,a,Math.max(0,f-.035)),upper=branch(t,a,Math.min(1,f+.035));
      const ax=right[0]-left[0],ay=right[1]-left[1],az=right[2]-left[2];
      const bx=upper[0]-lower[0],by=upper[1]-lower[1],bz=upper[2]-lower[2];
      const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
      const inv=.65/(Math.hypot(nx,ny,nz)||1);
      const blended=[nx*inv+.27*Math.sin(a),ny*inv+.22,nz*inv+.27*Math.cos(a)];
      const len=Math.hypot(...blended);
      return blended.map(v=>v/len);
    }
    for(const [n,t] of tiers.entries()) {
      const bands=[0,.065,.12,.26,.47,.71,1];
      const greens=[t.shade,t.shade,t.green,t.green,t.green,t.green];
      const normals=bands.map(f=>Array.from({length:sides},(_,k)=>boughNormal(t,tau*k/sides,f)));
      for(let i=0;i<sides;i++) {
        const a=tau*i/sides,b=tau*(i+1)/sides;
        const ni=(i+1)%sides;
        for(let j=0;j<bands.length-1;j++) {
          const low=bands[j],high=bands[j+1];
          const q=p(...branch(t,a,low)),r=p(...branch(t,b,low)),s=p(...branch(t,b,high)),u=p(...branch(t,a,high));
          const lo=normals[j],hi=normals[j+1];
          draw.triangle(q,r,s,greens[j],0,[lo[i],lo[ni],hi[ni]]);
          draw.triangle(q,s,u,greens[j],0,[lo[i],hi[ni],hi[i]]);
        }
        draw.triangle(p(0,t.y+.12,0),p(...branch(t,b,0)),p(...branch(t,a,0)),t.shade);
        // Rounded uneven blankets leave a little green visible at each branch tip.
        const snowSpan=angle=>{
          const leaf=outline(t,angle);
          return .30-.12*leaf+.068*Math.sin(3*angle+1.37*n)+.035*Math.cos(6*angle+n);
        };
        const coverage=angle=>{
          const amount=Math.sin(4*angle+n*.92)+Math.cos(3*angle-n*.49);
          const u=Math.min(1,Math.max(0,(amount+1.15)/.90));
          return u*u*(3-2*u);
        };
        const coverA=coverage(a),coverB=coverage(b);
        if(coverA+coverB<.1) continue;
        function frost(angle,f,gap) {
          const point=branch(t,angle,f,.022);
          point[1]+=.015+gap;
          return p(...point);
        }
        const shoulder=.55+.045*Math.cos(2*a+t.phase),shoulderB=.55+.045*Math.cos(2*b+t.phase);
        const lowerA=(1-coverA)*shoulder+coverA*snowSpan(a),lowerB=(1-coverB)*shoulderB+coverB*snowSpan(b);
        const lipA=lowerA+.05*coverA,lipB=lowerB+.05*coverB;
        const snowMaterial=n<3 && Math.cos((a+b)*.5)>.34 ? 8 : 0;
        draw.quad(frost(a,lowerA,0),frost(b,lowerB,0),frost(b,lipB,.010),frost(a,lipA,.010),'#d5e5e5',snowMaterial);
        draw.quad(frost(a,lipA,.010),frost(b,lipB,.010),
          frost(b,shoulderB,.017),frost(a,shoulder,.017),'#fff7e8',snowMaterial);
      }
    }

    function star(u,y,v,r) {
      const ring=Array.from({length:10},(_,n)=>{
        const a=Math.PI/2+n*Math.PI/5, radius=n%2?r*.47:r;
        return [u+Math.cos(a)*radius,y+Math.sin(a)*radius,v];
      });
      for(let i=0;i<10;i++) {
        const a=ring[i],b=ring[(i+1)%10], af=p(a[0],a[1],a[2]+.024),bf=p(b[0],b[1],b[2]+.024);
        const ab=p(a[0],a[1],a[2]-.044),bb=p(b[0],b[1],b[2]-.044);
        draw.triangle(af,bf,p(u,y,v+.111),i%2?'#fff0a5':'#ffc655',8);
        draw.triangle(bb,ab,p(u,y,v-.085),gilt);
        draw.quad(af,ab,bb,bf,'#c39348');
      }
    }
    draw.cylinder(cx,2.41,cz,.035,.030,.19,'#d7aa58');
    star(0,2.54,.015,.241);
    glow(0,2.55,.051,.35,'#ffdc79');

    // A closed, front-facing ribbon bow with dark hollow loops and notched ends.
    function bow(u,y,v,size,tint=red) {
      const at=(a,b,c)=>p(u+a*size,y+b*size,v+c*size);
      for(const s of [-1,1]) {
        const contour=[[.048,.030,.020],[.27,.152,0],[.37,.126,.015],[.402,.032,.046],
          [.383,-.050,.055],[.28,-.088,.042],[.060,-.028,.035]];
        for(let j=0;j<contour.length;j++) {
          const a=contour[j],b=contour[(j+1)%contour.length];
          const rim=[at(s*a[0],a[1],a[2]),at(s*b[0],b[1],b[2]),at(s*.225,.014,-.024)];
          if(s>0)rim.reverse();
          draw.triangle(...rim,(j===1||j===2)?'#e85150':berry);
          const outer=[at(s*a[0],a[1],a[2]),at(s*b[0],b[1],b[2]),at(s*b[0],b[1]+.012,b[2]-.063),at(s*a[0],a[1]+.012,a[2]-.063)];
          if(s<0)outer.reverse();
          draw.quad(...outer,tint);
        }
        const tail=[at(s*.015,-.031,.022),at(s*.095,-.015,.014),at(s*.245,-.254,.050),
          at(s*.165,-.226,.054),at(s*.144,-.281,.051)];
        if(s>0)tail.reverse();
        for(let j=1;j<tail.length-1;j++)draw.triangle(tail[0],tail[j],tail[j+1],tint);
      }
      ball(u,y,v+.049*size,.085*size,.062*size,.070*size,tint);
    }
    bow(0,1.967,.398,.94);

    // Physical strings wrap behind the foliage. Front bulbs also add a
    // soft, depth-tested halo through the renderer's existing night-light pass.
    for(let n=0;n<3;n++) {
      const t=tiers[n], total=48;
      const lightPoint=(a,offset)=>branch(t,a,.225+.082*Math.cos(3*a+n*1.37),offset);
      const points=Array.from({length:total+1},(_,j)=>lightPoint(j*tau/total,.044));
      cord(points,.014,'#dfb660');
      const bulbs=10-2*n;
      for(let i=0;i<bulbs;i++) {
        const a=(i+.36*n+.17)*tau/bulbs;
        const [u,y,v]=lightPoint(a,.061);
        const r=.047-.004*n;
        ball(u,y,v,r,r*1.06,r,'#ffe19a',0,5);
        if(Math.cos(a)>-.15) glow(u,y,v+.013,.165-n*.012,'#ffe19a');
      }
    }

    const baubles=[
      [0,-1.02,.37,.095,red],[0,.86,.49,.088,'#d79b43'],[0,2.3,.42,.080,'#a02e3f'],
      [1,-1.26,.34,.079,'#d98c44'],[1,1.00,.43,.088,red],[1,2.91,.41,.073,red],
      [2,-1.16,.30,.075,red],[2,.92,.44,.076,'#dc9a3e'],[2,2.52,.35,.061,'#be4852']
    ];
    for(const [n,a,f,r,color] of baubles) {
      const [u,y,v]=branch(tiers[n],a,f,.058);
      ball(u,y,v,r,r*1.04,r,color);
      draw.cylinder(cx+u,y+r*1.02,cz+v,.024,.022,.030,gilt);
    }

    // Gingerbread biscuit beneath the bow; icing is large enough to read as dots.
    const cookie='#c28649', cookieZ=.76;
    ball(.03,.928,cookieZ,.078,.110,.036,cookie);
    ball(.03,1.062,cookieZ,.071,.071,.041,cookie);
    for(const s of [-1,1]) {
      ball(.03+s*.078,.969,cookieZ,.063,.031,.031,cookie);
      ball(.03+s*.057,.839,cookieZ+.002,.043,.061,.032,cookie);
      ball(.03+s*.023,1.074,cookieZ+.038,.009,.011,.005,cream);
    }
    ball(.033,.963,cookieZ+.038,.013,.013,.007,'#faf0ce');
    ball(.033,.917,cookieZ+.038,.013,.013,.007,'#faf0ce');

    // The gift ribbon goes over the lid and down the sides of each box.
    function gift(u,v,size,h,paper,ribbon,angle) {
      const sn=Math.sin(angle),cs=Math.cos(angle),cy=.146+h/2;
      const pack=(a,dy,b,w,bh,d,color)=>box(u+a*cs+b*sn,cy+dy,v-a*sn+b*cs,w,bh,d,color,angle);
      pack(0,0,0,size,h,size*.81,paper);
      pack(0,h*.385,0,size*1.05,h*.23,size*.86,paper);
      pack(0,.006,0,size*.18,h+.022,size*.878,ribbon);
      pack(0,.008,0,size*1.061,h+.026,size*.148,ribbon);
      ball(u,cy+h/2+.051,v,size*.075,.050,size*.08,ribbon);
      for(const s of [-1,1]) {
        const a=s*size*.13;
        ball(u+a*cs,cy+h/2+.053,v-a*sn,size*.14,.041,size*.057,ribbon,angle+s*.23);
      }
    }
    gift(-.40,.39,.39,.335,'#bb4142','#f3d29b',-.18);
    gift(.33,.37,.33,.30,'#6e9854','#edbe68',.23);
    gift(.015,.60,.29,.224,'#f0d8ab','#cb5947',-.03);
  }
  window.KadaiFestiveTree={x,z,build};
})();
