// The glass look. One file, used by the site and by kit/make.py for banners.
// Usage: <canvas data-glass></canvas>  (add data-picture="world" to put a picture behind the glass)
const GLASS_SHADER = `precision highp float;
uniform vec2 R,M;            // R = canvas size, M = mouse (0 to 1)
uniform float T,S,N,K,A,L,D; // T = time, S = scroll, N = ribs, K = 0 light / 1 picture, A = picture shape, L = light under the mouse, D = 1 when the picture is a drawing
uniform sampler2D I;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p=p*2.03+17.;a*=.5;}return v;}
// The moving blue light
vec3 light(vec2 p){
  p.x+=.16*(M.x-.5);p.y+=.12*(M.y-.5);float t=T*.13;
  float w=fbm(p*1.25+vec2(t,-t*.6)),c=.56+.3*sin(p.x*1.75+w*3.4+t*1.4)-S*.25,d=p.y-c;
  float a=exp(-d*d*17.),b=exp(-pow(abs(d+.24-.2*w),1.5)*13.),e=smoothstep(0.,.02,d)*exp(-d*11.);
  return vec3(.012,.018,.03)+vec3(.01,.12,.4)*b+vec3(.03,.36,.92)*a*.9+vec3(.62,.85,1.)*e*.85*smoothstep(.25,.8,w+.28*sin(p.x*2.6-t*2.));
}
// A picture, cropped to fill the canvas
vec3 picture(vec2 p,float asp){vec2 v=vec2(p.x/asp,p.y);if(asp>A)v.y=(v.y-.5)*A/asp+.5;else v.x=(v.x-.5)*asp/A+.5;return texture2D(I,clamp(v,0.,1.)).rgb;}
void main(){
  vec2 u=gl_FragCoord.xy/R;float asp=R.x/R.y;vec2 p=vec2(u.x*asp,u.y);
  float x=p.x*N,i=floor(x),f=fract(x),l=f-.5;             // which rib, and where on it
  vec2 q=vec2((i+.5-l*abs(l)*4.37)/N,p.y+.035*cos(l*3.14)); // each rib bends what is behind it
  float clear=K*(1.-smoothstep(.16,.34,length(p-vec2(M.x*asp,M.y))));
  vec3 c=light(q);
  vec2 m=q-vec2(M.x*asp,M.y);c+=vec3(.02,.17,.52)*L*(1.-K)*exp(-dot(m,m)*16.); // the mouse carries a second, softer light
  if(K>0.){vec3 g=picture(mix(q,vec2((i+.5+l*.62)/N,p.y+.01*cos(l*3.14)),D),asp);float lum=dot(g,vec3(.3,.59,.11));vec3 tint=mix(g,vec3(.03,.27,.82)*lum*1.5+vec3(0.,.02,.06),.84);c=mix(c,mix(tint,c*.5+g*1.35*g.b+g*.25,D),K);} // a photo turns blue, a drawing glows on top of the light
  float rib=(.62+.5*smoothstep(0.,.75,f))*(1.-.5*smoothstep(.93,1.,1.-f));
  c=c*rib+vec3(.5,.72,1.)*.05*smoothstep(.93,1.,f)*(c.b+.15);
  if(K>0.)c=mix(c,picture(p,asp)+D*light(p)*.3,clear);                   // the glass clears around the mouse
  c=c/(1.+c*.35*(1.-clear));
  c+=(h(gl_FragCoord.xy+fract(T))-.5)*.022;
  c=pow(max(c,0.),vec3(mix(.88,1.,clear)));
  gl_FragColor=vec4(mix(vec3(.0235,.0314,.0471),c,smoothstep(0.,.34,u.y)),1.); // ends in the page colour, so there is no edge
}`;
function makeGlass(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, GLASS_SHADER]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = {}; for (const k of 'RMTSNKALD') u[k] = gl.getUniformLocation(prog, k);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([4, 8, 14]));
  let shape = 1.78;
  return {
    picture(img) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      shape = (img.videoWidth || img.width) / (img.videoHeight || img.height);
    },
    draw(w, h, o) {
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h); gl.uniform2f(u.R, w, h); gl.uniform2f(u.M, o.mx, o.my);
      gl.uniform1f(u.T, o.t); gl.uniform1f(u.S, o.scroll || 0); gl.uniform1f(u.N, o.ribs); gl.uniform1f(u.K, o.mix || 0); gl.uniform1f(u.A, shape); gl.uniform1f(u.L, o.glow || 0); gl.uniform1f(u.D, o.drawn ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
}
// What can be behind the glass. A video plays, a function draws one frame on a 960 x 540 canvas.
const SCENES = {
  limitless: { video: 'limitless.mp4', still: 'limitless.webp' }, // the actual game being played
  // A robot driving a path by itself on a field of 6 by 6 tiles
  robot: (() => {
    const P = [[420, 330], [510, 205], [680, 205], [770, 320], [680, 385], [570, 300], [480, 385]], n = P.length, trail = [];
    const at = s => { // smooth loop through the points
      const i = Math.floor(s) % n, f = s - Math.floor(s), [a, b, c, d] = [-1, 0, 1, 2].map(k => P[(i + k + n) % n]);
      return [0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f));
    };
    return (x, t) => {
      x.fillStyle = '#03070e'; x.fillRect(0, 0, 960, 540); x.lineWidth = 1.5; x.strokeStyle = '#15396a'; x.beginPath();
      for (let k = 30; k < 960; k += 90) { x.moveTo(k, 0); x.lineTo(k, 540); } for (let k = 0; k < 540; k += 90) { x.moveTo(0, k); x.lineTo(960, k); } x.stroke();
      const s = t * .55 % n; x.lineCap = x.lineJoin = 'round';
      x.setLineDash([3, 13]); x.strokeStyle = '#8cc4ff'; x.lineWidth = 4; x.beginPath(); for (let k = 0; k <= n; k += .05) x.lineTo(...at(k % n)); x.stroke(); x.setLineDash([]);
      for (let k = 0; k < 28; k++) { x.strokeStyle = `rgba(80,165,255,${.5 * (1 - k / 28)})`; x.lineWidth = 20; x.beginPath(); x.moveTo(...at((s - k * .06 + n) % n)); x.lineTo(...at((s - k * .06 - .06 + n) % n)); x.stroke(); }
      const a = at(s), b = at((s + .03) % n); x.save(); x.translate(...a); x.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
      const g = x.createRadialGradient(20, 0, 0, 20, 0, 170); g.addColorStop(0, 'rgba(120,190,255,.55)'); g.addColorStop(1, 'rgba(120,190,255,0)'); x.fillStyle = g; x.beginPath(); x.moveTo(20, 0); x.arc(20, 0, 170, -.42, .42); x.fill();
      x.fillStyle = '#a9d2ff'; x.beginPath(); x.roundRect(-34, -30, 68, 60, 9); x.fill(); x.fillStyle = '#0a1626'; for (const [u, v] of [[-30, -37], [9, -37], [-30, 25], [9, 25]]) x.fillRect(u, v, 22, 12); x.fillStyle = '#2f8cf0'; x.fillRect(15, -10, 10, 20); x.restore();
    };
  })(),
  // A pen drawing one long line
  plotter: (() => {
    const shapes = [[5, 3, 0], [7, 4, .6], [3, 2, .25]], paper = document.createElement('canvas'); paper.width = 960; paper.height = 540; const ink = paper.getContext('2d'); let done = 0, which = -1;
    const at = (k, [a, b, c]) => { const w = k * Math.PI * 2, r = 1 - .16 * Math.cos(w * a * 2); return [480 + 330 * r * Math.sin(a * w + c), 280 + 175 * r * Math.sin(b * w)]; };
    return (x, t) => {
      const T = 17, i = Math.floor(t / T) % shapes.length, f = t % T, k = Math.min(1, f / 13), e = k * k * (3 - 2 * k);
      if (which !== i || e < done) { which = i; done = 0; ink.fillStyle = '#03070e'; ink.fillRect(0, 0, 960, 540); }
      if (e > done) { // only the new bit of line gets drawn
        ink.lineCap = ink.lineJoin = 'round';
        for (const [w, c] of [[11, 'rgba(47,140,240,.16)'], [5, '#cfe6ff']]) { ink.lineWidth = w; ink.strokeStyle = c; ink.beginPath(); const from = Math.max(0, done - .0008); for (let j = from; j < e; j += .0008) ink.lineTo(...at(j, shapes[i])); ink.lineTo(...at(e, shapes[i])); ink.stroke(); }
        done = e;
      }
      x.globalAlpha = 1; x.fillStyle = '#03070e'; x.fillRect(0, 0, 960, 540); x.globalAlpha = Math.min(1, (T - f) / 1.4); x.drawImage(paper, 0, 0);
      if (k < 1) { const [px, py] = at(e, shapes[i]); x.strokeStyle = 'rgba(111,180,255,.5)'; x.lineWidth = 2; x.beginPath(); x.moveTo(px, 0); x.lineTo(px, 540); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(px, py, 9, 0, 7); x.fill(); }
      x.globalAlpha = 1;
    };
  })()
};
// Runs the live glass on a page. <canvas data-picture="robot"> starts with that scene, [data-show] links switch to theirs
const glassCanvas = document.querySelector('canvas[data-glass]');
if (glassCanvas) {
  const glass = makeGlass(glassCanvas), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const made = {}; let now = null, want = null, mix = 0, mx = .5, my = .5, tx = .5, ty = .5, glow = 0, moved = -1e9, seen = true, quality = .8, slow = 0, last = 0, queued = false;
  const kick = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  const paint = document.createElement('canvas'); paint.width = 960; paint.height = 540;
  function load(name) { // gets a scene ready
    if (!name || made[name]) return made[name]; const s = SCENES[name], o = made[name] = { ready: false };
    const image = src => { const i = new Image(); i.onload = () => { o.source = i; o.still = o.ready = true; kick(); }; i.src = src; };
    if (typeof s === 'function') { o.ready = true; o.draw = s; }
    else if (calm) image(s.still);
    else { const v = o.video = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'auto' }); v.onplaying = () => { o.source = v; o.ready = true; kick(); }; v.onerror = () => image(s.still); v.src = s.video; v.play().catch(() => image(s.still)); }
    return o;
  }
  function frame(ms) {
    queued = false; if (!glass) return;
    if (last && ms - last < 7) return kick(); // 120 frames a second is plenty, even on a 240 Hz screen
    const box = glassCanvas.getBoundingClientRect(), gap = last ? ms - last : 16, dt = Math.min(.05, Math.max(0, gap / 1000)), ease = r => 1 - Math.exp(-dt * r);
    if (last && gap > 30 && gap < 200) slow++; else slow = Math.max(0, slow - 1);
    if (slow > 25 && quality > .4) { quality *= .8; slow = 0; } last = ms; // slow computer: draw fewer pixels
    mx += (tx - mx) * ease(5.5); my += (ty - my) * ease(5.5);
    const o = load(now), next = load(want), t = calm ? 9 : Date.now() / 1000 % 3600;
    if (now !== want && (mix < .03 || !now)) { if (!want || next.ready) { now = want; mix = 0; if (made[now]?.still) glass.picture(made[now].source); } }
    const goal = now && now === want && made[now].ready ? (glassCanvas.dataset.picture ? 1 : .9) : 0; mix = calm ? goal : mix + (goal - mix) * ease(goal ? 4.5 : 9); if (mix < .002) mix = 0;
    if (o && o.ready && mix + goal > 0) { if (o.draw) { o.from ??= t; o.draw(paint.getContext('2d'), t - o.from + 5); glass.picture(paint); } else if (o.video && o.source === o.video && o.video.readyState > 1) glass.picture(o.video); }
    glow += ((ms - moved < 2600 ? 1 : 0) - glow) * ease(1.8);
    glass.draw(Math.max(1, Math.round(box.width * quality)), Math.max(1, Math.round(box.height * quality)), { mx, my, mix, glow: calm ? 0 : glow, drawn: !!(o && o.draw), ribs: box.height / box.width * Math.round(box.width / (innerWidth < 700 ? 62 : 82)), t, scroll: Math.min(1, scrollY / innerHeight) });
    if (seen && !calm) kick();
  }
  const show = name => { want = name || null; load(want); if (calm) { mix = 0; } kick(); if (calm) setTimeout(kick, 60); };
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const b = glassCanvas.getBoundingClientRect(); tx = (e.clientX - b.left) / b.width; ty = 1 - (e.clientY - b.top) / b.height; moved = performance.now(); if (calm) kick(); }, { passive: true });
  addEventListener('resize', kick);
  new IntersectionObserver(e => { seen = e[0].isIntersecting; last = 0; for (const k in made) if (made[k].video) seen ? made[k].video.play().catch(() => {}) : made[k].video.pause(); if (seen) kick(); }).observe(glassCanvas);
  document.querySelectorAll('[data-show]').forEach(el => { for (const t of ['pointerenter', 'focus']) el.addEventListener(t, () => show(el.dataset.show)); });
  if (matchMedia('(hover:hover)').matches && document.querySelector('[data-show=limitless]')) addEventListener('load', () => setTimeout(() => load('limitless'), 400)); // ready before you point at it
  if (glassCanvas.dataset.picture) { show(glassCanvas.dataset.picture); if (typeof SCENES[want] === 'function') { now = want; mix = 1; } }
  frame(performance.now()); // the first frame is there before the page shows
}
