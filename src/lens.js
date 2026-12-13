import * as T from 'three';

// Gentle screen-space contact shading, sun haze and a small contrast curve.
// All samples come from this frame, including after a terrain edit.
export function makeLens(renderer,camera,mobile){
  const frame=new T.WebGLRenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1),samples:mobile?0:4,
    colorSpace:T.SRGBColorSpace
  });
  const scene=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const size=new T.Vector2(),light=new T.Vector3(-.84,.72,-1).normalize();
  const screenLight=new T.Vector3();
  const mat=new T.ShaderMaterial({
    uniforms:{image:{value:frame.texture},depth:{value:frame.depthTexture},size:{value:size},light:{value:screenLight},
      near:{value:camera.near},far:{value:camera.far}},
    vertexShader:`varying vec2 coord;void main(){coord=uv; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 coord; uniform sampler2D image,depth;uniform vec2 size;
    uniform vec3 light;uniform float near,far;
    float dist(vec2 uv){return near*far/(far-texture2D(depth,uv).r*(far-near));}
    float closer(float a){return smoothstep(.02,.42,a)*(1.-smoothstep(.88,2.4,a));}
    void main(){
      vec2 uv=coord,px=1./size;
      vec3 base=texture2D(image,uv).rgb;
      float z=dist(uv);
      float ao=0.;
      float phase=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))*3.14159;
      vec2 dir=vec2(cos(phase),sin(phase));
      if(z<122.){
        for(int i=0;i<8;i++){
          float r=(.18+.82*float(i)/7.)*min(.83,z*.14);
          vec2 offset=dir*px*r*size.y*.61/z;
          float a=(z-dist(uv+offset))/r,b=(z-dist(uv-offset))/r;
          ao+=max(closer(a),closer(b))*smoothstep(-.2,.35,a+b+.18*abs(a-b));
          dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
        }
      }
      vec3 c=base*(1.-vec3(.62,.54,.42)*ao*.125);
      vec3 blur=vec3(0.);
      for(int i=0;i<6;i++){
        dir=mat2(.5,.866,-.866,.5)*dir;
        blur+=max(vec3(0.),texture2D(image,uv+dir*px*6.).rgb-.52);
      }
      c+=blur*.023;
      vec2 delta=(uv-light.xy)*vec2(size.x/size.y,1.);
      float glow=exp(-3.9*length(delta))*light.z;
      c+=glow*vec3(1.,.72,.27)*(.15+.48*smoothstep(1.,60.,z));
      c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.08);
      c=(c-.17)*1.055+.17;
      c=max(vec3(.002,.004,.006),c);
      c*=1.-.23*smoothstep(.35,.77,length(uv-.5));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`
  });
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),mat));
  return (world,eco)=>{
    // Reconstruct distance with the same projection that wrote the depth.
    mat.uniforms.near.value=camera.near;
    mat.uniforms.far.value=camera.far;
    if(eco)return renderer.render(world,camera);
    screenLight.copy(light).transformDirection(camera.matrixWorldInverse);
    const strength=T.MathUtils.smoothstep(-screenLight.z,.2,.65);
    screenLight.applyMatrix4(camera.projectionMatrix).multiplyScalar(.5).addScalar(.5);
    screenLight.z=strength;
    renderer.getDrawingBufferSize(size);
    frame.setSize(size.x,size.y);
    renderer.setRenderTarget(frame);renderer.render(world,camera);
    renderer.setRenderTarget(null);renderer.render(scene,screen);
  };
}
