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
  // The light of the sky for simple (Lambert) materials: two measured colours, from above and from below, in place of a look-up in the sky picture
  sky: { value: new THREE.Vector3(1.33, 1.43, 1.62) }, low: { value: new THREE.Vector3(1.15, 1.25, 1.33) },
  soft(s) { s.uniforms.uSky = this.sky; s.uniforms.uLow = this.low; s.fragmentShader = 'uniform vec3 uSky,uLow;\n' + s.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getAmbientLightIrradiance( ambientLightColor )', 'ambientLightColor+mix(uLow,uSky,.5+.5*inverseTransformDirection(normal,viewMatrix).y)')); },
  // a surface without any shine: walls, wood, leaves, earth
  matte(o) { const m = new THREE.MeshLambertMaterial(o); m.onBeforeCompile = s => this.soft(s); m.customProgramCacheKey = () => 'matte'; return m; },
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
  // painted guns: uK = number in SKINS, p = along and across the gun in metres
  SKIN: `
    uniform float uK; float sK=0.; float kh(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5); }
    vec3 gunSkin(vec2 p,float n,float f){
      if(uK<1.5){ float v=n+.10*sin(p.x*37.+p.y*21.); return v<.40?vec3(.012,.040,.052):v<.52?vec3(.035,.125,.135):v<.63?vec3(.115,.225,.195):vec3(.36,.37,.27); }
      if(uK<2.5){ vec2 q=p/.034, c=abs(fract(q)-.5); float d=c.x+c.y, dash=step(.32,fract((q.x-q.y)*5.)), l=(1.-smoothstep(.03,.055,abs(d-.42)))*dash, m=1.-smoothstep(.02,.05,abs(d-.22)), o=1.-smoothstep(.07,.09,length(fract(q+.5)-.5)); vec3 b=mix(vec3(.235,.016,.026),vec3(.05,.035,.11),step(.035,p.y)); return mix(mix(mix(b,vec3(.72,.62,.44),l),vec3(.06,.33,.24),m),vec3(.75,.40,.06),o); }
      if(uK<3.5){ float s=sin(p.x*88.+sin(p.y*46.+n*7.)*1.7+n*9.), w=smoothstep(.18,.42,s+(n-.5)*.9); return mix(mix(vec3(.62,.215,.025),vec3(.70,.47,.20),smoothstep(.01,-.07,p.y)),vec3(.013,.010,.010),w); }
      if(uK<4.5){ vec2 q=p/.047, i=floor(q), c=fract(q)-.5; float h=kh(i), r=length(c), a=atan(c.y,c.x), e=.27+.10*cos(a*6.); vec3 b=mix(vec3(.018,.050,.20),vec3(.012,.17,.15),step(.5,kh(i+7.))), k=h<.33?vec3(.66,.045,.15):h<.66?vec3(.75,.36,.022):vec3(.68,.60,.50); vec3 o=mix(b,k,1.-smoothstep(e-.03,e,r)); o=mix(o,vec3(.78,.55,.05),1.-smoothstep(.08,.11,r)); return mix(o,vec3(.75,.50,.06),1.-smoothstep(.012,.03,.5-max(abs(c.x),abs(c.y)))); }
      if(uK<5.5){ float g=clamp(p.x*1.25+.75+n*.35,0.,1.); vec3 b=mix(vec3(.02,.17,.30),mix(vec3(.10,.035,.30),vec3(.33,.03,.22),smoothstep(.5,1.,g)),smoothstep(.05,.6,g)); vec2 q=p/.011, i=floor(q); float s=step(.88,kh(i))*(1.-smoothstep(.12,.30,length(fract(q)-.5-(kh(i+3.)-.5)*.4))); float l=1.-smoothstep(.0008,.0022,abs(p.y-.018-.012*sin(p.x*24.))); return mix(mix(b,vec3(.80,.78,.95),s),vec3(.72,.50,.15),l); }
      vec2 q=p*52.; float a=sin(q.x+sin(q.y*1.7)*1.6)+sin(q.y*1.3+sin(q.x*1.2)*1.9), l=1.-smoothstep(.10,.26,abs(a)); return mix(mix(vec3(.028,.020,.016),vec3(.055,.036,.022),n),vec3(.60,.36,.085)*(.8+.4*f),l);
    }`,
  // Guns. mr = metal, rough, bevelled edge per vertex: wood gets its grain, steel loses its blueing in patches, plastic gets chalky
  gun(m) {
    return this.on(m, 'gun', `
      vec4 wa=texture2D(tW,q*2.7), wb=texture2D(tW,q*9.+.2); float lum=dot(dc,vec3(.3,.59,.11)), wood=step(vMr.x,.01)*step(.012,lum), steel=step(.4,vMr.x); vec2 w=vec2(vWp.z,an.y>.6?vWp.x*1.3+.4:vWp.y);
      float gr=texture2D(tW,vec2(w.x*.9,w.y*13.+wa.r*.2)).g, fine=texture2D(tW,vec2(w.x*5.,w.y*95.)).b, sc=max(texture2D(tW,q*3.4+.1).a,texture2D(tW,q.yx*6.1).a*.7);
      vec3 wd=dc*(.48+.46*smoothstep(.2,.8,gr))*(.80+.36*fine); wd=mix(wd,vec3(dot(wd,vec3(.33)))*vec3(1.22,.98,.74),.36); wd*=1.-.30*smoothstep(.56,.80,wa.r); wd=mix(wd,wd*1.7+.02,max(sc*.6,vMr.z*.6*smoothstep(.45,.65,wb.r)));
      float nz=wa.r*.45+wb.r*.55, wear=max(vMr.z*smoothstep(.40,.66,nz)*.85,.16*smoothstep(.66,.85,nz)), ru=smoothstep(.76,.86,wa.g*.35+wb.g*.65); vec3 st=dc*(.88+.10*wa.r+.18*fine); st=mix(st,vec3(.205,.198,.18),wear*.8); st=mix(st,vec3(.16,.155,.14),sc*smoothstep(.45,.7,wa.g)*.30); st=mix(st,vec3(.085,.048,.028),ru*.45);
      vec3 pl=dc*(.84+.12*wa.g+.14*wb.b); pl=mix(pl,vec3(.165,.145,.11),.04+.07*smoothstep(.48,.8,wa.r)); pl=mix(pl,pl*1.35+.012,max(sc*.3,vMr.z*.5*smoothstep(.45,.65,wb.r)));
      dc=mix(mix(pl,st,steel),wd,wood); rg=mix(.3,max(.12+.4*wa.g,ru*.7)*(1.-wear*.7),steel);
      if(uK>.5){ sK=1.; vec3 kc=gunSkin(vec2(vWp.z,vWp.y),wa.r,wb.b)*(.80+.34*wb.r); kc=mix(kc,kc*1.6+.03,vMr.z*.45*smoothstep(.4,.6,wb.r)); dc=mix(dc,kc,.95); rg=.42; }`);
  },
  // People. pt = part (see PART in people.js): 0 skin, 1-11 cloth and leather, 12 hair, 13-14 own colours, 15 brows; ps.y = shade in folds. Space of the body in centimetres, z up
  person(m, o) {
    const { pat, far } = o, u = { value: o.dye }; m.onBeforeCompile = s => {
      s.uniforms.uDye = u; s.vertexShader = 'attribute vec4 part; uniform vec3 uDye[16]; varying vec3 vDye; varying float vAo; flat varying float vPt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPt=part.x; vAo=part.y/255.; vDye=uDye[int(part.x+.5)];');
      s.fragmentShader = 'uniform vec3 uDye[16]; varying vec3 vDye; varying float vAo; flat varying float vPt;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        // strands of hair stay thick on small pictures
        if(vPt>11.5&&vPt<12.5||vPt>14.5){ vec2 tx=vMapUv*vec2(textureSize(map,0)), dx=dFdx(tx), dy=dFdy(tx); float lv=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); diffuseColor.a=min(1.,diffuseColor.a*(1.+lv*.38)); } else diffuseColor.a=1.;`);
      if (far) return this.soft(s);
      // light that goes a little way through the skin: a soft warm edge between light and shade
      s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'float nl0=dot(geometryNormal,directLight.direction); vec3 irradiance=(vPt<.5?clamp((nl0+vec3(.26,.09,.05))/vec3(1.26,1.09,1.05),0.,1.):vec3(dotNL))*directLight.color;').replace('directSpecular += irradiance *', 'directSpecular += dotNL*directLight.color *'))
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vPt<.5?.58:vPt<5.5?.96:vPt<7.5?.72:vPt<11.5?.8:vPt<12.5?.55:vPt<14.5&&vPt>12.5?.14:.9;');
    };
    return this.on(m, 'person' + pat + (far ? 'far' : ''), `vec2 c=q*.01; float ao=vAo; vec3 dye=vDye;
      ${pat ? `if(vPt>.5&&vPt<${pat === 1 ? '4.5&&vPt!=2.&&vPt!=3.' : '1.5'}){
        ${pat === 1 ? 'vec4 k=texture2D(tW,c*vec2(1.5,2.1)+.37), j=texture2D(tW,c*vec2(1.9,2.7)+.71); vec3 b=mix(vDye,uDye[2],vPt>2.?.55:1.); dye=mix(dye,b,smoothstep(.50,.53,k.r)*.8); dye=mix(dye,vDye*.36,smoothstep(.60,.63,j.r)*.85); dye=mix(dye,vDye*1.5+.12,smoothstep(.62,.65,k.g*.4+j.r*.2+k.r*.4)*.6);' : ''}
        ${pat === 2 ? 'vec2 g=abs(fract(c*12.)-.5), t=abs(fract(c*12.+.27)-.5); dye=mix(dye,uDye[2],(step(g.x,.17)+step(g.y,.17))*.36); dye*=1.-.35*(step(t.x,.035)+step(t.y,.035));' : ''}
        ${pat === 3 ? 'vec2 g=c*16.; g.x+=.5*mod(floor(g.y),2.); vec2 f=fract(g)-.5; float r=length(f), a=atan(f.y,f.x), s=smoothstep(.03,.0,r-.20-.10*cos(a*4.))*smoothstep(.02,.05,r-.05); dye=mix(dye,uDye[2],s*.8);' : ''} }` : ''}
      if(vPt<.5){ dc*=dye; dc*=mix(vec3(.50,.30,.26),vec3(1.),ao); }
      else if(vPt<11.5){ dc*=dye; vec4 wa=texture2D(tW,c*1.15+.2); float lum=dot(dc,vec3(.3,.59,.11)); dc=mix(dc,vec3(lum)*vec3(1.05,1.,.92),.10); dc*=.90+.20*wa.g; dc*=.34+.66*ao; dc=mix(dc,vec3(.165,.132,.092),(.03+.10*smoothstep(.5,.8,wa.r))+.22*(1.-smoothstep(2.,30.,vWp.z))); }
      else if(vPt<12.5) dc*=dye*(.30+.70*ao); else if(vPt>14.5) dc=dye*.2; else dc*=vPt<13.5?.62:.35+.65*ao;`);
  },
  // Bags, helmets and vests: the same space, cloth painted grey, stains and dust of the road
  folk(m, o) {
    const kit = o.kit, far = o.far, u = { value: o.dye }; m.onBeforeCompile = s => { s.uniforms.uDye = u; s.vertexShader = 'attribute float part; uniform vec3 uDye[9]; varying vec3 vDye;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vDye=uDye[int(part+.5)];'); s.fragmentShader = 'varying vec3 vDye;\n' + s.fragmentShader; if (far) this.soft(s); };
    return this.on(m, 'folk' + kit + o.unit + (far ? 'far' : ''), `vec2 c=q*${o.unit.toFixed(2)}; vec4 wa=texture2D(tW,c*1.15+.2), wb=${far ? 'wa.grab' : 'texture2D(tW,c*4.6)'}; float th=${far ? '.5' : 'texture2D(tW,c*9.).b'};
      dc*=vDye; float lum=dot(dc,vec3(.3,.59,.11)); dc=mix(dc,vec3(lum)*vec3(1.08,1.,.88),.12); dc*=.68+.28*wa.g+.20*wb.r+.14*th; dc=mix(dc,vec3(.150,.118,.078),.04+.16*smoothstep(.5,.78,wa.r)${o.unit === 1 ? '+.10*max(up,0.)' : '+.08*max(wn.z,0.)'});
      ${kit === 2 ? 'float sc=max(texture2D(tW,c*4.1).a,texture2D(tW,c.yx*7.3+.3).a*.7); dc=mix(dc,vec3(.20,.195,.18),sc*smoothstep(.42,.62,wa.g)*.45); dc=mix(dc,vec3(.10,.055,.03),smoothstep(.72,.82,wa.g*.5+wb.g*.5)*.4);' : 'dc=mix(dc,dc*1.5+.02,texture2D(tW,c*3.1).a*.22);'} rg=.6;`);
  },
  // Small things: faded, scuffed, dusty on top
  item(m) { return this.on(m, 'item', `vec4 wa=texture2D(tW,q*1.9+.3), wb=texture2D(tW,q*6.5); float lum=dot(dc,vec3(.3,.59,.11)), sc=texture2D(tW,q*2.6).a; dc=mix(dc,vec3(lum)*vec3(1.06,1.,.9),.24); dc*=.62+.44*wa.g+.24*wb.r; dc=mix(dc,vec3(.17,.135,.09),.10+.26*smoothstep(.5,.78,wa.r)+.10*max(up,0.)); dc=mix(dc,dc*1.5+.035,sc*.45); rg=.4;`); },
  // The cargo plane: oil and exhaust drawn out by the wind, chipped paint
  plane(m) { return this.on(m, 'plane', `vec4 wa=texture2D(tW,q*.11), wb=texture2D(tW,q*.45+.2); vec2 w=vec2(vWp.z,an.y>.6?vWp.x:vWp.y); float lum=dot(dc,vec3(.3,.59,.11)), s=smoothstep(.48,.78,texture2D(tW,vec2(w.x*.035,w.y*.42)).g), k=wa.r*.45+wb.r*.55; dc=mix(dc,vec3(lum)*vec3(1.08,1.02,.92),.34); dc*=.72+.42*wa.g; dc=mix(dc,dc*vec3(.36,.32,.26),s*.72); dc=mix(dc,mix(vec3(.22,.21,.19),vec3(.17,.075,.035),wb.g),smoothstep(.70,.73,k)*.85); vec2 pn=abs(fract(vec2(w.x*.55,w.y*.8))-.5); dc*=1.-.4*smoothstep(.485,.495,max(pn.x,pn.y)); rg=.6;`); },
  // Rides. Only painted metal rusts and fades; everything gathers dust, most of it low down and on top. kind: body, wheel, hide
  ride(m, kind) {
    const dust = 'vec3(.255,.195,.125)*(.65+.7*wb.g)', head = 'vec4 wa=texture2D(tW,q*.33+.13), wb=texture2D(tW,q*1.5); float lum=dot(dc,vec3(.3,.59,.11));';
    return this.on(m, 'ride ' + kind, head + { body: `
      float hi=max(dc.r,max(dc.g,dc.b)), sat=(hi-min(dc.r,min(dc.g,dc.b)))/max(hi,.001), pt=smoothstep(.035,.06,lum)*max(smoothstep(.22,.38,sat),smoothstep(.64,.70,lum)), low=1.-smoothstep(.25,.95,vWp.y);
      vec4 wc=texture2D(tW,q*5.3+.4); float side=1.-abs(up);
      // sun-bleached paint, a little chalky on top, thin rain lines on the sides
      dc=mix(dc,vec3(lum)*vec3(1.12,1.08,1.)+.02,pt*(.12+.30*max(up,0.))); dc*=.86+.14*wa.g+.10*wc.b; dc*=1.-.22*side*smoothstep(.52,.80,texture2D(tW,vec2((an.x>an.z?vWp.z:vWp.x)*2.3,vWp.y*.16)).g);
      // chips: small, with primer round them and rust inside, more of them low down
      float k=wb.g*.42+wc.r*.40+wc.g*.18+.07*low+(wa.r-.5)*.36, r0=smoothstep(.70,.725,k)*pt, r1=smoothstep(.735,.76,k)*pt, bl=smoothstep(.66,.80,k)*pt; dc=mix(dc,dc*vec3(.78,.62,.50),bl*.55); dc=mix(dc,vec3(.20,.17,.14),r0*.7); dc=mix(dc,mix(vec3(.070,.030,.016),vec3(.22,.092,.040),wc.g),r1*.95);
      float sc=max(texture2D(tW,q*.9).a,texture2D(tW,q.yx*2.1+.4).a*.8)*smoothstep(.45,.65,wa.g); dc=mix(dc,mix(vec3(.27,.255,.235),vec3(.12,.065,.04),wb.r),sc*.55*pt);
      // road dust: thick at the sills, thrown up in fine spots, a thin even film on top
      float du=clamp((1.-smoothstep(.18,.95,vWp.y+(wb.g-.5)*.35))*.72+.30*(1.-smoothstep(.4,1.15,vWp.y))*smoothstep(.52,.62,wc.g)+max(up,0.)*(.14+.16*wc.r),0.,.82); dc=mix(dc,${dust},du); rg=max(du*.9,max(r1,r0*.6));`,
    wheel: `
      vec4 wc=texture2D(tW,q*7.+.4); float ro=atan(vWp.y,vWp.z), rub=step(lum,.02), tr=rub*(1.-smoothstep(.5,.75,abs(wn.x))), gv=smoothstep(.34,.46,abs(fract(ro*9.55+sign(vWp.x)*.25+abs(vWp.x)*3.)-.5)); dc*=1.-.62*tr*gv; dc=mix(dc,mix(vec3(.10,.045,.022),vec3(.24,.11,.05),wb.g),smoothstep(.12,.3,lum)*smoothstep(.54,.66,wb.r*.5+wc.r*.5)*.9);
      // dry mud sits in the grooves and thins out over the side wall
      dc=mix(dc,${dust},clamp(.16+.34*tr*gv+.20*tr+.22*smoothstep(.42,.70,wb.g*.5+wc.g*.5)+(1.-rub)*.12,0.,.8)); rg=1.;`,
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
      ${o.peel && !lite ? `{ float k=wa.g*.55+wb.r*.45+.07*low+.05*exp(-dn*2.5), L=${f(o.peel)}, a=smoothstep(L,L+.012,k); vec3 un=${o.brick ? `mix(vec3(.30,.275,.24)*(.75+.5*wb.g),texture2D(tB,q*.42).rgb*vec3(.33,.42,.48),smoothstep(L+.035,L+.055,k))` : 'vec3(.23,.19,.15)*(.6+.8*wb.b)'}; dc*=1.-.42*smoothstep(L-.035,L,k); dc=mix(dc,un,a); rg=max(rg,a); }` : ''}
      ${o.rust ? `{ float k=wa.r*.4+wb.r*.6+.08*low, L=${f(o.rust)}; dc=mix(dc,dc*vec3(.62,.44,.30),smoothstep(L-.12,L,k)); float a=smoothstep(L,L+.05,k); dc=mix(dc,mix(vec3(.105,.045,.022),vec3(.27,.125,.055),wb.g),a*.9); rg=max(rg,a); }` : ''}
      ${o.streak ? `{ float s=smoothstep(.50,.80,texture2D(tW,vec2(q.x*.46,q.y*.026)).g)*side, e=exp(-dn*1.05); dc=mix(dc,dc*vec3(.27,.245,.20),clamp(s*(e*1.15+.30*wa.r)*${f(o.streak)},0.,.88)); dc*=1.-.30*exp(-dn*6.)*side; }` : ''}
      ${o.base ? `{ float s=(1.-smoothstep(.04,.85,ht-wb.r*.75))*side; dc=mix(dc,vec3(.135,.10,.062)*(.6+.8*wb.g),s*${f(o.base)}); }` : ''}
      ${o.moss ? `{ float s=smoothstep(.62,.80,wb.g*.45+wa.r*.55+.13*max(up,0.)+.17*low); dc=mix(dc,mix(vec3(.050,.062,.022),vec3(.105,.125,.045),wb.b),s*${f(o.moss)}); rg=max(rg,s); }` : ''}`, uni);
  },
};
