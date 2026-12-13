// Synthesized surf, breeze, distant calls and footsteps. All sources stay local.
export function ambience() {
  let ctx,volume,buffer,enabled=false,stepDistance=0;
  function noise(hz,gain,duration) {
    const n=ctx.createBufferSource(),tone=ctx.createBiquadFilter(),v=ctx.createGain();
    n.buffer=buffer; n.loop=true; tone.frequency.value=hz;
    n.connect(tone).connect(v).connect(volume); v.gain.value=gain;
    n.start(0,Math.random()*2);
    if(duration){v.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+duration);n.stop(ctx.currentTime+duration);}
    return v;
  }
  function call(){
    if(!enabled||document.hidden)return;
    const base=1170+Math.random()*740;
    for(let i=0;i<3;i++){
      const n=ctx.createOscillator(),v=ctx.createGain(),t=ctx.currentTime+i*.19;
      n.connect(v).connect(volume);n.frequency.setValueAtTime(base,t);
      n.frequency.exponentialRampToValueAtTime(base*(1.46-i*.15),t+.063);
      n.frequency.exponentialRampToValueAtTime(base*.92,t+.15);
      v.gain.setValueAtTime(0,t);v.gain.linearRampToValueAtTime(.015,t+.04);v.gain.exponentialRampToValueAtTime(.0001,t+.17);n.start(t);n.stop(t+.18);
    }
  }
  function toggle() {
    if(!ctx){
      ctx=new AudioContext();volume=ctx.createGain();volume.gain.value=0;volume.connect(ctx.destination);
      buffer=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate);
      const data=buffer.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      noise(260,.16);
      const surf=noise(1170,.085),swell=ctx.createOscillator(),gain=ctx.createGain();
      gain.gain.value=.052;swell.frequency.value=.146;swell.connect(gain).connect(surf.gain);swell.start();
      setInterval(call,8100);setTimeout(call,860);
      document.addEventListener('visibilitychange',()=>document.hidden?ctx.suspend():enabled&&ctx.resume());
    }
    enabled=!enabled;
    if(enabled)ctx.resume();
    volume.gain.setTargetAtTime(enabled?.62:0,ctx.currentTime,.11);
    return enabled;
  }
  function step(distance,wet){
    if(enabled&&(stepDistance+=distance)>.999){noise(wet?1800:520,.23,.22);stepDistance=0;}
  }
  return {toggle,step};
}
