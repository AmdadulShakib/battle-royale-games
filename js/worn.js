'use strict';
// Age and weather. One small noise picture and a few lines of shader give every wall, ride, gun and rock its rain streaks, moss, peeled plaster, rust, dust and scratches.
const Worn = {
  // r = broad blotches, g = fine blotches, b = grain, a = thin scratches. All tile and are spread the same way round .5 (one step = .2), so a limit of .7 always means "the worst sixth"
  map() {
    if (this.t) return this.t; const N = 256, d = new Uint8Array(N * N * 4); let sd = 1; const R = () => hash2(sd++, 977);
    const lay = (f0, oct) => { const o = new Float32Array(N * N); let amp = 1; for (let k = 0, f = f0; k < oct && f <= N; k++, f *= 2, amp *= .55) { const g = Float32Array.from({ length: f * f }, R), s = f / N; for (let y = 0; y < N; y++) { const v = y * s, j = v | 0, b = v - j, w = b * b * (3 - 2 * b), j1 = (j + 1) % f; for (let x = 0; x < N; x++) { const u = x * s, i = u | 0, a = u - i, h = a * a * (3 - 2 * a), i1 = (i + 1) % f, p = lerp(g[j * f + i], g[j * f + i1], h), q = lerp(g[j1 * f + i], g[j1 * f + i1], h); o[y * N + x] += lerp(p, q, w) * amp; } } } let m = 0, s = 0; for (const v of o) m += v; m /= o.length; for (const v of o) s += (v - m) ** 2; s = Math.sqrt(s / o.length); return o.map(v => clamp(.5 + (v - m) / s * .2, 0, 1)); };
    [lay(4, 5), lay(14, 4), lay(64, 2)].forEach((l, c) => { for (let i = 0; i < l.length; i++) d[i * 4 + c] = l[i] * 255; });
    for (let i = 0; i < 150; i++) { let x = R() * N, y = R() * N, a = (R() - .5) * 1.1 + (R() > .75 ? 1.57 : 0); const n = 14 + R() * 70, k = 90 + R() * 165, dx = Math.cos(a), dy = Math.sin(a); for (let j = 0; j < n; j++) { const q = (((y | 0) + N) % N * N + ((x | 0) + N) % N) * 4 + 3; d[q] = Math.max(d[q], k * Math.sin((j + 1) / (n + 1) * 3.14)); x += dx; y += dy; } }
    const t = this.t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  },
  // Adds `code` to a standard material. It may change dc (colour) and rg (roughness) and knows vWp (place), vWn (direction), up (how far it faces the sky) and q (flat coordinates on the surface)
  on(m, key, code, uni = {}) {
    const before = m.onBeforeCompile; m.customProgramCacheKey = () => 'worn ' + key;
    m.onBeforeCompile = (s, r) => {
      before.call(m, s, r); Object.assign(s.uniforms, { tW: { value: this.map() } }, uni);
      s.vertexShader = 'attribute vec2 wr; varying vec3 vWp,vWn; varying vec2 vWr;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vWp=position; vWn=normal; vWr=wr;');
      s.fragmentShader = `uniform sampler2D tW${Object.keys(uni).map(k => ',' + k).join('')}; varying vec3 vWp,vWn; varying vec2 vWr; float wR=0.;\n` + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 dc=diffuseColor.rgb, wn=normalize(vWn), an=abs(wn); float up=wn.y, rg=0.; vec2 q=an.y>.6?vWp.xz:an.x>an.z?vWp.zy:vWp.xy; ${code} diffuseColor.rgb=dc; wR=rg; }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,1.,clamp(wR,0.,1.));');
    }; return m;
  },
  // Guns. mr = metal, rough, bevelled edge per vertex: wood gets its grain, steel loses its blueing in patches, plastic gets chalky
  gun(m) {
    return this.on(m, 'gun', `
      vec4 wa=texture2D(tW,q*2.7), wb=texture2D(tW,q*9.+.2); float lum=dot(dc,vec3(.3,.59,.11)), wood=step(vMr.x,.01)*step(.012,lum), steel=step(.4,vMr.x); vec2 w=vec2(vWp.z,an.y>.6?vWp.x*1.3+.4:vWp.y);
      float gr=texture2D(tW,vec2(w.x*.9,w.y*13.+wa.r*.2)).g, fine=texture2D(tW,vec2(w.x*5.,w.y*95.)).b, sc=max(texture2D(tW,q*3.4+.1).a,texture2D(tW,q.yx*6.1).a*.7);
      vec3 wd=dc*(.62+.62*smoothstep(.2,.8,gr))*(.80+.36*fine); wd=mix(wd,vec3(dot(wd,vec3(.33)))*vec3(1.25,.98,.72),.28); wd*=1.-.5*smoothstep(.56,.80,wa.r); wd=mix(wd,wd*1.7+.02,max(sc*.6,vMr.z*.6*smoothstep(.45,.65,wb.r)));
      float nz=wa.r*.45+wb.r*.55, wear=max(vMr.z*smoothstep(.36,.60,nz),.4*smoothstep(.62,.80,nz)), ru=smoothstep(.70,.80,wa.g*.5+wb.g*.5); vec3 st=dc*(.76+.34*wa.r+.16*fine); st=mix(st,vec3(.205,.198,.18),wear*.8); st=mix(st,vec3(.16,.155,.14),sc*smoothstep(.45,.7,wa.g)*.38); st=mix(st,vec3(.095,.052,.028),ru*.6);
      vec3 pl=dc*(.74+.44*wa.g); pl=mix(pl,vec3(.165,.145,.11),.07+.24*smoothstep(.48,.8,wa.r)); pl=mix(pl,pl*1.4+.02,sc*.3);
      dc=mix(mix(pl,st,steel),wd,wood); rg=mix(.3,max(.12+.4*wa.g,ru*.7)*(1.-wear*.7),steel);`);
  },
  // People, in the space their body was sewn in (centimetres, z up): cloth with thread, sweat and the dust of the road; fc = face
  folk(m) { return this.on(m, 'folk', `vec2 c=q*.01; vec4 wa=texture2D(tW,c*1.15+.2), wb=texture2D(tW,c*4.6); float th=texture2D(tW,c*9.).b, fc=step(vMapUv.x,.5)*step(vMapUv.y,.5); vec3 cl=dc*(.44+.46*wa.g+.34*wb.r+.32*th); cl=mix(cl,vec3(.150,.118,.078),.05+.34*smoothstep(.48,.78,wa.r)+.38*(1.-smoothstep(3.,46.,vWp.z))); dc=mix(cl,dc*vec3(.94,.99,1.)*(.80+.18*wb.r+.12*th),fc);`); },
  // Helmets and vests on people: rows of webbing, scuffs, dust
  wear(m) { return this.on(m, 'wear', `vec2 c=q*.01; vec4 wa=texture2D(tW,c*1.4+.6), wb=texture2D(tW,c*5.2); float th=texture2D(tW,c*9.).b, sc=texture2D(tW,c*3.1).a, lum=dot(dc,vec3(.3,.59,.11)); dc*=.50+.44*wa.g+.26*wb.r+.34*th; if(vWp.z<150.&&an.z<.7){ float r=fract(vWp.z*.31); dc*=1.-.45*smoothstep(.40,.46,abs(r-.5)); dc*=1.-.30*smoothstep(.42,.48,abs(fract((an.y>an.x?vWp.x:vWp.y)*.22)-.5))*step(.45,abs(r-.5)*2.); } dc=mix(dc,vec3(.150,.118,.078),.06+.30*smoothstep(.5,.78,wa.r)+.12*max(wn.z,0.)); dc=mix(dc,dc*1.6+.03,sc*.4); rg=.5;`); },
  // Small things: faded, scuffed, dusty on top
  item(m) { return this.on(m, 'item', `vec4 wa=texture2D(tW,q*1.9+.3), wb=texture2D(tW,q*6.5); float lum=dot(dc,vec3(.3,.59,.11)), sc=texture2D(tW,q*2.6).a; dc=mix(dc,vec3(lum)*vec3(1.06,1.,.9),.24); dc*=.62+.44*wa.g+.24*wb.r; dc=mix(dc,vec3(.17,.135,.09),.10+.26*smoothstep(.5,.78,wa.r)+.10*max(up,0.)); dc=mix(dc,dc*1.5+.035,sc*.45); rg=.4;`); },
  // The cargo plane: oil and exhaust drawn out by the wind, chipped paint
  plane(m) { return this.on(m, 'plane', `vec4 wa=texture2D(tW,q*.11), wb=texture2D(tW,q*.45+.2); vec2 w=vec2(vWp.z,an.y>.6?vWp.x:vWp.y); float lum=dot(dc,vec3(.3,.59,.11)), s=smoothstep(.48,.78,texture2D(tW,vec2(w.x*.035,w.y*.42)).g), k=wa.r*.45+wb.r*.55; dc=mix(dc,vec3(lum)*vec3(1.08,1.02,.92),.34); dc*=.72+.42*wa.g; dc=mix(dc,dc*vec3(.36,.32,.26),s*.72); dc=mix(dc,mix(vec3(.22,.21,.19),vec3(.17,.075,.035),wb.g),smoothstep(.70,.73,k)*.85); vec2 pn=abs(fract(vec2(w.x*.55,w.y*.8))-.5); dc*=1.-.4*smoothstep(.485,.495,max(pn.x,pn.y)); rg=.6;`); },
  // Rides. Only painted metal rusts and fades; everything gathers dust, most of it low down and on top. kind: body, wheel, hide
  ride(m, kind) {
    const dust = 'vec3(.255,.195,.125)*(.65+.7*wb.g)', head = 'vec4 wa=texture2D(tW,q*.33+.13), wb=texture2D(tW,q*1.5); float lum=dot(dc,vec3(.3,.59,.11));';
    return this.on(m, 'ride ' + kind, head + { body: `
      float hi=max(dc.r,max(dc.g,dc.b)), sat=(hi-min(dc.r,min(dc.g,dc.b)))/max(hi,.001), pt=smoothstep(.035,.06,lum)*max(smoothstep(.22,.38,sat),smoothstep(.64,.70,lum)), low=1.-smoothstep(.25,.95,vWp.y);
      dc=mix(dc,vec3(lum)*vec3(1.12,1.08,1.)+.02,pt*(.16+.46*max(up,0.)*wa.r)); dc*=.72+.5*wa.g;
      float k=wa.r*.42+wb.r*.58+.09*low+.03*max(up,0.), r0=smoothstep(.55,.66,k)*pt, r1=smoothstep(.665,.70,k)*pt; dc=mix(dc,dc*vec3(.66,.47,.33),r0*.8); dc=mix(dc,mix(vec3(.075,.032,.017),vec3(.25,.105,.045),wb.g),r1*.92);
      float sc=max(texture2D(tW,q*.8).a,texture2D(tW,q.yx*1.7+.4).a*.8)*smoothstep(.42,.6,wa.g); dc=mix(dc,mix(vec3(.30,.285,.26),vec3(.13,.07,.04),wb.r),sc*.75*pt);
      float du=clamp((1.-smoothstep(.22,1.05,vWp.y+(wa.g-.5)*.9))*.78+max(up,0.)*(.12+.5*smoothstep(.45,.75,wb.r)),0.,.86); dc=mix(dc,${dust},du); rg=max(du*.9,max(r1,r0*.6));`,
    wheel: `
      float ro=atan(vWp.y,vWp.z), tr=step(lum,.02)*(1.-smoothstep(.5,.75,abs(wn.x))); dc*=1.-.62*tr*smoothstep(.36,.5,abs(fract(ro*9.55+sign(vWp.x)*.25+abs(vWp.x)*3.)-.5)); dc=mix(dc,mix(vec3(.10,.045,.022),vec3(.24,.11,.05),wb.g),smoothstep(.12,.3,lum)*smoothstep(.5,.66,wb.r)*.85);
      dc=mix(dc,${dust},clamp(.24+.62*smoothstep(.36,.68,wa.g),0.,.8)); rg=1.;`,
    hide: `
      float ha=texture2D(tW,vec2(q.x*.9,q.y*5.)).g, m0=texture2D(tW,q*.55).r; dc*=.52+.55*ha+.45*(m0-.3); dc*=1.-.42*smoothstep(1.25,.86,vWp.y)*(1.-smoothstep(.86,.55,vWp.y)*.4); dc*=.82+.3*max(up,0.); dc=mix(dc,${dust},clamp((1.-smoothstep(.1,.75,vWp.y+(wa.g-.5)*.5))*.6+max(up,0.)*.16*wb.r,0.,.7)); rg=1.;` }[kind]);
  },
  // Walls and roofs. The attribute wr holds 5 - height above the ground and 3 - distance below the top edge, so things without it count as clean.
  // fade = bleached by the sun, streak = rain marks, base = splashed mud, moss; peel and rust are limits: lower = more of it
  wall(m, name, o, T) {
    const f = v => v.toFixed(3), lite = Thumbs.small, uni = o.brick ? { tB: { value: T.brick } } : {};
    return this.on(m, name + (lite ? ' lite' : ''), `
      float ht=5.-vWr.x, dn=3.-vWr.y, side=1.-min(1.,abs(up)*1.4), low=1.-smoothstep(0.,1.7,ht); vec4 wa=texture2D(tW,q*.083), wb=texture2D(tW,q*.37+.31); float lum=dot(dc,vec3(.3,.59,.11));
      ${o.fade ? `dc=mix(dc,mix(vec3(lum),vec3(.50,.46,.38),.35),${f(o.fade)}*(.4+1.2*wa.r));` : ''} dc*=.74+.34*wb.r+.18*wa.g;
      ${o.peel && !lite ? `{ float k=wa.g*.55+wb.r*.45+.07*low+.05*exp(-dn*2.5), L=${f(o.peel)}, a=smoothstep(L,L+.012,k); vec3 un=${o.brick ? `mix(vec3(.30,.275,.24)*(.75+.5*wb.g),texture2D(tB,q*.42).rgb*vec3(.74,.70,.66),smoothstep(L+.035,L+.055,k))` : 'vec3(.23,.19,.15)*(.6+.8*wb.b)'}; dc*=1.-.42*smoothstep(L-.035,L,k); dc=mix(dc,un,a); rg=max(rg,a); }` : ''}
      ${o.rust ? `{ float k=wa.r*.4+wb.r*.6+.08*low, L=${f(o.rust)}; dc=mix(dc,dc*vec3(.62,.44,.30),smoothstep(L-.12,L,k)); float a=smoothstep(L,L+.05,k); dc=mix(dc,mix(vec3(.105,.045,.022),vec3(.27,.125,.055),wb.g),a*.9); rg=max(rg,a); }` : ''}
      ${o.streak ? `{ float s=smoothstep(.50,.80,texture2D(tW,vec2(q.x*.46,q.y*.026)).g)*side, e=exp(-dn*1.05); dc=mix(dc,dc*vec3(.27,.245,.20),clamp(s*(e*1.15+.30*wa.r)*${f(o.streak)},0.,.88)); dc*=1.-.30*exp(-dn*6.)*side; }` : ''}
      ${o.base ? `{ float s=(1.-smoothstep(.04,.85,ht-wb.r*.75))*side; dc=mix(dc,vec3(.135,.10,.062)*(.6+.8*wb.g),s*${f(o.base)}); }` : ''}
      ${o.moss ? `{ float s=smoothstep(.62,.80,wb.g*.45+wa.r*.55+.13*max(up,0.)+.17*low); dc=mix(dc,mix(vec3(.050,.062,.022),vec3(.105,.125,.045),wb.b),s*${f(o.moss)}); rg=max(rg,s); }` : ''}`, uni);
  },
};
