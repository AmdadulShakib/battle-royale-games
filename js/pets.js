'use strict';
// Pets: small friends that walk beside their owner. Shapes with bones come from lib/pets/, coat, clothes, eyes and all movement are made here.
const PETS = {
  raja: { name: 'Raja', kind: 'Tiger cub', price: 0, rar: 3, skill: 'Tiger heart', n: [8, 12, 16, 20], desc: n => `Every enemy you take out gives you back <b>${n} HP</b>.`, acts: ['roar', 'sit', 'pounce'], skins: ['Bengal', 'Snow', 'Night Prowler'] },
  minu: { name: 'Minu', kind: 'Fishing cat', price: 300, rar: 1, skill: 'Soft landing', n: [30, 40, 50, 60], desc: n => `Falling from high up hurts you <b>${n}%</b> less.`, acts: ['wash', 'sit', 'leap'], skins: ['Marsh', 'Ginger', 'Midnight'] },
  hashu: { name: 'Hashu', kind: 'Goose', price: 400, rar: 1, skill: 'Second wind', n: [.8, 1, 1.3, 1.6], desc: n => `Below 80 HP you slowly heal <b>${n} HP</b> a second, once nobody has hit you for 5 seconds.`, acts: ['flap', 'peck', 'dance'], skins: ['White', 'Grey', 'Dark'] },
  banti: { name: 'Banti', kind: 'Monkey', price: 600, rar: 2, skill: 'Quick hands', n: [6, 9, 12, 15], desc: n => `Med kits, bandages and tea take <b>${n}%</b> less time.`, acts: ['wave', 'dance', 'flip'], skins: ['Forest', 'Silver', 'Golden'] },
  laali: { name: 'Laali', kind: 'Fox', price: 600, rar: 2, skill: 'Light paws', n: [2, 3, 4, 5], desc: n => `You run <b>${n}%</b> faster.`, acts: ['spin', 'bow', 'leap'], skins: ['Red', 'White', 'Ember'] },
  kalu: { name: 'Kalu', kind: 'Wolf dog', price: 800, rar: 3, skill: 'Guard dog', n: [40, 34, 28, 22], desc: n => `Barks when an enemy comes within 25 m and shows them for 4 seconds. Ready again after <b>${n} s</b>.`, acts: ['howl', 'paw', 'bow'], skins: ['Grey', 'Brown', 'Shadow'] },
  mithu: { name: 'Mithu', kind: 'Parrot', price: 900, rar: 3, skill: 'Supply bird', n: [8, 12, 16, 20], desc: n => `Brings you <b>${n} rounds</b> for the gun in your hands every 45 seconds.`, acts: ['flap', 'peck', 'dance'], skins: ['Green', 'Blue', 'Cream'] },
  bhola: { name: 'Bhola', kind: 'Baby elephant', price: 1200, rar: 4, skill: 'Thick skin', n: [10, 14, 18, 22], desc: n => `Grenades and explosions hurt you <b>${n}%</b> less.`, acts: ['toot', 'stomp', 'sit'], skins: ['Grey', 'Sand', 'Blue'] },
};
const PET_XP = [0, 300, 900, 2000], PET_SKIN = [0, 300, 600], petLevel = x => PET_XP.reduce((n, q, i) => x >= q ? i + 1 : n, 1);

// what a pet can do on command: seconds, then the pose at moment t (0..1) and s seconds
const PET_IDS = Object.keys(PETS), petOf = () => { const s = Save.d, id = PETS[s.pet] && s.petsown.includes(s.pet) ? s.pet : ''; return id && { id, skin: (s.petskin || {})[id] || 0, lv: petLevel((s.petxp || {})[id] || 0) }; };
// size of a pet next to a soldier; the shapes themselves are as big as on the pet page
const PET_SIZE = .62, matePets = () => { const me = petOf(); return ['kalu', 'laali', 'minu', 'mithu'].filter(i => !me || i !== me.id).slice(0, 3); };
const _u = (a, b, t) => smooth(a, b, t), hump = (a, b, c, d, t) => _u(a, b, t) * (1 - _u(c, d, t)), PET_ACTS = {
  sit: ['Sit', 4.2, (t, s) => ({ sit: hump(0, .14, .86, 1, t), wag: 1, tilt: .22 * hump(.3, .38, .6, .68, t), jaw: .3 * hump(.2, .3, .8, .9, t) })],
  roar: ['Roar', 2.6, (t, s) => ({ nod: .5 * hump(.0, .2, .3, .42, t) * -1 + .42 * hump(.3, .42, .8, .95, t), jaw: .85 * hump(.3, .4, .76, .9, t), shake: .05 * hump(.35, .45, .7, .8, t), bow: .14 * hump(.1, .3, .75, 1, t), say: .36 })],
  pounce: ['Pounce', 2.4, (t, s) => ({ bow: .34 * hump(.0, .25, .32, .4, t), wig: hump(.1, .2, .3, .36, t), hop: .55 * Math.sin(Math.PI * clamp((t - .36) / .3, 0, 1)), rock: .34 * Math.cos(Math.PI * clamp((t - .36) / .3, 0, 1)) * (t > .36 && t < .66 ? 1 : 0), wag: 1 })],
  howl: ['Howl', 4, (t, s) => ({ sit: hump(0, .16, .86, 1, t), nod: .75 * hump(.16, .32, .76, .9, t), jaw: .45 * hump(.24, .34, .7, .82, t), say: .28 })],
  spin: ['Spin', 1.9, (t, s) => ({ turn: Math.PI * 4 * smooth(.08, .9, t), go: hump(0, .15, .8, 1, t) * 2.2, bend: .5 * hump(.05, .2, .8, .95, t), wag: 1 })],
  bow: ['Play bow', 3, (t, s) => ({ bow: .5 * hump(0, .16, .8, .95, t), wag: 2.2, wig: hump(.2, .3, .7, .8, t), jaw: .35 * hump(.1, .2, .8, .9, t), nod: .2 * hump(0, .16, .8, .95, t), say: .3 })],
  paw: ['Give paw', 3.6, (t, s) => ({ sit: hump(0, .15, .87, 1, t), lift: hump(.2, .3, .72, .82, t) * (1 + .22 * Math.sin(s * 9)), tilt: .16 * hump(.25, .35, .7, .8, t), wag: 1 })],
  wash: ['Wash', 4.4, (t, s) => ({ sit: hump(0, .13, .88, 1, t), lift: 1.5 * hump(.16, .24, .8, .88, t), nod: hump(.18, .28, .78, .86, t) * (-.22 + .13 * Math.sin(s * 7)), tilt: .2 * hump(.18, .28, .78, .86, t), jaw: .16 * hump(.2, .3, .76, .84, t) })],
  leap: ['Leap', 1.7, (t, s) => ({ bow: .22 * hump(0, .2, .24, .32, t), hop: .5 * Math.sin(Math.PI * clamp((t - .28) / .42, 0, 1)), turn: Math.PI * 2 * smooth(.28, .7, t) })],
  toot: ['Trumpet', 3, (t, s) => ({ nod: .32 * hump(.08, .24, .78, .94, t), trunk: hump(.05, .28, .78, .95, t), ear: hump(.1, .25, .7, .9, t), jaw: .5 * hump(.2, .3, .75, .85, t), shake: .03 * hump(.3, .4, .7, .8, t), say: .3 })],
  stomp: ['Stomp', 2.8, (t, s) => ({ rock: .3 * hump(.05, .3, .42, .5, t), lift: .9 * hump(.08, .28, .42, .5, t), lift2: .9 * hump(.08, .28, .42, .5, t), trunk: .8 * hump(.05, .28, .5, .7, t), ear: hump(.1, .3, .6, .8, t), boom: .5 })],
  wave: ['Wave', 2.8, (t, s) => ({ armR: 2.5 * hump(0, .16, .84, 1, t), waveR: .5 * Math.sin(s * 11) * hump(.14, .22, .78, .86, t), tilt: .14 * hump(.1, .2, .8, .9, t), jaw: .3 * hump(.15, .25, .75, .85, t), say: .2 })],
  dance: ['Dance', 5, (t, s) => { const k = hump(0, .06, .94, 1, t), b = s * 7.4; return { hop: k * .05 * Math.abs(Math.sin(b)), side: k * .16 * Math.sin(b), armL: k * (1.2 + .9 * Math.sin(b)), armR: k * (1.2 - .9 * Math.sin(b)), twist: k * .5 * Math.sin(b), nod: k * .12 * Math.sin(b * 2), wag: 2, step: k }; }],
  flip: ['Backflip', 1.9, (t, s) => ({ sink: hump(0, .16, .2, .28, t) + .8 * hump(.7, .76, .8, .95, t), hop: .75 * Math.sin(Math.PI * clamp((t - .24) / .48, 0, 1)), flip: Math.PI * 2 * smooth(.26, .7, t), armL: 1.6 * hump(.1, .3, .7, .9, t), armR: 1.6 * hump(.1, .3, .7, .9, t) })],
  flap: ['Flap', 2.8, (t, s) => ({ flap: hump(.02, .16, .8, .95, t), hop: .22 * hump(.12, .35, .65, .85, t), nod: .22 * hump(.1, .2, .8, .9, t), jaw: .7 * hump(.15, .25, .75, .85, t), say: .2 })],
  peck: ['Peck', 2.8, (t, s) => ({ lean: hump(0, .15, .85, 1, t), nod: -.35 * hump(0, .15, .85, 1, t) * (1 + .5 * Math.sin(s * 13)), jaw: .25 * hump(.15, .2, .8, .85, t) * Math.max(0, Math.sin(s * 13)) })],
};

const Pets = {
  G: {}, wait: {},
  has(id) { return !!this.G[id]; },
  need(id) { return this.wait[id] || (this.wait[id] = Load.file(`lib/pets/${id}${Load.small ? '.s' : ''}.js`, 160, true).then(() => { this.read(id); }).catch(e => { delete this.wait[id]; throw e; })); },
  // 23 bytes a point: place, direction, kind of stuff, three masks and length of the coat, shade, bones
  read(id) {
    const o = Load.D['pet_' + id], u = raw64(o.d), d = new DataView(u.buffer), n = o.n, P = new Float32Array(n * 3), N = new Int8Array(n * 4), M = new Uint8Array(n * 4), Q = new Uint8Array(n * 4), B = new Uint8Array(n * 4), W = new Uint8Array(n * 4), I = new Uint16Array(raw64(o.i).buffer);
    for (let i = 0; i < n; i++) { const a = i * 23; for (let e = 0; e < 3; e++) { P[i * 3 + e] = d.getInt16(a + e * 2, true) / 32767 * o.mx; N[i * 4 + e] = d.getInt8(a + 6 + e); } Q[i * 4] = u[a + 9]; Q[i * 4 + 1] = u[a + 14]; for (let e = 0; e < 4; e++) { M[i * 4 + e] = u[a + 10 + e]; B[i * 4 + e] = u[a + 15 + e]; W[i * 4 + e] = u[a + 19 + e]; } }
    const at = { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(N, 4, true), aM: new THREE.BufferAttribute(M, 4, true), aQ: new THREE.BufferAttribute(Q, 4), skinIndex: new THREE.BufferAttribute(B, 4), skinWeight: new THREE.BufferAttribute(W, 4, true) }, make = (g, i) => { for (const k in at) g.setAttribute(k, at[k]); g.setIndex(new THREE.BufferAttribute(i, 1)); return g; };
    this.G[id] = { o, body: make(new THREE.BufferGeometry(), I), coat: n => { const g = make(new THREE.InstancedBufferGeometry(), I.subarray(0, o.nf)); g.instanceCount = n; return g; }, mats: {}, bones: o.bones, mx: o.mx }; delete o.d; delete o.i; delete Load.D['pet_' + id];
  },
  // a cube of random numbers: one look-up gives soft noise
  noise() { if (this.tn) return this.tn; const N = 32, d = new Uint8Array(N * N * N); for (let i = 0; i < d.length; i++) d[i] = hash2(i % 1021, 311 + (i / 1021 | 0)) * 255; const t = this.tn = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RedFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; },
  // the same colours for the skin (n = 0) and for the hairs above it (n layers)
  mat(id, skin, n) {
    const S = this.G[id], key = skin + '.' + n; if (S.mats[key]) return S.mats[key]; const o = S.o, pal = o.pal[skin] || o.pal[0], m = S.mats[key] = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: .75 }), U = { tN: { value: this.noise() }, uC: { value: pal.map(c => new THREE.Color(c)) }, uLen: { value: o.len }, uComb: { value: V3(...o.comb) }, uN: { value: Math.max(1, n) }, uPat: { value: o.pat || 0 }, uPup: { value: o.pup || 0 }, uWeave: { value: o.weave || 0 }, uFine: { value: o.fine || 1 } }; if (n) m.defines = { ...m.defines, COAT: 1 };
    m.customProgramCacheKey = () => 'pet' + (n ? 1 : 0); m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U); s.vertexShader = 'attribute vec4 aM,aQ; varying vec4 vM; varying vec3 vR,vRn; varying vec3 vQ; uniform float uLen,uN; uniform vec3 uComb;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        vM=aM; vR=position; vRn=normal; vQ=vec3(aQ.x,aQ.y/255.,0.);
        #ifdef COAT
        float sh=(uN-float(gl_InstanceID))/uN; vec3 nn=normalize(normal), cb=normalize(uComb-nn*dot(uComb,nn)+1e-4); transformed+=(nn*(sh-.32*sh*sh)+cb*sh*sh*.85)*uLen*aM.a; vQ.z=sh;
        #endif`);
      s.fragmentShader = `varying vec4 vM; varying vec3 vR,vRn,vQ; uniform vec3 uC[7]; uniform mediump sampler3D tN; uniform float uPat,uPup,uWeave,uFine; float rough=1.,metal=0.; vec3 glint=vec3(0.);
        float h3(vec3 p){ return textureLod(tN,(p+.5)/32.,0.).r; }
        float n3(vec3 x){ vec3 i=floor(x), f=x-i; return textureLod(tN,(i+f*f*(3.-2.*f)+.5)/32.,0.).r; }
        // how much of the dark colour the drawing of the coat puts here
        float marks(vec3 p,vec3 n,float w){ float ax=abs(p.x), res=0.;
          if(uPat<.5) res=0.; else if(uPat<1.5){ float hd=smoothstep(.10,.05,length(p.xz-vec2(0.,-.335))-.08)*step(.47,p.y), wb=n3(p*vec3(9.,9.,9.)+3.)*1.5+n3(p*24.)*.45; float along=mix(p.z*30.+p.y*5.,p.y*46.+p.z*10.,smoothstep(.26,.20,p.y)); along=mix(along,p.z*52.+ax*34.,hd); float s=abs(fract(along*.5+wb*.55)-.5)*2., br=smoothstep(.32,.62,n3(p*vec3(14.,8.,14.)+8.)+.12); float th=.36*mix(1.,.62,w)*br; res=smoothstep(th,th-.13,s)*mix(1.,.25,smoothstep(.35,.9,w)); }
          else if(uPat<2.5){ vec3 q=p*vec3(20.,20.,13.); q+=n3(p*22.)*.8; vec3 c=floor(q), f=fract(q)-.5; float r=h3(c); res=smoothstep(.40,.26,length(f+(r-.5)*.3))*step(.28,r)*mix(1.,.45,w); }
          else if(uPat<3.5){ float w1=n3(p*vec3(16.))*1.2+n3(p*40.)*.4, hd=smoothstep(.17,.13,length(p-vec3(0.,.52,-.28))); float s=abs(fract(mix(p.z*17.+p.y*4.,p.y*30.,smoothstep(.22,.17,p.y))+w1*.55)-.5)*2.; s=mix(s,abs(fract((ax*.75-p.z*.0)*24.+w1*.25)-.5)*2.+step(p.y,.55)*.3,hd); res=smoothstep(.40,.18,s)*.72*mix(1.,.12,smoothstep(.3,.8,w)); }
          else if(uPat<4.5){ float k=abs(n3(p*vec3(34.,60.,34.))-.5)*2., k2=abs(n3(p*vec3(80.,130.,80.))-.5)*2.; res=(smoothstep(.20,.0,k)*.13+smoothstep(.25,.0,k2)*.10+.24*n3(p*7.)+.10*n3(p*200.))*mix(1.,.3,w); }
          return res; }
        \n` + s.fragmentShader.replace('#include <color_fragment>', `
        { float part=floor(vQ.x+.5), px=length(fwidth(vR)), f1=smoothstep(.0085,.0030,px), f2=smoothstep(.0040,.0014,px), fz=.5+(n3(vR*190.*uFine)-.5)*.62*mix(.35,1.,f1)*(1.+.45*(1.-f2))+(n3(vR*430.*uFine)-.5)*.38*f2; vec3 c;
          #ifdef COAT
          if(vM.a<.02||part>.5) discard; float keep=smoothstep(.16,.84,fz); if(keep<vQ.z*.97) discard;
          #endif
          if(part<.5){ float j=(fz-.5)*.5, a=smoothstep(.34,.66,vM.x+j), b=smoothstep(.34,.66,vM.y+j), d=smoothstep(.34,.66,vM.z+j); c=mix(uC[0],uC[1],a); if(uPat>.5) c=mix(c,uC[2],marks(vR,vRn,a)); c=mix(c,uC[2],b); c=mix(c,uC[3],d); c*=.90+.22*n3(vR*26.)*1.; 
            #ifdef COAT
            c*=mix(.60,1.16,vQ.z)*(.86+.28*fz);
            #else
            c*=mix(1.,.62,vM.a);
            #endif
          }
          else if(part<1.5){ c=mix(uC[3],uC[2],vM.x); c*=.86+.28*n3(vR*160.); rough=.62; }
          else if(part<2.5){ float tr=smoothstep(.42,.58,vM.x); c=mix(uC[4],uC[5],tr); if(uWeave>.5&&vM.x<.5){ vec2 q=vec2(vR.x+vR.z,vR.y+vR.z*.3); if(uWeave<1.5){ vec2 g=abs(fract(q*24.)-.5); c=mix(c,uC[5],.62*max(smoothstep(.36,.40,g.x),smoothstep(.36,.40,g.y))); } else { vec2 g=fract(q*26.)-.5; float r=length(g), an=atan(g.y,g.x); c=mix(c,uC[5],smoothstep(.05,.0,abs(r-.24-.07*cos(an*6.))-.03)); } } c*=.84+.22*n3(vR*vec3(420.,420.,420.))+.12*n3(vR*30.); rough=.95; }
          else if(part<3.5){ c=mix(uC[5],uC[2],vM.x); c*=.8+.3*n3(vR*70.); rough=.5; metal=.35; }
          else if(part<4.5){ vec2 e=(vM.xy-.5)*2.; float r=length(e), an=atan(e.y,e.x); float pr=uPup<.5?r:length(e*vec2(uPup<1.5?2.3:1.,uPup<1.5?.78:1.)); c=uC[6]*(.62+.75*smoothstep(.15,.6,r))*(.82+.3*n3(vec3(an*7.,r*3.,1.))); c=mix(c,uC[6]*.25,smoothstep(.62,.74,r)); c=mix(c,vec3(.80,.76,.70),smoothstep(.76,.80,r)*step(.5,uPup)*0.+smoothstep(.80,.84,r)*.85); c=mix(c,vec3(.012),smoothstep(.36,.31,pr)); glint=vec3(1.)*(smoothstep(.17,.11,length(e-vec2(-.24,.30)))*.9+smoothstep(.10,.05,length(e-vec2(.24,-.22)))*.35); rough=.35; }
          else if(part<5.5){ c=mix(uC[3],uC[2],vM.x); c*=(1.-.5*vM.y)*(.84+.30*n3(vR*vec3(90.,240.,90.))); rough=.66; }
          else { c=vec3(.035,.05,.055)+.10*smoothstep(.45,.6,n3(vR*vec3(30.,22.,10.)+4.)); rough=.25; }
          float o=vQ.y; diffuseColor.rgb=c*mix(.42,1.,o); }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metal;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=glint;').replace('#include <opaque_fragment>', `
        if(vQ.x<.5){ float rim=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),3.); outgoingLight+=diffuseColor.rgb*rim*.30*vQ.y; }
        #include <opaque_fragment>`);
    }; return m;
  },
};

// One pet in the scene. pose() is asked every frame where it is and how fast it goes; act() plays something from PET_ACTS.
class Pet {
  constructor(scene, id, skin = 0, coat = 12) {
    const S = Pets.G[id]; this.id = id; this.S = S; this.scene = scene; this.kind = S.o.kind || 'quad'; this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; this.inn = new THREE.Group(); this.inn.rotation.order = 'YXZ'; this.root.add(this.inn); const B = this.b = {}, L = S.bones.map(([n, p, x, y, z]) => { const b = B[n] = new THREE.Bone(), q = p < 0 ? [0, 0, 0, 0, 0] : S.bones[p]; b.position.set(x - q[2], y - q[3], z - q[4]); b.rotation.order = 'YXZ'; b.at = [x, y, z]; if (p >= 0) B[q[0]].add(b); return b; });
    this.inn.add(L[0]); this.root.updateMatrixWorld(true); this.skel = new THREE.Skeleton(L); this.mesh = this.skin(S.body, Pets.mat(id, skin, 0)); this.mesh.castShadow = true; this.set = [id, skin]; this.layers = 0; this.fur(coat); scene.add(this.root);
    this.t = rnd(40); this.ph = 0; this.A = 0; this.blink = 1; this.look = [0, 0]; this.P = {}; const two = this.kind !== 'quad', J = n => [0, 1, 2, 3].map(k => B[n + k]).filter(Boolean), an = (a, b) => Math.atan2(b[2] - a[2], a[1] - b[1]), le = (a, b) => Math.hypot(b[2] - a[2], a[1] - b[1]);
    this.legs = (two ? ['LL', 'LR'] : ['FL', 'FR', 'HL', 'HR']).map((n, i) => { const j = J(n), a = j.slice(two ? 0 : 1).map(b => b.at); return { j, k: two ? 0 : 1, o: j[0].at, e: a[0], h: a[2], a1: an(a[0], a[1]), a2: an(a[1], a[2]), l1: le(a[0], a[1]), l2: le(a[1], a[2]), s: two ? (this.kind === 'bird' ? 1 : -1) : i < 2 ? -1 : 1, up: 0, z: 0 }; });
  }
  skin(g, m) { const o = new THREE.SkinnedMesh(g, m); o.receiveShadow = true; o.frustumCulled = false; this.root.add(o); o.bind(this.skel, new THREE.Matrix4()); return o; }
  fur(n) { if (n === this.layers) return; if (this.hair) { this.root.remove(this.hair); this.hair.geometry.dispose(); this.hair = null; } this.layers = n; if (n && this.S.o.nf) this.hair = this.skin(this.S.coat(n), Pets.mat(this.set[0], this.set[1], n)); }
  wear(skin) { this.set[1] = skin; this.mesh.material = Pets.mat(this.id, skin, 0); if (this.hair) this.hair.material = Pets.mat(this.id, skin, this.layers); }
  act(n) { if (!PET_ACTS[n]) return; this.do = { n, t: 0 }; }
  dispose() { this.scene.remove(this.root); if (this.hair) this.hair.geometry.dispose(); this.skel.dispose(); }
  get tall() { return this.b.head.at[1] + .18; }
  // o: x y z yaw, speed (m/s along yaw), turn (rad/s), look [yaw, pitch], fly
  update(dt, o) {
    const B = this.b, t = this.t += dt; let P = {}; if (this.do) { const [, len, f] = PET_ACTS[this.do.n]; this.do.t += dt; const k = this.do.t / len; if (k >= 1) this.do = null; else { P = f(k, this.do.t); if (P.say && k > P.say && !this.do.said) { this.do.said = 1; if (this.onSay) this.onSay(); } } } this.P = P;
    const sc = this.root.scale.x, v = Math.max((o.speed || 0) / sc, P.go || 0), q = Math.min(1, dt * 8); this.A = lerp(this.A, Math.min(1, v / .5 + Math.min(1, Math.abs(o.turn || 0) * .4)), q); this.root.position.set(o.x, o.y + (P.hop || 0) * sc, o.z); this.root.rotation.set(0, o.yaw + (P.turn || 0), 0); this.inn.rotation.set(0, 0, 0); this.inn.position.set(0, 0, 0);
    // eyes: a blink now and then
    if ((this.nextB = (this.nextB ?? 1) - dt) < 0) { this.bl = .16; this.nextB = rnd(1.6, 5); } this.bl = Math.max(0, (this.bl || 0) - dt); const bk = Math.sin(clamp(this.bl / .16, 0, 1) * Math.PI), lid = lerp((this.S.o.lid || .5) + (P.jaw > .5 ? -.12 : 0), -.85, Math.max(bk, P.shut || 0)); if (B.lidL) B.lidL.rotation.x = B.lidR.rotation.x = lid;
    if (!o.look && (this.nextL = (this.nextL ?? 0) - dt) < 0) { this.want = [rnd(-.55, .55), rnd(-.12, .16)]; this.nextL = rnd(1.2, 3.6); } const w = o.look || (v > 1.5 ? [0, 0] : this.want), lq = Math.min(1, dt * 4.5); this.look[0] = lerp(this.look[0], P.nod || P.sit ? w[0] * .4 : w[0], lq); this.look[1] = lerp(this.look[1], w[1], lq);
    if (this.kind === 'quad') this.four(dt, v, o, P, t); else this.two(dt, v, o, P, t);
    if (B.jaw) B.jaw.rotation.x = -(P.jaw || 0) * .75 - (v > 3 ? .16 + .05 * Math.sin(t * 13) : 0) - (this.kind === 'quad' && !P.jaw ? .015 + .015 * Math.sin(t * 2.4) : 0);
    const tw = smooth(.93, 1, Math.sin(t * 1.7 + 1)) * Math.sin(t * 38) * .16, fl = this.S.o.flap || 0, ef = fl ? (.16 + .14 * Math.sin(t * 1.6)) * fl + (P.ear || 0) * .9 + this.A * .08 * Math.sin(this.ph * 12.5) : 0; if (B.earL) { B.earL.rotation.set((v > 3 && !fl ? .5 : 0) - (P.jaw > .5 ? -.35 : 0), ef, tw * .5); B.earR.rotation.set((v > 3 && !fl ? .5 : 0) - (P.jaw > .5 ? -.35 : 0), -ef, -tw * .7); }
  }
  // a leg of two bones: from the joint to a foot that must be at (y, z) of the ground; r0 = turn already made above it, (cr, sr, by, bz) = lean and shift of the whole body
  reach(L, sw, y, z, cr, sr, by, bz) {
    const o = L.o, dy = L.e[1] - o[1], dz = L.e[2] - o[2], c = Math.cos(-sw), s = Math.sin(-sw), ey = o[1] + dy * c - dz * s, ez = o[2] + dy * s + dz * c, wy = y - by, wz = z - bz, ty = wy * cr + wz * sr, tz = -wy * sr + wz * cr, ry = ty - ey, rz = tz - ez, d = clamp(Math.hypot(ry, rz), Math.abs(L.l1 - L.l2) + .012, (L.l1 + L.l2) * .9985), ba = Math.atan2(rz, -ry), al = Math.acos(clamp((L.l1 * L.l1 + d * d - L.l2 * L.l2) / (2 * L.l1 * d), -1, 1)), be = Math.acos(clamp((L.l2 * L.l2 + d * d - L.l1 * L.l1) / (2 * L.l2 * d), -1, 1)), a1 = ba + L.s * al, a2 = ba - L.s * be, r0 = L.k ? -sw : 0, r1 = L.a1 - a1; if (L.k) L.j[0].rotation.x = r0; L.j[L.k].rotation.x = r1 - r0; L.j[L.k + 1].rotation.x = L.a2 - a2 - r1; return L.a2 - a2;
  }
  // walk, trot, gallop
  four(dt, v, o, P, t) {
    const B = this.b, A = this.A, z = this.S.o.big || 1, tr = smooth(1.1, 1.9, v / z), ga = smooth(3, 4.2, v / z), str = lerp(lerp(.30 + v * .32, .48 + v * .17, tr), .85 + v * .16, ga), duty = lerp(lerp(.64, .5, tr), .34, ga), W2 = Math.PI * 2; this.ph = (this.ph + dt * (v / str + (v < .4 ? Math.min(1.4, Math.abs(o.turn || 0) * .5) : 0))) % 1; const p = this.ph, wave = (k, f) => Math.sin((p * k + f) * W2);
    const sit = P.sit || 0, bow = P.bow || 0, by = A * lerp(lerp(.006 * wave(2, 0), .016 * wave(2, .1), tr), .032 * wave(1, .55), ga) - A * .014 + (1 - A) * .0035 * Math.sin(t * 2.1) - sit * .108 * z - bow * .30 * this.legs[0].l1 * (this.legs[0].l1 + this.legs[0].l2) / .16 - (P.sink || 0) * .05, bz = -sit * .235 * z + bow * .02, rock = A * ga * .11 * wave(1, .3) + sit * .64 - bow * .62 + (P.rock || 0) + (o.fly ? .1 : 0), cr = Math.cos(rock), sr = Math.sin(rock);
    this.inn.position.set(0, by, bz); this.inn.rotation.x = rock; this.inn.rotation.z = (P.side || 0) + (P.shake || 0) * Math.sin(t * 60); B.hips.rotation.set(A * ga * .16 * wave(1, .05), (P.wig || 0) * .16 * Math.sin(t * 17) + (P.bend || 0) * -.5, A * (1 - ga) * .05 * wave(1, 0)); B.chest.rotation.set(-A * ga * .30 * wave(1, .05), (P.bend || 0) * .9, -A * (1 - ga) * .07 * wave(1, 0));
    const F = [.25, .75, 0, .5], T = [0, .5, .5, 0], G = [.45, .57, 0, .11], S = Math.min(.42 * z, str * duty); this.legs.forEach((L, i) => {
      const off = ga > .5 ? G[i] : tr > .5 ? T[i] : F[i], f = (p - off + 2) % 1, fr = i < 2; let zz, y = 0; if (f < duty) zz = (f / duty - .5) * S; else { const k = (f - duty) / (1 - duty), e = k * k * (3 - 2 * k); zz = (.5 - e) * S; y = Math.sin(Math.PI * Math.pow(k, .8)) * lerp(lerp(.045, .075, tr), .12, ga) * z; } zz *= A; y *= A; if (P.hop > .02) { zz = fr ? -.10 : .14; y = .07; }
      const kq = Math.min(1, dt * lerp(12, 30, A)); L.z = lerp(L.z, zz, kq); L.up = lerp(L.up, y, kq); let fy = L.h[1] + L.up, fz = L.h[2] + L.z; if (!fr) { fz -= sit * .13 * z; } else { fz += sit * -.0 - bow * .11 * z; } const li = i === 1 ? P.lift || 0 : i === 0 ? P.lift2 || 0 : 0; fy += li * .15 * z; fz -= li * .10 * z;
      const sw = clamp(L.z * (fr ? 1.5 : 1.1), -.5, .5) + li * -.5 + (fr ? sit * -.25 - bow * .55 : -sit * .75), r = this.reach(L, sw, fy, fz, cr, sr, by, bz); L.j[3].rotation.x = -r - rock + clamp(L.up * 7, 0, .8) * (fr ? -1 : -1) - li * .7;
    });
    const nod = A * lerp(.045 * wave(2, .15), .07 * wave(1, .75), ga) + (P.nod || 0) - rock * .92 * (P.rock ? .7 : 1), y1 = this.look[0], x1 = this.look[1]; B.neck.rotation.set(nod * .5 + x1 * .4 + (1 - A) * .02 * Math.sin(t * 1.1), y1 * .5, 0); B.head.rotation.set(nod * .5 + x1 * .6 - A * ga * .08, y1 * .6, (P.tilt || 0) + (1 - A) * .06 * Math.sin(t * .43));
    const wg = (P.wag || 0) * .5 + (1 - A) * .22, ws = P.wag ? 11 : 1.8, up = this.S.o.tailUp || 0; for (let i = 0; B['tail' + i]; i++) B['tail' + i].rotation.set((i ? .0 : up * sit) + A * ga * (.16 - i * .05) + .06 * Math.sin(t * 1.3 - i) - (i === 0 ? sit * .55 : 0), wg * (.5 + i * .22) * Math.sin(t * ws - i * .7) + A * .12 * wave(1, -i * .13), 0);
    if (B.nose0) { const u = P.trunk || 0; for (let i = 0; B['nose' + i]; i++) B['nose' + i].rotation.set(.07 * Math.sin(t * 1.2 - i * .6) + A * .08 * wave(1, -i * .12) + u * [.75, .85, .7, .5][i], .08 * Math.sin(t * .9 - i * .7), 0); }
  }
  // on two feet
  two(dt, v, o, P, t) {
    const B = this.b, A = this.A, bird = this.kind === 'bird', fly = this.fl = lerp(this.fl || 0, o.fly ? 1 : 0, Math.min(1, dt * 5)), h = this.legs[0].l1 + this.legs[0].l2, ru = smooth(2.2, 3.6, v), str = lerp(h * 1.5 + v * .12, h * 2.4 + v * .13, ru), duty = lerp(.6, .4, ru), W2 = Math.PI * 2; this.ph = (this.ph + dt * (v / str + (v < .4 ? Math.min(1.4, Math.abs(o.turn || 0) * .5) : 0) + (P.step || 0) * 1.18)) % 1; const p = this.ph, wave = (k, f) => Math.sin((p * k + f) * W2), G = A * (1 - fly);
    const by = G * (.014 * wave(2, .1) * (1 + ru) - .012) + (1 - A) * .003 * Math.sin(t * 2.2) - (P.sink || 0) * .07 + fly * .05 * Math.sin(t * 5.2), lean = -G * (bird ? .10 : .05 + .22 * ru) - (P.lean || 0) * .42 - fly * .55, cr = Math.cos(lean), sr = Math.sin(lean), fp = P.flip || 0;
    this.inn.position.set(0, by, 0); this.inn.rotation.set(lean, 0, G * (bird ? .13 : .04) * wave(1, 0) + (P.side || 0)); if (fp) { const c = B.chest.at[1] * .85, a = lean + fp; this.inn.rotation.x = a; this.inn.position.set(0, by + c - c * Math.cos(a), -c * Math.sin(a)); }
    this.legs.forEach((L, i) => { const f = (p + i * .5) % 1, st = Math.max(A, P.step || 0), S = Math.min(h * 1.7, str * duty) * (P.step && v < .3 ? .15 : 1); let z, y = 0; if (f < duty) z = (f / duty - .5) * S; else { const k = (f - duty) / (1 - duty), e = k * k * (3 - 2 * k); z = (.5 - e) * S; y = Math.sin(Math.PI * k) * h * lerp(.2, .42, ru); } z *= st; y *= st; if (P.hop > .02 || fp) { z = 0; y = h * .3; } if (fly > .1) { z = lerp(z, .06, fly); y = lerp(y, h * .45, fly); } const kq = Math.min(1, dt * 26); L.z = lerp(L.z, z, kq); L.up = lerp(L.up, y, kq); const r = this.reach(L, 0, L.h[1] + L.up, L.h[2] + L.z, fp ? 1 : cr, fp ? 0 : sr, by, 0); L.j[2].rotation.x = -r - (fp ? 0 : lean) - clamp(L.up / h * 1.6, 0, .9) - fly * .6; });
    B.chest.rotation.set((P.lean || 0) * -.25, G * .22 * wave(1, .25) + (P.twist || 0), 0); const nd = (P.nod || 0) - lean * .9 + (P.lean || 0) * -.1, y1 = this.look[0], hb = bird ? G * .16 * wave(2, .2) : 0; if (B.neck2) B.neck2.rotation.set(nd * .35 + this.look[1] * .3 - hb, y1 * .3, 0); B.neck.rotation.set(nd * .35 + this.look[1] * .3 + hb, y1 * .35, 0); B.head.rotation.set(nd * (B.neck2 ? .3 : .6) + this.look[1] * .4, y1 * .55, (P.tilt || 0) + (1 - A) * .08 * Math.sin(t * .5) - this.inn.rotation.z * .7);
    if (bird) { const f = Math.max(P.flap || 0, fly), a = f * (.95 + .85 * Math.sin(t * lerp(21, 17, fly))) + G * ru * .5 + (1 - f) * .04 * Math.sin(t * 1.9) + ((P.armL || 0) + (P.armR || 0)) * .3; for (const [n, s] of [['L', 1], ['R', -1]]) { const e = P['arm' + n] || 0, k = a + e * .5; B['A' + n + 0].rotation.set(0, 0, s * k); B['A' + n + 1].rotation.set(0, 0, s * f * (.35 + .55 * Math.sin(t * 17 - 1.1))); } }
    else for (const [n, s] of [['L', 1], ['R', -1]]) { const e = P['arm' + n] || 0, sw = G * lerp(.55, .95, ru) * wave(1, n === 'L' ? .75 : .25), w = P['wave' + n] || 0; B['A' + n + 0].rotation.set(sw * (1 - Math.min(1, e)), 0, s * (e + (1 - A) * .03 * Math.sin(t * 1.6))); B['A' + n + 1].rotation.set(G * lerp(.35, 1.2, ru) + .12, 0, s * (w + e * .12)); }
    for (let i = 0; B['tail' + i]; i++) B['tail' + i].rotation.set((bird ? 0 : .05) * Math.sin(t * 1.4 - i * .7), ((P.wag || 0) * .3 + .14) * Math.sin(t * (P.wag ? 9 : 1.6) - i * .6) + G * .1 * wave(1, -i * .1), 0);
  }
}

// The pets of a match: each one keeps to the left of its owner, runs after them, and waits out of sight while they fly, climb or drive
class PetPack {
  constructor(game) { this.g = game; this.L = []; }
  clear() { for (const p of this.L) if (p.pet) p.pet.dispose(); this.L = []; }
  add(a, id, skin) { const o = { a, id, skin, pet: null, x: 0, y: 0, z: 0, yaw: 0, v: 0, on: 0, idle: 0, next: rnd(5, 11), hurry: 0, fly: 0, T: 0 }; this.L.push(o); Pets.need(id).then(() => { if (this.L.includes(o)) { o.pet = new Pet(this.g.scene, id, skin, 0); o.pet.root.visible = false; o.pet.onSay = () => Sound.pet(id, o.pet.root.position); } }).catch(() => { }); }
  // the player's own and those of the squad
  start() {
    this.clear(); const G = this.g, me = petOf(); if (me && !Save.d.set.nopet) { this.add(G.player, me.id, me.skin); G.player.pet = me; } else G.player.pet = me || null; if (!G.squadMode) return; const L = matePets(); G.actors.slice(1, CFG.SQUAD).forEach((a, i) => this.add(a, L[i], i === 1 ? 1 : 0));
  }
  cheer(a) { const o = this.L.find(o => o.a === a); if (o && o.pet && o.on > .9 && o.v < 1) o.pet.act(PETS[o.id].acts[0]); }
  update(dt) {
    const G = this.g, C = G.camera.position; for (const o of this.L) {
      const p = o.pet, a = o.a; if (!p) continue; const air = PETS[o.id] === PETS.mithu, d0 = a.pos.distanceTo(C), show = a.alive && (a.state === 'ground' || a.state === 'knocked' || a.state === 'climb') && d0 < (a === G.view ? 42 : [32, 24, 16][G.tier]) && !(G.scoped && a === G.view); if (!a.alive || a.state === 'plane') { o.on = 0; p.root.visible = false; continue; }
      const c = Math.cos(a.yaw), s = Math.sin(a.yaw), tx = a.pos.x - c * .95 - s * .1, tz = a.pos.z + s * .95 - c * .1; let dx = tx - o.x, dz = tz - o.z, d = Math.hypot(dx, dz); const lost = d > 13 || Math.abs(a.pos.y - o.y) > 3.2; if (!show) { o.on = Math.max(0, o.on - dt * 6); if (o.on <= 0 || lost) { o.on = 0; p.root.visible = false; continue; } }
      else if (o.on <= 0 || lost) { if (a.state !== 'ground' || !a.grounded) { o.on = 0; p.root.visible = false; continue; } const q = { x: tx, y: a.pos.y, z: tz }; Col.resolve(q, .26, .6); o.x = q.x; o.z = q.z; o.y = Col.ground(q.x, q.z, a.pos.y + .3); if (Math.abs(o.y - a.pos.y) > 1.2) { o.x = a.pos.x; o.z = a.pos.z; o.y = a.pos.y; } o.yaw = a.yaw; o.v = 0; o.on = .01; if (d0 < 30) for (let i = 0; i < 5; i++) G.fx.puff(o.x + rnd(-.2, .2), o.y + rnd(.1, .4), o.z + rnd(-.2, .2), { c: '#c9b79a', s: .16, g: 1.6, t: .4, v: .6, vy: .4, o: .3 }); dx = dz = d = 0; } else o.on = Math.min(1, o.on + dt * 4);
      // hurry after the owner, slow down near the place, stand still while they do
      const run = a.speed > 1.2, go = o.v > .2 ? .22 : run ? .35 : 1.1, pull = d < go && !run ? 0 : run ? 2.4 : 2.6 * smooth(0, .4, d); let wx = dx * pull + (run ? a.vx || 0 : 0), wz = dz * pull + (run ? a.vz || 0 : 0); const wl = Math.hypot(wx, wz), cap = Math.min(1, 9.6 / (wl || 1)), q0 = Math.min(1, dt * 8); o.vx = lerp(o.vx || 0, wx * cap, q0); o.vz = lerp(o.vz || 0, wz * cap, q0); o.v = Math.hypot(o.vx, o.vz); if (o.v < .07) o.v = o.vx = o.vz = 0;
      const face = o.v > .4 ? Math.atan2(-o.vx, -o.vz) : a.yaw, turn = angDiff(face, o.yaw), k = clamp(turn * Math.min(1, dt * (o.v > .4 ? 9 : 2.2)), -dt * 9, dt * 9); if (o.v > .4 || Math.abs(turn) > .7 || o.tw) { o.yaw += k; o.tw = Math.abs(turn) > .12; }
      if (o.v) { const q = { x: o.x + o.vx * dt, y: o.y, z: o.z + o.vz * dt }; Col.resolve(q, .24, .55); o.x = q.x; o.z = q.z; } const gy = Math.max(Col.ground(o.x, o.z, o.y + .45), air ? 0 : -.3), fall = o.y - gy; o.y = fall > .5 ? o.y - Math.min(fall, dt * 7) : lerp(o.y, gy, Math.min(1, dt * 14));
      o.idle = o.v || p.do ? 0 : o.idle + dt; if (o.idle > o.next) { o.idle = 0; o.next = rnd(7, 15); p.act(pick(PETS[o.id].acts)); } if (a === G.player && a.petCall) { a.petCall = 0; p.act(PETS[o.id].acts[0]); }
      const e = Math.hypot(o.x - C.x, o.y + .4 - C.y, o.z - C.z) / (G.zoom || 1); o.fly = lerp(o.fly, air && (o.v > 1.2 || fall > .5) ? 1 : 0, Math.min(1, dt * 5)); const near = e < 1.1; p.root.visible = !near; if (near) continue; const mine = a === G.view; p.fur(e > (mine ? [14, 10, 7] : [6, 5, 0])[G.tier] ? 0 : mine ? [6, 5, 4][G.tier] : 4); p.mesh.castShadow = e < [26, 16, 9][G.tier]; const z = smooth(0, 1, o.on); p.root.scale.setScalar(Math.max(.01, z * PET_SIZE)); const la = o.v < .3 && !p.do ? [clamp(angDiff(Math.atan2(-(a.pos.x - o.x), -(a.pos.z - o.z)), o.yaw), -.9, .9) * (Math.sin(p.t * .45) > .2 ? 1 : 0), .12] : null; p.update(dt, { x: o.x, y: o.y + o.fly * .8, z: o.z, yaw: o.yaw, speed: o.v, turn: k / Math.max(dt, .001), look: la, fly: air && o.fly > .3 });
    }
  }
  // the skill of the player's pet; everything that works by itself over time
  help(dt) {
    const G = this.g, a = G.player, t = a.pet; if (!t || G.phase !== 'play' || !a.alive || !a.fit) return; const n = PETS[t.id].n[t.lv - 1]; if (t.id === 'hashu' && a.hp < 80 && G.time - (a.lastHit ?? -99) > 5) a.hp = Math.min(80, a.hp + n * dt);
    if (t.id === 'mithu' && (t.T = (t.T ?? 45) - dt) <= 0) { t.T = 45; const g = a.gun; if (g && a.inv[GUNS[g.id].ammo] < 180) { a.inv[GUNS[g.id].ammo] += n; G.ui.toast(`${petName(t.id)} brought ${n} rounds`); Sound.pet('mithu', a.pos); this.cheer(a); } }
    if (t.id === 'kalu' && (t.T = (t.T || 0) - dt) <= 0) { t.T = .5; let b = null, m = 25; for (const x of G.actors) if (x.alive && x.squad !== a.squad && x.state !== 'plane' && x.state !== 'sky' && x.state !== 'chute') { const d = x.pos.distanceTo(a.pos); if (d < m) { m = d; b = x; } } if (b) { b.marked = Math.max(b.marked || 0, 4); t.T = n; G.ui.toast(`${petName('kalu')} smells an enemy, ${Math.round(m)} m`); Sound.pet('kalu', a.pos); this.cheer(a); } }
  }
}
const petName = id => (Save.d.petname || {})[id] || PETS[id].name;
// how much the pet of an actor gives, 0 when it is another pet
const petGift = (a, id) => a.pet && a.pet.id === id ? PETS[id].n[a.pet.lv - 1] : 0;
