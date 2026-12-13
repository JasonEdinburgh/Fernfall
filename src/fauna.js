import * as THREE from 'three';

// Model coordinates are in metres. Forward is +X, up is +Y.
const { sin, cos, abs, min, max, PI } = Math;
const tau = PI * 2;
const clip = x => min(1, max(0, x));
function smooth(a, b, x) {
  const t = clip((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
const color = c => new THREE.Color(c);
const v = (x, y, z) => new THREE.Vector3(x, y, z);

// A section contains [x,y,z,verticalRadius,sideRadius]. Each sweep interpolates
// the radii as well as the centreline. The whole animal shares one indexed mesh.
function animalBuilder() {
  const xyz = [], rgb = [], index = [], uv = [];
  function point(p, c) {
    const id = xyz.length / 3;
    xyz.push(p.x, p.y, p.z);
    rgb.push(c.r, c.g, c.b);
    // Oblique projection for a seamless fine grain across adjoining parts.
    uv.push(.56*p.x+.12*p.y+.27*p.z, .55*p.y+.37*p.z-.09*p.x);
    return id;
  }
  function quad(a, b, c, d) {
    index.push(a,b,d,b,c,d);
  }
  function sweep(keys, tint, sides=12, steps=3, normalAxis=v(0,0,1)) {
    const total = steps * (keys.length - 1);
    const last = keys.length - 1;
    function section(s) {
      s = max(0, min(s, last));
      const i = min(last-1, Math.floor(s));
      const t = s-i, t2=t*t, t3=t2*t;
      const a=keys[max(i-1,0)], b=keys[i], c=keys[i+1], d=keys[min(i+2,last)];
      return b.map((val,k) => .5*((-t3+2*t2-t)*a[k]+(3*t3-5*t2+2)*val+
        (-3*t3+4*t2+t)*c[k]+(t3-t2)*d[k]));
    }
    let start = xyz.length / 3;
    for(let i=0; i<=total; i++) {
      const s=i/steps, [x,y,z,ry,rz] = section(s);
      const dir = v().fromArray(section(s+.001)).sub(v().fromArray(section(s-.001))).normalize();
      const up = v().crossVectors(normalAxis,dir).normalize();
      const across = v().crossVectors(dir,up);
      for(let j=0; j<sides; j++) {
        const u=cos(tau*j/sides), w=sin(tau*j/sides);
        const p = v(x,y,z).addScaledVector(up, max(.0001,ry)*u)
          .addScaledVector(across,max(.0001,rz)*w);
        const c = typeof tint==='function' ? tint(u,w,s,p) : tint;
        const id = point(p,c);
        const next = start+(j+1)%sides;
        if(i>0) quad(id-sides,next-sides,next,id);
      }
      start += sides;
    }
    const end = start-sides, begin=end-total*sides;
    for(let i=2;i<sides;i++) {
      index.push(begin,begin+i,begin+i-1,end,end+i-1,end+i);
    }
  }
  function oval(x,y,z,rx,ry,rz,c,sides=10,rings=6) {
    const keys=[];
    for(let i=0;i<=rings;i++) {
      const a=i*PI/rings;
      keys.push([x-rx*cos(a), y, z, ry*sin(a), rz*sin(a)]);
    }
    sweep(keys,c,sides,1);
  }
  // GPU pose blending animates the geometry including the shadow pass. Bake
  // normals for each pose too so that the sun rolls over the moving wings.
  function finish(poses) {
    const g = new THREE.BufferGeometry();
    const attr = a => new THREE.Float32BufferAttribute(a,3);
    g.setIndex(index);
    g.setAttribute('color',attr(rgb));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    const pos = attr(xyz);
    g.morphAttributes.position = [];
    g.morphAttributes.normal = [];
    for(const pose of poses) {
      const p=pos.clone();
      for(let i=0;i<pos.count;i++) {
        p.setXYZ(i, ...pose(pos.getX(i),pos.getY(i),pos.getZ(i)));
      }
      g.setAttribute('position',p);
      g.computeVertexNormals();
      g.morphAttributes.position.push(p);
      g.morphAttributes.normal.push(g.getAttribute('normal'));
      g.deleteAttribute('normal');
    }
    g.setAttribute('position',pos);
    g.computeVertexNormals();
    return g;
  }
  return {point,quad,sweep,oval,finish};
}

// Small, repeatable Voronoi scale cells. Dark seams between raised centres.
function scales() {
  const N=256, data=new Uint8Array(N*N*4);
  let state=137;
  const rand=() => ((state=Math.imul(state,16807)>>>0)/4294967296);
  const jitter=Array.from({length:1024},()=>[rand()*.82,rand()*.82,rand()]);
  for(let y=0;y<N;y++) for(let x=0;x<N;x++) {
    const u=x/8, w=y/8;
    let nearest=10, next=10, tint=0;
    for(let i=~~u-1;i<=~~u+1;i++) for(let j=~~w-1;j<=~~w+1;j++) {
      const [a,b,c]=jitter[(i&31)+32*(j&31)];
      const d=(i+a-u)**2+(j+b-w)**2;
      if(d<nearest) { next=nearest; nearest=d; tint=c; }
      else if(d<next) next=d;
    }
    const l=183+42*smooth(0,.17,next-nearest)+22*tint+8*rand();
    const k=4*(x+y*N);
    data[k]=data[k+1]=data[k+2]=l;
    data[k+3]=255;
  }
  const map=new THREE.DataTexture(data,N,N);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter;
  map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

function sauropod(feet, palette, mobile) {
  const {oval,sweep,finish}=animalBuilder();
  const [base,dark,belly,ochre,highlight]=palette.map(color);
  const crease=color(0x302620), horn=color(0x897157);
  function hide(u,w,s,p) {
    const a=2.7*s+.27*sin(6.7*s)+.58*u+.23*sin(13*u+2*s);
    const bars=sin(a)*.58+sin(2*a)*.19+.57;
    const mark=.04*sin(8*a+u*5)+.07*sin(8*u-1.6*s);
    const c=base.clone().lerp(belly, .96*smooth(-.32,-.78,u+mark));
    c.lerp(dark,smooth(.7,.92,u+.6*bars+mark)*.88);
    c.lerp(ochre,.8*smooth(.16,.02,abs(u-.36-.13*cos(a)+mark*.5)));
    c.lerp(highlight, smooth(.94,1,sin(a*1.8)) * smooth(.18,0,abs(u+.04+mark)));
    c.lerp(ochre,.53*smooth(.85,1,u));
    return c.multiplyScalar(.96+.045*cos(s*35+sin(13*u))+.038*sin(12*p.x+7*p.z+8*p.y));
  }
  // One uninterrupted profile from the curled tail through the rib cage and
  // neck to the muzzle. Increasing section spacing controls the local taper.
  sweep([
    [-10.65,1.56,2.1,0,0],[-10,1.34,2,.075,.066],[-9.05,1.17,1.6,.12,.1],
    [-7.8,1.24,1.03,.185,.16],[-6.45,1.68,.46,.274,.25],[-5,2.4,.11,.44,.36],
    [-3.88,2.95,0,.686,.59],[-2.81,3.2,0,1.06,.98],[-1.79,3.24,0,1.46,1.4],
    [-.72,3.22,0,1.64,1.57],[.28,3.26,0,1.65,1.55],[1.27,3.48,0,1.46,1.36],
    [1.95,3.84,0,1.21,1.08],[2.46,4.38,.025,.855,.78],[2.81,5.15,.048,.654,.61],
    [3.05,6.03,.06,.566,.52],[3.22,6.91,.083,.46,.432],[3.45,7.77,.11,.386,.36],
    [3.74,8.39,.19,.345,.33],[4.12,8.75,.24,.319,.31],[4.52,8.87,.26,.327,.302],
    [4.87,8.88,.26,.439,.365],[5.16,8.81,.26,.379,.322],[5.5,8.72,.26,.303,.288],
    [5.77,8.67,.26,.27,.25],[5.91,8.685,.26,.178,.189],[5.955,8.68,.26,.02,.026]
  ],hide,mobile?26:36,mobile?5:7);
  // Nuchal plates, graduated in size from shoulder to skull.
  for(const [x,y,size] of [[-2.9,4.12,.13],[-2.5,4.38,.17],[-2.05,4.59,.18],
    [-1.6,4.72,.18],[-1.14,4.82,.19],[-.65,4.84,.18],[-.16,4.87,.18],
    [.31,4.89,.18],[.78,4.91,.18],[1.23,4.91,.18],[1.66,4.94,.18],
    [2.03,5.12,.17],[2.24,5.49,.158],[2.39,5.92,.142],[2.54,6.36,.129],
    [2.68,6.78,.11],[2.8,7.19,.1],[2.93,7.59,.09],[3.044,7.97,.085]]) {
    const z=.03*max(0,y-4);
    const d=smooth(1.75,2.45,x);
    sweep([[x+.05*d,y-.05,z,size,size*.46],[x-size,y+size*(1-d*.8),z,.7*size,.33*size],
      [x-1.72*size,y+size*(1.68-d),z,0,0]],ochre,7,2);
  }
  // Feet meet independent samples of the terrain, with offset left and right
  // legs. A low ankle, heel pad and individual nails anchor each leg.
  for(const {x,y,z,side,front} of feet) {
    const r=front?.49:.56;
    const knee=front?-.11:.26;
    const leg=(u,w,s,p)=>base.clone().lerp(belly,.3*clip(-u))
      .lerp(dark,.49*clip(1.3-p.y+y)+.32*smooth(3,3.78,p.y))
      .multiplyScalar(.96+.05*sin(25*p.y+w));
    sweep([
      [x-.18*knee,4.33,z*.72,.05,.05],[x-.4*knee,3.86,z*.85,r*1.23,r*1.07],
      [x-.8*knee,3.2,z*.96,r*1.42,r*1.13],[x,2.64,z,r*1.26,r*1.03],
      [x+knee,2.09+y*.35,z,r*1.05,r*.96],[x+knee*.64,1.49+y*.65,z,r*.93,r*.93],
      [x-.06,.95+y*.83,z+side*.04,r*.82,r*.84],[x-.04,y+.52,z+side*.05,r*.91,r*.91],
      [x+.03,y+.28,z+side*.05,r*1.12,r],[x+.06,y-.02,z+side*.05,r*1.18,r*1.07],
      [x+.06,y-.18,z+side*.05,r,r*.91]
    ],leg,16,3);
    for(let i=-1;i<=1;i++) {
      const a=.57*i;
      oval(x+.08+r*1.08*cos(a),y+.113,z+.05*side+sin(a)*r,.14,.15,.13,horn);
    }
  }
  for(const side of [-1,1]) {
    const z=.26;
    oval(4.99,8.93,z+side*.338,.197,.159,.059,dark);
    oval(5.012,8.93,z+side*.383,.114,.104,.047,color(0xeeb15a));
    oval(5.027,8.93,z+side*.414,.071,.085,.033,color(0x170f0b));
    oval(5.048,8.963,z+side*.446,.022,.023,.01,color(0xfff8d7));
    oval(4.976,9.047,z+side*.32,.194,.048,.09,ochre);
    oval(5.719,8.793,z+side*.22,.078,.049,.03,crease);
    sweep([[5.12,8.674,z+side*.31,.011,.011],[5.32,8.642,z+side*.299,.023,.028],
      [5.58,8.612,z+side*.284,.024,.021],[5.781,8.601,z+side*.251,.018,.021],
      [5.908,8.621,z+side*.17,.01,.014]],crease,7,3);
  }
  return finish([
    // Slow turn and forward dip. Rigid head, flexible lower neck.
    (x,y,z)=>{
      const n=smooth(4.1,8.45,y);
      return [x+n*.45, y-n*(.36+.2*(x-3)), z+n*.78];
    },
    (x,y,z)=>{
      const t=smooth(-3,-10,x);
      return [x+t*.3, y+t*.45, z+t*1.8];
    },
    (x,y,z)=>{
      const breath=smooth(1.2,2.68,y)*smooth(-4,0,x)*smooth(3.2,1.05,x);
      return [x,y+.065*breath,z*(1+.054*breath)];
    }
  ]);
}

function pterosaur() {
  const {oval,sweep,quad,point,finish}=animalBuilder();
  const bone=color(0x632d21), plum=color(0x48262a), ochre=color(0xd76b2c);
  const jade=color(0x19555b), beak=color(0xffbf55);
  sweep([[-1,-.03,0,0,0],[-.56,-.01,0,.178,.184],[-.22,0,0,.23,.234],
    [.138,.003,0,.252,.219],[.4,.046,0,.164,.152],[.67,.164,0,.114,.109],
    [.91,.23,0,.176,.143],[1.14,.229,0,.106,.091],[1.75,.137,0,0,0]],
    (u,w,s)=>s>6.9 ? beak : plum.clone().lerp(ochre,smooth(.5,-1,u)*.88),12,3);
  sweep([[.24,.592,0,0,0],[.6,.434,0,.083,.05],[.91,.307,0,.109,.089],[1.02,.244,0,0,0]],
    ochre,8,2);
  for(const side of [-1,1]) {
    oval(.951,.273,.139*side,.045,.045,.024,color(0xffdf8f),6,4);
    oval(.956,.277,.157*side,.026,.026,.014,plum,6,4);
    // Chord sections follow the folded elbow, wrist, and elongated fourth digit.
    // [span, leading X, trailing X, height, leading edge thickness]
    const wing=[
      [.11,.213,-.67,0,.107],[.49,.075,-.852,.102,.088],[.98,-.14,-.94,.229,.077],
      [1.32,.11,-.87,.234,.068],[1.67,.418,-.868,.218,.056],[1.89,.52,-.886,.188,.052],
      [2.41,.335,-.924,.13,.043],[2.98,.039,-.97,.047,.034],[3.56,-.362,-1.03,-.078,.027],
      [4.06,-.816,-1.115,-.147,.017],[4.4,-1.208,-1.21,-.117,.002]
    ];
    sweep(wing.map(([s,x,b,y,r])=>[x,y,s*side,r,r]),plum,7,2,v(0,1,0));
    sweep([[-.31,-.02,side*.121,.11,.09],[-.81,-.031,side*.33,.064,.06],
      [-1.17,-.082,.459*side,.019,.016]],bone,6,2);
    const rows=12;
    for(let i=0;i<wing.length;i++) {
      const [span,x,back,y]=wing[i];
      for(let j=0;j<=rows;j++) {
        const q=j/rows;
        const p=v(x+(back-x)*q,y+sin(q*PI)*.097*(x-back)-q*q*.139*min(1,x-back),side*span);
        const c=ochre.clone().lerp(beak,.39*sin(PI*q));
        c.lerp(bone,.93*smooth(.4,.99,cos(i*3+.73*q)));
        c.lerp(jade,.91*smooth(2,3.98,span));
        c.lerp(plum,smooth(.71,.95,q));
        c.lerp(beak,.85*smooth(.15,.03,abs(span+.33*q-2.67)));
        const a=point(p,c);
        if(i>0&&j>0) quad(a-rows-2,a-rows-1,a,a-1);
      }
    }
  }
  return finish([1,-1].map(sign=>(x,y,z)=>{
    const t=abs(z), root=smooth(.19,1,t), tip=smooth(1.7,4.4,t);
    return [x+.163*root, y+sign*root*t*.44-.38*tip,
      z*(1-.094*root-.029*sign*tip)];
  }));
}

// Edit these local herds or add a new site. Values describe [x, z, scale,
// heading, five hide colours]. The smallest member is close to the overlook.
const family=[
  [-14.4,19.9,1.08,-.075,[0x417c76,0x1d4147,0xf5c587,0xdf8e3b,0xffdb8b]],
  [-4.1,27.5,.57,.09,[0xbb7245,0x5e3433,0xffdb9d,0xf3b24e,0xffdf9a]],
  [32,12.5,.74,3.54,[0x808c68,0x304f47,0xf8cb94,0xeda345,0xffe6aa]]
];
const legLayout = [[-1.6,-.97],[-1.28,.97],[1.32,-.86],[1.76,.86]];

export function createFauna(scene, terrain, {seed=7321,mobile=false}={}) {
  const grain=scales();
  const skin=new THREE.MeshStandardMaterial({
    vertexColors:true, roughness:.84, map:grain, bumpMap:grain, bumpScale:.026
  });
  const sail=new THREE.MeshStandardMaterial({
    vertexColors:true, roughness:.81, side:THREE.DoubleSide
  });
  const walkers=[], flyers=[];
  function feetAt(x,z,scale,yaw) {
    return legLayout.map(([u,w])=>{
      const wx=x+scale*(u*cos(yaw)+w*sin(yaw));
      const wz=z+scale*(w*cos(yaw)-u*sin(yaw));
      return terrain.height(wx,wz);
    });
  }
  function reground() {
    for(let i=0;i<family.length;i++) {
      const [cx,cz,scale,yaw,palette]=family[i];
      const current=walkers[i];
      let x=cx,z=cz,heights=null,best=Infinity;
      // Check for a reasonably level spot at each seed, or after excavation.
      for(let k=0;k<200;k++) {
        const radius=k<90 ? .34*Math.sqrt(k) : .93*Math.sqrt(k-88);
        const a=cx+radius*cos(k*2.4), b=cz+radius*sin(k*2.4);
        const h=feetAt(a,b,scale,yaw);
        const slope=(max(...h)-min(...h))/scale;
        let cost=radius*.34+max(0,.16-min(...h))*3+max(0,slope-.82);
        for(let l=0;l<i;l++) {
          const other=walkers[l].position;
          if(abs(other.x-a)<5 && abs(other.z-b)<3) cost+=20;
        }
        if(cost<best) { best=cost; heights=h; x=a; z=b; }
        if(best<.1) break;
      }
      if(current && current.position.x===x && current.position.z===z &&
        current.heights.every((y,j)=>abs(y-heights[j])<.025)) continue;
      const base=heights.reduce((s,n)=>s+n,0)/4;
      const feet=legLayout.map(([u,w],j)=>({
        x:u,z:w,y:(heights[j]-base)/scale,side:Math.sign(w),front:u>0
      }));
      const m=new THREE.Mesh(sauropod(feet,palette,mobile),skin);
      m.name='Lagoon sauropod '+(i+1);
      m.position.set(x,base,z);
      m.rotation.y=yaw;
      m.scale.setScalar(scale);
      m.castShadow=m.receiveShadow=true;
      m.heights=heights;
      if(current) {
        scene.remove(current);
        current.geometry.dispose();
      }
      scene.add(m);
      walkers[i]=m;
    }
  }
  reground();
  const wing=pterosaur();
  for(let i=0;i<6;i++) {
    const m=new THREE.Mesh(wing,sail);
    m.name='Glider '+(i+1);
    m.scale.setScalar([.93,.7,.76,.64,.76,.6][i]);
    m.castShadow=true;
    scene.add(m);
    flyers.push(m);
  }
  function update(time) {
    walkers.forEach((m,i)=>{
      const phase=time*(1+i*.047)+i*2.8;
      m.morphTargetInfluences[0]=.48+.384*sin(.533*phase)+.118*sin(1.19*phase);
      m.morphTargetInfluences[1]=.9*sin(.713*phase+.54);
      m.morphTargetInfluences[2]=.5+.5*sin(1.74*phase);
    });
    flyers.forEach((m,i)=>{
      const near=i<3;
      const t=time+(seed%23)*.05;
      const a=near ? 1.236+i*.405+t*.196 : 3.6+i*.29-t*.147;
      const r=[17,12,16,19,21,18][i];
      const x=3+r*cos(a), z=.84*r*sin(a);
      const h=[20.8,18.3,21.5,24,27,22][i]+2.7*sin(a*2+i)+.63*sin(t*.71+i*6);
      const f=sin(t*(3.28+.19*i)+i)*smooth(-.66,.44,cos(t*.73+i));
      m.position.set(x,h+f*.115,z);
      m.rotation.order='YXZ';
      m.rotation.y=-Math.atan2(.84*cos(a),-sin(a))+(near?0:PI);
      m.rotation.x=(near?-.24:.24)+.135*sin(a*3);
      m.rotation.z=.045*cos(a*2.3)+f*.055;
      m.morphTargetInfluences[0]=max(0,f);
      m.morphTargetInfluences[1]=max(0,-f);
    });
  }
  update(0);
  return {update, reground};
}
