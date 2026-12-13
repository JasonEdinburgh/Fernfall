import * as T from 'three';

// A grove is a group of overlapping, solid crowns. Only the patch's anchor,
// colour and extent vary. This geometry is shared across every landscape tile.
// No leaf textures or shadow draws are needed at this distance.
function grove(){
  const points=[],indices=[];
  for(const [x,z,r,h,angle] of [[-.23,.22,.78,.93,.3],[.44,-.17,.71,.83,1.3],[-.17,-.41,.63,1.06,2.1]]){
    const base=points.length/3;
    points.push(x+.06,h,z, x,-.43,z);
    for(let i=0;i<5;i++){
      const a=i*2*Math.PI/5+angle;
      points.push(x+r*Math.cos(a),.58*h+.056*Math.sin(5.2*i+angle),z+r*Math.sin(a));
      const j=base+2+i,k=base+2+(i+1)%5;
      indices.push(base,k,j,base+1,j,k);
    }
  }
  return {position:new T.Float32BufferAttribute(points,3),index:new T.Uint16BufferAttribute(indices,1)};
}

const vertexShader=`
  attribute vec4 anchor, dimensions, tint;
  attribute vec4 offsetA,offsetB,offsetC;
  uniform vec2 viewer;
  uniform vec3 extent;
  varying vec3 colour;
  varying float opacity;
  #include <fog_pars_vertex>
  // Apply exactly the same three displacements as the supporting triangle.
  float displace(vec4 d){
    return d.z*min(d.w,smoothstep(77.,96.,length(d.xy-viewer)*anchor.w));
  }
  void main(){
    float distanceXZ=length(anchor.xz-viewer);
    float height=anchor.y+displace(offsetA)+displace(offsetB)+displace(offsetC);
    float fade=smoothstep(extent.x,extent.y,distanceXZ);
    opacity=fade*(1.-smoothstep(extent.z*.85,extent.z,distanceXZ))*smoothstep(-.4,1.4,height);
    vec3 local=position;
    float s=dimensions.w, c=dimensions.z;
    vec2 p=mat2(c,s,-s,c)*local.xz;
    float side=dot(p,vec2(-.73,.68));
    // Deep green undersides and pale, sun-facing tips.
    float lit=clamp(.116+.91*position.y+.26*side,.075,1.47);
    colour=tint.rgb*lit;
    local.xz=p*dimensions.x;
    local.y=(local.y - tint.w*max(0.,.9-local.y))*dimensions.y;
    vec3 world=vec3(anchor.x,height,anchor.z)+local;
    vec4 mvPosition=viewMatrix*vec4(world,1.);
    gl_Position=projectionMatrix*mvPosition;
    if(opacity<.002)gl_Position=vec4(3.,3.,3.,1.);
    #include <fog_vertex>
  }`;
const fragmentShader=`
  varying vec3 colour;
  varying float opacity;
  #include <fog_pars_fragment>
  void main(){
    gl_FragColor=vec4(colour,opacity);
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

export function canopyLayer(field,viewer,settings){
  const shape=grove(),extent={value:new T.Vector3()};
  const material=new T.ShaderMaterial({
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),viewer,extent},
    vertexShader,fragmentShader,fog:true,transparent:true,depthWrite:true
  });
  function setDetail(q){
    extent.value.set(q.trees*.60,q.trees*.93,q.horizon);
  }
  setDetail(settings);
  // A fixed world lattice identifies each clump independent of the current
  // resolution. A parent tile and its four children select the same clumps.
  const info={},slope={};
  function populate(mesh,x,z,step){
    const {position,target}=mesh.geometry.attributes;
    const pos=position.array,t=target.array;
    const anchors=[],dims=[],colours=[],A=[],B=[],C=[];
    const width=16*step,endX=x+width,endZ=z+width;
    for(let X=x;X<endX;X+=8)for(let Z=z;Z<endZ;Z+=8){
      let state=Math.imul(X>>3,0x632be5ab)^Math.imul(Z>>3,0x7f4a7c15)^field.seed;
      state=Math.imul(state^(state>>>15),0x85ebca6b);
      const random=()=>{state=Math.imul(state,1664525)+1013904223|0;return (state>>>0)/4294967296;};
      const wx=X+.12+random()*7.76,wz=Z+.12+random()*7.76;
      const q=field.sample(wx,wz,info);
      if(q.h<-.7||q.h<.65&&q.swamp<.4)continue;
      const cover=q.forest*(1-.88*q.dry)*(1-q.snow)*(1-q.ash)*(1-.72*q.high);
      if(random()>cover*1.14)continue;
      const u=(wx-x)/step,v=(wz-z)/step,i=Math.floor(u),j=Math.floor(v);
      const fx=u-i,fz=v-j;
      const a=(i+j*17)*3,b=a+(fx>fz?3:51),c=a+54;
      const s=1-Math.max(fx,fz),w=Math.min(fx,fz),r=Math.abs(fx-fz);
      const floor=s*pos[a+1]+r*pos[b+1]+w*pos[c+1];
      // Sample the original slope, too. Using the triangle's slope here
      // would remove entire clumps when a tile switches resolution.
      if(q.h>25&&(Math.abs(field.sample(wx+3,wz,slope).h-q.h)>5.25||
        Math.abs(field.sample(wx,wz+3,slope).h-q.h)>5.25))continue;
      const conifer=q.temp<.36||q.high>.43;
      const pink=!conifer&&q.pink>random();
      const tone=(.65+random()*.54)*(1-.34*q.high);
      const angle=random()*6.283185;
      const radius=(conifer?3.9:5.25)*(.8+.53*random())*(1-.28*q.high);
      const height=(conifer?13.5:q.swamp>.36?8.2:11)*(.76+.47*random())*(1-.4*q.high);
      anchors.push(wx,floor,wz,1/step);
      dims.push(radius,height,Math.cos(angle),Math.sin(angle));
      const rgb=pink?[.73,.22,.30]:conifer?[.027,.145,.081]:q.dry>.32?[.23,.26,.058]:
        q.temp>.65?[.092,.235,.034]:[.077,.205,.048];
      colours.push(tone*rgb[0],tone*rgb[1],tone*rgb[2],conifer?.82:0);
      A.push(pos[a],pos[a+2],s*t[a],t[a+2]); B.push(pos[b],pos[b+2],r*t[b],t[b+2]); C.push(pos[c],pos[c+2],w*t[c],t[c+2]);
    }
    if(!anchors.length)return;
    const g=new T.InstancedBufferGeometry();
    g.setAttribute('position',shape.position.clone());g.setIndex(shape.index.clone());
    for(const [name,values] of [['anchor',anchors],['dimensions',dims],['tint',colours],['offsetA',A],['offsetB',B],['offsetC',C]])
      g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(values),4));
    g.instanceCount=anchors.length/4;
    g.boundingSphere=mesh.geometry.boundingSphere.clone();g.boundingSphere.radius+=28;
    const canopy=new T.Mesh(g,material);
    canopy.name='Forest canopy';canopy.renderOrder=1;
    canopy.raycast=()=>{};mesh.add(canopy);
    // Sculpting can pin a vertex to its finest height. Keep the three
    // anchor constraints in sync without rerolling patches or their tint.
    mesh.userData.syncRoots=()=>{
      const {anchor,offsetA,offsetB,offsetC}=g.attributes;
      let dirty=false;
      for(let k=0;k<anchor.count;k++){
        for(const offset of [offsetA,offsetB,offsetC]){
          const index=(offset.getX(k)-x+17*(offset.getY(k)-z))/step;
          if(offset.getW(k)===t[3*index+2])continue;
          offset.setW(k,t[3*index+2]);dirty=true;
        }
      }
      if(dirty)for(const offset of [offsetA,offsetB,offsetC])offset.needsUpdate=true;
    };
    mesh.geometry.addEventListener('dispose',()=>g.dispose());
  }
  return {populate,setDetail};
}
