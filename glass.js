// The glass look. One file, used by the site and by kit/make.py for banners.
// Usage: <canvas data-glass></canvas>  (add data-picture="world" to put a picture behind the glass)
const GLASS_SHADER = `precision highp float;
uniform vec2 R,M;            // R = canvas size, M = mouse (0 to 1)
uniform float T,S,N,K,A;     // T = time, S = scroll, N = ribs, K = 0 light / 1 picture, A = picture shape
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
  if(K>0.){vec3 g=picture(q,asp);float lum=dot(g,vec3(.3,.59,.11));g=mix(g,vec3(.05,.3,.75)*lum*1.5+vec3(0.,.02,.06),.62);c=mix(c,g,K);}
  float rib=(.62+.5*smoothstep(0.,.75,f))*(1.-.5*smoothstep(.93,1.,1.-f));
  c=c*rib+vec3(.5,.72,1.)*.05*smoothstep(.93,1.,f)*(c.b+.15);
  if(K>0.)c=mix(c,picture(p,asp),clear);                   // the glass clears around the mouse
  c=c/(1.+c*.35*(1.-clear));c*=smoothstep(-.06,.3,u.y);
  c+=(h(gl_FragCoord.xy+fract(T))-.5)*.022;
  gl_FragColor=vec4(pow(max(c,0.),vec3(mix(.88,1.,clear))),1.);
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
  const u = {}; for (const k of 'RMTSNKA') u[k] = gl.getUniformLocation(prog, k);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([4, 8, 14]));
  let shape = 1.78;
  return {
    picture(img) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      shape = img.width / img.height;
    },
    draw(w, h, o) {
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h); gl.uniform2f(u.R, w, h); gl.uniform2f(u.M, o.mx, o.my);
      gl.uniform1f(u.T, o.t); gl.uniform1f(u.S, o.scroll || 0); gl.uniform1f(u.N, o.ribs); gl.uniform1f(u.K, o.mix || 0); gl.uniform1f(u.A, shape);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
}
// Runs the live glass on a page
const glassCanvas = document.querySelector('canvas[data-glass]');
if (glassCanvas) {
  const glass = makeGlass(glassCanvas), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const pics = {}; let want = 0, mix = 0, mx = .5, my = .5, tx = .5, ty = .5, seen = true, quality = .8, slow = 0, last = 0, queued = false;
  const kick = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
  function frame(now) {
    queued = false; if (!glass) return;
    const box = glassCanvas.getBoundingClientRect();
    if (last && now - last > 30 && now - last < 200) slow++; else slow = Math.max(0, slow - 1);
    if (slow > 25 && quality > .4) { quality *= .8; slow = 0; } last = now; // slow computer: draw fewer pixels
    mx += (tx - mx) * .08; my += (ty - my) * .08; mix = calm ? want : mix + (want - mix) * .07;
    glass.draw(Math.round(box.width * quality), Math.round(box.height * quality), { mx, my, mix, ribs: box.height / (innerWidth < 700 ? 62 : 82), t: calm ? 6 : (Date.now() / 1000) % 3600, scroll: Math.min(1, scrollY / innerHeight) });
    if (seen && !calm) kick();
  }
  const show = name => { if (!name) { want = 0; kick(); return; } const go = () => { glass && glass.picture(pics[name]); want = 1; kick(); if (calm) setTimeout(kick, 60); };
    if (pics[name]) go(); else { const i = new Image(); i.onload = () => { pics[name] = i; go(); }; i.src = (window.GLASS_PICTURES || {})[name]; } };
  addEventListener('pointermove', e => { const b = glassCanvas.getBoundingClientRect(); tx = (e.clientX - b.left) / b.width; ty = 1 - (e.clientY - b.top) / b.height; });
  addEventListener('resize', kick);
  new IntersectionObserver(e => { seen = e[0].isIntersecting; last = 0; if (seen) kick(); }).observe(glassCanvas);
  if (glassCanvas.dataset.picture) show(glassCanvas.dataset.picture);
  document.querySelectorAll('[data-show]').forEach(el => { for (const t of ['pointerenter', 'focus']) el.addEventListener(t, () => show(el.dataset.show)); });
  kick();
}

// Keep scrolling at the bottom of a page to go to the next one, or at the top to go back.
// The pages come from data-next and data-prev on <body>.
{
  const to = document.body.dataset, edge = d => d > 0 ? innerHeight + scrollY >= document.documentElement.scrollHeight - 2 : scrollY <= 0;
  const short = () => document.documentElement.scrollHeight <= innerHeight + 2; // nothing to scroll on this page
  let push = 0, last = 0, rested = true, gone = false, touch = null;
  const go = d => { const url = d > 0 ? to.next : to.prev; if (url && !gone) { gone = true; location.href = url; } };
  let ready = performance.now() + 700; // so one long scroll can't skip through several pages
  addEventListener('pageshow', () => { gone = false; push = 0; last = performance.now(); rested = false; ready = last + 700; });
  addEventListener('wheel', e => {
    if (e.ctrlKey || !e.deltaY) return;
    const now = performance.now(), d = Math.sign(e.deltaY);
    if (now - last > 180) { rested = now > ready && edge(d); push = 0; } // a new scroll has to start at the edge
    last = now;
    if (!rested || !edge(d)) { push = 0; return; }
    if (push * d < 0) push = 0;
    push += e.deltaY * (e.deltaMode ? 30 : 1);
    if (Math.abs(push) > 90) go(d);
  }, { passive: true });
  addEventListener('touchstart', e => { touch = e.touches.length === 1 ? { y: e.touches[0].clientY, top: edge(-1), end: edge(1) } : null; }, { passive: true });
  addEventListener('touchend', e => { if (!touch) return; const d = touch.y - e.changedTouches[0].clientY; if (d > 80 && touch.end) go(1); else if (d < -80 && touch.top && short()) go(-1); }, { passive: true });
  addEventListener('keydown', e => { if (e.repeat || e.target.closest('summary')) return; if (['ArrowDown', 'PageDown'].includes(e.key) && edge(1)) go(1); if (['ArrowUp', 'PageUp'].includes(e.key) && edge(-1)) go(-1); });
}
