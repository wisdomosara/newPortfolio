// A single sweep along the six curves in the WO mark. The fourth coordinate
// controls the width of the stroke. The two crossings pass over and under.
const path = [
  [
    [3, 7, 2, 0.62],
    [3.66, 24.33, 5, 1.1],
    [7, 33, 4, 1.28],
    [13, 33, 4, 1.13],
  ],
  [
    [13, 33, 4, 1.13],
    [27, 33, 4, 0.95],
    [23, 7, -5, 0.55],
    [18, 7, -5, 0.66],
  ],
  [
    [18, 7, -5, 0.66],
    [12, 7, -5, 0.8],
    [14, 33, -2, 1.45],
    [27, 33, 1, 1.25],
  ],
  [
    [27, 33, 1, 1.25],
    [40, 33, 4, 1.05],
    [38, 7, 4, 0.66],
    [53, 7, 4, 0.7],
  ],
  [
    [53, 7, 4, 0.7],
    [71, 7, 4, 0.8],
    [65, 33, 3, 1.6],
    [49, 33, 1, 1.35],
  ],
  [
    [49, 33, 1, 1.35],
    [37, 33, -0.5, 1.2],
    [35, 11, -7, 0.7],
    [36, 6, -7, 0.48],
  ],
];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const unit = (a) => scale(a, 1 / Math.hypot(...a));
const cross = ([a, b, c], [d, e, f]) => [
  b * f - c * e,
  c * d - a * f,
  a * e - b * d,
];

const pi = Math.PI;
function cubic(t) {
  const i = Math.min(5, Math.floor(t)),
    u = t - i,
    v = 1 - u;
  const [a, b, c, d] = path[i];
  const [x, y, z, r] = a.map(
    (value, n) =>
      value * v * v * v +
      b[n] * 3 * v * v * u +
      c[n] * 3 * v * u * u +
      d[n] * u * u * u,
  );
  return { p: [x - 34, 20 - y, z], r: r * 3.35 };
}
// Round the handle joins before computing the moving cross sections.
// Otherwise tiny changes in curvature introduce breaks in the reflections.
function point(t) {
  let total = 0,
    r = 0,
    p = [0, 0, 0];
  for (let i = -16; i <= 16; i++) {
    const d = i / 16;
    const weight = Math.pow(1 - d * d, 3);
    const sample = cubic(t + d * Math.min(0.23, t, 6 - t));
    p = add(p, scale(sample.p, weight));
    r += sample.r * weight;
    total += weight;
  }
  return { p: scale(p, 1 / total), r: r / total };
}

// Project the final loop onto the same plane as the project photograph.
const loop = Array.from(
  { length: 49 },
  (_, i) => point(3.44 + (2.04 * i) / 48).p,
);
function rotation(pitch, yaw, roll) {
  const [a, b, c] = [pitch, yaw, roll].map(Math.cos);
  const [u, v, w] = [pitch, yaw, roll].map(Math.sin);
  return [
    c * b - w * u * v,
    w * b + c * u * v,
    -a * v,
    -w * a,
    c * a,
    u,
    c * v + w * u * b,
    w * v - c * u * b,
    a * b,
  ];
}
function aperture(m, x, y, z, span, ratio) {
  const vertices = loop.map(([i, j, k]) => {
    i -= x;
    j -= y;
    k -= z;
    const distance = 1.2 * span - (m[2] * i + m[5] * j + m[8] * k);
    const px = 50 + (120 * (m[0] * i + m[3] * j + m[6] * k)) / distance / ratio;
    const py = 50 - (120 * (m[1] * i + m[4] * j + m[7] * k)) / distance;
    return px.toFixed(3) + "% " + py.toFixed(3) + "%";
  });
  return "polygon(" + vertices.join(",") + ")";
}
function sweep() {
  const steps = 480,
    sides = 80,
    caps = 12;
  const rows = [],
    count = (steps + caps * 2 + 1) * sides;
  const data = new Float32Array(count * 9),
    indices = new Uint16Array((count - sides) * 6);
  const spine = Array.from({ length: steps + 1 }, (_, i) =>
    point((i * 6) / steps),
  );
  let length = 0;
  for (let i = -caps; i <= steps + caps; i++) {
    const k = Math.min(steps, Math.max(0, i)),
      t = (k * 6) / steps;
    const { p, r } = spine[k];
    const along = unit(
      sub(spine[Math.min(steps, k + 1)].p, spine[Math.max(0, k - 1)].p),
    );
    const side = unit(cross([0, 0, 1], along)),
      front = cross(along, side);
    const twist = 0.75 * Math.sin(t * 2.94 - 0.35) + 0.26 * Math.cos(t * 4.1);
    const wide = add(
      scale(side, Math.cos(twist)),
      scale(front, Math.sin(twist)),
    );
    const thin = cross(along, wide);
    const angle = ((i - k) * pi) / 2 / caps;
    const center = add(p, scale(along, Math.sin(angle) * r * 0.83));
    if (i > -caps) length += Math.hypot(...sub(center, rows.at(-1).center));
    const row = [];
    for (let j = 0; j < sides; j++) {
      const a = (j * pi * 2) / sides;
      // Bulged front, narrow rolled edge, with a slight crease along the spine.
      const x = Math.cos(a),
        y = Math.sin(a);
      const profile = add(
        scale(wide, x * (1 + 0.1 * y * y)),
        scale(thin, 0.59 * y * (1 + 0.28 * x * x) + 0.06 * x * x),
      );
      row.push(
        add(center, scale(profile, r * Math.max(0.0001, Math.cos(angle)))),
      );
    }
    rows.push({ center, row, r, length });
  }
  for (let i = 0; i < rows.length; i++) {
    const { row, length } = rows[i];
    // Approximate the light blocked by neighbouring bends. Bake this once
    // instead of sampling the rest of the sculpture for every pixel on scroll.
    const occluders = rows.filter(
      (a, j) =>
        j % 7 === 0 &&
        Math.abs(a.length - length) > 8 &&
        Math.hypot(...sub(a.center, rows[i].center)) < 22,
    );
    for (let j = 0; j < sides; j++) {
      const p = row[j];
      const tangent = sub(
        rows[Math.min(i + 1, rows.length - 1)].row[j],
        rows[Math.max(0, i - 1)].row[j],
      );
      const radial = sub(row[(j + 1) % sides], row[(j + sides - 1) % sides]);
      const normal = unit(cross(radial, tangent));
      let shade = 0;
      for (const o of occluders) {
        const x = o.center[0] - p[0],
          y = o.center[1] - p[1],
          z = o.center[2] - p[2];
        const d = x * x + y * y + z * z;
        shade +=
          (Math.max(0, x * normal[0] + y * normal[1] + z * normal[2]) * o.r) /
          (d * Math.sqrt(d) + 1);
      }
      const a = i * sides + j,
        b = i * sides + ((j + 1) % sides);
      data.set(p, a * 9);
      data.set(normal, a * 9 + 3);
      data[a * 9 + 6] = length / rows.at(-1).length;
      data[a * 9 + 7] = Math.cos((j * 2 * pi) / sides);
      data[a * 9 + 8] = Math.exp(-1.15 * shade);
      if (i < rows.length - 1)
        indices.set([a, b, a + sides, b, b + sides, a + sides], a * 6);
    }
  }
  return { data, indices };
}

const vert = `#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 surface;
uniform mat3 rotation;
uniform vec3 target;
uniform vec3 lens;
out vec3 position, N, metal;
void main(){
 position=rotation*(point-target)-vec3(0,0,lens.z);
 N=rotation*normal;
 metal=surface;
 gl_Position=vec4(position.xy*lens.xy,-position.z*1.001-0.4,-position.z);
}`;
const frag = `#version 300 es
precision highp float;
in vec3 position, N, metal;
uniform float gold, light, opening;
out vec4 colour;
float panel(float x,float w,float soft){
 return 1.-smoothstep(w-soft,w+soft,abs(x));
}
float grain(vec2 p){
 return fract(52.982 * fract(dot(p, vec2(.06711056,.00583715))));
}
vec3 studio(vec3 r){
 // Strip lights and black flags in a curved cyclorama.
 float a=light;
 r.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*r.xz;
 float y=r.y+0.15*r.x-0.12*r.z;
 float x=r.x*.8+r.z*.6;
 float z=r.z*.8-r.x*.6;
 float sky=smoothstep(-.21,.65,y);
 vec3 tone=mix(vec3(.025,.027,.039),vec3(.72,.77,.86),sky);
 tone+=vec3(.98,.96,.91)*smoothstep(.18,.96,-y);
 tone+=vec3(.22,.21,.2)*panel(y+.50,.17,.18);
 tone*=1.-.94*panel(x-.06,.38,.087)*smoothstep(.05,.4,z);
 tone*=1.-.98*panel(y+.19*x+.18,.15,.026)*smoothstep(-.2,.4,-z);
 tone*=1.-.95*panel(x-.78,.094,.028);
 tone+=vec3(.93,.90,.84)*panel(y-.67,.165,.056)*smoothstep(-.65,.1,-z);
 tone+=vec3(.92,1.,1.18)*panel(x+.77,.145,.03)*smoothstep(-.5,.9,y);
 tone+=vec3(1.3)*panel(x-.47,.036,.012)*smoothstep(-.55,.1,z);
 tone+=vec3(.85,.91,1.)*panel(y+.095,.029,.009)*smoothstep(.3,.65,-x);
 tone+=vec3(1.12,1.06,1.)*panel(y+.72+.05*z,.026,.017);
 tone+=vec3(.4,.49,.62)*panel(y+.315-.1*x,.033,.036)*smoothstep(-.2,.4,z);
 return tone;
}
void main(){
 vec3 n=normalize(N);
 float bevel=abs(metal.y);
 float line=abs(bevel-.835);
 float polish=1.-smoothstep(.003,.025,fwidth(bevel));
 float bevelDetail=(panel(line,.015,.004)-panel(line,.007,.003))*polish;
 vec3 across=normalize(cross(n,dFdx(position)*dFdy(bevel)-dFdy(position)*dFdx(bevel))+1e-8);
 n=normalize(n+across*.24*bevelDetail*sign(bevel-.835));
 vec3 v=normalize(-position);
 vec3 r=reflect(-v,n);
 float edge=1.-max(0.,dot(n,v));
 // Hand polished surfaces introduce slight waviness in the long reflections.
 r=normalize(r+0.009*sin(position*1.6+position.yzx*.33)+position*.002);
 vec3 col=studio(r);
 col*=1.-.54*panel(line,.008,.004)*polish;
 col=col/(1.+.39*max(vec3(0.),col-.86));

 col*=mix(.11,1.,metal.z);
 float rim=pow(edge,4.);
 col=mix(col,vec3(1.,.99,.95),rim*.48);
 float streak=panel(r.x+.27*r.y+light*.9,.08,.085)*smoothstep(.35,.84,r.z);
 col+=vec3(.65,.73,.86)*streak;
 float glint=pow(max(0.,dot(r,normalize(vec3(-.54,.7,.36)))),170.);
 col+=vec3(2.)*glint;
 float g=smoothstep(.0,1.,gold);
 vec3 bronze=vec3(1.09,.76,.39)*col.r+vec3(.13,.017,.002)+vec3(.0,.24,.54)*smoothstep(.92,1.4,col.r);
 col=mix(col,bronze,g);
 // A travelling light catches the rolled edge before the wider softboxes rise.
 float travel=metal.x-(opening*1.35-.09);
 float strike=panel(travel,.065,.095);
 float softbox=smoothstep(.08,.67,opening);
 float ellipse=pow(clamp(abs(r.y),0.,1.),8.);
 float reflection=smoothstep(.33,.84,ellipse)*.4 + .06;
 col*=mix(reflection+rim*.6+strike*1.25,1.,softbox);
 col+=vec3(.86,.91,1.)*strike*panel(bevel-.83,.009,.042)*.7;
 col+=(grain(gl_FragCoord.xy)-.5)*.038;
 float brush=grain(vec2(floor(metal.y*230.),floor(metal.x*20.)));
 col+=(brush-.5)*.047*polish;
 colour=vec4(col,1.);
}`;

export function sculpture(canvas) {
  const gl = canvas.getContext("webgl2", {
    antialias: true,
    alpha: true,
    powerPreference: "low-power",
  });
  if (!gl) return;
  const program = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vert],
    [gl.FRAGMENT_SHADER, frag],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(program));
  const { data, indices } = sweep();
  for (const [target, buffer] of [
    [gl.ARRAY_BUFFER, data],
    [gl.ELEMENT_ARRAY_BUFFER, indices],
  ]) {
    gl.bindBuffer(target, gl.createBuffer());
    gl.bufferData(target, buffer, gl.STATIC_DRAW);
  }
  for (let i = 0; i < 3; i++) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12);
  }
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  const loc = (name) => gl.getUniformLocation(program, name);
  const matrix = loc("rotation"),
    target = loc("target"),
    lens = loc("lens"),
    gold = loc("gold"),
    light = loc("light"),
    opening = loc("opening");
  return ({ pitch, yaw, roll, x, y, z, span, tint, key, reveal }, portal) => {
    const m = rotation(pitch, yaw, roll);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix3fv(matrix, false, m);
    gl.uniform3f(target, x, y, z);
    gl.uniform3f(lens, (2.4 * canvas.height) / canvas.width, 2.4, 1.2 * span);
    gl.uniform1f(opening, reveal);
    gl.uniform1f(gold, tint);
    gl.uniform1f(light, key);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    return portal
      ? aperture(m, x, y, z, span, canvas.width / canvas.height)
      : "none";
  };
}
