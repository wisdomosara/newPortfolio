// Each instance sweeps one continuous thread through the orbit.
const strands = `#version 300 es
uniform float clock;
uniform float mobile;
uniform vec2 pointer;
uniform float scale;
out vec3 tint;
float random(float seed) {
 vec3 v=fract(vec3(seed)*vec3(.1031,.0973,.11369));
 v+=dot(v,v.yzx+33.33);
 return fract((v.x+v.y)*v.z);
}
void main(){
 float id = float(gl_InstanceID);
 if(gl_VertexID>=257){
  float i=float(gl_VertexID);
  float depth=random(i);
  vec2 dust=vec2(random(i+7468.),random(i+15377.));
  vec2 pt=fract(dust+vec2(clock*.004,clock*.002)*depth)*2.-1.;
  pt+=pointer*.025*depth;
  float twinkle=.5+.5*cos(depth*clock*.9+i);
  tint=vec3(.54,.68,1.)*(.1+.65*twinkle)*pow(depth,6.);
  gl_PointSize=1.+0.85*pow(depth,14.);
  gl_Position=vec4(pt,0.,1.);
  return;
 }
 float a = random(id+10.);
 float b = random(id+1485.);
 float u = random(id+3001.)*2.-1.;
 float t = 6.2831853*float(gl_VertexID)/256.;
 float phase = clock*.3;
 float w = t*3.+phase+.56*sin(t*2.-phase);
 float v = u+.07*cos(w*2.+u*5.-phase*.3)+.025*sin(7.*t+u*7.+phase*.4);
 float spread = pow(b,7.);
 float warp = .13*sin(w+1.8)+.09*sin(2.*t-.3*phase);
 float fold = v*(.29*cos(w+u*1.3)-.08*sin(5.*t+phase)) + warp;
 float z = v*sin(w+u*1.3) + .25*sin(t*3.-phase);
 vec2 p;
 if(mobile>0.){
  // A shallower fold keeps the strands clear of the two-line name.
  p = vec2((1.14+fold*.61)*cos(t),(.53+fold*.42)*sin(t));
  p.y += .12*p.x + .045*sin(2.*t+.7*phase) - .025;
  p += vec2(cos(t),.45*sin(t)) * ((a-.5)*(.008+.45*spread));
 }else{
  p = vec2((.99+fold*.75)*cos(t),(.58+fold)*sin(t));
  p.y += .32*p.x + .11*sin(2.*t+.7*phase);
  p += vec2(cos(t),sin(t)) * ((a-.5)*(.008+.45*spread));
 }
 p += pointer * (.025+.06*z);
 gl_Position=vec4(p,0.,1.);
 float stream = .5+.5*cos(3.*t+u*3.-clock*.9+a*1.85);
 float power = .03+.26*pow(a,8.)+.12*pow(stream,5.);
 power *= (1.-.8*spread) * (1.+.44*z) * scale;
 vec3 blue=vec3(.045,.21,1.);
 vec3 violet=vec3(.61,.072,1.);
 vec3 aqua=vec3(.09,.71,1.);
 vec3 iris = mix(blue,violet,.5+.5*sin(2.*t+u+1.8));
 iris=mix(iris,aqua,pow(.5+.5*sin(3.*t+.8*u+1.),2.));
 tint=iris*power;
}`;
const ink = `#version 300 es
precision highp float;
in vec3 tint;
out vec4 color;
void main(){color=vec4(tint,1.);}`;
const plane = `#version 300 es
out vec2 uv;
void main(){
 uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
 gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
// Combine bright threads with a lower resolution halo.
const glow = `#version 300 es
precision highp float;
in vec2 uv;
uniform sampler2D frame;
out vec4 color;
void main(){
 vec3 c = textureLod(frame,uv,0.).rgb;
 c+=textureLod(frame,uv,2.6).rgb*.78;
 c+=textureLod(frame,uv,5.6).rgb*.71;
 c+=textureLod(frame,uv,7.6).rgb*.65;
 vec2 p = abs(uv*2.-1.);
 c*=.12+.88*smoothstep(.34,.66,length(p*vec2(.45,1.)));
 c*=1.-.94*smoothstep(.56,.89,p.y);
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
 color=vec4(c+vec3(.014,.014,.028)+grain*.025,1.);
}`;
function link(gl, vs, fs) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program));
  return program;
}
function animate(canvas, gl) {
  const silk = link(gl, strands, ink);
  const bloom = link(gl, plane, glow);
  const time = gl.getUniformLocation(silk, "clock");
  const position = gl.getUniformLocation(silk, "pointer");
  const phone = gl.getUniformLocation(silk, "mobile");
  const brightness = gl.getUniformLocation(silk, "scale");
  const texture = gl.createTexture();
  const buffer = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    texture,
    0,
  );
  gl.blendFunc(gl.ONE, gl.ONE);
  const reduce = matchMedia("(prefers-reduced-motion:reduce)");
  let visible = false,
    raf = 0,
    last = 0,
    seconds = 0,
    px = 0,
    py = 0,
    x = 0,
    y = 0,
    count = 1000;
  function render(ms) {
    const delta = Math.min(0.05, (ms - last) / 1000);
    last = ms;
    raf = 0;
    if (!reduce.matches) {
      seconds += delta * 0.66;
      x += (px - x) * delta * 4;
      y += (py - y) * delta * 4;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.enable(gl.BLEND);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(silk);
    gl.uniform1f(time, seconds);
    gl.uniform2f(position, x, y);
    // Vertex IDs 0–256 are reserved for the closed path. Higher IDs are dust.
    gl.drawArrays(gl.POINTS, 257, 5200);
    gl.drawArraysInstanced(gl.LINE_STRIP, 0, 257, count);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.useProgram(bloom);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!reduce.matches) schedule();
  }
  function schedule() {
    if (visible && !document.hidden && !canvas.hidden && !raf)
      raf = requestAnimationFrame(render);
  }
  function size() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || canvas.hidden) return;
    // Limit the fill cost of both passes on high-density screens.
    const dpr = Math.min(2, devicePixelRatio, Math.sqrt(2600000 / (w * h)));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    count = Math.min(1600, Math.round(canvas.height * 1.25));
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA8,
      canvas.width,
      canvas.height,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(silk);
    gl.uniform1f(phone, w <= 700 && h >= w ? 1 : 0);
    gl.uniform1f(brightness, Math.min(canvas.width, canvas.height) / count);
    schedule();
  }
  canvas.parentNode.addEventListener("pointermove", (e) => {
    px = (e.clientX / canvas.clientWidth) * 2 - 1;
    py = 1 - (e.clientY / canvas.clientHeight) * 2;
  });
  canvas.parentNode.addEventListener("pointerleave", () => {
    px = py = 0;
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(canvas);
  new ResizeObserver(size).observe(canvas);
  reduce.addEventListener("change", schedule);
  document.addEventListener("visibilitychange", schedule);
}
const canvas = document.querySelector("canvas");
const gl = canvas.getContext("webgl2", {
  antialias: false,
  alpha: false,
  depth: false,
});
function still() {
  canvas.hidden = true;
  const orbit = new URL("orbit.webp", import.meta.url);
  canvas.parentElement.style.background = `url("${orbit}") center/var(--orbit-size, 100% 100%) no-repeat`;
}
try {
  if (gl) {
    canvas.addEventListener("webglcontextlost", still);
    animate(canvas, gl);
  } else still();
} catch {
  still();
}
