(() => {
  'use strict';

  // The wind chimes hang from the snow tree on the west side of the arcade.
  const origin = {x:-4.65, y:1.56, z:-3.60};
  const tau = 2*Math.PI;
  const specs = [
    {x:-.95,y:1.92,z:.56, cord:.12, paper:.46, phase:.0, ink:'#bb4c78', light:'#ffe5e9', edge:'#9da5a4', leaf:'#a47980', glaze:[1,.83,.87,.18]},
    {x:-.39,y:1.78,z:.82, cord:.18, paper:.47, phase:.8, ink:'#427eb5', light:'#c2eaf5', edge:'#829ea6', leaf:'#e5ae43', glaze:[.69,.89,1,.18]},
    {x:.19,y:1.97,z:.82, cord:.12, paper:.44, phase:1.4, ink:'#318b72', light:'#bce4a6', edge:'#82a39d', leaf:'#62934d', glaze:[.75,1,.85,.17]},
    {x:.93,y:1.83,z:.59, cord:.15, paper:.49, phase:2.1, ink:'#c76251', light:'#ffd7aa', edge:'#a9a098', leaf:'#d28a44', glaze:[1,.87,.73,.19]}
  ];
  const dome = [[.024,.158],[.102,.126],[.153,.069],[.171,-.018],[.153,-.092],[.115,-.141]];

  function line(m,a,b,r,color) {
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],length=Math.hypot(dx,dy,dz);
    if(length<.00001)return;
    const plane=Math.hypot(dx,dy);
    const u=plane ? [-dy/plane,dx/plane,0] : [1,0,0];
    const v=[(-dz*u[1])/length,(dz*u[0])/length,(dx*u[1]-dy*u[0])/length];
    const points=(p)=>[0,1,2,3].map(i=>{
      const c=Math.cos(i*Math.PI/2)*r,s=Math.sin(i*Math.PI/2)*r;
      return p.map((n,k)=>n+u[k]*c+v[k]*s);
    });
    const lo=points(a),hi=points(b);
    for(let i=0;i<4;i++){const j=(i+1)%4;m.quad(lo[i],lo[j],hi[j],hi[i],color,7);}
  }

  function fittings(m) {
    // Bring the existing tree's reaching boughs just beyond the snowy crown.
    const branch = (from,to,r) => line(m,from.map((v,i)=>v+[origin.x,0,origin.z][i]),to.map((v,i)=>v+[origin.x,0,origin.z][i]),r,'#816449');
    branch([0,1.09,.10],[-.42,1.55,.42],.058);
    branch([-.42,1.55,.42],[-.72,1.76,.45],.041);
    branch([-.72,1.76,.45],[-.95,1.92,.56],.025);
    branch([-.42,1.55,.42],[-.39,1.78,.82],.028);
    branch([0,1.21,.11],[.35,1.71,.43],.053);
    branch([.35,1.71,.43],[.19,1.97,.82],.029);
    branch([.35,1.71,.43],[.71,1.80,.49],.038);
    branch([.71,1.80,.49],[.93,1.83,.59],.026);
  }

  function bellPose(spec,phase,index) {
    const t=(phase-.5)*tau;
    // The slow shared gust peaks at each bell a little later. Every bell
    // hangs vertically at the rest pose used for reduced motion.
    const lag=spec.phase;
    const wave=(offset)=>Math.sin(t+offset)-Math.sin(offset);
    const angle=.118*wave(lag*.40)+.055*Math.sin(2*t)*(1-.14*index);
    const a=Math.sin(angle),b=Math.cos(angle);
    const anchor=[origin.x+spec.x,spec.y,origin.z+spec.z];
    const drop=spec.cord+.158;
    const body=(x,y,z)=>[anchor[0]+x*b-(y-drop)*a,anchor[1]+x*a+(y-drop)*b,anchor[2]+z];
    const paperTilt=angle+.253*wave(.70+lag*.34)+.125*Math.sin(2*t+lag)*Math.sin(t);
    return {anchor,body,paperTilt,twist:.10*Math.sin(lag)+.31*wave(.44+lag*.40)};
  }

  function ringPoint(body,r,h,angle) {
    return body(r*Math.sin(angle),h,r*Math.cos(angle));
  }

  function glass(m,phase) {
    specs.forEach((spec,index)=>{
      const {body}=bellPose(spec,phase,index), n=16;
      for(let j=0;j<dome.length-1;j++) {
        const [r,y]=dome[j],[R,Y]=dome[j+1];
        for(let i=0;i<n;i++) {
          const a=i*tau/n,b=(i+1)*tau/n;
          m.quad(ringPoint(body,r,y,a),ringPoint(body,R,Y,a),ringPoint(body,R,Y,b),ringPoint(body,r,y,b),spec.glaze,7);
        }
      }
    });
  }

  // Painted florets, leaves and stars sit on the outward face of each bell
  // and repeat on its matching tanzaku.
  function motif(m,point,u,v,size,index,ink,accent) {
    const p=(x,y)=>point(u+x*size,v+y*size);
    if(index===0){
      for(let i=0;i<5;i++) {
        const a=i*tau/5,b=a+.52,c=a-.52;
        m.quad(p(0,0),p(.59*Math.cos(c),.59*Math.sin(c)),p(Math.cos(a),Math.sin(a)),p(.59*Math.cos(b),.59*Math.sin(b)),ink,7);
      }
      m.triangle(p(-.22,-.14),p(.23,-.13),p(0,.25),accent,7);
    } else if(index===1){
      m.quad(p(0,1),p(.35,.27),p(1,.08),p(.27,-.28),ink,7);
      m.quad(p(.27,-.28),p(0,-1),p(-.31,-.25),p(-1,.08),ink,7);
      m.triangle(p(-1,.08),p(0,1),p(.27,-.28),ink,7);
      m.triangle(p(-.1,.12),p(.20,.02),p(-.1,-.19),accent,7);
    } else {
      const s=index===2?1:-1;
      m.quad(p(-.75*s,-.56),p(-.35*s,.12),p(.74*s,.89),p(.50*s,.21),ink,7);
      m.quad(p(-.50*s,-.43),p(-.70*s,.32),p(-1*s,.68),p(-1.05*s,.14),accent,7);
      m.triangle(p(-.86*s,-.9),p(-.71*s,-.8),p(.57*s,.68),accent,7);
    }
  }

  function chime(m,phase) {
    specs.forEach((spec,index)=>{
      const {anchor,body,paperTilt,twist}=bellPose(spec,phase,index);
      const top=body(0,.158,0);
      line(m,anchor,top,.012,spec.ink);
      m.ellipsoid(...top,.033,.032,.031,'#d0ad76');
      line(m,body(0,.148,0),body(0,-.181,.004),.010,spec.ink);
      m.ellipsoid(...body(0,-.083,0),.038,.047,.038,'#b58c56');
      const lipSegments=18, edgeAt=a=>ringPoint(body,.117,-.14,a);
      for(let j=0;j<lipSegments;j++) {
        const a=tau*j/lipSegments,b=tau*(j+1)/lipSegments;
        line(m,edgeAt(a),edgeAt(b),.009,Math.cos(a)>.5?'#e6f3e8':spec.edge);
      }
      // A broken line on both shoulders and a small curved glint preserve
      // the glass contour while letting the tree show through its center.
      for(const side of [-1,1]) {
        const angle=side*1.31;
        for(let j=0;j<dome.length-1;j++) {
          const [r,y]=dome[j],[R,Y]=dome[j+1];
          line(m,ringPoint(body,r,y,angle),ringPoint(body,R,Y,angle),.0065,j<2?'#fffff0':spec.edge);
        }
      }
      line(m,body(-.094,.100,.077),body(-.122,.065,.083),.010,'#fffdf0');
      const print=(x,y)=>{
        const radius=y>.06?.16-.48*(y-.06):.163;
        return body(x,y,Math.sqrt(Math.max(.0002,radius*radius-x*x))+.004);
      };
      motif(m,print,-.063,-.012,.052,index,spec.ink,spec.leaf);
      motif(m,print,.065,.025,.041,index,spec.leaf,spec.ink);
      const paperTop=body(0,-.231,.013);
      line(m,body(0,-.15,.004),paperTop,.008,spec.ink);
      const length=spec.paper;
      const paper=(u,v)=>{
        const f=Math.min(1,Math.max(0,-v/length));
        const bend=f*f*.045*Math.sin(paperTilt*3+twist);
        return [paperTop[0]+u*Math.cos(twist)+(-v)*Math.sin(paperTilt)+bend,
                paperTop[1]+v*Math.cos(paperTilt)+u*Math.sin(paperTilt),
                paperTop[2]+u*Math.sin(twist)+.040*Math.sin(f*Math.PI*1.5+twist)*f+.012];
      };
      const w=.083;
      for(let j=0;j<3;j++){
        const y=-length*j/3,Y=-length*(j+1)/3;
        m.quad(paper(-w,y),paper(-w,Y),paper(w,Y),paper(w,y),spec.light,7);
      }
      const printPaper=(u,v)=>{const p=paper(u,v);p[2]+=.007;return p;};
      m.quad(printPaper(-w,-.02),printPaper(-w,-.037),printPaper(w,-.037),printPaper(w,-.02),spec.ink,7);
      motif(m,printPaper,-.023,-length*.35,.046,index,spec.ink,spec.leaf);
      motif(m,printPaper,.019,-length*.64,.037,index,spec.leaf,spec.ink);
      motif(m,printPaper,-.037,-length*.86,.028,index,spec.ink,spec.leaf);
    });
  }

  window.KadaiWindChimes={origin,fittings,chime,glass};
})();
