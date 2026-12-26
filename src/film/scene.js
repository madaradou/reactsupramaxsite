// Éclaire une vraie photo de toiture à n'importe quelle heure (WebGL2, sans bibliothèque).
//   <nom>.webp      la toiture et la ville, ciel retiré (alpha)
//   <nom>-map.webp  R : panneaux, V : fenêtres, B : ordre d'allumage des fenêtres
import { SHOTS, place } from './shots.js'
import { lightAt } from './light.js'

const VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uPhoto,uMap,uNoise;
uniform vec4 uRect;          // x0, y0, w, h of the stored picture
uniform vec3 uView;          // scale, left, top
uniform vec2 uRes,uSun;      // sun position in photo px
uniform vec4 uCam;           // far row, vanishing x, dolly, sky height
uniform vec3 uZenith,uMid,uLow,uSunC,uShade,uLit,uCloud;
uniform vec4 uBox;           // text to protect: centre, half size (parts of the screen)
uniform vec4 uTint;          // colour (sRGB) and strength of the shade behind it
uniform float uDesat,uStars,uShine,uClock,uDrift,uSunOn,uNight,uFlow,uDisc;
out vec4 o;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec3 air(float e){e=max(e,0.);vec3 c=mix(uLow,uMid,smoothstep(0.,.42,e));return mix(c,uZenith,smoothstep(.22,1.,e));}
void main(){
  vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);
  vec2 p=(px-uView.yz)/uView.x;
  float far=uCam.x,H=uCam.w,below=p.y-far,e=(far-p.y)/H;
  // Sky
  vec2 ds=(p-uSun)/H;float d=length(ds),wide=length(ds*vec2(.62,1.25));
  vec3 halo=uSunC*uSunOn*(exp(-d*d*170.)*.9*uDisc+exp(-d*8.5)*.75*(.4+.6*uDisc)+exp(-wide*2.7)*.42);
  vec3 col=air(e);
  float k=1./(max(e,0.)+.16);
  vec2 q=vec2((p.x-uCam.y)/H*k*.16,k*.21)+vec2(uDrift,0.);
  float n=texture(uNoise,q).r*.62+texture(uNoise,q*2.7+vec2(uDrift*.6,.3)).r*.38;
  float cl=smoothstep(.50,.80,n)*smoothstep(.015,.14,e)*smoothstep(1.15,.35,e)*.62;
  col=mix(col,mix(uCloud,uSunC*1.15,exp(-wide*2.2)*uSunOn),cl);
  if(uStars>.01){vec2 g=p/7.5,c=floor(g);float h=hash(c);
    if(h>.962){vec2 s=vec2(hash(c+7.1),hash(c+3.7))*.6+.2;float b=hash(c+1.3),r=mix(.07,.19,b*b);
      col+=vec3(.85,.92,1.)*smoothstep(r,0.,length(fract(g)-s))*uStars*smoothstep(.08,.5,e)*(1.-cl)*(.6+.4*sin(uClock*(.6+h*1.5)+h*90.))*(.5+1.2*b);}}
  col+=halo+(uSunC*.6+.5)*uSunOn*smoothstep(mix(.16,.050,uDisc),mix(.0,.026,uDisc),d)*2.6*uDisc*uDisc;
  // Roof and city. Moving forward: the nearer the row, the faster it comes
  vec2 s=p;
  if(below>0.){float r=1./(1.+uCam.z*below/500.);s=vec2(uCam.y+(p.x-uCam.y)*r,far+below*r);}
  vec2 uv=(s-uRect.xy)/uRect.zw;
  float sunUp=smoothstep(-.02,.1,(far-uSun.y)/H);
  if(uv.y>0.){
    vec4 t=texture(uPhoto,uv);vec4 m=texture(uMap,uv);
    float depth=clamp((s.y-far)/480.,0.,1.),away=1.-depth;
    vec3 c=t.rgb;float L=dot(c,vec3(.2126,.7152,.0722));
    c=mix(c,vec3(L),uDesat);
    float low=uSunOn*sunUp*smoothstep(1.,.25,(far-uSun.y)/H);
    float toSun=exp(-abs(p.x-uSun.x)/(H*.9));
    vec3 f=c*mix(uShade,uLit*(1.+toSun*low*.7),smoothstep(.03,.42,L));
    if(m.r>.02){
      // Panels mirror the sky: strongly far away, softly near the camera
      float fres=mix(.10,.50,away*away)*m.r*uShine;
      float grain=.62+.38*smoothstep(.0,.05,L);
      f+=air(.32+depth*.55)*fres*grain;
      float gx=(p.x-uSun.x)/(H*mix(.13,.40,depth));
      float glint=exp(-gx*gx)*mix(.14,1.15,away)*(.55+.9*texture(uNoise,s*vec2(.0021,.021)).r);
      f+=uSunC*glint*low*m.r*(.55+2.2*smoothstep(.02,.4,L));
      // Stored energy running along the frames towards the city
      float line=smoothstep(.07,.30,L)*m.r;
      float w=log2(max(s.y-far,2.)/480.);
      float pulse=pow(.5+.5*cos(6.2832*(w*1.15+uClock*.32)),7.);
      f+=vec3(1.,.58,.16)*line*pulse*uFlow;
    }
    // Windows
    float on=smoothstep(m.b-.04,m.b+.02,uNight);
    float glow=textureLod(uMap,uv,2.6).g*.55+textureLod(uMap,uv,4.2).g*.75;
    vec3 warm=vec3(1.,.56,.20);
    f+=warm*(m.g*on*(.7+.7*hash(floor(m.bb*60.)))*mix(.75,1.15,smoothstep(.0,.2,L))+glow*smoothstep(.05,.7,uNight)*(.30+1.6*L));
    col=mix(col,f,t.a*smoothstep(0.,.004,uv.y));
    col+=halo*.16*t.a*sunUp;
  }
  // Lens: soft shoulder, shade behind the text, fine grain (also hides banding in the night sky)
  col=mix(col,.62+.38*(1.-exp((.62-col)/.38)),step(.62,col));
  col=pow(clamp(col,0.,1.),vec3(1./2.2));
  vec2 away=max(abs(px/uRes-uBox.xy)-uBox.zw,0.)*uRes/uRes.y*vec2(5.,8.);
  float veil=uTint.a*exp(-dot(away,away));
  // The sun shines through, except right behind the letters
  col=mix(col,uTint.rgb,veil*(1.-.9*uSunOn*exp(-d*d*90.)*smoothstep(.1,.5,length(away))));
  o=vec4(col+(hash(px+fract(uClock)*61.)-.5)*.016,1.);
}`

// Tileable cloud noise, 256 x 256
function noise() {
  const N = 256, out = new Uint8Array(N * N), g = new Float32Array(64 * 64)
  let seed = 7
  for (let i = 0; i < g.length; i++) g[i] = (seed = (seed * 16807) % 2147483647) / 2147483647
  const at = (x, y, m) => g[(y % m) * 64 + (x % m)], ease = (t) => t * t * (3 - 2 * t)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0, a = 0.5
    for (let m = 4; m <= 64; m *= 2) {
      const fx = (x / N) * m, fy = (y / N) * m, ix = fx | 0, iy = fy | 0, u = ease(fx - ix), w = ease(fy - iy)
      const top = at(ix, iy, m) * (1 - u) + at(ix + 1, iy, m) * u, low = at(ix, iy + 1, m) * (1 - u) + at(ix + 1, iy + 1, m) * u
      v += a * (top * (1 - w) + low * w); a /= 2
    }
    out[y * N + x] = Math.min(255, v * 258)
  }
  return out
}

const load = async (url) => createImageBitmap(await (await fetch(url)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })

// Rend { draw, dispose }. draw({ hour, horizon, dolly, clock, tint, shade, box }) dessine une image ;
// tint et shade : voir timeline.js ; box : place du texte [centre x, y, demi-largeur, demi-hauteur] ;
// `view` impose le cadrage (sert à produire l'image d'attente <nom>-dawn.webp).
// Ouvrir la carte graphique fige l'affichage un instant : `wait` (ms) le retarde, pas le chargement des photos.
export async function createScene(canvas, name, wait = 0, base = '/film/') {
  const shot = SHOTS[name], pause = new Promise((r) => setTimeout(r, wait))
  const [photo, map] = await Promise.all([load(`${base}${name}.webp`), load(`${base}${name}-map.webp`), pause])
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, failIfMajorPerformanceCaveat: true })
  if (!gl) throw new Error('WebGL2 missing')

  const prog = gl.createProgram()
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh)
  }
  gl.linkProgram(prog)
  // Laisse la carte graphique compiler sans bloquer la page
  const parallel = gl.getExtension('KHR_parallel_shader_compile')
  while (parallel && !gl.isContextLost() && !gl.getProgramParameter(prog, parallel.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 16))
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(gl.getAttachedShaders(prog)[1]) || gl.getProgramInfoLog(prog))
  gl.useProgram(prog)
  const u = {}
  for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i++) { const { name: n } = gl.getActiveUniform(prog, i); u[n] = gl.getUniformLocation(prog, n) }

  const aniso = gl.getExtension('EXT_texture_filter_anisotropic')
  const texture = (unit, wrap, upload) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); upload()
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4)
  }
  texture(0, gl.CLAMP_TO_EDGE, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, photo))
  texture(1, gl.CLAMP_TO_EDGE, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, map))
  texture(2, gl.REPEAT, () => { gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, noise()) })
  photo.close(); map.close()
  gl.uniform1i(u.uPhoto, 0); gl.uniform1i(u.uMap, 1); gl.uniform1i(u.uNoise, 2)
  gl.uniform4f(u.uRect, shot.x0, shot.y0, shot.w, shot.h)

  const draw = ({ hour, horizon, dolly = 0, clock = 0, tint = [0, 0, 0], shade = 0, box = [0.5, 0.5, 0.5, 0.5], view }) => {
    const W = canvas.width, H = canvas.height, v = view || place(shot, W, H, horizon), l = lightAt(hour)
    const day = (hour - 6) / 13, { sky } = shot
    const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
    gl.viewport(0, 0, W, H)
    gl.uniform2f(u.uRes, W, H)
    gl.uniform3f(u.uView, v.k, v.left, v.top)
    gl.uniform4f(u.uCam, shot.far, shot.vanish, dolly, sky)
    const sunY = shot.rise[1] + (shot.set[1] - shot.rise[1]) * day - Math.sin(Math.PI * day) * sky * 1.5
    gl.uniform2f(u.uSun, shot.rise[0] + (shot.set[0] - shot.rise[0]) * day, sunY)
    gl.uniform1f(u.uDisc, step(0.05, 0.22, (v.top + sunY * v.k) / H)) // derrière le menu, le soleil se fond dans la lumière
    gl.uniform4f(u.uBox, ...box); gl.uniform4f(u.uTint, ...tint.map((c) => c / 255), shade)
    gl.uniform1f(u.uSunOn, step(5.4, 6, hour) * (1 - step(19.2, 20.2, hour)))
    for (const [n, c] of [['uZenith', l.zenith], ['uMid', l.mid], ['uLow', l.low], ['uSunC', l.sun], ['uShade', l.shade], ['uLit', l.lit], ['uCloud', l.cloud]]) gl.uniform3fv(u[n], c)
    gl.uniform1f(u.uDesat, l.desat); gl.uniform1f(u.uStars, l.stars); gl.uniform1f(u.uShine, l.shine)
    gl.uniform1f(u.uClock, clock); gl.uniform1f(u.uDrift, hour * 0.055 + clock * 0.0016)
    gl.uniform1f(u.uNight, step(19.1, 21.4, hour)); gl.uniform1f(u.uFlow, step(19.2, 20.2, hour) * 0.8)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  return { draw, dispose: () => gl.getExtension('WEBGL_lose_context')?.loseContext() }
}
