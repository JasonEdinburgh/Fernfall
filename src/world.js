import * as T from 'three';
import skyURL from '../art/sky.png';

// Fernfall uses metres, +Y up, and the surface of the ocean at y = 0.
const sunDirection = new T.Vector3(-.56,1.,.51).normalize();
export function daylight(scene, renderer, mobile,detail) {
  scene.fog = new T.FogExp2(0xa8ddea,2.15/detail.horizon);
  scene.background=new T.Color(0xc8edf7);
  const sun=new T.DirectionalLight(0xffedc5,3.9);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(mobile?1024:3072);
  Object.assign(sun.shadow.camera,{left:-80,right:80,top:80,bottom:-80,near:1,far:540});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias=.068; sun.shadow.bias=-.0002;
  scene.add(sun,sun.target,new T.HemisphereLight(0xd3efff,0xb6a184,1.35));
  const fill=new T.DirectionalLight(0xcfe8ff,.51);
  fill.position.set(1,.4,.72); scene.add(fill);
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=T.PCFSoftShadowMap;
  const clouds=new T.TextureLoader().load(skyURL);
  clouds.colorSpace=T.SRGBColorSpace;
  clouds.wrapS=T.MirroredRepeatWrapping;
  const sky=new T.Mesh(new T.SphereGeometry(5100,44,28),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false, uniforms:{clouds:{value:clouds},sun:{value:sunDirection},time:{value:0}},
    vertexShader:`varying vec3 dir; void main(){ dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec3 dir; uniform sampler2D clouds; uniform vec3 sun; uniform float time;
      void main(){
        vec3 d=normalize(dir);float alt=asin(d.y);
        float a=atan(d.x,-d.z)/3.14159265;
        // Keep mip selection continuous where the azimuth wraps from +1 to -1.
        vec2 uv=vec2(.5+a+sin(time*.012)*.027,clamp(alt*1.04,0.,1.));
        vec2 sx=dFdx(uv),sy=dFdy(uv);
        sx.x-=2.*round(sx.x*.5);sy.x-=2.*round(sy.x*.5);
        vec3 c=textureGrad(clouds,uv,sx,sy).rgb;
        c=mix(c,vec3(.029,.185,.48),smoothstep(.72,1.13,alt));
        c=mix(vec3(.48,.765,.86),c,smoothstep(-.02,.16,alt));
        float angle=max(dot(sun,d),0.);
        c+=vec3(1.,.79,.45)*(.24*pow(angle,6.)+1.25*pow(angle,90.)+3.*pow(angle,680.)+14.*smoothstep(.99992,.99995,angle));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder=-10; sky.frustumCulled=false; scene.add(sky);
  let frame=0;
  return {sky,sun,setDetail(q){scene.fog.density=2.15/q.horizon;},update(time,camera){
    sky.position.copy(camera.position);
    sky.material.uniforms.time.value=time;
    const target=sun.target.position;
    if(!frame||Math.hypot(target.x-camera.position.x,target.z-camera.position.z)>34){
      target.set(Math.round(camera.position.x/20)*20,Math.max(8,Math.min(132,camera.position.y-10)),Math.round((camera.position.z-12)/20)*20);
      sun.position.copy(target).addScaledVector(sunDirection,264);
      renderer.shadowMap.needsUpdate=true;
    }
    renderer.shadowMap.autoUpdate=false;
    if(frame++%(mobile?8:3)===0)renderer.shadowMap.needsUpdate=true;
  }};
}

const noise=`
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float n(vec2 p){
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
`;
// Reflect only geometry above sea level. The mirror camera's near plane is
// the ocean itself, so underwater parts of the island don't block the view.
export function ocean(scene,terrain,renderer,mobile,detail){
  // A toroidal bathymetry cache. Only entering strips and actual edits
  // are sampled; world coordinates stay fixed as the player travels.
  const res=mobile?144:224, stride=1, data=new Uint8Array(res*res);
  const floorTex=new T.DataTexture(data,res,res,T.RedFormat);
  floorTex.minFilter=floorTex.magFilter=T.LinearFilter;
  floorTex.wrapS=floorTex.wrapT=T.RepeatWrapping;
  let left=Infinity,top=Infinity;
  function region(x0,z0,x1,z1){
    const c={};
    for(let j=z0;j<z1;j++)for(let i=x0;i<x1;i++){
      const x=(i+.5)*stride,z=(j+.5)*stride;
      const y=terrain.hasEdits(x,z)?terrain.ground(x,z,1):terrain.sample(x,z,c).h;
      const index=((j%res+res)%res)*res+((i%res+res)%res);
      data[index]=T.MathUtils.clamp((y+9)*25,0,255);
    }
    floorTex.needsUpdate=true;
  }
  function refresh(x,z,radius){
    const r=radius+3;
    region(Math.max(left,Math.floor(x-r)),Math.max(top,Math.floor(z-r)),Math.min(left+res,Math.ceil(x+r)),Math.min(top+res,Math.ceil(z+r)));
  }
  function scroll(x,z){
    const i=Math.round(x/stride)-res/2,j=Math.round(z/stride)-res/2;
    if(i===left&&j===top)return;
    if(Math.abs(i-left)>=res||Math.abs(j-top)>=res)region(i,j,i+res,j+res);
    else{
      if(i!==left)region(i>left?left+res:i,j,i>left?i+res:left,j+res);
      if(j!==top)region(i,j>top?top+res:j,i+res,j>top?j+res:top);
    }
    left=i;top=j;
  }
  const mirror=new T.PerspectiveCamera(), rt=new T.WebGLRenderTarget(640,384);
  const matrix=new T.Matrix4(), eye=new T.Vector3(), ahead=new T.Vector3();
  const u={horizon:{value:detail.horizon},waveTime:{value:0}, sun:{value:sunDirection},depthMap:{value:floorTex},reflection:{value:rt.texture},refMatrix:{value:matrix},reflecting:{value:false}};
  const mesh=new T.Mesh(new T.PlaneGeometry(8500,8500).rotateX(-Math.PI/2),new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,
    vertexShader:`varying vec3 wp; void main(){wp=position+modelMatrix[3].xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float horizon;uniform float waveTime;uniform vec3 sun;uniform sampler2D depthMap,reflection;
      uniform mat4 refMatrix;uniform bool reflecting;varying vec3 wp;
      ${noise}
      // As a ripple falls below a pixel, ease that band towards its mean.
      // Keep the larger swells so the sea still has shape from above.
      float ripples(vec2 p,float t,vec3 bands){
        vec3 wave=vec3(n(p*vec2(.85,2.4)+vec2(.3*t,.72*t)),
                       n(p*vec2(3.1,5.2)-vec2(.41*t,.84*t)),
                       n(p*vec2(7.7,12.2)+t));
        return .5+dot(wave-.5,bands);
      }
      void main(){
        vec2 p=wp.xz; float t=waveTime;
        vec3 eye=cameraPosition-wp;
        float dist=length(eye); eye/=dist;
        float depth=9.-texture2D(depthMap,p/${res}.).r*10.2;
        float range=length(p-cameraPosition.xz);
        depth=mix(depth,5.7,smoothstep(${res*.33},${res*.48},range));
        float pixel=max(length(dFdx(p)),length(dFdy(p)));
        vec3 bands=vec3(.67,.24,.09)*(1.-smoothstep(vec3(.23),vec3(1.7),pixel*vec3(2.4,5.2,12.2)));
        float fine=1.-smoothstep(.06,.48,pixel);
        float wave=ripples(p,t,bands);
        vec2 slope=vec2(ripples(p+vec2(.06,0),t,bands)-wave,ripples(p+vec2(0,.06),t,bands)-wave);
        vec3 normal=normalize(vec3(slope.x*1.45,1.,slope.y*1.15));
        float breakup=n(p*.29+wave*.4)*.64+.36*n(p*.11);
        breakup=mix(.63*n(p*.052+vec2(.032*t,.01*t))+.37*n(p*.017),breakup,.3+.7*fine);
        vec3 deep=mix(vec3(.003,.155,.31),vec3(.003,.45,.48),breakup);
        vec3 sea=mix(vec3(.035,.77,.625),deep,smoothstep(0.,6.,depth+breakup*2.-.54));
        sea*=.78+.4*wave+.19*breakup;
        vec3 refl=vec3(.35,.68,.82);
        if(reflecting){
          vec4 q=refMatrix*vec4(wp,1.);
          vec2 uv=q.xy/q.w*.5+.5+slope*(.13+.2*eye.y);
          float fade=smoothstep(.0,.08,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
          if(q.w>.0)refl=mix(refl,texture2D(reflection,clamp(uv,.001,.999)).rgb,fade);
        }
        float fres=.105+.44*pow(1.-clamp(dot(eye,normal),0.,1.),3.);
        vec3 result=mix(sea,refl,fres);
        float sunDot=max(0.,dot(reflect(-eye,normal),sun));
        float glints=smoothstep(.78,.92,wave+.08*breakup)*smoothstep(.32,.91,dot(normal,normalize(eye+sun)));
        result+=vec3(1.,.92,.71)*(pow(sunDot,270.)*3.*fine+pow(sunDot,33.)*.18+glints*.89*fine);
        float ring=depth+.14*sin(t*1.7+breakup*8.)+.22*(wave-.5);
        float foam=(1.-smoothstep(.04,.27,abs(ring-.12))) * smoothstep(.33,.64,wave+breakup*.19);
        foam+=.38*(1.-smoothstep(.0,.09,abs(ring-.62)))*smoothstep(.32,.68,wave);
        float caustic=pow(1.-abs(n(p*1.8+wave*.65+t*.14)*2.-1.),16.);
        result+=caustic*fine*vec3(.24,.32,.28)*(1.-smoothstep(.25,2.7,depth));
        result=mix(result,vec3(.88,1.,.95),foam);
        result=mix(result,vec3(.48,.765,.86),smoothstep(115.,.84*horizon,dist));
        gl_FragColor=vec4(result,clamp(.24+.68*smoothstep(-.2,2.8,depth)+foam+fres,.25,1.));
        #include <colorspace_fragment>
      }`
  }));
  mesh.name='Tide'; mesh.renderOrder=2; scene.add(mesh);
  const plane=new T.Plane(),clip=new T.Vector4(),q=new T.Vector4();
  let tick=0;
  function update(time,cam,quality){
    mesh.position.set(cam.position.x,0,cam.position.z); scroll(cam.position.x,cam.position.z);u.waveTime.value=time;
    u.reflecting.value=quality!=='eco'&&cam.position.y>.38;
    if(!u.reflecting.value||tick++%3!==0&&Math.hypot(eye.x-cam.position.x,eye.z-cam.position.z)<6)return;
    eye.copy(cam.position); eye.y*=-1;
    cam.getWorldDirection(ahead); ahead.y*=-1;
    mirror.position.copy(eye); mirror.up.set(0,1,0).applyQuaternion(cam.quaternion); mirror.up.y*=-1;
    mirror.lookAt(ahead.add(eye)); mirror.updateMatrixWorld();
    mirror.projectionMatrix.copy(cam.projectionMatrix);
    const m=mirror.projectionMatrix.elements;
    plane.normal.set(0,1,0);plane.constant=0;plane.applyMatrix4(mirror.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    q.set((Math.sign(clip.x)+m[8])/m[0],(Math.sign(clip.y)+m[9])/m[5],-1,(1+m[10])/m[14]);
    clip.multiplyScalar(2/clip.dot(q));
    m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1;m[14]=clip.w;
    matrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    mesh.visible=false;
    renderer.setRenderTarget(rt);renderer.render(scene,mirror);renderer.setRenderTarget(null);
    mesh.visible=true;
  }
  return {refresh,update,setDetail(q){u.horizon.value=q.horizon;tick=0;}};
}

export function waterfall(scene,terrain){
  const sheet=new T.PlaneGeometry(1,1,34,48), p=sheet.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),v=.5-p.getY(i);
    p.setXYZ(i,-19+u*(4.5+v*v*1.15),18.18-18.42*v*v,-27.1+5.6*v+.17*Math.sin(u*19)*v);
  }
  const clock={value:0};
  const sheetMesh=new T.Mesh(sheet,new T.ShaderMaterial({
    uniforms:{time:clock},transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float time;
    ${noise}
    void main(){
      vec2 uv=vec2(v.x,v.y+time*.62);
      float a=n(uv*vec2(31.,3.)), b=n(uv*vec2(109.,16.)), c=n(uv*vec2(10.,.6));
      float ribbon=a*.44+b*.25+c*.42;
      float edge=smoothstep(.0,.13,min(v.x,1.-v.x)+a*.07);
      gl_FragColor=vec4(mix(vec3(.135,.41,.51),vec3(.94,1.,1.),smoothstep(.25,.91,ribbon)),edge*smoothstep(.18,.56,ribbon)*smoothstep(.04,.44,n(vec2(v.x*6.,.2))+.21));
      #include <colorspace_fragment>
    }`
  }));
  sheetMesh.renderOrder=3;scene.add(sheetMesh);
  // A spring feeds the lip of the falls. The water narrows into the woods.
  const stream=new T.PlaneGeometry(1,1,16,30), vtx=stream.attributes.position;
  for(let i=0;i<vtx.count;i++){
    const u=vtx.getX(i),v=vtx.getY(i)+.5;
    const width=4.47-.95*v+.52*Math.sin(5.2*v);
    vtx.setXYZ(i,-19+u*width+.65*Math.sin(4.5*v),18.18+.28*v-.55*Math.pow(v,10),-27.08-6.1*v);
  }
  const creek=new T.Mesh(stream,new T.ShaderMaterial({
    uniforms:{time:clock},transparent:true,side:T.DoubleSide,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float time;
    ${noise}
    void main(){
      float a=n(vec2(v.x*17.,v.y*31.+time*4.3));
      float b=n(vec2(v.x*73.,v.y*53.+time*6.));
      vec3 color=mix(vec3(.03,.32,.38),vec3(.35,.76,.75),a);
      color=mix(color,vec3(1.),smoothstep(.72,.99,.6*a+.4*b)+.26*(1.-smoothstep(.02,.31,v.y)));
      gl_FragColor=vec4(color,smoothstep(.0,.065,min(v.x,1.-v.x))*.93);
      #include <colorspace_fragment>
    }`
  }));scene.add(creek);
  const vertices=[];
  for(let i=0;i<320;i++)vertices.push(Math.random()*2-1,Math.random(),Math.random()*2-1);
  const spray=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(vertices,3)),new T.ShaderMaterial({
    uniforms:{time:clock},transparent:true,depthWrite:false,
    vertexShader:`uniform float time;varying float opacity;
    void main(){float age=fract(position.y+time*.53);
    vec3 loc=vec3(position.x*(2.5+age*2.),.25+age*(2.+1.8*position.z),position.z*1.2+age*2.);
    vec4 p=modelViewMatrix*vec4(loc,1.);gl_Position=projectionMatrix*p;
    gl_PointSize=clamp((590.+580.*age)/-p.z,1.,130.);opacity=(1.-age)*.23;}`,
    fragmentShader:`varying float opacity; void main(){gl_FragColor=vec4(.9,1.,1.,opacity*(1.-smoothstep(.0,.49,distance(gl_PointCoord,vec2(.5)))));}`
  }));
  spray.position.set(-19,0,-21.6);spray.frustumCulled=false;spray.renderOrder=4;scene.add(spray);
  return t=>{clock.value=t;sheetMesh.visible=creek.visible=spray.visible=Math.abs(terrain.height(-19,-27)-18)<1.6;};
}
