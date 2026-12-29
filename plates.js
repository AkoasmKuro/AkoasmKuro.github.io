// Orthographic projection of a tube around a parametric curve.
const Plates = (() => {
  const { cos, sin, PI, hypot } = Math, tau = 2 * PI;
  const normalize = v => v.map(x => x / hypot(...v));
  const cross = ([x,y,z], [a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a];
  const curves = [
    ['Trefoil knot', t => [sin(t)+2*sin(2*t), cos(t)-2*cos(2*t), -sin(3*t)], .68],
    ['Cinquefoil knot', t => [(2.2+.83*cos(5*t))*cos(2*t),(2.2+.83*cos(5*t))*sin(2*t),.83*sin(5*t)], .44],
    ['Figure-eight knot', t => [(2+cos(2*t))*cos(3*t),(2+cos(2*t))*sin(3*t),sin(4*t)], .48]
  ];
  function setup(canvas,w,h){
    const d=Math.min(3,Math.max(2,window.devicePixelRatio||1));
    canvas.width=w*d;canvas.height=h*d;
    const c=canvas.getContext('2d');c.scale(d,d);
    return c;
  }
  const dark=()=>document.documentElement.dataset.theme==='dark';
  function path(c,points,stroke,width=1,fill){
    c.beginPath();for(const p of points)c.lineTo(p[0],p[1]);
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
  function dot(c,x,y,r,col){
    c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
  }
  function plate(canvas,num,turn=0){
    const c=setup(canvas,600,400),night=dark();
    const ink=night?'#c3e1d0':'#133f3c',muted=night?'#88bbab':'#67877c';
    const orange=night?'#ff9a68':'#cf572b';
    const [,curve,r]=curves[num];
    c.translate(300,200);
    c.globalAlpha=.21;
    for(let x=-275;x<=275;x+=11)for(let y=-176;y<=176;y+=11){
      if(hypot(x/288,y/195)<1)dot(c,x,y,.8,muted);
    }
    c.globalAlpha=.66;
    c.strokeStyle=muted;c.lineWidth=.8;c.setLineDash([4,5]);
    c.beginPath();c.arc(0,0,177,0,tau);c.stroke();
    c.setLineDash([]);
    c.beginPath();c.ellipse(0,0,264,100,-.34,0,tau);c.stroke();
    path(c,[[-244,139],[238,-137]],muted,.65);
    for(let x of [-253,253])for(let y of [-144,144]){
      path(c,[[x-6,y],[x+6,y]],ink,.9);path(c,[[x,y-6],[x,y+6]],ink,.9);
    }
    c.globalAlpha=1;
    dot(c,195,-124,8,orange);dot(c,-199,115,4,orange);
    dot(c,-135,-114,3,muted);dot(c,141,107,3,muted);
    const angle=turn+[.32,.13,-.32][num], tilt=[.48,.51,.2][num];
    function project([x,y,z]){
      let a=x*cos(angle)-y*sin(angle),b=x*sin(angle)+y*cos(angle);
      return [a,b*cos(tilt)+z*sin(tilt),z*cos(tilt)-b*sin(tilt)];
    }
    const rows=240,cols=40,grid=[],faces=[];
    for(let i=0;i<=rows;i++){
      const t=i*tau/rows,center=curve(t);
      const tangent=normalize(curve(t+.001).map((v,k)=>v-center[k]));
      const side=normalize(cross(tangent,[0,0,1])),up=cross(tangent,side);
      const row=[];
      for(let j=0;j<=cols;j++){
        const u=j*tau/cols;
        const normal=side.map((v,k)=>v*cos(u)+up[k]*sin(u));
        const p=project(center.map((v,k)=>v+normal[k]*r));
        row.push([...p,...project(normal)]);
      }
      grid.push(row);
    }
    let flat=grid.flat(),xs=flat.map(v=>v[0]),ys=flat.map(v=>v[1]);
    let x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    let scale=Math.min(406/(x1-x0),346/(y1-y0));
    for(let v of flat){v[0]=(v[0]-(x0+x1)/2)*scale;v[1]=(v[1]-(y0+y1)/2)*scale}
    for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
      let p=[grid[i][j],grid[i+1][j],grid[i+1][j+1],grid[i][j+1]];
      if(p.reduce((s,v)=>s+v[5],0)<-.25)continue;
      faces.push({p,i,j,z:p.reduce((s,v)=>s+v[2],0)/4});
    }
    faces.sort((a,b)=>a.z-b.z);
    for(let {p,i,j,z} of faces){
      let [a,b,d,e]=p;
      const light=Math.max(0,Math.min(1,.48+.29*a[5]-.23*a[4]-.12*a[3]+.055*z));
      const color=night?'hsl(170 33% '+(15+light*37)+'%)':'hsl(164 32% '+(31+light*63)+'%)';
      path(c,[a,b,d,e,a],color,1.18,color);
      c.globalAlpha=.85;
      path(c,[a,b],ink,j%5===0?1.08:.60);
      path(c,[e,d],ink,(j+1)%5===0?1.08:.60);
      if(i%3===0)path(c,[a,e],ink,i%12===0?1:.56);
      if((i+1)%3===0)path(c,[b,d],ink,(i+1)%12===0?1:.56);
      c.globalAlpha=1;
    }
  }
  function illustration(canvas,elective){
    const c=setup(canvas,240,156),color=dark()?(elective?'#efad84':'#94d5c2'):(elective?'#a9512f':'#25665f');
    c.strokeStyle=color;
    if(!elective){
      const lift=(x,y)=>[116+49*(x-y*.72),88+14*(x+y)-74*Math.exp(-1.8*(x*x+y*y))+12*sin(2*y+x)];
      for(let j=0;j<2;j++)for(let i=-20;i<=20;i++){
        let pts=[];for(let k=-46;k<=46;k++)pts.push(j?lift(i/15,k/34):lift(k/34,i/15));
        path(c,pts,color,.72);
      }
    }else{
      // A botanical plate with paired venation.
      c.translate(34,153);c.rotate(-.64);
      const stem=t=>[145*t,14*sin(5*t)];
      path(c,Array.from({length:101},(_,i)=>stem(i/100)),color,1.55);
      for(let n=1;n<10;n++){
        const t=n/11,sgn=n%2?-1:1;
        c.save();c.translate(...stem(t));c.rotate(sgn*(1.05-.6*t));
        const length=64-1.5*n;
        for(let j=-6;j<=6;j++){
          let line=[];for(let k=0;k<=30;k++){
            let v=k/30;line.push([v*length,sgn*8*v*v+j*1.6*sin(PI*v)*(1.15-v*.35)]);
          }
          path(c,line,color,j%6===0?1:.44);
        }
        c.restore();
      }
    }
  }
  return {plate,illustration,names:curves.map(c=>c[0])};
})();
