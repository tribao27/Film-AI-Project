import * as T from "three";
export function mountOrbit(host, motion, onFailure) {
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
  } catch {
    onFailure();
    return;
  }
  host.append(renderer.domElement);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(38, 1, 0.1, 55);
  camera.position.z = 4.5;
  const planet = new T.Group();
  scene.add(planet);
  const vert = `varying vec3 pt;varying vec3 n;varying vec3 view;
void main(){pt=position;n=normalMatrix*normal;vec4 v=modelViewMatrix*vec4(position,1.);view=-v.xyz;gl_Position=projectionMatrix*v;}`;
  const noise = `
float hash(vec3 p){
 p=fract(p*.1031);p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float noise3(vec3 p){
 vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1)),f.x),f.y),f.z);
}
float fractal(vec3 p){
 float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*noise3(p);p=p*2.13+vec3(1.7,2.1,5.4);a*=.49;}return s;
}`;
  function mesh(geom, shader, settings = {}) {
    const mat = new T.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: "varying vec3 pt;varying vec3 n;varying vec3 view;" + noise + shader,
      ...settings,
    });
    const obj = new T.Mesh(geom, mat);
    planet.add(obj);
    return obj;
  }
  const sphere = new T.SphereGeometry(1, 112, 72);
  const orb = mesh(
    sphere,
    `
void main(){
 vec3 norm=normalize(n),v=normalize(view);
 vec3 sun=normalize(vec3(1.,.75,-.28));
 float l=dot(norm,sun);
 float edge=1.-max(0.,dot(norm,v));
 float d=fractal(pt*3.);
 float r=fractal(pt*vec3(4.,17.,4.)+vec3(d*2.,d*4.,d));
 float q=fractal(pt*vec3(13.,97.,13.)+vec3(d*9.,r*3.,d));
 float storm=mix(r,q,.6);
 float flecks=noise3(pt*235.);
 vec3 clouds=mix(vec3(.038,.088,.154),vec3(.56,.84,.94),smoothstep(.2,.73,storm));
 clouds=mix(clouds,vec3(1.,.762,.49),smoothstep(.53,.66,storm));
 vec3 color=clouds*(.19+.95*smoothstep(-.3,.8,l))*(.86+flecks*.18);
 color+=vec3(.012,.019,.036);
 color*=1.-.53*smoothstep(.0,.7,-l);
 color+=vec3(.25,.44,.60)*pow(edge,3.)*.65;
 color=mix(color,vec3(1.,.54,.24),smoothstep(.24,.99,l)*.79);
 color+=vec3(1.,.82,.52)*smoothstep(.41,.89,l)*pow(edge,1.3)*1.55;
 gl_FragColor=vec4(color,1.);
}`,
  );
  const halo = mesh(
    sphere,
    `
void main(){float rad=length(cross(normalize(view),normalize(n)))*1.22;
 float e=exp(-abs(rad-1.)*21.)*(1.-smoothstep(1.,1.22,rad));
 float light=smoothstep(-.28,1.,dot(normalize(n),normalize(vec3(1.,.8,0.))));
 gl_FragColor=vec4(mix(vec3(.18,.49,.84),vec3(1.,.52,.2),light),e*(.24+light*.8));}`,
    { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
  );
  halo.scale.setScalar(1.22);
  const ring = mesh(
    new T.RingGeometry(1.23, 2.17, 240, 2),
    `
void main(){
 float r=length(pt.xy);
 float x=(r-1.23)/.94;
 float grit=hash(floor(pt*3000.));
 float a=noise3(vec3(x*109.,0.,0.))*.48+.2*grit+.45*noise3(vec3(x*21.,1.,.5));
 float speck=sin(x*970.)*.09+sin(x*339.)*.07;
 float bands=smoothstep(.005,.23,x)*(1.-smoothstep(.63,.99,x));
 bands*=1.-.9*smoothstep(.012,.019,.035-abs(x-.625));
 bands*=1.-.8*smoothstep(.0,.003,.008-abs(x-.34));
 float top=dot(normalize(pt),vec3(1.,0.,0.));
 vec3 clr=mix(vec3(.43,.62,.73),vec3(1.,.79,.53),.45+.32*sin(x*25.)+.18*top);
 float glow=pow(1.-abs(x-.46),14.);
 clr+=vec3(.48,.22,.08)*(glow+max(.0,top)*.4);
 gl_FragColor=vec4(clr,clamp(bands*(a+speck)*1.45+.4*smoothstep(.998,1.,sin(x*240.)),0.,.92));
}`,
    { transparent: true, side: T.DoubleSide, depthWrite: false },
  );
  ring.rotation.x = 1.775;
  const particles = [];
  for (let i = 0; i < 10500; i++) {
    const a = Math.random() * Math.PI * 2,
      r = 1.19 + Math.random() ** 0.85 * 1.03;
    particles.push(Math.cos(a) * r, Math.sin(a) * r, (Math.random() - 0.5) * 0.029);
  }
  const dust = new T.Points(
    new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(particles, 3)),
    new T.PointsMaterial({
      color: 0xffdebc,
      size: 0.005,
      opacity: 0.6,
      transparent: true,
      depthWrite: false,
    }),
  );
  ring.add(dust);
  const stars = [];
  for (let i = 0; i < 2900; i++)
    stars.push(Math.random() * 21 - 10.5, Math.random() * 10 - 5, -2 - Math.random() * 9);
  const sky = new T.Points(
    new T.BufferGeometry().setAttribute("position", new T.Float32BufferAttribute(stars, 3)),
    new T.PointsMaterial({ color: 0xc5e4ff, size: 0.016, opacity: 0.67, transparent: true }),
  );
  scene.add(sky);
  const moon = mesh(
    new T.SphereGeometry(0.117, 52, 36),
    `void main(){
float l=dot(normalize(n),normalize(vec3(.93,.56,-.1)));
float t=fractal(pt*72.);gl_FragColor=vec4(vec3(.054,.085,.125)+vec3(1.,.76,.5)*max(0.,l)*t*1.6,1.);}`,
  );
  moon.position.set(-1.27, 1.17, 0);
  let spin = motion,
    drag = null,
    turn = 0.2,
    goal = 0.36,
    pitch = 0,
    scroll = 0;
  let frame = 0;
  host.onpointerdown = (e) => {
    host.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY];
  };
  host.onpointermove = (e) => {
    if (!drag) return;
    const dx = e.clientX - drag[0],
      dy = e.clientY - drag[1];
    turn += dx * 0.014;
    goal += dx * 0.003;
    pitch = Math.max(-0.52, Math.min(0.5, pitch + dy * 0.006));
    drag = [e.clientX, e.clientY];
    draw();
  };
  host.onlostpointercapture = () => (drag = null);
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5, Math.sqrt(1150000 / w / h)));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    planet.scale.setScalar(Math.min(1, camera.aspect * 0.82));
    draw();
  }
  function draw() {
    planet.rotation.z = goal + Math.sin(scroll) * 0.058;
    planet.rotation.x = pitch;
    orb.rotation.y = turn;
    ring.rotation.z = turn * 0.32;
    sky.rotation.z = turn * 0.02;
    renderer.render(scene, camera);
  }
  const size = new ResizeObserver(resize);
  size.observe(host);
  let last = 0,
    visible = true;
  const observer = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
  observer.observe(host);
  function tick(t) {
    frame = requestAnimationFrame(tick);
    if (!visible || !spin || drag || t - last < 40) return;
    const dt = Math.min(t - last, 90);
    last = t;
    turn += dt * 0.000061;
    scroll += dt * 0.00028;
    draw();
  }
  resize();
  frame = requestAnimationFrame(tick);
  return {
    setSpin(value) {
      spin = value;
    },
    destroy() {
      cancelAnimationFrame(frame);
      size.disconnect();
      observer.disconnect();
      host.onpointerdown = host.onpointermove = host.onlostpointercapture = null;
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      renderer.domElement.remove();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
