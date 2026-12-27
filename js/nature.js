'use strict';
// Sky, sunlight, water and birds: everything around the island that is not ground, house or plant.

// Film curve of an old photograph: colours a little faded, whites that stay cream, shade that never goes quite black
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
  'vec3 CustomToneMapping( vec3 color ) { color*=toneMappingExposure; float l=dot(color,vec3(.2126,.7152,.0722)); color=max(mix(vec3(l),color,.90),0.); color=clamp((color*(2.51*color+.03))/(color*(2.43*color+.59)+.14),0.,1.); return color*vec3(.925,.875,.775)+vec3(.010,.010,.011); }');

const Nature = {
  HAZE: [.63, .685, .70], SUN: V3(.62, .60, .42).normalize(),
  // The sky is a photograph of a real one, faded a little and turned so that its sun stands where the light comes from
  sky(w, size = 1024) {
    const R = w.renderer, S = w.scene, sun = w.sunDir = this.SUN.clone(), H = this.HAZE, hz = `vec3(${H.map(v => v.toFixed(3))})`;
    const ph = w.pic.sky, el = Math.asin(sun.y), az = Math.atan2(sun.z, sun.x); ph.wrapS = THREE.RepeatWrapping; ph.colorSpace = THREE.NoColorSpace; ph.generateMipmaps = false; ph.minFilter = THREE.LinearFilter; ph.needsUpdate = true;
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: { s: { value: sun }, t: { value: ph } }, vertexShader: 'varying vec3 d; void main(){d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `
      varying vec3 d; uniform vec3 s; uniform sampler2D t;
      void main(){vec3 v=normalize(d); float e=asin(clamp(v.y,-1.,1.)), sd=max(dot(v,s),0.);
        e=e<${el.toFixed(4)}?e*${(.836 / el).toFixed(4)}:.836+(e-${el.toFixed(4)})*${((1.5708 - .836) / (1.5708 - el)).toFixed(4)};
        vec3 c=pow(texture2D(t,vec2(.595+(atan(v.z,v.x)-(${az.toFixed(4)}))/6.28319,1.-clamp((.5-e/3.14159)/.53,0.,.995))).rgb,vec3(2.4))*4.;
        c=mix(vec3(dot(c,vec3(.25,.6,.15))),c,.80)*vec3(1.52,1.44,1.30); c+=vec3(1.,.80,.52)*(pow(sd,6.)*.10+pow(sd,60.)*.3)+vec3(7.,5.8,4.)*smoothstep(.99945,.9998,sd);
        c=mix(${hz},c,smoothstep(0.,.13,v.y)); gl_FragColor=vec4(c,1.);}` });
    const sc = new THREE.Scene(); sc.add(new THREE.Mesh(new THREE.SphereGeometry(10, 40, 24), m)); const tm = R.toneMapping; R.toneMapping = THREE.NoToneMapping;
    const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType }); new THREE.CubeCamera(.1, 50, rt).update(R, sc); S.background = rt.texture;
    const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromCubemap(rt.texture).texture; pm.dispose(); R.toneMapping = tm; S.environmentIntensity = .62; S.fog = new THREE.Fog(new THREE.Color().setRGB(...H), 220, 1900);
    const L = w.sun = new THREE.DirectionalLight(0xffdfb4, 3.3); L.castShadow = true; const c = L.shadow.camera; c.left = c.bottom = -58; c.right = c.top = 58; c.near = 10; c.far = 320; L.shadow.mapSize.set(2048, 2048); L.shadow.bias = -.0004; L.shadow.normalBias = .05; S.add(L, L.target, new THREE.HemisphereLight(0xc4d0d8, 0x756c50, .62));
    // warm glare round the sun; trees and houses cover it
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,244,214,1)'); r.addColorStop(.12, 'rgba(255,232,180,.55)'); r.addColorStop(.4, 'rgba(255,214,150,.16)'); r.addColorStop(1, 'rgba(255,200,130,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    this.glare = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: .34 })); this.glare.scale.setScalar(560); this.glare.renderOrder = -1; S.add(this.glare);
  },

  // One big sheet. It knows how deep the bed is, so it is clear at the edge, turquoise in the shallows and dark far out, with foam that runs up the beach
  water(w) {
    const N = HN + 1, dp = new Uint16Array(N * N); for (let i = 0; i < N * N; i++) dp[i] = THREE.DataUtils.toHalfFloat(HGT[i]);
    const T = new THREE.DataTexture(dp, N, N, THREE.RedFormat, THREE.HalfFloatType); T.minFilter = T.magFilter = THREE.LinearFilter; T.needsUpdate = true; const n = w.tex.water_n; n.anisotropy = 8;
    const m = w.waterMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .24, metalness: 0, transparent: true, envMapIntensity: .8 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { tH: { value: T }, tN: { value: n }, uT: w.time }); s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = 'uniform sampler2D tH,tN; uniform float uT; varying vec3 vW; vec3 wN;\n' + s.fragmentShader.replace('#include <map_fragment>', `
        vec2 P=vW.xz; float far=length(cameraPosition-vW), dep=max(0.,-texture2D(tH,P/${HSIZE.toFixed(1)}+${(.5 + .5 / N).toFixed(5)}).r);
        vec3 a=texture2D(tN,P*.105+vec2(uT*.020,uT*.013)).xyz*2.-1., b=texture2D(tN,P.yx*.041+vec2(-uT*.011,uT*.009)).xyz*2.-1., c0=texture2D(tN,P*.0093+vec2(uT*.0022,-uT*.0016)).xyz*2.-1.;
        vec2 rp=(a.xy*.5+b.xy*.7)*mix(.52,.16,smoothstep(20.,420.,far))+c0.xy*.22; rp*=.35+.65*smoothstep(0.,1.6,dep); wN=normalize(vec3(rp.x,1.,rp.y));
        float dk=1.-exp(-dep*.62); vec3 col=mix(vec3(.105,.20,.155),vec3(.020,.075,.085),dk); col=mix(col,vec3(.026,.088,.108),smoothstep(300.,1500.,far)*.6);
        float ns=a.x*.5+b.y*.6+c0.x*.4, run=dep*4.6+ns*.9+uT*.75, ln=pow(max(0.,sin(run)),9.)*exp(-dep*1.55), edge=(1.-smoothstep(.02,.16+ns*.12,dep))*.7, foam=clamp((ln*.75+edge)*(.62+ns*.7),0.,1.)*smoothstep(260.,60.,far);
        foam=max(foam,smoothstep(.50,.80,a.x*.55+b.y*.55+c0.y*.35)*.22*smoothstep(1.,3.,dep)*smoothstep(200.,40.,far));
        diffuseColor=vec4(mix(col,vec3(.72,.72,.66),foam),max(mix(.30,.97,1.-exp(-dep*1.05)),foam*.92));`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness+smoothstep(30.,600.,far)*.14,.9,foam);')
        .replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(wN,0.)).xyz);');
    };
    const s = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000).rotateX(-Math.PI / 2), m); s.position.y = WATER_Y; s.receiveShadow = false; w.scene.add(s);
    // rings on the surface where feet, wheels and bullets touch it
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); for (const [r, a] of [[56, .8], [40, .45], [24, .25]]) { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = 5; g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); } const t = new THREE.CanvasTexture(cv);
    this.rings = Array.from({ length: 18 }, () => { const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); q.visible = false; q.renderOrder = 2; w.scene.add(q); return { m: q, t: 0 }; }); this.ri = 0;
  },
  ring(x, z, size = 1, life = 1.1) { const r = this.rings[this.ri = (this.ri + 1) % this.rings.length]; r.t = r.T = life; r.s = size; r.m.position.set(x, WATER_Y + .03, z); r.m.visible = true; },

  // Flocks that circle over the island, one draw call; the wings beat in the vertex shader
  birds(w) {
    const p = [0, 0, -.42, -.1, 0, .12, .1, 0, .12, 0, 0, .1, 0, 0, .42, .12, 0, .5], wing = s => p.push(0, 0, -.14, s * .62, 0, -.1, 0, 0, .14, s * .62, 0, -.1, s * 1.15, 0, .16, 0, 0, .14); wing(1); wing(-1); p.push(0, 0, .1, .12, 0, .5, -.12, 0, .5);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); const F = [[-60, 40, 95, 46, 14], [240, -170, 130, 40, 12], [-330, -210, 110, 52, 12], [START.x, START.z, 74, 34, 10], [330, 300, 120, 30, 10]], n = F.reduce((a, f) => a + f[4], 0);
    const m = new THREE.MeshBasicMaterial({ color: 0x2b2f33, side: 2 }), b = this.flock = new THREE.InstancedMesh(g, m, n), o = new THREE.Object3D(); let i = 0; m.onBeforeCompile = s => { s.uniforms.uT = w.time; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float id=float(gl_InstanceID), bt=sin(uT*(8.+mod(id,5.))+id*2.)*smoothstep(-.5,.4,sin(uT*.6+id)); transformed.y+=abs(position.x)*(.12+.62*bt); `).replace('#include <project_vertex>', `float R=instanceMatrix[0][0], dr=instanceMatrix[1][1], an=uT*(6.5/R)*dr+instanceMatrix[2][2]; vec3 q=transformed*1.25, f=vec3(-sin(an),0.,cos(an))*dr, rt=vec3(-f.z,0.,f.x); q.y-=q.x*.25*dr; vec3 wp=instanceMatrix[3].xyz+vec3(cos(an)*R,sin(uT*.5+id)*2.2,sin(an)*R)+rt*q.x-f*q.z+vec3(0.,q.y,0.); vec4 mvPosition=viewMatrix*vec4(wp,1.); gl_Position=projectionMatrix*mvPosition;`); };
    const M = new THREE.Matrix4(); for (const [x, z, y, r, c] of F) { const dir = hash2(x, z) > .5 ? 1 : -1; for (let k = 0; k < c; k++) { M.set(r + (hash2(k, x) - .5) * 22, 0, 0, x + (hash2(k, z) - .5) * 14, 0, dir, 0, y + (hash2(k, 5) - .5) * 14, 0, 0, hash2(x, k) * .45, z + (hash2(k, 7) - .5) * 14, 0, 0, 0, 1); b.setMatrixAt(i++, M); } } b.frustumCulled = false; w.scene.add(b);
  },
  update(w, dt, cam) { this.glare.position.copy(cam).addScaledVector(w.sunDir, 1200); for (const r of this.rings) if (r.t > 0) { r.t -= dt; const q = 1 - Math.max(0, r.t / r.T); r.m.scale.setScalar(r.s * (.15 + q * .85)); r.m.material.opacity = .55 * (1 - q); if (r.t <= 0) r.m.visible = false; } }
};
