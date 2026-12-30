// Carte (WebGL2) : vue du dessus par défaut, ou relief en 3D avec caméra libre. Tout est dessiné par la carte graphique.
// Sans WebGL2, le même relief est dessiné à plat, vu du dessus.
function View3D(cv) {
  const { X0, Y0, CELL, NX, NY, SEA } = TER, R = Terrain.make(), F = Math.PI, SPAN = Math.hypot(NX, NY) * CELL;
  const cam = { x: 450, y: -150, z: 0, d: 9000, yaw: 0, tilt: 62 * F / 180, ex: 2, under: false, lock: true }; /* lock : vue du dessus, sans relief */ let W = 1, H = 1, f = 1, gl = null, G = null, flat = null, own = null, cs = [];
  const hgt = (x, y) => R.height(x, y) * cam.ex, inside = (x, y) => x > X0 && y > Y0 && x < X0 + (NX - 1) * CELL && y < Y0 + (NY - 1) * CELL;
  const aim = () => {
    const c = Math.cos(cam.tilt), s = Math.sin(cam.tilt), a = Math.sin(cam.yaw), b = Math.cos(cam.yaw), e = [cam.x + cam.d * c * a, cam.y + cam.d * c * b, cam.z + cam.d * s];
    cs = [[b, -a, 0], [-s * a, -s * b, c], [-c * a, -c * b, -s], e];
  };
  // point du monde → [x écran, y écran, profondeur]
  const project = (x, y, z) => { const [r, u, v, e] = cs, X = x - e[0], Y = y - e[1], Z = z * cam.ex - e[2], w = X * v[0] + Y * v[1] + Z * v[2]; return w < 5 ? null : [W / 2 + f * (X * r[0] + Y * r[1]) / w, H / 2 - f * (X * u[0] + Y * u[1] + Z * u[2]) / w, w]; };
  const ray = (px, py) => { const [r, u, v] = cs, a = (px - W / 2) / f, b = (H / 2 - py) / f, d = [0, 1, 2].map(k => v[k] + r[k] * a + u[k] * b), n = Math.hypot(...d); return d.map(q => q / n); };
  // point du sol visé par un pixel : dans le plan (pour glisser) ou sur le relief (pour toucher)
  const plane = (px, py, z = cam.z) => { const d = ray(px, py), e = cs[3], t = (z - e[2]) / d[2]; return t > 0 && t < SPAN * 3 ? [e[0] + d[0] * t, e[1] + d[1] * t] : null; };
  const pick = (px, py) => { const d = ray(px, py), e = cs[3]; let p = 0; for (let t = 5; t < SPAN * 2.5; t += Math.max(6, t * .006)) { const x = e[0] + d[0] * t, y = e[1] + d[1] * t; if (inside(x, y) && (e[2] + d[2] * t - hgt(x, y)) * (cam.tilt > 0 ? 1 : -1) < 0) { for (let k = 0; k < 8; k++) { const m = (p + t) / 2; (e[2] + d[2] * m - hgt(e[0] + d[0] * m, e[1] + d[1] * m)) * (cam.tilt > 0 ? 1 : -1) < 0 ? t = m : p = m; } return [e[0] + d[0] * t, e[1] + d[1] * t]; } p = t; } return null; };
  // un point est-il caché derrière une montagne ?
  const hidden = (x, y, z) => { const e = cs[3], z0 = z * cam.ex + 6, dx = e[0] - x, dy = e[1] - y, dz = e[2] - z0, n = Math.hypot(dx, dy, dz); for (let t = 26; t < n * .97; t *= 1.28) { const q = t / n, X = x + dx * q, Y = y + dy * q, Z = z0 + dz * q; if (Z > 490 * cam.ex) return false; if (inside(X, Y) && hgt(X, Y) > Z + 4) return true; } return false; };
  function limit() {
    cam.x = Math.max(X0, Math.min(X0 + NX * CELL, cam.x)); cam.y = Math.max(Y0, Math.min(Y0 + NY * CELL, cam.y)); cam.d = Math.max(90, Math.min(17000, cam.d)); cam.yaw = Math.atan2(Math.sin(cam.yaw), Math.cos(cam.yaw));
    if (cam.lock) { cam.tilt = F / 2; cam.ex = 0; cam.under = false; }
    cam.tilt = Math.max(cam.under ? -80 * F / 180 : 6 * F / 180, Math.min(F / 2, cam.tilt)); aim();
    if (!cam.under) for (let k = 0; k < 60 && cam.tilt < F / 2; k++) { const e = cs[3]; if (!inside(e[0], e[1]) || e[2] > hgt(e[0], e[1]) + 12) break; cam.tilt += .025; aim(); } // la caméra ne passe jamais sous le sol, sauf en vue souterraine
  }
  const follow = () => { const g = cam.focus !== undefined ? cam.focus * cam.ex : inside(cam.x, cam.y) ? hgt(cam.x, cam.y) : SEA * cam.ex, d = g - cam.z; if (Math.abs(d) < .5) { cam.z = g; return false; } cam.z += d * .25; return true; };

  const VS = `#version 300 es
precision highp float;precision highp sampler2D;uniform sampler2D uH;uniform vec3 uR,uU,uV,uE;uniform vec4 uP;uniform float uX;out vec2 vG;out float vZ;out float vD;
void main(){ivec2 g=ivec2(gl_VertexID%${NX},gl_VertexID/${NX});float h=texelFetch(uH,g,0).r;vec3 p=vec3(${X0}.+float(g.x)*${CELL}.,${Y0}.+float(g.y)*${CELL}.,h*uX)-uE;float w=dot(p,uV);vG=vec2(g);vZ=h;vD=w;gl_Position=vec4(uP.x*dot(p,uR),uP.y*dot(p,uU),w*uP.z+uP.w,w);}`;
  // Dessin façon carte illustrée : à chaque pixel, un relief fin (dunes, rochers, collines) et une texture propre au biome. Décoratif entre les points connus.
  const KINDB = [0, 1, 0, 3, 1, 1, 2, 2, 2, 4, 5, 6, 7, 3, 0, 1, 3, 1, 3, 3, 2]; // 0 herbe, 1 forêt, 2 dunes, 3 roche, 4 jungle, 5 bambous, 6 titans, 7 marais
  const FS = `#version 300 es
precision highp float;precision highp sampler2D;in vec2 vG;in float vZ;in float vD;out vec4 o;uniform sampler2D uN,uB,uT;uniform vec3 uC[24];uniform float uK[24];uniform float uS,uA,uSel,uBor,uOwn,uDark;
float h2(vec2 p){p=fract(p*vec2(.1031,.11369));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float rg(vec2 p){float s=0.,a=.55;for(int k=0;k<4;k++){float q=1.-abs(2.*ns(p)-1.);s+=a*q*q;p=p*2.07+17.3;a*=.48;}return s;}
float line(float v,float w){float d=fwidth(v);return (1.-smoothstep(w*.5,w*.5+1.,abs(fract(v-.5)-.5)/max(d,1e-5)))*(1.-smoothstep(.18,.42,d));}
// relief fin, en mètres, selon le biome
float dh(vec2 m,int t,float px){
 if(t==2){float q=dot(m,vec2(.42,.9))+ns(m/310.)*420.+ns(m/95.)*60.,f=fract(q/165.),a=f<.72?f/.72:(1.-f)/.28,r=fract(q/31.+ns(m/60.)),b=r<.7?r/.7:(1.-r)/.3;return a*a*(3.-2.*a)*17.*(.35+ns(m/420.+9.))+b*2.2*(1.-smoothstep(4.,9.,px));}
 if(t==3){float r=rg(m/330.)*58.,u=r/13.,f=fract(u);return (floor(u)+smoothstep(.62,.95,f))*13.+rg(m/70.)*6.;}
 if(t==7)return rg(m/210.)*9.;
 return rg(m/(t==0?290.:240.))*(t==0?24.:30.);}
// couronnes d'arbres vues du dessus : x = éclairage, y = présence
vec2 trees(vec2 m,float z,float den){vec2 p=m/z,i=floor(p);float best=9.;vec2 bo=vec2(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y),r=vec2(h2(c),h2(c+41.7));if(ns(c*z/260.+3.)*.8+h2(c+7.1)*.2>den)continue;vec2 q=p-(c+.2+r*.6);float d=length(q)/(.44+.22*r.x);if(d<best){best=d;bo=q/(.5);}}
 return vec2(dot(bo,vec2(-.62,-.68)),1.-smoothstep(.86,1.02,best));}
void main(){vec2 t=(vG+.5)/vec2(${NX}.,${NY}.),m=vG*${CELL}.;vec4 n=texture(uN,t),b=texture(uB,t);int id=int(texelFetch(uB,ivec2(vG+.5),0).r*255.+.5),ty=id>20?0:int(uK[id]+.5);
float px=max(length(dFdx(m)),length(dFdy(m))),land=b.a,near=1.-smoothstep(3.,9.,px),e=max(px*1.2,5.);
vec2 g=(n.rg*2.-1.)*4.;float h0=dh(m,ty,px);vec2 gd=vec2(dh(m+vec2(e,0),ty,px)-h0,dh(m+vec2(0,e),ty,px)-h0)/e;
vec2 s=g*1.35*uS*.5+gd*1.9;vec3 N=normalize(vec3(-s,1.));float steep=1.-N.z,gs=1.-normalize(vec3(-g*uS*.7,1.)).z;
vec3 c=uC[id>20?21:id],c0=c;float gr=ns(m*.045)*.5+ns(m*.17)*.3+ns(m*.6)*.2*near,pat=ns(m/210.+5.);
c=mix(c,c*1.16+.03,smoothstep(40.,330.,vZ));c*=.88+.22*gr;c=mix(c,c*vec3(1.1,1.05,.86),smoothstep(.45,.8,pat)*.55);
vec3 rock=mix(vec3(.63,.58,.52),c0*.85,ty==3?.6:.4);float rk=smoothstep(.2,.5,steep+(gr-.5)*.16)*(ty==2?.45:.85);c=mix(c,rock*(.82+.34*ns(vec2(dot(m,vec2(.03)),(vZ+h0)*.35))),rk);
float sun=max(0.,dot(N,normalize(vec3(-.55,-.6,.62)))),sh=n.b,ao=n.a;c*=.52+.86*sun*mix(.6,1.,sh);c*=mix(.76,1.13,ao);
float ink=0.;
if(ty==1||ty==4||ty==5||ty==6){float z=ty==6?104.:ty==5?34.:ty==4?58.:50.,den=ty==4?.62:ty==6?.66:ty==5?.58:.5,vis=1.-smoothstep(z*.2,z*.42,px);if(vis>0.){vec2 a=trees(m,z,den),q=trees(m+vec2(-.62,-.68)*z*.2,z,den);float on=a.y*(1.-rk*.9)*vis,sd=q.y*(1.-a.y)*(1.-rk)*vis;vec3 tc=ty==4?mix(c0,vec3(.45,.16,.14),.35):ty==5?mix(c0,vec3(.86,.42,.3),.4):c0*vec3(.72,.86,.7);c*=1.-sd*.42;c=mix(c,tc*(.78+.62*clamp(a.x+.35,0.,1.)),on*.92);}else c*=.93;}
if(ty==0){vec2 a=trees(m+31.,92.,.27);c*=1.-trees(m+31.+vec2(-15.,-16.),92.,.27).y*(1.-a.y)*.3*near;c=mix(c,c0*vec3(.66,.84,.6)*(.8+.5*clamp(a.x+.35,0.,1.)),a.y*(1.-rk)*.85*near);}
if(ty==7){float w=ns(m/150.)*.6+ns(m/52.)*.4,p=smoothstep(.55,.6,w)*(1.-rk);c=mix(c,vec3(.20,.31,.27)*(1.+.25*ns(m/20.)),p*.85);ink=max(ink,(smoothstep(.535,.55,w)-smoothstep(.565,.585,w))*.35*(1.-rk));}
if(uOwn>.5){vec2 q=(vec2(${X0}.,${Y0}.)+m-vec2(-3247.,-3750.))/7500.;if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.)c=texture(uT,q).rgb*(.8+.3*sun);}
else{ink=max(ink,line(vZ/10.,1.)*.2*near);ink=max(ink,line(vZ/50.,1.4)*.42);ink=max(ink,smoothstep(.26,.06,ao)*.5*smoothstep(.06,.2,gs));if(ty==3)ink=max(ink,smoothstep(.34,.62,length(gd))*.42);}
float ed=b.g*64.,w=fwidth(ed);float q0=max(w*.8,5.),bo=(1.-smoothstep(q0*1.9,q0*2.4,ed))*uBor*step(.5,land);
c=mix(c,vec3(.09,.09,.10),ink);c=mix(c,vec3(1.,.98,.9),bo*.8);c=mix(c,vec3(.10),(1.-smoothstep(q0,q0*1.3,ed))*uBor*step(.5,land));
if(uSel>-.5&&float(id)!=uSel)c=mix(c,vec3(dot(c,vec3(.33))),.55)*.8;
vec3 sea=mix(vec3(.20,.42,.55),vec3(.40,.68,.73),smoothstep(0.,.5,land))*(.95+.07*ns(m*.011)+.05*ns(m*.03));float cw=fwidth(land);sea=mix(sea,vec3(.88,.95,.95),smoothstep(.30,.45,land)*.6);
float L=smoothstep(.5-cw,.5+cw,land);c=mix(sea,c,L);c=mix(c,vec3(.08,.10,.12),(1.-smoothstep(cw*.6,cw*1.4,abs(land-.5)))*.75);
if(uDark>.5)c*=.72;vec3 bg=uDark>.5?vec3(.13,.25,.33):vec3(.22,.45,.58);vec2 q9=abs(t-.5)*2.;c=mix(c,bg,smoothstep(.86,1.,max(q9.x,q9.y))*(1.-L));
o=vec4(c,mix(uA*.4,uA,max(ink,max(bo,1.-L))));}`;
  const soft = A => { let B = A; for (let p = 0; p < 3; p++) { const C = B.slice(); for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NX - 1; i++) { const k = j * NX + i; if (R.land[k]) C[k] = (B[k] * 4 + 2 * (B[k - 1] + B[k + 1] + B[k - NX] + B[k + NX]) + B[k - NX - 1] + B[k - NX + 1] + B[k + NX - 1] + B[k + NX + 1]) / 16; } B = C; } return B; };
  function data() { // pentes, ombres portées, creux et biomes, rangés dans deux textures
    const N = NX * NY, n = new Uint8Array(N * 4), b = new Uint8Array(N * 4), h = R.H, Es = soft(R.E.map(v => Math.min(120, v)));
    for (let k = 0; k < N; k++) {
      const i = k % NX, j = k / NX | 0, dx = (h[i < NX - 1 ? k + 1 : k] - h[i ? k - 1 : k]) / (2 * CELL), dy = (h[j < NY - 1 ? k + NX : k] - h[j ? k - NX : k]) / (2 * CELL), q = v => Math.max(0, Math.min(255, Math.round((v / 4 * .5 + .5) * 255)));
      let s = 255; if (R.land[k]) for (let t = 1; t < 26; t++) { const a = i - Math.round(t * .75), c = j - Math.round(t * .8); if (a < 0 || c < 0) break; const d = h[c * NX + a] - h[k] - t * CELL * .42; if (d > 0) { s = Math.max(0, 200 - d * 14); break; } }
      n.set([q(dx), q(dy), s, Math.round((R.shade[k] * .5 + .5) * 255)], k * 4); b.set([R.B[k], Math.max(0, Math.min(255, (Es[k] - 11) * 4)), 0, R.land[k] * 255], k * 4);
    }
    const sm = n.slice(); for (let j = 1; j < NY - 1; j++) for (let i = 1; i < NX - 1; i++) { const k = (j * NX + i) * 4 + 2; n[k] = (sm[k] * 2 + sm[k - 4] + sm[k + 4] + sm[k - NX * 4] + sm[k + NX * 4]) / 6; }
    return { n, b };
  }
  let D = null;
  function init() {
    gl = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) return false;
    const sh = (t, s) => { const q = gl.createShader(t); gl.shaderSource(q, s); gl.compileShader(q); if (!gl.getShaderParameter(q, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(q)); return q; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const U = {}; for (let k = 0; k < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); k++) { const a = gl.getActiveUniform(p, k).name.replace('[0]', ''); U[a] = gl.getUniformLocation(p, a); }
    D ||= data(); const tex = (u, i, fm, ty, d, lin) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, i, NX, NY, 0, fm, ty, d); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, lin], [gl.TEXTURE_MAG_FILTER, lin], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    tex(0, gl.R32F, gl.RED, gl.FLOAT, R.H, gl.NEAREST); tex(1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, D.n, gl.LINEAR); tex(2, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, D.b, gl.LINEAR);
    const I = new Uint32Array((NX - 1) * (NY - 1) * 6); let k = 0; for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i; I.set([a, a + NX, a + 1, a + 1, a + NX, a + NX + 1], k); k += 6; }
    const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW);
    const col = new Float32Array(72); [...BIOMES.map(b => b.c), '#8aa'].forEach((c, i) => { const q = parseInt(c.length < 5 ? '88aaaa' : c.slice(1), 16); col.set([(q >> 16) / 255, (q >> 8 & 255) / 255, (q & 255) / 255], i * 3); });
    gl.useProgram(p); gl.uniform3fv(U.uC, col); gl.uniform1fv(U.uK, new Float32Array([...KINDB, 0, 0, 0])); gl.uniform1i(U.uH, 0); gl.uniform1i(U.uN, 1); gl.uniform1i(U.uB, 2); gl.uniform1i(U.uT, 3); G = { U, n: I.length }; if (own) drape(own); return true;
  }
  function drape(im) { own = im; flat = null; if (!gl || !im) return; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
  try { if (!init()) gl = null; } catch (e) { console.warn(e); gl = null; }
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); G = null; }); cv.addEventListener('webglcontextrestored', () => { try { init(); view.redraw?.(); } catch { gl = null; } });
  if (!gl) { cam.tilt = F / 2; cam.flat = true; }
  function plan2d() { // image à plat de secours
    const c = document.createElement('canvas'); c.width = NX; c.height = NY; const g = c.getContext('2d'), im = g.createImageData(NX, NY); D ||= data();
    for (let k = 0; k < NX * NY; k++) { const q = parseInt((BIOMES[R.B[k]]?.c || '#46809e').slice(1), 16), z = R.H[k], a = R.land[k] ? Math.max(.3, 1.1 - (D.n[k * 4] + D.n[k * 4 + 1] - 255) * .012) * (.7 + D.n[k * 4 + 2] / 850) * (R.E[k] < 14 || Math.floor(z / 50) !== Math.floor((R.H[k + 1] ?? z) / 50) ? .55 : 1) : 1; im.data.set([(q >> 16) * a, (q >> 8 & 255) * a, (q & 255) * a, 255], k * 4); } g.putImageData(im, 0, 0); return c;
  }
  const view = {
    cam, R, project, plane, pick, hidden, limit, follow, drape, get gl() { return !!gl; }, scale: w => f / w,
    size(w, h, dpr) { W = w; H = h; f = h / (2 * Math.tan(19 * F / 180)) * Math.max(1, Math.min(1.5, w / h)) / 1.2; const a = Math.round(w * dpr), b = Math.round(h * dpr); if (cv.width !== a || cv.height !== b) { cv.width = a; cv.height = b; } aim(); },
    draw({ sel = -1, borders = true, dark = false } = {}) {
      if (!gl) { const g = cv.getContext('2d'), k = cv.width / W; g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = '#46809e'; g.fillRect(0, 0, W, H); const s = f / cam.d, a = Math.cos(cam.yaw), b = Math.sin(cam.yaw); g.setTransform(k * s * a, k * s * b, -k * s * b, k * s * a, k * W / 2, k * H / 2); flat ||= plan2d(); g.imageSmoothingQuality = 'high'; g.drawImage(flat, X0 - cam.x, Y0 - cam.y, NX * CELL, NY * CELL); if (own) g.drawImage(own, -3247 - cam.x, -3750 - cam.y, 7500, 7500); return; }
      if (!G || gl.isContextLost()) return; const { U } = G, near = Math.max(3, cam.d * .02), far = 32000, bg = dark ? [.13, .25, .33] : [.22, .45, .58];
      gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(...bg, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      gl.uniform3fv(U.uR, cs[0]); gl.uniform3fv(U.uU, cs[1]); gl.uniform3fv(U.uV, cs[2]); gl.uniform3fv(U.uE, cs[3]); gl.uniform4f(U.uP, 2 * f / W, 2 * f / H, (far + near) / (far - near), -2 * far * near / (far - near));
      gl.uniform1f(U.uX, cam.ex); gl.uniform1f(U.uS, cam.lock ? 2 : cam.ex); gl.uniform1f(U.uA, cam.under ? .5 : 1); gl.uniform1f(U.uSel, sel); gl.uniform1f(U.uBor, borders ? 1 : 0); gl.uniform1f(U.uOwn, own ? 1 : 0); gl.uniform1f(U.uDark, dark ? 1 : 0);
      const go = () => gl.drawElements(gl.TRIANGLES, G.n, gl.UNSIGNED_INT, 0);
      if (cam.under) { gl.disable(gl.BLEND); gl.colorMask(false, false, false, false); go(); gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); go(); } else { gl.disable(gl.BLEND); go(); }
    },
  };
  return view;
}
