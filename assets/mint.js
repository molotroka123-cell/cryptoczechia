(function(){var box=document.querySelector("[data-mint]");if(!box)return;var CFG;try{CFG=JSON.parse(box.getAttribute("data-mint"));}catch(e){return;}
var q=box.querySelector(".mnt-row input"),f=box.querySelector(".mnt-fee input"),fo=box.querySelector("output"),out=box.querySelector(".mnt-out b"),say=box.querySelector(".mnt-say"),take=box.querySelector(".fee-take b"),rail=box.querySelector(".fee-rail"),calm=matchMedia("(prefers-reduced-motion: reduce)").matches,note=box.querySelector(".mnt-note"),btns=[].slice.call(box.querySelectorAll("[data-c]")),coin="BTC",loc={ru:"ru-RU",cs:"cs-CZ",en:"en-GB"}[CFG.lang];var noteTxt=note.textContent;function amount(){var s=q.value.replace(/[\s\u00a0\u202f]/g,"");if(CFG.lang==="en"&&/^[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/.test(s))s=s.replace(/,/g,"");s=s.replace(",",".");return/^\d*\.?\d*$/.test(s)&&/\d/.test(s)?parseFloat(s):NaN;}
function rate(){var p=CFG.px[coin],k=p.toLocaleString(loc,{maximumFractionDigits:p<1000?2:0});return"1\u00a0"+coin+"\u00a0= "+(CFG.lang==="en"?"CZK\u00a0"+k:k+"\u00a0Kč")+". ";}
function sum(){var v=amount(),fee=+f.value;fo.textContent=fee.toLocaleString(loc)+"\u00a0%";f.setAttribute("aria-valuetext",fo.textContent);rollTo(fee/10);var bad=!isFinite(v)?CFG.bad:v>21e6?CFG.big:"";box.classList.toggle("is-bad",!!bad);note.textContent=bad||rate()+noteTxt;if(bad){clearTimeout(sum.t);say.textContent=bad;q.setAttribute("aria-invalid","true");return;}q.removeAttribute("aria-invalid");var all=v*CFG.px[coin],net=Math.round(all*(1-fee/100));tick(out,net);tick(take,Math.round(all)-net);clearTimeout(sum.t);sum.t=setTimeout(function(){say.textContent=czk(net);},700);}
function czk(n){var k=Math.round(n).toLocaleString(loc);return CFG.lang==="en"?"CZK\u00a0"+k:k+"\u00a0Kč";}
function tick(el,to){cancelAnimationFrame(el._f||0);if(to===null){el._v=null;return;}var a=el._v,t0=performance.now();if(a==null||calm||a===to){el._v=to;el.textContent=czk(to);return;}
(function go(n){var p=Math.max(0,Math.min(1,(n-t0)/420)),e=1-Math.pow(1-p,3);el._v=p<1?a+(to-a)*e:to;el.textContent=czk(el._v);if(p<1)el._f=requestAnimationFrame(go);})(t0);}
var rp=0,rv=0,rt=0,rf=0,rl=0;function place(){var w=rail.clientWidth-44;rail.style.setProperty("--x",(rp*w).toFixed(2)+"px");rail.style.setProperty("--p",Math.max(0,Math.min(1,rp)).toFixed(4));rail.style.setProperty("--a",(rp*w/22).toFixed(3)+"rad");}
function rollTo(p){rt=p;if(calm){rp=p;place();return;}if(!rf){rl=0;rf=requestAnimationFrame(roll);}}
function roll(n){var dt=rl?Math.min(.032,(n-rl)/1000):.016;rl=n;rv+=((rt-rp)*420-rv*30)*dt;rp+=rv*dt;if(Math.abs(rt-rp)<.0006&&Math.abs(rv)<.004){rp=rt;rv=0;rf=0;place();return;}place();rf=requestAnimationFrame(roll);}
new ResizeObserver(place).observe(rail);q.addEventListener("input",sum);f.addEventListener("input",sum);btns.forEach(function(b){b.addEventListener("click",function(){coin=b.getAttribute("data-c");btns.forEach(function(o){o.setAttribute("aria-pressed",o===b?"true":"false");});sum();});});function live(){fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum,usd-coin&vs_currencies=czk").then(function(r){return r.ok?r.json():null;}).then(function(j){if(!j||!j.bitcoin||!(j.bitcoin.czk>0))return;[["BTC","bitcoin"],["ETH","ethereum"],["USDC","usd-coin"]].forEach(function(p){if(CFG.px[p[0]]&&j[p[1]]&&j[p[1]].czk>0)CFG.px[p[0]]=j[p[1]].czk;});noteTxt=CFG.note.replace("{at}",new Date().toLocaleString(loc,{timeZone:"Europe/Prague",day:"numeric",month:"numeric",year:"numeric",hour:"2-digit",minute:"2-digit"}));sum();}).catch(function(){});}
sum();var cv=box.querySelector("canvas"),gl=null,U={},W,H,mob,scale=matchMedia("(pointer: coarse)").matches?.72:1,T=0,END=12.6,run=0,on=false,A=0,B=0,prev=0,slow=0,seen=0,still=matchMedia("(prefers-reduced-motion: reduce)").matches,again=box.querySelector(".mnt-again"),raf=0;var VS="#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";var FS=`#version 300 es
precision highp float;
uniform vec2 R;uniform vec2 C;uniform float T,Z,A,B;uniform sampler2D E;out vec4 O;
const float PI=3.14159265;
float h1(float n){return fract(sin(n)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+17.;a*=.5;}return s;}
float smn(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float ss(float a,float b,float x){return smoothstep(a,b,x);}
float pour(){return ss(.35,.8,T)*(1.-ss(4.3,4.75,T));}
float rel(){return ss(4.7,6.5,T);}
float heat(){return 1.-ss(3.9,8.2,T);}
float coinR(){float x=clamp((T-.55)/3.9,0.,1.);return mix(.10,1.5,pow(x,.52));}
float coinH(){return .17*ss(.5,2.2,T)+.02;}
float relief(vec2 p){return texture(E,p/3.+.5).r;}
float gold(vec3 p){
  float r=length(p.xz),cr=coinR(),ch=coinH(),fin=rel(),pr=pour();
  // while it is liquid the edge is not a perfect circle
  float an=atan(p.z,p.x),liquid=1.-ss(3.4,5.,T);
  cr+=liquid*(.05*sin(an*3.+1.3)+.035*sin(an*5.-T*.5)+.02*sin(an*9.+2.))*ss(.1,.7,cr);
  float rd=mix(.10,.035,fin),e=min(rd,ch*.5);
  vec2 q=vec2(r-(cr-e),abs(p.y-ch*.5)-(ch*.5-e));
  float d=length(max(q,0.))+min(max(q.x,q.y),0.)-e;
  if(d<.2){
    d+=fin*.011*(.5+.5*cos(an*130.))*ss(1.43,1.49,r)*ss(.0,.03,p.y)*(1.-ss(ch-.03,ch,p.y));
    float top=ss(ch*.55,ch,p.y);
    d-=top*fin*.052*relief(p.xz);
    d-=top*pr*.022*sin(r*17.-T*11.)*exp(-r*2.1)*ss(.0,.25,r);
  }
  // the falling thread, thicker near the lip, folding where it lands
  float bot=4.6-9.5*max(T-.05,0.)*max(T-.05,0.),topY=T<4.3?9.:9.-11.*(T-4.3)*(T-4.3)*4.;
  vec2 sw=vec2(.045*sin(T*2.6+p.y*1.1),.04*cos(T*2.1+p.y*1.3))*exp(-p.y*.35);
  float th=.078+.011*sin(p.y*6.+T*13.)+.10*exp(-max(p.y-ch,0.)*7.)+.018*p.y*.6;
  float s=length(p.xz-sw)-th;s=max(s,p.y-topY);s=max(s,max(bot,0.)-p.y);
  d=smn(d,s*.8,.16);
  float cl=pr*ss(1.,1.6,T);
  if(cl>.01)for(int i=0;i<3;i++){float f=float(i);float ph=T*5.2+f*2.2;vec3 c=vec3(.05*cos(ph),ch+.025+f*.062*cl,.05*sin(ph));vec3 k=p-c;k.y+=.03*sin(atan(k.z,k.x)*1.+ph);float tr=length(vec2(length(k.xz)-(.235-.055*f),k.y))-.052*cl;d=smn(d,tr,.055);}
  return d;
}
vec3 nrm(vec3 p,float e){vec2 k=vec2(1,-1);return normalize(k.xyy*gold(p+k.xyy*e)+k.yyx*gold(p+k.yyx*e)+k.yxy*gold(p+k.yxy*e)+k.xxx*gold(p+k.xxx*e));}
float box(vec3 rd,vec3 n,vec3 u,vec2 s,float f){float k=dot(rd,n);if(k<=0.)return 0.;vec3 v=normalize(cross(n,u));vec2 q=vec2(dot(rd,v),dot(rd,u))/k;vec2 a=abs(q)-s;return (1.-ss(-f,f,a.x))*(1.-ss(-f,f,a.y));}
// what the metal sees: a night room, two soft lights and the city
vec3 env(vec3 d){
  vec3 c=mix(vec3(.030,.042,.085),vec3(.10,.15,.28),ss(-.2,.9,d.y));
  c+=vec3(1.35,.82,.42)*.55*exp(-abs(d.y-.06)*9.)*(.55+.45*sin(atan(d.z,d.x)*7.));
  c+=vec3(5.2,4.7,4.)*box(d,normalize(vec3(.55,.75,-.25)),normalize(vec3(0,.4,1)),vec2(.60,.20),.10);
  c+=vec3(1.7,2.4,4.)*box(d,normalize(vec3(-.9,.42,.25)),vec3(0,1,0),vec2(.20,.75),.14);
  c+=vec3(3.2,2.2,1.4)*box(d,normalize(vec3(.1,.5,.95)),vec3(0,1,0),vec2(.9,.07),.05);
  // a wide warm reflector behind the coin: this is what makes a flat face read as gold
  float k=box(d,normalize(vec3(.12,.62,-.78)),normalize(vec3(0,.78,.62)),vec2(1.25,.62),.42);c+=vec3(1.62,1.20,.74)*k*mix(.45,1.15,ss(.95,.25,d.y))*mix(.42,1.,ss(4.5,6.6,T));
  return c;
}
vec3 backdrop(vec2 uv){
  vec3 c=mix(vec3(.020,.045,.110),vec3(.008,.019,.052),ss(-.2,.6,uv.y));
  c+=vec3(.30,.13,.05)*.16*exp(-pow((uv.y-.10)*3.2,2.));
  // out-of-focus embankment lamps
  for(int i=0;i<26;i++){float f=float(i);vec2 p=vec2(C.x-.95+2.*h1(f+3.1),.02+.40*h1(f*1.7+9.)*h1(f+20.));float s=.045+.095*h1(f*2.3+1.);p.x+=.012*sin(T*.3+f);float d=length(uv-p);
    vec3 k=h1(f+40.)<.68?vec3(1.,.60,.24):(h1(f+41.)<.5?vec3(.42,.62,1.):vec3(1.,.20,.17));float b=(.05+.13*h1(f*5.+2.))*ss(-.62,-.12,p.x-C.x);c+=k*b*(1.-ss(s-.012,s,d))*(.72+.45*ss(s*.5,s,d));}
  return c;
}
vec3 metal(vec3 p,vec3 rd,vec3 n){
  float ch=coinH(),hot=heat(),r=length(p.xz),cold=rel();
  // hairline brushing on the cold face
  if(cold>.01&&n.y>.6){float an=atan(p.z,p.x);n=normalize(n+vec3(cos(an),0.,sin(an))*(ns(vec2(r*210.,an*5.))-.5)*.026*cold);}
  vec3 l=reflect(rd,n);float ndv=max(dot(-rd,n),0.);
  vec3 F0=vec3(1.,.66,.235),F=F0+(1.-F0)*pow(1.-ndv,5.);
  vec3 e=env(l);if(cold>.01){vec3 a=env(normalize(l+vec3(.10,.03,.05))),b=env(normalize(l-vec3(.07,.05,.10)));e=mix(e,(e+a+b)/3.,.75*cold);}
  if(l.y<0.)e=mix(e,vec3(.03,.025,.03)+vec3(.8,.30,.07)*hot*.25,ss(0.,-.25,l.y));
  // the coin mirrors the thread above it
  float occ=1.;if(p.y>ch*.6){float a=length(p.xz);occ=1.-.35*exp(-a*5.)*pour();}
  vec3 c=e*F*occ;
  float up=ss(.6,1.,n.y);
  float cr=ss(0.,.055,relief(p.xz)*.055)*up*cold;c*=mix(1.,.88+.16*cr,cold*up);
  float ink=texture(E,p.xz/3.+.5).g*up*cold;c=mix(c,c*vec3(.20,.12,.06)+vec3(.010,.006,.003),ink);
  // glow of hot metal: strongest in the thread and the middle, dying from the rim inwards
  float edge=ss(8.2,4.2,T+r*1.25),core=hot*mix(.55,1.,exp(-r*1.4))*edge;
  float thin=pow(ndv,.7);
  c+=mix(vec3(.80,.13,.008),vec3(1.55,.52,.060),core*thin)*core*(.30+.42*thin);
  return c;
}
float shadow(vec3 p){float a=length(p.xz),cr=coinR();return ss(cr-.10,cr+.55,a);}
vec3 render(vec2 fc){
  vec2 uv=(fc-.5*R)/R.y;
  float tt=ss(3.9,7.4,T),orb=mix(-.42,.16,ss(0.,9.,T))+A;
  vec3 ta=vec3(0.,mix(.52,.10,tt),0.),ro=ta+mix(6.4,5.35,tt)*Z*normalize(vec3(sin(orb),mix(.36,.80,tt)+B,cos(orb)));
  vec3 f=normalize(ta-ro),s=normalize(cross(f,vec3(0,1,0))),u=cross(s,f);
  vec2 v=uv-C;vec3 rd=normalize(f*1.95+s*v.x+u*v.y);
  float far=length(ro-ta),t=max(1.,far-4.4),d=1.;bool hit=false;
  for(int i=0;i<110;i++){vec3 p=ro+rd*t;d=gold(p);if(d<.0004*min(t,5.4)){hit=true;break;}t+=d*.74;if(t>far+6.5)break;}
  float tg=rd.y<0.?-ro.y/rd.y:1e5;
  vec3 c;
  if(hit&&t<tg+.02){vec3 p=ro+rd*t;c=metal(p,rd,nrm(p,.0026));}
  else if(tg<far+11.){
    vec3 p=ro+rd*tg;float a=length(p.xz),n1=fb(p.xz*3.1),n2=fb(p.xz*15.+4.);
    // dark wet basalt table
    vec3 nn=normalize(vec3((n2-.5)*.10,1.,(fb(p.xz*15.+31.)-.5)*.10));vec3 l=reflect(rd,nn);
    c=vec3(.011,.016,.030)*(.75+.45*n1+.35*(n2-.5));
    float fr=.05+.65*pow(1.-max(dot(-rd,nn),0.),5.);
    vec3 re=env(l)*.35;float k=.03;bool h=false;for(int i=0;i<34;i++){float g=gold(p+l*k);if(g<.006){h=true;break;}k+=max(g*.9,.012);if(k>4.)break;}
    if(h){vec3 q=p+l*k;re=metal(q,l,nrm(q,.005));}
    c+=re*fr*(.62+.35*n1+.5*(n2-.4));
    float cr=coinR();c*=mix(.30,1.,shadow(p));
    c+=vec3(1.5,.46,.09)*heat()*.34*exp(-max(a-cr,0.)*2.3)*(.55+.35*n1+.5*(n2-.4))*ss(.45,1.1,T);
    c=mix(c,backdrop(uv),ss(4.,11.,tg-ro.y));
  }else c=backdrop(uv);
  // sparks thrown up by the pour
  if(T<6.5)for(int i=0;i<14;i++){float f=float(i),cy=T*(.55+.35*h1(f+3.))+h1(f*7.),life=fract(cy),k=pour()+.35*(1.-ss(4.3,6.5,T))*step(4.3,T);vec2 w=uv-C-vec2((h1(f+floor(cy)*3.1)-.5)*.62*life,.02+.50*life-.34*life*life);c+=vec3(1.9,.85,.22)*exp(-dot(w,w)*(26000.+30000.*h1(f)))*(1.-life)*k*2.2;}
  // steam once the pouring stops
  float st=ss(3.2,5.4,T)*(1.-ss(8.6,12.5,T));
  if(st>.01){vec2 w=uv-C;float rise=T*.23;float m=fb(vec2(w.x*3.2+fb(vec2(w.x*2.,w.y*2.4-rise*1.5))*1.1,w.y*2.2-rise*2.6));float col=exp(-pow(w.x*2.5/(1.+max(w.y,0.)*1.3),2.))*ss(-.16,.14,w.y)*(1.-ss(.25,.72,w.y));c+=vec3(.80,.78,.86)*pow(max(m-.33,0.)*1.75,1.5)*col*st*.50;}
  return c;
}
void main(){
  vec3 c=vec3(0.);
#ifdef AA
  for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1)*.5-.25;vec3 k=render(gl_FragCoord.xy+o);c+=k/(1.+k*.35);}c/=4.;
#else
  vec3 k=render(gl_FragCoord.xy);c=k/(1.+k*.35);
#endif
  c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));
  c+=(h2(gl_FragCoord.xy+fract(T)*61.)-.5)*.018;
  O=vec4(c,1.);
}`;function relief(){var n=1536,c=document.createElement("canvas");c.width=c.height=n;var x=c.getContext("2d"),m=n/2,k=n/3,i,a;x.fillStyle="#000";x.fillRect(0,0,n,n);x.filter="blur(2px)";x.strokeStyle="#0e0e0e";x.lineWidth=5;for(i=0;i<120;i++){a=i/120*6.2832;x.beginPath();x.moveTo(m+Math.cos(a)*k*.80,m+Math.sin(a)*k*.80);x.lineTo(m+Math.cos(a)*k*1.09,m+Math.sin(a)*k*1.09);x.stroke();}
x.filter="blur(4.5px)";x.strokeStyle="#fff";x.lineWidth=k*.085;x.beginPath();x.arc(m,m,k*1.43,0,7);x.stroke();x.lineWidth=k*.015;x.strokeStyle="#aaa";x.beginPath();x.arc(m,m,k*1.115,0,7);x.stroke();x.filter="blur(3px)";x.fillStyle="#5a5a5a";x.beginPath();x.arc(m,m,k*1.39,0,Math.PI*2);x.closePath();x.moveTo(m+k*1.125,m);x.arc(m,m,k*1.125,0,Math.PI*2);x.closePath();x.fill("evenodd");x.filter="blur(1.6px)";x.fillStyle="#0000ff";x.textAlign="center";x.textBaseline="middle";x.font="800 "+k*.178+"px Montserrat";function arc(s,mid,dir){var w=[].map.call(s,function(ch){return x.measureText(ch).width*1.16;}),t=w.reduce(function(p,q){return p+q;},0),p=-t/2;for(var j=0;j<s.length;j++){var an=mid+dir*(p+w[j]/2)/(k*1.262);x.save();x.translate(m+Math.cos(an)*k*1.262,m+Math.sin(an)*k*1.262);x.rotate(an+dir*Math.PI/2);x.fillText(s[j],0,0);x.restore();p+=w[j];}return t/2/(k*1.262);}
var u=arc("CRYPTOCZECHIA",-Math.PI/2,1),d=arc("PRAHA 2026",Math.PI/2,-1);x.filter="blur(3px)";x.fillStyle="#d8d8d8";for(i=0;i<72;i++){a=i/72*6.2832;var up=Math.abs(Math.atan2(Math.sin(a+Math.PI/2),Math.cos(a+Math.PI/2))),dn=Math.abs(Math.atan2(Math.sin(a-Math.PI/2),Math.cos(a-Math.PI/2)));if(up<u+.09||dn<d+.09)continue;x.beginPath();x.arc(m+Math.cos(a)*k*1.262,m+Math.sin(a)*k*1.262,k*.024,0,7);x.fill();}
x.filter="blur(4.5px)";x.fillStyle="#fff";x.textBaseline="alphabetic";x.font="800 "+k*.98+"px Montserrat";x.fillText("Kč",m,m+k*.13);x.save();x.translate(m,m+k*.735);x.scale(k*.0035,k*.0035);x.filter="blur(2.5px)";x.fillStyle="#7a7a7a";function pl(p){x.beginPath();for(var j=0;j<p.length;j+=2)x[j?"lineTo":"moveTo"](p[j],p[j+1]);x.closePath();x.fill();}
pl([-176,0,-176,-24,-170,-34,-120,-34,-114,-24,-114,-30,-60,-30,-60,-38,-56,-38,-56,-92,-50,-124,-44,-92,-44,-96,-38,-96,-38,-92,-32,-124,-26,-92,-26,-62,4,-62,4,-104,8,-118,14,-122,17,-150,20,-122,26,-118,30,-104,30,-62,66,-62,72,-44,72,-34,122,-34,128,-26,164,-26,164,-46,172,-66,180,-46,180,0]);x.fillStyle="#7a7a7a";x.beginPath();x.rect(-196,8,392,30);for(i=-3;i<=3;i++){x.moveTo(i*56+21,38);x.arc(i*56,38,21,0,Math.PI,true);x.closePath();}x.fill("evenodd");x.fillStyle="#0c0ca0";for(i=0;i<15;i++)x.fillRect(-166+i*7.2,-20,3.2,8);for(i=0;i<13;i++)x.fillRect(74+i*7.2,-20,3.2,8);for(i=0;i<6;i++)x.fillRect(-22+i*4.4,-50,2,26);x.restore();x.filter="none";return c;}
function slice(it,done){var t=performance.now();do{if(it.next().done){done();return;}}while(performance.now()-t<7);setTimeout(function(){slice(it,done);},0);}
function flat(){gl=null;run=0;box.classList.add("is-flat");again.hidden=true;}
var asked=false;function prep(){if(asked)return;asked=true;var G=cv.getContext("webgl2",{antialias:false,preserveDrawingBuffer:true,powerPreference:"high-performance"});if(!G){flat();return;}
cv.addEventListener("webglcontextlost",function(e){e.preventDefault();flat();});var par=G.getExtension("KHR_parallel_shader_compile"),p=G.createProgram(),map=null;[[G.VERTEX_SHADER,VS],[G.FRAGMENT_SHADER,FS]].forEach(function(s){var o=G.createShader(s[0]);G.shaderSource(o,s[1]);G.compileShader(o);G.attachShader(p,o);});G.bindAttribLocation(p,0,"p");G.linkProgram(p);slice(smooth(function(o){map=o;}),function(){wait();});function wait(){if(par&&!G.getProgramParameter(p,par.COMPLETION_STATUS_KHR)){setTimeout(wait,50);return;}
if(!G.getProgramParameter(p,G.LINK_STATUS)){flat();return;}
G.useProgram(p);G.bindBuffer(G.ARRAY_BUFFER,G.createBuffer());G.bufferData(G.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),G.STATIC_DRAW);G.enableVertexAttribArray(0);G.vertexAttribPointer(0,2,G.FLOAT,false,0,0);G.bindTexture(G.TEXTURE_2D,G.createTexture());G.texImage2D(G.TEXTURE_2D,0,G.RG16F,map.n,map.n,0,G.RG,G.FLOAT,map.d);G.texParameteri(G.TEXTURE_2D,G.TEXTURE_MIN_FILTER,G.LINEAR);G.texParameteri(G.TEXTURE_2D,G.TEXTURE_WRAP_S,G.CLAMP_TO_EDGE);G.texParameteri(G.TEXTURE_2D,G.TEXTURE_WRAP_T,G.CLAMP_TO_EDGE);["R","C","T","Z","A","B"].forEach(function(k){U[k]=G.getUniformLocation(p,k);});gl=G;begin();}}
function*smooth(out){var c=relief();yield;var n=c.width,X=c.getContext("2d"),o=new Float32Array(n*n*2),a=new Float32Array(n*n),b=new Float32Array(n*n),i,j,x,y,w=3,z=1/(2*w+1),pass,s,q;for(y=0;y<n;y+=128){q=X.getImageData(0,y,n,Math.min(128,n-y)).data;for(i=0,j=y*n;i<q.length;i+=4,j++){a[j]=q[i]/255;o[j*2+1]=Math.max(0,q[i+2]-q[i])/255;}yield;}
for(pass=0;pass<2;pass++){for(y=0;y<n;y++){s=0;for(x=-w;x<=w;x++)s+=a[y*n+Math.max(0,x)];for(x=0;x<n;x++){b[y*n+x]=s*z;s+=a[y*n+Math.min(n-1,x+w+1)]-a[y*n+Math.max(0,x-w)];}if(y%48===47)yield;}
for(x=0;x<n;x++){s=0;for(y=-w;y<=w;y++)s+=b[Math.max(0,y)*n+x];for(y=0;y<n;y++){a[y*n+x]=s*z;s+=b[Math.min(n-1,y+w+1)*n+x]-b[Math.max(0,y-w)*n+x];}if(x%48===47)yield;}}
for(i=0;i<n*n;i++){o[i*2]=a[i];if(i%200000===199999)yield;}
out({n:n,d:o});}
function draw(d){if(!gl)return;var r=box.getBoundingClientRect();W=r.width;H=r.height;mob=W<680;var w=Math.round(W*d),h=Math.round(H*d);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}gl.viewport(0,0,w,h);if(mob){gl.uniform2f(U.C,0,.5-W*.425/H);gl.uniform1f(U.Z,1.06*H/W);}else{gl.uniform2f(U.C,W/H*.245,-.055);gl.uniform1f(U.Z,Math.max(1.13,1.92/(W/H)));}
gl.uniform2f(U.R,w,h);gl.uniform1f(U.T,T);gl.uniform1f(U.A,A);gl.uniform1f(U.B,B);gl.drawArrays(gl.TRIANGLES,0,3);}
function dpr(m){return Math.min(window.devicePixelRatio||1,m);}
function fine(){draw(2);}
function label(){again.hidden=!gl||still;again.textContent=run?CFG.stop:CFG.again;}
function frame(n){raf=0;if(!run||!on||document.hidden||!gl){prev=0;return;}
if(prev){var dt=n-prev;T+=Math.min(dt,100)/1000;seen++;if(seen>3&&dt>36)slow++;if(slow>5&&scale>.42){scale*=.8;slow=0;}}
prev=n;if(T>=END){T=END;run=0;fine();label();return;}
draw(dpr(1.25)*scale);raf=requestAnimationFrame(frame);}
function kick(){if(!raf)raf=requestAnimationFrame(frame);}
function start(){T=0;A=B=0;prev=0;run=1;label();kick();}
again.addEventListener("click",function(){if(run){run=0;T=END;fine();label();}else start();});var started=false,fonts=document.fonts&&document.fonts.load?Promise.all([document.fonts.load("800 40px Montserrat","KCRYPTOZEHIA2026"),document.fonts.load("800 40px Montserrat","č")]):Promise.resolve();function begin(){if(!started||!gl)return;if(still){T=END;fine();label();}else start();}
function first(){if(started)return;started=true;live();prep();begin();new ResizeObserver(function(){var r=box.getBoundingClientRect();if(!run&&gl&&(Math.abs(r.width-W)>1||Math.abs(r.height-H)>1))fine();}).observe(box);}
new IntersectionObserver(function(e,o){if(e[e.length-1].isIntersecting){o.disconnect();fonts.then(prep,prep);}},{rootMargin:"1100px 0px"}).observe(box.closest(".hm")||box);new IntersectionObserver(function(e){on=e[e.length-1].isIntersecting;if(on){fonts.then(first,first);if(run)kick();}},{threshold:.15}).observe(box);document.addEventListener("visibilitychange",function(){prev=0;if(!document.hidden&&run&&on)kick();});var hold=null,late=0;cv.addEventListener("pointerdown",function(e){if(run||!gl)return;hold={x:e.clientX,y:e.clientY,a:A,b:B};try{cv.setPointerCapture(e.pointerId);}catch(z){}});cv.addEventListener("pointermove",function(e){if(!hold||run||!gl)return;A=Math.max(-1.1,Math.min(1.1,hold.a-(e.clientX-hold.x)/W*2.2));B=Math.max(-.42,Math.min(.75,hold.b+(e.clientY-hold.y)/H*1.6));if(!late)late=requestAnimationFrame(function(){late=0;draw(dpr(1.25)*scale);});});["pointerup","pointercancel"].forEach(function(n){cv.addEventListener(n,function(){if(hold){hold=null;if(!run&&gl)requestAnimationFrame(fine);}});});})();