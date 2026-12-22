/*! The MIT License

Copyright © 2010-2026 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.


    @preserve

    Astronomy library for JavaScript (browser and Node.js).
    https://github.com/cosinekitty/astronomy

    MIT License

    Copyright (c) 2019-2023 Don Cross <cosinekitty@gmail.com>

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the "Software"), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in all
    copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
    SOFTWARE.
 */
function e({handsFree:e=!1}={}){let t=document.createElement(`button`);t.type=`button`,t.className=`scene-sound`,t.style.cssText=`position:absolute;z-index:9;right:12px;bottom:166px;min-width:44px;padding:9px;color:white;border:1px solid #fff5;background:#0b1d32e8;border-radius:12px;cursor:pointer;font:600 12px system-ui`;let n,r,i=!1,a=-1,o=[],s=12+Math.random()*16,c=0,l=0,u=0;function d(){t.textContent=i?`Som ligado`:`Ativar som`,t.ariaPressed=String(i),t.title=`Som ambiente e elevador`}d();function f(){let e=new AudioContext;n=e,r=e.createGain(),r.gain.value=.46,r.connect(e.destination);let t=e.createBuffer(1,e.sampleRate*4,e.sampleRate),i=t.getChannelData(0);for(let e=0;e<i.length;e++)i[e]=Math.random()*2-1;for(let[n,i]of[69,43,173,85,56,205].entries()){let a=e.createGain(),s=e.createStereoPanner(),c=e.createBiquadFilter();a.gain.value=0,a.connect(s).connect(r),c.type=`lowpass`,c.frequency.value=[690,380,1700,750,380,1150][n],c.connect(a);let l=e.createBufferSource();l.buffer=t,l.loop=!0,l.connect(c),l.start(0,n*.73);let u=e.createOscillator(),d=e.createGain();if(u.frequency.value=i,u.type=n===0||n===2||n===5?`sawtooth`:`triangle`,d.gain.value=[.34,.41,.08,.035,.32,.33][n],u.connect(d).connect(c),u.start(),n===1||n===4||n===5){let t=e.createOscillator(),r=e.createGain();t.frequency.value=n===1?15:n===5?58:2.3,r.gain.value=n===1?.36:n===5?.16:.085,t.connect(r).connect(d.gain),t.start()}o.push({gain:a,pan:s,filter:c,pitch:u})}}async function p(){n&&(i&&!document.hidden&&(e||t.isConnected)?await n.resume():await n.suspend())}async function m(e){e&&!n&&f(),i=e,a=-1,d(),await p()}function h(){return i?n?.state===`running`?`Som ambiente ligado.`:`Som ambiente suspenso.`:`Som ambiente desligado.`}t.onclick=()=>void m(!i),e&&m(!0).catch(()=>{i=!1}),document.addEventListener(`visibilitychange`,p);function g(e,t,a,o){if(!i||!n||!r||n.state!==`running`)return;let s=n.currentTime+t,c=n.createOscillator(),l=n.createGain();c.frequency.value=e,l.gain.setValueAtTime(1e-4,s),l.gain.exponentialRampToValueAtTime(o,s+.012),l.gain.exponentialRampToValueAtTime(1e-4,s+a),c.connect(l).connect(r),c.start(s),c.stop(s+a)}function _(e){e===`pass`&&g(890,0,.16,.13),e===`button`&&g(620,0,.15,.22),e===`arrive`&&(g(988,0,1.22,.35),g(740,.29,1.34,.33),g(1976,0,.48,.07)),e===`door`&&(g(126,0,.41,.17),g(90,.55,.35,.16))}function v(e){let t=e.createGain(),n=e.currentTime,r=.13+Math.random()*.14;t.gain.setValueAtTime(0,n),t.gain.linearRampToValueAtTime(.29,n+.019),t.gain.setTargetAtTime(0,n+r,.035),t.connect(o[0].gain);for(let i of[405,503]){let a=e.createOscillator();a.type=`triangle`,a.frequency.value=i,a.connect(t),a.start(n),a.stop(n+r+.2)}}function y(e,t,r,d,f,p,m=!1){if(!n||!i||n.state!==`running`)return;let h=n.currentTime;if(h-a<.055)return;a=h;let g=[0,0,0,e===`office`?.095:e===`hall`?.15:.055,e===`moving`?.24:0,0],_=(e,t)=>e.setTargetAtTime(t,h,.15);if(e===`street`&&t){let{x:e,y:i,z:a}=t.position;function y(r,d,f,p,m,y){let b=d-e,x=p-a,S=Math.hypot(b,f-i,x),C=1/(1+(S/m)**2);g[r]=y*C;let w=t.matrixWorld.elements;if(_(o[r].pan.pan,.84*(b*w[0]+x*w[8])/Math.max(1,S)),r===0||r===5){let e=h-u,t=r===0?l:c,i=e>0&&e<.4&&t?Math.max(-18,Math.min(18,(t-S)/e)):0;r===0?(l=S,_(o[0].pitch.frequency,48+80*C+i*1.1),S<22&&h>=s&&(v(n),s=h+32+Math.random()*53)):(c=S,g[5]*=C,_(o[5].pitch.frequency,179+57*C+i*2.3+5*Math.sin(3*h)))}}let b=e=>e?.length?e.reduce((e,n)=>t.position.distanceToSquared(e)<t.position.distanceToSquared(n)?e:n):null,x=b(r),S=b(p);x&&y(0,x.x,x.y,x.z,13,.38),S&&y(5,S.x,S.y,S.z,17,.32),u=h;let C=b(d);C&&y(1,C.x,C.y,C.z,49,m?.055:.25),f&&y(2,...f,90,.32)}o.forEach((e,t)=>_(e.gain.gain,g[t]))}return{cue:_,update:y,setEnabled:m,status:h,attach(e){e?e.append(t):t.remove(),p()},dispose(){document.removeEventListener(`visibilitychange`,p),t.remove(),n?.close()}}}var t=1e3,n=1001,r=1002,i=1003,a=1006,o=1008,s=1009,c=1012,l=1014,u=1015,d=1016,f=1017,p=1018,m=1020,h=1023,g=1026,_=1027,v=1028,y=1029,b=1030,x=1031,S=1033,C=2300,w=2301,T=2302,E=2303,D=2400,O=2401,k=2402,A=`srgb`,j=`srgb-linear`,M=`linear`,N=`srgb`,P=7680,F=35044,I=35048,L=2e3;function R(e){for(let t=e.length-1;t>=0;--t)if(e[t]>=65535)return!0;return!1}function ee(e){return ArrayBuffer.isView(e)&&!(e instanceof DataView)}function z(e){return document.createElementNS(`http://www.w3.org/1999/xhtml`,e)}function B(){let e=z(`canvas`);return e.style.display=`block`,e}var te={};function ne(...e){let t=`THREE.`+e.shift();console.log(t,...e)}function re(e){let t=e[0];if(typeof t==`string`&&t.startsWith(`TSL:`)){let t=e[1];t&&t.isStackTrace?e[0]+=` `+t.getLocation():e[1]=`Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.`}return e}function V(...e){e=re(e);let t=`THREE.`+e.shift();{let n=e[0];n&&n.isStackTrace?console.warn(n.getError(t)):console.warn(t,...e)}}function H(...e){e=re(e);let t=`THREE.`+e.shift();{let n=e[0];n&&n.isStackTrace?console.error(n.getError(t)):console.error(t,...e)}}function ie(...e){let t=e.join(` `);t in te||(te[t]=!0,V(...e))}function ae(e,t,n){return new Promise(function(r,i){function a(){switch(e.clientWaitSync(t,e.SYNC_FLUSH_COMMANDS_BIT,0)){case e.WAIT_FAILED:i();break;case e.TIMEOUT_EXPIRED:setTimeout(a,n);break;default:r()}}setTimeout(a,n)})}var oe={0:1,2:6,4:7,3:5,1:0,6:2,7:4,5:3},se=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let n=this._listeners;n[e]===void 0&&(n[e]=[]),n[e].indexOf(t)===-1&&n[e].push(t)}hasEventListener(e,t){let n=this._listeners;return n!==void 0&&n[e]!==void 0&&n[e].indexOf(t)!==-1}removeEventListener(e,t){let n=this._listeners;if(n===void 0)return;let r=n[e];if(r!==void 0){let e=r.indexOf(t);e!==-1&&r.splice(e,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let n=t[e.type];if(n!==void 0){e.target=this;let t=n.slice(0);for(let n=0,r=t.length;n<r;n++)t[n].call(this,e);e.target=null}}},U=`00.01.02.03.04.05.06.07.08.09.0a.0b.0c.0d.0e.0f.10.11.12.13.14.15.16.17.18.19.1a.1b.1c.1d.1e.1f.20.21.22.23.24.25.26.27.28.29.2a.2b.2c.2d.2e.2f.30.31.32.33.34.35.36.37.38.39.3a.3b.3c.3d.3e.3f.40.41.42.43.44.45.46.47.48.49.4a.4b.4c.4d.4e.4f.50.51.52.53.54.55.56.57.58.59.5a.5b.5c.5d.5e.5f.60.61.62.63.64.65.66.67.68.69.6a.6b.6c.6d.6e.6f.70.71.72.73.74.75.76.77.78.79.7a.7b.7c.7d.7e.7f.80.81.82.83.84.85.86.87.88.89.8a.8b.8c.8d.8e.8f.90.91.92.93.94.95.96.97.98.99.9a.9b.9c.9d.9e.9f.a0.a1.a2.a3.a4.a5.a6.a7.a8.a9.aa.ab.ac.ad.ae.af.b0.b1.b2.b3.b4.b5.b6.b7.b8.b9.ba.bb.bc.bd.be.bf.c0.c1.c2.c3.c4.c5.c6.c7.c8.c9.ca.cb.cc.cd.ce.cf.d0.d1.d2.d3.d4.d5.d6.d7.d8.d9.da.db.dc.dd.de.df.e0.e1.e2.e3.e4.e5.e6.e7.e8.e9.ea.eb.ec.ed.ee.ef.f0.f1.f2.f3.f4.f5.f6.f7.f8.f9.fa.fb.fc.fd.fe.ff`.split(`.`),ce=1234567,le=Math.PI/180,ue=180/Math.PI;function de(){let e=Math.random()*4294967295|0,t=Math.random()*4294967295|0,n=Math.random()*4294967295|0,r=Math.random()*4294967295|0;return(U[e&255]+U[e>>8&255]+U[e>>16&255]+U[e>>24&255]+`-`+U[t&255]+U[t>>8&255]+`-`+U[t>>16&15|64]+U[t>>24&255]+`-`+U[n&63|128]+U[n>>8&255]+`-`+U[n>>16&255]+U[n>>24&255]+U[r&255]+U[r>>8&255]+U[r>>16&255]+U[r>>24&255]).toLowerCase()}function W(e,t,n){return Math.max(t,Math.min(n,e))}function fe(e,t){return(e%t+t)%t}function pe(e,t,n,r,i){return r+(e-t)*(i-r)/(n-t)}function me(e,t,n){return e===t?0:(n-e)/(t-e)}function he(e,t,n){return(1-n)*e+n*t}function ge(e,t,n,r){return he(e,t,1-Math.exp(-n*r))}function _e(e,t=1){return t-Math.abs(fe(e,t*2)-t)}function ve(e,t,n){return e<=t?0:e>=n?1:(e=(e-t)/(n-t),e*e*(3-2*e))}function ye(e,t,n){return e<=t?0:e>=n?1:(e=(e-t)/(n-t),e*e*e*(e*(e*6-15)+10))}function be(e,t){return e+Math.floor(Math.random()*(t-e+1))}function xe(e,t){return e+Math.random()*(t-e)}function Se(e){return e*(.5-Math.random())}function Ce(e){e!==void 0&&(ce=e);let t=ce+=1831565813;return t=Math.imul(t^t>>>15,t|1),t^=t+Math.imul(t^t>>>7,t|61),((t^t>>>14)>>>0)/4294967296}function we(e){return e*le}function Te(e){return e*ue}function Ee(e){return e>0&&Number.isInteger(e)&&2**Math.round(Math.log2(e))===e}function De(e){return 2**Math.ceil(Math.log(e)/Math.LN2)}function Oe(e){return 2**Math.floor(Math.log(e)/Math.LN2)}function ke(e,t,n,r,i){let a=Math.cos,o=Math.sin,s=a(n/2),c=o(n/2),l=a((t+r)/2),u=o((t+r)/2),d=a((t-r)/2),f=o((t-r)/2),p=a((r-t)/2),m=o((r-t)/2);switch(i){case`XYX`:e.set(s*u,c*d,c*f,s*l);break;case`YZY`:e.set(c*f,s*u,c*d,s*l);break;case`ZXZ`:e.set(c*d,c*f,s*u,s*l);break;case`XZX`:e.set(s*u,c*m,c*p,s*l);break;case`YXY`:e.set(c*p,s*u,c*m,s*l);break;case`ZYZ`:e.set(c*m,c*p,s*u,s*l);break;default:V(`MathUtils: .setQuaternionFromProperEuler() encountered an unknown order: `+i)}}function Ae(e,t){switch(t.constructor){case Float32Array:return e;case Uint32Array:return e/4294967295;case Uint16Array:return e/65535;case Uint8Array:case Uint8ClampedArray:return e/255;case Int32Array:return Math.max(e/2147483647,-1);case Int16Array:return Math.max(e/32767,-1);case Int8Array:return Math.max(e/127,-1);default:throw Error(`THREE.MathUtils: Invalid component type.`)}}function G(e,t){switch(t.constructor){case Float32Array:return e;case Uint32Array:return Math.round(e*4294967295);case Uint16Array:return Math.round(e*65535);case Uint8Array:case Uint8ClampedArray:return Math.round(e*255);case Int32Array:return Math.round(e*2147483647);case Int16Array:return Math.round(e*32767);case Int8Array:return Math.round(e*127);default:throw Error(`THREE.MathUtils: Invalid component type.`)}}var je={DEG2RAD:le,RAD2DEG:ue,generateUUID:de,clamp:W,euclideanModulo:fe,mapLinear:pe,inverseLerp:me,lerp:he,damp:ge,pingpong:_e,smoothstep:ve,smootherstep:ye,randInt:be,randFloat:xe,randFloatSpread:Se,seededRandom:Ce,degToRad:we,radToDeg:Te,isPowerOfTwo:Ee,ceilPowerOfTwo:De,floorPowerOfTwo:Oe,setQuaternionFromProperEuler:ke,normalize:G,denormalize:Ae},K=class e{static{e.prototype.isVector2=!0}constructor(e=0,t=0){this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw Error(`THREE.Vector2: index is out of range: `+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw Error(`THREE.Vector2: index is out of range: `+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,n=this.y,r=e.elements;return this.x=r[0]*t+r[3]*n+r[6],this.y=r[1]*t+r[4]*n+r[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=W(this.x,e.x,t.x),this.y=W(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=W(this.x,e,t),this.y=W(this.y,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(W(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(W(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y;return t*t+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let n=Math.cos(t),r=Math.sin(t),i=this.x-e.x,a=this.y-e.y;return this.x=i*n-a*r+e.x,this.y=i*r+a*n+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}},Me=class{constructor(e=0,t=0,n=0,r=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=n,this._w=r}static slerpFlat(e,t,n,r,i,a,o){let s=n[r+0],c=n[r+1],l=n[r+2],u=n[r+3],d=i[a+0],f=i[a+1],p=i[a+2],m=i[a+3];if(u!==m||s!==d||c!==f||l!==p){let e=s*d+c*f+l*p+u*m;e<0&&(d=-d,f=-f,p=-p,m=-m,e=-e);let t=1-o;if(e<.9995){let n=Math.acos(e),r=Math.sin(n);t=Math.sin(t*n)/r,o=Math.sin(o*n)/r,s=s*t+d*o,c=c*t+f*o,l=l*t+p*o,u=u*t+m*o}else{s=s*t+d*o,c=c*t+f*o,l=l*t+p*o,u=u*t+m*o;let e=1/Math.sqrt(s*s+c*c+l*l+u*u);s*=e,c*=e,l*=e,u*=e}}e[t]=s,e[t+1]=c,e[t+2]=l,e[t+3]=u}static multiplyQuaternionsFlat(e,t,n,r,i,a){let o=n[r],s=n[r+1],c=n[r+2],l=n[r+3],u=i[a],d=i[a+1],f=i[a+2],p=i[a+3];return e[t]=o*p+l*u+s*f-c*d,e[t+1]=s*p+l*d+c*u-o*f,e[t+2]=c*p+l*f+o*d-s*u,e[t+3]=l*p-o*u-s*d-c*f,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,n,r){return this._x=e,this._y=t,this._z=n,this._w=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let n=e._x,r=e._y,i=e._z,a=e._order,o=Math.cos,s=Math.sin,c=o(n/2),l=o(r/2),u=o(i/2),d=s(n/2),f=s(r/2),p=s(i/2);switch(a){case`XYZ`:this._x=d*l*u+c*f*p,this._y=c*f*u-d*l*p,this._z=c*l*p+d*f*u,this._w=c*l*u-d*f*p;break;case`YXZ`:this._x=d*l*u+c*f*p,this._y=c*f*u-d*l*p,this._z=c*l*p-d*f*u,this._w=c*l*u+d*f*p;break;case`ZXY`:this._x=d*l*u-c*f*p,this._y=c*f*u+d*l*p,this._z=c*l*p+d*f*u,this._w=c*l*u-d*f*p;break;case`ZYX`:this._x=d*l*u-c*f*p,this._y=c*f*u+d*l*p,this._z=c*l*p-d*f*u,this._w=c*l*u+d*f*p;break;case`YZX`:this._x=d*l*u+c*f*p,this._y=c*f*u+d*l*p,this._z=c*l*p-d*f*u,this._w=c*l*u-d*f*p;break;case`XZY`:this._x=d*l*u-c*f*p,this._y=c*f*u-d*l*p,this._z=c*l*p+d*f*u,this._w=c*l*u+d*f*p;break;default:V(`Quaternion: .setFromEuler() encountered an unknown order: `+a)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let n=t/2,r=Math.sin(n);return this._x=e.x*r,this._y=e.y*r,this._z=e.z*r,this._w=Math.cos(n),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,n=t[0],r=t[4],i=t[8],a=t[1],o=t[5],s=t[9],c=t[2],l=t[6],u=t[10],d=n+o+u;if(d>0){let e=.5/Math.sqrt(d+1);this._w=.25/e,this._x=(l-s)*e,this._y=(i-c)*e,this._z=(a-r)*e}else if(n>o&&n>u){let e=2*Math.sqrt(1+n-o-u);this._w=(l-s)/e,this._x=.25*e,this._y=(r+a)/e,this._z=(i+c)/e}else if(o>u){let e=2*Math.sqrt(1+o-n-u);this._w=(i-c)/e,this._x=(r+a)/e,this._y=.25*e,this._z=(s+l)/e}else{let e=2*Math.sqrt(1+u-n-o);this._w=(a-r)/e,this._x=(i+c)/e,this._y=(s+l)/e,this._z=.25*e}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let n=e.dot(t)+1;return n<1e-8?(n=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=n):(this._x=0,this._y=-e.z,this._z=e.y,this._w=n)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=n),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(W(this.dot(e),-1,1)))}rotateTowards(e,t){let n=this.angleTo(e);if(n===0)return this;let r=Math.min(1,t/n);return this.slerp(e,r),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x*=e,this._y*=e,this._z*=e,this._w*=e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let n=e._x,r=e._y,i=e._z,a=e._w,o=t._x,s=t._y,c=t._z,l=t._w;return this._x=n*l+a*o+r*c-i*s,this._y=r*l+a*s+i*o-n*c,this._z=i*l+a*c+n*s-r*o,this._w=a*l-n*o-r*s-i*c,this._onChangeCallback(),this}slerp(e,t){let n=e._x,r=e._y,i=e._z,a=e._w,o=this.dot(e);o<0&&(n=-n,r=-r,i=-i,a=-a,o=-o);let s=1-t;if(o<.9995){let e=Math.acos(o),c=Math.sin(e);s=Math.sin(s*e)/c,t=Math.sin(t*e)/c,this._x=this._x*s+n*t,this._y=this._y*s+r*t,this._z=this._z*s+i*t,this._w=this._w*s+a*t,this._onChangeCallback()}else this._x=this._x*s+n*t,this._y=this._y*s+r*t,this._z=this._z*s+i*t,this._w=this._w*s+a*t,this.normalize();return this}slerpQuaternions(e,t,n){return this.copy(e).slerp(t,n)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),n=Math.random(),r=Math.sqrt(1-n),i=Math.sqrt(n);return this.set(r*Math.sin(e),r*Math.cos(e),i*Math.sin(t),i*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},q=class e{static{e.prototype.isVector3=!0}constructor(e=0,t=0,n=0){this.x=e,this.y=t,this.z=n}set(e,t,n){return n===void 0&&(n=this.z),this.x=e,this.y=t,this.z=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw Error(`THREE.Vector3: index is out of range: `+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw Error(`THREE.Vector3: index is out of range: `+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Ne.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Ne.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,n=this.y,r=this.z,i=e.elements;return this.x=i[0]*t+i[3]*n+i[6]*r,this.y=i[1]*t+i[4]*n+i[7]*r,this.z=i[2]*t+i[5]*n+i[8]*r,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,n=this.y,r=this.z,i=e.elements,a=1/(i[3]*t+i[7]*n+i[11]*r+i[15]);return this.x=(i[0]*t+i[4]*n+i[8]*r+i[12])*a,this.y=(i[1]*t+i[5]*n+i[9]*r+i[13])*a,this.z=(i[2]*t+i[6]*n+i[10]*r+i[14])*a,this}applyQuaternion(e){let t=this.x,n=this.y,r=this.z,i=e.x,a=e.y,o=e.z,s=e.w,c=2*(a*r-o*n),l=2*(o*t-i*r),u=2*(i*n-a*t);return this.x=t+s*c+a*u-o*l,this.y=n+s*l+o*c-i*u,this.z=r+s*u+i*l-a*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,n=this.y,r=this.z,i=e.elements;return this.x=i[0]*t+i[4]*n+i[8]*r,this.y=i[1]*t+i[5]*n+i[9]*r,this.z=i[2]*t+i[6]*n+i[10]*r,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=W(this.x,e.x,t.x),this.y=W(this.y,e.y,t.y),this.z=W(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=W(this.x,e,t),this.y=W(this.y,e,t),this.z=W(this.z,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(W(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let n=e.x,r=e.y,i=e.z,a=t.x,o=t.y,s=t.z;return this.x=r*s-i*o,this.y=i*a-n*s,this.z=n*o-r*a,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let n=e.dot(this)/t;return this.copy(e).multiplyScalar(n)}projectOnPlane(e){return J.copy(this).projectOnVector(e),this.sub(J)}reflect(e){return this.sub(J.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let n=this.dot(e)/t;return Math.acos(W(n,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,n=this.y-e.y,r=this.z-e.z;return t*t+n*n+r*r}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,n){let r=Math.sin(t)*e;return this.x=r*Math.sin(n),this.y=Math.cos(t)*e,this.z=r*Math.cos(n),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,n){return this.x=e*Math.sin(t),this.y=n,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),n=this.setFromMatrixColumn(e,1).length(),r=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=n,this.z=r,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,t*4)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,t*3)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=Math.random()*2-1,n=Math.sqrt(1-t*t);return this.x=n*Math.cos(e),this.y=t,this.z=n*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}},J=new q,Ne=new Me,Y=class e{static{e.prototype.isMatrix3=!0}constructor(e,t,n,r,i,a,o,s,c){this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,n,r,i,a,o,s,c)}set(e,t,n,r,i,a,o,s,c){let l=this.elements;return l[0]=e,l[1]=r,l[2]=o,l[3]=t,l[4]=i,l[5]=s,l[6]=n,l[7]=a,l[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],this}extractBasis(e,t,n){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),n.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,r=t.elements,i=this.elements,a=n[0],o=n[3],s=n[6],c=n[1],l=n[4],u=n[7],d=n[2],f=n[5],p=n[8],m=r[0],h=r[3],g=r[6],_=r[1],v=r[4],y=r[7],b=r[2],x=r[5],S=r[8];return i[0]=a*m+o*_+s*b,i[3]=a*h+o*v+s*x,i[6]=a*g+o*y+s*S,i[1]=c*m+l*_+u*b,i[4]=c*h+l*v+u*x,i[7]=c*g+l*y+u*S,i[2]=d*m+f*_+p*b,i[5]=d*h+f*v+p*x,i[8]=d*g+f*y+p*S,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[1],r=e[2],i=e[3],a=e[4],o=e[5],s=e[6],c=e[7],l=e[8];return t*a*l-t*o*c-n*i*l+n*o*s+r*i*c-r*a*s}invert(){let e=this.elements,t=e[0],n=e[1],r=e[2],i=e[3],a=e[4],o=e[5],s=e[6],c=e[7],l=e[8],u=l*a-o*c,d=o*s-l*i,f=c*i-a*s,p=t*u+n*d+r*f;if(p===0)return this.set(0,0,0,0,0,0,0,0,0);let m=1/p;return e[0]=u*m,e[1]=(r*c-l*n)*m,e[2]=(o*n-r*a)*m,e[3]=d*m,e[4]=(l*t-r*s)*m,e[5]=(r*i-o*t)*m,e[6]=f*m,e[7]=(n*s-c*t)*m,e[8]=(a*t-n*i)*m,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,n,r,i,a,o){let s=Math.cos(i),c=Math.sin(i);return this.set(n*s,n*c,-n*(s*a+c*o)+a+e,-r*c,r*s,-r*(-c*a+s*o)+o+t,0,0,1),this}scale(e,t){return ie(`Matrix3: .scale() is deprecated. Use .makeScale() instead.`),this.premultiply(Pe.makeScale(e,t)),this}rotate(e){return ie(`Matrix3: .rotate() is deprecated. Use .makeRotation() instead.`),this.premultiply(Pe.makeRotation(-e)),this}translate(e,t){return ie(`Matrix3: .translate() is deprecated. Use .makeTranslation() instead.`),this.premultiply(Pe.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,n,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,n=e.elements;for(let e=0;e<9;e++)if(t[e]!==n[e])return!1;return!0}fromArray(e,t=0){for(let n=0;n<9;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e}clone(){return new this.constructor().fromArray(this.elements)}},Pe=new Y,Fe=new Y().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Ie=new Y().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Le(){let e={enabled:!0,workingColorSpace:j,spaces:{},convert:function(e,t,n){return this.enabled===!1||t===n||!t||!n?e:(this.spaces[t].transfer===`srgb`&&(e.r=ze(e.r),e.g=ze(e.g),e.b=ze(e.b)),this.spaces[t].primaries!==this.spaces[n].primaries&&(e.applyMatrix3(this.spaces[t].toXYZ),e.applyMatrix3(this.spaces[n].fromXYZ)),this.spaces[n].transfer===`srgb`&&(e.r=Be(e.r),e.g=Be(e.g),e.b=Be(e.b)),e)},workingToColorSpace:function(e,t){return this.convert(e,this.workingColorSpace,t)},colorSpaceToWorking:function(e,t){return this.convert(e,t,this.workingColorSpace)},getPrimaries:function(e){return this.spaces[e].primaries},getTransfer:function(e){return e===``?M:this.spaces[e].transfer},getToneMappingMode:function(e){return this.spaces[e].outputColorSpaceConfig.toneMappingMode||`standard`},getLuminanceCoefficients:function(e,t=this.workingColorSpace){return e.fromArray(this.spaces[t].luminanceCoefficients)},define:function(e){Object.assign(this.spaces,e)},_getMatrix:function(e,t,n){return e.copy(this.spaces[t].toXYZ).multiply(this.spaces[n].fromXYZ)},_getDrawingBufferColorSpace:function(e){return this.spaces[e].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(e=this.workingColorSpace){return this.spaces[e].workingColorSpaceConfig.unpackColorSpace},fromWorkingColorSpace:function(t,n){return ie(`ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace().`),e.workingToColorSpace(t,n)},toWorkingColorSpace:function(t,n){return ie(`ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking().`),e.colorSpaceToWorking(t,n)}},t=[.64,.33,.3,.6,.15,.06],n=[.2126,.7152,.0722],r=[.3127,.329];return e.define({[j]:{primaries:t,whitePoint:r,transfer:M,toXYZ:Fe,fromXYZ:Ie,luminanceCoefficients:n,workingColorSpaceConfig:{unpackColorSpace:A},outputColorSpaceConfig:{drawingBufferColorSpace:A}},[A]:{primaries:t,whitePoint:r,transfer:N,toXYZ:Fe,fromXYZ:Ie,luminanceCoefficients:n,outputColorSpaceConfig:{drawingBufferColorSpace:A}}}),e}var Re=Le();function ze(e){return e<.04045?e*.0773993808:(e*.9478672986+.0521327014)**2.4}function Be(e){return e<.0031308?e*12.92:1.055*e**.41666-.055}var Ve,He=class{static getDataURL(e,t=`image/png`){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>`u`)return e.src;let n;if(e instanceof HTMLCanvasElement)n=e;else{Ve===void 0&&(Ve=z(`canvas`)),Ve.width=e.width,Ve.height=e.height;let t=Ve.getContext(`2d`);e instanceof ImageData?t.putImageData(e,0,0):t.drawImage(e,0,0,e.width,e.height),n=Ve}return n.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<`u`&&e instanceof HTMLCanvasElement||typeof ImageBitmap<`u`&&e instanceof ImageBitmap){let t=z(`canvas`);t.width=e.width,t.height=e.height;let n=t.getContext(`2d`);n.drawImage(e,0,0,e.width,e.height);let r=n.getImageData(0,0,e.width,e.height),i=r.data;for(let e=0;e<i.length;e++)i[e]=ze(i[e]/255)*255;return n.putImageData(r,0,0),t}else if(e.data){let t=e.data.slice(0);for(let e=0;e<t.length;e++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[e]=Math.floor(ze(t[e]/255)*255):t[e]=ze(t[e]);return{data:t,width:e.width,height:e.height}}else return V(`ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied.`),e}},Ue=0,We=class{constructor(e=null){this.isTextureSource=!0,Object.defineProperty(this,"id",{value:Ue++}),this.uuid=de(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<`u`&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):typeof VideoFrame<`u`&&t instanceof VideoFrame?e.set(t.displayWidth,t.displayHeight,0):t===null?e.set(0,0,0):e.set(t.width,t.height,t.depth||0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e==`string`;if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let n={uuid:this.uuid,url:``},r=this.data;if(r!==null){let e;if(Array.isArray(r)){e=[];for(let t=0,n=r.length;t<n;t++)r[t].isDataTexture?e.push(Ge(r[t].image)):e.push(Ge(r[t]))}else e=Ge(r);n.url=e}return t||(e.images[this.uuid]=n),n}};function Ge(e){return typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<`u`&&e instanceof HTMLCanvasElement||typeof ImageBitmap<`u`&&e instanceof ImageBitmap?He.getDataURL(e):e.data?{data:Array.from(e.data),width:e.width,height:e.height,type:e.data.constructor.name}:(V(`Texture: Unable to serialize Texture.`),{})}var Ke=0,qe=new q,Je=class e extends se{constructor(t=e.DEFAULT_IMAGE,r=e.DEFAULT_MAPPING,i=n,c=n,l=a,u=o,d=h,f=s,p=e.DEFAULT_ANISOTROPY,m=``){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:Ke++}),this.uuid=de(),this.name=``,this.source=new We(t),this.mipmaps=[],this.mapping=r,this.channel=0,this.wrapS=i,this.wrapT=c,this.magFilter=l,this.minFilter=u,this.anisotropy=p,this.format=d,this.internalFormat=null,this.type=f,this.offset=new K(0,0),this.repeat=new K(1,1),this.center=new K(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Y,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=m,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0,this.normalized=!1}get width(){return this.source.getSize(qe).x}get height(){return this.source.getSize(qe).y}get depth(){return this.source.getSize(qe).z}get image(){return this.source.data}set image(e){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.normalized=e.normalized,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let n=e[t];if(n===void 0){V(`Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let r=this[t];if(r===void 0){V(`Texture.setValues(): property '${t}' does not exist.`);continue}r&&n&&r.isVector2&&n.isVector2||r&&n&&r.isVector3&&n.isVector3||r&&n&&r.isMatrix3&&n.isMatrix3?r.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e==`string`;if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let n={metadata:{version:4.7,type:`Texture`,generator:`Texture.toJSON`},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(n.userData=this.userData),t||(e.textures[this.uuid]=n),n}dispose(){this.dispatchEvent({type:`dispose`})}transformUv(e){if(this.mapping!==300)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case t:e.x-=Math.floor(e.x);break;case n:e.x=e.x<0?0:1;break;case r:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x-=Math.floor(e.x);break}if(e.y<0||e.y>1)switch(this.wrapT){case t:e.y-=Math.floor(e.y);break;case n:e.y=e.y<0?0:1;break;case r:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y-=Math.floor(e.y);break}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};Je.DEFAULT_IMAGE=null,Je.DEFAULT_MAPPING=300,Je.DEFAULT_ANISOTROPY=1;var Ye=class e{static{e.prototype.isVector4=!0}constructor(e=0,t=0,n=0,r=1){this.x=e,this.y=t,this.z=n,this.w=r}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,n,r){return this.x=e,this.y=t,this.z=n,this.w=r,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw Error(`THREE.Vector4: index is out of range: `+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw Error(`THREE.Vector4: index is out of range: `+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w===void 0?1:e.w,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,n=this.y,r=this.z,i=this.w,a=e.elements;return this.x=a[0]*t+a[4]*n+a[8]*r+a[12]*i,this.y=a[1]*t+a[5]*n+a[9]*r+a[13]*i,this.z=a[2]*t+a[6]*n+a[10]*r+a[14]*i,this.w=a[3]*t+a[7]*n+a[11]*r+a[15]*i,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);let t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,n,r,i,a=.01,o=.1,s=e.elements,c=s[0],l=s[4],u=s[8],d=s[1],f=s[5],p=s[9],m=s[2],h=s[6],g=s[10];if(Math.abs(l-d)<a&&Math.abs(u-m)<a&&Math.abs(p-h)<a){if(Math.abs(l+d)<o&&Math.abs(u+m)<o&&Math.abs(p+h)<o&&Math.abs(c+f+g-3)<o)return this.set(1,0,0,0),this;t=Math.PI;let e=(c+1)/2,s=(f+1)/2,_=(g+1)/2,v=(l+d)/4,y=(u+m)/4,b=(p+h)/4;return e>s&&e>_?e<a?(n=0,r=.707106781,i=.707106781):(n=Math.sqrt(e),r=v/n,i=y/n):s>_?s<a?(n=.707106781,r=0,i=.707106781):(r=Math.sqrt(s),n=v/r,i=b/r):_<a?(n=.707106781,r=.707106781,i=0):(i=Math.sqrt(_),n=y/i,r=b/i),this.set(n,r,i,t),this}let _=Math.sqrt((h-p)*(h-p)+(u-m)*(u-m)+(d-l)*(d-l));return Math.abs(_)<.001&&(_=1),this.x=(h-p)/_,this.y=(u-m)/_,this.z=(d-l)/_,this.w=Math.acos((c+f+g-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=W(this.x,e.x,t.x),this.y=W(this.y,e.y,t.y),this.z=W(this.z,e.z,t.z),this.w=W(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=W(this.x,e,t),this.y=W(this.y,e,t),this.z=W(this.z,e,t),this.w=W(this.w,e,t),this}clampLength(e,t){let n=this.length();return this.divideScalar(n||1).multiplyScalar(W(n,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,n){return this.x=e.x+(t.x-e.x)*n,this.y=e.y+(t.y-e.y)*n,this.z=e.z+(t.z-e.z)*n,this.w=e.w+(t.w-e.w)*n,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}},Xe=class extends se{constructor(e=1,t=1,n={}){super(),n=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:a,depthBuffer:!0,stencilBuffer:!1,resolveColorBuffer:!0,resolveDepthBuffer:!0,resolveStencilBuffer:!0,storeMultisampledColorBuffer:!0,storeMultisampledDepthBuffer:!0,storeMultisampledStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},n),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=n.depth,this.scissor=new Ye(0,0,e,t),this.scissorTest=!1,this.viewport=new Ye(0,0,e,t),this.textures=[];let r=new Je({width:e,height:t,depth:n.depth}),i=n.count;for(let e=0;e<i;e++)this.textures[e]=r.clone(),this.textures[e].isRenderTargetTexture=!0,this.textures[e].renderTarget=this;this._setTextureOptions(n),this.depthBuffer=n.depthBuffer,this.stencilBuffer=n.stencilBuffer,this.resolveColorBuffer=n.resolveColorBuffer,this.resolveDepthBuffer=n.resolveDepthBuffer,this.resolveStencilBuffer=n.resolveStencilBuffer,this.storeMultisampledColorBuffer=n.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=n.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=n.storeMultisampledStencilBuffer,this._depthTexture=null,this.depthTexture=n.depthTexture,this.samples=n.samples,this.multiview=n.multiview,this.useArrayDepthTexture=n.useArrayDepthTexture}_setTextureOptions(e={}){let t={minFilter:a,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let e=0;e<this.textures.length;e++)this.textures[e].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&this._depthTexture.renderTarget===this&&(this._depthTexture.renderTarget=null),e!==null&&e.renderTarget===null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,n=1){if(this.width!==e||this.height!==t||this.depth!==n){this.width=e,this.height=t,this.depth=n;for(let r=0,i=this.textures.length;r<i;r++)this.textures[r].image.width=e,this.textures[r].image.height=t,this.textures[r].image.depth=n,this.textures[r].isData3DTexture!==!0&&(this.textures[r].isArrayTexture=this.textures[r].image.depth>1);this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,n=e.textures.length;t<n;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let n=Object.assign({},e.textures[t].image);this.textures[t].source=new We(n)}if(this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveColorBuffer=e.resolveColorBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,this.storeMultisampledColorBuffer=e.storeMultisampledColorBuffer,this.storeMultisampledDepthBuffer=e.storeMultisampledDepthBuffer,this.storeMultisampledStencilBuffer=e.storeMultisampledStencilBuffer,e.depthTexture!==null)if(e.depthTexture.renderTarget===e){let t=e.depthTexture.clone();t.renderTarget=null,this.depthTexture=t}else this.depthTexture=e.depthTexture;return this.samples=e.samples,this.multiview=e.multiview,this.useArrayDepthTexture=e.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:`dispose`})}},Ze=class extends Xe{constructor(e=1,t=1,n={}){super(e,t,n),this.isWebGLRenderTarget=!0}},Qe=class extends Je{constructor(e=null,t=1,r=1,a=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:r,depth:a},this.magFilter=i,this.minFilter=i,this.wrapR=n,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}},$e=class extends Je{constructor(e=null,t=1,r=1,a=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:r,depth:a},this.magFilter=i,this.minFilter=i,this.wrapR=n,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}copy(e){return super.copy(e),this.wrapR=e.wrapR,this}},et=class e{static{e.prototype.isMatrix4=!0}constructor(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h)}set(e,t,n,r,i,a,o,s,c,l,u,d,f,p,m,h){let g=this.elements;return g[0]=e,g[4]=t,g[8]=n,g[12]=r,g[1]=i,g[5]=a,g[9]=o,g[13]=s,g[2]=c,g[6]=l,g[10]=u,g[14]=d,g[3]=f,g[7]=p,g[11]=m,g[15]=h,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new e().fromArray(this.elements)}copy(e){let t=this.elements,n=e.elements;return t[0]=n[0],t[1]=n[1],t[2]=n[2],t[3]=n[3],t[4]=n[4],t[5]=n[5],t[6]=n[6],t[7]=n[7],t[8]=n[8],t[9]=n[9],t[10]=n[10],t[11]=n[11],t[12]=n[12],t[13]=n[13],t[14]=n[14],t[15]=n[15],this}copyPosition(e){let t=this.elements,n=e.elements;return t[12]=n[12],t[13]=n[13],t[14]=n[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,n){return this.determinantAffine()===0?(e.set(1,0,0),t.set(0,1,0),n.set(0,0,1),this):(e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),n.setFromMatrixColumn(this,2),this)}makeBasis(e,t,n){return this.set(e.x,t.x,n.x,0,e.y,t.y,n.y,0,e.z,t.z,n.z,0,0,0,0,1),this}extractRotation(e){if(e.determinantAffine()===0)return this.identity();let t=this.elements,n=e.elements,r=1/tt.setFromMatrixColumn(e,0).length(),i=1/tt.setFromMatrixColumn(e,1).length(),a=1/tt.setFromMatrixColumn(e,2).length();return t[0]=n[0]*r,t[1]=n[1]*r,t[2]=n[2]*r,t[3]=0,t[4]=n[4]*i,t[5]=n[5]*i,t[6]=n[6]*i,t[7]=0,t[8]=n[8]*a,t[9]=n[9]*a,t[10]=n[10]*a,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,n=e.x,r=e.y,i=e.z,a=Math.cos(n),o=Math.sin(n),s=Math.cos(r),c=Math.sin(r),l=Math.cos(i),u=Math.sin(i);if(e.order===`XYZ`){let e=a*l,n=a*u,r=o*l,i=o*u;t[0]=s*l,t[4]=-s*u,t[8]=c,t[1]=n+r*c,t[5]=e-i*c,t[9]=-o*s,t[2]=i-e*c,t[6]=r+n*c,t[10]=a*s}else if(e.order===`YXZ`){let e=s*l,n=s*u,r=c*l,i=c*u;t[0]=e+i*o,t[4]=r*o-n,t[8]=a*c,t[1]=a*u,t[5]=a*l,t[9]=-o,t[2]=n*o-r,t[6]=i+e*o,t[10]=a*s}else if(e.order===`ZXY`){let e=s*l,n=s*u,r=c*l,i=c*u;t[0]=e-i*o,t[4]=-a*u,t[8]=r+n*o,t[1]=n+r*o,t[5]=a*l,t[9]=i-e*o,t[2]=-a*c,t[6]=o,t[10]=a*s}else if(e.order===`ZYX`){let e=a*l,n=a*u,r=o*l,i=o*u;t[0]=s*l,t[4]=r*c-n,t[8]=e*c+i,t[1]=s*u,t[5]=i*c+e,t[9]=n*c-r,t[2]=-c,t[6]=o*s,t[10]=a*s}else if(e.order===`YZX`){let e=a*s,n=a*c,r=o*s,i=o*c;t[0]=s*l,t[4]=i-e*u,t[8]=r*u+n,t[1]=u,t[5]=a*l,t[9]=-o*l,t[2]=-c*l,t[6]=n*u+r,t[10]=e-i*u}else if(e.order===`XZY`){let e=a*s,n=a*c,r=o*s,i=o*c;t[0]=s*l,t[4]=-u,t[8]=c*l,t[1]=e*u+i,t[5]=a*l,t[9]=n*u-r,t[2]=r*u-n,t[6]=o*l,t[10]=i*u+e}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(rt,e,it)}lookAt(e,t,n){let r=this.elements;return st.subVectors(e,t),st.lengthSq()===0&&(st.z=1),st.normalize(),at.crossVectors(n,st),at.lengthSq()===0&&(Math.abs(n.z)===1?st.x+=1e-4:st.z+=1e-4,st.normalize(),at.crossVectors(n,st)),at.normalize(),ot.crossVectors(st,at),r[0]=at.x,r[4]=ot.x,r[8]=st.x,r[1]=at.y,r[5]=ot.y,r[9]=st.y,r[2]=at.z,r[6]=ot.z,r[10]=st.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let n=e.elements,r=t.elements,i=this.elements,a=n[0],o=n[4],s=n[8],c=n[12],l=n[1],u=n[5],d=n[9],f=n[13],p=n[2],m=n[6],h=n[10],g=n[14],_=n[3],v=n[7],y=n[11],b=n[15],x=r[0],S=r[4],C=r[8],w=r[12],T=r[1],E=r[5],D=r[9],O=r[13],k=r[2],A=r[6],j=r[10],M=r[14],N=r[3],P=r[7],F=r[11],I=r[15];return i[0]=a*x+o*T+s*k+c*N,i[4]=a*S+o*E+s*A+c*P,i[8]=a*C+o*D+s*j+c*F,i[12]=a*w+o*O+s*M+c*I,i[1]=l*x+u*T+d*k+f*N,i[5]=l*S+u*E+d*A+f*P,i[9]=l*C+u*D+d*j+f*F,i[13]=l*w+u*O+d*M+f*I,i[2]=p*x+m*T+h*k+g*N,i[6]=p*S+m*E+h*A+g*P,i[10]=p*C+m*D+h*j+g*F,i[14]=p*w+m*O+h*M+g*I,i[3]=_*x+v*T+y*k+b*N,i[7]=_*S+v*E+y*A+b*P,i[11]=_*C+v*D+y*j+b*F,i[15]=_*w+v*O+y*M+b*I,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],n=e[4],r=e[8],i=e[12],a=e[1],o=e[5],s=e[9],c=e[13],l=e[2],u=e[6],d=e[10],f=e[14],p=e[3],m=e[7],h=e[11],g=e[15],_=s*f-c*d,v=o*f-c*u,y=o*d-s*u,b=a*f-c*l,x=a*d-s*l,S=a*u-o*l;return t*(m*_-h*v+g*y)-n*(p*_-h*b+g*x)+r*(p*v-m*b+g*S)-i*(p*y-m*x+h*S)}determinantAffine(){let e=this.elements,t=e[0],n=e[4],r=e[8],i=e[1],a=e[5],o=e[9],s=e[2],c=e[6],l=e[10];return t*(a*l-o*c)-n*(i*l-o*s)+r*(i*c-a*s)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,n){let r=this.elements;return e.isVector3?(r[12]=e.x,r[13]=e.y,r[14]=e.z):(r[12]=e,r[13]=t,r[14]=n),this}invert(){let e=this.elements,t=e[0],n=e[1],r=e[2],i=e[3],a=e[4],o=e[5],s=e[6],c=e[7],l=e[8],u=e[9],d=e[10],f=e[11],p=e[12],m=e[13],h=e[14],g=e[15],_=t*o-n*a,v=t*s-r*a,y=t*c-i*a,b=n*s-r*o,x=n*c-i*o,S=r*c-i*s,C=l*m-u*p,w=l*h-d*p,T=l*g-f*p,E=u*h-d*m,D=u*g-f*m,O=d*g-f*h,k=_*O-v*D+y*E+b*T-x*w+S*C;if(k===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let A=1/k;return e[0]=(o*O-s*D+c*E)*A,e[1]=(r*D-n*O-i*E)*A,e[2]=(m*S-h*x+g*b)*A,e[3]=(d*x-u*S-f*b)*A,e[4]=(s*T-a*O-c*w)*A,e[5]=(t*O-r*T+i*w)*A,e[6]=(h*y-p*S-g*v)*A,e[7]=(l*S-d*y+f*v)*A,e[8]=(a*D-o*T+c*C)*A,e[9]=(n*T-t*D-i*C)*A,e[10]=(p*x-m*y+g*_)*A,e[11]=(u*y-l*x-f*_)*A,e[12]=(o*w-a*E-s*C)*A,e[13]=(t*E-n*w+r*C)*A,e[14]=(m*v-p*b-h*_)*A,e[15]=(l*b-u*v+d*_)*A,this}scale(e){let t=this.elements,n=e.x,r=e.y,i=e.z;return t[0]*=n,t[4]*=r,t[8]*=i,t[1]*=n,t[5]*=r,t[9]*=i,t[2]*=n,t[6]*=r,t[10]*=i,t[3]*=n,t[7]*=r,t[11]*=i,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],n=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],r=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,n,r))}makeTranslation(e,t,n){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,n,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),n=Math.sin(e);return this.set(1,0,0,0,0,t,-n,0,0,n,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,0,n,0,0,1,0,0,-n,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),n=Math.sin(e);return this.set(t,-n,0,0,n,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let n=Math.cos(t),r=Math.sin(t),i=1-n,a=e.x,o=e.y,s=e.z,c=i*a,l=i*o;return this.set(c*a+n,c*o-r*s,c*s+r*o,0,c*o+r*s,l*o+n,l*s-r*a,0,c*s-r*o,l*s+r*a,i*s*s+n,0,0,0,0,1),this}makeScale(e,t,n){return this.set(e,0,0,0,0,t,0,0,0,0,n,0,0,0,0,1),this}makeShear(e,t,n,r,i,a){return this.set(1,n,i,0,e,1,a,0,t,r,1,0,0,0,0,1),this}compose(e,t,n){let r=this.elements,i=t._x,a=t._y,o=t._z,s=t._w,c=i+i,l=a+a,u=o+o,d=i*c,f=i*l,p=i*u,m=a*l,h=a*u,g=o*u,_=s*c,v=s*l,y=s*u,b=n.x,x=n.y,S=n.z;return r[0]=(1-(m+g))*b,r[1]=(f+y)*b,r[2]=(p-v)*b,r[3]=0,r[4]=(f-y)*x,r[5]=(1-(d+g))*x,r[6]=(h+_)*x,r[7]=0,r[8]=(p+v)*S,r[9]=(h-_)*S,r[10]=(1-(d+m))*S,r[11]=0,r[12]=e.x,r[13]=e.y,r[14]=e.z,r[15]=1,this}decompose(e,t,n){let r=this.elements;e.x=r[12],e.y=r[13],e.z=r[14];let i=this.determinantAffine();if(i===0)return n.set(1,1,1),t.identity(),this;let a=tt.set(r[0],r[1],r[2]).length(),o=tt.set(r[4],r[5],r[6]).length(),s=tt.set(r[8],r[9],r[10]).length();i<0&&(a=-a),nt.copy(this);let c=1/a,l=1/o,u=1/s;return nt.elements[0]*=c,nt.elements[1]*=c,nt.elements[2]*=c,nt.elements[4]*=l,nt.elements[5]*=l,nt.elements[6]*=l,nt.elements[8]*=u,nt.elements[9]*=u,nt.elements[10]*=u,t.setFromRotationMatrix(nt),n.x=a,n.y=o,n.z=s,this}makePerspective(e,t,n,r,i,a,o=L,s=!1){let c=this.elements,l=2*i/(t-e),u=2*i/(n-r),d=(t+e)/(t-e),f=(n+r)/(n-r),p,m;if(s)p=i/(a-i),m=a*i/(a-i);else if(o===2e3)p=-(a+i)/(a-i),m=-2*a*i/(a-i);else if(o===2001)p=-a/(a-i),m=-a*i/(a-i);else throw Error(`THREE.Matrix4.makePerspective(): Invalid coordinate system: `+o);return c[0]=l,c[4]=0,c[8]=d,c[12]=0,c[1]=0,c[5]=u,c[9]=f,c[13]=0,c[2]=0,c[6]=0,c[10]=p,c[14]=m,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(e,t,n,r,i,a,o=L,s=!1){let c=this.elements,l=2/(t-e),u=2/(n-r),d=-(t+e)/(t-e),f=-(n+r)/(n-r),p,m;if(s)p=1/(a-i),m=a/(a-i);else if(o===2e3)p=-2/(a-i),m=-(a+i)/(a-i);else if(o===2001)p=-1/(a-i),m=-i/(a-i);else throw Error(`THREE.Matrix4.makeOrthographic(): Invalid coordinate system: `+o);return c[0]=l,c[4]=0,c[8]=0,c[12]=d,c[1]=0,c[5]=u,c[9]=0,c[13]=f,c[2]=0,c[6]=0,c[10]=p,c[14]=m,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(e){let t=this.elements,n=e.elements;for(let e=0;e<16;e++)if(t[e]!==n[e])return!1;return!0}fromArray(e,t=0){for(let n=0;n<16;n++)this.elements[n]=e[n+t];return this}toArray(e=[],t=0){let n=this.elements;return e[t]=n[0],e[t+1]=n[1],e[t+2]=n[2],e[t+3]=n[3],e[t+4]=n[4],e[t+5]=n[5],e[t+6]=n[6],e[t+7]=n[7],e[t+8]=n[8],e[t+9]=n[9],e[t+10]=n[10],e[t+11]=n[11],e[t+12]=n[12],e[t+13]=n[13],e[t+14]=n[14],e[t+15]=n[15],e}},tt=new q,nt=new et,rt=new q(0,0,0),it=new q(1,1,1),at=new q,ot=new q,st=new q,ct=new et,lt=new Me,ut=class e{constructor(t=0,n=0,r=0,i=e.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=n,this._z=r,this._order=i}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,n,r=this._order){return this._x=e,this._y=t,this._z=n,this._order=r,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,n=!0){let r=e.elements,i=r[0],a=r[4],o=r[8],s=r[1],c=r[5],l=r[9],u=r[2],d=r[6],f=r[10];switch(t){case`XYZ`:this._y=Math.asin(W(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-l,f),this._z=Math.atan2(-a,i)):(this._x=Math.atan2(d,c),this._z=0);break;case`YXZ`:this._x=Math.asin(-W(l,-1,1)),Math.abs(l)<.9999999?(this._y=Math.atan2(o,f),this._z=Math.atan2(s,c)):(this._y=Math.atan2(-u,i),this._z=0);break;case`ZXY`:this._x=Math.asin(W(d,-1,1)),Math.abs(d)<.9999999?(this._y=Math.atan2(-u,f),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(s,i));break;case`ZYX`:this._y=Math.asin(-W(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(d,f),this._z=Math.atan2(s,i)):(this._x=0,this._z=Math.atan2(-a,c));break;case`YZX`:this._z=Math.asin(W(s,-1,1)),Math.abs(s)<.9999999?(this._x=Math.atan2(-l,c),this._y=Math.atan2(-u,i)):(this._x=0,this._y=Math.atan2(o,f));break;case`XZY`:this._z=Math.asin(-W(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(d,c),this._y=Math.atan2(o,i)):(this._x=Math.atan2(-l,f),this._y=0);break;default:V(`Euler: .setFromRotationMatrix() encountered an unknown order: `+t)}return this._order=t,n===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,n){return ct.makeRotationFromQuaternion(e),this.setFromRotationMatrix(ct,t,n)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return lt.setFromEuler(this),this.setFromQuaternion(lt,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};ut.DEFAULT_ORDER=`XYZ`;var dt=class{constructor(){this.mask=1}set(e){this.mask=(1<<e|0)>>>0}enable(e){this.mask|=1<<e|0}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e|0}disable(e){this.mask&=~(1<<e|0)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return(this.mask&(1<<e|0))!=0}},ft=0,pt=new q,mt=new Me,ht=new et,gt=new q,_t=new q,vt=new q,yt=new Me,bt=new q(1,0,0),xt=new q(0,1,0),St=new q(0,0,1),Ct={type:`added`},wt={type:`removed`},Tt={type:`childadded`,child:null},Et={type:`childremoved`,child:null},Dt=class e extends se{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:ft++}),this.uuid=de(),this.name=``,this.type=`Object3D`,this.parent=null,this.children=[],this.up=e.DEFAULT_UP.clone();let t=new q,n=new ut,r=new Me,i=new q(1,1,1);function a(){r.setFromEuler(n,!1)}function o(){n.setFromQuaternion(r,void 0,!1)}n._onChange(a),r._onChange(o),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:n},quaternion:{configurable:!0,enumerable:!0,value:r},scale:{configurable:!0,enumerable:!0,value:i},modelViewMatrix:{value:new et},normalMatrix:{value:new Y}}),this.matrix=new et,this.matrixWorld=new et,this.matrixAutoUpdate=e.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=e.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new dt,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return mt.setFromAxisAngle(e,t),this.quaternion.multiply(mt),this}rotateOnWorldAxis(e,t){return mt.setFromAxisAngle(e,t),this.quaternion.premultiply(mt),this}rotateX(e){return this.rotateOnAxis(bt,e)}rotateY(e){return this.rotateOnAxis(xt,e)}rotateZ(e){return this.rotateOnAxis(St,e)}translateOnAxis(e,t){return pt.copy(e).applyQuaternion(this.quaternion),this.position.add(pt.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(bt,e)}translateY(e){return this.translateOnAxis(xt,e)}translateZ(e){return this.translateOnAxis(St,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(ht.copy(this.matrixWorld).invert())}lookAt(e,t,n){e.isVector3?gt.copy(e):gt.set(e,t,n);let r=this.parent;this.updateWorldMatrix(!0,!1),_t.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?ht.lookAt(_t,gt,this.up):ht.lookAt(gt,_t,this.up),this.quaternion.setFromRotationMatrix(ht),r&&(ht.extractRotation(r.matrixWorld),mt.setFromRotationMatrix(ht),this.quaternion.premultiply(mt.invert()))}add(e){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return e===this?(H(`Object3D.add: object can't be added as a child of itself.`,e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(Ct),Tt.child=e,this.dispatchEvent(Tt),Tt.child=null):H(`Object3D.add: object not an instance of THREE.Object3D.`,e),this)}remove(e){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.remove(arguments[e]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(wt),Et.child=e,this.dispatchEvent(Et),Et.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),ht.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),ht.multiply(e.parent.matrixWorld)),e.applyMatrix4(ht),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(Ct),Tt.child=e,this.dispatchEvent(Tt),Tt.child=null,this}getObjectById(e){return this.getObjectByProperty(`id`,e)}getObjectByName(e){return this.getObjectByProperty(`name`,e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let n=0,r=this.children.length;n<r;n++){let r=this.children[n].getObjectByProperty(e,t);if(r!==void 0)return r}}getObjectsByProperty(e,t,n=[]){this[e]===t&&n.push(this);let r=this.children;for(let i=0,a=r.length;i<a;i++)r[i].getObjectsByProperty(e,t,n);return n}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(_t,e,vt),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(_t,yt,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}intersectsFrustum(){}traverse(e){e(this);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let e=this.pivot;if(e!==null){let t=e.x,n=e.y,r=e.z,i=this.matrix.elements;i[12]+=t-i[0]*t-i[4]*n-i[8]*r,i[13]+=n-i[1]*t-i[5]*n-i[9]*r,i[14]+=r-i[2]*t-i[6]*n-i[10]*r}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let n=0,r=t.length;n<r;n++)t[n].updateMatrixWorld(e)}updateWorldMatrix(e,t,n=!1){let r=this.parent;if(e===!0&&r!==null&&r.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||n)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,n=!0),t===!0){let e=this.children;for(let t=0,r=e.length;t<r;t++)e[t].updateWorldMatrix(!1,!0,n)}}toJSON(e){let t=e===void 0||typeof e==`string`,n={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},n.metadata={version:4.7,type:`Object`,generator:`Object3D.toJSON`});let r={};r.uuid=this.uuid,r.type=this.type,r.name=this.name,r.castShadow=this.castShadow,r.receiveShadow=this.receiveShadow,r.visible=this.visible,r.frustumCulled=this.frustumCulled,r.renderOrder=this.renderOrder,r.static=this.static,r.matrixAutoUpdate=this.matrixAutoUpdate,Object.keys(this.userData).length>0&&(r.userData=this.userData),r.layers=this.layers.mask,r.matrix=this.matrix.toArray(),r.up=this.up.toArray(),this.pivot!==null&&(r.pivot=this.pivot.toArray()),this.morphTargetDictionary!==void 0&&(r.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(r.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isInstancedMesh&&(r.type=`InstancedMesh`,r.count=this.count,r.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(r.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(r.type=`BatchedMesh`,r.perObjectFrustumCulled=this.perObjectFrustumCulled,r.sortObjects=this.sortObjects,r.drawRanges=this._drawRanges,r.reservedRanges=this._reservedRanges,r.geometryInfo=this._geometryInfo.map(e=>({...e,boundingBox:e.boundingBox?e.boundingBox.toJSON():void 0,boundingSphere:e.boundingSphere?e.boundingSphere.toJSON():void 0})),r.instanceInfo=this._instanceInfo.map(e=>({...e})),r.availableInstanceIds=this._availableInstanceIds.slice(),r.availableGeometryIds=this._availableGeometryIds.slice(),r.nextIndexStart=this._nextIndexStart,r.nextVertexStart=this._nextVertexStart,r.geometryCount=this._geometryCount,r.maxInstanceCount=this._maxInstanceCount,r.maxVertexCount=this._maxVertexCount,r.maxIndexCount=this._maxIndexCount,r.geometryInitialized=this._geometryInitialized,r.matricesTexture=this._matricesTexture.toJSON(e),r.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(r.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(r.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(r.boundingBox=this.boundingBox.toJSON()));function i(t,n){return t[n.uuid]===void 0&&(t[n.uuid]=n.toJSON(e)),n.uuid}if(this.isScene)this.background&&(this.background.isColor?r.background=this.background.toJSON():this.background.isTexture&&(r.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(r.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){r.geometry=i(e.geometries,this.geometry);let t=this.geometry.parameters;if(t!==void 0&&t.shapes!==void 0){let n=t.shapes;if(Array.isArray(n))for(let t=0,r=n.length;t<r;t++){let r=n[t];i(e.shapes,r)}else i(e.shapes,n)}}if(this.isSkinnedMesh&&(r.bindMode=this.bindMode,r.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(i(e.skeletons,this.skeleton),r.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let t=[];for(let n=0,r=this.material.length;n<r;n++)t.push(i(e.materials,this.material[n]));r.material=t}else r.material=i(e.materials,this.material);if(this.children.length>0){r.children=[];for(let t=0;t<this.children.length;t++)r.children.push(this.children[t].toJSON(e).object)}if(this.animations.length>0){r.animations=[];for(let t=0;t<this.animations.length;t++){let n=this.animations[t];r.animations.push(i(e.animations,n))}}if(t){let t=a(e.geometries),r=a(e.materials),i=a(e.textures),o=a(e.images),s=a(e.shapes),c=a(e.skeletons),l=a(e.animations),u=a(e.nodes);t.length>0&&(n.geometries=t),r.length>0&&(n.materials=r),i.length>0&&(n.textures=i),o.length>0&&(n.images=o),s.length>0&&(n.shapes=s),c.length>0&&(n.skeletons=c),l.length>0&&(n.animations=l),u.length>0&&(n.nodes=u)}return n.object=r,n;function a(e){let t=[];for(let n in e){let r=e[n];delete r.metadata,t.push(r)}return t}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.pivot=e.pivot===null?null:e.pivot.clone(),this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.static=e.static,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let t=0;t<e.children.length;t++){let n=e.children[t];this.add(n.clone())}return this}dispose(){this.dispatchEvent({type:`dispose`})}};Dt.DEFAULT_UP=new q(0,1,0),Dt.DEFAULT_MATRIX_AUTO_UPDATE=!0,Dt.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var Ot=class extends Dt{constructor(){super(),this.isGroup=!0,this.type=`Group`}},kt={type:`move`},At=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new Ot,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new Ot,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new q,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new q),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new Ot,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new q,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new q,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let n of e.hand.values())this._getHandJoint(t,n)}return this.dispatchEvent({type:`connected`,data:e}),this}disconnect(e){return this.dispatchEvent({type:`disconnected`,data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,n){let r=null,i=null,a=null,o=this._targetRay,s=this._grip,c=this._hand;if(e&&t.session.visibilityState!==`visible-blurred`){if(c&&e.hand){a=!0;for(let r of e.hand.values()){let e=t.getJointPose(r,n),i=this._getHandJoint(c,r);e!==null&&(i.matrix.fromArray(e.transform.matrix),i.matrix.decompose(i.position,i.rotation,i.scale),i.matrixWorldNeedsUpdate=!0,i.jointRadius=e.radius),i.visible=e!==null}let r=c.joints[`index-finger-tip`],i=c.joints[`thumb-tip`],o=r.position.distanceTo(i.position);c.inputState.pinching&&o>.025?(c.inputState.pinching=!1,this.dispatchEvent({type:`pinchend`,handedness:e.handedness,target:this})):!c.inputState.pinching&&o<=.015&&(c.inputState.pinching=!0,this.dispatchEvent({type:`pinchstart`,handedness:e.handedness,target:this}))}else s!==null&&e.gripSpace&&(i=t.getPose(e.gripSpace,n),i!==null&&(s.matrix.fromArray(i.transform.matrix),s.matrix.decompose(s.position,s.rotation,s.scale),s.matrixWorldNeedsUpdate=!0,i.linearVelocity?(s.hasLinearVelocity=!0,s.linearVelocity.copy(i.linearVelocity)):s.hasLinearVelocity=!1,i.angularVelocity?(s.hasAngularVelocity=!0,s.angularVelocity.copy(i.angularVelocity)):s.hasAngularVelocity=!1,s.eventsEnabled&&s.dispatchEvent({type:`gripUpdated`,data:e,target:this})));o!==null&&(r=t.getPose(e.targetRaySpace,n),r===null&&i!==null&&(r=i),r!==null&&(o.matrix.fromArray(r.transform.matrix),o.matrix.decompose(o.position,o.rotation,o.scale),o.matrixWorldNeedsUpdate=!0,r.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(r.linearVelocity)):o.hasLinearVelocity=!1,r.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(r.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(kt)))}return o!==null&&(o.visible=r!==null),s!==null&&(s.visible=i!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let n=new Ot;n.matrixAutoUpdate=!1,n.visible=!1,e.joints[t.jointName]=n,e.add(n)}return e.joints[t.jointName]}},jt={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Mt={h:0,s:0,l:0},Nt={h:0,s:0,l:0};function Pt(e,t,n){return n<0&&(n+=1),n>1&&--n,n<1/6?e+(t-e)*6*n:n<1/2?t:n<2/3?e+(t-e)*6*(2/3-n):e}var X=class{constructor(e,t,n){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,n)}set(e,t,n){if(t===void 0&&n===void 0){let t=e;t&&t.isColor?this.copy(t):typeof t==`number`?this.setHex(t):typeof t==`string`&&this.setStyle(t)}else this.setRGB(e,t,n);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=A){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(e&255)/255,Re.colorSpaceToWorking(this,t),this}setRGB(e,t,n,r=Re.workingColorSpace){return this.r=e,this.g=t,this.b=n,Re.colorSpaceToWorking(this,r),this}setHSL(e,t,n,r=Re.workingColorSpace){if(e=fe(e,1),t=W(t,0,1),n=W(n,0,1),t===0)this.r=this.g=this.b=n;else{let r=n<=.5?n*(1+t):n+t-n*t,i=2*n-r;this.r=Pt(i,r,e+1/3),this.g=Pt(i,r,e),this.b=Pt(i,r,e-1/3)}return Re.colorSpaceToWorking(this,r),this}setStyle(e,t=A){function n(t){t!==void 0&&parseFloat(t)<1&&V(`Color: Alpha component of `+e+` will be ignored.`)}let r;if(r=/^(\w+)\(([^\)]*)\)/.exec(e)){let i,a=r[1],o=r[2];switch(a){case`rgb`:case`rgba`:if(i=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(i[4]),this.setRGB(Math.min(255,parseInt(i[1],10))/255,Math.min(255,parseInt(i[2],10))/255,Math.min(255,parseInt(i[3],10))/255,t);if(i=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(i[4]),this.setRGB(Math.min(100,parseInt(i[1],10))/100,Math.min(100,parseInt(i[2],10))/100,Math.min(100,parseInt(i[3],10))/100,t);break;case`hsl`:case`hsla`:if(i=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return n(i[4]),this.setHSL(parseFloat(i[1])/360,parseFloat(i[2])/100,parseFloat(i[3])/100,t);break;default:V(`Color: Unknown color model `+e)}}else if(r=/^\#([A-Fa-f\d]+)$/.exec(e)){let n=r[1],i=n.length;if(i===3)return this.setRGB(parseInt(n.charAt(0),16)/15,parseInt(n.charAt(1),16)/15,parseInt(n.charAt(2),16)/15,t);if(i===6)return this.setHex(parseInt(n,16),t);V(`Color: Invalid hex color `+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=A){let n=jt[e.toLowerCase()];return n===void 0?V(`Color: Unknown color `+e):this.setHex(n,t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=ze(e.r),this.g=ze(e.g),this.b=ze(e.b),this}copyLinearToSRGB(e){return this.r=Be(e.r),this.g=Be(e.g),this.b=Be(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=A){return Re.workingToColorSpace(Ft.copy(this),e),Math.round(W(Ft.r*255,0,255))*65536+Math.round(W(Ft.g*255,0,255))*256+Math.round(W(Ft.b*255,0,255))}getHexString(e=A){return(`000000`+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=Re.workingColorSpace){Re.workingToColorSpace(Ft.copy(this),t);let n=Ft.r,r=Ft.g,i=Ft.b,a=Math.max(n,r,i),o=Math.min(n,r,i),s,c,l=(o+a)/2;if(o===a)s=0,c=0;else{let e=a-o;switch(c=l<=.5?e/(a+o):e/(2-a-o),a){case n:s=(r-i)/e+(r<i?6:0);break;case r:s=(i-n)/e+2;break;case i:s=(n-r)/e+4;break}s/=6}return e.h=s,e.s=c,e.l=l,e}getRGB(e,t=Re.workingColorSpace){return Re.workingToColorSpace(Ft.copy(this),t),e.r=Ft.r,e.g=Ft.g,e.b=Ft.b,e}getStyle(e=A){Re.workingToColorSpace(Ft.copy(this),e);let t=Ft.r,n=Ft.g,r=Ft.b;return e===`srgb`?`rgb(${Math.round(t*255)},${Math.round(n*255)},${Math.round(r*255)})`:`color(${e} ${t.toFixed(3)} ${n.toFixed(3)} ${r.toFixed(3)})`}offsetHSL(e,t,n){return this.getHSL(Mt),this.setHSL(Mt.h+e,Mt.s+t,Mt.l+n)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,n){return this.r=e.r+(t.r-e.r)*n,this.g=e.g+(t.g-e.g)*n,this.b=e.b+(t.b-e.b)*n,this}lerpHSL(e,t){this.getHSL(Mt),e.getHSL(Nt);let n=he(Mt.h,Nt.h,t),r=he(Mt.s,Nt.s,t),i=he(Mt.l,Nt.l,t);return this.setHSL(n,r,i),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,n=this.g,r=this.b,i=e.elements;return this.r=i[0]*t+i[3]*n+i[6]*r,this.g=i[1]*t+i[4]*n+i[7]*r,this.b=i[2]*t+i[5]*n+i[8]*r,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},Ft=new X;X.NAMES=jt;var It=class e{constructor(e,t=25e-5){this.isFogExp2=!0,this.name=``,this.color=new X(e),this.density=t}clone(){return new e(this.color,this.density)}toJSON(){return{type:`FogExp2`,name:this.name,color:this.color.getHex(),density:this.density}}},Lt=class e{constructor(e,t=1,n=1e3){this.isFog=!0,this.name=``,this.color=new X(e),this.near=t,this.far=n}clone(){return new e(this.color,this.near,this.far)}toJSON(){return{type:`Fog`,name:this.name,color:this.color.getHex(),near:this.near,far:this.far}}},Rt=class extends Dt{constructor(){super(),this.isScene=!0,this.type=`Scene`,this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new ut,this.environmentIntensity=1,this.environmentRotation=new ut,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`observe`,{detail:this}))}copy(e,t){return super.copy(e,t),e.background!==null&&(this.background=e.background.clone()),e.environment!==null&&(this.environment=e.environment.clone()),e.fog!==null&&(this.fog=e.fog.clone()),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),e.overrideMaterial!==null&&(this.overrideMaterial=e.overrideMaterial.clone()),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),t.object.backgroundBlurriness=this.backgroundBlurriness,t.object.backgroundIntensity=this.backgroundIntensity,t.object.backgroundRotation=this.backgroundRotation.toArray(),t.object.environmentIntensity=this.environmentIntensity,t.object.environmentRotation=this.environmentRotation.toArray(),t}},zt=new q,Bt=new q,Vt=new q,Ht=new q,Ut=new q,Wt=new q,Gt=new q,Kt=new q,qt=new q,Jt=new q,Yt=new Ye,Xt=new Ye,Zt=new Ye,Qt=class e{constructor(e=new q,t=new q,n=new q){this.a=e,this.b=t,this.c=n}static getNormal(e,t,n,r){r.subVectors(n,t),zt.subVectors(e,t),r.cross(zt);let i=r.lengthSq();return i>0?r.multiplyScalar(1/Math.sqrt(i)):r.set(0,0,0)}static getBarycoord(e,t,n,r,i){zt.subVectors(r,t),Bt.subVectors(n,t),Vt.subVectors(e,t);let a=zt.dot(zt),o=zt.dot(Bt),s=zt.dot(Vt),c=Bt.dot(Bt),l=Bt.dot(Vt),u=a*c-o*o;if(u===0)return i.set(0,0,0),null;let d=1/u,f=(c*s-o*l)*d,p=(a*l-o*s)*d;return i.set(1-f-p,p,f)}static containsPoint(e,t,n,r){return this.getBarycoord(e,t,n,r,Ht)!==null&&Ht.x>=0&&Ht.y>=0&&Ht.x+Ht.y<=1}static getInterpolation(e,t,n,r,i,a,o,s){return this.getBarycoord(e,t,n,r,Ht)===null?(s.x=0,s.y=0,`z`in s&&(s.z=0),`w`in s&&(s.w=0),null):(s.setScalar(0),s.addScaledVector(i,Ht.x),s.addScaledVector(a,Ht.y),s.addScaledVector(o,Ht.z),s)}static getInterpolatedAttribute(e,t,n,r,i,a){return Yt.setScalar(0),Xt.setScalar(0),Zt.setScalar(0),Yt.fromBufferAttribute(e,t),Xt.fromBufferAttribute(e,n),Zt.fromBufferAttribute(e,r),a.setScalar(0),a.addScaledVector(Yt,i.x),a.addScaledVector(Xt,i.y),a.addScaledVector(Zt,i.z),a}static isFrontFacing(e,t,n,r){return zt.subVectors(n,t),Bt.subVectors(e,t),zt.cross(Bt).dot(r)<0}set(e,t,n){return this.a.copy(e),this.b.copy(t),this.c.copy(n),this}setFromPointsAndIndices(e,t,n,r){return this.a.copy(e[t]),this.b.copy(e[n]),this.c.copy(e[r]),this}setFromAttributeAndIndices(e,t,n,r){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,n),this.c.fromBufferAttribute(e,r),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return zt.subVectors(this.c,this.b),Bt.subVectors(this.a,this.b),zt.cross(Bt).length()*.5}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return e.getNormal(this.a,this.b,this.c,t)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,n){return e.getBarycoord(t,this.a,this.b,this.c,n)}getInterpolation(t,n,r,i,a){return e.getInterpolation(t,this.a,this.b,this.c,n,r,i,a)}containsPoint(t){return e.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return e.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let n=this.a,r=this.b,i=this.c,a,o;Ut.subVectors(r,n),Wt.subVectors(i,n),Kt.subVectors(e,n);let s=Ut.dot(Kt),c=Wt.dot(Kt);if(s<=0&&c<=0)return t.copy(n);qt.subVectors(e,r);let l=Ut.dot(qt),u=Wt.dot(qt);if(l>=0&&u<=l)return t.copy(r);let d=s*u-l*c;if(d<=0&&s>=0&&l<=0)return a=s/(s-l),t.copy(n).addScaledVector(Ut,a);Jt.subVectors(e,i);let f=Ut.dot(Jt),p=Wt.dot(Jt);if(p>=0&&f<=p)return t.copy(i);let m=f*c-s*p;if(m<=0&&c>=0&&p<=0)return o=c/(c-p),t.copy(n).addScaledVector(Wt,o);let h=l*p-f*u;if(h<=0&&u-l>=0&&f-p>=0)return Gt.subVectors(i,r),o=(u-l)/(u-l+(f-p)),t.copy(r).addScaledVector(Gt,o);let g=1/(h+m+d);return a=m*g,o=d*g,t.copy(n).addScaledVector(Ut,a).addScaledVector(Wt,o)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},$t=class{constructor(e=new q(1/0,1/0,1/0),t=new q(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t+=3)this.expandByPoint(tn.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,n=e.count;t<n;t++)this.expandByPoint(tn.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,n=e.length;t<n;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let n=tn.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(n),this.max.copy(e).add(n),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let n=e.geometry;if(n!==void 0){let r=n.getAttribute(`position`);if(t===!0&&r!==void 0&&e.isInstancedMesh!==!0)for(let t=0,n=r.count;t<n;t++)e.isMesh===!0?e.getVertexPosition(t,tn):tn.fromBufferAttribute(r,t),tn.applyMatrix4(e.matrixWorld),this.expandByPoint(tn);else e.boundingBox===void 0?(n.boundingBox===null&&n.computeBoundingBox(),nn.copy(n.boundingBox)):(e.boundingBox===null&&e.computeBoundingBox(),nn.copy(e.boundingBox)),nn.applyMatrix4(e.matrixWorld),this.union(nn)}let r=e.children;for(let e=0,n=r.length;e<n;e++)this.expandByObject(r[e],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,tn),tn.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,n;return e.normal.x>0?(t=e.normal.x*this.min.x,n=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,n=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,n+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,n+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,n+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,n+=e.normal.z*this.min.z),t<=-e.constant&&n>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(un),dn.subVectors(this.max,un),rn.subVectors(e.a,un),an.subVectors(e.b,un),on.subVectors(e.c,un),sn.subVectors(an,rn),cn.subVectors(on,an),ln.subVectors(rn,on);let t=[0,-sn.z,sn.y,0,-cn.z,cn.y,0,-ln.z,ln.y,sn.z,0,-sn.x,cn.z,0,-cn.x,ln.z,0,-ln.x,-sn.y,sn.x,0,-cn.y,cn.x,0,-ln.y,ln.x,0];return!mn(t,rn,an,on,dn)||(t=[1,0,0,0,1,0,0,0,1],!mn(t,rn,an,on,dn))?!1:(fn.crossVectors(sn,cn),t=[fn.x,fn.y,fn.z],mn(t,rn,an,on,dn))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,tn).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=this.getSize(tn).length()*.5),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()?this:(en[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),en[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),en[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),en[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),en[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),en[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),en[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),en[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(en),this)}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},en=[new q,new q,new q,new q,new q,new q,new q,new q],tn=new q,nn=new $t,rn=new q,an=new q,on=new q,sn=new q,cn=new q,ln=new q,un=new q,dn=new q,fn=new q,pn=new q;function mn(e,t,n,r,i){for(let a=0,o=e.length-3;a<=o;a+=3){pn.fromArray(e,a);let o=i.x*Math.abs(pn.x)+i.y*Math.abs(pn.y)+i.z*Math.abs(pn.z),s=t.dot(pn),c=n.dot(pn),l=r.dot(pn);if(Math.max(-Math.max(s,c,l),Math.min(s,c,l))>o)return!1}return!0}var hn=new q,gn=new K,_n=0,vn=class extends se{constructor(e,t,n=!1){if(super(),Array.isArray(e))throw TypeError(`THREE.BufferAttribute: array should be a Typed Array.`);this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:_n++}),this.name=``,this.array=e,this.itemSize=t,this.count=e===void 0?0:e.length/t,this.normalized=n,this.usage=F,this.updateRanges=[],this.gpuType=u,this.version=0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this}copyAt(e,t,n){e*=this.itemSize,n*=t.itemSize;for(let r=0,i=this.itemSize;r<i;r++)this.array[e+r]=t.array[n+r];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,n=this.count;t<n;t++)gn.fromBufferAttribute(this,t),gn.applyMatrix3(e),this.setXY(t,gn.x,gn.y);else if(this.itemSize===3)for(let t=0,n=this.count;t<n;t++)hn.fromBufferAttribute(this,t),hn.applyMatrix3(e),this.setXYZ(t,hn.x,hn.y,hn.z);return this}applyMatrix4(e){for(let t=0,n=this.count;t<n;t++)hn.fromBufferAttribute(this,t),hn.applyMatrix4(e),this.setXYZ(t,hn.x,hn.y,hn.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)hn.fromBufferAttribute(this,t),hn.applyNormalMatrix(e),this.setXYZ(t,hn.x,hn.y,hn.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)hn.fromBufferAttribute(this,t),hn.transformDirection(e),this.setXYZ(t,hn.x,hn.y,hn.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let n=this.array[e*this.itemSize+t];return this.normalized&&(n=Ae(n,this.array)),n}setComponent(e,t,n){return this.normalized&&(n=G(n,this.array)),this.array[e*this.itemSize+t]=n,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=Ae(t,this.array)),t}setX(e,t){return this.normalized&&(t=G(t,this.array)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=Ae(t,this.array)),t}setY(e,t){return this.normalized&&(t=G(t,this.array)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=Ae(t,this.array)),t}setZ(e,t){return this.normalized&&(t=G(t,this.array)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=Ae(t,this.array)),t}setW(e,t){return this.normalized&&(t=G(t,this.array)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,n){return e*=this.itemSize,this.normalized&&(t=G(t,this.array),n=G(n,this.array)),this.array[e+0]=t,this.array[e+1]=n,this}setXYZ(e,t,n,r){return e*=this.itemSize,this.normalized&&(t=G(t,this.array),n=G(n,this.array),r=G(r,this.array)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=r,this}setXYZW(e,t,n,r,i){return e*=this.itemSize,this.normalized&&(t=G(t,this.array),n=G(n,this.array),r=G(r,this.array),i=G(i,this.array)),this.array[e+0]=t,this.array[e+1]=n,this.array[e+2]=r,this.array[e+3]=i,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return e.name=this.name,e.usage=this.usage,e.gpuType=this.gpuType,e}dispose(){this.dispatchEvent({type:`dispose`})}},yn=class extends vn{constructor(e,t,n){super(new Uint16Array(e),t,n)}},bn=class extends vn{constructor(e,t,n){super(new Uint32Array(e),t,n)}},Z=class extends vn{constructor(e,t,n){super(new Float32Array(e),t,n)}},xn=new $t,Sn=new q,Cn=new q,wn=class{constructor(e=new q,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let n=this.center;t===void 0?xn.setFromPoints(e).getCenter(n):n.copy(t);let r=0;for(let t=0,i=e.length;t<i;t++)r=Math.max(r,n.distanceToSquared(e[t]));return this.radius=Math.sqrt(r),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let n=this.center.distanceToSquared(e);return t.copy(e),n>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius*=e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;Sn.subVectors(e,this.center);let t=Sn.lengthSq();if(t>this.radius*this.radius){let e=Math.sqrt(t),n=(e-this.radius)*.5;this.center.addScaledVector(Sn,n/e),this.radius+=n}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(Cn.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(Sn.copy(e.center).add(Cn)),this.expandByPoint(Sn.copy(e.center).sub(Cn))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},Tn=0,En=new et,Dn=new Dt,On=new q,kn=new $t,An=new $t,jn=new q,Mn=class e extends se{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:Tn++}),this.uuid=de(),this.name=``,this.type=`BufferGeometry`,this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new(R(e)?bn:yn)(e,1):this.index=e,this}setIndirect(e,t=0){return this.indirect=e,this.indirectOffset=t,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,n=0){this.groups.push({start:e,count:t,materialIndex:n})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let n=this.attributes.normal;if(n!==void 0){let t=new Y().getNormalMatrix(e);n.applyNormalMatrix(t),n.needsUpdate=!0}let r=this.attributes.tangent;return r!==void 0&&(r.transformDirection(e),r.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(e){return En.makeRotationFromQuaternion(e),this.applyMatrix4(En),this}rotateX(e){return En.makeRotationX(e),this.applyMatrix4(En),this}rotateY(e){return En.makeRotationY(e),this.applyMatrix4(En),this}rotateZ(e){return En.makeRotationZ(e),this.applyMatrix4(En),this}translate(e,t,n){return En.makeTranslation(e,t,n),this.applyMatrix4(En),this}scale(e,t,n){return En.makeScale(e,t,n),this.applyMatrix4(En),this}lookAt(e){return Dn.lookAt(e),Dn.updateMatrix(),this.applyMatrix4(Dn.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(On).negate(),this.translate(On.x,On.y,On.z),this}setFromPoints(e){let t=this.getAttribute(`position`);if(t===void 0){let t=[];for(let n=0,r=e.length;n<r;n++){let r=e[n];t.push(r.x,r.y,r.z||0)}this.setAttribute(`position`,new Z(t,3))}else{let n=Math.min(e.length,t.count);for(let r=0;r<n;r++){let n=e[r];t.setXYZ(r,n.x,n.y,n.z||0)}e.length>t.count&&V(`BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry.`),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new $t);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){H(`BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.`,this),this.boundingBox.set(new q(-1/0,-1/0,-1/0),new q(1/0,1/0,1/0));return}if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let e=0,n=t.length;e<n;e++){let n=t[e];kn.setFromBufferAttribute(n),this.morphTargetsRelative?(jn.addVectors(this.boundingBox.min,kn.min),this.boundingBox.expandByPoint(jn),jn.addVectors(this.boundingBox.max,kn.max),this.boundingBox.expandByPoint(jn)):(this.boundingBox.expandByPoint(kn.min),this.boundingBox.expandByPoint(kn.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&H(`BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.`,this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new wn);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute){H(`BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.`,this),this.boundingSphere.set(new q,1/0);return}if(e){let n=this.boundingSphere.center;if(kn.setFromBufferAttribute(e),t)for(let e=0,n=t.length;e<n;e++){let n=t[e];An.setFromBufferAttribute(n),this.morphTargetsRelative?(jn.addVectors(kn.min,An.min),kn.expandByPoint(jn),jn.addVectors(kn.max,An.max),kn.expandByPoint(jn)):(kn.expandByPoint(An.min),kn.expandByPoint(An.max))}kn.getCenter(n);let r=0;for(let t=0,i=e.count;t<i;t++)jn.fromBufferAttribute(e,t),r=Math.max(r,n.distanceToSquared(jn));if(t)for(let i=0,a=t.length;i<a;i++){let a=t[i],o=this.morphTargetsRelative;for(let t=0,i=a.count;t<i;t++)jn.fromBufferAttribute(a,t),o&&(On.fromBufferAttribute(e,t),jn.add(On)),r=Math.max(r,n.distanceToSquared(jn))}this.boundingSphere.radius=Math.sqrt(r),isNaN(this.boundingSphere.radius)&&H(`BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.`,this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0){H(`BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)`);return}let n=t.position,r=t.normal,i=t.uv,a=this.getAttribute(`tangent`);(a===void 0||a.count!==n.count)&&(a=new vn(new Float32Array(4*n.count),4),this.setAttribute(`tangent`,a));let o=[],s=[];for(let e=0;e<n.count;e++)o[e]=new q,s[e]=new q;let c=new q,l=new q,u=new q,d=new K,f=new K,p=new K,m=new q,h=new q;function g(e,t,r){c.fromBufferAttribute(n,e),l.fromBufferAttribute(n,t),u.fromBufferAttribute(n,r),d.fromBufferAttribute(i,e),f.fromBufferAttribute(i,t),p.fromBufferAttribute(i,r),l.sub(c),u.sub(c),f.sub(d),p.sub(d);let a=1/(f.x*p.y-p.x*f.y);isFinite(a)&&(m.copy(l).multiplyScalar(p.y).addScaledVector(u,-f.y).multiplyScalar(a),h.copy(u).multiplyScalar(f.x).addScaledVector(l,-p.x).multiplyScalar(a),o[e].add(m),o[t].add(m),o[r].add(m),s[e].add(h),s[t].add(h),s[r].add(h))}let _=this.groups;_.length===0&&(_=[{start:0,count:e.count}]);for(let t=0,n=_.length;t<n;++t){let n=_[t],r=n.start,i=n.count;for(let t=r,n=r+i;t<n;t+=3)g(e.getX(t+0),e.getX(t+1),e.getX(t+2))}let v=new q,y=new q,b=new q,x=new q;function S(e){b.fromBufferAttribute(r,e),x.copy(b);let t=o[e];v.copy(t),v.sub(b.multiplyScalar(b.dot(t))).normalize(),y.crossVectors(x,t);let n=y.dot(s[e])<0?-1:1;a.setXYZW(e,v.x,v.y,v.z,n)}for(let t=0,n=_.length;t<n;++t){let n=_[t],r=n.start,i=n.count;for(let t=r,n=r+i;t<n;t+=3)S(e.getX(t+0)),S(e.getX(t+1)),S(e.getX(t+2))}this._transformed=!0}computeVertexNormals(){let e=this.index,t=this.getAttribute(`position`);if(t!==void 0){let n=this.getAttribute(`normal`);if(n===void 0||n.count!==t.count)n=new vn(new Float32Array(t.count*3),3),this.setAttribute(`normal`,n);else for(let e=0,t=n.count;e<t;e++)n.setXYZ(e,0,0,0);let r=new q,i=new q,a=new q,o=new q,s=new q,c=new q,l=new q,u=new q;if(e)for(let d=0,f=e.count;d<f;d+=3){let f=e.getX(d+0),p=e.getX(d+1),m=e.getX(d+2);r.fromBufferAttribute(t,f),i.fromBufferAttribute(t,p),a.fromBufferAttribute(t,m),l.subVectors(a,i),u.subVectors(r,i),l.cross(u),o.fromBufferAttribute(n,f),s.fromBufferAttribute(n,p),c.fromBufferAttribute(n,m),o.add(l),s.add(l),c.add(l),n.setXYZ(f,o.x,o.y,o.z),n.setXYZ(p,s.x,s.y,s.z),n.setXYZ(m,c.x,c.y,c.z)}else for(let e=0,o=t.count;e<o;e+=3)r.fromBufferAttribute(t,e+0),i.fromBufferAttribute(t,e+1),a.fromBufferAttribute(t,e+2),l.subVectors(a,i),u.subVectors(r,i),l.cross(u),n.setXYZ(e+0,l.x,l.y,l.z),n.setXYZ(e+1,l.x,l.y,l.z),n.setXYZ(e+2,l.x,l.y,l.z);this.normalizeNormals(),n.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,n=e.count;t<n;t++)jn.fromBufferAttribute(e,t),jn.normalize(),e.setXYZ(t,jn.x,jn.y,jn.z)}toNonIndexed(){function t(e,t){let n=e.array,r=e.itemSize,i=e.normalized,a=new n.constructor(t.length*r),o=0,s=0;for(let i=0,c=t.length;i<c;i++){o=e.isInterleavedBufferAttribute?t[i]*e.data.stride+e.offset:t[i]*r;for(let e=0;e<r;e++)a[s++]=n[o++]}return new vn(a,r,i)}if(this.index===null)return V(`BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed.`),this;let n=new e,r=this.index.array,i=this.attributes;for(let e in i){let a=i[e],o=t(a,r);n.setAttribute(e,o)}let a=this.morphAttributes;for(let e in a){let i=[],o=a[e];for(let e=0,n=o.length;e<n;e++){let n=o[e],a=t(n,r);i.push(a)}n.morphAttributes[e]=i}n.morphTargetsRelative=this.morphTargetsRelative;let o=this.groups;for(let e=0,t=o.length;e<t;e++){let t=o[e];n.addGroup(t.start,t.count,t.materialIndex)}return n}toJSON(){let e={metadata:{version:4.7,type:`BufferGeometry`,generator:`BufferGeometry.toJSON`}};if(e.uuid=this.uuid,e.type=this.parameters!==void 0&&this._transformed===!0?`BufferGeometry`:this.type,e.name=this.name,Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let t=this.parameters;for(let n in t)t[n]!==void 0&&(e[n]=t[n]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let n=this.attributes;for(let t in n){let r=n[t];e.data.attributes[t]=r.toJSON(e.data)}let r={},i=!1;for(let t in this.morphAttributes){let n=this.morphAttributes[t],a=[];for(let t=0,r=n.length;t<r;t++){let r=n[t];a.push(r.toJSON(e.data))}a.length>0&&(r[t]=a,i=!0)}i&&(e.data.morphAttributes=r,e.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(e.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(e.data.boundingSphere=o.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let n=e.index;n!==null&&this.setIndex(n.clone());let r=e.attributes;for(let e in r){let n=r[e];this.setAttribute(e,n.clone(t))}let i=e.morphAttributes;for(let e in i){let n=[],r=i[e];for(let e=0,i=r.length;e<i;e++)n.push(r[e].clone(t));this.morphAttributes[e]=n}this.morphTargetsRelative=e.morphTargetsRelative;let a=e.groups;for(let e=0,t=a.length;e<t;e++){let t=a[e];this.addGroup(t.start,t.count,t.materialIndex)}let o=e.boundingBox;o!==null&&(this.boundingBox=o.clone());let s=e.boundingSphere;return s!==null&&(this.boundingSphere=s.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this._transformed=e._transformed,this}dispose(){this.dispatchEvent({type:`dispose`})}},Nn=class{constructor(e,t){this.isInterleavedBuffer=!0,this.array=e,this.stride=t,this.count=e===void 0?0:e.length/t,this.usage=F,this.updateRanges=[],this.version=0,this.uuid=de()}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.array=new e.array.constructor(e.array),this.count=e.count,this.stride=e.stride,this.usage=e.usage,this}copyAt(e,t,n){e*=this.stride,n*=t.stride;for(let r=0,i=this.stride;r<i;r++)this.array[e+r]=t.array[n+r];return this}set(e,t=0){return this.array.set(e,t),this}clone(e){e.arrayBuffers===void 0&&(e.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=de()),e.arrayBuffers[this.array.buffer._uuid]===void 0&&(e.arrayBuffers[this.array.buffer._uuid]=this.array.slice(0).buffer);let t=new this.array.constructor(e.arrayBuffers[this.array.buffer._uuid]),n=new this.constructor(t,this.stride);return n.setUsage(this.usage),n}onUpload(e){return this.onUploadCallback=e,this}toJSON(e){e.arrayBuffers===void 0&&(e.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=de()),e.arrayBuffers[this.array.buffer._uuid]===void 0&&(e.arrayBuffers[this.array.buffer._uuid]=Array.from(new Uint32Array(this.array.buffer)));let t={uuid:this.uuid,buffer:this.array.buffer._uuid,type:this.array.constructor.name,stride:this.stride};return t.usage=this.usage,t}},Pn=new q,Fn=class e{constructor(e,t,n,r=!1){this.isInterleavedBufferAttribute=!0,this.name=``,this.data=e,this.itemSize=t,this.offset=n,this.normalized=r}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(e){this.data.needsUpdate=e}applyMatrix4(e){for(let t=0,n=this.data.count;t<n;t++)Pn.fromBufferAttribute(this,t),Pn.applyMatrix4(e),this.setXYZ(t,Pn.x,Pn.y,Pn.z);return this}applyNormalMatrix(e){for(let t=0,n=this.count;t<n;t++)Pn.fromBufferAttribute(this,t),Pn.applyNormalMatrix(e),this.setXYZ(t,Pn.x,Pn.y,Pn.z);return this}transformDirection(e){for(let t=0,n=this.count;t<n;t++)Pn.fromBufferAttribute(this,t),Pn.transformDirection(e),this.setXYZ(t,Pn.x,Pn.y,Pn.z);return this}getComponent(e,t){let n=this.array[e*this.data.stride+this.offset+t];return this.normalized&&(n=Ae(n,this.array)),n}setComponent(e,t,n){return this.normalized&&(n=G(n,this.array)),this.data.array[e*this.data.stride+this.offset+t]=n,this}setX(e,t){return this.normalized&&(t=G(t,this.array)),this.data.array[e*this.data.stride+this.offset]=t,this}setY(e,t){return this.normalized&&(t=G(t,this.array)),this.data.array[e*this.data.stride+this.offset+1]=t,this}setZ(e,t){return this.normalized&&(t=G(t,this.array)),this.data.array[e*this.data.stride+this.offset+2]=t,this}setW(e,t){return this.normalized&&(t=G(t,this.array)),this.data.array[e*this.data.stride+this.offset+3]=t,this}getX(e){let t=this.data.array[e*this.data.stride+this.offset];return this.normalized&&(t=Ae(t,this.array)),t}getY(e){let t=this.data.array[e*this.data.stride+this.offset+1];return this.normalized&&(t=Ae(t,this.array)),t}getZ(e){let t=this.data.array[e*this.data.stride+this.offset+2];return this.normalized&&(t=Ae(t,this.array)),t}getW(e){let t=this.data.array[e*this.data.stride+this.offset+3];return this.normalized&&(t=Ae(t,this.array)),t}setXY(e,t,n){return e=e*this.data.stride+this.offset,this.normalized&&(t=G(t,this.array),n=G(n,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=n,this}setXYZ(e,t,n,r){return e=e*this.data.stride+this.offset,this.normalized&&(t=G(t,this.array),n=G(n,this.array),r=G(r,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=r,this}setXYZW(e,t,n,r,i){return e=e*this.data.stride+this.offset,this.normalized&&(t=G(t,this.array),n=G(n,this.array),r=G(r,this.array),i=G(i,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=n,this.data.array[e+2]=r,this.data.array[e+3]=i,this}clone(t){if(t===void 0){ne(`InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.`);let e=[];for(let t=0;t<this.count;t++){let n=t*this.data.stride+this.offset;for(let t=0;t<this.itemSize;t++)e.push(this.data.array[n+t])}return new vn(new this.array.constructor(e),this.itemSize,this.normalized)}else return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.clone(t)),new e(t.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(e){if(e===void 0){ne(`InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.`);let e=[];for(let t=0;t<this.count;t++){let n=t*this.data.stride+this.offset;for(let t=0;t<this.itemSize;t++)e.push(this.data.array[n+t])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:e,normalized:this.normalized}}else return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.toJSON(e)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}},In=new q,Ln=new q,Rn=new Y,zn=class{constructor(e=new q(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,n,r){return this.normal.set(e,t,n),this.constant=r,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,n){let r=In.subVectors(n,t).cross(Ln.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(r,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t,n=!0){let r=e.delta(In),i=this.normal.dot(r);if(i===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let a=-(e.start.dot(this.normal)+this.constant)/i;return n===!0&&(a<0||a>1)?null:t.copy(e.start).addScaledVector(r,a)}intersectsLine(e){let t=this.distanceToPoint(e.start),n=this.distanceToPoint(e.end);return t<0&&n>0||n<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let n=t||Rn.getNormalMatrix(e),r=this.coplanarPoint(In).applyMatrix4(e),i=this.normal.applyMatrix3(n).normalize();return this.constant=-r.dot(i),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}toJSON(){return{normal:this.normal.toArray(),constant:this.constant}}fromJSON(e){return this.normal.fromArray(e.normal),this.constant=e.constant,this}},Bn=0,Vn=class extends se{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:Bn++}),this.uuid=de(),this.name=``,this.type=`Material`,this.blending=1,this.side=0,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=204,this.blendDst=205,this.blendEquation=100,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new X(0,0,0),this.blendAlpha=0,this.depthFunc=3,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=519,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=P,this.stencilZFail=P,this.stencilZPass=P,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let n=e[t];if(n===void 0){V(`Material: parameter '${t}' has value of undefined.`);continue}let r=this[t];if(r===void 0){V(`Material: '${t}' is not a property of THREE.${this.type}.`);continue}r&&r.isColor?r.set(n):r&&r.isVector2&&n&&n.isVector2||r&&r.isEuler&&n&&n.isEuler||r&&r.isVector3&&n&&n.isVector3?r.copy(n):this[t]=n}}toJSON(e){let t=e===void 0||typeof e==`string`;t&&(e={textures:{},images:{}});let n={metadata:{version:4.7,type:`Material`,generator:`Material.toJSON`}};n.uuid=this.uuid,n.type=this.type,n.blending=this.blending,n.side=this.side,n.shadowSide=this.shadowSide,n.vertexColors=this.vertexColors,n.opacity=this.opacity,n.transparent=this.transparent,n.blendSrc=this.blendSrc,n.blendDst=this.blendDst,n.blendEquation=this.blendEquation,n.blendSrcAlpha=this.blendSrcAlpha,n.blendDstAlpha=this.blendDstAlpha,n.blendEquationAlpha=this.blendEquationAlpha,n.blendColor=this.blendColor.getHex(),n.blendAlpha=this.blendAlpha,n.depthFunc=this.depthFunc,n.depthTest=this.depthTest,n.depthWrite=this.depthWrite,n.colorWrite=this.colorWrite,n.clipIntersection=this.clipIntersection,n.clipShadows=this.clipShadows,n.stencilWriteMask=this.stencilWriteMask,n.stencilFunc=this.stencilFunc,n.stencilRef=this.stencilRef,n.stencilFuncMask=this.stencilFuncMask,n.stencilFail=this.stencilFail,n.stencilZFail=this.stencilZFail,n.stencilZPass=this.stencilZPass,n.stencilWrite=this.stencilWrite,n.polygonOffset=this.polygonOffset,n.polygonOffsetFactor=this.polygonOffsetFactor,n.polygonOffsetUnits=this.polygonOffsetUnits,n.dithering=this.dithering,n.alphaTest=this.alphaTest,n.alphaHash=this.alphaHash,n.alphaToCoverage=this.alphaToCoverage,n.premultipliedAlpha=this.premultipliedAlpha,n.forceSinglePass=this.forceSinglePass,n.allowOverride=this.allowOverride,n.visible=this.visible,n.toneMapped=this.toneMapped,n.name=this.name,this.color&&this.color.isColor&&(n.color=this.color.getHex()),this.roughness!==void 0&&(n.roughness=this.roughness),this.metalness!==void 0&&(n.metalness=this.metalness),this.sheen!==void 0&&(n.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(n.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(n.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(n.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&(n.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(n.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(n.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(n.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(n.shininess=this.shininess),this.clearcoat!==void 0&&(n.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(n.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(n.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(n.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(n.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,n.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(n.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(n.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(n.dispersion=this.dispersion),this.retroreflectivity!==void 0&&(n.retroreflectivity=this.retroreflectivity),this.iridescence!==void 0&&(n.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(n.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(n.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(n.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(n.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(n.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(n.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(n.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(n.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(n.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(n.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(n.lightMap=this.lightMap.toJSON(e).uuid,n.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(n.aoMap=this.aoMap.toJSON(e).uuid,n.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(n.bumpMap=this.bumpMap.toJSON(e).uuid,n.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(n.normalMap=this.normalMap.toJSON(e).uuid,n.normalMapType=this.normalMapType,n.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(n.displacementMap=this.displacementMap.toJSON(e).uuid,n.displacementScale=this.displacementScale,n.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(n.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(n.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(n.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(n.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(n.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(n.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(n.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(n.combine=this.combine)),this.envMapRotation!==void 0&&(n.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(n.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(n.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(n.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(n.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(n.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(n.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(n.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(n.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&(n.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(n.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(n.size=this.size),this.sizeAttenuation!==void 0&&(n.sizeAttenuation=this.sizeAttenuation),Array.isArray(this.clippingPlanes)&&this.clippingPlanes.length>0&&(n.clippingPlanes=this.clippingPlanes.map(e=>e.toJSON())),this.rotation!==void 0&&(n.rotation=this.rotation),this.depthPacking!==void 0&&(n.depthPacking=this.depthPacking),this.linewidth!==void 0&&(n.linewidth=this.linewidth),this.linecap!==void 0&&(n.linecap=this.linecap),this.linejoin!==void 0&&(n.linejoin=this.linejoin),this.dashSize!==void 0&&(n.dashSize=this.dashSize),this.gapSize!==void 0&&(n.gapSize=this.gapSize),this.scale!==void 0&&(n.scale=this.scale),this.wireframe!==void 0&&(n.wireframe=this.wireframe),this.wireframeLinewidth!==void 0&&(n.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!==void 0&&(n.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!==void 0&&(n.wireframeLinejoin=this.wireframeLinejoin),this.flatShading!==void 0&&(n.flatShading=this.flatShading),this.fog!==void 0&&(n.fog=this.fog),Object.keys(this.userData).length>0&&(n.userData=this.userData);function r(e){let t=[];for(let n in e){let r=e[n];delete r.metadata,t.push(r)}return t}if(t){let t=r(e.textures),i=r(e.images);t.length>0&&(n.textures=t),i.length>0&&(n.images=i)}return n}fromJSON(e,t){if(e.uuid!==void 0&&(this.uuid=e.uuid),e.name!==void 0&&(this.name=e.name),e.color!==void 0&&this.color!==void 0&&this.color.setHex(e.color),e.roughness!==void 0&&(this.roughness=e.roughness),e.metalness!==void 0&&(this.metalness=e.metalness),e.sheen!==void 0&&(this.sheen=e.sheen),e.sheenColor!==void 0&&(this.sheenColor=new X().setHex(e.sheenColor)),e.sheenRoughness!==void 0&&(this.sheenRoughness=e.sheenRoughness),e.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(e.emissive),e.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(e.specular),e.specularIntensity!==void 0&&(this.specularIntensity=e.specularIntensity),e.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(e.specularColor),e.shininess!==void 0&&(this.shininess=e.shininess),e.clearcoat!==void 0&&(this.clearcoat=e.clearcoat),e.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=e.clearcoatRoughness),e.dispersion!==void 0&&(this.dispersion=e.dispersion),e.retroreflectivity!==void 0&&(this.retroreflectivity=e.retroreflectivity),e.iridescence!==void 0&&(this.iridescence=e.iridescence),e.iridescenceIOR!==void 0&&(this.iridescenceIOR=e.iridescenceIOR),e.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessRange=e.iridescenceThicknessRange),e.transmission!==void 0&&(this.transmission=e.transmission),e.thickness!==void 0&&(this.thickness=e.thickness),e.attenuationDistance!==void 0&&(this.attenuationDistance=e.attenuationDistance),e.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(e.attenuationColor),e.anisotropy!==void 0&&(this.anisotropy=e.anisotropy),e.anisotropyRotation!==void 0&&(this.anisotropyRotation=e.anisotropyRotation),e.fog!==void 0&&(this.fog=e.fog),e.flatShading!==void 0&&(this.flatShading=e.flatShading),e.blending!==void 0&&(this.blending=e.blending),e.combine!==void 0&&(this.combine=e.combine),e.side!==void 0&&(this.side=e.side),e.shadowSide!==void 0&&(this.shadowSide=e.shadowSide),e.opacity!==void 0&&(this.opacity=e.opacity),e.transparent!==void 0&&(this.transparent=e.transparent),e.alphaTest!==void 0&&(this.alphaTest=e.alphaTest),e.alphaHash!==void 0&&(this.alphaHash=e.alphaHash),e.depthFunc!==void 0&&(this.depthFunc=e.depthFunc),e.depthTest!==void 0&&(this.depthTest=e.depthTest),e.depthWrite!==void 0&&(this.depthWrite=e.depthWrite),e.colorWrite!==void 0&&(this.colorWrite=e.colorWrite),e.clippingPlanes!==void 0&&(this.clippingPlanes=e.clippingPlanes.map(e=>new zn().fromJSON(e))),e.clipIntersection!==void 0&&(this.clipIntersection=e.clipIntersection),e.clipShadows!==void 0&&(this.clipShadows=e.clipShadows),e.depthPacking!==void 0&&(this.depthPacking=e.depthPacking),e.blendSrc!==void 0&&(this.blendSrc=e.blendSrc),e.blendDst!==void 0&&(this.blendDst=e.blendDst),e.blendEquation!==void 0&&(this.blendEquation=e.blendEquation),e.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=e.blendSrcAlpha),e.blendDstAlpha!==void 0&&(this.blendDstAlpha=e.blendDstAlpha),e.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=e.blendEquationAlpha),e.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(e.blendColor),e.blendAlpha!==void 0&&(this.blendAlpha=e.blendAlpha),e.stencilWriteMask!==void 0&&(this.stencilWriteMask=e.stencilWriteMask),e.stencilFunc!==void 0&&(this.stencilFunc=e.stencilFunc),e.stencilRef!==void 0&&(this.stencilRef=e.stencilRef),e.stencilFuncMask!==void 0&&(this.stencilFuncMask=e.stencilFuncMask),e.stencilFail!==void 0&&(this.stencilFail=e.stencilFail),e.stencilZFail!==void 0&&(this.stencilZFail=e.stencilZFail),e.stencilZPass!==void 0&&(this.stencilZPass=e.stencilZPass),e.stencilWrite!==void 0&&(this.stencilWrite=e.stencilWrite),e.wireframe!==void 0&&(this.wireframe=e.wireframe),e.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=e.wireframeLinewidth),e.wireframeLinecap!==void 0&&(this.wireframeLinecap=e.wireframeLinecap),e.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=e.wireframeLinejoin),e.rotation!==void 0&&(this.rotation=e.rotation),e.linewidth!==void 0&&(this.linewidth=e.linewidth),e.linecap!==void 0&&(this.linecap=e.linecap),e.linejoin!==void 0&&(this.linejoin=e.linejoin),e.dashSize!==void 0&&(this.dashSize=e.dashSize),e.gapSize!==void 0&&(this.gapSize=e.gapSize),e.scale!==void 0&&(this.scale=e.scale),e.polygonOffset!==void 0&&(this.polygonOffset=e.polygonOffset),e.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=e.polygonOffsetFactor),e.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=e.polygonOffsetUnits),e.dithering!==void 0&&(this.dithering=e.dithering),e.alphaToCoverage!==void 0&&(this.alphaToCoverage=e.alphaToCoverage),e.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=e.premultipliedAlpha),e.forceSinglePass!==void 0&&(this.forceSinglePass=e.forceSinglePass),e.allowOverride!==void 0&&(this.allowOverride=e.allowOverride),e.visible!==void 0&&(this.visible=e.visible),e.toneMapped!==void 0&&(this.toneMapped=e.toneMapped),e.userData!==void 0&&(this.userData=e.userData),e.vertexColors!==void 0&&(typeof e.vertexColors==`number`?this.vertexColors=e.vertexColors>0:this.vertexColors=e.vertexColors),e.size!==void 0&&(this.size=e.size),e.sizeAttenuation!==void 0&&(this.sizeAttenuation=e.sizeAttenuation),e.map!==void 0&&(this.map=t[e.map]||null),e.matcap!==void 0&&(this.matcap=t[e.matcap]||null),e.alphaMap!==void 0&&(this.alphaMap=t[e.alphaMap]||null),e.bumpMap!==void 0&&(this.bumpMap=t[e.bumpMap]||null),e.bumpScale!==void 0&&(this.bumpScale=e.bumpScale),e.normalMap!==void 0&&(this.normalMap=t[e.normalMap]||null),e.normalMapType!==void 0&&(this.normalMapType=e.normalMapType),e.normalScale!==void 0){let t=e.normalScale;Array.isArray(t)===!1&&(t=[t,t]),this.normalScale=new K().fromArray(t)}return e.displacementMap!==void 0&&(this.displacementMap=t[e.displacementMap]||null),e.displacementScale!==void 0&&(this.displacementScale=e.displacementScale),e.displacementBias!==void 0&&(this.displacementBias=e.displacementBias),e.roughnessMap!==void 0&&(this.roughnessMap=t[e.roughnessMap]||null),e.metalnessMap!==void 0&&(this.metalnessMap=t[e.metalnessMap]||null),e.emissiveMap!==void 0&&(this.emissiveMap=t[e.emissiveMap]||null),e.emissiveIntensity!==void 0&&(this.emissiveIntensity=e.emissiveIntensity),e.specularMap!==void 0&&(this.specularMap=t[e.specularMap]||null),e.specularIntensityMap!==void 0&&(this.specularIntensityMap=t[e.specularIntensityMap]||null),e.specularColorMap!==void 0&&(this.specularColorMap=t[e.specularColorMap]||null),e.envMap!==void 0&&(this.envMap=t[e.envMap]||null),e.envMapRotation!==void 0&&this.envMapRotation.fromArray(e.envMapRotation),e.envMapIntensity!==void 0&&(this.envMapIntensity=e.envMapIntensity),e.reflectivity!==void 0&&(this.reflectivity=e.reflectivity),e.refractionRatio!==void 0&&(this.refractionRatio=e.refractionRatio),e.lightMap!==void 0&&(this.lightMap=t[e.lightMap]||null),e.lightMapIntensity!==void 0&&(this.lightMapIntensity=e.lightMapIntensity),e.aoMap!==void 0&&(this.aoMap=t[e.aoMap]||null),e.aoMapIntensity!==void 0&&(this.aoMapIntensity=e.aoMapIntensity),e.gradientMap!==void 0&&(this.gradientMap=t[e.gradientMap]||null),e.clearcoatMap!==void 0&&(this.clearcoatMap=t[e.clearcoatMap]||null),e.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=t[e.clearcoatRoughnessMap]||null),e.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=t[e.clearcoatNormalMap]||null),e.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new K().fromArray(e.clearcoatNormalScale)),e.iridescenceMap!==void 0&&(this.iridescenceMap=t[e.iridescenceMap]||null),e.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=t[e.iridescenceThicknessMap]||null),e.transmissionMap!==void 0&&(this.transmissionMap=t[e.transmissionMap]||null),e.thicknessMap!==void 0&&(this.thicknessMap=t[e.thicknessMap]||null),e.anisotropyMap!==void 0&&(this.anisotropyMap=t[e.anisotropyMap]||null),e.sheenColorMap!==void 0&&(this.sheenColorMap=t[e.sheenColorMap]||null),e.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=t[e.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,n=null;if(t!==null){let e=t.length;n=Array(e);for(let r=0;r!==e;++r)n[r]=t[r].clone()}return this.clippingPlanes=n,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.allowOverride=e.allowOverride,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:`dispose`})}set needsUpdate(e){e===!0&&this.version++}},Hn=class extends Vn{constructor(e){super(),this.isSpriteMaterial=!0,this.type=`SpriteMaterial`,this.color=new X(16777215),this.map=null,this.alphaMap=null,this.rotation=0,this.sizeAttenuation=!0,this.transparent=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.rotation=e.rotation,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},Un,Wn=new q,Gn=new q,Kn=new q,qn=new K,Jn=new K,Yn=new et,Xn=new q,Zn=new q,Qn=new q,$n=new K,er=new K,tr=new K,nr=class extends Dt{constructor(e=new Hn){if(super(),this.isSprite=!0,this.type=`Sprite`,Un===void 0){Un=new Mn;let e=new Nn(new Float32Array([-.5,-.5,0,0,0,.5,-.5,0,1,0,.5,.5,0,1,1,-.5,.5,0,0,1]),5);Un.setIndex([0,1,2,0,2,3]),Un.setAttribute(`position`,new Fn(e,3,0,!1)),Un.setAttribute(`uv`,new Fn(e,2,3,!1))}this.geometry=Un,this.material=e,this.center=new K(.5,.5),this.count=1}intersectsFrustum(e){return e.intersectsSprite(this)}raycast(e,t){e.camera===null&&H(`Sprite: "Raycaster.camera" needs to be set in order to raycast against sprites.`),Gn.setFromMatrixScale(this.matrixWorld),Yn.copy(e.camera.matrixWorld),this.modelViewMatrix.multiplyMatrices(e.camera.matrixWorldInverse,this.matrixWorld),Kn.setFromMatrixPosition(this.modelViewMatrix),e.camera.isPerspectiveCamera&&this.material.sizeAttenuation===!1&&Gn.multiplyScalar(-Kn.z);let n=this.material.rotation,r,i;n!==0&&(i=Math.cos(n),r=Math.sin(n));let a=this.center;rr(Xn.set(-.5,-.5,0),Kn,a,Gn,r,i),rr(Zn.set(.5,-.5,0),Kn,a,Gn,r,i),rr(Qn.set(.5,.5,0),Kn,a,Gn,r,i),$n.set(0,0),er.set(1,0),tr.set(1,1);let o=e.ray.intersectTriangle(Xn,Zn,Qn,!1,Wn);if(o===null&&(rr(Zn.set(-.5,.5,0),Kn,a,Gn,r,i),er.set(0,1),o=e.ray.intersectTriangle(Xn,Qn,Zn,!1,Wn),o===null))return;let s=e.ray.origin.distanceTo(Wn);s<e.near||s>e.far||t.push({distance:s,point:Wn.clone(),uv:Qt.getInterpolation(Wn,Xn,Zn,Qn,$n,er,tr,new K),face:null,object:this})}copy(e,t){return super.copy(e,t),e.center!==void 0&&this.center.copy(e.center),this.material=e.material,this}};function rr(e,t,n,r,i,a){qn.subVectors(e,n).addScalar(.5).multiply(r),i===void 0?Jn.copy(qn):(Jn.x=a*qn.x-i*qn.y,Jn.y=i*qn.x+a*qn.y),e.copy(t),e.x+=Jn.x,e.y+=Jn.y,e.applyMatrix4(Yn)}var ir=new q,ar=new q,or=new q,sr=new q,cr=class{constructor(e=new q,t=new q(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,ir)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let n=t.dot(this.direction);return n<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,n)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=ir.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(ir.copy(this.origin).addScaledVector(this.direction,t),ir.distanceToSquared(e))}distanceSqToSegment(e,t,n,r){ar.copy(e).add(t).multiplyScalar(.5),or.copy(t).sub(e).normalize(),sr.copy(this.origin).sub(ar);let i=e.distanceTo(t)*.5,a=-this.direction.dot(or),o=sr.dot(this.direction),s=-sr.dot(or),c=sr.lengthSq(),l=Math.abs(1-a*a),u,d,f,p;if(l>0)if(u=a*s-o,d=a*o-s,p=i*l,u>=0)if(d>=-p)if(d<=p){let e=1/l;u*=e,d*=e,f=u*(u+a*d+2*o)+d*(a*u+d+2*s)+c}else d=i,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*s)+c;else d=-i,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*s)+c;else d<=-p?(u=Math.max(0,-(-a*i+o)),d=u>0?-i:Math.min(Math.max(-i,-s),i),f=-u*u+d*(d+2*s)+c):d<=p?(u=0,d=Math.min(Math.max(-i,-s),i),f=d*(d+2*s)+c):(u=Math.max(0,-(a*i+o)),d=u>0?i:Math.min(Math.max(-i,-s),i),f=-u*u+d*(d+2*s)+c);else d=a>0?-i:i,u=Math.max(0,-(a*d+o)),f=-u*u+d*(d+2*s)+c;return n&&n.copy(this.origin).addScaledVector(this.direction,u),r&&r.copy(ar).addScaledVector(or,d),f}intersectSphere(e,t){if(e.radius<0)return null;ir.subVectors(e.center,this.origin);let n=ir.dot(this.direction),r=ir.dot(ir)-n*n,i=e.radius*e.radius;if(r>i)return null;let a=Math.sqrt(i-r),o=n-a,s=n+a;return s<0?null:o<0?this.at(s,t):this.at(o,t)}intersectsSphere(e){return e.radius<0?!1:this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let n=-(this.origin.dot(e.normal)+e.constant)/t;return n>=0?n:null}intersectPlane(e,t){let n=this.distanceToPlane(e);return n===null?null:this.at(n,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0||e.normal.dot(this.direction)*t<0}intersectBox(e,t){let n,r,i,a,o,s,c=1/this.direction.x,l=1/this.direction.y,u=1/this.direction.z,d=this.origin;return c>=0?(n=(e.min.x-d.x)*c,r=(e.max.x-d.x)*c):(n=(e.max.x-d.x)*c,r=(e.min.x-d.x)*c),l>=0?(i=(e.min.y-d.y)*l,a=(e.max.y-d.y)*l):(i=(e.max.y-d.y)*l,a=(e.min.y-d.y)*l),n>a||i>r||((i>n||isNaN(n))&&(n=i),(a<r||isNaN(r))&&(r=a),u>=0?(o=(e.min.z-d.z)*u,s=(e.max.z-d.z)*u):(o=(e.max.z-d.z)*u,s=(e.min.z-d.z)*u),n>s||o>r)||((o>n||n!==n)&&(n=o),(s<r||r!==r)&&(r=s),r<0)?null:this.at(n>=0?n:r,t)}intersectsBox(e){return this.intersectBox(e,ir)!==null}intersectTriangle(e,t,n,r,i){let a=this.origin,o=this.direction,s=o.x,c=o.y,l=o.z,u=e.x-a.x,d=e.y-a.y,f=e.z-a.z,p=t.x-a.x,m=t.y-a.y,h=t.z-a.z,g=n.x-a.x,_=n.y-a.y,v=n.z-a.z,y=Math.abs(s),b=Math.abs(c),x=Math.abs(l),S,C,w,T,E,D,O,k,A,j,M,N;if(y>=b&&y>=x?(w=s,D=u,A=p,N=g,s>=0?(S=c,C=l,T=d,E=f,O=m,k=h,j=_,M=v):(S=l,C=c,T=f,E=d,O=h,k=m,j=v,M=_)):b>=x?(w=c,D=d,A=m,N=_,c>=0?(S=l,C=s,T=f,E=u,O=h,k=p,j=v,M=g):(S=s,C=l,T=u,E=f,O=p,k=h,j=g,M=v)):(w=l,D=f,A=h,N=v,l>=0?(S=s,C=c,T=u,E=d,O=p,k=m,j=g,M=_):(S=c,C=s,T=d,E=u,O=m,k=p,j=_,M=g)),w===0)return null;let P=S/w,F=C/w,I=1/w,L=T-P*D,R=E-F*D,ee=O-P*A,z=k-F*A,B=j-P*N,te=M-F*N,ne=B*z-te*ee,re=L*te-R*B,V=ee*R-z*L;if(r){if(ne<0||re<0||V<0)return null}else if((ne<0||re<0||V<0)&&(ne>0||re>0||V>0))return null;let H=ne+re+V;if(H===0)return null;let ie=I*(ne*D+re*A+V*N);return(H>0?ie<0:ie>0)?null:this.at(ie/H,i)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},lr=class extends Vn{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type=`MeshBasicMaterial`,this.color=new X(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new ut,this.combine=0,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap=`round`,this.wireframeLinejoin=`round`,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}},ur=new et,dr=new cr,fr=new wn,pr=new q,mr=new q,hr=new q,gr=new q,_r=new q,vr=new q,yr=new q,br=new q,xr=class extends Dt{constructor(e=new Mn,t=new lr){super(),this.isMesh=!0,this.type=`Mesh`,this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=e.morphTargetInfluences.slice()),e.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary)),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let n=e[t[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let e=0,t=n.length;e<t;e++){let t=n[e].name||String(e);this.morphTargetInfluences.push(0),this.morphTargetDictionary[t]=e}}}}getVertexPosition(e,t){let n=this.geometry,r=n.attributes.position,i=n.morphAttributes.position,a=n.morphTargetsRelative;t.fromBufferAttribute(r,e);let o=this.morphTargetInfluences;if(i&&o){vr.set(0,0,0);for(let n=0,r=i.length;n<r;n++){let r=o[n],s=i[n];r!==0&&(_r.fromBufferAttribute(s,e),a?vr.addScaledVector(_r,r):vr.addScaledVector(_r.sub(t),r))}t.add(vr)}return t}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,r=this.material,i=this.matrixWorld;r!==void 0&&(n.boundingSphere===null&&n.computeBoundingSphere(),fr.copy(n.boundingSphere),fr.applyMatrix4(i),dr.copy(e.ray).recast(e.near),!(fr.containsPoint(dr.origin)===!1&&(dr.intersectSphere(fr,pr)===null||dr.origin.distanceToSquared(pr)>(e.far-e.near)**2))&&(ur.copy(i).invert(),dr.copy(e.ray).applyMatrix4(ur),!(n.boundingBox!==null&&dr.intersectsBox(n.boundingBox)===!1)&&this._computeIntersections(e,t,dr)))}_computeIntersections(e,t,n){let r,i=this.geometry,a=this.material,o=i.index,s=i.attributes.position,c=i.attributes.uv,l=i.attributes.uv1,u=i.attributes.normal,d=i.groups,f=i.drawRange;if(o!==null)if(Array.isArray(a))for(let i=0,s=d.length;i<s;i++){let s=d[i],p=a[s.materialIndex],m=Math.max(s.start,f.start),h=Math.min(o.count,Math.min(s.start+s.count,f.start+f.count));for(let i=m,a=h;i<a;i+=3){let a=o.getX(i),d=o.getX(i+1),f=o.getX(i+2);r=Cr(this,p,e,n,c,l,u,a,d,f),r&&(r.faceIndex=Math.floor(i/3),r.face.materialIndex=s.materialIndex,t.push(r))}}else{let i=Math.max(0,f.start),s=Math.min(o.count,f.start+f.count);for(let d=i,f=s;d<f;d+=3){let i=o.getX(d),s=o.getX(d+1),f=o.getX(d+2);r=Cr(this,a,e,n,c,l,u,i,s,f),r&&(r.faceIndex=Math.floor(d/3),t.push(r))}}else if(s!==void 0)if(Array.isArray(a))for(let i=0,o=d.length;i<o;i++){let o=d[i],p=a[o.materialIndex],m=Math.max(o.start,f.start),h=Math.min(s.count,Math.min(o.start+o.count,f.start+f.count));for(let i=m,a=h;i<a;i+=3){let a=i,s=i+1,d=i+2;r=Cr(this,p,e,n,c,l,u,a,s,d),r&&(r.faceIndex=Math.floor(i/3),r.face.materialIndex=o.materialIndex,t.push(r))}}else{let i=Math.max(0,f.start),o=Math.min(s.count,f.start+f.count);for(let s=i,d=o;s<d;s+=3){let i=s,o=s+1,d=s+2;r=Cr(this,a,e,n,c,l,u,i,o,d),r&&(r.faceIndex=Math.floor(s/3),t.push(r))}}}};function Sr(e,t,n,r,i,a,o,s){let c;if(c=t.side===1?r.intersectTriangle(o,a,i,!0,s):r.intersectTriangle(i,a,o,t.side===0,s),c===null)return null;br.copy(s),br.applyMatrix4(e.matrixWorld);let l=n.ray.origin.distanceTo(br);return l<n.near||l>n.far?null:{distance:l,point:br.clone(),object:e}}function Cr(e,t,n,r,i,a,o,s,c,l){e.getVertexPosition(s,mr),e.getVertexPosition(c,hr),e.getVertexPosition(l,gr);let u=Sr(e,t,n,r,mr,hr,gr,yr);if(u){let e=new q;Qt.getBarycoord(yr,mr,hr,gr,e),i&&(u.uv=Qt.getInterpolatedAttribute(i,s,c,l,e,new K)),a&&(u.uv1=Qt.getInterpolatedAttribute(a,s,c,l,e,new K)),o&&(u.normal=Qt.getInterpolatedAttribute(o,s,c,l,e,new q),u.normal.dot(r.direction)>0&&u.normal.multiplyScalar(-1));let t={a:s,b:c,c:l,normal:new q,materialIndex:0};Qt.getNormal(mr,hr,gr,t.normal),u.face=t,u.barycoord=e}return u}var wr=class extends Je{constructor(e=null,t=1,n=1,r,a,o,s,c,l=i,u=i,d,f){super(null,o,s,c,l,u,r,a,d,f),this.isDataTexture=!0,this.image={data:e,width:t,height:n},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}},Tr=class extends vn{constructor(e,t,n,r=1){super(e,t,n),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=r}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){let e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}},Er=new et,Dr=new et,Or=[],kr=new $t,Ar=new et,jr=new xr,Mr=new wn,Nr=class extends xr{constructor(e,t,n){super(e,t),this.isInstancedMesh=!0,this.instanceMatrix=new Tr(new Float32Array(n*16),16),this.instanceColor=null,this.morphTexture=null,this.count=n,this.boundingBox=null,this.boundingSphere=null;for(let e=0;e<n;e++)this.setMatrixAt(e,Ar)}computeBoundingBox(){let e=this.geometry,t=this.count;this.boundingBox===null&&(this.boundingBox=new $t),e.boundingBox===null&&e.computeBoundingBox(),this.boundingBox.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,Er),kr.copy(e.boundingBox).applyMatrix4(Er),this.boundingBox.union(kr)}computeBoundingSphere(){let e=this.geometry,t=this.count;this.boundingSphere===null&&(this.boundingSphere=new wn),e.boundingSphere===null&&e.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let n=0;n<t;n++)this.getMatrixAt(n,Er),Mr.copy(e.boundingSphere).applyMatrix4(Er),this.boundingSphere.union(Mr)}copy(e,t){return super.copy(e,t),this.instanceMatrix.copy(e.instanceMatrix),e.morphTexture!==null&&(this.morphTexture=e.morphTexture.clone()),e.instanceColor!==null&&(this.instanceColor=e.instanceColor.clone()),this.count=e.count,e.boundingBox!==null&&(this.boundingBox=e.boundingBox.clone()),e.boundingSphere!==null&&(this.boundingSphere=e.boundingSphere.clone()),this}getColorAt(e,t){return this.instanceColor===null?t.setRGB(1,1,1):t.fromArray(this.instanceColor.array,e*3)}getMatrixAt(e,t){return t.fromArray(this.instanceMatrix.array,e*16)}getMorphAt(e,t){let n=t.morphTargetInfluences,r=this.morphTexture.source.data.data,i=e*(n.length+1)+1;for(let e=0;e<n.length;e++)n[e]=r[i+e]}raycast(e,t){let n=this.matrixWorld,r=this.count;if(jr.geometry=this.geometry,jr.material=this.material,jr.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),Mr.copy(this.boundingSphere),Mr.applyMatrix4(n),e.ray.intersectsSphere(Mr)!==!1))for(let i=0;i<r;i++){this.getMatrixAt(i,Er),Dr.multiplyMatrices(n,Er),jr.matrixWorld=Dr,jr.raycast(e,Or);for(let e=0,n=Or.length;e<n;e++){let n=Or[e];n.instanceId=i,n.object=this,t.push(n)}Or.length=0}}setColorAt(e,t){return this.instanceColor===null&&(this.instanceColor=new Tr(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),t.toArray(this.instanceColor.array,e*3),this}setMatrixAt(e,t){return t.toArray(this.instanceMatrix.array,e*16),this}setMorphAt(e,t){let n=t.morphTargetInfluences,r=n.length+1;this.morphTexture===null&&(this.morphTexture=new wr(new Float32Array(r*this.count),r,this.count,v,u));let i=this.morphTexture.source.data.data,a=0;for(let e=0;e<n.length;e++)a+=n[e];let o=this.geometry.morphTargetsRelative?1:1-a,s=r*e;return i[s]=o,i.set(n,s+1),this}updateMorphTargets(){}dispose(){super.dispose(),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null)}},Pr=new wn,Fr=new K(.5,.5),Ir=new q,Lr=class{constructor(e=new zn,t=new zn,n=new zn,r=new zn,i=new zn,a=new zn){this.planes=[e,t,n,r,i,a]}set(e,t,n,r,i,a){let o=this.planes;return o[0].copy(e),o[1].copy(t),o[2].copy(n),o[3].copy(r),o[4].copy(i),o[5].copy(a),this}copy(e){let t=this.planes;for(let n=0;n<6;n++)t[n].copy(e.planes[n]);return this}setFromProjectionMatrix(e,t=L,n=!1){let r=this.planes,i=e.elements,a=i[0],o=i[1],s=i[2],c=i[3],l=i[4],u=i[5],d=i[6],f=i[7],p=i[8],m=i[9],h=i[10],g=i[11],_=i[12],v=i[13],y=i[14],b=i[15];if(r[0].setComponents(c-a,f-l,g-p,b-_).normalize(),r[1].setComponents(c+a,f+l,g+p,b+_).normalize(),r[2].setComponents(c+o,f+u,g+m,b+v).normalize(),r[3].setComponents(c-o,f-u,g-m,b-v).normalize(),n)r[4].setComponents(s,d,h,y).normalize(),r[5].setComponents(c-s,f-d,g-h,b-y).normalize();else if(r[4].setComponents(c-s,f-d,g-h,b-y).normalize(),t===2e3)r[5].setComponents(c+s,f+d,g+h,b+y).normalize();else if(t===2001)r[5].setComponents(s,d,h,y).normalize();else throw Error(`THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: `+t);return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),Pr.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),Pr.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere(Pr)}intersectsSprite(e){return Pr.center.set(0,0,0),Pr.radius=.7071067811865476+Fr.distanceTo(e.center),Pr.applyMatrix4(e.matrixWorld),this.intersectsSphere(Pr)}intersectsSphere(e){let t=this.planes,n=e.center,r=-e.radius;for(let e=0;e<6;e++)if(t[e].distanceToPoint(n)<r)return!1;return!0}intersectsBox(e){let t=this.planes;for(let n=0;n<6;n++){let r=t[n];if(Ir.x=r.normal.x>0?e.max.x:e.min.x,Ir.y=r.normal.y>0?e.max.y:e.min.y,Ir.z=r.normal.z>0?e.max.z:e.min.z,r.distanceToPoint(Ir)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let n=0;n<6;n++)if(t[n].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},Rr=class extends Vn{constructor(e){super(),this.isLineBasicMaterial=!0,this.type=`LineBasicMaterial`,this.color=new X(16777215),this.map=null,this.linewidth=1,this.linecap=`round`,this.linejoin=`round`,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.linewidth=e.linewidth,this.linecap=e.linecap,this.linejoin=e.linejoin,this.fog=e.fog,this}},zr=new q,Br=new q,Vr=new et,Hr=new cr,Ur=new wn,Wr=new q,Gr=new q,Kr=class extends Dt{constructor(e=new Mn,t=new Rr){super(),this.isLine=!0,this.type=`Line`,this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,n=[0];for(let e=1,r=t.count;e<r;e++)zr.fromBufferAttribute(t,e-1),Br.fromBufferAttribute(t,e),n[e]=n[e-1],n[e]+=zr.distanceTo(Br);e.setAttribute(`lineDistance`,new Z(n,1))}else V(`Line.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.`);return this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,r=this.matrixWorld,i=e.params.Line.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),Ur.copy(n.boundingSphere),Ur.applyMatrix4(r),Ur.radius+=i,e.ray.intersectsSphere(Ur)===!1)return;Vr.copy(r).invert(),Hr.copy(e.ray).applyMatrix4(Vr);let o=i/((this.scale.x+this.scale.y+this.scale.z)/3),s=o*o,c=this.isLineSegments?2:1,l=n.index,u=n.attributes.position;if(l!==null){let n=Math.max(0,a.start),r=Math.min(l.count,a.start+a.count);for(let i=n,a=r-1;i<a;i+=c){let n=l.getX(i),r=l.getX(i+1),a=qr(this,e,Hr,s,n,r,i);a&&t.push(a)}if(this.isLineLoop){let i=l.getX(r-1),a=l.getX(n),o=qr(this,e,Hr,s,i,a,r-1);o&&t.push(o)}}else{let n=Math.max(0,a.start),r=Math.min(u.count,a.start+a.count);for(let i=n,a=r-1;i<a;i+=c){let n=qr(this,e,Hr,s,i,i+1,i);n&&t.push(n)}if(this.isLineLoop){let i=qr(this,e,Hr,s,r-1,n,r-1);i&&t.push(i)}}}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let n=e[t[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let e=0,t=n.length;e<t;e++){let t=n[e].name||String(e);this.morphTargetInfluences.push(0),this.morphTargetDictionary[t]=e}}}}};function qr(e,t,n,r,i,a,o){let s=e.geometry.attributes.position;if(zr.fromBufferAttribute(s,i),Br.fromBufferAttribute(s,a),n.distanceSqToSegment(zr,Br,Wr,Gr)>r)return;Wr.applyMatrix4(e.matrixWorld);let c=t.ray.origin.distanceTo(Wr);if(!(c<t.near||c>t.far))return{distance:c,point:Gr.clone().applyMatrix4(e.matrixWorld),index:o,face:null,faceIndex:null,barycoord:null,object:e}}var Jr=new q,Yr=new q,Xr=class extends Kr{constructor(e,t){super(e,t),this.isLineSegments=!0,this.type=`LineSegments`}computeLineDistances(){let e=this.geometry;if(e.index===null){let t=e.attributes.position,n=[];for(let e=0,r=t.count;e<r;e+=2)Jr.fromBufferAttribute(t,e),Yr.fromBufferAttribute(t,e+1),n[e]=e===0?0:n[e-1],n[e+1]=n[e]+Jr.distanceTo(Yr);e.setAttribute(`lineDistance`,new Z(n,1))}else V(`LineSegments.computeLineDistances(): Computation only possible with non-indexed BufferGeometry.`);return this}},Zr=class extends Kr{constructor(e,t){super(e,t),this.isLineLoop=!0,this.type=`LineLoop`}},Qr=class extends Vn{constructor(e){super(),this.isPointsMaterial=!0,this.type=`PointsMaterial`,this.color=new X(16777215),this.map=null,this.alphaMap=null,this.size=1,this.sizeAttenuation=!0,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.alphaMap=e.alphaMap,this.size=e.size,this.sizeAttenuation=e.sizeAttenuation,this.fog=e.fog,this}},$r=new et,ei=new cr,ti=new wn,ni=new q,ri=class extends Dt{constructor(e=new Mn,t=new Qr){super(),this.isPoints=!0,this.type=`Points`,this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}intersectsFrustum(e){return e.intersectsObject(this)}raycast(e,t){let n=this.geometry,r=this.matrixWorld,i=e.params.Points.threshold,a=n.drawRange;if(n.boundingSphere===null&&n.computeBoundingSphere(),ti.copy(n.boundingSphere),ti.applyMatrix4(r),ti.radius+=i,e.ray.intersectsSphere(ti)===!1)return;$r.copy(r).invert(),ei.copy(e.ray).applyMatrix4($r);let o=i/((this.scale.x+this.scale.y+this.scale.z)/3),s=o*o,c=n.index,l=n.attributes.position;if(c!==null){let n=Math.max(0,a.start),i=Math.min(c.count,a.start+a.count);for(let a=n,o=i;a<o;a++){let n=c.getX(a);ni.fromBufferAttribute(l,n),ii(ni,n,s,r,e,t,this)}}else{let n=Math.max(0,a.start),i=Math.min(l.count,a.start+a.count);for(let a=n,o=i;a<o;a++)ni.fromBufferAttribute(l,a),ii(ni,a,s,r,e,t,this)}}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let n=e[t[0]];if(n!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let e=0,t=n.length;e<t;e++){let t=n[e].name||String(e);this.morphTargetInfluences.push(0),this.morphTargetDictionary[t]=e}}}}};function ii(e,t,n,r,i,a,o){let s=ei.distanceSqToPoint(e);if(s<n){let n=new q;ei.closestPointToPoint(e,n),n.applyMatrix4(r);let c=i.ray.origin.distanceTo(n);if(c<i.near||c>i.far)return;a.push({distance:c,distanceToRay:Math.sqrt(s),point:n,index:t,face:null,faceIndex:null,barycoord:null,object:o})}}var ai=class extends Je{constructor(e=[],t=301,n,r,i,a,o,s,c,l){super(e,t,n,r,i,a,o,s,c,l),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},oi=class extends Je{constructor(e,t,n,r,i,a,o,s,c){super(e,t,n,r,i,a,o,s,c),this.isCanvasTexture=!0,this.needsUpdate=!0}},si=class extends Je{constructor(e,t,n=l,r,a,o,s=i,c=i,u,d=g,f=1){if(d!==1026&&d!==1027)throw Error(`THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat`);super({width:e,height:t,depth:f},r,a,o,s,c,d,n,u),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new We(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return t.compareFunction=this.compareFunction,t}},ci=class extends si{constructor(e,t=l,n=301,r,a,o=i,s=i,c,u=g){let d={width:e,height:e,depth:1},f=[d,d,d,d,d,d];super(e,e,t,n,r,a,o,s,c,u),this.image=f,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(e){this.image=e}},li=class extends Je{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}},ui=class e extends Mn{constructor(e=1,t=1,n=1,r=1,i=1,a=1){super(),this.type=`BoxGeometry`,this.parameters={width:e,height:t,depth:n,widthSegments:r,heightSegments:i,depthSegments:a};let o=this;r=Math.floor(r),i=Math.floor(i),a=Math.floor(a);let s=[],c=[],l=[],u=[],d=0,f=0;p(`z`,`y`,`x`,-1,-1,n,t,e,a,i,0),p(`z`,`y`,`x`,1,-1,n,t,-e,a,i,1),p(`x`,`z`,`y`,1,1,e,n,t,r,a,2),p(`x`,`z`,`y`,1,-1,e,n,-t,r,a,3),p(`x`,`y`,`z`,1,-1,e,t,n,r,i,4),p(`x`,`y`,`z`,-1,-1,e,t,-n,r,i,5),this.setIndex(s),this.setAttribute(`position`,new Z(c,3)),this.setAttribute(`normal`,new Z(l,3)),this.setAttribute(`uv`,new Z(u,2));function p(e,t,n,r,i,a,p,m,h,g,_){let v=a/h,y=p/g,b=a/2,x=p/2,S=m/2,C=h+1,w=g+1,T=0,E=0,D=new q;for(let a=0;a<w;a++){let o=a*y-x;for(let s=0;s<C;s++)D[e]=(s*v-b)*r,D[t]=o*i,D[n]=S,c.push(D.x,D.y,D.z),D[e]=0,D[t]=0,D[n]=m>0?1:-1,l.push(D.x,D.y,D.z),u.push(s/h),u.push(1-a/g),T+=1}for(let e=0;e<g;e++)for(let t=0;t<h;t++){let n=d+t+C*e,r=d+t+C*(e+1),i=d+(t+1)+C*(e+1),a=d+(t+1)+C*e;s.push(n,r,a),s.push(r,i,a),E+=6}o.addGroup(f,E,_),f+=E,d+=T}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}},di=class e extends Mn{constructor(e=1,t=1,n=4,r=8,i=1){super(),this.type=`CapsuleGeometry`,this.parameters={radius:e,height:t,capSegments:n,radialSegments:r,heightSegments:i},t=Math.max(0,t),n=Math.max(1,Math.floor(n)),r=Math.max(3,Math.floor(r)),i=Math.max(1,Math.floor(i));let a=[],o=[],s=[],c=[],l=t/2,u=Math.PI/2*e,d=t,f=2*u+d,p=n*2+i,m=r+1,h=new q,g=new q;for(let _=0;_<=p;_++){let v=0,y=0,b=0,x=0;if(_<=n){let t=_/n,r=t*Math.PI/2;y=-l-e*Math.cos(r),b=e*Math.sin(r),x=-e*Math.cos(r),v=t*u}else if(_<=n+i){let r=(_-n)/i;y=-l+r*t,b=e,x=0,v=u+r*d}else{let t=(_-n-i)/n,r=t*Math.PI/2;y=l+e*Math.sin(r),b=e*Math.cos(r),x=e*Math.sin(r),v=u+d+t*u}let S=Math.max(0,Math.min(1,v/f)),C=0;_===0?C=.5/r:_===p&&(C=-.5/r);for(let e=0;e<=r;e++){let t=e/r,n=t*Math.PI*2,i=Math.sin(n),a=Math.cos(n);g.x=-b*a,g.y=y,g.z=b*i,o.push(g.x,g.y,g.z),h.set(-b*a,x,b*i),h.normalize(),s.push(h.x,h.y,h.z),c.push(t+C,S)}if(_>0){let e=(_-1)*m;for(let t=0;t<r;t++){let n=e+t,r=e+t+1,i=_*m+t,o=_*m+t+1;a.push(n,r,i),a.push(r,o,i)}}}this.setIndex(a),this.setAttribute(`position`,new Z(o,3)),this.setAttribute(`normal`,new Z(s,3)),this.setAttribute(`uv`,new Z(c,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.radius,t.height,t.capSegments,t.radialSegments,t.heightSegments)}},fi=class e extends Mn{constructor(e=1,t=32,n=0,r=Math.PI*2){super(),this.type=`CircleGeometry`,this.parameters={radius:e,segments:t,thetaStart:n,thetaLength:r},t=Math.max(3,t);let i=[],a=[],o=[],s=[],c=new q,l=new K;a.push(0,0,0),o.push(0,0,1),s.push(.5,.5);for(let i=0,u=3;i<=t;i++,u+=3){let d=n+i/t*r;c.x=e*Math.cos(d),c.y=e*Math.sin(d),a.push(c.x,c.y,c.z),o.push(0,0,1),l.x=(a[u]/e+1)/2,l.y=(a[u+1]/e+1)/2,s.push(l.x,l.y)}for(let e=1;e<=t;e++)i.push(e,e+1,0);this.setIndex(i),this.setAttribute(`position`,new Z(a,3)),this.setAttribute(`normal`,new Z(o,3)),this.setAttribute(`uv`,new Z(s,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.radius,t.segments,t.thetaStart,t.thetaLength)}},pi=class e extends Mn{constructor(e=1,t=1,n=1,r=32,i=1,a=!1,o=0,s=Math.PI*2){super(),this.type=`CylinderGeometry`,this.parameters={radiusTop:e,radiusBottom:t,height:n,radialSegments:r,heightSegments:i,openEnded:a,thetaStart:o,thetaLength:s};let c=this;r=Math.floor(r),i=Math.floor(i);let l=[],u=[],d=[],f=[],p=0,m=[],h=n/2,g=0;_(),a===!1&&(e>0&&v(!0),t>0&&v(!1)),this.setIndex(l),this.setAttribute(`position`,new Z(u,3)),this.setAttribute(`normal`,new Z(d,3)),this.setAttribute(`uv`,new Z(f,2));function _(){let a=new q,_=new q,v=0,y=(t-e)/n;for(let c=0;c<=i;c++){let l=[],g=c/i,v=g*(t-e)+e;for(let e=0;e<=r;e++){let t=e/r,i=t*s+o,c=Math.sin(i),m=Math.cos(i);_.x=v*c,_.y=-g*n+h,_.z=v*m,u.push(_.x,_.y,_.z),a.set(c,y,m).normalize(),d.push(a.x,a.y,a.z),f.push(t,1-g),l.push(p++)}m.push(l)}for(let n=0;n<r;n++)for(let r=0;r<i;r++){let a=m[r][n],o=m[r+1][n],s=m[r+1][n+1],c=m[r][n+1];(e>0||r!==0)&&(l.push(a,o,c),v+=3),(t>0||r!==i-1)&&(l.push(o,s,c),v+=3)}c.addGroup(g,v,0),g+=v}function v(n){let i=p,a=new K,m=new q,_=0,v=n===!0?e:t,y=n===!0?1:-1;for(let e=1;e<=r;e++)u.push(0,h*y,0),d.push(0,y,0),f.push(.5,.5),p++;let b=p;for(let e=0;e<=r;e++){let t=e/r*s+o,n=Math.cos(t),i=Math.sin(t);m.x=v*i,m.y=h*y,m.z=v*n,u.push(m.x,m.y,m.z),d.push(0,y,0),a.x=n*.5+.5,a.y=i*.5*y+.5,f.push(a.x,a.y),p++}for(let e=0;e<r;e++){let t=i+e,r=b+e;n===!0?l.push(r,r+1,t):l.push(r+1,r,t),_+=3}c.addGroup(g,_,n===!0?1:2),g+=_}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.radiusTop,t.radiusBottom,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},mi=class e extends pi{constructor(e=1,t=1,n=32,r=1,i=!1,a=0,o=Math.PI*2){super(0,e,t,n,r,i,a,o),this.type=`ConeGeometry`,this.parameters={radius:e,height:t,radialSegments:n,heightSegments:r,openEnded:i,thetaStart:a,thetaLength:o}}static fromJSON(t){return new e(t.radius,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},hi=class e extends Mn{constructor(e=[],t=[],n=1,r=0){super(),this.type=`PolyhedronGeometry`,this.parameters={vertices:e,indices:t,radius:n,detail:r};let i=[],a=[];o(r),c(n),l(),this.setAttribute(`position`,new Z(i,3)),this.setAttribute(`normal`,new Z(i.slice(),3)),this.setAttribute(`uv`,new Z(a,2)),r===0?this.computeVertexNormals():this.normalizeNormals();function o(e){let n=new q,r=new q,i=new q;for(let a=0;a<t.length;a+=3)f(t[a+0],n),f(t[a+1],r),f(t[a+2],i),s(n,r,i,e)}function s(e,t,n,r){let i=r+1,a=[];for(let r=0;r<=i;r++){a[r]=[];let o=e.clone().lerp(n,r/i),s=t.clone().lerp(n,r/i),c=i-r;for(let e=0;e<=c;e++)e===0&&r===i?a[r][e]=o:a[r][e]=o.clone().lerp(s,e/c)}for(let e=0;e<i;e++)for(let t=0;t<2*(i-e)-1;t++){let n=Math.floor(t/2);t%2==0?(d(a[e][n+1]),d(a[e+1][n]),d(a[e][n])):(d(a[e][n+1]),d(a[e+1][n+1]),d(a[e+1][n]))}}function c(e){let t=new q;for(let n=0;n<i.length;n+=3)t.x=i[n+0],t.y=i[n+1],t.z=i[n+2],t.normalize().multiplyScalar(e),i[n+0]=t.x,i[n+1]=t.y,i[n+2]=t.z}function l(){let e=new q;for(let t=0;t<i.length;t+=3){e.x=i[t+0],e.y=i[t+1],e.z=i[t+2];let n=h(e)/2/Math.PI+.5,r=g(e)/Math.PI+.5;a.push(n,1-r)}p(),u()}function u(){for(let e=0;e<a.length;e+=6){let t=a[e+0],n=a[e+2],r=a[e+4];Math.max(t,n,r)>.9&&Math.min(t,n,r)<.1&&(t<.2&&(a[e+0]+=1),n<.2&&(a[e+2]+=1),r<.2&&(a[e+4]+=1))}}function d(e){i.push(e.x,e.y,e.z)}function f(t,n){let r=t*3;n.x=e[r+0],n.y=e[r+1],n.z=e[r+2]}function p(){let e=new q,t=new q,n=new q,r=new q,o=new K,s=new K,c=new K;for(let l=0,u=0;l<i.length;l+=9,u+=6){e.set(i[l+0],i[l+1],i[l+2]),t.set(i[l+3],i[l+4],i[l+5]),n.set(i[l+6],i[l+7],i[l+8]),o.set(a[u+0],a[u+1]),s.set(a[u+2],a[u+3]),c.set(a[u+4],a[u+5]),r.copy(e).add(t).add(n).divideScalar(3);let d=h(r);m(o,u+0,e,d),m(s,u+2,t,d),m(c,u+4,n,d)}}function m(e,t,n,r){r<0&&e.x===1&&(a[t]=e.x-1),n.x===0&&n.z===0&&(a[t]=r/2/Math.PI+.5)}function h(e){return Math.atan2(e.z,-e.x)}function g(e){return Math.atan2(-e.y,Math.sqrt(e.x*e.x+e.z*e.z))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.vertices,t.indices,t.radius,t.detail)}},gi=class{constructor(){this.type=`Curve`,this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){V(`Curve: .getPoint() not implemented.`)}getPointAt(e,t){let n=this.getUtoTmapping(e);return this.getPoint(n,t)}getPoints(e=5){let t=[];for(let n=0;n<=e;n++)t.push(this.getPoint(n/e));return t}getSpacedPoints(e=5){let t=[];for(let n=0;n<=e;n++)t.push(this.getPointAt(n/e));return t}getLength(){let e=this.getLengths();return e[e.length-1]}getLengths(e=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===e+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let t=[],n,r=this.getPoint(0),i=0;t.push(0);for(let a=1;a<=e;a++)n=this.getPoint(a/e),i+=n.distanceTo(r),t.push(i),r=n;return this.cacheArcLengths=t,t}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(e,t=null){let n=this.getLengths(),r=0,i=n.length,a;a=t||e*n[i-1];let o=0,s=i-1,c;for(;o<=s;)if(r=Math.floor(o+(s-o)/2),c=n[r]-a,c<0)o=r+1;else if(c>0)s=r-1;else{s=r;break}if(r=s,n[r]===a)return r/(i-1);let l=n[r],u=n[r+1]-l,d=(a-l)/u;return(r+d)/(i-1)}getTangent(e,t){let n=1e-4,r=e-n,i=e+n;r<0&&(r=0),i>1&&(i=1);let a=this.getPoint(r),o=this.getPoint(i),s=t||(a.isVector2?new K:new q);return s.copy(o).sub(a).normalize(),s}getTangentAt(e,t){let n=this.getUtoTmapping(e);return this.getTangent(n,t)}computeFrenetFrames(e,t=!1){let n=new q,r=[],i=[],a=[],o=new q,s=new et;for(let t=0;t<=e;t++){let n=t/e;r[t]=this.getTangentAt(n,new q)}i[0]=new q,a[0]=new q;let c=Number.MAX_VALUE,l=Math.abs(r[0].x),u=Math.abs(r[0].y),d=Math.abs(r[0].z);l<=c&&(c=l,n.set(1,0,0)),u<=c&&(c=u,n.set(0,1,0)),d<=c&&n.set(0,0,1),o.crossVectors(r[0],n).normalize(),i[0].crossVectors(r[0],o),a[0].crossVectors(r[0],i[0]);for(let t=1;t<=e;t++){if(i[t]=i[t-1].clone(),a[t]=a[t-1].clone(),o.crossVectors(r[t-1],r[t]),o.length()>2**-52){o.normalize();let e=Math.acos(W(r[t-1].dot(r[t]),-1,1));i[t].applyMatrix4(s.makeRotationAxis(o,e))}a[t].crossVectors(r[t],i[t])}if(t===!0){let t=Math.acos(W(i[0].dot(i[e]),-1,1));t/=e,r[0].dot(o.crossVectors(i[0],i[e]))>0&&(t=-t);for(let n=1;n<=e;n++)i[n].applyMatrix4(s.makeRotationAxis(r[n],t*n)),a[n].crossVectors(r[n],i[n])}return{tangents:r,normals:i,binormals:a}}clone(){return new this.constructor().copy(this)}copy(e){return this.arcLengthDivisions=e.arcLengthDivisions,this}toJSON(){let e={metadata:{version:4.7,type:`Curve`,generator:`Curve.toJSON`}};return e.arcLengthDivisions=this.arcLengthDivisions,e.type=this.type,e}fromJSON(e){return this.arcLengthDivisions=e.arcLengthDivisions,this}},_i=class extends gi{constructor(e=0,t=0,n=1,r=1,i=0,a=Math.PI*2,o=!1,s=0){super(),this.isEllipseCurve=!0,this.type=`EllipseCurve`,this.aX=e,this.aY=t,this.xRadius=n,this.yRadius=r,this.aStartAngle=i,this.aEndAngle=a,this.aClockwise=o,this.aRotation=s}getPoint(e,t=new K){let n=t,r=Math.PI*2,i=this.aEndAngle-this.aStartAngle,a=Math.abs(i)<2**-52;for(;i<0;)i+=r;for(;i>r;)i-=r;i<2**-52&&(i=a?0:r),this.aClockwise===!0&&!a&&(i===r?i=-r:i-=r);let o=this.aStartAngle+e*i,s=this.aX+this.xRadius*Math.cos(o),c=this.aY+this.yRadius*Math.sin(o);if(this.aRotation!==0){let e=Math.cos(this.aRotation),t=Math.sin(this.aRotation),n=s-this.aX,r=c-this.aY;s=n*e-r*t+this.aX,c=n*t+r*e+this.aY}return n.set(s,c)}copy(e){return super.copy(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}toJSON(){let e=super.toJSON();return e.aX=this.aX,e.aY=this.aY,e.xRadius=this.xRadius,e.yRadius=this.yRadius,e.aStartAngle=this.aStartAngle,e.aEndAngle=this.aEndAngle,e.aClockwise=this.aClockwise,e.aRotation=this.aRotation,e}fromJSON(e){return super.fromJSON(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}},vi=class extends _i{constructor(e,t,n,r,i,a){super(e,t,n,n,r,i,a),this.isArcCurve=!0,this.type=`ArcCurve`}};function yi(){let e=0,t=0,n=0,r=0;function i(i,a,o,s){e=i,t=o,n=-3*i+3*a-2*o-s,r=2*i-2*a+o+s}return{initCatmullRom:function(e,t,n,r,a){i(t,n,a*(n-e),a*(r-t))},initNonuniformCatmullRom:function(e,t,n,r,a,o,s){let c=(t-e)/a-(n-e)/(a+o)+(n-t)/o,l=(n-t)/o-(r-t)/(o+s)+(r-n)/s;c*=o,l*=o,i(t,n,c,l)},calc:function(i){let a=i*i,o=a*i;return e+t*i+n*a+r*o}}}var bi=new q,xi=new q,Si=new yi,Ci=new yi,wi=new yi,Ti=class extends gi{constructor(e=[],t=!1,n=`centripetal`,r=.5){super(),this.isCatmullRomCurve3=!0,this.type=`CatmullRomCurve3`,this.points=e,this.closed=t,this.curveType=n,this.tension=r}getPoint(e,t=new q){let n=t,r=this.points,i=r.length,a=(i-+!this.closed)*e,o=Math.floor(a),s=a-o;this.closed?o+=o>0?0:(Math.floor(Math.abs(o)/i)+1)*i:s===0&&o===i-1&&(o=i-2,s=1);let c,l;this.closed||o>0?c=r[(o-1)%i]:(xi.subVectors(r[0],r[1]).add(r[0]),c=xi);let u=r[o%i],d=r[(o+1)%i];if(this.closed||o+2<i?l=r[(o+2)%i]:(bi.subVectors(r[i-1],r[i-2]).add(r[i-1]),l=bi),this.curveType===`centripetal`||this.curveType===`chordal`){let e=this.curveType===`chordal`?.5:.25,t=c.distanceToSquared(u)**+e,n=u.distanceToSquared(d)**+e,r=d.distanceToSquared(l)**+e;n<1e-4&&(n=1),t<1e-4&&(t=n),r<1e-4&&(r=n),Si.initNonuniformCatmullRom(c.x,u.x,d.x,l.x,t,n,r),Ci.initNonuniformCatmullRom(c.y,u.y,d.y,l.y,t,n,r),wi.initNonuniformCatmullRom(c.z,u.z,d.z,l.z,t,n,r)}else this.curveType===`catmullrom`&&(Si.initCatmullRom(c.x,u.x,d.x,l.x,this.tension),Ci.initCatmullRom(c.y,u.y,d.y,l.y,this.tension),wi.initCatmullRom(c.z,u.z,d.z,l.z,this.tension));return n.set(Si.calc(s),Ci.calc(s),wi.calc(s)),n}copy(e){super.copy(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let n=e.points[t];this.points.push(n.clone())}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,n=this.points.length;t<n;t++){let n=this.points[t];e.points.push(n.toArray())}return e.closed=this.closed,e.curveType=this.curveType,e.tension=this.tension,e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let n=e.points[t];this.points.push(new q().fromArray(n))}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}};function Ei(e,t,n,r,i){let a=(r-t)*.5,o=(i-n)*.5,s=e*e,c=e*s;return(2*n-2*r+a+o)*c+(-3*n+3*r-2*a-o)*s+a*e+n}function Di(e,t){let n=1-e;return n*n*t}function Oi(e,t){return 2*(1-e)*e*t}function ki(e,t){return e*e*t}function Ai(e,t,n,r){return Di(e,t)+Oi(e,n)+ki(e,r)}function ji(e,t){let n=1-e;return n*n*n*t}function Mi(e,t){let n=1-e;return 3*n*n*e*t}function Ni(e,t){return 3*(1-e)*e*e*t}function Pi(e,t){return e*e*e*t}function Fi(e,t,n,r,i){return ji(e,t)+Mi(e,n)+Ni(e,r)+Pi(e,i)}var Ii=class extends gi{constructor(e=new K,t=new K,n=new K,r=new K){super(),this.isCubicBezierCurve=!0,this.type=`CubicBezierCurve`,this.v0=e,this.v1=t,this.v2=n,this.v3=r}getPoint(e,t=new K){let n=t,r=this.v0,i=this.v1,a=this.v2,o=this.v3;return n.set(Fi(e,r.x,i.x,a.x,o.x),Fi(e,r.y,i.y,a.y,o.y)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},Li=class extends gi{constructor(e=new q,t=new q,n=new q,r=new q){super(),this.isCubicBezierCurve3=!0,this.type=`CubicBezierCurve3`,this.v0=e,this.v1=t,this.v2=n,this.v3=r}getPoint(e,t=new q){let n=t,r=this.v0,i=this.v1,a=this.v2,o=this.v3;return n.set(Fi(e,r.x,i.x,a.x,o.x),Fi(e,r.y,i.y,a.y,o.y),Fi(e,r.z,i.z,a.z,o.z)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},Ri=class extends gi{constructor(e=new K,t=new K){super(),this.isLineCurve=!0,this.type=`LineCurve`,this.v1=e,this.v2=t}getPoint(e,t=new K){let n=t;return e===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(e).add(this.v1)),n}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new K){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},zi=class extends gi{constructor(e=new q,t=new q){super(),this.isLineCurve3=!0,this.type=`LineCurve3`,this.v1=e,this.v2=t}getPoint(e,t=new q){let n=t;return e===1?n.copy(this.v2):(n.copy(this.v2).sub(this.v1),n.multiplyScalar(e).add(this.v1)),n}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new q){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Bi=class extends gi{constructor(e=new K,t=new K,n=new K){super(),this.isQuadraticBezierCurve=!0,this.type=`QuadraticBezierCurve`,this.v0=e,this.v1=t,this.v2=n}getPoint(e,t=new K){let n=t,r=this.v0,i=this.v1,a=this.v2;return n.set(Ai(e,r.x,i.x,a.x),Ai(e,r.y,i.y,a.y)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Vi=class extends gi{constructor(e=new q,t=new q,n=new q){super(),this.isQuadraticBezierCurve3=!0,this.type=`QuadraticBezierCurve3`,this.v0=e,this.v1=t,this.v2=n}getPoint(e,t=new q){let n=t,r=this.v0,i=this.v1,a=this.v2;return n.set(Ai(e,r.x,i.x,a.x),Ai(e,r.y,i.y,a.y),Ai(e,r.z,i.z,a.z)),n}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Hi=class extends gi{constructor(e=[]){super(),this.isSplineCurve=!0,this.type=`SplineCurve`,this.points=e}getPoint(e,t=new K){let n=t,r=this.points,i=(r.length-1)*e,a=Math.floor(i),o=i-a,s=r[a===0?a:a-1],c=r[a],l=r[a>r.length-2?r.length-1:a+1],u=r[a>r.length-3?r.length-1:a+2];return n.set(Ei(o,s.x,c.x,l.x,u.x),Ei(o,s.y,c.y,l.y,u.y)),n}copy(e){super.copy(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let n=e.points[t];this.points.push(n.clone())}return this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,n=this.points.length;t<n;t++){let n=this.points[t];e.points.push(n.toArray())}return e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,n=e.points.length;t<n;t++){let n=e.points[t];this.points.push(new K().fromArray(n))}return this}},Ui=Object.freeze({__proto__:null,ArcCurve:vi,CatmullRomCurve3:Ti,CubicBezierCurve:Ii,CubicBezierCurve3:Li,EllipseCurve:_i,LineCurve:Ri,LineCurve3:zi,QuadraticBezierCurve:Bi,QuadraticBezierCurve3:Vi,SplineCurve:Hi}),Wi=class extends gi{constructor(){super(),this.type=`CurvePath`,this.curves=[],this.autoClose=!1}add(e){this.curves.push(e)}closePath(){let e=this.curves[0].getPoint(0),t=this.curves[this.curves.length-1].getPoint(1);if(!e.equals(t)){let n=e.isVector2===!0?`LineCurve`:`LineCurve3`;this.curves.push(new Ui[n](t,e))}return this}getPoint(e,t){let n=e*this.getLength(),r=this.getCurveLengths(),i=0;for(;i<r.length;){if(r[i]>=n){let e=r[i]-n,a=this.curves[i],o=a.getLength(),s=o===0?0:1-e/o;return a.getPointAt(s,t)}i++}return null}getLength(){let e=this.getCurveLengths();return e[e.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let e=[],t=0;for(let n=0,r=this.curves.length;n<r;n++)t+=this.curves[n].getLength(),e.push(t);return this.cacheLengths=e,e}getSpacedPoints(e=40){let t=[];for(let n=0;n<=e;n++)t.push(this.getPoint(n/e));return this.autoClose&&t.push(t[0]),t}getPoints(e=12){let t=[],n;for(let r=0,i=this.curves;r<i.length;r++){let a=i[r],o=a.isEllipseCurve?e*2:a.isLineCurve||a.isLineCurve3?1:a.isSplineCurve?e*a.points.length:e,s=a.getPoints(o);for(let e=0;e<s.length;e++){let r=s[e];n&&n.equals(r)||(t.push(r),n=r)}}return this.autoClose&&t.length>1&&!t[t.length-1].equals(t[0])&&t.push(t[0]),t}copy(e){super.copy(e),this.curves=[];for(let t=0,n=e.curves.length;t<n;t++){let n=e.curves[t];this.curves.push(n.clone())}return this.autoClose=e.autoClose,this}toJSON(){let e=super.toJSON();e.autoClose=this.autoClose,e.curves=[];for(let t=0,n=this.curves.length;t<n;t++){let n=this.curves[t];e.curves.push(n.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.autoClose=e.autoClose,this.curves=[];for(let t=0,n=e.curves.length;t<n;t++){let n=e.curves[t];this.curves.push(new Ui[n.type]().fromJSON(n))}return this}},Gi=class extends Wi{constructor(e){super(),this.type=`Path`,this.currentPoint=new K,e&&this.setFromPoints(e)}setFromPoints(e){this.moveTo(e[0].x,e[0].y);for(let t=1,n=e.length;t<n;t++)this.lineTo(e[t].x,e[t].y);return this}moveTo(e,t){return this.currentPoint.set(e,t),this}lineTo(e,t){let n=new Ri(this.currentPoint.clone(),new K(e,t));return this.curves.push(n),this.currentPoint.set(e,t),this}quadraticCurveTo(e,t,n,r){let i=new Bi(this.currentPoint.clone(),new K(e,t),new K(n,r));return this.curves.push(i),this.currentPoint.set(n,r),this}bezierCurveTo(e,t,n,r,i,a){let o=new Ii(this.currentPoint.clone(),new K(e,t),new K(n,r),new K(i,a));return this.curves.push(o),this.currentPoint.set(i,a),this}splineThru(e){let t=new Hi([this.currentPoint.clone()].concat(e));return this.curves.push(t),this.currentPoint.copy(e[e.length-1]),this}arc(e,t,n,r,i,a){let o=this.currentPoint.x,s=this.currentPoint.y;return this.absarc(e+o,t+s,n,r,i,a),this}absarc(e,t,n,r,i,a){return this.absellipse(e,t,n,n,r,i,a),this}ellipse(e,t,n,r,i,a,o,s){let c=this.currentPoint.x,l=this.currentPoint.y;return this.absellipse(e+c,t+l,n,r,i,a,o,s),this}absellipse(e,t,n,r,i,a,o,s){let c=new _i(e,t,n,r,i,a,o,s);if(this.curves.length>0){let e=c.getPoint(0);e.equals(this.currentPoint)||this.lineTo(e.x,e.y)}this.curves.push(c);let l=c.getPoint(1);return this.currentPoint.copy(l),this}copy(e){return super.copy(e),this.currentPoint.copy(e.currentPoint),this}toJSON(){let e=super.toJSON();return e.currentPoint=this.currentPoint.toArray(),e}fromJSON(e){return super.fromJSON(e),this.currentPoint.fromArray(e.currentPoint),this}},Ki=class extends Gi{constructor(e){super(e),this.uuid=de(),this.type=`Shape`,this.holes=[]}getPointsHoles(e){let t=[];for(let n=0,r=this.holes.length;n<r;n++)t[n]=this.holes[n].getPoints(e);return t}extractPoints(e){return{shape:this.getPoints(e),holes:this.getPointsHoles(e)}}copy(e){super.copy(e),this.holes=[];for(let t=0,n=e.holes.length;t<n;t++){let n=e.holes[t];this.holes.push(n.clone())}return this}toJSON(){let e=super.toJSON();e.uuid=this.uuid,e.holes=[];for(let t=0,n=this.holes.length;t<n;t++){let n=this.holes[t];e.holes.push(n.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.uuid=e.uuid,this.holes=[];for(let t=0,n=e.holes.length;t<n;t++){let n=e.holes[t];this.holes.push(new Gi().fromJSON(n))}return this}};function qi(e,t,n=2){let r=t&&t.length,i=r?t[0]*n:e.length,a=Ji(e,0,i,n,!0),o=[];if(!a||a.next===a.prev)return o;let s,c,l;if(r&&(a=ta(e,t,a,n)),e.length>80*n){s=e[0],c=e[1];let t=s,r=c;for(let a=n;a<i;a+=n){let n=e[a],i=e[a+1];n<s&&(s=n),i<c&&(c=i),n>t&&(t=n),i>r&&(r=i)}l=Math.max(t-s,r-c),l=l===0?0:32767/l}return Xi(a,o,n,s,c,l,0),o}function Ji(e,t,n,r,i){let a;if(i===Ta(e,t,n,r)>0)for(let i=t;i<n;i+=r)a=Sa(i/r|0,e[i],e[i+1],a);else for(let i=n-r;i>=t;i-=r)a=Sa(i/r|0,e[i],e[i+1],a);return a&&ma(a,a.next)&&(Ca(a),a=a.next),a}function Yi(e,t){if(!e)return e;t||=e;let n=e,r;do if(r=!1,!n.steiner&&(ma(n,n.next)||pa(n.prev,n,n.next)===0)){if(Ca(n),n=t=n.prev,n===n.next)break;r=!0}else n=n.next;while(r||n!==t);return t}function Xi(e,t,n,r,i,a,o){if(!e)return;!o&&a&&oa(e,r,i,a);let s=e;for(;e.prev!==e.next;){let c=e.prev,l=e.next;if(a?Qi(e,r,i,a):Zi(e)){t.push(c.i,e.i,l.i),Ca(e),e=l.next,s=l.next;continue}if(e=l,e===s){o?o===1?(e=$i(Yi(e),t),Xi(e,t,n,r,i,a,2)):o===2&&ea(e,t,n,r,i,a):Xi(Yi(e),t,n,r,i,a,1);break}}}function Zi(e){let t=e.prev,n=e,r=e.next;if(pa(t,n,r)>=0)return!1;let i=t.x,a=n.x,o=r.x,s=t.y,c=n.y,l=r.y,u=Math.min(i,a,o),d=Math.min(s,c,l),f=Math.max(i,a,o),p=Math.max(s,c,l),m=r.next;for(;m!==t;){if(m.x>=u&&m.x<=f&&m.y>=d&&m.y<=p&&da(i,s,a,c,o,l,m.x,m.y)&&pa(m.prev,m,m.next)>=0)return!1;m=m.next}return!0}function Qi(e,t,n,r){let i=e.prev,a=e,o=e.next;if(pa(i,a,o)>=0)return!1;let s=i.x,c=a.x,l=o.x,u=i.y,d=a.y,f=o.y,p=Math.min(s,c,l),m=Math.min(u,d,f),h=Math.max(s,c,l),g=Math.max(u,d,f),_=ca(p,m,t,n,r),v=ca(h,g,t,n,r),y=e.prevZ,b=e.nextZ;for(;y&&y.z>=_&&b&&b.z<=v;){if(y.x>=p&&y.x<=h&&y.y>=m&&y.y<=g&&y!==i&&y!==o&&da(s,u,c,d,l,f,y.x,y.y)&&pa(y.prev,y,y.next)>=0||(y=y.prevZ,b.x>=p&&b.x<=h&&b.y>=m&&b.y<=g&&b!==i&&b!==o&&da(s,u,c,d,l,f,b.x,b.y)&&pa(b.prev,b,b.next)>=0))return!1;b=b.nextZ}for(;y&&y.z>=_;){if(y.x>=p&&y.x<=h&&y.y>=m&&y.y<=g&&y!==i&&y!==o&&da(s,u,c,d,l,f,y.x,y.y)&&pa(y.prev,y,y.next)>=0)return!1;y=y.prevZ}for(;b&&b.z<=v;){if(b.x>=p&&b.x<=h&&b.y>=m&&b.y<=g&&b!==i&&b!==o&&da(s,u,c,d,l,f,b.x,b.y)&&pa(b.prev,b,b.next)>=0)return!1;b=b.nextZ}return!0}function $i(e,t){let n=e;do{let r=n.prev,i=n.next.next;!ma(r,i)&&ha(r,n,n.next,i)&&ya(r,i)&&ya(i,r)&&(t.push(r.i,n.i,i.i),Ca(n),Ca(n.next),n=e=i),n=n.next}while(n!==e);return Yi(n)}function ea(e,t,n,r,i,a){let o=e;do{let e=o.next.next;for(;e!==o.prev;){if(o.i!==e.i&&fa(o,e)){let s=xa(o,e);o=Yi(o,o.next),s=Yi(s,s.next),Xi(o,t,n,r,i,a,0),Xi(s,t,n,r,i,a,0);return}e=e.next}o=o.next}while(o!==e)}function ta(e,t,n,r){let i=[];for(let n=0,a=t.length;n<a;n++){let o=Ji(e,t[n]*r,n<a-1?t[n+1]*r:e.length,r,!1);o===o.next&&(o.steiner=!0),i.push(la(o))}i.sort(na);for(let e=0;e<i.length;e++)n=ra(i[e],n);return n}function na(e,t){let n=e.x-t.x;return n===0&&(n=e.y-t.y,n===0&&(n=(e.next.y-e.y)/(e.next.x-e.x)-(t.next.y-t.y)/(t.next.x-t.x))),n}function ra(e,t){let n=ia(e,t);if(!n)return t;let r=xa(n,e);return Yi(r,r.next),Yi(n,n.next)}function ia(e,t){let n=t,r=e.x,i=e.y,a=-1/0,o;if(ma(e,n))return n;do{if(ma(e,n.next))return n.next;if(i<=n.y&&i>=n.next.y&&n.next.y!==n.y){let e=n.x+(i-n.y)*(n.next.x-n.x)/(n.next.y-n.y);if(e<=r&&e>a&&(a=e,o=n.x<n.next.x?n:n.next,e===r))return o}n=n.next}while(n!==t);if(!o)return null;let s=o,c=o.x,l=o.y,u=1/0;n=o;do{if(r>=n.x&&n.x>=c&&r!==n.x&&ua(i<l?r:a,i,c,l,i<l?a:r,i,n.x,n.y)){let t=Math.abs(i-n.y)/(r-n.x);ya(n,e)&&(t<u||t===u&&(n.x>o.x||n.x===o.x&&aa(o,n)))&&(o=n,u=t)}n=n.next}while(n!==s);return o}function aa(e,t){return pa(e.prev,e,t.prev)<0&&pa(t.next,e,e.next)<0}function oa(e,t,n,r){let i=e;do i.z===0&&(i.z=ca(i.x,i.y,t,n,r)),i.prevZ=i.prev,i.nextZ=i.next,i=i.next;while(i!==e);i.prevZ.nextZ=null,i.prevZ=null,sa(i)}function sa(e){let t,n=1;do{let r=e,i;e=null;let a=null;for(t=0;r;){t++;let o=r,s=0;for(let e=0;e<n&&(s++,o=o.nextZ,o);e++);let c=n;for(;s>0||c>0&&o;)s!==0&&(c===0||!o||r.z<=o.z)?(i=r,r=r.nextZ,s--):(i=o,o=o.nextZ,c--),a?a.nextZ=i:e=i,i.prevZ=a,a=i;r=o}a.nextZ=null,n*=2}while(t>1);return e}function ca(e,t,n,r,i){return e=(e-n)*i|0,t=(t-r)*i|0,e=(e|e<<8)&16711935,e=(e|e<<4)&252645135,e=(e|e<<2)&858993459,e=(e|e<<1)&1431655765,t=(t|t<<8)&16711935,t=(t|t<<4)&252645135,t=(t|t<<2)&858993459,t=(t|t<<1)&1431655765,e|t<<1}function la(e){let t=e,n=e;do(t.x<n.x||t.x===n.x&&t.y<n.y)&&(n=t),t=t.next;while(t!==e);return n}function ua(e,t,n,r,i,a,o,s){return(i-o)*(t-s)>=(e-o)*(a-s)&&(e-o)*(r-s)>=(n-o)*(t-s)&&(n-o)*(a-s)>=(i-o)*(r-s)}function da(e,t,n,r,i,a,o,s){return!(e===o&&t===s)&&ua(e,t,n,r,i,a,o,s)}function fa(e,t){return e.next.i!==t.i&&e.prev.i!==t.i&&!va(e,t)&&(ya(e,t)&&ya(t,e)&&ba(e,t)&&(pa(e.prev,e,t.prev)||pa(e,t.prev,t))||ma(e,t)&&pa(e.prev,e,e.next)>0&&pa(t.prev,t,t.next)>0)}function pa(e,t,n){return(t.y-e.y)*(n.x-t.x)-(t.x-e.x)*(n.y-t.y)}function ma(e,t){return e.x===t.x&&e.y===t.y}function ha(e,t,n,r){let i=_a(pa(e,t,n)),a=_a(pa(e,t,r)),o=_a(pa(n,r,e)),s=_a(pa(n,r,t));return!!(i!==a&&o!==s||i===0&&ga(e,n,t)||a===0&&ga(e,r,t)||o===0&&ga(n,e,r)||s===0&&ga(n,t,r))}function ga(e,t,n){return t.x<=Math.max(e.x,n.x)&&t.x>=Math.min(e.x,n.x)&&t.y<=Math.max(e.y,n.y)&&t.y>=Math.min(e.y,n.y)}function _a(e){return e>0?1:e<0?-1:0}function va(e,t){let n=e;do{if(n.i!==e.i&&n.next.i!==e.i&&n.i!==t.i&&n.next.i!==t.i&&ha(n,n.next,e,t))return!0;n=n.next}while(n!==e);return!1}function ya(e,t){return pa(e.prev,e,e.next)<0?pa(e,t,e.next)>=0&&pa(e,e.prev,t)>=0:pa(e,t,e.prev)<0||pa(e,e.next,t)<0}function ba(e,t){let n=e,r=!1,i=(e.x+t.x)/2,a=(e.y+t.y)/2;do n.y>a!=n.next.y>a&&n.next.y!==n.y&&i<(n.next.x-n.x)*(a-n.y)/(n.next.y-n.y)+n.x&&(r=!r),n=n.next;while(n!==e);return r}function xa(e,t){let n=wa(e.i,e.x,e.y),r=wa(t.i,t.x,t.y),i=e.next,a=t.prev;return e.next=t,t.prev=e,n.next=i,i.prev=n,r.next=n,n.prev=r,a.next=r,r.prev=a,r}function Sa(e,t,n,r){let i=wa(e,t,n);return r?(i.next=r.next,i.prev=r,r.next.prev=i,r.next=i):(i.prev=i,i.next=i),i}function Ca(e){e.next.prev=e.prev,e.prev.next=e.next,e.prevZ&&(e.prevZ.nextZ=e.nextZ),e.nextZ&&(e.nextZ.prevZ=e.prevZ)}function wa(e,t,n){return{i:e,x:t,y:n,prev:null,next:null,z:0,prevZ:null,nextZ:null,steiner:!1}}function Ta(e,t,n,r){let i=0;for(let a=t,o=n-r;a<n;a+=r)i+=(e[o]-e[a])*(e[a+1]+e[o+1]),o=a;return i}var Ea=class{static triangulate(e,t,n=2){return qi(e,t,n)}},Da=class e{static area(e){let t=e.length,n=0;for(let r=t-1,i=0;i<t;r=i++)n+=e[r].x*e[i].y-e[i].x*e[r].y;return n*.5}static isClockWise(t){return e.area(t)<0}static triangulateShape(e,t){let n=[],r=[],i=[];Oa(e),ka(n,e);let a=e.length;t.forEach(Oa);for(let e=0;e<t.length;e++)r.push(a),a+=t[e].length,ka(n,t[e]);let o=Ea.triangulate(n,r);for(let e=0;e<o.length;e+=3)i.push(o.slice(e,e+3));return i}};function Oa(e){let t=e.length;t>2&&e[t-1].equals(e[0])&&e.pop()}function ka(e,t){for(let n=0;n<t.length;n++)e.push(t[n].x),e.push(t[n].y)}var Aa=class e extends Mn{constructor(e=new Ki([new K(.5,.5),new K(-.5,.5),new K(-.5,-.5),new K(.5,-.5)]),t={}){super(),this.type=`ExtrudeGeometry`,this.parameters={shapes:e,options:t},e=Array.isArray(e)?e:[e];let n=this,r=[],i=[];for(let t=0,n=e.length;t<n;t++){let n=e[t];a(n)}this.setAttribute(`position`,new Z(r,3)),this.setAttribute(`uv`,new Z(i,2)),this.computeVertexNormals();function a(e){let a=[],o=t.curveSegments===void 0?12:t.curveSegments,s=t.steps===void 0?1:t.steps,c=t.depth===void 0?1:t.depth,l=t.bevelEnabled===void 0||t.bevelEnabled,u=t.bevelThickness===void 0?.2:t.bevelThickness,d=t.bevelSize===void 0?u-.1:t.bevelSize,f=t.bevelOffset===void 0?0:t.bevelOffset,p=t.bevelSegments===void 0?3:t.bevelSegments,m=t.extrudePath,h=t.UVGenerator===void 0?ja:t.UVGenerator,g,_=!1,v,y,b,x;if(m){g=m.getSpacedPoints(s),_=!0,l=!1;let e=m.isCatmullRomCurve3?m.closed:!1;v=m.computeFrenetFrames(s,e),y=new q,b=new q,x=new q}l||(p=0,u=0,d=0,f=0);let S=e.extractPoints(o),C=S.shape,w=S.holes;if(!Da.isClockWise(C)){C=C.reverse();for(let e=0,t=w.length;e<t;e++){let t=w[e];Da.isClockWise(t)&&(w[e]=t.reverse())}}function T(e){let t=e[0];for(let n=1;n<=e.length;n++){let r=n%e.length,i=e[r],a=i.x-t.x,o=i.y-t.y,s=a*a+o*o,c=Math.max(Math.abs(i.x),Math.abs(i.y),Math.abs(t.x),Math.abs(t.y));if(s<=10000000000000001e-36*c*c){e.splice(r,1),n--;continue}t=i}}T(C),w.forEach(T);let E=w.length,D=C;for(let e=0;e<E;e++){let t=w[e];C=C.concat(t)}function O(e,t,n){return t||H(`ExtrudeGeometry: vec does not exist`),e.clone().addScaledVector(t,n)}let k=C.length;function A(e,t,n){let r,i,a,o=e.x-t.x,s=e.y-t.y,c=n.x-e.x,l=n.y-e.y,u=o*o+s*s,d=o*l-s*c;if(Math.abs(d)>2**-52){let d=Math.sqrt(u),f=Math.sqrt(c*c+l*l),p=t.x-s/d,m=t.y+o/d,h=n.x-l/f,g=n.y+c/f,_=((h-p)*l-(g-m)*c)/(o*l-s*c);r=p+o*_-e.x,i=m+s*_-e.y;let v=r*r+i*i;if(v<=2)return new K(r,i);a=Math.sqrt(v/2)}else{let e=!1;o>2**-52?c>2**-52&&(e=!0):o<-(2**-52)?c<-(2**-52)&&(e=!0):Math.sign(s)===Math.sign(l)&&(e=!0),e?(r=-s,i=o,a=Math.sqrt(u)):(r=o,i=s,a=Math.sqrt(u/2))}return new K(r/a,i/a)}let j=[];for(let e=0,t=D.length,n=t-1,r=e+1;e<t;e++,n++,r++)n===t&&(n=0),r===t&&(r=0),j[e]=A(D[e],D[n],D[r]);let M=[],N,P=j.concat();for(let e=0,t=E;e<t;e++){let t=w[e];N=[];for(let e=0,n=t.length,r=n-1,i=e+1;e<n;e++,r++,i++)r===n&&(r=0),i===n&&(i=0),N[e]=A(t[e],t[r],t[i]);M.push(N),P=P.concat(N)}let F;if(p===0)F=Da.triangulateShape(D,w);else{let e=[],t=[];for(let n=0;n<p;n++){let r=n/p,i=u*Math.cos(r*Math.PI/2),a=d*Math.sin(r*Math.PI/2)+f;for(let t=0,n=D.length;t<n;t++){let n=O(D[t],j[t],a);B(n.x,n.y,-i),r===0&&e.push(n)}for(let e=0,n=E;e<n;e++){let n=w[e];N=M[e];let o=[];for(let e=0,t=n.length;e<t;e++){let t=O(n[e],N[e],a);B(t.x,t.y,-i),r===0&&o.push(t)}r===0&&t.push(o)}}F=Da.triangulateShape(e,t)}let I=F.length,L=d+f;for(let e=0;e<k;e++){let t=l?O(C[e],P[e],L):C[e];_?(b.copy(v.normals[0]).multiplyScalar(t.x),y.copy(v.binormals[0]).multiplyScalar(t.y),x.copy(g[0]).add(b).add(y),B(x.x,x.y,x.z)):B(t.x,t.y,0)}for(let e=1;e<=s;e++)for(let t=0;t<k;t++){let n=l?O(C[t],P[t],L):C[t];_?(b.copy(v.normals[e]).multiplyScalar(n.x),y.copy(v.binormals[e]).multiplyScalar(n.y),x.copy(g[e]).add(b).add(y),B(x.x,x.y,x.z)):B(n.x,n.y,c/s*e)}for(let e=p-1;e>=0;e--){let t=e/p,n=u*Math.cos(t*Math.PI/2),r=d*Math.sin(t*Math.PI/2)+f;for(let e=0,t=D.length;e<t;e++){let t=O(D[e],j[e],r);B(t.x,t.y,c+n)}for(let e=0,t=w.length;e<t;e++){let t=w[e];N=M[e];for(let e=0,i=t.length;e<i;e++){let i=O(t[e],N[e],r);_?B(i.x,i.y+g[s-1].y,g[s-1].x+n):B(i.x,i.y,c+n)}}}R(),ee();function R(){let e=r.length/3;if(l){let e=0,t=k*e;for(let e=0;e<I;e++){let n=F[e];te(n[2]+t,n[1]+t,n[0]+t)}e=s+p*2,t=k*e;for(let e=0;e<I;e++){let n=F[e];te(n[0]+t,n[1]+t,n[2]+t)}}else{for(let e=0;e<I;e++){let t=F[e];te(t[2],t[1],t[0])}for(let e=0;e<I;e++){let t=F[e];te(t[0]+k*s,t[1]+k*s,t[2]+k*s)}}n.addGroup(e,r.length/3-e,0)}function ee(){let e=r.length/3,t=0;z(D,t),t+=D.length;for(let e=0,n=w.length;e<n;e++){let n=w[e];z(n,t),t+=n.length}n.addGroup(e,r.length/3-e,1)}function z(e,t){let n=e.length;for(;--n>=0;){let r=n,i=n-1;i<0&&(i=e.length-1);for(let e=0,n=s+p*2;e<n;e++){let n=k*e,a=k*(e+1);ne(t+r+n,t+i+n,t+i+a,t+r+a)}}}function B(e,t,n){a.push(e),a.push(t),a.push(n)}function te(e,t,i){re(e),re(t),re(i);let a=r.length/3,o=h.generateTopUV(n,r,a-3,a-2,a-1);V(o[0]),V(o[1]),V(o[2])}function ne(e,t,i,a){re(e),re(t),re(a),re(t),re(i),re(a);let o=r.length/3,s=h.generateSideWallUV(n,r,o-6,o-3,o-2,o-1);V(s[0]),V(s[1]),V(s[3]),V(s[1]),V(s[2]),V(s[3])}function re(e){r.push(a[e*3+0]),r.push(a[e*3+1]),r.push(a[e*3+2])}function V(e){i.push(e.x),i.push(e.y)}}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON(),t=this.parameters.shapes,n=this.parameters.options;return Ma(t,n,e)}static fromJSON(t,n){let r=[];for(let e=0,i=t.shapes.length;e<i;e++){let i=n[t.shapes[e]];r.push(i)}let i=t.options.extrudePath;return i!==void 0&&(t.options.extrudePath=new Ui[i.type]().fromJSON(i)),new e(r,t.options)}},ja={generateTopUV:function(e,t,n,r,i){let a=t[n*3],o=t[n*3+1],s=t[r*3],c=t[r*3+1],l=t[i*3],u=t[i*3+1];return[new K(a,o),new K(s,c),new K(l,u)]},generateSideWallUV:function(e,t,n,r,i,a){let o=t[n*3],s=t[n*3+1],c=t[n*3+2],l=t[r*3],u=t[r*3+1],d=t[r*3+2],f=t[i*3],p=t[i*3+1],m=t[i*3+2],h=t[a*3],g=t[a*3+1],_=t[a*3+2];return Math.abs(s-u)<Math.abs(o-l)?[new K(o,1-c),new K(l,1-d),new K(f,1-m),new K(h,1-_)]:[new K(s,1-c),new K(u,1-d),new K(p,1-m),new K(g,1-_)]}};function Ma(e,t,n){if(n.shapes=[],Array.isArray(e))for(let t=0,r=e.length;t<r;t++){let r=e[t];n.shapes.push(r.uuid)}else n.shapes.push(e.uuid);return n.options=Object.assign({},t),t.extrudePath!==void 0&&(n.options.extrudePath=t.extrudePath.toJSON()),n}var Na=class e extends hi{constructor(e=1,t=0){let n=(1+Math.sqrt(5))/2,r=[-1,n,0,1,n,0,-1,-n,0,1,-n,0,0,-1,n,0,1,n,0,-1,-n,0,1,-n,n,0,-1,n,0,1,-n,0,-1,-n,0,1];super(r,[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1],e,t),this.type=`IcosahedronGeometry`,this.parameters={radius:e,detail:t}}static fromJSON(t){return new e(t.radius,t.detail)}},Pa=class e extends Mn{constructor(e=[new K(0,-.5),new K(.5,0),new K(0,.5)],t=12,n=0,r=Math.PI*2){super(),this.type=`LatheGeometry`,this.parameters={points:e,segments:t,phiStart:n,phiLength:r},t=Math.floor(t),r=W(r,0,Math.PI*2);let i=[],a=[],o=[],s=[],c=[],l=1/t,u=new q,d=new K,f=new q,p=new q,m=new q,h=0,g=0;for(let t=0;t<=e.length-1;t++)switch(t){case 0:h=e[t+1].x-e[t].x,g=e[t+1].y-e[t].y,f.x=g*1,f.y=-h,f.z=g*0,m.copy(f),f.normalize(),s.push(f.x,f.y,f.z);break;case e.length-1:s.push(m.x,m.y,m.z);break;default:h=e[t+1].x-e[t].x,g=e[t+1].y-e[t].y,f.x=g*1,f.y=-h,f.z=g*0,p.copy(f),f.x+=m.x,f.y+=m.y,f.z+=m.z,f.normalize(),s.push(f.x,f.y,f.z),m.copy(p)}for(let i=0;i<=t;i++){let f=n+i*l*r,p=Math.sin(f),m=Math.cos(f);for(let n=0;n<=e.length-1;n++){u.x=e[n].x*p,u.y=e[n].y,u.z=e[n].x*m,a.push(u.x,u.y,u.z),d.x=i/t,d.y=n/(e.length-1),o.push(d.x,d.y);let r=s[3*n+0]*p,l=s[3*n+1],f=s[3*n+0]*m;c.push(r,l,f)}}for(let n=0;n<t;n++)for(let t=0;t<e.length-1;t++){let r=t+n*e.length,a=r,o=r+e.length,s=r+e.length+1,c=r+1;i.push(a,o,c),i.push(s,c,o)}this.setIndex(i),this.setAttribute(`position`,new Z(a,3)),this.setAttribute(`uv`,new Z(o,2)),this.setAttribute(`normal`,new Z(c,3))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.points,t.segments,t.phiStart,t.phiLength)}},Fa=class e extends hi{constructor(e=1,t=0){super([1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2],e,t),this.type=`OctahedronGeometry`,this.parameters={radius:e,detail:t}}static fromJSON(t){return new e(t.radius,t.detail)}},Ia=class e extends Mn{constructor(e=1,t=1,n=1,r=1){super(),this.type=`PlaneGeometry`,this.parameters={width:e,height:t,widthSegments:n,heightSegments:r};let i=e/2,a=t/2,o=Math.floor(n),s=Math.floor(r),c=o+1,l=s+1,u=e/o,d=t/s,f=[],p=[],m=[],h=[];for(let e=0;e<l;e++){let t=e*d-a;for(let n=0;n<c;n++){let r=n*u-i;p.push(r,-t,0),m.push(0,0,1),h.push(n/o),h.push(1-e/s)}}for(let e=0;e<s;e++)for(let t=0;t<o;t++){let n=t+c*e,r=t+c*(e+1),i=t+1+c*(e+1),a=t+1+c*e;f.push(n,r,a),f.push(r,i,a)}this.setIndex(f),this.setAttribute(`position`,new Z(p,3)),this.setAttribute(`normal`,new Z(m,3)),this.setAttribute(`uv`,new Z(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.width,t.height,t.widthSegments,t.heightSegments)}},La=class e extends Mn{constructor(e=.5,t=1,n=32,r=1,i=0,a=Math.PI*2){super(),this.type=`RingGeometry`,this.parameters={innerRadius:e,outerRadius:t,thetaSegments:n,phiSegments:r,thetaStart:i,thetaLength:a},n=Math.max(3,n),r=Math.max(1,r);let o=[],s=[],c=[],l=[],u=e,d=(t-e)/r,f=new q,p=new K;for(let e=0;e<=r;e++){for(let e=0;e<=n;e++){let r=i+e/n*a;f.x=u*Math.cos(r),f.y=u*Math.sin(r),s.push(f.x,f.y,f.z),c.push(0,0,1),p.x=(f.x/t+1)/2,p.y=(f.y/t+1)/2,l.push(p.x,p.y)}u+=d}for(let e=0;e<r;e++){let t=e*(n+1);for(let e=0;e<n;e++){let r=e+t,i=r,a=r+n+1,s=r+n+2,c=r+1;o.push(i,a,c),o.push(a,s,c)}}this.setIndex(o),this.setAttribute(`position`,new Z(s,3)),this.setAttribute(`normal`,new Z(c,3)),this.setAttribute(`uv`,new Z(l,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.innerRadius,t.outerRadius,t.thetaSegments,t.phiSegments,t.thetaStart,t.thetaLength)}},Ra=class e extends Mn{constructor(e=1,t=32,n=16,r=0,i=Math.PI*2,a=0,o=Math.PI){super(),this.type=`SphereGeometry`,this.parameters={radius:e,widthSegments:t,heightSegments:n,phiStart:r,phiLength:i,thetaStart:a,thetaLength:o},t=Math.max(3,Math.floor(t)),n=Math.max(2,Math.floor(n));let s=Math.min(a+o,Math.PI),c=0,l=[],u=new q,d=new q,f=[],p=[],m=[],h=[];for(let f=0;f<=n;f++){let g=[],_=f/n,v=a+_*o,y=e*Math.cos(v),b=Math.sqrt(e*e-y*y),x=0;f===0&&a===0?x=.5/t:f===n&&s===Math.PI&&(x=-.5/t);for(let e=0;e<=t;e++){let n=e/t,a=r+n*i;u.x=-b*Math.cos(a),u.y=y,u.z=b*Math.sin(a),p.push(u.x,u.y,u.z),d.copy(u).normalize(),m.push(d.x,d.y,d.z),h.push(n+x,1-_),g.push(c++)}l.push(g)}for(let e=0;e<n;e++)for(let r=0;r<t;r++){let t=l[e][r+1],i=l[e][r],o=l[e+1][r],c=l[e+1][r+1];(e!==0||a>0)&&f.push(t,i,c),(e!==n-1||s<Math.PI)&&f.push(i,o,c)}this.setIndex(f),this.setAttribute(`position`,new Z(p,3)),this.setAttribute(`normal`,new Z(m,3)),this.setAttribute(`uv`,new Z(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.radius,t.widthSegments,t.heightSegments,t.phiStart,t.phiLength,t.thetaStart,t.thetaLength)}},za=class e extends Mn{constructor(e=1,t=.4,n=12,r=48,i=Math.PI*2,a=0,o=Math.PI*2){super(),this.type=`TorusGeometry`,this.parameters={radius:e,tube:t,radialSegments:n,tubularSegments:r,arc:i,thetaStart:a,thetaLength:o},n=Math.floor(n),r=Math.floor(r);let s=[],c=[],l=[],u=[],d=new q,f=new q,p=new q;for(let s=0;s<=n;s++){let m=a+s/n*o;for(let a=0;a<=r;a++){let o=a/r*i;f.x=(e+t*Math.cos(m))*Math.cos(o),f.y=(e+t*Math.cos(m))*Math.sin(o),f.z=t*Math.sin(m),c.push(f.x,f.y,f.z),d.x=e*Math.cos(o),d.y=e*Math.sin(o),p.subVectors(f,d).normalize(),l.push(p.x,p.y,p.z),u.push(a/r),u.push(s/n)}}for(let e=1;e<=n;e++)for(let t=1;t<=r;t++){let n=(r+1)*e+t-1,i=(r+1)*(e-1)+t-1,a=(r+1)*(e-1)+t,o=(r+1)*e+t;s.push(n,i,o),s.push(i,a,o)}this.setIndex(s),this.setAttribute(`position`,new Z(c,3)),this.setAttribute(`normal`,new Z(l,3)),this.setAttribute(`uv`,new Z(u,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(t){return new e(t.radius,t.tube,t.radialSegments,t.tubularSegments,t.arc,t.thetaStart,t.thetaLength)}},Ba=class e extends Mn{constructor(e=new Vi(new q(-1,-1,0),new q(-1,1,0),new q(1,1,0)),t=64,n=1,r=8,i=!1){super(),this.type=`TubeGeometry`,this.parameters={path:e,tubularSegments:t,radius:n,radialSegments:r,closed:i};let a=e.computeFrenetFrames(t,i);this.tangents=a.tangents,this.normals=a.normals,this.binormals=a.binormals;let o=new q,s=new q,c=new K,l=new q,u=[],d=[],f=[],p=[];m(),this.setIndex(p),this.setAttribute(`position`,new Z(u,3)),this.setAttribute(`normal`,new Z(d,3)),this.setAttribute(`uv`,new Z(f,2));function m(){for(let e=0;e<t;e++)h(e);h(i===!1?t:0),_(),g()}function h(i){l=e.getPointAt(i/t,l);let c=a.normals[i],f=a.binormals[i];for(let e=0;e<=r;e++){let t=e/r*Math.PI*2,i=Math.sin(t),a=-Math.cos(t);s.x=a*c.x+i*f.x,s.y=a*c.y+i*f.y,s.z=a*c.z+i*f.z,s.normalize(),d.push(s.x,s.y,s.z),o.x=l.x+n*s.x,o.y=l.y+n*s.y,o.z=l.z+n*s.z,u.push(o.x,o.y,o.z)}}function g(){for(let e=1;e<=t;e++)for(let t=1;t<=r;t++){let n=(r+1)*(e-1)+(t-1),i=(r+1)*e+(t-1),a=(r+1)*e+t,o=(r+1)*(e-1)+t;p.push(n,i,o),p.push(i,a,o)}}function _(){for(let e=0;e<=t;e++)for(let n=0;n<=r;n++)c.x=e/t,c.y=n/r,f.push(c.x,c.y)}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON();return e.path=this.parameters.path.toJSON(),e}static fromJSON(t){return new e(new Ui[t.path.type]().fromJSON(t.path),t.tubularSegments,t.radius,t.radialSegments,t.closed)}};function Va(e){let t={};for(let n in e){t[n]={};for(let r in e[n]){let i=e[n][r];if(Ua(i))i.isRenderTargetTexture?(V(`UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms().`),t[n][r]=null):t[n][r]=i.clone();else if(Array.isArray(i))if(Ua(i[0])){let e=[];for(let t=0,n=i.length;t<n;t++)e[t]=i[t].clone();t[n][r]=e}else t[n][r]=i.slice();else t[n][r]=i}}return t}function Ha(e){let t={};for(let n=0;n<e.length;n++){let r=Va(e[n]);for(let e in r)t[e]=r[e]}return t}function Ua(e){return e&&(e.isColor||e.isMatrix3||e.isMatrix4||e.isVector2||e.isVector3||e.isVector4||e.isTexture||e.isQuaternion)}function Wa(e){let t=[];for(let n=0;n<e.length;n++)t.push(e[n].clone());return t}function Ga(e){let t=e.getRenderTarget();return t===null?e.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:Re.workingColorSpace}var Ka={clone:Va,merge:Ha},qa=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,Ja=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,Ya=class extends Vn{constructor(e){super(),this.isShaderMaterial=!0,this.type=`ShaderMaterial`,this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=qa,this.fragmentShader=Ja,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=Va(e.uniforms),this.uniformsGroups=Wa(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this.defaultAttributeValues=Object.assign({},e.defaultAttributeValues),this.index0AttributeName=e.index0AttributeName,this.uniformsNeedUpdate=e.uniformsNeedUpdate,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let n in this.uniforms){let r=this.uniforms[n].value;r&&r.isTexture?t.uniforms[n]={type:`t`,value:r.toJSON(e).uuid}:r&&r.isColor?t.uniforms[n]={type:`c`,value:r.getHex()}:r&&r.isVector2?t.uniforms[n]={type:`v2`,value:r.toArray()}:r&&r.isVector3?t.uniforms[n]={type:`v3`,value:r.toArray()}:r&&r.isVector4?t.uniforms[n]={type:`v4`,value:r.toArray()}:r&&r.isMatrix3?t.uniforms[n]={type:`m3`,value:r.toArray()}:r&&r.isMatrix4?t.uniforms[n]={type:`m4`,value:r.toArray()}:t.uniforms[n]={value:r}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let n={};for(let e in this.extensions)this.extensions[e]===!0&&(n[e]=!0);return Object.keys(n).length>0&&(t.extensions=n),t}fromJSON(e,t){if(super.fromJSON(e,t),e.uniforms!==void 0)for(let n in e.uniforms){let r=e.uniforms[n];switch(this.uniforms[n]={},r.type){case`t`:this.uniforms[n].value=t[r.value]||null;break;case`c`:this.uniforms[n].value=new X().setHex(r.value);break;case`v2`:this.uniforms[n].value=new K().fromArray(r.value);break;case`v3`:this.uniforms[n].value=new q().fromArray(r.value);break;case`v4`:this.uniforms[n].value=new Ye().fromArray(r.value);break;case`m3`:this.uniforms[n].value=new Y().fromArray(r.value);break;case`m4`:this.uniforms[n].value=new et().fromArray(r.value);break;default:this.uniforms[n].value=r.value}}if(e.defines!==void 0&&(this.defines=e.defines),e.vertexShader!==void 0&&(this.vertexShader=e.vertexShader),e.fragmentShader!==void 0&&(this.fragmentShader=e.fragmentShader),e.glslVersion!==void 0&&(this.glslVersion=e.glslVersion),e.extensions!==void 0)for(let t in e.extensions)this.extensions[t]=e.extensions[t];return e.lights!==void 0&&(this.lights=e.lights),e.clipping!==void 0&&(this.clipping=e.clipping),this}},Xa=class extends Ya{constructor(e){super(e),this.isRawShaderMaterial=!0,this.type=`RawShaderMaterial`}},Za=class extends Vn{constructor(e){super(),this.isMeshStandardMaterial=!0,this.type=`MeshStandardMaterial`,this.defines={STANDARD:``},this.color=new X(16777215),this.roughness=1,this.metalness=0,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new X(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=0,this.normalScale=new K(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.roughnessMap=null,this.metalnessMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new ut,this.envMapIntensity=1,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap=`round`,this.wireframeLinejoin=`round`,this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={STANDARD:``},this.color.copy(e.color),this.roughness=e.roughness,this.metalness=e.metalness,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.roughnessMap=e.roughnessMap,this.metalnessMap=e.metalnessMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.envMapIntensity=e.envMapIntensity,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},Qa=class extends Vn{constructor(e){super(),this.isMeshPhongMaterial=!0,this.type=`MeshPhongMaterial`,this.color=new X(16777215),this.specular=new X(1118481),this.shininess=30,this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new X(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=0,this.normalScale=new K(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new ut,this.combine=0,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap=`round`,this.wireframeLinejoin=`round`,this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.specular.copy(e.specular),this.shininess=e.shininess,this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.envMapIntensity=e.envMapIntensity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},$a=class extends Vn{constructor(e){super(),this.isMeshLambertMaterial=!0,this.type=`MeshLambertMaterial`,this.color=new X(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new X(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=0,this.normalScale=new K(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new ut,this.combine=0,this.reflectivity=1,this.envMapIntensity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap=`round`,this.wireframeLinejoin=`round`,this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.emissive.copy(e.emissive),this.emissiveMap=e.emissiveMap,this.emissiveIntensity=e.emissiveIntensity,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.envMapIntensity=e.envMapIntensity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.flatShading=e.flatShading,this.fog=e.fog,this}},eo=class extends Vn{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type=`MeshDepthMaterial`,this.depthPacking=3200,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},to=class extends Vn{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type=`MeshDistanceMaterial`,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}},no=class extends Vn{constructor(e){super(),this.isMeshMatcapMaterial=!0,this.defines={MATCAP:``},this.type=`MeshMatcapMaterial`,this.color=new X(16777215),this.matcap=null,this.map=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=0,this.normalScale=new K(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.alphaMap=null,this.wireframe=!1,this.wireframeLinewidth=1,this.flatShading=!1,this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.defines={MATCAP:``},this.color.copy(e.color),this.matcap=e.matcap,this.map=e.map,this.bumpMap=e.bumpMap,this.bumpScale=e.bumpScale,this.normalMap=e.normalMap,this.normalMapType=e.normalMapType,this.normalScale.copy(e.normalScale),this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.alphaMap=e.alphaMap,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.flatShading=e.flatShading,this.fog=e.fog,this}};function ro(e,t){return!e||e.constructor===t?e:typeof t.BYTES_PER_ELEMENT==`number`?new t(e):Array.prototype.slice.call(e)}function io(e){return e!==void 0&&e.inTangents!==void 0&&e.outTangents!==void 0}var ao=class{constructor(e,t,n,r){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=r===void 0?new t.constructor(n):r,this.sampleValues=t,this.valueSize=n,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,n=this._cachedIndex,r=t[n],i=t[n-1];validate_interval:{seek:{let a;linear_scan:{forward_scan:if(!(e<r)){for(let a=n+2;;){if(r===void 0){if(e<i)break forward_scan;return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}if(n===a)break;if(i=r,r=t[++n],e<r)break seek}a=t.length;break linear_scan}if(!(e>=i)){let o=t[1];e<o&&(n=2,i=o);for(let a=n-2;;){if(i===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===a)break;if(r=i,i=t[--n-1],e>=i)break seek}a=n,n=0;break linear_scan}break validate_interval}for(;n<a;){let r=n+a>>>1;e<t[r]?a=r:n=r+1}if(r=t[n],i=t[n-1],i===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(r===void 0)return n=t.length,this._cachedIndex=n,this.copySampleValue_(n-1)}this._cachedIndex=n,this.intervalChanged_(n,i,r)}return this.interpolate_(n,i,e,r)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,n=this.sampleValues,r=this.valueSize,i=e*r;for(let e=0;e!==r;++e)t[e]=n[i+e];return t}interpolate_(){throw Error(`THREE.Interpolant: Call to abstract method.`)}intervalChanged_(){}},oo=class extends ao{constructor(e,t,n,r){super(e,t,n,r),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:D,endingEnd:D}}intervalChanged_(e,t,n){let r=this.parameterPositions,i=e-2,a=e+1,o=r[i],s=r[a];if(o===void 0)switch(this.getSettings_().endingStart){case O:i=e,o=2*t-n;break;case k:i=r.length-2,o=t+r[i]-r[i+1];break;default:i=e,o=n}if(s===void 0)switch(this.getSettings_().endingEnd){case O:a=e,s=2*n-t;break;case k:a=1,s=n+r[1]-r[0];break;default:a=e-1,s=t}let c=(n-t)*.5,l=this.valueSize;this._weightPrev=c/(t-o),this._weightNext=c/(s-n),this._offsetPrev=i*l,this._offsetNext=a*l}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=e*o,c=s-o,l=this._offsetPrev,u=this._offsetNext,d=this._weightPrev,f=this._weightNext,p=(n-t)/(r-t),m=p*p,h=m*p,g=-d*h+2*d*m-d*p,_=(1+d)*h+(-1.5-2*d)*m+(-.5+d)*p+1,v=(-1-f)*h+(1.5+f)*m+.5*p,y=f*h-f*m;for(let e=0;e!==o;++e)i[e]=g*a[l+e]+_*a[c+e]+v*a[s+e]+y*a[u+e];return i}},so=class extends ao{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=e*o,c=s-o,l=(n-t)/(r-t),u=1-l;for(let e=0;e!==o;++e)i[e]=a[c+e]*u+a[s+e]*l;return i}},co=class extends ao{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e){return this.copySampleValue_(e-1)}},lo=class extends ao{interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=e*o,c=s-o,l=this.inTangents,u=this.outTangents;if(!l||!u){let e=(n-t)/(r-t),l=1-e;for(let t=0;t!==o;++t)i[t]=a[c+t]*l+a[s+t]*e;return i}let d=o*2,f=e-1;for(let p=0;p!==o;++p){let o=a[c+p],m=a[s+p],h=f*d+p*2,g=u[h],_=u[h+1],v=e*d+p*2,y=l[v],b=l[v+1];i[p]=uo(po(n,t,g,y,r),o,_,b,m)}return i}};function uo(e,t,n,r,i){let a=1-e;return a*a*a*t+3*a*a*e*n+3*a*e*e*r+e*e*e*i}function fo(e,t,n,r,i){let a=1-e;return 3*a*a*(n-t)+6*a*e*(r-n)+3*e*e*(i-r)}function po(e,t,n,r,i){let a=(e-t)/(i-t);for(let o=0;o<8;o++){let o=uo(a,t,n,r,i)-e;if(Math.abs(o)<1e-10)break;let s=fo(a,t,n,r,i);if(Math.abs(s)<1e-10)break;a=Math.max(0,Math.min(1,a-o/s))}return a}var mo=class{constructor(e,t,n,r){if(e===void 0)throw Error(`THREE.KeyframeTrack: track name is undefined`);if(t===void 0||t.length===0)throw Error(`THREE.KeyframeTrack: no keyframes in track named `+e);this.name=e,this.times=ro(t,this.TimeBufferType),this.values=ro(n,this.ValueBufferType),this.setInterpolation(r||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,n;if(t.toJSON!==this.toJSON)n=t.toJSON(e);else{n={name:e.name,times:ro(e.times,Array),values:ro(e.values,Array)};let t=e.getInterpolation();t!==e.DefaultInterpolation&&(n.interpolation=t),io(e.settings)&&(n.settings={inTangents:ro(e.settings.inTangents,Array),outTangents:ro(e.settings.outTangents,Array)})}return n.type=e.ValueTypeName,n}InterpolantFactoryMethodDiscrete(e){return new co(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new so(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new oo(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodBezier(e){let t=new lo(this.times,this.values,this.getValueSize(),e);return this.settings&&(t.inTangents=this.settings.inTangents,t.outTangents=this.settings.outTangents),t}setInterpolation(e){let t;switch(e){case C:t=this.InterpolantFactoryMethodDiscrete;break;case w:t=this.InterpolantFactoryMethodLinear;break;case T:t=this.InterpolantFactoryMethodSmooth;break;case E:t=this.InterpolantFactoryMethodBezier;break}if(t===void 0){let t=`unsupported interpolation for `+this.ValueTypeName+` keyframe track named `+this.name;if(this.createInterpolant===void 0)if(e!==this.DefaultInterpolation)this.setInterpolation(this.DefaultInterpolation);else throw Error(t);return V(`KeyframeTrack:`,t),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return C;case this.InterpolantFactoryMethodLinear:return w;case this.InterpolantFactoryMethodSmooth:return T;case this.InterpolantFactoryMethodBezier:return E}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let n=0,r=t.length;n!==r;++n)t[n]+=e}return this}scale(e){if(e!==1){let t=this.times;for(let n=0,r=t.length;n!==r;++n)t[n]*=e;io(this.settings)&&(ho(this.settings.inTangents,e),ho(this.settings.outTangents,e))}return this}trim(e,t){let n=this.times,r=n.length,i=0,a=r-1;for(;i!==r&&n[i]<e;)++i;for(;a!==-1&&n[a]>t;)--a;if(++a,i!==0||a!==r){i>=a&&(a=Math.max(a,1),i=a-1);let e=this.getValueSize();this.times=n.slice(i,a),this.values=this.values.slice(i*e,a*e)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(H(`KeyframeTrack: Invalid value size in track.`,this),e=!1);let n=this.times,r=this.values,i=n.length;i===0&&(H(`KeyframeTrack: Track is empty.`,this),e=!1);let a=null;for(let t=0;t!==i;t++){let r=n[t];if(typeof r==`number`&&isNaN(r)){H(`KeyframeTrack: Time is not a valid number.`,this,t,r),e=!1;break}if(a!==null&&a>r){H(`KeyframeTrack: Out of order keys.`,this,t,r,a),e=!1;break}a=r}if(r!==void 0&&ee(r))for(let t=0,n=r.length;t!==n;++t){let n=r[t];if(isNaN(n)){H(`KeyframeTrack: Value is not a valid number.`,this,t,n),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),n=this.getValueSize(),r=this.getInterpolation()===T,i=e.length-1,a=1;for(let o=1;o<i;++o){let i=!1,s=e[o];if(s!==e[o+1]&&(o!==1||s!==e[0]))if(r)i=!0;else{let e=o*n,r=e-n,a=e+n;for(let o=0;o!==n;++o){let n=t[e+o];if(n!==t[r+o]||n!==t[a+o]){i=!0;break}}}if(i){if(o!==a){e[a]=e[o];let r=o*n,i=a*n;for(let e=0;e!==n;++e)t[i+e]=t[r+e]}++a}}if(i>0){e[a]=e[i];for(let e=i*n,r=a*n,o=0;o!==n;++o)t[r+o]=t[e+o];++a}return a===e.length?(this.times=e,this.values=t):(this.times=e.slice(0,a),this.values=t.slice(0,a*n)),this}clone(){let e=this.times.slice(),t=this.values.slice(),n=this.constructor,r=new n(this.name,e,t);return r.createInterpolant=this.createInterpolant,io(this.settings)&&(r.settings={inTangents:this.settings.inTangents.slice(),outTangents:this.settings.outTangents.slice()}),r}};function ho(e,t){for(let n=0,r=e.length;n!==r;n+=2)e[n]*=t}mo.prototype.ValueTypeName=``,mo.prototype.TimeBufferType=Float32Array,mo.prototype.ValueBufferType=Float32Array,mo.prototype.DefaultInterpolation=w;var go=class extends mo{constructor(e,t,n){super(e,t,n)}};go.prototype.ValueTypeName=`bool`,go.prototype.ValueBufferType=Array,go.prototype.DefaultInterpolation=C,go.prototype.InterpolantFactoryMethodLinear=void 0,go.prototype.InterpolantFactoryMethodSmooth=void 0;var _o=class extends mo{constructor(e,t,n,r){super(e,t,n,r)}};_o.prototype.ValueTypeName=`color`;var vo=class extends mo{constructor(e,t,n,r){super(e,t,n,r)}};vo.prototype.ValueTypeName=`number`;var yo=class extends ao{constructor(e,t,n,r){super(e,t,n,r)}interpolate_(e,t,n,r){let i=this.resultBuffer,a=this.sampleValues,o=this.valueSize,s=(n-t)/(r-t),c=e*o;for(let e=c+o;c!==e;c+=4)Me.slerpFlat(i,0,a,c-o,a,c,s);return i}},bo=class extends mo{constructor(e,t,n,r){super(e,t,n,r)}InterpolantFactoryMethodLinear(e){return new yo(this.times,this.values,this.getValueSize(),e)}};bo.prototype.ValueTypeName=`quaternion`,bo.prototype.InterpolantFactoryMethodSmooth=void 0;var xo=class extends mo{constructor(e,t,n){super(e,t,n)}};xo.prototype.ValueTypeName=`string`,xo.prototype.ValueBufferType=Array,xo.prototype.DefaultInterpolation=C,xo.prototype.InterpolantFactoryMethodLinear=void 0,xo.prototype.InterpolantFactoryMethodSmooth=void 0;var So=class extends mo{constructor(e,t,n,r){super(e,t,n,r)}};So.prototype.ValueTypeName=`vector`;var Co={enabled:!1,files:{},add:function(e,t){this.enabled!==!1&&(wo(e)||(this.files[e]=t))},get:function(e){if(this.enabled!==!1&&!wo(e))return this.files[e]},remove:function(e){delete this.files[e]},clear:function(){this.files={}}};function wo(e){try{let t=e.slice(e.indexOf(`:`)+1);return new URL(t).protocol===`blob:`}catch{return!1}}var To=new class{constructor(e,t,n){let r=this,i=!1,a=0,o=0,s,c=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=n,this._abortController=null,this.itemStart=function(e){o++,i===!1&&r.onStart!==void 0&&r.onStart(e,a,o),i=!0},this.itemEnd=function(e){a++,r.onProgress!==void 0&&r.onProgress(e,a,o),a===o&&(i=!1,r.onLoad!==void 0&&r.onLoad())},this.itemError=function(e){r.onError!==void 0&&r.onError(e)},this.resolveURL=function(e){return e=e.normalize(`NFC`),s?s(e):e},this.setURLModifier=function(e){return s=e,this},this.addHandler=function(e,t){return c.push(e,t),this},this.removeHandler=function(e){let t=c.indexOf(e);return t!==-1&&c.splice(t,2),this},this.getHandler=function(e){for(let t=0,n=c.length;t<n;t+=2){let n=c[t],r=c[t+1];if(n.global&&(n.lastIndex=0),n.test(e))return r}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||=new AbortController,this._abortController}},Eo=class{constructor(e){this.manager=e===void 0?To:e,this.crossOrigin=`anonymous`,this.withCredentials=!1,this.path=``,this.resourcePath=``,this.requestHeader={},typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`observe`,{detail:this}))}load(){}loadAsync(e,t){let n=this;return new Promise(function(r,i){n.load(e,r,t,i)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}abort(){return this}};Eo.DEFAULT_MATERIAL_NAME=`__DEFAULT`;var Do=new WeakMap,Oo=class extends Eo{constructor(e){super(e)}load(e,t,n,r){this.path!==void 0&&(e=this.path+e),e=this.manager.resolveURL(e);let i=this,a=Co.get(`image:${e}`);if(a!==void 0){if(a.complete===!0)i.manager.itemStart(e),setTimeout(function(){t&&t(a),i.manager.itemEnd(e)},0);else{let e=Do.get(a);e===void 0&&(e=[],Do.set(a,e)),e.push({onLoad:t,onError:r})}return a}let o=z(`img`);function s(){l(),t&&t(this);let n=Do.get(this)||[];for(let e=0;e<n.length;e++){let t=n[e];t.onLoad&&t.onLoad(this)}Do.delete(this),i.manager.itemEnd(e)}function c(t){l(),r&&r(t),Co.remove(`image:${e}`);let n=Do.get(this)||[];for(let e=0;e<n.length;e++){let r=n[e];r.onError&&r.onError(t)}Do.delete(this),i.manager.itemError(e),i.manager.itemEnd(e)}function l(){o.removeEventListener(`load`,s,!1),o.removeEventListener(`error`,c,!1)}return o.addEventListener(`load`,s,!1),o.addEventListener(`error`,c,!1),e.slice(0,5)!==`data:`&&this.crossOrigin!==void 0&&(o.crossOrigin=this.crossOrigin),Co.add(`image:${e}`,o),i.manager.itemStart(e),o.src=e,o}},ko=class extends Eo{constructor(e){super(e)}load(e,t,n,r){let i=new Je,a=new Oo(this.manager);return a.setCrossOrigin(this.crossOrigin),a.setPath(this.path),a.load(e,function(e){i.image=e,i.needsUpdate=!0,t!==void 0&&t(i)},n,r),i}},Ao=class extends Dt{constructor(e,t=1){super(),this.isLight=!0,this.type=`Light`,this.color=new X(e),this.intensity=t}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,t}},jo=class extends Ao{constructor(e,t,n){super(e,n),this.isHemisphereLight=!0,this.type=`HemisphereLight`,this.position.copy(Dt.DEFAULT_UP),this.updateMatrix(),this.groundColor=new X(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}toJSON(e){let t=super.toJSON(e);return t.object.groundColor=this.groundColor.getHex(),t}},Mo=new et,No=new q,Po=new q,Fo=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.biasNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new K(512,512),this.mapType=s,this.map=null,this.mapPass=null,this.matrix=new et,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new Lr,this._frameExtents=new K(1,1),this._viewportCount=1,this._viewports=[new Ye(0,0,1,1)]}getViewportCount(){return this._viewportCount}getCamera(){return this.camera}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera;No.setFromMatrixPosition(e.matrixWorld),t.position.copy(No),Po.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(Po),t.updateMatrixWorld(),this._updateMatrix(t,this.matrix,this._frustum)}_updateMatrix(e,t,n,r){Mo.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),n.setFromProjectionMatrix(Mo,e.coordinateSystem,e.reversedDepth);let i=this._frameExtents,a=r?r.z/i.x:1,o=r?r.w/i.y:1,s=r?r.x/i.x:0,c=r?r.y/i.y:0;e.coordinateSystem===2001||e.reversedDepth?t.set(.5*a,0,0,.5*a+s,0,.5*o,0,.5*o+c,0,0,1,0,0,0,0,1):t.set(.5*a,0,0,.5*a+s,0,.5*o,0,.5*o+c,0,0,.5,.5,0,0,0,1),t.multiply(Mo)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this.biasNode=e.biasNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return e.intensity=this.intensity,e.bias=this.bias,e.normalBias=this.normalBias,e.radius=this.radius,e.blurSamples=this.blurSamples,e.mapSize=this.mapSize.toArray(),e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}},Io=new q,Lo=new Me,Ro=new q,zo=class extends Dt{constructor(){super(),this.isCamera=!0,this.type=`Camera`,this.matrixWorldInverse=new et,this.projectionMatrix=new et,this.projectionMatrixInverse=new et,this.coordinateSystem=L,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorld.decompose(Io,Lo,Ro),Ro.x===1&&Ro.y===1&&Ro.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Io,Lo,Ro.set(1,1,1)).invert()}updateWorldMatrix(e,t,n=!1){super.updateWorldMatrix(e,t,n),this.matrixWorld.decompose(Io,Lo,Ro),Ro.x===1&&Ro.y===1&&Ro.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(Io,Lo,Ro.set(1,1,1)).invert()}clone(){return new this.constructor().copy(this)}},Bo=new q,Vo=new K,Ho=new K,Uo=class extends zo{constructor(e=50,t=1,n=.1,r=2e3){super(),this.isPerspectiveCamera=!0,this.type=`PerspectiveCamera`,this.fov=e,this.zoom=1,this.near=n,this.far=r,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=ue*2*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(le*.5*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return ue*2*Math.atan(Math.tan(le*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,n){Bo.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(Bo.x,Bo.y).multiplyScalar(-e/Bo.z),Bo.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(Bo.x,Bo.y).multiplyScalar(-e/Bo.z)}getViewSize(e,t){return this.getViewBounds(e,Vo,Ho),t.subVectors(Ho,Vo)}setViewOffset(e,t,n,r,i,a){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=r,this.view.width=i,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(le*.5*this.fov)/this.zoom,n=2*t,r=this.aspect*n,i=-.5*r,a=this.view;if(this.view!==null&&this.view.enabled){let e=a.fullWidth,o=a.fullHeight;i+=a.offsetX*r/e,t-=a.offsetY*n/o,r*=a.width/e,n*=a.height/o}let o=this.filmOffset;o!==0&&(i+=e*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(i,i+r,t,t-n,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}},Wo=class extends Fo{constructor(){super(new Uo(90,1,.5,500)),this.isPointLightShadow=!0}},Go=class extends Ao{constructor(e,t,n=0,r=2){super(e,t),this.isPointLight=!0,this.type=`PointLight`,this.distance=n,this.decay=r,this.shadow=new Wo}get power(){return this.intensity*4*Math.PI}set power(e){this.intensity=e/(4*Math.PI)}dispose(){super.dispose(),this.shadow.dispose()}copy(e,t){return super.copy(e,t),this.distance=e.distance,this.decay=e.decay,this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.distance=this.distance,t.object.decay=this.decay,t.object.shadow=this.shadow.toJSON(),t}},Ko=class extends zo{constructor(e=-1,t=1,n=1,r=-1,i=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type=`OrthographicCamera`,this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=n,this.bottom=r,this.near=i,this.far=a,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,n,r,i,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=n,this.view.offsetY=r,this.view.width=i,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),n=(this.right+this.left)/2,r=(this.top+this.bottom)/2,i=n-e,a=n+e,o=r+t,s=r-t;if(this.view!==null&&this.view.enabled){let e=(this.right-this.left)/this.view.fullWidth/this.zoom,t=(this.top-this.bottom)/this.view.fullHeight/this.zoom;i+=e*this.view.offsetX,a=i+e*this.view.width,o-=t*this.view.offsetY,s=o-t*this.view.height}this.projectionMatrix.makeOrthographic(i,a,o,s,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},qo=class extends Fo{constructor(){super(new Ko(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},Jo=class extends Ao{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type=`DirectionalLight`,this.position.copy(Dt.DEFAULT_UP),this.updateMatrix(),this.target=new Dt,this.shadow=new qo}dispose(){super.dispose(),this.shadow.dispose()}copy(e){return super.copy(e),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.shadow=this.shadow.toJSON(),t.object.target=this.target.uuid,t}},Yo=class extends Mn{constructor(){super(),this.isInstancedBufferGeometry=!0,this.type=`InstancedBufferGeometry`,this.instanceCount=1/0}copy(e){return super.copy(e),this.instanceCount=e.instanceCount,this}toJSON(){let e=super.toJSON();return e.instanceCount=this.instanceCount,e.isInstancedBufferGeometry=!0,e}},Xo=-90,Zo=1,Qo=class extends Dt{constructor(e,t,n){super(),this.type=`CubeCamera`,this.renderTarget=n,this.coordinateSystem=null,this.activeMipmapLevel=0;let r=new Uo(Xo,Zo,e,t);r.layers=this.layers,this.add(r);let i=new Uo(Xo,Zo,e,t);i.layers=this.layers,this.add(i);let a=new Uo(Xo,Zo,e,t);a.layers=this.layers,this.add(a);let o=new Uo(Xo,Zo,e,t);o.layers=this.layers,this.add(o);let s=new Uo(Xo,Zo,e,t);s.layers=this.layers,this.add(s);let c=new Uo(Xo,Zo,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[n,r,i,a,o,s]=t;for(let e of t)this.remove(e);if(e===2e3)n.up.set(0,1,0),n.lookAt(1,0,0),r.up.set(0,1,0),r.lookAt(-1,0,0),i.up.set(0,0,-1),i.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),s.up.set(0,1,0),s.lookAt(0,0,-1);else if(e===2001)n.up.set(0,-1,0),n.lookAt(-1,0,0),r.up.set(0,-1,0),r.lookAt(1,0,0),i.up.set(0,0,1),i.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),s.up.set(0,-1,0),s.lookAt(0,0,-1);else throw Error(`THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: `+e);for(let e of t)this.add(e),e.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:n,activeMipmapLevel:r}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[i,a,o,s,c,l]=this.children,u=e.getRenderTarget(),d=e.getActiveCubeFace(),f=e.getActiveMipmapLevel(),p=e.xr.enabled;e.xr.enabled=!1;let m=n.texture.generateMipmaps;n.texture.generateMipmaps=!1;let h=!1;h=e.isWebGLRenderer===!0?e.state.buffers.depth.getReversed():e.reversedDepthBuffer,e.setRenderTarget(n,0,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,i),e.setRenderTarget(n,1,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,a),e.setRenderTarget(n,2,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,o),e.setRenderTarget(n,3,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,s),e.setRenderTarget(n,4,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,c),n.texture.generateMipmaps=m,e.setRenderTarget(n,5,r),h&&e.autoClear===!1&&e.clearDepth(),e.render(t,l),e.setRenderTarget(u,d,f),e.xr.enabled=p,n.texture.needsPMREMUpdate=!0}},$o=class extends Uo{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e}},es=`\\[\\]\\.:\\/`,ts=RegExp(`[\\[\\]\\.:\\/]`,`g`),ns=`[^\\[\\]\\.:\\/]`,rs=`[^`+es.replace(`\\.`,``)+`]`,is=`((?:WC+[\\/:])*)`.replace(`WC`,ns),as=`(WCOD+)?`.replace(`WCOD`,rs),os=`(?:\\.(WC+)(?:\\[(.+)\\])?)?`.replace(`WC`,ns),ss=`\\.(WC+)(?:\\[(.+)\\])?`.replace(`WC`,ns),cs=RegExp(`^`+is+as+os+ss+`$`),ls=[`material`,`materials`,`bones`,`map`],us=class{constructor(e,t,n){let r=n||ds.parseTrackName(t);this._targetGroup=e,this._bindings=e.subscribe_(t,r)}getValue(e,t){this.bind();let n=this._targetGroup.nCachedObjects_,r=this._bindings[n];r!==void 0&&r.getValue(e,t)}setValue(e,t){let n=this._bindings;for(let r=this._targetGroup.nCachedObjects_,i=n.length;r!==i;++r)n[r].setValue(e,t)}bind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].bind()}unbind(){let e=this._bindings;for(let t=this._targetGroup.nCachedObjects_,n=e.length;t!==n;++t)e[t].unbind()}},ds=class e{constructor(t,n,r){this.path=n,this.parsedPath=r||e.parseTrackName(n),this.node=e.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,n,r){return t&&t.isAnimationObjectGroup?new e.Composite(t,n,r):new e(t,n,r)}static sanitizeNodeName(e){return e.replace(/\s/g,`_`).replace(ts,``)}static parseTrackName(e){let t=cs.exec(e);if(t===null)throw Error(`THREE.PropertyBinding: Cannot parse trackName: `+e);let n={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},r=n.nodeName&&n.nodeName.lastIndexOf(`.`);if(r!==void 0&&r!==-1){let e=n.nodeName.substring(r+1);ls.indexOf(e)!==-1&&(n.nodeName=n.nodeName.substring(0,r),n.objectName=e)}if(n.propertyName===null||n.propertyName.length===0)throw Error(`THREE.PropertyBinding: can not parse propertyName from trackName: `+e);return n}static findNode(e,t){if(t===void 0||t===``||t===`.`||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let n=e.skeleton.getBoneByName(t);if(n!==void 0)return n}if(e.children){let n=function(e){for(let r=0;r<e.length;r++){let i=e[r];if(i.name===t||i.uuid===t)return i;let a=n(i.children);if(a)return a}return null},r=n(e.children);if(r)return r}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)e[t++]=n[r]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)n[r]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)n[r]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let n=this.resolvedProperty;for(let r=0,i=n.length;r!==i;++r)n[r]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let t=this.node,n=this.parsedPath,r=n.objectName,i=n.propertyName,a=n.propertyIndex;if(t||(t=e.findNode(this.rootNode,n.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t){V(`PropertyBinding: No target node found for track: `+this.path+`.`);return}if(r){let e=n.objectIndex;switch(r){case`materials`:if(!t.material){H(`PropertyBinding: Can not bind to material as node does not have a material.`,this);return}if(!t.material.materials){H(`PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.`,this);return}t=t.material.materials;break;case`bones`:if(!t.skeleton){H(`PropertyBinding: Can not bind to bones as node does not have a skeleton.`,this);return}t=t.skeleton.bones;for(let n=0;n<t.length;n++)if(t[n].name===e){e=n;break}break;case`map`:if(`map`in t){t=t.map;break}if(!t.material){H(`PropertyBinding: Can not bind to material as node does not have a material.`,this);return}if(!t.material.map){H(`PropertyBinding: Can not bind to material.map as node.material does not have a map.`,this);return}t=t.material.map;break;default:if(t[r]===void 0){H(`PropertyBinding: Can not bind to objectName of node undefined.`,this);return}t=t[r]}if(e!==void 0){if(t[e]===void 0){H(`PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.`,this,t);return}t=t[e]}}let o=t[i];if(o===void 0){let e=n.nodeName;H(`PropertyBinding: Trying to update property for track: `+e+`.`+i+` but it wasn't found.`,t);return}let s=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?s=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(s=this.Versioning.MatrixWorldNeedsUpdate);let c=this.BindingType.Direct;if(a!==void 0){if(i===`morphTargetInfluences`){if(!t.geometry){H(`PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.`,this);return}if(!t.geometry.morphAttributes){H(`PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.`,this);return}t.morphTargetDictionary[a]!==void 0&&(a=t.morphTargetDictionary[a])}c=this.BindingType.ArrayElement,this.resolvedProperty=o,this.propertyIndex=a}else o.fromArray!==void 0&&o.toArray!==void 0?(c=this.BindingType.HasFromToArray,this.resolvedProperty=o):Array.isArray(o)?(c=this.BindingType.EntireArray,this.resolvedProperty=o):this.propertyName=i;this.getValue=this.GetterByBindingType[c],this.setValue=this.SetterByBindingTypeAndVersioning[c][s]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};ds.Composite=us,ds.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3},ds.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2},ds.prototype.GetterByBindingType=[ds.prototype._getValue_direct,ds.prototype._getValue_array,ds.prototype._getValue_arrayElement,ds.prototype._getValue_toArray],ds.prototype.SetterByBindingTypeAndVersioning=[[ds.prototype._setValue_direct,ds.prototype._setValue_direct_setNeedsUpdate,ds.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[ds.prototype._setValue_array,ds.prototype._setValue_array_setNeedsUpdate,ds.prototype._setValue_array_setMatrixWorldNeedsUpdate],[ds.prototype._setValue_arrayElement,ds.prototype._setValue_arrayElement_setNeedsUpdate,ds.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[ds.prototype._setValue_fromArray,ds.prototype._setValue_fromArray_setNeedsUpdate,ds.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var fs=new et,ps=class{constructor(e,t,n=0,r=1/0){this.ray=new cr(e,t),this.near=n,this.far=r,this.camera=null,this.layers=new dt,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(e,t){this.ray.set(e,t)}setFromCamera(e,t){t.isPerspectiveCamera?(this.ray.origin.setFromMatrixPosition(t.matrixWorld),this.ray.direction.set(e.x,e.y,.5).unproject(t).sub(this.ray.origin).normalize(),this.camera=t):t.isOrthographicCamera?(this.ray.origin.set(e.x,e.y,t.projectionMatrix.elements[14]).unproject(t),this.ray.direction.set(0,0,-1).transformDirection(t.matrixWorld),this.camera=t):H(`Raycaster: Unsupported camera type: `+t.type)}setFromXRController(e){return fs.identity().extractRotation(e.matrixWorld),this.ray.origin.setFromMatrixPosition(e.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(fs),this}intersectObject(e,t=!0,n=[]){return hs(e,this,n,t),n.sort(ms),n}intersectObjects(e,t=!0,n=[]){for(let r=0,i=e.length;r<i;r++)hs(e[r],this,n,t);return n.sort(ms),n}};function ms(e,t){return e.distance-t.distance}function hs(e,t,n,r){let i=!0;if(e.layers.test(t.layers)&&e.raycast(t,n)===!1&&(i=!1),i===!0&&r===!0){let r=e.children;for(let e=0,i=r.length;e<i;e++)hs(r[e],t,n,!0)}}(class e{static{e.prototype.isMatrix2=!0}constructor(e,t,n,r){this.elements=[1,0,0,1],e!==void 0&&this.set(e,t,n,r)}identity(){return this.set(1,0,0,1),this}fromArray(e,t=0){for(let n=0;n<4;n++)this.elements[n]=e[n+t];return this}set(e,t,n,r){let i=this.elements;return i[0]=e,i[2]=t,i[1]=n,i[3]=r,this}});function gs(e,t,n,r){let i=_s(r);switch(n){case 1021:return e*t;case v:return e*t/i.components*i.byteLength;case y:return e*t/i.components*i.byteLength;case b:return e*t*2/i.components*i.byteLength;case x:return e*t*2/i.components*i.byteLength;case 1022:return e*t*3/i.components*i.byteLength;case h:return e*t*4/i.components*i.byteLength;case S:return e*t*4/i.components*i.byteLength;case 33776:case 33777:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*8;case 33778:case 33779:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*16;case 35841:case 35843:return Math.max(e,16)*Math.max(t,8)/4;case 35840:case 35842:return Math.max(e,8)*Math.max(t,8)/2;case 36196:case 37492:case 37488:case 37489:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*8;case 37496:case 37490:case 37491:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*16;case 37808:return Math.floor((e+3)/4)*Math.floor((t+3)/4)*16;case 37809:return Math.floor((e+4)/5)*Math.floor((t+3)/4)*16;case 37810:return Math.floor((e+4)/5)*Math.floor((t+4)/5)*16;case 37811:return Math.floor((e+5)/6)*Math.floor((t+4)/5)*16;case 37812:return Math.floor((e+5)/6)*Math.floor((t+5)/6)*16;case 37813:return Math.floor((e+7)/8)*Math.floor((t+4)/5)*16;case 37814:return Math.floor((e+7)/8)*Math.floor((t+5)/6)*16;case 37815:return Math.floor((e+7)/8)*Math.floor((t+7)/8)*16;case 37816:return Math.floor((e+9)/10)*Math.floor((t+4)/5)*16;case 37817:return Math.floor((e+9)/10)*Math.floor((t+5)/6)*16;case 37818:return Math.floor((e+9)/10)*Math.floor((t+7)/8)*16;case 37819:return Math.floor((e+9)/10)*Math.floor((t+9)/10)*16;case 37820:return Math.floor((e+11)/12)*Math.floor((t+9)/10)*16;case 37821:return Math.floor((e+11)/12)*Math.floor((t+11)/12)*16;case 36492:case 36494:case 36495:return Math.ceil(e/4)*Math.ceil(t/4)*16;case 36283:case 36284:return Math.ceil(e/4)*Math.ceil(t/4)*8;case 36285:case 36286:return Math.ceil(e/4)*Math.ceil(t/4)*16}throw Error(`Unable to determine texture byte length for ${n} format.`)}function _s(e){switch(e){case s:case 1010:return{byteLength:1,components:1};case c:case 1011:case d:return{byteLength:2,components:1};case f:case p:return{byteLength:2,components:4};case l:case 1013:case u:return{byteLength:4,components:1};case 35902:case 35899:return{byteLength:4,components:3}}throw Error(`THREE.TextureUtils: Unknown texture type ${e}.`)}typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`register`,{detail:{revision:`186`}})),typeof window<`u`&&(window.__THREE__?V(`WARNING: Multiple instances of Three.js being imported.`):window.__THREE__=`186`);function vs(){let e=null,t=!1,n=null,r=null;function i(t,a){r=e.requestAnimationFrame(i),n(t,a)}return{start:function(){t!==!0&&n!==null&&e!==null&&(r=e.requestAnimationFrame(i),t=!0)},stop:function(){e!==null&&e.cancelAnimationFrame(r),t=!1},setAnimationLoop:function(e){n=e},setContext:function(t){e=t}}}function ys(e){let t=new WeakMap;function n(t,n){let r=t.array,i=t.usage,a=r.byteLength,o=e.createBuffer();e.bindBuffer(n,o),e.bufferData(n,r,i),t.onUploadCallback();let s;if(r instanceof Float32Array)s=e.FLOAT;else if(typeof Float16Array<`u`&&r instanceof Float16Array)s=e.HALF_FLOAT;else if(r instanceof Uint16Array)s=t.isFloat16BufferAttribute?e.HALF_FLOAT:e.UNSIGNED_SHORT;else if(r instanceof Int16Array)s=e.SHORT;else if(r instanceof Uint32Array)s=e.UNSIGNED_INT;else if(r instanceof Int32Array)s=e.INT;else if(r instanceof Int8Array)s=e.BYTE;else if(r instanceof Uint8Array)s=e.UNSIGNED_BYTE;else if(r instanceof Uint8ClampedArray)s=e.UNSIGNED_BYTE;else throw Error(`THREE.WebGLAttributes: Unsupported buffer data format: `+r);return{buffer:o,type:s,bytesPerElement:r.BYTES_PER_ELEMENT,version:t.version,size:a}}function r(t,n,r){let i=n.array,a=n.updateRanges;if(e.bindBuffer(r,t),a.length===0)e.bufferSubData(r,0,i);else{a.sort((e,t)=>e.start-t.start);let t=0;for(let e=1;e<a.length;e++){let n=a[t],r=a[e];r.start<=n.start+n.count+1?n.count=Math.max(n.count,r.start+r.count-n.start):(++t,a[t]=r)}a.length=t+1;for(let t=0,n=a.length;t<n;t++){let n=a[t];e.bufferSubData(r,n.start*i.BYTES_PER_ELEMENT,i,n.start,n.count)}n.clearUpdateRanges()}n.onUploadCallback()}function i(e){return e.isInterleavedBufferAttribute&&(e=e.data),t.get(e)}function a(n){n.isInterleavedBufferAttribute&&(n=n.data);let r=t.get(n);r&&(e.deleteBuffer(r.buffer),t.delete(n))}function o(e,i){if(e.isInterleavedBufferAttribute&&(e=e.data),e.isGLBufferAttribute){let n=t.get(e);(!n||n.version<e.version)&&t.set(e,{buffer:e.buffer,type:e.type,bytesPerElement:e.elementSize,version:e.version});return}let a=t.get(e);if(a===void 0)t.set(e,n(e,i));else if(a.version<e.version){if(a.size!==e.array.byteLength)throw Error(`THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.`);r(a.buffer,e,i),a.version=e.version}}return{get:i,remove:a,update:o}}var bs={alphahash_fragment:`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,alphahash_pars_fragment:`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,alphamap_fragment:`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,alphamap_pars_fragment:`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,alphatest_fragment:`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,alphatest_pars_fragment:`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,aomap_fragment:`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,aomap_pars_fragment:`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,batching_pars_vertex:`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,batching_vertex:`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,begin_vertex:`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,beginnormal_vertex:`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,bsdfs:`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,iridescence_fragment:`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,bumpmap_pars_fragment:`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,clipping_planes_fragment:`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,clipping_planes_pars_fragment:`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,clipping_planes_pars_vertex:`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,clipping_planes_vertex:`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,color_fragment:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,color_pars_fragment:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,color_pars_vertex:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,color_vertex:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,common:`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,cube_uv_reflection_fragment:`#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,defaultnormal_vertex:`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,displacementmap_pars_vertex:`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,displacementmap_vertex:`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,emissivemap_fragment:`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,emissivemap_pars_fragment:`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,colorspace_fragment:`gl_FragColor = linearToOutputTexel( gl_FragColor );`,colorspace_pars_fragment:`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,envmap_fragment:`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,envmap_common_pars_fragment:`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
#endif`,envmap_pars_fragment:`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,envmap_pars_vertex:`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,envmap_physical_pars_fragment:`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_RETROREFLECTION
		vec3 getIBLRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 retroVec = normalize( mix( viewDir, normal, pow4( roughness ) ) );
				retroVec = transformDirectionByInverseViewMatrix( retroVec, viewMatrix );
				vec4 envMapColor = textureCubeUV( envMap, envMapRotation * retroVec, roughness );
				return envMapColor.rgb * envMapIntensity;
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
		#ifdef USE_RETROREFLECTION
			vec3 getIBLAnisotropyRetroRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
				#ifdef ENVMAP_TYPE_CUBE_UV
					vec3 bentNormal = cross( bitangent, viewDir );
					bentNormal = normalize( cross( bentNormal, bitangent ) );
					bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
					return getIBLRetroRadiance( viewDir, bentNormal, roughness );
				#else
					return vec3( 0.0 );
				#endif
			}
		#endif
	#endif
#endif`,envmap_vertex:`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,fog_vertex:`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,fog_pars_vertex:`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,fog_fragment:`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,fog_pars_fragment:`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,gradientmap_pars_fragment:`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,lightmap_pars_fragment:`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,lights_lambert_fragment:`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,lights_lambert_pars_fragment:`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,lights_pars_begin:`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_SUN_LIGHTS > 0
	struct SunLight {
		vec3 direction;
		vec3 color;
	};
	uniform SunLight sunLights[ NUM_SUN_LIGHTS ];
	void getSunLightInfo( const in SunLight sunLight, out IncidentLight light ) {
		light.color = sunLight.color;
		light.direction = sunLight.direction;
		light.visible = true;
	}
#endif
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif
#include <lightprobes_pars_fragment>`,lights_toon_fragment:`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,lights_toon_pars_fragment:`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,lights_phong_fragment:`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,lights_phong_pars_fragment:`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,lights_physical_fragment:`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_RETROREFLECTION
	material.retroreflectivity = retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,lights_physical_pars_fragment:`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	vec2 dfg;
	vec3 multiScatteringCompensation;
	#ifdef USE_RETROREFLECTION
		float retroreflectivity;
	#endif
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0Dielectric;
		vec3 iridescenceF0Metallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec2 fab, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec2 fab, const in vec3 specularColor, const in float specularF90, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = texture2D( ltc_1, uvClearcoat );
			vec4 t2Clearcoat = texture2D( ltc_2, uvClearcoat );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	#ifdef USE_RETROREFLECTION
		vec3 retroViewDir = reflect( - geometryViewDir, geometryNormal );
		vec3 retroSpecularBRDF = BRDF_GGX( directLight.direction, retroViewDir, geometryNormal, material );
		specularBRDF = mix( specularBRDF, retroSpecularBRDF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directSpecular += irradiance * specularBRDF * material.multiScatteringCompensation;
	vec3 halfDir = normalize( directLight.direction + geometryViewDir );
	float dotVH = saturate( dot( geometryViewDir, halfDir ) );
	vec3 F = F_Schlick( material.specularColor, material.specularF90, dotVH );
	#ifdef USE_RETROREFLECTION
		vec3 retroHalfDir = normalize( directLight.direction + retroViewDir );
		float dotRetroVH = saturate( dot( retroViewDir, retroHalfDir ) );
		vec3 retroF = F_Schlick( material.specularColor, material.specularF90, dotRetroVH );
		F = mix( F, retroF, saturate( material.retroreflectivity ) );
	#endif
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScattering, multiScattering );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScattering, multiScattering );
	#endif
	vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - singleScattering - multiScattering );
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		sheenSpecularIndirect += irradiance * material.sheenColor * sheenAlbedo * RECIPROCAL_PI;
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness ) * RECIPROCAL_PI;
 	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( material.dfg, material.specularColor, material.specularF90, material.iridescence, material.iridescenceF0Dielectric, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( material.dfg, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceF0Metallic, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( material.dfg, material.specularColor, material.specularF90, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( material.dfg, material.diffuseColor, material.specularF90, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 totalScatteringDielectric = singleScatteringDielectric + multiScatteringDielectric;
	vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	vec3 indirectSpecular = radiance * singleScattering;
	indirectSpecular += multiScattering * cosineWeightedIrradiance;
	vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
		indirectDiffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
	reflectedLight.indirectDiffuse += indirectDiffuse;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,lights_fragment_begin:`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		vec3 iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		vec3 iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( iridescenceFresnelDielectric, iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0Dielectric = Schlick_to_F0( iridescenceFresnelDielectric, 1.0, dotNVi );
		material.iridescenceF0Metallic = Schlick_to_F0( iridescenceFresnelMetallic, 1.0, dotNVi );
	}
#endif
#ifdef STANDARD
	float dotNVms = saturate( dot( geometryNormal, geometryViewDir ) );
	material.dfg = texture2D( dfgLUT, vec2( material.roughness, dotNVms ) ).rg;
	#if ( NUM_SUN_LIGHTS > 0 || NUM_DIR_LIGHTS > 0 || NUM_POINT_LIGHTS > 0 || NUM_SPOT_LIGHTS > 0 )
		float EssMs = material.dfg.x + material.dfg.y;
		material.multiScatteringCompensation = 1.0 + material.specularColorBlended * ( 1.0 / EssMs - 1.0 );
	#endif
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SUN_LIGHTS > 0 ) && defined( RE_Direct )
	SunLight sunLight;
	#if defined( USE_SHADOWMAP ) && NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHTS; i ++ ) {
		sunLight = sunLights[ i ];
		getSunLightInfo( sunLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SUN_LIGHT_SHADOWS )
		sunLightShadow = sunLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getSunShadow( sunShadowMap[ i ], sunLightShadow, UNROLLED_LOOP_INDEX ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#ifdef USE_LIGHT_PROBES_GRID
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		irradiance += getLightProbeGridIrradiance( probeWorldPos, probeWorldNormal );
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,lights_fragment_maps:`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			iblIrradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		vec3 iblRadiance = getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		vec3 iblRadiance = getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_RETROREFLECTION
		#ifdef USE_ANISOTROPY
			vec3 retroIBLRadiance = getIBLAnisotropyRetroRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
		#else
			vec3 retroIBLRadiance = getIBLRetroRadiance( geometryViewDir, geometryNormal, material.roughness );
		#endif
		iblRadiance = mix( iblRadiance, retroIBLRadiance, saturate( material.retroreflectivity ) );
	#endif
	radiance += iblRadiance;
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,lights_fragment_end:`#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,lightprobes_pars_fragment:`#ifdef USE_LIGHT_PROBES_GRID
uniform highp sampler3D probesSH;
uniform vec3 probesMin;
uniform vec3 probesMax;
uniform vec3 probesResolution;
vec3 getLightProbeGridIrradiance( vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 resMinusOne = res - 1.0;
	vec3 probeSpacing = gridRange / resMinusOne;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.0, 1.0 );
	uvw = uvw * resMinusOne / res + 0.5 / res;
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = texture( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ) );
	vec4 s1 = texture( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ) );
	vec4 s2 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s3 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s4 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s5 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s6 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ) );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,logdepthbuf_fragment:`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,logdepthbuf_pars_fragment:`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,logdepthbuf_pars_vertex:`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,logdepthbuf_vertex:`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,map_fragment:`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,map_pars_fragment:`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,map_particle_fragment:`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,map_particle_pars_fragment:`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,metalnessmap_fragment:`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,metalnessmap_pars_fragment:`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,morphinstance_vertex:`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,morphcolor_vertex:`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,morphnormal_vertex:`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,morphtarget_pars_vertex:`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,morphtarget_vertex:`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,normal_fragment_begin:`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,normal_fragment_maps:`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,normal_pars_fragment:`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,normal_pars_vertex:`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,normal_vertex:`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,normalmap_pars_fragment:`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,clearcoat_normal_fragment_begin:`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,clearcoat_normal_fragment_maps:`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,clearcoat_pars_fragment:`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,iridescence_pars_fragment:`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,opaque_fragment:`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,packing:`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,premultiplied_alpha_fragment:`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,project_vertex:`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,dithering_fragment:`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,dithering_pars_fragment:`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,roughnessmap_fragment:`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,roughnessmap_pars_fragment:`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,shadowmap_pars_fragment:`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		#define SUN_LIGHT_CASCADES 2
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#else
			uniform sampler2D sunShadowMap[ NUM_SUN_LIGHT_SHADOWS ];
		#endif
		uniform mat4 sunShadowMatrix[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		uniform vec4 sunShadowCascade[ NUM_SUN_LIGHT_SHADOWS * SUN_LIGHT_CASCADES ];
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
		struct SunLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SunLightShadow sunLightShadows[ NUM_SUN_LIGHT_SHADOWS ];
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			shadowCoord.z += shadowBias;
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				float radius = shadowRadius * texelSize.x;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = texture2D( shadowMap, shadowCoord.xy ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = texture2D( shadowMap, shadowCoord.xy ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_SUN_LIGHT_SHADOWS > 0
		float getSunShadow(
			#if defined( SHADOWMAP_TYPE_PCF )
				sampler2DShadow shadowMap,
			#else
				sampler2D shadowMap,
			#endif
			SunLightShadow sunLightShadow,
			int shadowIndex
		) {
			vec4 shadowWorldPosition = vec4( vSunShadowWorldPosition.xyz + vSunShadowWorldNormal * sunLightShadow.shadowNormalBias, 1.0 );
			float viewDepth = vSunShadowWorldPosition.w;
			int cascadeOffset = shadowIndex * SUN_LIGHT_CASCADES;
			float shadow = 1.0;
			for ( int i = SUN_LIGHT_CASCADES - 1; i >= 0; i -- ) {
				vec4 cascade = sunShadowCascade[ cascadeOffset + i ];
				if ( viewDepth >= cascade.x && viewDepth < cascade.y ) {
					float cascadeShadow = getShadow(
						shadowMap,
						sunLightShadow.shadowMapSize,
						sunLightShadow.shadowIntensity,
						sunLightShadow.shadowBias,
						sunLightShadow.shadowRadius,
						sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition
					);
					shadow = mix( cascadeShadow, shadow, smoothstep( cascade.z, cascade.y, viewDepth ) );
				}
			}
			return shadow;
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float dp = ( shadowCameraNear * ( shadowCameraFar - viewSpaceZ ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
				dp -= shadowBias;
			#else
				float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
				dp += shadowBias;
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			vec2 sample0 = vogelDiskSample( 0, 5, phi );
			vec2 sample1 = vogelDiskSample( 1, 5, phi );
			vec2 sample2 = vogelDiskSample( 2, 5, phi );
			vec2 sample3 = vogelDiskSample( 3, 5, phi );
			vec2 sample4 = vogelDiskSample( 4, 5, phi );
			shadow = (
				texture( shadowMap, vec4( bd3D + ( tangent * sample0.x + bitangent * sample0.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample1.x + bitangent * sample1.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample2.x + bitangent * sample2.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample3.x + bitangent * sample3.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample4.x + bitangent * sample4.y ) * texelSize, dp ) )
			) * 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureCube( shadowMap, bd3D ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,shadowmap_pars_vertex:`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
		varying vec4 vSunShadowWorldPosition;
		varying vec3 vSunShadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,shadowmap_vertex:`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_SUN_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_SUN_LIGHT_SHADOWS > 0
		vSunShadowWorldPosition = vec4( worldPosition.xyz, - mvPosition.z );
		vSunShadowWorldNormal = shadowWorldNormal;
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,shadowmask_pars_fragment:`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_SUN_LIGHT_SHADOWS > 0
	SunLightShadow sunLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SUN_LIGHT_SHADOWS; i ++ ) {
		sunLight = sunLightShadows[ i ];
		shadow *= receiveShadow ? getSunShadow( sunShadowMap[ i ], sunLight, UNROLLED_LOOP_INDEX ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,skinbase_vertex:`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,skinning_pars_vertex:`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,skinning_vertex:`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,skinnormal_vertex:`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,specularmap_fragment:`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,specularmap_pars_fragment:`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,tonemapping_fragment:`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,tonemapping_pars_fragment:`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,transmission_fragment:`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,transmission_pars_fragment:`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,uv_pars_fragment:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,uv_pars_vertex:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,uv_vertex:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,worldpos_vertex:`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,background_vert:`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,background_frag:`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,backgroundCube_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,backgroundCube_frag:`#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vWorldDirection );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,cube_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,cube_frag:`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,depth_vert:`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,depth_frag:`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,distance_vert:`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,distance_frag:`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,equirect_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,equirect_frag:`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,linedashed_vert:`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,linedashed_frag:`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,meshbasic_vert:`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,meshbasic_frag:`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshlambert_vert:`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshlambert_frag:`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshmatcap_vert:`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,meshmatcap_frag:`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshnormal_vert:`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,meshnormal_frag:`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,meshphong_vert:`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshphong_frag:`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshphysical_vert:`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,meshphysical_frag:`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_RETROREFLECTION
	uniform float retroreflectivity;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshtoon_vert:`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshtoon_frag:`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,points_vert:`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,points_frag:`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,shadow_vert:`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,shadow_frag:`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,sprite_vert:`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,sprite_frag:`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`},Q={common:{diffuse:{value:new X(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Y},alphaMap:{value:null},alphaMapTransform:{value:new Y},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Y}},envmap:{envMap:{value:null},envMapRotation:{value:new Y},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Y}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Y}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Y},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Y},normalScale:{value:new K(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Y},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Y}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Y}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Y}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new X(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},sunLights:{value:[],properties:{direction:{},color:{}}},sunLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},sunShadowMatrix:{value:[]},sunShadowCascade:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:null},probesMin:{value:new q},probesMax:{value:new q},probesResolution:{value:new q}},points:{diffuse:{value:new X(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Y},alphaTest:{value:0},uvTransform:{value:new Y}},sprite:{diffuse:{value:new X(16777215)},opacity:{value:1},center:{value:new K(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Y},alphaMap:{value:null},alphaMapTransform:{value:new Y},alphaTest:{value:0}}},xs={basic:{uniforms:Ha([Q.common,Q.specularmap,Q.envmap,Q.aomap,Q.lightmap,Q.fog]),vertexShader:bs.meshbasic_vert,fragmentShader:bs.meshbasic_frag},lambert:{uniforms:Ha([Q.common,Q.specularmap,Q.envmap,Q.aomap,Q.lightmap,Q.emissivemap,Q.bumpmap,Q.normalmap,Q.displacementmap,Q.fog,Q.lights,{emissive:{value:new X(0)},envMapIntensity:{value:1}}]),vertexShader:bs.meshlambert_vert,fragmentShader:bs.meshlambert_frag},phong:{uniforms:Ha([Q.common,Q.specularmap,Q.envmap,Q.aomap,Q.lightmap,Q.emissivemap,Q.bumpmap,Q.normalmap,Q.displacementmap,Q.fog,Q.lights,{emissive:{value:new X(0)},specular:{value:new X(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:bs.meshphong_vert,fragmentShader:bs.meshphong_frag},standard:{uniforms:Ha([Q.common,Q.envmap,Q.aomap,Q.lightmap,Q.emissivemap,Q.bumpmap,Q.normalmap,Q.displacementmap,Q.roughnessmap,Q.metalnessmap,Q.fog,Q.lights,{emissive:{value:new X(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:bs.meshphysical_vert,fragmentShader:bs.meshphysical_frag},toon:{uniforms:Ha([Q.common,Q.aomap,Q.lightmap,Q.emissivemap,Q.bumpmap,Q.normalmap,Q.displacementmap,Q.gradientmap,Q.fog,Q.lights,{emissive:{value:new X(0)}}]),vertexShader:bs.meshtoon_vert,fragmentShader:bs.meshtoon_frag},matcap:{uniforms:Ha([Q.common,Q.bumpmap,Q.normalmap,Q.displacementmap,Q.fog,{matcap:{value:null}}]),vertexShader:bs.meshmatcap_vert,fragmentShader:bs.meshmatcap_frag},points:{uniforms:Ha([Q.points,Q.fog]),vertexShader:bs.points_vert,fragmentShader:bs.points_frag},dashed:{uniforms:Ha([Q.common,Q.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:bs.linedashed_vert,fragmentShader:bs.linedashed_frag},depth:{uniforms:Ha([Q.common,Q.displacementmap]),vertexShader:bs.depth_vert,fragmentShader:bs.depth_frag},normal:{uniforms:Ha([Q.common,Q.bumpmap,Q.normalmap,Q.displacementmap,{opacity:{value:1}}]),vertexShader:bs.meshnormal_vert,fragmentShader:bs.meshnormal_frag},sprite:{uniforms:Ha([Q.sprite,Q.fog]),vertexShader:bs.sprite_vert,fragmentShader:bs.sprite_frag},background:{uniforms:{uvTransform:{value:new Y},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:bs.background_vert,fragmentShader:bs.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Y}},vertexShader:bs.backgroundCube_vert,fragmentShader:bs.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:bs.cube_vert,fragmentShader:bs.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:bs.equirect_vert,fragmentShader:bs.equirect_frag},distance:{uniforms:Ha([Q.common,Q.displacementmap,{referencePosition:{value:new q},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:bs.distance_vert,fragmentShader:bs.distance_frag},shadow:{uniforms:Ha([Q.lights,Q.fog,{color:{value:new X(0)},opacity:{value:1}}]),vertexShader:bs.shadow_vert,fragmentShader:bs.shadow_frag}};xs.physical={uniforms:Ha([xs.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Y},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Y},clearcoatNormalScale:{value:new K(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Y},dispersion:{value:0},retroreflectivity:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Y},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Y},sheen:{value:0},sheenColor:{value:new X(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Y},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Y},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Y},transmissionSamplerSize:{value:new K},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Y},attenuationDistance:{value:0},attenuationColor:{value:new X(0)},specularColor:{value:new X(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Y},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Y},anisotropyVector:{value:new K},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Y}}]),vertexShader:bs.meshphysical_vert,fragmentShader:bs.meshphysical_frag};var Ss={r:0,b:0,g:0},Cs=new et,ws=new Y;ws.set(-1,0,0,0,1,0,0,0,1);function Ts(e,t,n,r,i,a){let o=new X(0),s=i===!0?0:1,c,l,u=null,d=0,f=null;function p(e){let n=e.isScene===!0?e.background:null;if(n&&n.isTexture){let r=e.backgroundBlurriness>0;n=t.get(n,r)}return n}function m(t){let r=!1,i=p(t);i===null?g(o,s):i&&i.isColor&&(g(i,1),r=!0);let c=e.xr.getEnvironmentBlendMode();c===`additive`?n.buffers.color.setClear(0,0,0,1,a):c===`alpha-blend`&&n.buffers.color.setClear(0,0,0,0,a),(e.autoClear||r)&&(n.buffers.depth.setTest(!0),n.buffers.depth.setMask(!0),n.buffers.color.setMask(!0),e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil))}function h(t,n){let i=p(n);i&&(i.isCubeTexture||i.mapping===306)?(l===void 0&&(l=new xr(new ui(1,1,1),new Ya({name:`BackgroundCubeMaterial`,uniforms:Va(xs.backgroundCube.uniforms),vertexShader:xs.backgroundCube.vertexShader,fragmentShader:xs.backgroundCube.fragmentShader,side:1,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute(`normal`),l.geometry.deleteAttribute(`uv`),l.onBeforeRender=function(e,t,n){this.matrixWorld.copyPosition(n.matrixWorld)},Object.defineProperty(l.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),r.update(l)),l.material.uniforms.envMap.value=i,l.material.uniforms.backgroundBlurriness.value=n.backgroundBlurriness,l.material.uniforms.backgroundIntensity.value=n.backgroundIntensity,l.material.uniforms.backgroundRotation.value.setFromMatrix4(Cs.makeRotationFromEuler(n.backgroundRotation)).transpose(),i.isCubeTexture&&i.isRenderTargetTexture===!1&&l.material.uniforms.backgroundRotation.value.premultiply(ws),l.material.toneMapped=Re.getTransfer(i.colorSpace)!==N,(u!==i||d!==i.version||f!==e.toneMapping)&&(l.material.needsUpdate=!0,u=i,d=i.version,f=e.toneMapping),l.layers.enableAll(),t.unshift(l,l.geometry,l.material,0,0,null)):i&&i.isTexture&&(c===void 0&&(c=new xr(new Ia(2,2),new Ya({name:`BackgroundMaterial`,uniforms:Va(xs.background.uniforms),vertexShader:xs.background.vertexShader,fragmentShader:xs.background.fragmentShader,side:0,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),c.geometry.deleteAttribute(`normal`),Object.defineProperty(c.material,"map",{get:function(){return this.uniforms.t2D.value}}),r.update(c)),c.material.uniforms.t2D.value=i,c.material.uniforms.backgroundIntensity.value=n.backgroundIntensity,c.material.toneMapped=Re.getTransfer(i.colorSpace)!==N,i.matrixAutoUpdate===!0&&i.updateMatrix(),c.material.uniforms.uvTransform.value.copy(i.matrix),(u!==i||d!==i.version||f!==e.toneMapping)&&(c.material.needsUpdate=!0,u=i,d=i.version,f=e.toneMapping),c.layers.enableAll(),t.unshift(c,c.geometry,c.material,0,0,null))}function g(t,r){t.getRGB(Ss,Ga(e)),n.buffers.color.setClear(Ss.r,Ss.g,Ss.b,r,a)}function _(){l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),c!==void 0&&(c.geometry.dispose(),c.material.dispose(),c=void 0)}return{getClearColor:function(){return o},setClearColor:function(e,t=1){o.set(e),s=t,g(o,s)},getClearAlpha:function(){return s},setClearAlpha:function(e){s=e,g(o,s)},render:m,addToRenderList:h,dispose:_}}function Es(e,t){let n=e.getParameter(e.MAX_VERTEX_ATTRIBS),r={},i=f(null),a=i,o=!1;function s(n,r,i,s,c){let u=!1,f=d(n,s,i,r);a!==f&&(a=f,l(a.object)),u=p(n,s,i,c),u&&m(n,s,i,c),c!==null&&t.update(c,e.ELEMENT_ARRAY_BUFFER),(u||o)&&(o=!1,b(n,r,i,s),c!==null&&e.bindBuffer(e.ELEMENT_ARRAY_BUFFER,t.get(c).buffer))}function c(){return e.createVertexArray()}function l(t){return e.bindVertexArray(t)}function u(t){return e.deleteVertexArray(t)}function d(e,t,n,i){let a=i.wireframe===!0,o=r[t.id];o===void 0&&(o={},r[t.id]=o);let s=e.isInstancedMesh===!0?e.id:0,l=o[s];l===void 0&&(l={},o[s]=l);let u=l[n.id];u===void 0&&(u={},l[n.id]=u);let d=u[a];return d===void 0&&(d=f(c()),u[a]=d),d}function f(e){let t=[],r=[],i=[];for(let e=0;e<n;e++)t[e]=0,r[e]=0,i[e]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:t,enabledAttributes:r,attributeDivisors:i,object:e,attributes:{},index:null}}function p(e,t,n,r){let i=a.attributes,o=t.attributes,s=0,c=n.getAttributes();for(let t in c)if(c[t].location>=0){let n=i[t],r=o[t];if(r===void 0&&(t===`instanceMatrix`&&e.instanceMatrix&&(r=e.instanceMatrix),t===`instanceColor`&&e.instanceColor&&(r=e.instanceColor)),n===void 0||n.attribute!==r||r&&n.data!==r.data)return!0;s++}return a.attributesNum!==s||a.index!==r}function m(e,t,n,r){let i={},o=t.attributes,s=0,c=n.getAttributes();for(let t in c)if(c[t].location>=0){let n=o[t];n===void 0&&(t===`instanceMatrix`&&e.instanceMatrix&&(n=e.instanceMatrix),t===`instanceColor`&&e.instanceColor&&(n=e.instanceColor));let r={};r.attribute=n,n&&n.data&&(r.data=n.data),i[t]=r,s++}a.attributes=i,a.attributesNum=s,a.index=r}function h(){let e=a.newAttributes;for(let t=0,n=e.length;t<n;t++)e[t]=0}function g(e){_(e,0)}function _(t,n){let r=a.newAttributes,i=a.enabledAttributes,o=a.attributeDivisors;r[t]=1,i[t]===0&&(e.enableVertexAttribArray(t),i[t]=1),o[t]!==n&&(e.vertexAttribDivisor(t,n),o[t]=n)}function v(){let t=a.newAttributes,n=a.enabledAttributes;for(let r=0,i=n.length;r<i;r++)n[r]!==t[r]&&(e.disableVertexAttribArray(r),n[r]=0)}function y(t,n,r,i,a,o,s){s===!0?e.vertexAttribIPointer(t,n,r,a,o):e.vertexAttribPointer(t,n,r,i,a,o)}function b(n,r,i,a){h();let o=a.attributes,s=i.getAttributes(),c=r.defaultAttributeValues;for(let r in s){let i=s[r];if(i.location>=0){let s=o[r];if(s===void 0&&(r===`instanceMatrix`&&n.instanceMatrix&&(s=n.instanceMatrix),r===`instanceColor`&&n.instanceColor&&(s=n.instanceColor)),s!==void 0){let r=s.normalized,o=s.itemSize,c=t.get(s);if(c===void 0)continue;let l=c.buffer,u=c.type,d=c.bytesPerElement,f=u===e.INT||u===e.UNSIGNED_INT||s.gpuType===1013;if(s.isInterleavedBufferAttribute){let t=s.data,c=t.stride,p=s.offset;if(t.isInstancedInterleavedBuffer){for(let e=0;e<i.locationSize;e++)_(i.location+e,t.meshPerAttribute);n.isInstancedMesh!==!0&&a._maxInstanceCount===void 0&&(a._maxInstanceCount=t.meshPerAttribute*t.count)}else for(let e=0;e<i.locationSize;e++)g(i.location+e);e.bindBuffer(e.ARRAY_BUFFER,l);for(let e=0;e<i.locationSize;e++)y(i.location+e,o/i.locationSize,u,r,c*d,(p+o/i.locationSize*e)*d,f)}else{if(s.isInstancedBufferAttribute){for(let e=0;e<i.locationSize;e++)_(i.location+e,s.meshPerAttribute);n.isInstancedMesh!==!0&&a._maxInstanceCount===void 0&&(a._maxInstanceCount=s.meshPerAttribute*s.count)}else for(let e=0;e<i.locationSize;e++)g(i.location+e);e.bindBuffer(e.ARRAY_BUFFER,l);for(let e=0;e<i.locationSize;e++)y(i.location+e,o/i.locationSize,u,r,o*d,o/i.locationSize*e*d,f)}}else if(c!==void 0){let t=c[r];if(t!==void 0)switch(t.length){case 2:e.vertexAttrib2fv(i.location,t);break;case 3:e.vertexAttrib3fv(i.location,t);break;case 4:e.vertexAttrib4fv(i.location,t);break;default:e.vertexAttrib1fv(i.location,t)}}}}v()}function x(){T();for(let e in r){let t=r[e];for(let e in t){let n=t[e];for(let e in n){let t=n[e];for(let e in t)u(t[e].object),delete t[e];delete n[e]}}delete r[e]}}function S(e){if(r[e.id]===void 0)return;let t=r[e.id];for(let e in t){let n=t[e];for(let e in n){let t=n[e];for(let e in t)u(t[e].object),delete t[e];delete n[e]}}delete r[e.id]}function C(e){for(let t in r){let n=r[t];for(let t in n){let r=n[t];if(r[e.id]===void 0)continue;let i=r[e.id];for(let e in i)u(i[e].object),delete i[e];delete r[e.id]}}}function w(e){for(let t in r){let n=r[t],i=e.isInstancedMesh===!0?e.id:0,a=n[i];if(a!==void 0){for(let e in a){let t=a[e];for(let e in t)u(t[e].object),delete t[e];delete a[e]}delete n[i],Object.keys(n).length===0&&delete r[t]}}}function T(){E(),o=!0,a!==i&&(a=i,l(a.object))}function E(){i.geometry=null,i.program=null,i.wireframe=!1}return{setup:s,reset:T,resetDefaultState:E,dispose:x,releaseStatesOfGeometry:S,releaseStatesOfObject:w,releaseStatesOfProgram:C,initAttributes:h,enableAttribute:g,disableUnusedAttributes:v}}function Ds(e,t,n){let r;function i(e){r=e}function a(t,i){e.drawArrays(r,t,i),n.update(i,r,1)}function o(t,i,a){a!==0&&(e.drawArraysInstanced(r,t,i,a),n.update(i,r,a))}function s(e,i,a){if(a===0)return;t.get(`WEBGL_multi_draw`).multiDrawArraysWEBGL(r,e,0,i,0,a);let o=0;for(let e=0;e<a;e++)o+=i[e];n.update(o,r,1)}this.setMode=i,this.render=a,this.renderInstances=o,this.renderMultiDraw=s}function Os(e,t,n,r){let i;function a(){if(i!==void 0)return i;if(t.has(`EXT_texture_filter_anisotropic`)===!0){let n=t.get(`EXT_texture_filter_anisotropic`);i=e.getParameter(n.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else i=0;return i}function o(t){return!(t!==1023&&r.convert(t)!==e.getParameter(e.IMPLEMENTATION_COLOR_READ_FORMAT))}function s(n){let i=n===1016&&(t.has(`EXT_color_buffer_half_float`)||t.has(`EXT_color_buffer_float`));return!(n!==1009&&n!==1015&&!i&&r.convert(n)!==e.getParameter(e.IMPLEMENTATION_COLOR_READ_TYPE))}function c(t){if(t===`highp`){if(e.getShaderPrecisionFormat(e.VERTEX_SHADER,e.HIGH_FLOAT).precision>0&&e.getShaderPrecisionFormat(e.FRAGMENT_SHADER,e.HIGH_FLOAT).precision>0)return`highp`;t=`mediump`}return t===`mediump`&&e.getShaderPrecisionFormat(e.VERTEX_SHADER,e.MEDIUM_FLOAT).precision>0&&e.getShaderPrecisionFormat(e.FRAGMENT_SHADER,e.MEDIUM_FLOAT).precision>0?`mediump`:`lowp`}let l=n.precision===void 0?`highp`:n.precision,u=c(l);u!==l&&(V(`WebGLRenderer:`,l,`not supported, using`,u,`instead.`),l=u);let d=n.logarithmicDepthBuffer===!0,f=n.reversedDepthBuffer===!0&&t.has(`EXT_clip_control`);n.reversedDepthBuffer===!0&&f===!1&&V(`WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer.`);let p=e.getParameter(e.MAX_TEXTURE_IMAGE_UNITS),m=e.getParameter(e.MAX_VERTEX_TEXTURE_IMAGE_UNITS),h=e.getParameter(e.MAX_TEXTURE_SIZE),g=e.getParameter(e.MAX_CUBE_MAP_TEXTURE_SIZE),_=e.getParameter(e.MAX_VERTEX_ATTRIBS),v=e.getParameter(e.MAX_VERTEX_UNIFORM_VECTORS),y=e.getParameter(e.MAX_VARYING_VECTORS),b=e.getParameter(e.MAX_FRAGMENT_UNIFORM_VECTORS),x=e.getParameter(e.MAX_SAMPLES),S=e.getParameter(e.SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:a,getMaxPrecision:c,textureFormatReadable:o,textureTypeReadable:s,precision:l,logarithmicDepthBuffer:d,reversedDepthBuffer:f,maxTextures:p,maxVertexTextures:m,maxTextureSize:h,maxCubemapSize:g,maxAttributes:_,maxVertexUniforms:v,maxVaryings:y,maxFragmentUniforms:b,maxSamples:x,samples:S}}function ks(e){let t=this,n=null,r=0,i=!1,a=!1,o=new zn,s=new Y,c={value:null,needsUpdate:!1};this.uniform=c,this.numPlanes=0,this.numIntersection=0,this.init=function(e,t){let n=e.length!==0||t||r!==0||i;return i=t,r=e.length,n},this.beginShadows=function(){a=!0,u(null)},this.endShadows=function(){a=!1},this.setGlobalState=function(e,t){n=u(e,t,0)},this.setState=function(t,o,s){let d=t.clippingPlanes,f=t.clipIntersection,p=t.clipShadows,m=e.get(t);if(!i||d===null||d.length===0||a&&!p)a?u(null):l();else{let e=a?0:r,t=e*4,i=m.clippingState||null;c.value=i,i=u(d,o,t,s);for(let e=0;e!==t;++e)i[e]=n[e];m.clippingState=i,this.numIntersection=f?this.numPlanes:0,this.numPlanes+=e}};function l(){c.value!==n&&(c.value=n,c.needsUpdate=r>0),t.numPlanes=r,t.numIntersection=0}function u(e,n,r,i){let a=e===null?0:e.length,l=null;if(a!==0){if(l=c.value,i!==!0||l===null){let t=r+a*4,i=n.matrixWorldInverse;s.getNormalMatrix(i),(l===null||l.length<t)&&(l=new Float32Array(t));for(let t=0,n=r;t!==a;++t,n+=4)o.copy(e[t]).applyMatrix4(i,s),o.normal.toArray(l,n),l[n+3]=o.constant}c.value=l,c.needsUpdate=!0}return t.numPlanes=a,t.numIntersection=0,l}}var As=4,js=6,Ms=20,Ns=256,Ps=new Ko,Fs=new X,Is=null,Ls=0,Rs=0,zs=!1,Bs=new q,Vs=new q,Hs=class{constructor(e){this._renderer=e,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._sizeLods=[],this._lodMeshes=[],this._backgroundBox=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._blurMaterial=null,this._ggxMaterial=null}fromScene(e,t=0,n=.1,r=100,i={}){let{size:a=256,position:o=Bs}=i;Is=this._renderer.getRenderTarget(),Ls=this._renderer.getActiveCubeFace(),Rs=this._renderer.getActiveMipmapLevel(),zs=this._renderer.xr.enabled,this._renderer.xr.enabled=!1,this._setSize(a);let s=this._allocateTargets();return s.depthBuffer=!0,this._sceneToCubeUV(e,n,r,s,o),t>0&&this._blur(s,0,0,t),this._applyPMREM(s),this._cleanup(s),s}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=Ys(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=Js(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._backgroundBox!==null&&(this._backgroundBox.geometry.dispose(),this._backgroundBox.material.dispose())}_setSize(e){this._lodMax=Math.floor(Math.log2(e)),this._cubeSize=2**this._lodMax}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let e=0;e<this._lodMeshes.length;e++)this._lodMeshes[e].geometry.dispose()}_cleanup(e){this._renderer.setRenderTarget(Is,Ls,Rs),this._renderer.xr.enabled=zs,e.scissorTest=!1,Gs(e,0,0,e.width,e.height)}_fromTexture(e,t){e.mapping===301||e.mapping===302?this._setSize(e.image.length===0?16:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4),Is=this._renderer.getRenderTarget(),Ls=this._renderer.getActiveCubeFace(),Rs=this._renderer.getActiveMipmapLevel(),zs=this._renderer.xr.enabled,this._renderer.xr.enabled=!1;let n=t||this._allocateTargets();return this._textureToCubeUV(e,n),this._applyPMREM(n),this._cleanup(n),n}_allocateTargets(){let e=3*Math.max(this._cubeSize,112),t=4*this._cubeSize,n={magFilter:a,minFilter:a,generateMipmaps:!1,type:d,format:h,colorSpace:j,depthBuffer:!1},r=Ws(e,t,n);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==e||this._pingPongRenderTarget.height!==t){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=Ws(e,t,n);let{_lodMax:r}=this;({lodMeshes:this._lodMeshes,sizeLods:this._sizeLods}=Us(r)),this._blurMaterial=qs(r,e,t),this._ggxMaterial=Ks(r,e,t)}return r}_compileMaterial(e){let t=new xr(new Mn,e);this._renderer.compile(t,Ps)}_sceneToCubeUV(e,t,n,r,i){let a=new Uo(90,1,t,n),o=[1,-1,1,1,1,1],s=[1,1,1,-1,-1,-1],c=this._renderer,l=c.autoClear,u=c.toneMapping;c.getClearColor(Fs),c.toneMapping=0,c.autoClear=!1,c.state.buffers.depth.getReversed()&&(c.setRenderTarget(r),c.clearDepth(),c.setRenderTarget(null)),this._backgroundBox===null&&(this._backgroundBox=new xr(new ui,new lr({name:`PMREM.Background`,side:1,depthWrite:!1,depthTest:!1})));let d=this._backgroundBox,f=d.material,p=!1,m=e.background;m?m.isColor&&(f.color.copy(m),e.background=null,p=!0):(f.color.copy(Fs),p=!0);for(let t=0;t<6;t++){let n=t%3;n===0?(a.up.set(0,o[t],0),a.position.set(i.x,i.y,i.z),a.lookAt(i.x+s[t],i.y,i.z)):n===1?(a.up.set(0,0,o[t]),a.position.set(i.x,i.y,i.z),a.lookAt(i.x,i.y+s[t],i.z)):(a.up.set(0,o[t],0),a.position.set(i.x,i.y,i.z),a.lookAt(i.x,i.y,i.z+s[t]));let l=this._cubeSize;Gs(r,n*l,t>2?l:0,l,l),c.setRenderTarget(r),p&&c.render(d,a),c.render(e,a)}c.toneMapping=u,c.autoClear=l,e.background=m}_textureToCubeUV(e,t){let n=this._renderer,r=e.mapping===301||e.mapping===302;r?(this._cubemapMaterial===null&&(this._cubemapMaterial=Ys()),this._cubemapMaterial.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=Js());let i=r?this._cubemapMaterial:this._equirectMaterial,a=this._lodMeshes[0];a.material=i;let o=i.uniforms;o.envMap.value=e;let s=this._cubeSize;Gs(t,0,0,3*s,2*s),n.setRenderTarget(t),n.render(a,Ps)}_applyPMREM(e){let t=this._renderer,n=t.autoClear;t.autoClear=!1;let r=this._lodMeshes.length;for(let t=1;t<r;t++)this._applyGGXFilter(e,t-1,t);t.autoClear=n}_applyGGXFilter(e,t,n){let r=this._renderer,i=this._pingPongRenderTarget,a=this._ggxMaterial,o=this._lodMeshes[n];o.material=a;let s=a.uniforms,c=n/(this._lodMeshes.length-1),l=t/(this._lodMeshes.length-1),u=Math.sqrt(c*c-l*l)*(c*1.25),{_lodMax:d}=this,f=this._sizeLods[n],p=3*f*(n>d-As?n-d+As:0),m=4*(this._cubeSize-f);s.envMap.value=e.texture,s.roughness.value=u,s.mipInt.value=d-t,Gs(i,p,m,3*f,2*f),r.setRenderTarget(i),r.render(o,Ps),s.envMap.value=i.texture,s.roughness.value=0,s.mipInt.value=d-n,Gs(e,p,m,3*f,2*f),r.setRenderTarget(e),r.render(o,Ps)}_blur(e,t,n,r){let i=this._pingPongRenderTarget,a=Math.min(r,Math.PI)/Math.SQRT2;this._blurPass(e,i,t,n,a),this._blurPass(i,e,n,n,a)}_blurPass(e,t,n,r,i){let a=this._renderer,o=this._blurMaterial,s=this._lodMeshes[r];s.material=o;let c=o.uniforms;c.envMap.value=e.texture,c.sigma.value=i,c.mipInt.value=this._lodMax-n;let l=this._sizeLods[r];Gs(t,3*l*(r>this._lodMax-As?r-this._lodMax+As:0),4*(this._cubeSize-l),3*l,2*l),a.setRenderTarget(t),a.render(s,Ps)}};function Us(e){let t=[],n=[],r=e,i=e-As+1+js;for(let e=0;e<i;e++){let e=2**r;t.push(e);let i=1/(e-2),a=-i,o=1+i,s=[a,a,o,a,o,o,a,a,o,o,a,o],c=new Float32Array(108),l=new Float32Array(108);for(let e=0;e<6;e++){let t=e%3*2/3-1,n=e>2?0:-1,r=[t,n,0,t+2/3,n,0,t+2/3,n+1,0,t,n,0,t+2/3,n+1,0,t,n+1,0];c.set(r,18*e);for(let t=0;t<6;t++){let n=s[t*2]*2-1,r=s[t*2+1]*2-1;e===0?Vs.set(1,r,n):e===1?Vs.set(-n,1,-r):e===2?Vs.set(-n,r,1):e===3?Vs.set(-1,r,-n):e===4?Vs.set(-n,-1,r):Vs.set(n,r,-1),Vs.toArray(l,(e*6+t)*3)}}let u=new Mn;u.setAttribute(`position`,new vn(c,3)),u.setAttribute(`outputDirection`,new vn(l,3)),n.push(new xr(u,null)),r>As&&r--}return{lodMeshes:n,sizeLods:t}}function Ws(e,t,n){let r=new Ze(e,t,n);return r.texture.mapping=306,r.texture.name=`PMREM.cubeUv`,r.scissorTest=!0,r}function Gs(e,t,n,r,i){e.viewport.set(t,n,r,i),e.scissor.set(t,n,r,i)}function Ks(e,t,n){return new Ya({name:`PMREMGGXConvolution`,defines:{GGX_SAMPLES:Ns,CUBEUV_TEXEL_WIDTH:1/t,CUBEUV_TEXEL_HEIGHT:1/n,CUBEUV_MAX_MIP:`${e}.0`},uniforms:{envMap:{value:null},roughness:{value:0},mipInt:{value:0}},vertexShader:Xs(),fragmentShader:`

			precision highp float;
			precision highp int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform float roughness;
			uniform float mipInt;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			#define PI 3.14159265359

			// Van der Corput radical inverse
			float radicalInverse_VdC(uint bits) {
				bits = (bits << 16u) | (bits >> 16u);
				bits = ((bits & 0x55555555u) << 1u) | ((bits & 0xAAAAAAAAu) >> 1u);
				bits = ((bits & 0x33333333u) << 2u) | ((bits & 0xCCCCCCCCu) >> 2u);
				bits = ((bits & 0x0F0F0F0Fu) << 4u) | ((bits & 0xF0F0F0F0u) >> 4u);
				bits = ((bits & 0x00FF00FFu) << 8u) | ((bits & 0xFF00FF00u) >> 8u);
				return float(bits) * 2.3283064365386963e-10; // / 0x100000000
			}

			// Hammersley sequence
			vec2 hammersley(uint i, uint N) {
				return vec2(float(i) / float(N), radicalInverse_VdC(i));
			}

			// GGX VNDF importance sampling (Eric Heitz 2018)
			// "Sampling the GGX Distribution of Visible Normals"
			// https://jcgt.org/published/0007/04/01/
			vec3 importanceSampleGGX_VNDF(vec2 Xi, vec3 V, float roughness) {
				float alpha = roughness * roughness;

				// Section 4.1: Orthonormal basis
				vec3 T1 = vec3(1.0, 0.0, 0.0);
				vec3 T2 = cross(V, T1);

				// Section 4.2: Parameterization of projected area
				float r = sqrt(Xi.x);
				float phi = 2.0 * PI * Xi.y;
				float t1 = r * cos(phi);
				float t2 = r * sin(phi);
				float s = 0.5 * (1.0 + V.z);
				t2 = (1.0 - s) * sqrt(1.0 - t1 * t1) + s * t2;

				// Section 4.3: Reprojection onto hemisphere
				vec3 Nh = t1 * T1 + t2 * T2 + sqrt(max(0.0, 1.0 - t1 * t1 - t2 * t2)) * V;

				// Section 3.4: Transform back to ellipsoid configuration
				return normalize(vec3(alpha * Nh.x, alpha * Nh.y, max(0.0, Nh.z)));
			}

			void main() {
				vec3 N = normalize(vOutputDirection);
				vec3 V = N; // Assume view direction equals normal for pre-filtering

				vec3 prefilteredColor = vec3(0.0);
				float totalWeight = 0.0;

				// For very low roughness, just sample the environment directly
				if (roughness < 0.001) {
					gl_FragColor = vec4(bilinearCubeUV(envMap, N, mipInt), 1.0);
					return;
				}

				// Tangent space basis for VNDF sampling
				vec3 up = abs(N.z) < 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
				vec3 tangent = normalize(cross(up, N));
				vec3 bitangent = cross(N, tangent);

				for(uint i = 0u; i < uint(GGX_SAMPLES); i++) {
					vec2 Xi = hammersley(i, uint(GGX_SAMPLES));

					// For PMREM, V = N, so in tangent space V is always (0, 0, 1)
					vec3 H_tangent = importanceSampleGGX_VNDF(Xi, vec3(0.0, 0.0, 1.0), roughness);

					// Transform H back to world space
					vec3 H = normalize(tangent * H_tangent.x + bitangent * H_tangent.y + N * H_tangent.z);
					vec3 L = normalize(2.0 * dot(V, H) * H - V);

					float NdotL = max(dot(N, L), 0.0);

					if(NdotL > 0.0) {
						// Sample environment at fixed mip level
						// VNDF importance sampling handles the distribution filtering
						vec3 sampleColor = bilinearCubeUV(envMap, L, mipInt);

						// Weight by NdotL for the split-sum approximation
						// VNDF PDF naturally accounts for the visible microfacet distribution
						prefilteredColor += sampleColor * NdotL;
						totalWeight += NdotL;
					}
				}

				if (totalWeight > 0.0) {
					prefilteredColor = prefilteredColor / totalWeight;
				}

				gl_FragColor = vec4(prefilteredColor, 1.0);
			}
		`,blending:0,depthTest:!1,depthWrite:!1})}function qs(e,t,n){return new Ya({name:`SphericalGaussianBlur`,defines:{SAMPLES:Ms,CUBEUV_TEXEL_WIDTH:1/t,CUBEUV_TEXEL_HEIGHT:1/n,CUBEUV_MAX_MIP:`${e}.0`},uniforms:{envMap:{value:null},sigma:{value:0},mipInt:{value:0}},vertexShader:Xs(),fragmentShader:`

			precision highp float;
			precision highp int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform float sigma;
			uniform float mipInt;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			#define PI 3.14159265359
			#define GOLDEN_ANGLE 2.39996322973

			void main() {

				if ( sigma == 0.0 ) {

					gl_FragColor = vec4( bilinearCubeUV( envMap, vOutputDirection, mipInt ), 1.0 );
					return;

				}

				vec3 outputDirection = normalize( vOutputDirection );

				vec3 up = abs( outputDirection.z ) < 0.999 ? vec3( 0.0, 0.0, 1.0 ) : vec3( 1.0, 0.0, 0.0 );
				vec3 tangent = normalize( cross( up, outputDirection ) );
				vec3 bitangent = cross( outputDirection, tangent );

				// Truncate the kernel at three standard deviations or at the antipode.
				float thetaMax = min( 3.0 * sigma, PI );
				float truncation = 1.0 - exp( - 0.5 * thetaMax * thetaMax / ( sigma * sigma ) );

				vec3 accumColor = vec3( 0.0 );
				float accumWeight = 0.0;

				for ( int i = 0; i < SAMPLES; i ++ ) {

					// Stratified inverse-CDF sampling of the Gaussian, placed on a golden-angle spiral.
					float stratum = ( float( i ) + 0.5 ) / float( SAMPLES );
					float theta = sigma * sqrt( - 2.0 * log( 1.0 - stratum * truncation ) );
					float phi = float( i ) * GOLDEN_ANGLE;

					vec3 offset = cos( phi ) * tangent + sin( phi ) * bitangent;
					vec3 sampleDirection = cos( theta ) * outputDirection + sin( theta ) * offset;

					// Correct the planar sample density to solid angle.
					float weight = sin( theta ) / theta;

					accumColor += weight * bilinearCubeUV( envMap, sampleDirection, mipInt );
					accumWeight += weight;

				}

				gl_FragColor = vec4( accumColor / accumWeight, 1.0 );

			}
		`,blending:0,depthTest:!1,depthWrite:!1})}function Js(){return new Ya({name:`EquirectangularToCubeUV`,uniforms:{envMap:{value:null}},vertexShader:Xs(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,blending:0,depthTest:!1,depthWrite:!1})}function Ys(){return new Ya({name:`CubemapToCubeUV`,uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:Xs(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:0,depthTest:!1,depthWrite:!1})}function Xs(){return`

		precision mediump float;
		precision mediump int;

		attribute vec3 outputDirection;

		varying vec3 vOutputDirection;

		void main() {

			vOutputDirection = outputDirection;
			gl_Position = vec4( position, 1.0 );

		}
	`}var Zs=class extends Ze{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let n={width:e,height:e,depth:1},r=[n,n,n,n,n,n];this.texture=new ai(r),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let n={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},r=new ui(5,5,5),i=new Ya({name:`CubemapFromEquirect`,uniforms:Va(n.uniforms),vertexShader:n.vertexShader,fragmentShader:n.fragmentShader,side:1,blending:0});i.uniforms.tEquirect.value=t;let o=new xr(r,i),s=t.minFilter;return t.minFilter===1008&&(t.minFilter=a),new Qo(1,10,this).update(e,o),t.minFilter=s,o.geometry.dispose(),o.material.dispose(),this}clear(e,t=!0,n=!0,r=!0){let i=e.getRenderTarget();for(let i=0;i<6;i++)e.setRenderTarget(this,i),e.clear(t,n,r);e.setRenderTarget(i)}};function Qs(e){let t=new WeakMap,n=new WeakMap,r=null;function i(e,t=!1){return e==null?null:t?o(e):a(e)}function a(n){if(n&&n.isTexture){let r=n.mapping;if(r===303||r===304)if(t.has(n)){let e=t.get(n).texture;return s(e,n.mapping)}else{let r=n.image;if(r&&r.height>0){let i=new Zs(r.height);return i.fromEquirectangularTexture(e,n),t.set(n,i),n.addEventListener(`dispose`,l),s(i.texture,n.mapping)}else return null}}return n}function o(t){if(t&&t.isTexture){let i=t.mapping,a=i===303||i===304,o=i===301||i===302;if(a||o){let i=n.get(t),s=i===void 0?0:i.texture.pmremVersion;if(t.isRenderTargetTexture&&t.pmremVersion!==s)return r===null&&(r=new Hs(e)),i=a?r.fromEquirectangular(t,i):r.fromCubemap(t,i),i.texture.pmremVersion=t.pmremVersion,n.set(t,i),i.texture;if(i!==void 0)return i.texture;{let s=t.image;return a&&s&&s.height>0||o&&s&&c(s)?(r===null&&(r=new Hs(e)),i=a?r.fromEquirectangular(t):r.fromCubemap(t),i.texture.pmremVersion=t.pmremVersion,n.set(t,i),t.addEventListener(`dispose`,u),i.texture):null}}}return t}function s(e,t){return t===303?e.mapping=301:t===304&&(e.mapping=302),e}function c(e){let t=0;for(let n=0;n<6;n++)e[n]!==void 0&&t++;return t===6}function l(e){let n=e.target;n.removeEventListener(`dispose`,l);let r=t.get(n);r!==void 0&&(t.delete(n),r.dispose())}function u(e){let t=e.target;t.removeEventListener(`dispose`,u);let r=n.get(t);r!==void 0&&(n.delete(t),r.dispose())}function d(){t=new WeakMap,n=new WeakMap,r!==null&&(r.dispose(),r=null)}return{get:i,dispose:d}}function $s(e){let t={};function n(n){if(t[n]!==void 0)return t[n];let r=e.getExtension(n);return t[n]=r,r}return{has:function(e){return n(e)!==null},init:function(){n(`EXT_color_buffer_float`),n(`WEBGL_clip_cull_distance`),n(`OES_texture_float_linear`),n(`EXT_color_buffer_half_float`),n(`WEBGL_multisampled_render_to_texture`),n(`WEBGL_render_shared_exponent`)},get:function(e){let t=n(e);return t===null&&ie(`WebGLRenderer: `+e+` extension not supported.`),t}}}function ec(e,t,n,r){let i={},a=new WeakMap;function o(e){let s=e.target;s.index!==null&&t.remove(s.index);for(let e in s.attributes)t.remove(s.attributes[e]);s.removeEventListener(`dispose`,o),delete i[s.id];let c=a.get(s);c&&(t.remove(c),a.delete(s)),r.releaseStatesOfGeometry(s),s.isInstancedBufferGeometry===!0&&delete s._maxInstanceCount,n.memory.geometries--}function s(e,t){return i[t.id]===!0?t:(t.addEventListener(`dispose`,o),i[t.id]=!0,n.memory.geometries++,t)}function c(n){let r=n.attributes;for(let n in r)t.update(r[n],e.ARRAY_BUFFER)}function l(e){let n=[],r=e.index,i=e.attributes.position,o=0;if(i===void 0)return;if(r!==null){let e=r.array;o=r.version;for(let t=0,r=e.length;t<r;t+=3){let r=e[t+0],i=e[t+1],a=e[t+2];n.push(r,i,i,a,a,r)}}else{let e=i.array;o=i.version;for(let t=0,r=e.length/3-1;t<r;t+=3){let e=t+0,r=t+1,i=t+2;n.push(e,r,r,i,i,e)}}let s=new(i.count>=65535?bn:yn)(n,1);s.version=o;let c=a.get(e);c&&t.remove(c),a.set(e,s)}function u(e){let t=a.get(e);if(t){let n=e.index;n!==null&&t.version<n.version&&l(e)}else l(e);return a.get(e)}return{get:s,update:c,getWireframeAttribute:u}}function tc(e,t,n){let r;function i(e){r=e}let a,o;function s(e){a=e.type,o=e.bytesPerElement}function c(t,i){e.drawElements(r,i,a,t*o),n.update(i,r,1)}function l(t,i,s){s!==0&&(e.drawElementsInstanced(r,i,a,t*o,s),n.update(i,r,s))}function u(e,i,o){if(o===0)return;t.get(`WEBGL_multi_draw`).multiDrawElementsWEBGL(r,i,0,a,e,0,o);let s=0;for(let e=0;e<o;e++)s+=i[e];n.update(s,r,1)}this.setMode=i,this.setIndex=s,this.render=c,this.renderInstances=l,this.renderMultiDraw=u}function nc(e){let t={geometries:0,textures:0},n={frame:0,calls:0,triangles:0,points:0,lines:0};function r(t,r,i){switch(n.calls++,r){case e.TRIANGLES:n.triangles+=t/3*i;break;case e.LINES:n.lines+=t/2*i;break;case e.LINE_STRIP:n.lines+=i*(t-1);break;case e.LINE_LOOP:n.lines+=i*t;break;case e.POINTS:n.points+=i*t;break;default:H(`WebGLInfo: Unknown draw mode:`,r);break}}function i(){n.calls=0,n.triangles=0,n.points=0,n.lines=0}return{memory:t,render:n,programs:null,autoReset:!0,reset:i,update:r}}function rc(e,t,n){let r=new WeakMap,i=new Ye;function a(a,o,s){let c=a.morphTargetInfluences,l=o.morphAttributes.position||o.morphAttributes.normal||o.morphAttributes.color,d=l===void 0?0:l.length,f=r.get(o);if(f===void 0||f.count!==d){f!==void 0&&f.texture.dispose();let e=o.morphAttributes.position!==void 0,n=o.morphAttributes.normal!==void 0,a=o.morphAttributes.color!==void 0,s=o.morphAttributes.position||[],c=o.morphAttributes.normal||[],l=o.morphAttributes.color||[],p=0;e===!0&&(p=1),n===!0&&(p=2),a===!0&&(p=3);let m=o.attributes.position.count*p,h=1;m>t.maxTextureSize&&(h=Math.ceil(m/t.maxTextureSize),m=t.maxTextureSize);let g=new Float32Array(m*h*4*d),_=new Qe(g,m,h,d);_.type=u,_.needsUpdate=!0;let v=p*4;for(let t=0;t<d;t++){let r=s[t],o=c[t],u=l[t],d=m*h*4*t;for(let t=0;t<r.count;t++){let s=t*v;e===!0&&(i.fromBufferAttribute(r,t),g[d+s+0]=i.x,g[d+s+1]=i.y,g[d+s+2]=i.z,g[d+s+3]=0),n===!0&&(i.fromBufferAttribute(o,t),g[d+s+4]=i.x,g[d+s+5]=i.y,g[d+s+6]=i.z,g[d+s+7]=0),a===!0&&(i.fromBufferAttribute(u,t),g[d+s+8]=i.x,g[d+s+9]=i.y,g[d+s+10]=i.z,g[d+s+11]=u.itemSize===4?i.w:1)}}f={count:d,texture:_,size:new K(m,h)},r.set(o,f);function y(){_.dispose(),r.delete(o),o.removeEventListener(`dispose`,y)}o.addEventListener(`dispose`,y)}if(a.isInstancedMesh===!0&&a.morphTexture!==null)s.getUniforms().setValue(e,`morphTexture`,a.morphTexture,n);else{let t=0;for(let e=0;e<c.length;e++)t+=c[e];let n=o.morphTargetsRelative?1:1-t;s.getUniforms().setValue(e,`morphTargetBaseInfluence`,n),s.getUniforms().setValue(e,`morphTargetInfluences`,c)}s.getUniforms().setValue(e,`morphTargetsTexture`,f.texture,n),s.getUniforms().setValue(e,`morphTargetsTextureSize`,f.size)}return{update:a}}function ic(e,t,n,r,i){let a=new WeakMap;function o(r){let o=i.render.frame,s=r.geometry,l=t.get(r,s);if(a.get(l)!==o&&(t.update(l),a.set(l,o)),r.isInstancedMesh&&(r.hasEventListener(`dispose`,c)===!1&&r.addEventListener(`dispose`,c),a.get(r)!==o&&(n.update(r.instanceMatrix,e.ARRAY_BUFFER),r.instanceColor!==null&&n.update(r.instanceColor,e.ARRAY_BUFFER),a.set(r,o))),r.isSkinnedMesh){let e=r.skeleton;a.get(e)!==o&&(e.update(),a.set(e,o))}return l}function s(){a=new WeakMap}function c(e){let t=e.target;t.removeEventListener(`dispose`,c),r.releaseStatesOfObject(t),n.remove(t.instanceMatrix),t.instanceColor!==null&&n.remove(t.instanceColor)}return{update:o,dispose:s}}var ac={1:`LINEAR_TONE_MAPPING`,2:`REINHARD_TONE_MAPPING`,3:`CINEON_TONE_MAPPING`,4:`ACES_FILMIC_TONE_MAPPING`,6:`AGX_TONE_MAPPING`,7:`NEUTRAL_TONE_MAPPING`,5:`CUSTOM_TONE_MAPPING`};function oc(e,t,n,r,i,a){let o=new Ze(t,n,{type:e,depthBuffer:i,stencilBuffer:a,samples:r?4:0,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,resolveDepthBuffer:!1,resolveStencilBuffer:!1}),s=null,c=null,l=new Mn;l.setAttribute(`position`,new Z([-1,3,0,-1,-1,0,3,-1,0],3)),l.setAttribute(`uv`,new Z([0,2,0,0,2,0],2));let u=new Xa({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),f=new xr(l,u),p=new Ko(-1,1,1,-1,0,1),m=null,h=null,g=!1,_,v=null,y=[],b=!1;this.setSize=function(e,t){o.setSize(e,t),s!==null&&s.setSize(e,t),c!==null&&c.setSize(e,t);for(let n=0;n<y.length;n++){let r=y[n];r.setSize&&r.setSize(e,t)}},this.setEffects=function(e){y=e,b=y.length>0&&y[0].isRenderPass===!0;let t=o.width,n=o.height;y.length>0&&s===null&&(s=new Ze(t,n,{type:d,depthBuffer:!1,stencilBuffer:!1}),c=new Ze(t,n,{type:d,depthBuffer:!1,stencilBuffer:!1}));for(let e=0;e<y.length;e++){let r=y[e];r.setSize&&r.setSize(t,n)}},this.begin=function(e,t){if(g||e.toneMapping===0&&y.length===0)return!1;if(v=t,t!==null){let e=t.width,n=t.height;(o.width!==e||o.height!==n)&&this.setSize(e,n)}return b===!1&&e.setRenderTarget(o),_=e.toneMapping,e.toneMapping=0,!0},this.hasRenderPass=function(){return b},this.end=function(e,t){e.toneMapping=_,g=!0;let n=o,r=s;for(let i=0;i<y.length;i++){let a=y[i];a.enabled!==!1&&(a.render(e,r,n,t),a.needsSwap!==!1&&(n=r,r=r===s?c:s))}if(m!==e.outputColorSpace||h!==e.toneMapping){m=e.outputColorSpace,h=e.toneMapping,u.defines={},Re.getTransfer(m)===`srgb`&&(u.defines.SRGB_TRANSFER=``);let t=ac[h];t&&(u.defines[t]=``),u.needsUpdate=!0}u.uniforms.tDiffuse.value=n.texture,e.setRenderTarget(v),e.render(f,p),v=null,g=!1},this.isCompositing=function(){return g},this.dispose=function(){o.dispose(),s!==null&&s.dispose(),c!==null&&c.dispose(),l.dispose(),u.dispose()}}var sc=new Je,cc=new si(1,1),lc=new Qe,uc=new $e,dc=new ai,fc=[],pc=[],mc=new Float32Array(16),hc=new Float32Array(9),gc=new Float32Array(4);function _c(e,t,n){let r=e[0];if(r<=0||r>0)return e;let i=t*n,a=fc[i];if(a===void 0&&(a=new Float32Array(i),fc[i]=a),t!==0){r.toArray(a,0);for(let r=1,i=0;r!==t;++r)i+=n,e[r].toArray(a,i)}return a}function vc(e,t){if(e.length!==t.length)return!1;for(let n=0,r=e.length;n<r;n++)if(e[n]!==t[n])return!1;return!0}function yc(e,t){for(let n=0,r=t.length;n<r;n++)e[n]=t[n]}function bc(e,t){let n=pc[t];n===void 0&&(n=new Int32Array(t),pc[t]=n);for(let r=0;r!==t;++r)n[r]=e.allocateTextureUnit();return n}function xc(e,t){let n=this.cache;n[0]!==t&&(e.uniform1f(this.addr,t),n[0]=t)}function Sc(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(e.uniform2f(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(vc(n,t))return;e.uniform2fv(this.addr,t),yc(n,t)}}function Cc(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(e.uniform3f(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else if(t.r!==void 0)(n[0]!==t.r||n[1]!==t.g||n[2]!==t.b)&&(e.uniform3f(this.addr,t.r,t.g,t.b),n[0]=t.r,n[1]=t.g,n[2]=t.b);else{if(vc(n,t))return;e.uniform3fv(this.addr,t),yc(n,t)}}function wc(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(e.uniform4f(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(vc(n,t))return;e.uniform4fv(this.addr,t),yc(n,t)}}function Tc(e,t){let n=this.cache,r=t.elements;if(r===void 0){if(vc(n,t))return;e.uniformMatrix2fv(this.addr,!1,t),yc(n,t)}else{if(vc(n,r))return;gc.set(r),e.uniformMatrix2fv(this.addr,!1,gc),yc(n,r)}}function Ec(e,t){let n=this.cache,r=t.elements;if(r===void 0){if(vc(n,t))return;e.uniformMatrix3fv(this.addr,!1,t),yc(n,t)}else{if(vc(n,r))return;hc.set(r),e.uniformMatrix3fv(this.addr,!1,hc),yc(n,r)}}function Dc(e,t){let n=this.cache,r=t.elements;if(r===void 0){if(vc(n,t))return;e.uniformMatrix4fv(this.addr,!1,t),yc(n,t)}else{if(vc(n,r))return;mc.set(r),e.uniformMatrix4fv(this.addr,!1,mc),yc(n,r)}}function Oc(e,t){let n=this.cache;n[0]!==t&&(e.uniform1i(this.addr,t),n[0]=t)}function kc(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(e.uniform2i(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(vc(n,t))return;e.uniform2iv(this.addr,t),yc(n,t)}}function Ac(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(e.uniform3i(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else{if(vc(n,t))return;e.uniform3iv(this.addr,t),yc(n,t)}}function jc(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(e.uniform4i(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(vc(n,t))return;e.uniform4iv(this.addr,t),yc(n,t)}}function Mc(e,t){let n=this.cache;n[0]!==t&&(e.uniform1ui(this.addr,t),n[0]=t)}function Nc(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(e.uniform2ui(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(vc(n,t))return;e.uniform2uiv(this.addr,t),yc(n,t)}}function Pc(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(e.uniform3ui(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else{if(vc(n,t))return;e.uniform3uiv(this.addr,t),yc(n,t)}}function Fc(e,t){let n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(e.uniform4ui(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(vc(n,t))return;e.uniform4uiv(this.addr,t),yc(n,t)}}function Ic(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i);let a;this.type===e.SAMPLER_2D_SHADOW?(cc.compareFunction=n.isReversedDepthBuffer()?518:515,a=cc):a=sc,n.setTexture2D(t||a,i)}function Lc(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i),n.setTexture3D(t||uc,i)}function Rc(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i),n.setTextureCube(t||dc,i)}function zc(e,t,n){let r=this.cache,i=n.allocateTextureUnit();r[0]!==i&&(e.uniform1i(this.addr,i),r[0]=i),n.setTexture2DArray(t||lc,i)}function Bc(e){switch(e){case 5126:return xc;case 35664:return Sc;case 35665:return Cc;case 35666:return wc;case 35674:return Tc;case 35675:return Ec;case 35676:return Dc;case 5124:case 35670:return Oc;case 35667:case 35671:return kc;case 35668:case 35672:return Ac;case 35669:case 35673:return jc;case 5125:return Mc;case 36294:return Nc;case 36295:return Pc;case 36296:return Fc;case 35678:case 36198:case 36298:case 36306:case 35682:return Ic;case 35679:case 36299:case 36307:return Lc;case 35680:case 36300:case 36308:case 36293:return Rc;case 36289:case 36303:case 36311:case 36292:return zc}}function Vc(e,t){e.uniform1fv(this.addr,t)}function Hc(e,t){let n=_c(t,this.size,2);e.uniform2fv(this.addr,n)}function Uc(e,t){let n=_c(t,this.size,3);e.uniform3fv(this.addr,n)}function Wc(e,t){let n=_c(t,this.size,4);e.uniform4fv(this.addr,n)}function Gc(e,t){let n=_c(t,this.size,4);e.uniformMatrix2fv(this.addr,!1,n)}function Kc(e,t){let n=_c(t,this.size,9);e.uniformMatrix3fv(this.addr,!1,n)}function qc(e,t){let n=_c(t,this.size,16);e.uniformMatrix4fv(this.addr,!1,n)}function Jc(e,t){e.uniform1iv(this.addr,t)}function Yc(e,t){e.uniform2iv(this.addr,t)}function Xc(e,t){e.uniform3iv(this.addr,t)}function Zc(e,t){e.uniform4iv(this.addr,t)}function Qc(e,t){e.uniform1uiv(this.addr,t)}function $c(e,t){e.uniform2uiv(this.addr,t)}function el(e,t){e.uniform3uiv(this.addr,t)}function tl(e,t){e.uniform4uiv(this.addr,t)}function nl(e,t,n){let r=this.cache,i=t.length,a=bc(n,i);vc(r,a)||(e.uniform1iv(this.addr,a),yc(r,a));let o;o=this.type===e.SAMPLER_2D_SHADOW?cc:sc;for(let e=0;e!==i;++e)n.setTexture2D(t[e]||o,a[e])}function rl(e,t,n){let r=this.cache,i=t.length,a=bc(n,i);vc(r,a)||(e.uniform1iv(this.addr,a),yc(r,a));for(let e=0;e!==i;++e)n.setTexture3D(t[e]||uc,a[e])}function il(e,t,n){let r=this.cache,i=t.length,a=bc(n,i);vc(r,a)||(e.uniform1iv(this.addr,a),yc(r,a));for(let e=0;e!==i;++e)n.setTextureCube(t[e]||dc,a[e])}function al(e,t,n){let r=this.cache,i=t.length,a=bc(n,i);vc(r,a)||(e.uniform1iv(this.addr,a),yc(r,a));for(let e=0;e!==i;++e)n.setTexture2DArray(t[e]||lc,a[e])}function ol(e){switch(e){case 5126:return Vc;case 35664:return Hc;case 35665:return Uc;case 35666:return Wc;case 35674:return Gc;case 35675:return Kc;case 35676:return qc;case 5124:case 35670:return Jc;case 35667:case 35671:return Yc;case 35668:case 35672:return Xc;case 35669:case 35673:return Zc;case 5125:return Qc;case 36294:return $c;case 36295:return el;case 36296:return tl;case 35678:case 36198:case 36298:case 36306:case 35682:return nl;case 35679:case 36299:case 36307:return rl;case 35680:case 36300:case 36308:case 36293:return il;case 36289:case 36303:case 36311:case 36292:return al}}var sl=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.setValue=Bc(t.type)}},cl=class{constructor(e,t,n){this.id=e,this.addr=n,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=ol(t.type)}},ll=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,n){let r=this.seq;for(let i=0,a=r.length;i!==a;++i){let a=r[i];a.setValue(e,t[a.id],n)}}},ul=/(\w+)(\])?(\[|\.)?/g;function dl(e,t){e.seq.push(t),e.map[t.id]=t}function fl(e,t,n){let r=e.name,i=r.length;for(ul.lastIndex=0;;){let a=ul.exec(r),o=ul.lastIndex,s=a[1],c=a[2]===`]`,l=a[3];if(c&&(s|=0),l===void 0||l===`[`&&o+2===i){dl(n,l===void 0?new sl(s,e,t):new cl(s,e,t));break}else{let e=n.map[s];e===void 0&&(e=new ll(s),dl(n,e)),n=e}}}var pl=class{constructor(e,t){this.seq=[],this.map={};let n=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let r=0;r<n;++r){let n=e.getActiveUniform(t,r);fl(n,e.getUniformLocation(t,n.name),this)}let r=[],i=[];for(let t of this.seq)t.type===e.SAMPLER_2D_SHADOW||t.type===e.SAMPLER_CUBE_SHADOW||t.type===e.SAMPLER_2D_ARRAY_SHADOW?r.push(t):i.push(t);r.length>0&&(this.seq=r.concat(i))}setValue(e,t,n,r){let i=this.map[t];i!==void 0&&i.setValue(e,n,r)}setOptional(e,t,n){let r=t[n];r!==void 0&&this.setValue(e,n,r)}static upload(e,t,n,r){for(let i=0,a=t.length;i!==a;++i){let a=t[i],o=n[a.id];o.needsUpdate!==!1&&a.setValue(e,o.value,r)}}static seqWithValue(e,t){let n=[];for(let r=0,i=e.length;r!==i;++r){let i=e[r];i.id in t&&n.push(i)}return n}};function ml(e,t,n){let r=e.createShader(t);return e.shaderSource(r,n),e.compileShader(r),r}var hl=37297,gl=0;function _l(e,t){let n=e.split(`
`),r=[],i=Math.max(t-6,0),a=Math.min(t+6,n.length);for(let e=i;e<a;e++){let i=e+1;r.push(`${i===t?`>`:` `} ${i}: ${n[e]}`)}return r.join(`
`)}var vl=new Y;function yl(e){Re._getMatrix(vl,Re.workingColorSpace,e);let t=`mat3( ${vl.elements.map(e=>e.toFixed(4))} )`;switch(Re.getTransfer(e)){case M:return[t,`LinearTransferOETF`];case N:return[t,`sRGBTransferOETF`];default:return V(`WebGLProgram: Unsupported color space: `,e),[t,`LinearTransferOETF`]}}function bl(e,t,n){let r=e.getShaderParameter(t,e.COMPILE_STATUS),i=(e.getShaderInfoLog(t)||``).trim();if(r&&i===``)return``;let a=/ERROR: 0:(\d+)/.exec(i);if(a){let r=parseInt(a[1]);return n.toUpperCase()+`

`+i+`

`+_l(e.getShaderSource(t),r)}else return i}function xl(e,t){let n=yl(t);return[`vec4 ${e}( vec4 value ) {`,`	return ${n[1]}( vec4( value.rgb * ${n[0]}, value.a ) );`,`}`].join(`
`)}var Sl={1:`Linear`,2:`Reinhard`,3:`Cineon`,4:`ACESFilmic`,6:`AgX`,7:`Neutral`,5:`Custom`};function Cl(e,t){let n=Sl[t];return n===void 0?(V(`WebGLProgram: Unsupported toneMapping:`,t),`vec3 `+e+`( vec3 color ) { return LinearToneMapping( color ); }`):`vec3 `+e+`( vec3 color ) { return `+n+`ToneMapping( color ); }`}var wl=new q;function Tl(){return Re.getLuminanceCoefficients(wl),[`float luminance( const in vec3 rgb ) {`,`	const vec3 weights = vec3( ${wl.x.toFixed(4)}, ${wl.y.toFixed(4)}, ${wl.z.toFixed(4)} );`,`	return dot( weights, rgb );`,`}`].join(`
`)}function El(e){return[e.extensionClipCullDistance?`#extension GL_ANGLE_clip_cull_distance : require`:``,e.extensionMultiDraw?`#extension GL_ANGLE_multi_draw : require`:``].filter(kl).join(`
`)}function Dl(e){let t=[];for(let n in e){let r=e[n];r!==!1&&t.push(`#define `+n+` `+r)}return t.join(`
`)}function Ol(e,t){let n={},r=e.getProgramParameter(t,e.ACTIVE_ATTRIBUTES);for(let i=0;i<r;i++){let r=e.getActiveAttrib(t,i),a=r.name,o=1;r.type===e.FLOAT_MAT2&&(o=2),r.type===e.FLOAT_MAT3&&(o=3),r.type===e.FLOAT_MAT4&&(o=4),n[a]={type:r.type,location:e.getAttribLocation(t,a),locationSize:o}}return n}function kl(e){return e!==``}function Al(e,t){let n=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return e.replace(/NUM_SUN_LIGHTS/g,t.numSunLights).replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,n).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_SUN_LIGHT_SHADOWS/g,t.numSunLightShadows).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows)}function jl(e,t){return e.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}var Ml=/^[ \t]*#include +<([\w\d./]+)>/gm;function Nl(e){return e.replace(Ml,Fl)}var Pl=new Map;function Fl(e,t){let n=bs[t];if(n===void 0){let e=Pl.get(t);if(e!==void 0)n=bs[e],V(`WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.`,t,e);else throw Error(`THREE.WebGLProgram: Can not resolve #include <`+t+`>`)}return Nl(n)}var Il=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function Ll(e){return e.replace(Il,Rl)}function Rl(e,t,n,r){let i=``;for(let e=parseInt(t);e<parseInt(n);e++)i+=r.replace(/\[\s*i\s*\]/g,`[ `+e+` ]`).replace(/UNROLLED_LOOP_INDEX/g,e);return i}function zl(e){let t=`precision ${e.precision} float;
	precision ${e.precision} int;
	precision ${e.precision} sampler2D;
	precision ${e.precision} samplerCube;
	precision ${e.precision} sampler3D;
	precision ${e.precision} sampler2DArray;
	precision ${e.precision} sampler2DShadow;
	precision ${e.precision} samplerCubeShadow;
	precision ${e.precision} sampler2DArrayShadow;
	precision ${e.precision} isampler2D;
	precision ${e.precision} isampler3D;
	precision ${e.precision} isamplerCube;
	precision ${e.precision} isampler2DArray;
	precision ${e.precision} usampler2D;
	precision ${e.precision} usampler3D;
	precision ${e.precision} usamplerCube;
	precision ${e.precision} usampler2DArray;
	`;return e.precision===`highp`?t+=`
#define HIGH_PRECISION`:e.precision===`mediump`?t+=`
#define MEDIUM_PRECISION`:e.precision===`lowp`&&(t+=`
#define LOW_PRECISION`),t}var Bl={1:`SHADOWMAP_TYPE_PCF`,3:`SHADOWMAP_TYPE_VSM`};function Vl(e){return Bl[e.shadowMapType]||`SHADOWMAP_TYPE_BASIC`}var Hl={301:`ENVMAP_TYPE_CUBE`,302:`ENVMAP_TYPE_CUBE`,306:`ENVMAP_TYPE_CUBE_UV`};function Ul(e){return e.envMap===!1?`ENVMAP_TYPE_CUBE`:Hl[e.envMapMode]||`ENVMAP_TYPE_CUBE`}var Wl={302:`ENVMAP_MODE_REFRACTION`};function Gl(e){return e.envMap===!1?`ENVMAP_MODE_REFLECTION`:Wl[e.envMapMode]||`ENVMAP_MODE_REFLECTION`}var Kl={0:`ENVMAP_BLENDING_MULTIPLY`,1:`ENVMAP_BLENDING_MIX`,2:`ENVMAP_BLENDING_ADD`};function ql(e){return e.envMap===!1?`ENVMAP_BLENDING_NONE`:Kl[e.combine]||`ENVMAP_BLENDING_NONE`}function Jl(e){let t=e.envMapCubeUVHeight;if(t===null)return null;let n=Math.log2(t)-2,r=1/t;return{texelWidth:1/(3*Math.max(2**n,112)),texelHeight:r,maxMip:n}}function Yl(e,t,n,r){let i=e.getContext(),a=n.defines,o=n.vertexShader,s=n.fragmentShader,c=Vl(n),l=Ul(n),u=Gl(n),d=ql(n),f=Jl(n),p=El(n),m=Dl(a),h=i.createProgram(),g,_,v=n.glslVersion?`#version `+n.glslVersion+`
`:``;n.isRawShaderMaterial?(g=[`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,m].filter(kl).join(`
`),g.length>0&&(g+=`
`),_=[`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,m].filter(kl).join(`
`),_.length>0&&(_+=`
`)):(g=[zl(n),`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,m,n.extensionClipCullDistance?`#define USE_CLIP_DISTANCE`:``,n.batching?`#define USE_BATCHING`:``,n.batchingColor?`#define USE_BATCHING_COLOR`:``,n.instancing?`#define USE_INSTANCING`:``,n.instancingColor?`#define USE_INSTANCING_COLOR`:``,n.instancingMorph?`#define USE_INSTANCING_MORPH`:``,n.useFog&&n.fog?`#define USE_FOG`:``,n.useFog&&n.fogExp2?`#define FOG_EXP2`:``,n.map?`#define USE_MAP`:``,n.envMap?`#define USE_ENVMAP`:``,n.envMap?`#define `+u:``,n.lightMap?`#define USE_LIGHTMAP`:``,n.aoMap?`#define USE_AOMAP`:``,n.bumpMap?`#define USE_BUMPMAP`:``,n.normalMap?`#define USE_NORMALMAP`:``,n.normalMapObjectSpace?`#define USE_NORMALMAP_OBJECTSPACE`:``,n.normalMapTangentSpace?`#define USE_NORMALMAP_TANGENTSPACE`:``,n.displacementMap?`#define USE_DISPLACEMENTMAP`:``,n.emissiveMap?`#define USE_EMISSIVEMAP`:``,n.anisotropy?`#define USE_ANISOTROPY`:``,n.anisotropyMap?`#define USE_ANISOTROPYMAP`:``,n.clearcoatMap?`#define USE_CLEARCOATMAP`:``,n.clearcoatRoughnessMap?`#define USE_CLEARCOAT_ROUGHNESSMAP`:``,n.clearcoatNormalMap?`#define USE_CLEARCOAT_NORMALMAP`:``,n.iridescenceMap?`#define USE_IRIDESCENCEMAP`:``,n.iridescenceThicknessMap?`#define USE_IRIDESCENCE_THICKNESSMAP`:``,n.specularMap?`#define USE_SPECULARMAP`:``,n.specularColorMap?`#define USE_SPECULAR_COLORMAP`:``,n.specularIntensityMap?`#define USE_SPECULAR_INTENSITYMAP`:``,n.roughnessMap?`#define USE_ROUGHNESSMAP`:``,n.metalnessMap?`#define USE_METALNESSMAP`:``,n.alphaMap?`#define USE_ALPHAMAP`:``,n.alphaHash?`#define USE_ALPHAHASH`:``,n.transmission?`#define USE_TRANSMISSION`:``,n.transmissionMap?`#define USE_TRANSMISSIONMAP`:``,n.thicknessMap?`#define USE_THICKNESSMAP`:``,n.sheenColorMap?`#define USE_SHEEN_COLORMAP`:``,n.sheenRoughnessMap?`#define USE_SHEEN_ROUGHNESSMAP`:``,n.mapUv?`#define MAP_UV `+n.mapUv:``,n.alphaMapUv?`#define ALPHAMAP_UV `+n.alphaMapUv:``,n.lightMapUv?`#define LIGHTMAP_UV `+n.lightMapUv:``,n.aoMapUv?`#define AOMAP_UV `+n.aoMapUv:``,n.emissiveMapUv?`#define EMISSIVEMAP_UV `+n.emissiveMapUv:``,n.bumpMapUv?`#define BUMPMAP_UV `+n.bumpMapUv:``,n.normalMapUv?`#define NORMALMAP_UV `+n.normalMapUv:``,n.displacementMapUv?`#define DISPLACEMENTMAP_UV `+n.displacementMapUv:``,n.metalnessMapUv?`#define METALNESSMAP_UV `+n.metalnessMapUv:``,n.roughnessMapUv?`#define ROUGHNESSMAP_UV `+n.roughnessMapUv:``,n.anisotropyMapUv?`#define ANISOTROPYMAP_UV `+n.anisotropyMapUv:``,n.clearcoatMapUv?`#define CLEARCOATMAP_UV `+n.clearcoatMapUv:``,n.clearcoatNormalMapUv?`#define CLEARCOAT_NORMALMAP_UV `+n.clearcoatNormalMapUv:``,n.clearcoatRoughnessMapUv?`#define CLEARCOAT_ROUGHNESSMAP_UV `+n.clearcoatRoughnessMapUv:``,n.iridescenceMapUv?`#define IRIDESCENCEMAP_UV `+n.iridescenceMapUv:``,n.iridescenceThicknessMapUv?`#define IRIDESCENCE_THICKNESSMAP_UV `+n.iridescenceThicknessMapUv:``,n.sheenColorMapUv?`#define SHEEN_COLORMAP_UV `+n.sheenColorMapUv:``,n.sheenRoughnessMapUv?`#define SHEEN_ROUGHNESSMAP_UV `+n.sheenRoughnessMapUv:``,n.specularMapUv?`#define SPECULARMAP_UV `+n.specularMapUv:``,n.specularColorMapUv?`#define SPECULAR_COLORMAP_UV `+n.specularColorMapUv:``,n.specularIntensityMapUv?`#define SPECULAR_INTENSITYMAP_UV `+n.specularIntensityMapUv:``,n.transmissionMapUv?`#define TRANSMISSIONMAP_UV `+n.transmissionMapUv:``,n.thicknessMapUv?`#define THICKNESSMAP_UV `+n.thicknessMapUv:``,n.vertexTangents&&n.flatShading===!1?`#define USE_TANGENT`:``,n.vertexNormals?`#define HAS_NORMAL`:``,n.vertexColors?`#define USE_COLOR`:``,n.vertexAlphas?`#define USE_COLOR_ALPHA`:``,n.vertexUv1s?`#define USE_UV1`:``,n.vertexUv2s?`#define USE_UV2`:``,n.vertexUv3s?`#define USE_UV3`:``,n.pointsUvs?`#define USE_POINTS_UV`:``,n.flatShading?`#define FLAT_SHADED`:``,n.skinning?`#define USE_SKINNING`:``,n.morphTargets?`#define USE_MORPHTARGETS`:``,n.morphNormals&&n.flatShading===!1?`#define USE_MORPHNORMALS`:``,n.morphColors?`#define USE_MORPHCOLORS`:``,n.morphTargetsCount>0?`#define MORPHTARGETS_TEXTURE_STRIDE `+n.morphTextureStride:``,n.morphTargetsCount>0?`#define MORPHTARGETS_COUNT `+n.morphTargetsCount:``,n.doubleSided?`#define DOUBLE_SIDED`:``,n.flipSided?`#define FLIP_SIDED`:``,n.shadowMapEnabled?`#define USE_SHADOWMAP`:``,n.shadowMapEnabled?`#define `+c:``,n.sizeAttenuation?`#define USE_SIZEATTENUATION`:``,n.numLightProbes>0?`#define USE_LIGHT_PROBES`:``,n.logarithmicDepthBuffer?`#define USE_LOGARITHMIC_DEPTH_BUFFER`:``,n.reversedDepthBuffer?`#define USE_REVERSED_DEPTH_BUFFER`:``,`uniform mat4 modelMatrix;`,`uniform mat4 modelViewMatrix;`,`uniform mat4 projectionMatrix;`,`uniform mat4 viewMatrix;`,`uniform mat3 normalMatrix;`,`uniform vec3 cameraPosition;`,`uniform bool isOrthographic;`,`#ifdef USE_INSTANCING`,`	attribute mat4 instanceMatrix;`,`#endif`,`#ifdef USE_INSTANCING_COLOR`,`	attribute vec3 instanceColor;`,`#endif`,`#ifdef USE_INSTANCING_MORPH`,`	uniform sampler2D morphTexture;`,`#endif`,`attribute vec3 position;`,`attribute vec3 normal;`,`attribute vec2 uv;`,`#ifdef USE_UV1`,`	attribute vec2 uv1;`,`#endif`,`#ifdef USE_UV2`,`	attribute vec2 uv2;`,`#endif`,`#ifdef USE_UV3`,`	attribute vec2 uv3;`,`#endif`,`#ifdef USE_TANGENT`,`	attribute vec4 tangent;`,`#endif`,`#if defined( USE_COLOR_ALPHA )`,`	attribute vec4 color;`,`#elif defined( USE_COLOR )`,`	attribute vec3 color;`,`#endif`,`#ifdef USE_SKINNING`,`	attribute vec4 skinIndex;`,`	attribute vec4 skinWeight;`,`#endif`,`
`].filter(kl).join(`
`),_=[zl(n),`#define SHADER_TYPE `+n.shaderType,`#define SHADER_NAME `+n.shaderName,m,n.useFog&&n.fog?`#define USE_FOG`:``,n.useFog&&n.fogExp2?`#define FOG_EXP2`:``,n.alphaToCoverage?`#define ALPHA_TO_COVERAGE`:``,n.map?`#define USE_MAP`:``,n.matcap?`#define USE_MATCAP`:``,n.envMap?`#define USE_ENVMAP`:``,n.envMap?`#define `+l:``,n.envMap?`#define `+u:``,n.envMap?`#define `+d:``,f?`#define CUBEUV_TEXEL_WIDTH `+f.texelWidth:``,f?`#define CUBEUV_TEXEL_HEIGHT `+f.texelHeight:``,f?`#define CUBEUV_MAX_MIP `+f.maxMip+`.0`:``,n.lightMap?`#define USE_LIGHTMAP`:``,n.aoMap?`#define USE_AOMAP`:``,n.bumpMap?`#define USE_BUMPMAP`:``,n.normalMap?`#define USE_NORMALMAP`:``,n.normalMapObjectSpace?`#define USE_NORMALMAP_OBJECTSPACE`:``,n.normalMapTangentSpace?`#define USE_NORMALMAP_TANGENTSPACE`:``,n.packedNormalMap?`#define USE_PACKED_NORMALMAP`:``,n.emissiveMap?`#define USE_EMISSIVEMAP`:``,n.anisotropy?`#define USE_ANISOTROPY`:``,n.anisotropyMap?`#define USE_ANISOTROPYMAP`:``,n.clearcoat?`#define USE_CLEARCOAT`:``,n.clearcoatMap?`#define USE_CLEARCOATMAP`:``,n.clearcoatRoughnessMap?`#define USE_CLEARCOAT_ROUGHNESSMAP`:``,n.clearcoatNormalMap?`#define USE_CLEARCOAT_NORMALMAP`:``,n.dispersion?`#define USE_DISPERSION`:``,n.retroreflection?`#define USE_RETROREFLECTION`:``,n.iridescence?`#define USE_IRIDESCENCE`:``,n.iridescenceMap?`#define USE_IRIDESCENCEMAP`:``,n.iridescenceThicknessMap?`#define USE_IRIDESCENCE_THICKNESSMAP`:``,n.specularMap?`#define USE_SPECULARMAP`:``,n.specularColorMap?`#define USE_SPECULAR_COLORMAP`:``,n.specularIntensityMap?`#define USE_SPECULAR_INTENSITYMAP`:``,n.roughnessMap?`#define USE_ROUGHNESSMAP`:``,n.metalnessMap?`#define USE_METALNESSMAP`:``,n.alphaMap?`#define USE_ALPHAMAP`:``,n.alphaTest?`#define USE_ALPHATEST`:``,n.alphaHash?`#define USE_ALPHAHASH`:``,n.sheen?`#define USE_SHEEN`:``,n.sheenColorMap?`#define USE_SHEEN_COLORMAP`:``,n.sheenRoughnessMap?`#define USE_SHEEN_ROUGHNESSMAP`:``,n.transmission?`#define USE_TRANSMISSION`:``,n.transmissionMap?`#define USE_TRANSMISSIONMAP`:``,n.thicknessMap?`#define USE_THICKNESSMAP`:``,n.vertexTangents&&n.flatShading===!1?`#define USE_TANGENT`:``,n.vertexColors||n.instancingColor?`#define USE_COLOR`:``,n.vertexAlphas||n.batchingColor?`#define USE_COLOR_ALPHA`:``,n.vertexUv1s?`#define USE_UV1`:``,n.vertexUv2s?`#define USE_UV2`:``,n.vertexUv3s?`#define USE_UV3`:``,n.pointsUvs?`#define USE_POINTS_UV`:``,n.gradientMap?`#define USE_GRADIENTMAP`:``,n.flatShading?`#define FLAT_SHADED`:``,n.doubleSided?`#define DOUBLE_SIDED`:``,n.flipSided?`#define FLIP_SIDED`:``,n.shadowMapEnabled?`#define USE_SHADOWMAP`:``,n.shadowMapEnabled?`#define `+c:``,n.premultipliedAlpha?`#define PREMULTIPLIED_ALPHA`:``,n.numLightProbes>0?`#define USE_LIGHT_PROBES`:``,n.numLightProbeGrids>0?`#define USE_LIGHT_PROBES_GRID`:``,n.decodeVideoTexture?`#define DECODE_VIDEO_TEXTURE`:``,n.decodeVideoTextureEmissive?`#define DECODE_VIDEO_TEXTURE_EMISSIVE`:``,n.logarithmicDepthBuffer?`#define USE_LOGARITHMIC_DEPTH_BUFFER`:``,n.reversedDepthBuffer?`#define USE_REVERSED_DEPTH_BUFFER`:``,`uniform mat4 viewMatrix;`,`uniform vec3 cameraPosition;`,`uniform bool isOrthographic;`,n.toneMapping===0?``:`#define TONE_MAPPING`,n.toneMapping===0?``:bs.tonemapping_pars_fragment,n.toneMapping===0?``:Cl(`toneMapping`,n.toneMapping),n.dithering?`#define DITHERING`:``,n.opaque?`#define OPAQUE`:``,bs.colorspace_pars_fragment,xl(`linearToOutputTexel`,n.outputColorSpace),Tl(),n.useDepthPacking?`#define DEPTH_PACKING `+n.depthPacking:``,`
`].filter(kl).join(`
`)),o=Nl(o),o=Al(o,n),o=jl(o,n),s=Nl(s),s=Al(s,n),s=jl(s,n),o=Ll(o),s=Ll(s),n.isRawShaderMaterial!==!0&&(v=`#version 300 es
`,g=[p,`#define attribute in`,`#define varying out`,`#define texture2D texture`].join(`
`)+`
`+g,_=[`#define varying in`,n.glslVersion===`300 es`?``:`layout(location = 0) out highp vec4 pc_fragColor;`,n.glslVersion===`300 es`?``:`#define gl_FragColor pc_fragColor`,`#define gl_FragDepthEXT gl_FragDepth`,`#define texture2D texture`,`#define textureCube texture`,`#define texture2DProj textureProj`,`#define texture2DLodEXT textureLod`,`#define texture2DProjLodEXT textureProjLod`,`#define textureCubeLodEXT textureLod`,`#define texture2DGradEXT textureGrad`,`#define texture2DProjGradEXT textureProjGrad`,`#define textureCubeGradEXT textureGrad`].join(`
`)+`
`+_);let y=v+g+o,b=v+_+s,x=ml(i,i.VERTEX_SHADER,y),S=ml(i,i.FRAGMENT_SHADER,b);i.attachShader(h,x),i.attachShader(h,S),n.index0AttributeName===void 0?n.hasPositionAttribute===!0&&i.bindAttribLocation(h,0,`position`):i.bindAttribLocation(h,0,n.index0AttributeName),i.linkProgram(h);function C(t){if(e.debug.checkShaderErrors){let n=i.getProgramInfoLog(h)||``,r=i.getShaderInfoLog(x)||``,a=i.getShaderInfoLog(S)||``,o=n.trim(),s=r.trim(),c=a.trim(),l=!0,u=!0;if(i.getProgramParameter(h,i.LINK_STATUS)===!1)if(l=!1,typeof e.debug.onShaderError==`function`)e.debug.onShaderError(i,h,x,S);else{let e=bl(i,x,`vertex`),n=bl(i,S,`fragment`);H(`WebGLProgram: Shader Error `+i.getError()+` - VALIDATE_STATUS `+i.getProgramParameter(h,i.VALIDATE_STATUS)+`

Material Name: `+t.name+`
Material Type: `+t.type+`

Program Info Log: `+o+`
`+e+`
`+n)}else o===``?(s===``||c===``)&&(u=!1):V(`WebGLProgram: Program Info Log:`,o);u&&(t.diagnostics={runnable:l,programLog:o,vertexShader:{log:s,prefix:g},fragmentShader:{log:c,prefix:_}})}i.deleteShader(x),i.deleteShader(S),w=new pl(i,h),T=Ol(i,h)}let w;this.getUniforms=function(){return w===void 0&&C(this),w};let T;this.getAttributes=function(){return T===void 0&&C(this),T};let E=n.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return E===!1&&(E=i.getProgramParameter(h,hl)),E},this.destroy=function(){r.releaseStatesOfProgram(this),i.deleteProgram(h),this.program=void 0},this.type=n.shaderType,this.name=n.shaderName,this.id=gl++,this.cacheKey=t,this.usedTimes=1,this.program=h,this.vertexShader=x,this.fragmentShader=S,this}var Xl=0,Zl=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e,t,n){let r=this._getShaderCacheForMaterial(e);return r.has(t)===!1&&(r.add(t),t.usedTimes++),r.has(n)===!1&&(r.add(n),n.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let e of t)e.usedTimes--,e.usedTimes===0&&this.shaderCache.delete(e.code);return this.materialCache.delete(e),this}getVertexShaderStage(e){return this._getShaderStage(e.vertexShader)}getFragmentShaderStage(e){return this._getShaderStage(e.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,n=t.get(e);return n===void 0&&(n=new Set,t.set(e,n)),n}_getShaderStage(e){let t=this.shaderCache,n=t.get(e);return n===void 0&&(n=new Ql(e),t.set(e,n)),n}},Ql=class{constructor(e){this.id=Xl++,this.code=e,this.usedTimes=0}};function $l(e){return e===1030||e===37490||e===36285}function eu(e,t,n,r,i,a){let o=new dt,s=new Zl,c=new Set,l=[],u=new Map,d=r.logarithmicDepthBuffer,f=r.precision,p={MeshDepthMaterial:`depth`,MeshDistanceMaterial:`distance`,MeshNormalMaterial:`normal`,MeshBasicMaterial:`basic`,MeshLambertMaterial:`lambert`,MeshPhongMaterial:`phong`,MeshToonMaterial:`toon`,MeshStandardMaterial:`physical`,MeshPhysicalMaterial:`physical`,MeshMatcapMaterial:`matcap`,LineBasicMaterial:`basic`,LineDashedMaterial:`dashed`,PointsMaterial:`points`,ShadowMaterial:`shadow`,SpriteMaterial:`sprite`};function m(e){return c.add(e),e===0?`uv`:`uv${e}`}function h(i,o,l,u,h,g){let _=u.fog,v=h.geometry,y=i.isMeshStandardMaterial||i.isMeshLambertMaterial||i.isMeshPhongMaterial?u.environment:null,b=i.isMeshStandardMaterial||i.isMeshLambertMaterial&&!i.envMap||i.isMeshPhongMaterial&&!i.envMap,x=t.get(i.envMap||y,b),S=x&&x.mapping===306?x.image.height:null,C=p[i.type];i.precision!==null&&(f=r.getMaxPrecision(i.precision),f!==i.precision&&V(`WebGLProgram.getParameters:`,i.precision,`not supported, using`,f,`instead.`));let w=v.morphAttributes.position||v.morphAttributes.normal||v.morphAttributes.color,T=w===void 0?0:w.length,E=0;v.morphAttributes.position!==void 0&&(E=1),v.morphAttributes.normal!==void 0&&(E=2),v.morphAttributes.color!==void 0&&(E=3);let D,O,k,A;if(C){let e=xs[C];D=e.vertexShader,O=e.fragmentShader}else{D=i.vertexShader,O=i.fragmentShader;let e=s.getVertexShaderStage(i),t=s.getFragmentShaderStage(i);s.update(i,e,t),k=e.id,A=t.id}let j=e.getRenderTarget(),M=e.state.buffers.depth.getReversed(),N=h.isInstancedMesh===!0,P=h.isBatchedMesh===!0,F=!!i.map,I=!!i.matcap,L=!!x,R=!!i.aoMap,ee=!!i.lightMap,z=!!i.bumpMap&&i.wireframe===!1,B=!!i.normalMap,te=!!i.displacementMap,ne=!!i.emissiveMap,re=!!i.metalnessMap,H=!!i.roughnessMap,ie=i.anisotropy>0,ae=i.clearcoat>0,oe=i.dispersion>0,se=i.retroreflectivity>0,U=i.iridescence>0,ce=i.sheen>0,le=i.transmission>0,ue=ie&&!!i.anisotropyMap,de=ae&&!!i.clearcoatMap,W=ae&&!!i.clearcoatNormalMap,fe=ae&&!!i.clearcoatRoughnessMap,pe=U&&!!i.iridescenceMap,me=U&&!!i.iridescenceThicknessMap,he=ce&&!!i.sheenColorMap,ge=ce&&!!i.sheenRoughnessMap,_e=!!i.specularMap,ve=!!i.specularColorMap,ye=!!i.specularIntensityMap,be=le&&!!i.transmissionMap,xe=le&&!!i.thicknessMap,Se=!!i.gradientMap,Ce=!!i.alphaMap,we=i.alphaTest>0,Te=!!i.alphaHash,Ee=!!i.extensions,De=0;i.toneMapped&&(j===null||j.isXRRenderTarget===!0)&&(De=e.toneMapping);let Oe={shaderID:C,shaderType:i.type,shaderName:i.name,vertexShader:D,fragmentShader:O,defines:i.defines,customVertexShaderID:k,customFragmentShaderID:A,isRawShaderMaterial:i.isRawShaderMaterial===!0,glslVersion:i.glslVersion,precision:f,batching:P,batchingColor:P&&h._colorsTexture!==null,instancing:N,instancingColor:N&&h.instanceColor!==null,instancingMorph:N&&h.morphTexture!==null,outputColorSpace:j===null?e.outputColorSpace:j.isXRRenderTarget===!0?j.texture.colorSpace:Re.workingColorSpace,alphaToCoverage:!!i.alphaToCoverage,map:F,matcap:I,envMap:L,envMapMode:L&&x.mapping,envMapCubeUVHeight:S,aoMap:R,lightMap:ee,bumpMap:z,normalMap:B,displacementMap:te,emissiveMap:ne,normalMapObjectSpace:B&&i.normalMapType===1,normalMapTangentSpace:B&&i.normalMapType===0,packedNormalMap:B&&i.normalMapType===0&&$l(i.normalMap.format),metalnessMap:re,roughnessMap:H,anisotropy:ie,anisotropyMap:ue,clearcoat:ae,clearcoatMap:de,clearcoatNormalMap:W,clearcoatRoughnessMap:fe,dispersion:oe,retroreflection:se,iridescence:U,iridescenceMap:pe,iridescenceThicknessMap:me,sheen:ce,sheenColorMap:he,sheenRoughnessMap:ge,specularMap:_e,specularColorMap:ve,specularIntensityMap:ye,transmission:le,transmissionMap:be,thicknessMap:xe,gradientMap:Se,opaque:i.transparent===!1&&i.blending===1&&i.alphaToCoverage===!1,alphaMap:Ce,alphaTest:we,alphaHash:Te,combine:i.combine,mapUv:F&&m(i.map.channel),aoMapUv:R&&m(i.aoMap.channel),lightMapUv:ee&&m(i.lightMap.channel),bumpMapUv:z&&m(i.bumpMap.channel),normalMapUv:B&&m(i.normalMap.channel),displacementMapUv:te&&m(i.displacementMap.channel),emissiveMapUv:ne&&m(i.emissiveMap.channel),metalnessMapUv:re&&m(i.metalnessMap.channel),roughnessMapUv:H&&m(i.roughnessMap.channel),anisotropyMapUv:ue&&m(i.anisotropyMap.channel),clearcoatMapUv:de&&m(i.clearcoatMap.channel),clearcoatNormalMapUv:W&&m(i.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:fe&&m(i.clearcoatRoughnessMap.channel),iridescenceMapUv:pe&&m(i.iridescenceMap.channel),iridescenceThicknessMapUv:me&&m(i.iridescenceThicknessMap.channel),sheenColorMapUv:he&&m(i.sheenColorMap.channel),sheenRoughnessMapUv:ge&&m(i.sheenRoughnessMap.channel),specularMapUv:_e&&m(i.specularMap.channel),specularColorMapUv:ve&&m(i.specularColorMap.channel),specularIntensityMapUv:ye&&m(i.specularIntensityMap.channel),transmissionMapUv:be&&m(i.transmissionMap.channel),thicknessMapUv:xe&&m(i.thicknessMap.channel),alphaMapUv:Ce&&m(i.alphaMap.channel),vertexTangents:!!v.attributes.tangent&&(B||ie),vertexNormals:!!v.attributes.normal,vertexColors:i.vertexColors,vertexAlphas:i.vertexColors===!0&&!!v.attributes.color&&v.attributes.color.itemSize===4,pointsUvs:h.isPoints===!0&&!!v.attributes.uv&&(F||Ce),fog:!!_,useFog:i.fog===!0,fogExp2:!!_&&_.isFogExp2,flatShading:i.wireframe===!1&&(i.flatShading===!0||v.attributes.normal===void 0&&B===!1&&(i.isMeshLambertMaterial||i.isMeshPhongMaterial||i.isMeshStandardMaterial||i.isMeshPhysicalMaterial)),sizeAttenuation:i.sizeAttenuation===!0,logarithmicDepthBuffer:d,reversedDepthBuffer:M,skinning:h.isSkinnedMesh===!0,hasPositionAttribute:v.attributes.position!==void 0,morphTargets:v.morphAttributes.position!==void 0,morphNormals:v.morphAttributes.normal!==void 0,morphColors:v.morphAttributes.color!==void 0,morphTargetsCount:T,morphTextureStride:E,numSunLights:o.sun.length,numDirLights:o.directional.length,numPointLights:o.point.length,numSpotLights:o.spot.length,numSpotLightMaps:o.spotLightMap.length,numRectAreaLights:o.rectArea.length,numHemiLights:o.hemi.length,numSunLightShadows:o.sunShadowMap.length,numDirLightShadows:o.directionalShadowMap.length,numPointLightShadows:o.pointShadowMap.length,numSpotLightShadows:o.spotShadowMap.length,numSpotLightShadowsWithMaps:o.numSpotLightShadowsWithMaps,numLightProbes:o.numLightProbes,numLightProbeGrids:g.length,numClippingPlanes:a.numPlanes,numClipIntersection:a.numIntersection,dithering:i.dithering,shadowMapEnabled:e.shadowMap.enabled&&l.length>0,shadowMapType:e.shadowMap.type,toneMapping:De,decodeVideoTexture:F&&i.map.isVideoTexture===!0&&Re.getTransfer(i.map.colorSpace)===`srgb`,decodeVideoTextureEmissive:ne&&i.emissiveMap.isVideoTexture===!0&&Re.getTransfer(i.emissiveMap.colorSpace)===`srgb`,premultipliedAlpha:i.premultipliedAlpha,doubleSided:i.side===2,flipSided:i.side===1,useDepthPacking:i.depthPacking>=0,depthPacking:i.depthPacking||0,index0AttributeName:i.index0AttributeName,extensionClipCullDistance:Ee&&i.extensions.clipCullDistance===!0&&n.has(`WEBGL_clip_cull_distance`),extensionMultiDraw:(Ee&&i.extensions.multiDraw===!0||P)&&n.has(`WEBGL_multi_draw`),rendererExtensionParallelShaderCompile:n.has(`KHR_parallel_shader_compile`),customProgramCacheKey:i.customProgramCacheKey()};return Oe.vertexUv1s=c.has(1),Oe.vertexUv2s=c.has(2),Oe.vertexUv3s=c.has(3),c.clear(),Oe}function g(t){let n=[];if(t.shaderID?n.push(t.shaderID):(n.push(t.customVertexShaderID),n.push(t.customFragmentShaderID)),t.defines!==void 0)for(let e in t.defines)n.push(e),n.push(t.defines[e]);return t.isRawShaderMaterial===!1&&(_(n,t),v(n,t),n.push(e.outputColorSpace)),n.push(t.customProgramCacheKey),n.join()}function _(e,t){e.push(t.precision),e.push(t.outputColorSpace),e.push(t.envMapMode),e.push(t.envMapCubeUVHeight),e.push(t.mapUv),e.push(t.alphaMapUv),e.push(t.lightMapUv),e.push(t.aoMapUv),e.push(t.bumpMapUv),e.push(t.normalMapUv),e.push(t.displacementMapUv),e.push(t.emissiveMapUv),e.push(t.metalnessMapUv),e.push(t.roughnessMapUv),e.push(t.anisotropyMapUv),e.push(t.clearcoatMapUv),e.push(t.clearcoatNormalMapUv),e.push(t.clearcoatRoughnessMapUv),e.push(t.iridescenceMapUv),e.push(t.iridescenceThicknessMapUv),e.push(t.sheenColorMapUv),e.push(t.sheenRoughnessMapUv),e.push(t.specularMapUv),e.push(t.specularColorMapUv),e.push(t.specularIntensityMapUv),e.push(t.transmissionMapUv),e.push(t.thicknessMapUv),e.push(t.combine),e.push(t.fogExp2),e.push(t.sizeAttenuation),e.push(t.morphTargetsCount),e.push(t.morphAttributeCount),e.push(t.numSunLights),e.push(t.numDirLights),e.push(t.numPointLights),e.push(t.numSpotLights),e.push(t.numSpotLightMaps),e.push(t.numHemiLights),e.push(t.numRectAreaLights),e.push(t.numSunLightShadows),e.push(t.numDirLightShadows),e.push(t.numPointLightShadows),e.push(t.numSpotLightShadows),e.push(t.numSpotLightShadowsWithMaps),e.push(t.numLightProbes),e.push(t.shadowMapType),e.push(t.toneMapping),e.push(t.numClippingPlanes),e.push(t.numClipIntersection),e.push(t.depthPacking)}function v(e,t){o.disableAll(),t.instancing&&o.enable(0),t.instancingColor&&o.enable(1),t.instancingMorph&&o.enable(2),t.matcap&&o.enable(3),t.envMap&&o.enable(4),t.normalMapObjectSpace&&o.enable(5),t.normalMapTangentSpace&&o.enable(6),t.clearcoat&&o.enable(7),t.iridescence&&o.enable(8),t.alphaTest&&o.enable(9),t.vertexColors&&o.enable(10),t.vertexAlphas&&o.enable(11),t.vertexUv1s&&o.enable(12),t.vertexUv2s&&o.enable(13),t.vertexUv3s&&o.enable(14),t.vertexTangents&&o.enable(15),t.anisotropy&&o.enable(16),t.alphaHash&&o.enable(17),t.batching&&o.enable(18),t.dispersion&&o.enable(19),t.retroreflection&&o.enable(24),t.batchingColor&&o.enable(20),t.gradientMap&&o.enable(21),t.packedNormalMap&&o.enable(22),t.vertexNormals&&o.enable(23),e.push(o.mask),o.disableAll(),t.fog&&o.enable(0),t.useFog&&o.enable(1),t.flatShading&&o.enable(2),t.logarithmicDepthBuffer&&o.enable(3),t.reversedDepthBuffer&&o.enable(4),t.skinning&&o.enable(5),t.morphTargets&&o.enable(6),t.morphNormals&&o.enable(7),t.morphColors&&o.enable(8),t.premultipliedAlpha&&o.enable(9),t.shadowMapEnabled&&o.enable(10),t.doubleSided&&o.enable(11),t.flipSided&&o.enable(12),t.useDepthPacking&&o.enable(13),t.dithering&&o.enable(14),t.transmission&&o.enable(15),t.sheen&&o.enable(16),t.opaque&&o.enable(17),t.pointsUvs&&o.enable(18),t.decodeVideoTexture&&o.enable(19),t.decodeVideoTextureEmissive&&o.enable(20),t.alphaToCoverage&&o.enable(21),t.numLightProbeGrids>0&&o.enable(22),t.hasPositionAttribute&&o.enable(23),e.push(o.mask)}function y(e){let t=p[e.type],n;if(t){let e=xs[t];n=Ka.clone(e.uniforms)}else n=e.uniforms;return n}function b(t,n){let r=u.get(n);return r===void 0?(r=new Yl(e,n,t,i),l.push(r),u.set(n,r)):++r.usedTimes,r}function x(e){if(--e.usedTimes===0){let t=l.indexOf(e);l[t]=l[l.length-1],l.pop(),u.delete(e.cacheKey),e.destroy()}}function S(e){s.remove(e)}function C(){s.dispose()}return{getParameters:h,getProgramCacheKey:g,getUniforms:y,acquireProgram:b,releaseProgram:x,releaseShaderCache:S,programs:l,dispose:C}}function tu(){let e=new WeakMap;function t(t){return e.has(t)}function n(t){let n=e.get(t);return n===void 0&&(n={},e.set(t,n)),n}function r(t){e.delete(t)}function i(t,n,r){e.get(t)[n]=r}function a(){e=new WeakMap}return{has:t,get:n,remove:r,update:i,dispose:a}}function nu(e,t){return e.groupOrder===t.groupOrder?e.renderOrder===t.renderOrder?e.material.id===t.material.id?e.materialVariant===t.materialVariant?e.z===t.z?e.id-t.id:e.z-t.z:e.materialVariant-t.materialVariant:e.material.id-t.material.id:e.renderOrder-t.renderOrder:e.groupOrder-t.groupOrder}function ru(e,t){return e.groupOrder===t.groupOrder?e.renderOrder===t.renderOrder?e.z===t.z?e.id-t.id:t.z-e.z:e.renderOrder-t.renderOrder:e.groupOrder-t.groupOrder}function iu(){let e=[],t=0,n=[],r=[],i=[];function a(){t=0,n.length=0,r.length=0,i.length=0}function o(e){let t=0;return e.isInstancedMesh&&(t+=2),e.isSkinnedMesh&&(t+=1),t}function s(n,r,i,a,s,c){let l=e[t];return l===void 0?(l={id:n.id,object:n,geometry:r,material:i,materialVariant:o(n),groupOrder:a,renderOrder:n.renderOrder,z:s,group:c},e[t]=l):(l.id=n.id,l.object=n,l.geometry=r,l.material=i,l.materialVariant=o(n),l.groupOrder=a,l.renderOrder=n.renderOrder,l.z=s,l.group=c),t++,l}function c(e,t,a,o,c,l,u){u.reversedDepth===!0&&(c=-c);let d=s(e,t,a,o,c,l);a.transmission>0?r.push(d):a.transparent===!0?i.push(d):n.push(d)}function l(e,t,a,o,c,l){let u=s(e,t,a,o,c,l);a.transmission>0?r.unshift(u):a.transparent===!0?i.unshift(u):n.unshift(u)}function u(e,t){n.length>1&&n.sort(e||nu),r.length>1&&r.sort(t||ru),i.length>1&&i.sort(t||ru)}function d(){for(let n=t,r=e.length;n<r;n++){let t=e[n];if(t.id===null)break;t.id=null,t.object=null,t.geometry=null,t.material=null,t.group=null}}return{opaque:n,transmissive:r,transparent:i,init:a,push:c,unshift:l,finish:d,sort:u}}function au(){let e=new WeakMap;function t(t,n){let r=e.get(t),i;return r===void 0?(i=new iu,e.set(t,[i])):n>=r.length?(i=new iu,r.push(i)):i=r[n],i}function n(){e=new WeakMap}return{get:t,dispose:n}}function ou(){let e={};return{get:function(t){if(e[t.id]!==void 0)return e[t.id];let n;switch(t.type){case`SunLight`:case`DirectionalLight`:n={direction:new q,color:new X};break;case`SpotLight`:n={position:new q,direction:new q,color:new X,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case`PointLight`:n={position:new q,color:new X,distance:0,decay:0};break;case`HemisphereLight`:n={direction:new q,skyColor:new X,groundColor:new X};break;case`RectAreaLight`:n={color:new X,position:new q,halfWidth:new q,halfHeight:new q};break}return e[t.id]=n,n}}}function su(){let e={};return{get:function(t){if(e[t.id]!==void 0)return e[t.id];let n;switch(t.type){case`SunLight`:case`DirectionalLight`:n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new K};break;case`SpotLight`:n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new K};break;case`PointLight`:n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new K,shadowCameraNear:1,shadowCameraFar:1e3};break}return e[t.id]=n,n}}}var cu=0;function lu(e,t){return(t.castShadow?2:0)-(e.castShadow?2:0)+ +!!t.map-!!e.map}function uu(e){let t=new ou,n=su(),r={version:0,hash:{sunLength:-1,directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numSunShadows:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],sun:[],sunShadow:[],sunShadowMap:[],sunShadowMatrix:[],sunShadowCascade:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let e=0;e<9;e++)r.probe.push(new q);let i=new q,a=new et,o=new et;function s(i){let a=0,o=0,s=0;for(let e=0;e<9;e++)r.probe[e].set(0,0,0);let c=0,l=0,u=0,d=0,f=0,p=0,m=0,h=0,g=0,_=0,v=0,y=0,b=0,x=0;i.sort(lu);for(let e=0,S=i.length;e<S;e++){let S=i[e],C=S.color,w=S.intensity,T=S.distance,E=null;if(S.shadow&&S.shadow.map&&(E=S.shadow.map.texture.format===1030?S.shadow.map.texture:S.shadow.map.depthTexture||S.shadow.map.texture),S.isAmbientLight)a+=C.r*w,o+=C.g*w,s+=C.b*w;else if(S.isLightProbe){for(let e=0;e<9;e++)r.probe[e].addScaledVector(S.sh.coefficients[e],w);x++}else if(S.isSunLight){let e=t.get(S);if(e.color.copy(S.color).multiplyScalar(S.intensity),S.castShadow){let e=S.shadow,t=n.get(S);t.shadowIntensity=e.intensity,t.shadowBias=e.bias,t.shadowNormalBias=e.normalBias,t.shadowRadius=e.radius,t.shadowMapSize.copy(e.mapSize).multiply(e.getFrameExtents()),r.sunShadow[l]=t,r.sunShadowMap[l]=E;let i=e.getViewportCount();for(let t=0;t<i;t++)r.sunShadowMatrix[u+t]=e.getMatrix(t),r.sunShadowCascade[u+t]=e._cascadeData[t];u+=i,l++}r.sun[c]=e,c++}else if(S.isDirectionalLight){let e=t.get(S);if(e.color.copy(S.color).multiplyScalar(S.intensity),S.castShadow){let e=S.shadow,t=n.get(S);t.shadowIntensity=e.intensity,t.shadowBias=e.bias,t.shadowNormalBias=e.normalBias,t.shadowRadius=e.radius,t.shadowMapSize=e.mapSize,r.directionalShadow[d]=t,r.directionalShadowMap[d]=E,r.directionalShadowMatrix[d]=S.shadow.matrix,g++}r.directional[d]=e,d++}else if(S.isSpotLight){let e=t.get(S);e.position.setFromMatrixPosition(S.matrixWorld),e.color.copy(C).multiplyScalar(w),e.distance=T,e.coneCos=Math.cos(S.angle),e.penumbraCos=Math.cos(S.angle*(1-S.penumbra)),e.decay=S.decay,r.spot[p]=e;let i=S.shadow;if(S.map&&(r.spotLightMap[y]=S.map,y++,i.updateMatrices(S),S.castShadow&&b++),r.spotLightMatrix[p]=i.matrix,S.castShadow){let e=n.get(S);e.shadowIntensity=i.intensity,e.shadowBias=i.bias,e.shadowNormalBias=i.normalBias,e.shadowRadius=i.radius,e.shadowMapSize=i.mapSize,r.spotShadow[p]=e,r.spotShadowMap[p]=E,v++}p++}else if(S.isRectAreaLight){let e=t.get(S);e.color.copy(C).multiplyScalar(w),e.halfWidth.set(S.width*.5,0,0),e.halfHeight.set(0,S.height*.5,0),r.rectArea[m]=e,m++}else if(S.isPointLight){let e=t.get(S);if(e.color.copy(S.color).multiplyScalar(S.intensity),e.distance=S.distance,e.decay=S.decay,S.castShadow){let e=S.shadow,t=n.get(S);t.shadowIntensity=e.intensity,t.shadowBias=e.bias,t.shadowNormalBias=e.normalBias,t.shadowRadius=e.radius,t.shadowMapSize=e.mapSize,t.shadowCameraNear=e.camera.near,t.shadowCameraFar=e.camera.far,r.pointShadow[f]=t,r.pointShadowMap[f]=E,r.pointShadowMatrix[f]=S.shadow.matrix,_++}r.point[f]=e,f++}else if(S.isHemisphereLight){let e=t.get(S);e.skyColor.copy(S.color).multiplyScalar(w),e.groundColor.copy(S.groundColor).multiplyScalar(w),r.hemi[h]=e,h++}}m>0&&(e.has(`OES_texture_float_linear`)===!0?(r.rectAreaLTC1=Q.LTC_FLOAT_1,r.rectAreaLTC2=Q.LTC_FLOAT_2):(r.rectAreaLTC1=Q.LTC_HALF_1,r.rectAreaLTC2=Q.LTC_HALF_2)),r.ambient[0]=a,r.ambient[1]=o,r.ambient[2]=s;let S=r.hash;(S.sunLength!==c||S.directionalLength!==d||S.pointLength!==f||S.spotLength!==p||S.rectAreaLength!==m||S.hemiLength!==h||S.numSunShadows!==l||S.numDirectionalShadows!==g||S.numPointShadows!==_||S.numSpotShadows!==v||S.numSpotMaps!==y||S.numLightProbes!==x)&&(r.sun.length=c,r.directional.length=d,r.spot.length=p,r.rectArea.length=m,r.point.length=f,r.hemi.length=h,r.sunShadow.length=l,r.sunShadowMap.length=l,r.sunShadowMatrix.length=u,r.sunShadowCascade.length=u,r.directionalShadow.length=g,r.directionalShadowMap.length=g,r.directionalShadowMatrix.length=g,r.pointShadow.length=_,r.pointShadowMap.length=_,r.pointShadowMatrix.length=_,r.spotShadow.length=v,r.spotShadowMap.length=v,r.spotLightMatrix.length=v+y-b,r.spotLightMap.length=y,r.numSpotLightShadowsWithMaps=b,r.numLightProbes=x,S.sunLength=c,S.directionalLength=d,S.pointLength=f,S.spotLength=p,S.rectAreaLength=m,S.hemiLength=h,S.numSunShadows=l,S.numDirectionalShadows=g,S.numPointShadows=_,S.numSpotShadows=v,S.numSpotMaps=y,S.numLightProbes=x,r.version=cu++)}function c(e,t){let n=0,s=0,c=0,l=0,u=0,d=0,f=t.matrixWorldInverse;for(let t=0,p=e.length;t<p;t++){let p=e[t];if(p.isSunLight){let e=r.sun[n];e.direction.setFromMatrixPosition(p.matrixWorld),e.direction.transformDirection(f),n++}else if(p.isDirectionalLight){let e=r.directional[s];e.direction.setFromMatrixPosition(p.matrixWorld),i.setFromMatrixPosition(p.target.matrixWorld),e.direction.sub(i),e.direction.transformDirection(f),s++}else if(p.isSpotLight){let e=r.spot[l];e.position.setFromMatrixPosition(p.matrixWorld),e.position.applyMatrix4(f),e.direction.setFromMatrixPosition(p.matrixWorld),i.setFromMatrixPosition(p.target.matrixWorld),e.direction.sub(i),e.direction.transformDirection(f),l++}else if(p.isRectAreaLight){let e=r.rectArea[u];e.position.setFromMatrixPosition(p.matrixWorld),e.position.applyMatrix4(f),o.identity(),a.copy(p.matrixWorld),a.premultiply(f),o.extractRotation(a),e.halfWidth.set(p.width*.5,0,0),e.halfHeight.set(0,p.height*.5,0),e.halfWidth.applyMatrix4(o),e.halfHeight.applyMatrix4(o),u++}else if(p.isPointLight){let e=r.point[c];e.position.setFromMatrixPosition(p.matrixWorld),e.position.applyMatrix4(f),c++}else if(p.isHemisphereLight){let e=r.hemi[d];e.direction.setFromMatrixPosition(p.matrixWorld),e.direction.transformDirection(f),d++}}}return{setup:s,setupView:c,state:r}}function du(e){let t=new uu(e),n=[],r=[],i=[];function a(e){d.camera=e,n.length=0,r.length=0,i.length=0}function o(e){n.push(e)}function s(e){r.push(e)}function c(e){i.push(e)}function l(){t.setup(n)}function u(e){t.setupView(n,e)}let d={lightsArray:n,shadowsArray:r,lightProbeGridArray:i,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:a,state:d,setupLights:l,setupLightsView:u,pushLight:o,pushShadow:s,pushLightProbeGrid:c}}function fu(e){let t=new WeakMap;function n(n,r=0){let i=t.get(n),a;return i===void 0?(a=new du(e),t.set(n,[a])):r>=i.length?(a=new du(e),i.push(a)):a=i[r],a}function r(){t=new WeakMap}return{get:n,dispose:r}}var pu=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,mu=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`,hu=[new q(1,0,0),new q(-1,0,0),new q(0,1,0),new q(0,-1,0),new q(0,0,1),new q(0,0,-1)],gu=[new q(0,-1,0),new q(0,-1,0),new q(0,0,1),new q(0,0,-1),new q(0,-1,0),new q(0,-1,0)],_u=new et,vu=new q,yu=new q;function bu(e,t,n){let r=new Lr,o=new K,s=new K,c=new Ye,f=new eo,p=new to,m={},h=n.maxTextureSize,_={0:1,1:0,2:2},v=new Ya({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new K},radius:{value:4}},vertexShader:pu,fragmentShader:mu}),y=v.clone();y.defines.HORIZONTAL_PASS=1;let x=new Mn;x.setAttribute(`position`,new vn(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let S=new xr(x,v),C=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=1;let w=this.type;this.render=function(t,n,f){if(C.enabled===!1||C.autoUpdate===!1&&C.needsUpdate===!1||t.length===0)return;this.type===2&&(V(`WebGLShadowMap: PCFSoftShadowMap has been removed. Using PCFShadowMap instead.`),this.type=1);let p=e.getRenderTarget(),m=e.getActiveCubeFace(),_=e.getActiveMipmapLevel(),v=e.state;v.setBlending(0),v.buffers.depth.getReversed()===!0?v.buffers.color.setClear(0,0,0,0):v.buffers.color.setClear(1,1,1,1),v.buffers.depth.setTest(!0),v.setScissorTest(!1);let y=w!==this.type;y&&n.traverse(function(e){e.material&&(Array.isArray(e.material)?e.material.forEach(e=>e.needsUpdate=!0):e.material.needsUpdate=!0)});for(let p=0,m=t.length;p<m;p++){let m=t[p],_=m.shadow;if(_===void 0){V(`WebGLShadowMap:`,m,`has no shadow.`);continue}if(_.autoUpdate===!1&&_.needsUpdate===!1)continue;o.copy(_.mapSize);let x=_.getFrameExtents();o.multiply(x),s.copy(_.mapSize),(o.x>h||o.y>h)&&(o.x>h&&(s.x=Math.floor(h/x.x),o.x=s.x*x.x,_.mapSize.x=s.x),o.y>h&&(s.y=Math.floor(h/x.y),o.y=s.y*x.y,_.mapSize.y=s.y));let S=e.state.buffers.depth.getReversed();if(_.camera._reversedDepth=S,_.map===null||y===!0){if(_.map!==null&&(_.map.depthTexture!==null&&(_.map.depthTexture.dispose(),_.map.depthTexture=null),_.map.dispose()),this.type===3){if(m.isPointLight){V(`WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.`);continue}_.map=new Ze(o.x,o.y,{format:b,type:d,minFilter:a,magFilter:a,generateMipmaps:!1}),_.map.texture.name=m.name+`.shadowMap`,_.map.depthTexture=new si(o.x,o.y,u),_.map.depthTexture.name=m.name+`.shadowMapDepth`,_.map.depthTexture.format=g,_.map.depthTexture.compareFunction=null,_.map.depthTexture.minFilter=i,_.map.depthTexture.magFilter=i}else m.isPointLight?(_.map=new Zs(o.x),_.map.depthTexture=new ci(o.x,l)):(_.map=new Ze(o.x,o.y),_.map.depthTexture=new si(o.x,o.y,l)),_.map.depthTexture.name=m.name+`.shadowMap`,_.map.depthTexture.format=g,this.type===1?(_.map.depthTexture.compareFunction=S?518:515,_.map.depthTexture.minFilter=a,_.map.depthTexture.magFilter=a):(_.map.depthTexture.compareFunction=null,_.map.depthTexture.minFilter=i,_.map.depthTexture.magFilter=i);_.camera.updateProjectionMatrix()}_.map.isWebGLCubeRenderTarget!==!0&&(_.map.width!==o.x||_.map.height!==o.y)&&_.map.setSize(o.x,o.y);let C=_.map.isWebGLCubeRenderTarget?6:_.getViewportCount();m.isPointLight!==!0&&_.updateMatrices(m,f);for(let t=0;t<C;t++){let i=_.getCamera(t);if(m.isPointLight){let e=_.camera,n=_.matrix,r=m.distance||e.far;r!==e.far&&(e.far=r,e.updateProjectionMatrix()),vu.setFromMatrixPosition(m.matrixWorld),e.position.copy(vu),yu.copy(e.position),yu.add(hu[t]),e.up.copy(gu[t]),e.lookAt(yu),e.updateMatrixWorld(),n.makeTranslation(-vu.x,-vu.y,-vu.z),_u.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),_._frustum.setFromProjectionMatrix(_u,e.coordinateSystem,e.reversedDepth)}if(_.map.isWebGLCubeRenderTarget)e.setRenderTarget(_.map,t),e.clear();else{t===0&&(e.setRenderTarget(_.map),e.clear());let n=_.getViewport(t);c.set(s.x*n.x,s.y*n.y,s.x*n.z,s.y*n.w),v.viewport(c)}r=_.getFrustum(t),D(n,f,i,m,this.type)}_.isPointLightShadow!==!0&&this.type===3&&T(_,f),_.needsUpdate=!1}w=this.type,C.needsUpdate=!1,e.setRenderTarget(p,m,_)};function T(n,r){let i=t.update(S);v.defines.VSM_SAMPLES!==n.blurSamples&&(v.defines.VSM_SAMPLES=n.blurSamples,y.defines.VSM_SAMPLES=n.blurSamples,v.needsUpdate=!0,y.needsUpdate=!0),n.mapPass===null?n.mapPass=new Ze(o.x,o.y,{format:b,type:d}):(n.mapPass.width!==n.map.width||n.mapPass.height!==n.map.height)&&n.mapPass.setSize(n.map.width,n.map.height),v.uniforms.shadow_pass.value=n.map.depthTexture,v.uniforms.resolution.value.set(n.map.width,n.map.height),v.uniforms.radius.value=n.radius,e.setRenderTarget(n.mapPass),e.clear(),e.renderBufferDirect(r,null,i,v,S,null),y.uniforms.shadow_pass.value=n.mapPass.texture,y.uniforms.resolution.value.set(n.map.width,n.map.height),y.uniforms.radius.value=n.radius,e.setRenderTarget(n.map),e.clear(),e.renderBufferDirect(r,null,i,y,S,null)}function E(t,n,r,i){let a=null,o=r.isPointLight===!0?t.customDistanceMaterial:t.customDepthMaterial;if(o!==void 0)a=o;else if(a=r.isPointLight===!0?p:f,e.localClippingEnabled&&n.clipShadows===!0&&Array.isArray(n.clippingPlanes)&&n.clippingPlanes.length!==0||n.displacementMap&&n.displacementScale!==0||n.alphaMap&&n.alphaTest>0||n.map&&n.alphaTest>0||n.alphaToCoverage===!0){let e=a.uuid,t=n.uuid,r=m[e];r===void 0&&(r={},m[e]=r);let i=r[t];i===void 0&&(i=a.clone(),r[t]=i,n.addEventListener(`dispose`,O)),a=i}if(a.visible=n.visible,a.wireframe=n.wireframe,i===3?a.side=n.shadowSide===null?n.side:n.shadowSide:a.side=n.shadowSide===null?_[n.side]:n.shadowSide,a.alphaMap=n.alphaMap,a.alphaTest=n.alphaToCoverage===!0?.5:n.alphaTest,a.map=n.map,a.clipShadows=n.clipShadows,a.clippingPlanes=n.clippingPlanes,a.clipIntersection=n.clipIntersection,a.displacementMap=n.displacementMap,a.displacementScale=n.displacementScale,a.displacementBias=n.displacementBias,a.wireframeLinewidth=n.wireframeLinewidth,a.linewidth=n.linewidth,r.isPointLight===!0&&a.isMeshDistanceMaterial===!0){let t=e.properties.get(a);t.light=r}return a}function D(n,i,a,o,s){if(n.visible===!1)return;if(n.layers.test(i.layers)&&(n.isMesh||n.isLine||n.isPoints)&&(n.castShadow||n.receiveShadow&&s===3)&&(!n.frustumCulled||n.intersectsFrustum(r))){n.modelViewMatrix.multiplyMatrices(a.matrixWorldInverse,n.matrixWorld);let r=t.update(n),c=n.material;if(Array.isArray(c)){let t=r.groups;for(let l=0,u=t.length;l<u;l++){let u=t[l],d=c[u.materialIndex];if(d&&d.visible){let t=E(n,d,o,s);n.onBeforeShadow(e,n,i,a,r,t,u),e.renderBufferDirect(a,null,r,t,n,u),n.onAfterShadow(e,n,i,a,r,t,u)}}}else if(c.visible){let t=E(n,c,o,s);n.onBeforeShadow(e,n,i,a,r,t,null),e.renderBufferDirect(a,null,r,t,n,null),n.onAfterShadow(e,n,i,a,r,t,null)}}let c=n.children;for(let e=0,t=c.length;e<t;e++)D(c[e],i,a,o,s)}function O(e){e.target.removeEventListener(`dispose`,O);for(let t in m){let n=m[t],r=e.target.uuid;r in n&&(n[r].dispose(),delete n[r])}}}function xu(e,t){function n(){let t=!1,n=new Ye,r=null,i=new Ye(0,0,0,0);return{setMask:function(n){r!==n&&!t&&(e.colorMask(n,n,n,n),r=n)},setLocked:function(e){t=e},setClear:function(t,r,a,o,s){s===!0&&(t*=o,r*=o,a*=o),n.set(t,r,a,o),i.equals(n)===!1&&(e.clearColor(t,r,a,o),i.copy(n))},reset:function(){t=!1,r=null,i.set(-1,0,0,0)}}}function r(){let n=!1,r=!1,i=null,a=null,o=null;return{setReversed:function(e){if(r!==e){let n=t.get(`EXT_clip_control`);e?n.clipControlEXT(n.LOWER_LEFT_EXT,n.ZERO_TO_ONE_EXT):n.clipControlEXT(n.LOWER_LEFT_EXT,n.NEGATIVE_ONE_TO_ONE_EXT),r=e;let i=o;o=null,this.setClear(i)}},getReversed:function(){return r},setTest:function(t){t?re(e.DEPTH_TEST):V(e.DEPTH_TEST)},setMask:function(t){i!==t&&!n&&(e.depthMask(t),i=t)},setFunc:function(t){if(r&&(t=oe[t]),a!==t){switch(t){case 0:e.depthFunc(e.NEVER);break;case 1:e.depthFunc(e.ALWAYS);break;case 2:e.depthFunc(e.LESS);break;case 3:e.depthFunc(e.LEQUAL);break;case 4:e.depthFunc(e.EQUAL);break;case 5:e.depthFunc(e.GEQUAL);break;case 6:e.depthFunc(e.GREATER);break;case 7:e.depthFunc(e.NOTEQUAL);break;default:e.depthFunc(e.LEQUAL)}a=t}},setLocked:function(e){n=e},setClear:function(t){o!==t&&(o=t,r&&(t=1-t),e.clearDepth(t))},reset:function(){n=!1,i=null,a=null,o=null,r=!1}}}function i(){let t=!1,n=null,r=null,i=null,a=null,o=null,s=null,c=null,l=null;return{setTest:function(n){t||(n?re(e.STENCIL_TEST):V(e.STENCIL_TEST))},setMask:function(r){n!==r&&!t&&(e.stencilMask(r),n=r)},setFunc:function(t,n,o){(r!==t||i!==n||a!==o)&&(e.stencilFunc(t,n,o),r=t,i=n,a=o)},setOp:function(t,n,r){(o!==t||s!==n||c!==r)&&(e.stencilOp(t,n,r),o=t,s=n,c=r)},setLocked:function(e){t=e},setClear:function(t){l!==t&&(e.clearStencil(t),l=t)},reset:function(){t=!1,n=null,r=null,i=null,a=null,o=null,s=null,c=null,l=null}}}let a=new n,o=new r,s=new i,c=new WeakMap,l=new WeakMap,u={},d={},f={},p=new WeakMap,m=[],h=null,g=!1,_=null,v=null,y=null,b=null,x=null,S=null,C=null,w=new X(0,0,0),T=0,E=!1,D=null,O=null,k=null,A=null,j=null,M=e.getParameter(e.MAX_COMBINED_TEXTURE_IMAGE_UNITS),N=!1,P=0,F=e.getParameter(e.VERSION);F.indexOf(`WebGL`)===-1?F.indexOf(`OpenGL ES`)!==-1&&(P=parseFloat(/^OpenGL ES (\d)/.exec(F)[1]),N=P>=2):(P=parseFloat(/^WebGL (\d)/.exec(F)[1]),N=P>=1);let I=null,L={},R=e.getParameter(e.SCISSOR_BOX),ee=e.getParameter(e.VIEWPORT),z=new Ye().fromArray(R),B=new Ye().fromArray(ee);function te(t,n,r,i){let a=new Uint8Array(4),o=e.createTexture();e.bindTexture(t,o),e.texParameteri(t,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(t,e.TEXTURE_MAG_FILTER,e.NEAREST);for(let o=0;o<r;o++)t===e.TEXTURE_3D||t===e.TEXTURE_2D_ARRAY?e.texImage3D(n,0,e.RGBA,1,1,i,0,e.RGBA,e.UNSIGNED_BYTE,a):e.texImage2D(n+o,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,a);return o}let ne={};ne[e.TEXTURE_2D]=te(e.TEXTURE_2D,e.TEXTURE_2D,1),ne[e.TEXTURE_CUBE_MAP]=te(e.TEXTURE_CUBE_MAP,e.TEXTURE_CUBE_MAP_POSITIVE_X,6),ne[e.TEXTURE_2D_ARRAY]=te(e.TEXTURE_2D_ARRAY,e.TEXTURE_2D_ARRAY,1,1),ne[e.TEXTURE_3D]=te(e.TEXTURE_3D,e.TEXTURE_3D,1,1),a.setClear(0,0,0,1),o.setClear(1),s.setClear(0),re(e.DEPTH_TEST),o.setFunc(3),de(!1),W(1),re(e.CULL_FACE),le(0);function re(t){u[t]!==!0&&(e.enable(t),u[t]=!0)}function V(t){u[t]!==!1&&(e.disable(t),u[t]=!1)}function ie(t,n){return f[t]===n?!1:(e.bindFramebuffer(t,n),f[t]=n,t===e.DRAW_FRAMEBUFFER&&(f[e.FRAMEBUFFER]=n),t===e.FRAMEBUFFER&&(f[e.DRAW_FRAMEBUFFER]=n),!0)}function ae(t,n){let r=m,i=!1;if(t){r=p.get(n),r===void 0&&(r=[],p.set(n,r));let a=t.textures;if(r.length!==a.length||r[0]!==e.COLOR_ATTACHMENT0){for(let t=0,n=a.length;t<n;t++)r[t]=e.COLOR_ATTACHMENT0+t;r.length=a.length,i=!0}}else r[0]!==e.BACK&&(r[0]=e.BACK,i=!0);i&&e.drawBuffers(r)}function se(t){return h===t?!1:(e.useProgram(t),h=t,!0)}let U={100:e.FUNC_ADD,101:e.FUNC_SUBTRACT,102:e.FUNC_REVERSE_SUBTRACT};U[103]=e.MIN,U[104]=e.MAX;let ce={200:e.ZERO,201:e.ONE,202:e.SRC_COLOR,204:e.SRC_ALPHA,210:e.SRC_ALPHA_SATURATE,208:e.DST_COLOR,206:e.DST_ALPHA,203:e.ONE_MINUS_SRC_COLOR,205:e.ONE_MINUS_SRC_ALPHA,209:e.ONE_MINUS_DST_COLOR,207:e.ONE_MINUS_DST_ALPHA,211:e.CONSTANT_COLOR,212:e.ONE_MINUS_CONSTANT_COLOR,213:e.CONSTANT_ALPHA,214:e.ONE_MINUS_CONSTANT_ALPHA};function le(t,n,r,i,a,o,s,c,l,u){if(t===0){g===!0&&(V(e.BLEND),g=!1);return}if(g===!1&&(re(e.BLEND),g=!0),t!==5){if(t!==_||u!==E){if((v!==100||x!==100)&&(e.blendEquation(e.FUNC_ADD),v=100,x=100),u)switch(t){case 1:e.blendFuncSeparate(e.ONE,e.ONE_MINUS_SRC_ALPHA,e.ONE,e.ONE_MINUS_SRC_ALPHA);break;case 2:e.blendFunc(e.ONE,e.ONE);break;case 3:e.blendFuncSeparate(e.ZERO,e.ONE_MINUS_SRC_COLOR,e.ZERO,e.ONE);break;case 4:e.blendFuncSeparate(e.DST_COLOR,e.ONE_MINUS_SRC_ALPHA,e.ZERO,e.ONE);break;default:H(`WebGLState: Invalid blending: `,t);break}else switch(t){case 1:e.blendFuncSeparate(e.SRC_ALPHA,e.ONE_MINUS_SRC_ALPHA,e.ONE,e.ONE_MINUS_SRC_ALPHA);break;case 2:e.blendFuncSeparate(e.SRC_ALPHA,e.ONE,e.ONE,e.ONE);break;case 3:H(`WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true`);break;case 4:H(`WebGLState: MultiplyBlending requires material.premultipliedAlpha = true`);break;default:H(`WebGLState: Invalid blending: `,t);break}y=null,b=null,S=null,C=null,w.set(0,0,0),T=0,_=t,E=u}return}a||=n,o||=r,s||=i,(n!==v||a!==x)&&(e.blendEquationSeparate(U[n],U[a]),v=n,x=a),(r!==y||i!==b||o!==S||s!==C)&&(e.blendFuncSeparate(ce[r],ce[i],ce[o],ce[s]),y=r,b=i,S=o,C=s),(c.equals(w)===!1||l!==T)&&(e.blendColor(c.r,c.g,c.b,l),w.copy(c),T=l),_=t,E=!1}function ue(t,n){t.side===2?V(e.CULL_FACE):re(e.CULL_FACE);let r=t.side===1;n&&(r=!r),de(r),t.blending===1&&t.transparent===!1?le(0):le(t.blending,t.blendEquation,t.blendSrc,t.blendDst,t.blendEquationAlpha,t.blendSrcAlpha,t.blendDstAlpha,t.blendColor,t.blendAlpha,t.premultipliedAlpha),o.setFunc(t.depthFunc),o.setTest(t.depthTest),o.setMask(t.depthWrite),a.setMask(t.colorWrite);let i=t.stencilWrite;s.setTest(i),i&&(s.setMask(t.stencilWriteMask),s.setFunc(t.stencilFunc,t.stencilRef,t.stencilFuncMask),s.setOp(t.stencilFail,t.stencilZFail,t.stencilZPass)),pe(t.polygonOffset,t.polygonOffsetFactor,t.polygonOffsetUnits),t.alphaToCoverage===!0?re(e.SAMPLE_ALPHA_TO_COVERAGE):V(e.SAMPLE_ALPHA_TO_COVERAGE)}function de(t){D!==t&&(t?e.frontFace(e.CW):e.frontFace(e.CCW),D=t)}function W(t){t===0?V(e.CULL_FACE):(re(e.CULL_FACE),t!==O&&(t===1?e.cullFace(e.BACK):t===2?e.cullFace(e.FRONT):e.cullFace(e.FRONT_AND_BACK))),O=t}function fe(t){t!==k&&(N&&e.lineWidth(t),k=t)}function pe(t,n,r){t?(re(e.POLYGON_OFFSET_FILL),(A!==n||j!==r)&&(A=n,j=r,o.getReversed()&&(n=-n),e.polygonOffset(n,r))):V(e.POLYGON_OFFSET_FILL)}function me(t){t?re(e.SCISSOR_TEST):V(e.SCISSOR_TEST)}function he(t){t===void 0&&(t=e.TEXTURE0+M-1),I!==t&&(e.activeTexture(t),I=t)}function ge(t,n,r){r===void 0&&(r=I===null?e.TEXTURE0+M-1:I);let i=L[r];i===void 0&&(i={type:void 0,texture:void 0},L[r]=i),(i.type!==t||i.texture!==n)&&(I!==r&&(e.activeTexture(r),I=r),e.bindTexture(t,n||ne[t]),i.type=t,i.texture=n)}function _e(){let t=L[I];t!==void 0&&t.type!==void 0&&(e.bindTexture(t.type,null),t.type=void 0,t.texture=void 0)}function ve(){try{e.compressedTexImage2D(...arguments)}catch(e){H(`WebGLState:`,e)}}function ye(){try{e.compressedTexImage3D(...arguments)}catch(e){H(`WebGLState:`,e)}}function be(){try{e.texSubImage2D(...arguments)}catch(e){H(`WebGLState:`,e)}}function xe(){try{e.texSubImage3D(...arguments)}catch(e){H(`WebGLState:`,e)}}function Se(){try{e.compressedTexSubImage2D(...arguments)}catch(e){H(`WebGLState:`,e)}}function Ce(){try{e.compressedTexSubImage3D(...arguments)}catch(e){H(`WebGLState:`,e)}}function we(){try{e.texStorage2D(...arguments)}catch(e){H(`WebGLState:`,e)}}function Te(){try{e.texStorage3D(...arguments)}catch(e){H(`WebGLState:`,e)}}function Ee(){try{e.texImage2D(...arguments)}catch(e){H(`WebGLState:`,e)}}function De(){try{e.texImage3D(...arguments)}catch(e){H(`WebGLState:`,e)}}function Oe(t){return d[t]===void 0?e.getParameter(t):d[t]}function ke(t,n){d[t]!==n&&(e.pixelStorei(t,n),d[t]=n)}function Ae(t){z.equals(t)===!1&&(e.scissor(t.x,t.y,t.z,t.w),z.copy(t))}function G(t){B.equals(t)===!1&&(e.viewport(t.x,t.y,t.z,t.w),B.copy(t))}function je(t,n){let r=l.get(n);r===void 0&&(r=new WeakMap,l.set(n,r));let i=r.get(t);i===void 0&&(i=e.getUniformBlockIndex(n,t.name),r.set(t,i))}function K(t,n){let r=l.get(n).get(t);c.get(n)!==r&&(e.uniformBlockBinding(n,r,t.__bindingPointIndex),c.set(n,r))}function Me(){e.disable(e.BLEND),e.disable(e.CULL_FACE),e.disable(e.DEPTH_TEST),e.disable(e.POLYGON_OFFSET_FILL),e.disable(e.SCISSOR_TEST),e.disable(e.STENCIL_TEST),e.disable(e.SAMPLE_ALPHA_TO_COVERAGE),e.blendEquation(e.FUNC_ADD),e.blendFunc(e.ONE,e.ZERO),e.blendFuncSeparate(e.ONE,e.ZERO,e.ONE,e.ZERO),e.blendColor(0,0,0,0),e.colorMask(!0,!0,!0,!0),e.clearColor(0,0,0,0),e.depthMask(!0),e.depthFunc(e.LESS),o.setReversed(!1),e.clearDepth(1),e.stencilMask(4294967295),e.stencilFunc(e.ALWAYS,0,4294967295),e.stencilOp(e.KEEP,e.KEEP,e.KEEP),e.clearStencil(0),e.cullFace(e.BACK),e.frontFace(e.CCW),e.polygonOffset(0,0),e.activeTexture(e.TEXTURE0),e.bindFramebuffer(e.FRAMEBUFFER,null),e.bindFramebuffer(e.DRAW_FRAMEBUFFER,null),e.bindFramebuffer(e.READ_FRAMEBUFFER,null),e.useProgram(null),e.lineWidth(1),e.scissor(0,0,e.canvas.width,e.canvas.height),e.viewport(0,0,e.canvas.width,e.canvas.height),e.pixelStorei(e.PACK_ALIGNMENT,4),e.pixelStorei(e.UNPACK_ALIGNMENT,4),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),e.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,e.BROWSER_DEFAULT_WEBGL),e.pixelStorei(e.PACK_ROW_LENGTH,0),e.pixelStorei(e.PACK_SKIP_PIXELS,0),e.pixelStorei(e.PACK_SKIP_ROWS,0),e.pixelStorei(e.UNPACK_ROW_LENGTH,0),e.pixelStorei(e.UNPACK_IMAGE_HEIGHT,0),e.pixelStorei(e.UNPACK_SKIP_PIXELS,0),e.pixelStorei(e.UNPACK_SKIP_ROWS,0),e.pixelStorei(e.UNPACK_SKIP_IMAGES,0),u={},d={},I=null,L={},f={},p=new WeakMap,m=[],h=null,g=!1,_=null,v=null,y=null,b=null,x=null,S=null,C=null,w=new X(0,0,0),T=0,E=!1,D=null,O=null,k=null,A=null,j=null,z.set(0,0,e.canvas.width,e.canvas.height),B.set(0,0,e.canvas.width,e.canvas.height),a.reset(),o.reset(),s.reset()}return{buffers:{color:a,depth:o,stencil:s},enable:re,disable:V,bindFramebuffer:ie,drawBuffers:ae,useProgram:se,setBlending:le,setMaterial:ue,setFlipSided:de,setCullFace:W,setLineWidth:fe,setPolygonOffset:pe,setScissorTest:me,activeTexture:he,bindTexture:ge,unbindTexture:_e,compressedTexImage2D:ve,compressedTexImage3D:ye,texImage2D:Ee,texImage3D:De,pixelStorei:ke,getParameter:Oe,updateUBOMapping:je,uniformBlockBinding:K,texStorage2D:we,texStorage3D:Te,texSubImage2D:be,texSubImage3D:xe,compressedTexSubImage2D:Se,compressedTexSubImage3D:Ce,scissor:Ae,viewport:G,reset:Me}}function Su(e,s,c,l,u,d,f){let p=s.has(`WEBGL_multisampled_render_to_texture`)?s.get(`WEBGL_multisampled_render_to_texture`):null,m=typeof navigator>`u`?!1:/OculusBrowser/g.test(navigator.userAgent),h=new K,g=new WeakMap,v=new Set,y,b=new WeakMap,x=!1;try{x=typeof OffscreenCanvas<`u`&&new OffscreenCanvas(1,1).getContext(`2d`)!==null}catch{}function S(e,t){return x?new OffscreenCanvas(e,t):z(`canvas`)}function C(e,t,n){let r=1,i=De(e);if((i.width>n||i.height>n)&&(r=n/Math.max(i.width,i.height)),r<1)if(typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<`u`&&e instanceof HTMLCanvasElement||typeof ImageBitmap<`u`&&e instanceof ImageBitmap||typeof VideoFrame<`u`&&e instanceof VideoFrame){let n=Math.floor(r*i.width),a=Math.floor(r*i.height);y===void 0&&(y=S(n,a));let o=t?S(n,a):y;return o.width=n,o.height=a,o.getContext(`2d`).drawImage(e,0,0,n,a),V(`WebGLRenderer: Texture has been resized from (`+i.width+`x`+i.height+`) to (`+n+`x`+a+`).`),o}else return`data`in e&&V(`WebGLRenderer: Image in DataTexture is too big (`+i.width+`x`+i.height+`).`),e;return e}function w(e){return e.generateMipmaps}function T(t){e.generateMipmap(t)}function E(t){return t.isWebGLCubeRenderTarget?e.TEXTURE_CUBE_MAP:t.isWebGL3DRenderTarget?e.TEXTURE_3D:t.isWebGLArrayRenderTarget||t.isCompressedArrayTexture?e.TEXTURE_2D_ARRAY:e.TEXTURE_2D}function D(t,n,r,i,a,o=!1){if(t!==null){if(e[t]!==void 0)return e[t];V(`WebGLRenderer: Attempt to use non-existing WebGL internal format '`+t+`'`)}let c;i&&(c=s.get(`EXT_texture_norm16`),c||V(`WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension`));let l=n;if(n===e.RED&&(r===e.FLOAT&&(l=e.R32F),r===e.HALF_FLOAT&&(l=e.R16F),r===e.UNSIGNED_BYTE&&(l=e.R8),r===e.UNSIGNED_SHORT&&c&&(l=c.R16_EXT),r===e.SHORT&&c&&(l=c.R16_SNORM_EXT)),n===e.RED_INTEGER&&(r===e.UNSIGNED_BYTE&&(l=e.R8UI),r===e.UNSIGNED_SHORT&&(l=e.R16UI),r===e.UNSIGNED_INT&&(l=e.R32UI),r===e.BYTE&&(l=e.R8I),r===e.SHORT&&(l=e.R16I),r===e.INT&&(l=e.R32I)),n===e.RG&&(r===e.FLOAT&&(l=e.RG32F),r===e.HALF_FLOAT&&(l=e.RG16F),r===e.UNSIGNED_BYTE&&(l=e.RG8),r===e.UNSIGNED_SHORT&&c&&(l=c.RG16_EXT),r===e.SHORT&&c&&(l=c.RG16_SNORM_EXT)),n===e.RG_INTEGER&&(r===e.UNSIGNED_BYTE&&(l=e.RG8UI),r===e.UNSIGNED_SHORT&&(l=e.RG16UI),r===e.UNSIGNED_INT&&(l=e.RG32UI),r===e.BYTE&&(l=e.RG8I),r===e.SHORT&&(l=e.RG16I),r===e.INT&&(l=e.RG32I)),n===e.RGB_INTEGER&&(r===e.UNSIGNED_BYTE&&(l=e.RGB8UI),r===e.UNSIGNED_SHORT&&(l=e.RGB16UI),r===e.UNSIGNED_INT&&(l=e.RGB32UI),r===e.BYTE&&(l=e.RGB8I),r===e.SHORT&&(l=e.RGB16I),r===e.INT&&(l=e.RGB32I)),n===e.RGBA_INTEGER&&(r===e.UNSIGNED_BYTE&&(l=e.RGBA8UI),r===e.UNSIGNED_SHORT&&(l=e.RGBA16UI),r===e.UNSIGNED_INT&&(l=e.RGBA32UI),r===e.BYTE&&(l=e.RGBA8I),r===e.SHORT&&(l=e.RGBA16I),r===e.INT&&(l=e.RGBA32I)),n===e.RGB&&(r===e.UNSIGNED_SHORT&&c&&(l=c.RGB16_EXT),r===e.SHORT&&c&&(l=c.RGB16_SNORM_EXT),r===e.UNSIGNED_INT_5_9_9_9_REV&&(l=e.RGB9_E5),r===e.UNSIGNED_INT_10F_11F_11F_REV&&(l=e.R11F_G11F_B10F)),n===e.RGBA){let t=o?M:Re.getTransfer(a);r===e.FLOAT&&(l=e.RGBA32F),r===e.HALF_FLOAT&&(l=e.RGBA16F),r===e.UNSIGNED_BYTE&&(l=t===`srgb`?e.SRGB8_ALPHA8:e.RGBA8),r===e.UNSIGNED_SHORT&&c&&(l=c.RGBA16_EXT),r===e.SHORT&&c&&(l=c.RGBA16_SNORM_EXT),r===e.UNSIGNED_SHORT_4_4_4_4&&(l=e.RGBA4),r===e.UNSIGNED_SHORT_5_5_5_1&&(l=e.RGB5_A1)}return(l===e.R16F||l===e.R32F||l===e.RG16F||l===e.RG32F||l===e.RGBA16F||l===e.RGBA32F)&&s.get(`EXT_color_buffer_float`),l}function O(t,n){let r;return t?n===null||n===1014||n===1020?r=e.DEPTH24_STENCIL8:n===1015?r=e.DEPTH32F_STENCIL8:n===1012&&(r=e.DEPTH24_STENCIL8,V(`DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.`)):n===null||n===1014||n===1020?r=e.DEPTH_COMPONENT24:n===1015?r=e.DEPTH_COMPONENT32F:n===1012&&(r=e.DEPTH_COMPONENT16),r}function k(e,t){return w(e)===!0||e.isFramebufferTexture&&e.minFilter!==1003&&e.minFilter!==1006?Math.log2(Math.max(t.width,t.height))+1:e.mipmaps!==void 0&&e.mipmaps.length>0?e.mipmaps.length:e.isCompressedTexture&&Array.isArray(e.image)?t.mipmaps.length:1}function A(e){let t=e.target;t.removeEventListener(`dispose`,A),N(t),t.isVideoTexture&&g.delete(t),t.isHTMLTexture&&v.delete(t)}function j(e){let t=e.target;t.removeEventListener(`dispose`,j),F(t)}function N(e){let t=l.get(e);if(t.__webglInit===void 0)return;let n=e.source,r=b.get(n);if(r){let i=r[t.__cacheKey];i.usedTimes--,i.usedTimes===0&&P(e),Object.keys(r).length===0&&b.delete(n)}l.remove(e)}function P(t){let n=l.get(t);e.deleteTexture(n.__webglTexture);let r=t.source,i=b.get(r);delete i[n.__cacheKey],f.memory.textures--}function F(t){let n=l.get(t);if(t.depthTexture&&(t.depthTexture.dispose(),l.remove(t.depthTexture)),t.isWebGLCubeRenderTarget)for(let t=0;t<6;t++){if(Array.isArray(n.__webglFramebuffer[t]))for(let r=0;r<n.__webglFramebuffer[t].length;r++)e.deleteFramebuffer(n.__webglFramebuffer[t][r]);else e.deleteFramebuffer(n.__webglFramebuffer[t]);n.__webglDepthbuffer&&e.deleteRenderbuffer(n.__webglDepthbuffer[t])}else{if(Array.isArray(n.__webglFramebuffer))for(let t=0;t<n.__webglFramebuffer.length;t++)e.deleteFramebuffer(n.__webglFramebuffer[t]);else e.deleteFramebuffer(n.__webglFramebuffer);if(n.__webglDepthbuffer&&e.deleteRenderbuffer(n.__webglDepthbuffer),n.__webglMultisampledFramebuffer&&e.deleteFramebuffer(n.__webglMultisampledFramebuffer),n.__webglColorRenderbuffer)for(let t=0;t<n.__webglColorRenderbuffer.length;t++)n.__webglColorRenderbuffer[t]&&e.deleteRenderbuffer(n.__webglColorRenderbuffer[t]);n.__webglDepthRenderbuffer&&e.deleteRenderbuffer(n.__webglDepthRenderbuffer)}let r=t.textures;for(let t=0,n=r.length;t<n;t++){let n=l.get(r[t]);n.__webglTexture&&(e.deleteTexture(n.__webglTexture),f.memory.textures--),l.remove(r[t])}l.remove(t)}let I=0;function L(){I=0}function R(){return I}function ee(e){I=e}function B(){let e=I;return e>=u.maxTextures&&V(`WebGLTextures: Trying to use `+(e+1)+` texture units while this GPU supports only `+u.maxTextures),I+=1,e}function te(e){let t=[];return t.push(e.wrapS),t.push(e.wrapT),t.push(e.wrapR||0),t.push(e.magFilter),t.push(e.minFilter),t.push(e.anisotropy),t.push(e.internalFormat),t.push(e.format),t.push(e.type),t.push(e.generateMipmaps),t.push(e.premultiplyAlpha),t.push(e.flipY),t.push(e.unpackAlignment),t.push(e.colorSpace),t.join()}function ne(t,n){let r=l.get(t);if(t.isVideoTexture&&Te(t),t.isRenderTargetTexture===!1&&t.isExternalTexture!==!0&&t.version>0&&r.__version!==t.version){let e=t.image;if(e===null)V(`WebGLRenderer: Texture marked for update but no image data found.`);else if(e.complete===!1)V(`WebGLRenderer: Texture marked for update but image is incomplete`);else{W(r,t,n);return}}else t.isExternalTexture&&(r.__webglTexture=t.sourceTexture?t.sourceTexture:null);c.bindTexture(e.TEXTURE_2D,r.__webglTexture,e.TEXTURE0+n)}function re(t,n){let r=l.get(t);if(t.isRenderTargetTexture===!1&&t.version>0&&r.__version!==t.version){W(r,t,n);return}else t.isExternalTexture&&(r.__webglTexture=t.sourceTexture?t.sourceTexture:null);c.bindTexture(e.TEXTURE_2D_ARRAY,r.__webglTexture,e.TEXTURE0+n)}function ie(t,n){let r=l.get(t);if(t.isRenderTargetTexture===!1&&t.version>0&&r.__version!==t.version){W(r,t,n);return}c.bindTexture(e.TEXTURE_3D,r.__webglTexture,e.TEXTURE0+n)}function ae(t,n){let r=l.get(t);if(t.isCubeDepthTexture!==!0&&t.version>0&&r.__version!==t.version){fe(r,t,n);return}c.bindTexture(e.TEXTURE_CUBE_MAP,r.__webglTexture,e.TEXTURE0+n)}let oe={[t]:e.REPEAT,[n]:e.CLAMP_TO_EDGE,[r]:e.MIRRORED_REPEAT},se={[i]:e.NEAREST,1004:e.NEAREST_MIPMAP_NEAREST,1005:e.NEAREST_MIPMAP_LINEAR,[a]:e.LINEAR,1007:e.LINEAR_MIPMAP_NEAREST,[o]:e.LINEAR_MIPMAP_LINEAR},U={512:e.NEVER,519:e.ALWAYS,513:e.LESS,515:e.LEQUAL,514:e.EQUAL,518:e.GEQUAL,516:e.GREATER,517:e.NOTEQUAL};function ce(t,n){if(n.type===1015&&s.has(`OES_texture_float_linear`)===!1&&(n.magFilter===1006||n.magFilter===1007||n.magFilter===1005||n.magFilter===1008||n.minFilter===1006||n.minFilter===1007||n.minFilter===1005||n.minFilter===1008)&&V(`WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device.`),e.texParameteri(t,e.TEXTURE_WRAP_S,oe[n.wrapS]),e.texParameteri(t,e.TEXTURE_WRAP_T,oe[n.wrapT]),(t===e.TEXTURE_3D||t===e.TEXTURE_2D_ARRAY)&&e.texParameteri(t,e.TEXTURE_WRAP_R,oe[n.wrapR]),e.texParameteri(t,e.TEXTURE_MAG_FILTER,se[n.magFilter]),e.texParameteri(t,e.TEXTURE_MIN_FILTER,se[n.minFilter]),n.compareFunction&&(e.texParameteri(t,e.TEXTURE_COMPARE_MODE,e.COMPARE_REF_TO_TEXTURE),e.texParameteri(t,e.TEXTURE_COMPARE_FUNC,U[n.compareFunction])),s.has(`EXT_texture_filter_anisotropic`)===!0){if(n.magFilter===1003||n.minFilter!==1005&&n.minFilter!==1008||n.type===1015&&s.has(`OES_texture_float_linear`)===!1)return;if(n.anisotropy>1||l.get(n).__currentAnisotropy){let r=s.get(`EXT_texture_filter_anisotropic`);e.texParameterf(t,r.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(n.anisotropy,u.getMaxAnisotropy())),l.get(n).__currentAnisotropy=n.anisotropy}}}function le(t,n){let r=!1;t.__webglInit===void 0&&(t.__webglInit=!0,n.addEventListener(`dispose`,A));let i=n.source,a=b.get(i);a===void 0&&(a={},b.set(i,a));let o=te(n);if(o!==t.__cacheKey){a[o]===void 0&&(a[o]={texture:e.createTexture(),usedTimes:0},f.memory.textures++,r=!0),a[o].usedTimes++;let i=a[t.__cacheKey];i!==void 0&&(a[t.__cacheKey].usedTimes--,i.usedTimes===0&&P(n)),t.__cacheKey=o,t.__webglTexture=a[o].texture}return r}function ue(e,t,n){return Math.floor(Math.floor(e/n)/t)}function de(t,n,r,i){let a=t.updateRanges;if(a.length===0)c.texSubImage2D(e.TEXTURE_2D,0,0,0,n.width,n.height,r,i,n.data);else{a.sort((e,t)=>e.start-t.start);let o=0;for(let e=1;e<a.length;e++){let t=a[o],r=a[e],i=t.start+t.count,s=ue(r.start,n.width,4),c=ue(t.start,n.width,4);r.start<=i+1&&s===c&&ue(r.start+r.count-1,n.width,4)===s?t.count=Math.max(t.count,r.start+r.count-t.start):(++o,a[o]=r)}a.length=o+1;let s=c.getParameter(e.UNPACK_ROW_LENGTH),l=c.getParameter(e.UNPACK_SKIP_PIXELS),u=c.getParameter(e.UNPACK_SKIP_ROWS);c.pixelStorei(e.UNPACK_ROW_LENGTH,n.width);for(let t=0,o=a.length;t<o;t++){let o=a[t],s=Math.floor(o.start/4),l=Math.ceil(o.count/4),u=s%n.width,d=Math.floor(s/n.width),f=l;c.pixelStorei(e.UNPACK_SKIP_PIXELS,u),c.pixelStorei(e.UNPACK_SKIP_ROWS,d),c.texSubImage2D(e.TEXTURE_2D,0,u,d,f,1,r,i,n.data)}t.clearUpdateRanges(),c.pixelStorei(e.UNPACK_ROW_LENGTH,s),c.pixelStorei(e.UNPACK_SKIP_PIXELS,l),c.pixelStorei(e.UNPACK_SKIP_ROWS,u)}}function W(t,n,r){let i=e.TEXTURE_2D;(n.isDataArrayTexture||n.isCompressedArrayTexture)&&(i=e.TEXTURE_2D_ARRAY),n.isData3DTexture&&(i=e.TEXTURE_3D);let a=le(t,n),o=n.source;c.bindTexture(i,t.__webglTexture,e.TEXTURE0+r);let s=l.get(o);if(o.version!==s.__version||a===!0){if(c.activeTexture(e.TEXTURE0+r),!(typeof ImageBitmap<`u`&&n.image instanceof ImageBitmap)){let t=Re.getPrimaries(Re.workingColorSpace),r=n.colorSpace===``?null:Re.getPrimaries(n.colorSpace),i=n.colorSpace===``||t===r?e.NONE:e.BROWSER_DEFAULT_WEBGL;c.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,n.flipY),c.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,n.premultiplyAlpha),c.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,i)}c.pixelStorei(e.UNPACK_ALIGNMENT,n.unpackAlignment);let t=C(n.image,!1,u.maxTextureSize);t=Ee(n,t);let l=d.convert(n.format,n.colorSpace),f=d.convert(n.type),p=D(n.internalFormat,l,f,n.normalized,n.colorSpace,n.isVideoTexture);ce(i,n);let m,h=n.mipmaps,g=n.isVideoTexture!==!0,y=s.__version===void 0||a===!0,b=o.dataReady,x=k(n,t);if(n.isDepthTexture)p=O(n.format===_,n.type),y&&(g?c.texStorage2D(e.TEXTURE_2D,1,p,t.width,t.height):c.texImage2D(e.TEXTURE_2D,0,p,t.width,t.height,0,l,f,null));else if(n.isDataTexture)if(h.length>0){g&&y&&c.texStorage2D(e.TEXTURE_2D,x,p,h[0].width,h[0].height);for(let t=0,n=h.length;t<n;t++)m=h[t],g?b&&c.texSubImage2D(e.TEXTURE_2D,t,0,0,m.width,m.height,l,f,m.data):c.texImage2D(e.TEXTURE_2D,t,p,m.width,m.height,0,l,f,m.data);n.generateMipmaps=!1}else g?(y&&c.texStorage2D(e.TEXTURE_2D,x,p,t.width,t.height),b&&de(n,t,l,f)):c.texImage2D(e.TEXTURE_2D,0,p,t.width,t.height,0,l,f,t.data);else if(n.isCompressedTexture)if(n.isCompressedArrayTexture){g&&y&&c.texStorage3D(e.TEXTURE_2D_ARRAY,x,p,h[0].width,h[0].height,t.depth);for(let r=0,i=h.length;r<i;r++)if(m=h[r],n.format!==1023)if(l!==null)if(g){if(b)if(n.layerUpdates.size>0){let t=gs(m.width,m.height,n.format,n.type);for(let i of n.layerUpdates){let n=m.data.subarray(i*t/m.data.BYTES_PER_ELEMENT,(i+1)*t/m.data.BYTES_PER_ELEMENT);c.compressedTexSubImage3D(e.TEXTURE_2D_ARRAY,r,0,0,i,m.width,m.height,1,l,n)}}else c.compressedTexSubImage3D(e.TEXTURE_2D_ARRAY,r,0,0,0,m.width,m.height,t.depth,l,m.data)}else c.compressedTexImage3D(e.TEXTURE_2D_ARRAY,r,p,m.width,m.height,t.depth,0,m.data,0,0);else V(`WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()`);else g?b&&c.texSubImage3D(e.TEXTURE_2D_ARRAY,r,0,0,0,m.width,m.height,t.depth,l,f,m.data):c.texImage3D(e.TEXTURE_2D_ARRAY,r,p,m.width,m.height,t.depth,0,l,f,m.data);n.layerUpdates.size>0&&n.clearLayerUpdates()}else{g&&y&&c.texStorage2D(e.TEXTURE_2D,x,p,h[0].width,h[0].height);for(let t=0,r=h.length;t<r;t++)m=h[t],n.format===1023?g?b&&c.texSubImage2D(e.TEXTURE_2D,t,0,0,m.width,m.height,l,f,m.data):c.texImage2D(e.TEXTURE_2D,t,p,m.width,m.height,0,l,f,m.data):l===null?V(`WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()`):g?b&&c.compressedTexSubImage2D(e.TEXTURE_2D,t,0,0,m.width,m.height,l,m.data):c.compressedTexImage2D(e.TEXTURE_2D,t,p,m.width,m.height,0,m.data)}else if(n.isDataArrayTexture)if(g){if(y&&c.texStorage3D(e.TEXTURE_2D_ARRAY,x,p,t.width,t.height,t.depth),b)if(n.layerUpdates.size>0){let r=gs(t.width,t.height,n.format,n.type);for(let i of n.layerUpdates){let n=t.data.subarray(i*r/t.data.BYTES_PER_ELEMENT,(i+1)*r/t.data.BYTES_PER_ELEMENT);c.texSubImage3D(e.TEXTURE_2D_ARRAY,0,0,0,i,t.width,t.height,1,l,f,n)}n.clearLayerUpdates()}else c.texSubImage3D(e.TEXTURE_2D_ARRAY,0,0,0,0,t.width,t.height,t.depth,l,f,t.data)}else c.texImage3D(e.TEXTURE_2D_ARRAY,0,p,t.width,t.height,t.depth,0,l,f,t.data);else if(n.isData3DTexture)g?(y&&c.texStorage3D(e.TEXTURE_3D,x,p,t.width,t.height,t.depth),b&&c.texSubImage3D(e.TEXTURE_3D,0,0,0,0,t.width,t.height,t.depth,l,f,t.data)):c.texImage3D(e.TEXTURE_3D,0,p,t.width,t.height,t.depth,0,l,f,t.data);else if(n.isFramebufferTexture){if(y)if(g)c.texStorage2D(e.TEXTURE_2D,x,p,t.width,t.height);else{let n=t.width,r=t.height;for(let t=0;t<x;t++)c.texImage2D(e.TEXTURE_2D,t,p,n,r,0,l,f,null),n>>=1,r>>=1}}else if(n.isHTMLTexture){if(`texElementImage2D`in e){let r=e.canvas;if(r.hasAttribute(`layoutsubtree`)||r.setAttribute(`layoutsubtree`,`true`),t.parentNode!==r){r.appendChild(t),v.add(n),r.onpaint=e=>{let t=e.changedElements;for(let e of v)t.includes(e.image)&&(e.needsUpdate=!0)},r.requestPaint();return}if(e.texElementImage2D.length===3)e.texElementImage2D(e.TEXTURE_2D,e.RGBA8,t);else{let n=e.RGBA,r=e.RGBA,i=e.UNSIGNED_BYTE;e.texElementImage2D(e.TEXTURE_2D,0,n,r,i,t)}e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE)}}else if(h.length>0){if(g&&y){let t=De(h[0]);c.texStorage2D(e.TEXTURE_2D,x,p,t.width,t.height)}for(let t=0,n=h.length;t<n;t++)m=h[t],g?b&&c.texSubImage2D(e.TEXTURE_2D,t,0,0,l,f,m):c.texImage2D(e.TEXTURE_2D,t,p,l,f,m);n.generateMipmaps=!1}else if(g){if(y){let n=De(t);c.texStorage2D(e.TEXTURE_2D,x,p,n.width,n.height)}b&&c.texSubImage2D(e.TEXTURE_2D,0,0,0,l,f,t)}else c.texImage2D(e.TEXTURE_2D,0,p,l,f,t);w(n)&&T(i),s.__version=o.version,n.onUpdate&&n.onUpdate(n)}t.__version=n.version}function fe(t,n,r){if(n.image.length!==6)return;let i=le(t,n),a=n.source;c.bindTexture(e.TEXTURE_CUBE_MAP,t.__webglTexture,e.TEXTURE0+r);let o=l.get(a);if(a.version!==o.__version||i===!0){c.activeTexture(e.TEXTURE0+r);let t=Re.getPrimaries(Re.workingColorSpace),s=n.colorSpace===``?null:Re.getPrimaries(n.colorSpace),l=n.colorSpace===``||t===s?e.NONE:e.BROWSER_DEFAULT_WEBGL;c.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,n.flipY),c.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,n.premultiplyAlpha),c.pixelStorei(e.UNPACK_ALIGNMENT,n.unpackAlignment),c.pixelStorei(e.UNPACK_COLORSPACE_CONVERSION_WEBGL,l);let f=n.isCompressedTexture||n.image[0].isCompressedTexture,p=n.image[0]&&n.image[0].isDataTexture,m=[];for(let e=0;e<6;e++)!f&&!p?m[e]=C(n.image[e],!0,u.maxCubemapSize):m[e]=p?n.image[e].image:n.image[e],m[e]=Ee(n,m[e]);let h=m[0],g=d.convert(n.format,n.colorSpace),_=d.convert(n.type),v=D(n.internalFormat,g,_,n.normalized,n.colorSpace),y=n.isVideoTexture!==!0,b=o.__version===void 0||i===!0,x=a.dataReady,S=k(n,h);ce(e.TEXTURE_CUBE_MAP,n);let E;if(f){y&&b&&c.texStorage2D(e.TEXTURE_CUBE_MAP,S,v,h.width,h.height);for(let t=0;t<6;t++){E=m[t].mipmaps;for(let r=0;r<E.length;r++){let i=E[r];n.format===1023?y?x&&c.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,0,0,i.width,i.height,g,_,i.data):c.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,v,i.width,i.height,0,g,_,i.data):g===null?V(`WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()`):y?x&&c.compressedTexSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,0,0,i.width,i.height,g,i.data):c.compressedTexImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,r,v,i.width,i.height,0,i.data)}}}else{if(E=n.mipmaps,y&&b){E.length>0&&S++;let t=De(m[0]);c.texStorage2D(e.TEXTURE_CUBE_MAP,S,v,t.width,t.height)}for(let t=0;t<6;t++)if(p){y?x&&c.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,0,0,m[t].width,m[t].height,g,_,m[t].data):c.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,v,m[t].width,m[t].height,0,g,_,m[t].data);for(let n=0;n<E.length;n++){let r=E[n].image[t].image;y?x&&c.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,n+1,0,0,r.width,r.height,g,_,r.data):c.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,n+1,v,r.width,r.height,0,g,_,r.data)}}else{y?x&&c.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,0,0,g,_,m[t]):c.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,0,v,g,_,m[t]);for(let n=0;n<E.length;n++){let r=E[n];y?x&&c.texSubImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,n+1,0,0,g,_,r.image[t]):c.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+t,n+1,v,g,_,r.image[t])}}}w(n)&&T(e.TEXTURE_CUBE_MAP),o.__version=a.version,n.onUpdate&&n.onUpdate(n)}t.__version=n.version}function pe(t,n,r,i,a,o){let s=d.convert(r.format,r.colorSpace),u=d.convert(r.type),f=D(r.internalFormat,s,u,r.normalized,r.colorSpace),m=l.get(n),h=l.get(r);if(h.__renderTarget=n,!m.__hasExternalTextures){let t=Math.max(1,n.width>>o),r=Math.max(1,n.height>>o);a===e.TEXTURE_3D||a===e.TEXTURE_2D_ARRAY?c.texImage3D(a,o,f,t,r,n.depth,0,s,u,null):c.texImage2D(a,o,f,t,r,0,s,u,null)}c.bindFramebuffer(e.FRAMEBUFFER,t),we(n)?p.framebufferTexture2DMultisampleEXT(e.FRAMEBUFFER,i,a,h.__webglTexture,0,Ce(n)):(a===e.TEXTURE_2D||a>=e.TEXTURE_CUBE_MAP_POSITIVE_X&&a<=e.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&e.framebufferTexture2D(e.FRAMEBUFFER,i,a,h.__webglTexture,o),c.bindFramebuffer(e.FRAMEBUFFER,null)}function me(t,n,r){if(e.bindRenderbuffer(e.RENDERBUFFER,t),n.depthBuffer){let i=n.depthTexture,a=i&&i.isDepthTexture?i.type:null,o=O(n.stencilBuffer,a),s=n.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT;we(n)?p.renderbufferStorageMultisampleEXT(e.RENDERBUFFER,Ce(n),o,n.width,n.height):r?e.renderbufferStorageMultisample(e.RENDERBUFFER,Ce(n),o,n.width,n.height):e.renderbufferStorage(e.RENDERBUFFER,o,n.width,n.height),e.framebufferRenderbuffer(e.FRAMEBUFFER,s,e.RENDERBUFFER,t)}else{let t=n.textures;for(let i=0;i<t.length;i++){let a=t[i],o=d.convert(a.format,a.colorSpace),s=d.convert(a.type),c=D(a.internalFormat,o,s,a.normalized,a.colorSpace);we(n)?p.renderbufferStorageMultisampleEXT(e.RENDERBUFFER,Ce(n),c,n.width,n.height):r?e.renderbufferStorageMultisample(e.RENDERBUFFER,Ce(n),c,n.width,n.height):e.renderbufferStorage(e.RENDERBUFFER,c,n.width,n.height)}}e.bindRenderbuffer(e.RENDERBUFFER,null)}function he(t,n,r){let i=n.isWebGLCubeRenderTarget===!0;if(c.bindFramebuffer(e.FRAMEBUFFER,t),!(n.depthTexture&&n.depthTexture.isDepthTexture))throw Error(`THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.`);let a=l.get(n.depthTexture);if(a.__renderTarget=n,(!a.__webglTexture||n.depthTexture.image.width!==n.width||n.depthTexture.image.height!==n.height)&&(n.depthTexture.image.width=n.width,n.depthTexture.image.height=n.height,n.depthTexture.needsUpdate=!0),i){if(a.__webglInit===void 0&&(a.__webglInit=!0,n.depthTexture.addEventListener(`dispose`,A)),a.__webglTexture===void 0){a.__webglTexture=e.createTexture(),c.bindTexture(e.TEXTURE_CUBE_MAP,a.__webglTexture),ce(e.TEXTURE_CUBE_MAP,n.depthTexture);let t=d.convert(n.depthTexture.format),r=d.convert(n.depthTexture.type),i;n.depthTexture.format===1026?i=e.DEPTH_COMPONENT24:n.depthTexture.format===1027&&(i=e.DEPTH24_STENCIL8);for(let a=0;a<6;a++)e.texImage2D(e.TEXTURE_CUBE_MAP_POSITIVE_X+a,0,i,n.width,n.height,0,t,r,null)}}else ne(n.depthTexture,0);let o=a.__webglTexture,s=Ce(n),u=i?e.TEXTURE_CUBE_MAP_POSITIVE_X+r:e.TEXTURE_2D,f=n.depthTexture.format===1027?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT;if(n.depthTexture.format===1026)we(n)?p.framebufferTexture2DMultisampleEXT(e.FRAMEBUFFER,f,u,o,0,s):e.framebufferTexture2D(e.FRAMEBUFFER,f,u,o,0);else if(n.depthTexture.format===1027)we(n)?p.framebufferTexture2DMultisampleEXT(e.FRAMEBUFFER,f,u,o,0,s):e.framebufferTexture2D(e.FRAMEBUFFER,f,u,o,0);else throw Error(`THREE.WebGLTextures: Unknown depthTexture format.`)}function ge(t){let n=l.get(t),r=t.isWebGLCubeRenderTarget===!0;if(n.__boundDepthTexture!==t.depthTexture){let e=t.depthTexture;if(n.__depthDisposeCallback&&n.__depthDisposeCallback(),e){let t=()=>{delete n.__boundDepthTexture,delete n.__depthDisposeCallback,e.removeEventListener(`dispose`,t)};e.addEventListener(`dispose`,t),n.__depthDisposeCallback=t}n.__boundDepthTexture=e}if(t.depthTexture&&!n.__autoAllocateDepthBuffer)if(r)for(let e=0;e<6;e++)he(n.__webglFramebuffer[e],t,e);else{let e=t.texture.mipmaps;e&&e.length>0?he(n.__webglFramebuffer[0],t,0):he(n.__webglFramebuffer,t,0)}else if(r){n.__webglDepthbuffer=[];for(let r=0;r<6;r++)if(c.bindFramebuffer(e.FRAMEBUFFER,n.__webglFramebuffer[r]),n.__webglDepthbuffer[r]===void 0)n.__webglDepthbuffer[r]=e.createRenderbuffer(),me(n.__webglDepthbuffer[r],t,!1);else{let i=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT,a=n.__webglDepthbuffer[r];e.bindRenderbuffer(e.RENDERBUFFER,a),e.framebufferRenderbuffer(e.FRAMEBUFFER,i,e.RENDERBUFFER,a)}}else{let r=t.texture.mipmaps;if(r&&r.length>0?c.bindFramebuffer(e.FRAMEBUFFER,n.__webglFramebuffer[0]):c.bindFramebuffer(e.FRAMEBUFFER,n.__webglFramebuffer),n.__webglDepthbuffer===void 0)n.__webglDepthbuffer=e.createRenderbuffer(),me(n.__webglDepthbuffer,t,!1);else{let r=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT,i=n.__webglDepthbuffer;e.bindRenderbuffer(e.RENDERBUFFER,i),e.framebufferRenderbuffer(e.FRAMEBUFFER,r,e.RENDERBUFFER,i)}}c.bindFramebuffer(e.FRAMEBUFFER,null)}function _e(t,n,r){let i=l.get(t);n!==void 0&&pe(i.__webglFramebuffer,t,t.texture,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,0),r!==void 0&&ge(t)}function ve(t){let n=t.texture,r=l.get(t),i=l.get(n);t.addEventListener(`dispose`,j);let a=t.textures,o=t.isWebGLCubeRenderTarget===!0,s=a.length>1;if(s||(i.__webglTexture===void 0&&(i.__webglTexture=e.createTexture()),i.__version=n.version,f.memory.textures++),o){r.__webglFramebuffer=[];for(let t=0;t<6;t++)if(n.mipmaps&&n.mipmaps.length>0){r.__webglFramebuffer[t]=[];for(let i=0;i<n.mipmaps.length;i++)r.__webglFramebuffer[t][i]=e.createFramebuffer()}else r.__webglFramebuffer[t]=e.createFramebuffer()}else{if(n.mipmaps&&n.mipmaps.length>0){r.__webglFramebuffer=[];for(let t=0;t<n.mipmaps.length;t++)r.__webglFramebuffer[t]=e.createFramebuffer()}else r.__webglFramebuffer=e.createFramebuffer();if(s)for(let t=0,n=a.length;t<n;t++){let n=l.get(a[t]);n.__webglTexture===void 0&&(n.__webglTexture=e.createTexture(),f.memory.textures++)}if(t.samples>0&&we(t)===!1){r.__webglMultisampledFramebuffer=e.createFramebuffer(),r.__webglColorRenderbuffer=[],c.bindFramebuffer(e.FRAMEBUFFER,r.__webglMultisampledFramebuffer);for(let n=0;n<a.length;n++){let i=a[n];r.__webglColorRenderbuffer[n]=e.createRenderbuffer(),e.bindRenderbuffer(e.RENDERBUFFER,r.__webglColorRenderbuffer[n]);let o=d.convert(i.format,i.colorSpace),s=d.convert(i.type),c=D(i.internalFormat,o,s,i.normalized,i.colorSpace,t.isXRRenderTarget===!0),l=Ce(t);e.renderbufferStorageMultisample(e.RENDERBUFFER,l,c,t.width,t.height),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0+n,e.RENDERBUFFER,r.__webglColorRenderbuffer[n])}e.bindRenderbuffer(e.RENDERBUFFER,null),t.depthBuffer&&(r.__webglDepthRenderbuffer=e.createRenderbuffer(),me(r.__webglDepthRenderbuffer,t,!0)),c.bindFramebuffer(e.FRAMEBUFFER,null)}}if(o){c.bindTexture(e.TEXTURE_CUBE_MAP,i.__webglTexture),ce(e.TEXTURE_CUBE_MAP,n);for(let i=0;i<6;i++)if(n.mipmaps&&n.mipmaps.length>0)for(let a=0;a<n.mipmaps.length;a++)pe(r.__webglFramebuffer[i][a],t,n,e.COLOR_ATTACHMENT0,e.TEXTURE_CUBE_MAP_POSITIVE_X+i,a);else pe(r.__webglFramebuffer[i],t,n,e.COLOR_ATTACHMENT0,e.TEXTURE_CUBE_MAP_POSITIVE_X+i,0);w(n)&&T(e.TEXTURE_CUBE_MAP),c.unbindTexture()}else if(s){for(let n=0,i=a.length;n<i;n++){let i=a[n],o=l.get(i),s=e.TEXTURE_2D;(t.isWebGL3DRenderTarget||t.isWebGLArrayRenderTarget)&&(s=t.isWebGL3DRenderTarget?e.TEXTURE_3D:e.TEXTURE_2D_ARRAY),c.bindTexture(s,o.__webglTexture),ce(s,i),pe(r.__webglFramebuffer,t,i,e.COLOR_ATTACHMENT0+n,s,0),w(i)&&T(s)}c.unbindTexture()}else{let a=e.TEXTURE_2D;if((t.isWebGL3DRenderTarget||t.isWebGLArrayRenderTarget)&&(a=t.isWebGL3DRenderTarget?e.TEXTURE_3D:e.TEXTURE_2D_ARRAY),c.bindTexture(a,i.__webglTexture),ce(a,n),n.mipmaps&&n.mipmaps.length>0)for(let i=0;i<n.mipmaps.length;i++)pe(r.__webglFramebuffer[i],t,n,e.COLOR_ATTACHMENT0,a,i);else pe(r.__webglFramebuffer,t,n,e.COLOR_ATTACHMENT0,a,0);w(n)&&T(a),c.unbindTexture()}t.depthBuffer&&ge(t)}function ye(e){let t=e.textures;for(let n=0,r=t.length;n<r;n++){let r=t[n];if(w(r)){let t=E(e),n=l.get(r).__webglTexture;c.bindTexture(t,n),T(t),c.unbindTexture()}}}let be=[],xe=[];function Se(t){if(t.samples>0){if(we(t)===!1){let n=t.textures,r=t.width,i=t.height,a=e.COLOR_BUFFER_BIT,o=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT,s=l.get(t),u=n.length>1;if(u)for(let t=0;t<n.length;t++)c.bindFramebuffer(e.FRAMEBUFFER,s.__webglMultisampledFramebuffer),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.RENDERBUFFER,null),c.bindFramebuffer(e.FRAMEBUFFER,s.__webglFramebuffer),e.framebufferTexture2D(e.DRAW_FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.TEXTURE_2D,null,0);c.bindFramebuffer(e.READ_FRAMEBUFFER,s.__webglMultisampledFramebuffer);let d=t.texture.mipmaps;d&&d.length>0?c.bindFramebuffer(e.DRAW_FRAMEBUFFER,s.__webglFramebuffer[0]):c.bindFramebuffer(e.DRAW_FRAMEBUFFER,s.__webglFramebuffer);for(let c=0;c<n.length;c++){if(t.resolveDepthBuffer&&(t.depthBuffer&&(a|=e.DEPTH_BUFFER_BIT),t.stencilBuffer&&t.resolveStencilBuffer&&(a|=e.STENCIL_BUFFER_BIT)),u){e.framebufferRenderbuffer(e.READ_FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.RENDERBUFFER,s.__webglColorRenderbuffer[c]);let t=l.get(n[c]).__webglTexture;e.framebufferTexture2D(e.DRAW_FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,t,0)}e.blitFramebuffer(0,0,r,i,0,0,r,i,a,e.NEAREST),m===!0&&(be.length=0,xe.length=0,be.push(e.COLOR_ATTACHMENT0+c),t.depthBuffer&&t.storeMultisampledDepthBuffer===!1&&(be.push(o),xe.push(o),e.invalidateFramebuffer(e.DRAW_FRAMEBUFFER,xe)),e.invalidateFramebuffer(e.READ_FRAMEBUFFER,be))}if(c.bindFramebuffer(e.READ_FRAMEBUFFER,null),c.bindFramebuffer(e.DRAW_FRAMEBUFFER,null),u)for(let t=0;t<n.length;t++){c.bindFramebuffer(e.FRAMEBUFFER,s.__webglMultisampledFramebuffer),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.RENDERBUFFER,s.__webglColorRenderbuffer[t]);let r=l.get(n[t]).__webglTexture;c.bindFramebuffer(e.FRAMEBUFFER,s.__webglFramebuffer),e.framebufferTexture2D(e.DRAW_FRAMEBUFFER,e.COLOR_ATTACHMENT0+t,e.TEXTURE_2D,r,0)}c.bindFramebuffer(e.DRAW_FRAMEBUFFER,s.__webglMultisampledFramebuffer)}else if(t.depthBuffer&&t.storeMultisampledDepthBuffer===!1&&m){let n=t.stencilBuffer?e.DEPTH_STENCIL_ATTACHMENT:e.DEPTH_ATTACHMENT;e.invalidateFramebuffer(e.DRAW_FRAMEBUFFER,[n])}}}function Ce(e){return Math.min(u.maxSamples,e.samples)}function we(e){let t=l.get(e);return e.samples>0&&s.has(`WEBGL_multisampled_render_to_texture`)===!0&&t.__useRenderToTexture!==!1}function Te(e){let t=f.render.frame;g.get(e)!==t&&(g.set(e,t),e.update())}function Ee(e,t){let n=e.colorSpace,r=e.format,i=e.type;return e.isCompressedTexture===!0||e.isVideoTexture===!0||n!==`srgb-linear`&&n!==``&&(Re.getTransfer(n)===`srgb`?(r!==1023||i!==1009)&&V(`WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType.`):H(`WebGLTextures: Unsupported texture color space:`,n)),t}function De(e){return typeof HTMLImageElement<`u`&&e instanceof HTMLImageElement?(h.width=e.naturalWidth||e.width,h.height=e.naturalHeight||e.height):typeof VideoFrame<`u`&&e instanceof VideoFrame?(h.width=e.displayWidth,h.height=e.displayHeight):(h.width=e.width,h.height=e.height),h}this.allocateTextureUnit=B,this.resetTextureUnits=L,this.getTextureUnits=R,this.setTextureUnits=ee,this.setTexture2D=ne,this.setTexture2DArray=re,this.setTexture3D=ie,this.setTextureCube=ae,this.rebindTextures=_e,this.setupRenderTarget=ve,this.updateRenderTargetMipmap=ye,this.updateMultisampleRenderTarget=Se,this.setupDepthRenderbuffer=ge,this.setupFrameBufferTexture=pe,this.useMultisampledRTT=we,this.isReversedDepthBuffer=function(){return c.buffers.depth.getReversed()}}function Cu(e,t){function n(n,r=``){let i,a=Re.getTransfer(r);if(n===1009)return e.UNSIGNED_BYTE;if(n===1017)return e.UNSIGNED_SHORT_4_4_4_4;if(n===1018)return e.UNSIGNED_SHORT_5_5_5_1;if(n===35902)return e.UNSIGNED_INT_5_9_9_9_REV;if(n===35899)return e.UNSIGNED_INT_10F_11F_11F_REV;if(n===1010)return e.BYTE;if(n===1011)return e.SHORT;if(n===1012)return e.UNSIGNED_SHORT;if(n===1013)return e.INT;if(n===1014)return e.UNSIGNED_INT;if(n===1015)return e.FLOAT;if(n===1016)return e.HALF_FLOAT;if(n===1021)return e.ALPHA;if(n===1022)return e.RGB;if(n===1023)return e.RGBA;if(n===1026)return e.DEPTH_COMPONENT;if(n===1027)return e.DEPTH_STENCIL;if(n===1028)return e.RED;if(n===1029)return e.RED_INTEGER;if(n===1030)return e.RG;if(n===1031)return e.RG_INTEGER;if(n===1033)return e.RGBA_INTEGER;if(n===33776||n===33777||n===33778||n===33779)if(a===`srgb`)if(i=t.get(`WEBGL_compressed_texture_s3tc_srgb`),i!==null){if(n===33776)return i.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(n===33777)return i.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(n===33778)return i.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(n===33779)return i.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(i=t.get(`WEBGL_compressed_texture_s3tc`),i!==null){if(n===33776)return i.COMPRESSED_RGB_S3TC_DXT1_EXT;if(n===33777)return i.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(n===33778)return i.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(n===33779)return i.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(n===35840||n===35841||n===35842||n===35843)if(i=t.get(`WEBGL_compressed_texture_pvrtc`),i!==null){if(n===35840)return i.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(n===35841)return i.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(n===35842)return i.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(n===35843)return i.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(n===36196||n===37492||n===37496||n===37488||n===37489||n===37490||n===37491)if(i=t.get(`WEBGL_compressed_texture_etc`),i!==null){if(n===36196||n===37492)return a===`srgb`?i.COMPRESSED_SRGB8_ETC2:i.COMPRESSED_RGB8_ETC2;if(n===37496)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:i.COMPRESSED_RGBA8_ETC2_EAC;if(n===37488)return i.COMPRESSED_R11_EAC;if(n===37489)return i.COMPRESSED_SIGNED_R11_EAC;if(n===37490)return i.COMPRESSED_RG11_EAC;if(n===37491)return i.COMPRESSED_SIGNED_RG11_EAC}else return null;if(n===37808||n===37809||n===37810||n===37811||n===37812||n===37813||n===37814||n===37815||n===37816||n===37817||n===37818||n===37819||n===37820||n===37821)if(i=t.get(`WEBGL_compressed_texture_astc`),i!==null){if(n===37808)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:i.COMPRESSED_RGBA_ASTC_4x4_KHR;if(n===37809)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:i.COMPRESSED_RGBA_ASTC_5x4_KHR;if(n===37810)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:i.COMPRESSED_RGBA_ASTC_5x5_KHR;if(n===37811)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:i.COMPRESSED_RGBA_ASTC_6x5_KHR;if(n===37812)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:i.COMPRESSED_RGBA_ASTC_6x6_KHR;if(n===37813)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:i.COMPRESSED_RGBA_ASTC_8x5_KHR;if(n===37814)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:i.COMPRESSED_RGBA_ASTC_8x6_KHR;if(n===37815)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:i.COMPRESSED_RGBA_ASTC_8x8_KHR;if(n===37816)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:i.COMPRESSED_RGBA_ASTC_10x5_KHR;if(n===37817)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:i.COMPRESSED_RGBA_ASTC_10x6_KHR;if(n===37818)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:i.COMPRESSED_RGBA_ASTC_10x8_KHR;if(n===37819)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:i.COMPRESSED_RGBA_ASTC_10x10_KHR;if(n===37820)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:i.COMPRESSED_RGBA_ASTC_12x10_KHR;if(n===37821)return a===`srgb`?i.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:i.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(n===36492||n===36494||n===36495)if(i=t.get(`EXT_texture_compression_bptc`),i!==null){if(n===36492)return a===`srgb`?i.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:i.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(n===36494)return i.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(n===36495)return i.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(n===36283||n===36284||n===36285||n===36286)if(i=t.get(`EXT_texture_compression_rgtc`),i!==null){if(n===36283)return i.COMPRESSED_RED_RGTC1_EXT;if(n===36284)return i.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(n===36285)return i.COMPRESSED_RED_GREEN_RGTC2_EXT;if(n===36286)return i.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return n===1020?e.UNSIGNED_INT_24_8:e[n]===void 0?null:e[n]}return{convert:n}}var wu=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,Tu=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,Eu=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let n=new li(e.texture);(e.depthNear!==t.depthNear||e.depthFar!==t.depthFar)&&(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=n}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,n=new Ya({vertexShader:wu,fragmentShader:Tu,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new xr(new Ia(20,20),n)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},Du=class extends se{constructor(e,t){super();let n=this,r=null,i=1,a=null,o=`local-floor`,c=1,u=null,d=null,f=null,p=null,v=null,y=null,b=typeof XRWebGLBinding<`u`,x=new Eu,S={},C=t.getContextAttributes(),w=null,T=null,E=[],D=[],O=new K,k=null,A=null,j=new Uo;j.viewport=new Ye;let M=new Uo;M.viewport=new Ye;let N=[j,M],P=new $o,F=null,I=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(e){let t=E[e];return t===void 0&&(t=new At,E[e]=t),t.getTargetRaySpace()},this.getControllerGrip=function(e){let t=E[e];return t===void 0&&(t=new At,E[e]=t),t.getGripSpace()},this.getHand=function(e){let t=E[e];return t===void 0&&(t=new At,E[e]=t),t.getHandSpace()};function L(e){let t=D.indexOf(e.inputSource);if(t===-1)return;let n=E[t];n!==void 0&&(n.update(e.inputSource,e.frame,u||a),n.dispatchEvent({type:e.type,data:e.inputSource}))}function R(){r.removeEventListener(`select`,L),r.removeEventListener(`selectstart`,L),r.removeEventListener(`selectend`,L),r.removeEventListener(`squeeze`,L),r.removeEventListener(`squeezestart`,L),r.removeEventListener(`squeezeend`,L),r.removeEventListener(`end`,R),r.removeEventListener(`inputsourceschange`,ee);for(let e=0;e<E.length;e++){let t=D[e];t!==null&&(D[e]=null,E[e].disconnect(t))}F=null,I=null,x.reset();for(let e in S)delete S[e];if(e.setRenderTarget(w),v=null,p=null,f=null,r=null,T=null,ae.stop(),n.isPresenting=!1,e.setPixelRatio(k),e.setSize(O.width,O.height,!1),A!==null){let e=A.camera;e.fov=A.fov,e.zoom=A.zoom,e.updateProjectionMatrix(),A=null}n.dispatchEvent({type:`sessionend`})}this.setFramebufferScaleFactor=function(e){i=e,n.isPresenting===!0&&V(`WebXRManager: Cannot change framebuffer scale while presenting.`)},this.setReferenceSpaceType=function(e){o=e,n.isPresenting===!0&&V(`WebXRManager: Cannot change reference space type while presenting.`)},this.getReferenceSpace=function(){return u||a},this.setReferenceSpace=function(e){u=e},this.getBaseLayer=function(){return p===null?v:p},this.getBinding=function(){return f===null&&b&&(f=new XRWebGLBinding(r,t)),f},this.getFrame=function(){return y},this.getSession=function(){return r},this.setSession=async function(d){if(r=d,r!==null){if(w=e.getRenderTarget(),r.addEventListener(`select`,L),r.addEventListener(`selectstart`,L),r.addEventListener(`selectend`,L),r.addEventListener(`squeeze`,L),r.addEventListener(`squeezestart`,L),r.addEventListener(`squeezeend`,L),r.addEventListener(`end`,R),r.addEventListener(`inputsourceschange`,ee),C.xrCompatible!==!0&&await t.makeXRCompatible(),k=e.getPixelRatio(),e.getSize(O),b&&`createProjectionLayer`in XRWebGLBinding.prototype){let n=null,a=null,o=null;C.depth&&(o=C.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,n=C.stencil?_:g,a=C.stencil?m:l);let c={colorFormat:t.RGBA8,depthFormat:o,scaleFactor:i};f=this.getBinding(),p=f.createProjectionLayer(c),r.updateRenderState({layers:[p]}),e.setPixelRatio(1),e.setSize(p.textureWidth,p.textureHeight,!1),T=new Ze(p.textureWidth,p.textureHeight,{format:h,type:s,depthTexture:new si(p.textureWidth,p.textureHeight,a,void 0,void 0,void 0,void 0,void 0,void 0,n),stencilBuffer:C.stencil,colorSpace:e.outputColorSpace,samples:C.antialias?4:0,resolveDepthBuffer:p.ignoreDepthValues===!1,resolveStencilBuffer:p.ignoreDepthValues===!1,storeMultisampledDepthBuffer:p.ignoreDepthValues===!1,storeMultisampledStencilBuffer:p.ignoreDepthValues===!1})}else{let n={antialias:C.antialias,alpha:!0,depth:C.depth,stencil:C.stencil,framebufferScaleFactor:i};v=new XRWebGLLayer(r,t,n),r.updateRenderState({baseLayer:v}),e.setPixelRatio(1),e.setSize(v.framebufferWidth,v.framebufferHeight,!1),T=new Ze(v.framebufferWidth,v.framebufferHeight,{format:h,type:s,colorSpace:e.outputColorSpace,stencilBuffer:C.stencil,resolveDepthBuffer:v.ignoreDepthValues===!1,resolveStencilBuffer:v.ignoreDepthValues===!1,storeMultisampledDepthBuffer:v.ignoreDepthValues===!1,storeMultisampledStencilBuffer:v.ignoreDepthValues===!1})}T.isXRRenderTarget=!0,this.setFoveation(c),u=null,a=await r.requestReferenceSpace(o),ae.setContext(r),ae.start(),n.isPresenting=!0,n.dispatchEvent({type:`sessionstart`})}},this.getEnvironmentBlendMode=function(){if(r!==null)return r.environmentBlendMode},this.getDepthTexture=function(){return x.getDepthTexture()};function ee(e){for(let t=0;t<e.removed.length;t++){let n=e.removed[t],r=D.indexOf(n);r>=0&&(D[r]=null,E[r].disconnect(n))}for(let t=0;t<e.added.length;t++){let n=e.added[t],r=D.indexOf(n);if(r===-1){for(let e=0;e<E.length;e++)if(e>=D.length){D.push(n),r=e;break}else if(D[e]===null){D[e]=n,r=e;break}if(r===-1)break}let i=E[r];i&&i.connect(n)}}let z=new q,B=new q;function te(e,t,n){z.setFromMatrixPosition(t.matrixWorld),B.setFromMatrixPosition(n.matrixWorld);let r=z.distanceTo(B),i=t.projectionMatrix.elements,a=n.projectionMatrix.elements,o=i[14]/(i[10]-1),s=i[14]/(i[10]+1),c=(i[9]+1)/i[5],l=(i[9]-1)/i[5],u=(i[8]-1)/i[0],d=(a[8]+1)/a[0],f=o*u,p=o*d,m=r/(-u+d),h=m*-u;if(t.matrixWorld.decompose(e.position,e.quaternion,e.scale),e.translateX(h),e.translateZ(m),e.matrixWorld.compose(e.position,e.quaternion,e.scale),e.matrixWorldInverse.copy(e.matrixWorld).invert(),i[10]===-1)e.projectionMatrix.copy(t.projectionMatrix),e.projectionMatrixInverse.copy(t.projectionMatrixInverse);else{let t=o+m,n=s+m,i=f-h,a=p+(r-h),u=c*s/n*t,d=l*s/n*t;e.projectionMatrix.makePerspective(i,a,u,d,t,n),e.projectionMatrixInverse.copy(e.projectionMatrix).invert()}}function ne(e,t){t===null?e.matrixWorld.copy(e.matrix):e.matrixWorld.multiplyMatrices(t.matrixWorld,e.matrix),e.matrixWorldInverse.copy(e.matrixWorld).invert()}this.updateCamera=function(e){if(r===null)return;let t=e.near,n=e.far;x.texture!==null&&(x.depthNear>0&&(t=x.depthNear),x.depthFar>0&&(n=x.depthFar)),P.near=M.near=j.near=t,P.far=M.far=j.far=n,(F!==P.near||I!==P.far)&&(r.updateRenderState({depthNear:P.near,depthFar:P.far}),F=P.near,I=P.far),P.layers.mask=e.layers.mask|6,j.layers.mask=P.layers.mask&-5,M.layers.mask=P.layers.mask&-3;let i=e.parent,a=P.cameras;ne(P,i);for(let e=0;e<a.length;e++)ne(a[e],i);a.length===2?te(P,j,M):P.projectionMatrix.copy(j.projectionMatrix),A===null&&e.isPerspectiveCamera&&(A={camera:e,fov:e.fov,zoom:e.zoom}),re(e,P,i)};function re(e,t,n){n===null?e.matrix.copy(t.matrixWorld):(e.matrix.copy(n.matrixWorld),e.matrix.invert(),e.matrix.multiply(t.matrixWorld)),e.matrix.decompose(e.position,e.quaternion,e.scale),e.updateMatrixWorld(!0),e.projectionMatrix.copy(t.projectionMatrix),e.projectionMatrixInverse.copy(t.projectionMatrixInverse),e.isPerspectiveCamera&&(e.fov=ue*2*Math.atan(1/e.projectionMatrix.elements[5]),e.zoom=1)}this.getCamera=function(){return P},this.getFoveation=function(){if(!(p===null&&v===null))return c},this.setFoveation=function(e){c=e,p!==null&&(p.fixedFoveation=e),v!==null&&v.fixedFoveation!==void 0&&(v.fixedFoveation=e)},this.hasDepthSensing=function(){return x.texture!==null},this.getDepthSensingMesh=function(){return x.getMesh(P)},this.getCameraTexture=function(e){return S[e]};let H=null;function ie(t,i){if(d=i.getViewerPose(u||a),y=i,d!==null){let t=d.views;v!==null&&(e.setRenderTargetFramebuffer(T,v.framebuffer),e.setRenderTarget(T));let i=!1;t.length!==P.cameras.length&&(P.cameras.length=0,i=!0);for(let n=0;n<t.length;n++){let r=t[n],a=null;if(v!==null)a=v.getViewport(r);else{let t=f.getViewSubImage(p,r);a=t.viewport,n===0&&(e.setRenderTargetTextures(T,t.colorTexture,t.depthStencilTexture),e.setRenderTarget(T))}let o=N[n];o===void 0&&(o=new Uo,o.layers.enable(n),o.viewport=new Ye,N[n]=o),o.matrix.fromArray(r.transform.matrix),o.matrix.decompose(o.position,o.quaternion,o.scale),o.projectionMatrix.fromArray(r.projectionMatrix),o.projectionMatrixInverse.copy(o.projectionMatrix).invert(),o.viewport.set(a.x,a.y,a.width,a.height),n===0&&(P.matrix.copy(o.matrix),P.matrix.decompose(P.position,P.quaternion,P.scale)),i===!0&&P.cameras.push(o)}let a=r.enabledFeatures;if(a&&a.includes(`depth-sensing`)&&r.depthUsage==`gpu-optimized`&&b){f=n.getBinding();let e=f.getDepthInformation(t[0]);e&&e.isValid&&e.texture&&x.init(e,r.renderState)}if(a&&a.includes(`camera-access`)&&b){e.state.unbindTexture(),f=n.getBinding();for(let e=0;e<t.length;e++){let n=t[e].camera;if(n){let e=S[n];e||(e=new li,S[n]=e);let t=f.getCameraImage(n);e.sourceTexture=t}}}}for(let e=0;e<E.length;e++){let t=D[e],n=E[e];t!==null&&n!==void 0&&n.update(t,i,u||a)}H&&H(t,i),i.detectedPlanes&&n.dispatchEvent({type:`planesdetected`,data:i}),y=null}let ae=new vs;ae.setAnimationLoop(ie),this.setAnimationLoop=function(e){H=e},this.dispose=function(){}}},Ou=new et,ku=new Y;ku.set(-1,0,0,0,1,0,0,0,1);function Au(e,t){function n(e,t){e.matrixAutoUpdate===!0&&e.updateMatrix(),t.value.copy(e.matrix)}function r(t,n){n.color.getRGB(t.fogColor.value,Ga(e)),n.isFog?(t.fogNear.value=n.near,t.fogFar.value=n.far):n.isFogExp2&&(t.fogDensity.value=n.density)}function i(e,t,n,r,i){t.isNodeMaterial?t.uniformsNeedUpdate=!1:t.isMeshBasicMaterial?a(e,t):t.isMeshLambertMaterial?(a(e,t),t.envMap&&(e.envMapIntensity.value=t.envMapIntensity)):t.isMeshToonMaterial?(a(e,t),d(e,t)):t.isMeshPhongMaterial?(a(e,t),u(e,t),t.envMap&&(e.envMapIntensity.value=t.envMapIntensity)):t.isMeshStandardMaterial?(a(e,t),f(e,t),t.isMeshPhysicalMaterial&&p(e,t,i)):t.isMeshMatcapMaterial?(a(e,t),m(e,t)):t.isMeshDepthMaterial?a(e,t):t.isMeshDistanceMaterial?(a(e,t),h(e,t)):t.isMeshNormalMaterial?a(e,t):t.isLineBasicMaterial?(o(e,t),t.isLineDashedMaterial&&s(e,t)):t.isPointsMaterial?c(e,t,n,r):t.isSpriteMaterial?l(e,t):t.isShadowMaterial?(e.color.value.copy(t.color),e.opacity.value=t.opacity):t.isShaderMaterial&&(t.uniformsNeedUpdate=!1)}function a(e,r){e.opacity.value=r.opacity,r.color&&e.diffuse.value.copy(r.color),r.emissive&&e.emissive.value.copy(r.emissive).multiplyScalar(r.emissiveIntensity),r.map&&(e.map.value=r.map,n(r.map,e.mapTransform)),r.alphaMap&&(e.alphaMap.value=r.alphaMap,n(r.alphaMap,e.alphaMapTransform)),r.bumpMap&&(e.bumpMap.value=r.bumpMap,n(r.bumpMap,e.bumpMapTransform),e.bumpScale.value=r.bumpScale,r.side===1&&(e.bumpScale.value*=-1)),r.normalMap&&(e.normalMap.value=r.normalMap,n(r.normalMap,e.normalMapTransform),e.normalScale.value.copy(r.normalScale),r.side===1&&e.normalScale.value.negate()),r.displacementMap&&(e.displacementMap.value=r.displacementMap,n(r.displacementMap,e.displacementMapTransform),e.displacementScale.value=r.displacementScale,e.displacementBias.value=r.displacementBias),r.emissiveMap&&(e.emissiveMap.value=r.emissiveMap,n(r.emissiveMap,e.emissiveMapTransform)),r.specularMap&&(e.specularMap.value=r.specularMap,n(r.specularMap,e.specularMapTransform)),r.alphaTest>0&&(e.alphaTest.value=r.alphaTest);let i=t.get(r),a=i.envMap,o=i.envMapRotation;a&&(e.envMap.value=a,e.envMapRotation.value.setFromMatrix4(Ou.makeRotationFromEuler(o)).transpose(),a.isCubeTexture&&a.isRenderTargetTexture===!1&&e.envMapRotation.value.premultiply(ku),e.reflectivity.value=r.reflectivity,e.ior.value=r.ior,e.refractionRatio.value=r.refractionRatio),r.lightMap&&(e.lightMap.value=r.lightMap,e.lightMapIntensity.value=r.lightMapIntensity,n(r.lightMap,e.lightMapTransform)),r.aoMap&&(e.aoMap.value=r.aoMap,e.aoMapIntensity.value=r.aoMapIntensity,n(r.aoMap,e.aoMapTransform))}function o(e,t){e.diffuse.value.copy(t.color),e.opacity.value=t.opacity,t.map&&(e.map.value=t.map,n(t.map,e.mapTransform))}function s(e,t){e.dashSize.value=t.dashSize,e.totalSize.value=t.dashSize+t.gapSize,e.scale.value=t.scale}function c(e,t,r,i){e.diffuse.value.copy(t.color),e.opacity.value=t.opacity,e.size.value=t.size*r,e.scale.value=i*.5,t.map&&(e.map.value=t.map,n(t.map,e.uvTransform)),t.alphaMap&&(e.alphaMap.value=t.alphaMap,n(t.alphaMap,e.alphaMapTransform)),t.alphaTest>0&&(e.alphaTest.value=t.alphaTest)}function l(e,t){e.diffuse.value.copy(t.color),e.opacity.value=t.opacity,e.rotation.value=t.rotation,t.map&&(e.map.value=t.map,n(t.map,e.mapTransform)),t.alphaMap&&(e.alphaMap.value=t.alphaMap,n(t.alphaMap,e.alphaMapTransform)),t.alphaTest>0&&(e.alphaTest.value=t.alphaTest)}function u(e,t){e.specular.value.copy(t.specular),e.shininess.value=Math.max(t.shininess,1e-4)}function d(e,t){t.gradientMap&&(e.gradientMap.value=t.gradientMap)}function f(e,t){e.metalness.value=t.metalness,t.metalnessMap&&(e.metalnessMap.value=t.metalnessMap,n(t.metalnessMap,e.metalnessMapTransform)),e.roughness.value=t.roughness,t.roughnessMap&&(e.roughnessMap.value=t.roughnessMap,n(t.roughnessMap,e.roughnessMapTransform)),t.envMap&&(e.envMapIntensity.value=t.envMapIntensity)}function p(e,t,r){e.ior.value=t.ior,t.sheen>0&&(e.sheenColor.value.copy(t.sheenColor).multiplyScalar(t.sheen),e.sheenRoughness.value=t.sheenRoughness,t.sheenColorMap&&(e.sheenColorMap.value=t.sheenColorMap,n(t.sheenColorMap,e.sheenColorMapTransform)),t.sheenRoughnessMap&&(e.sheenRoughnessMap.value=t.sheenRoughnessMap,n(t.sheenRoughnessMap,e.sheenRoughnessMapTransform))),t.clearcoat>0&&(e.clearcoat.value=t.clearcoat,e.clearcoatRoughness.value=t.clearcoatRoughness,t.clearcoatMap&&(e.clearcoatMap.value=t.clearcoatMap,n(t.clearcoatMap,e.clearcoatMapTransform)),t.clearcoatRoughnessMap&&(e.clearcoatRoughnessMap.value=t.clearcoatRoughnessMap,n(t.clearcoatRoughnessMap,e.clearcoatRoughnessMapTransform)),t.clearcoatNormalMap&&(e.clearcoatNormalMap.value=t.clearcoatNormalMap,n(t.clearcoatNormalMap,e.clearcoatNormalMapTransform),e.clearcoatNormalScale.value.copy(t.clearcoatNormalScale),t.side===1&&e.clearcoatNormalScale.value.negate())),t.dispersion>0&&(e.dispersion.value=t.dispersion),t.retroreflectivity>0&&(e.retroreflectivity.value=t.retroreflectivity),t.iridescence>0&&(e.iridescence.value=t.iridescence,e.iridescenceIOR.value=t.iridescenceIOR,e.iridescenceThicknessMinimum.value=t.iridescenceThicknessRange[0],e.iridescenceThicknessMaximum.value=t.iridescenceThicknessRange[1],t.iridescenceMap&&(e.iridescenceMap.value=t.iridescenceMap,n(t.iridescenceMap,e.iridescenceMapTransform)),t.iridescenceThicknessMap&&(e.iridescenceThicknessMap.value=t.iridescenceThicknessMap,n(t.iridescenceThicknessMap,e.iridescenceThicknessMapTransform))),t.transmission>0&&(e.transmission.value=t.transmission,e.transmissionSamplerMap.value=r.texture,e.transmissionSamplerSize.value.set(r.width,r.height),t.transmissionMap&&(e.transmissionMap.value=t.transmissionMap,n(t.transmissionMap,e.transmissionMapTransform)),e.thickness.value=t.thickness,t.thicknessMap&&(e.thicknessMap.value=t.thicknessMap,n(t.thicknessMap,e.thicknessMapTransform)),e.attenuationDistance.value=t.attenuationDistance,e.attenuationColor.value.copy(t.attenuationColor)),t.anisotropy>0&&(e.anisotropyVector.value.set(t.anisotropy*Math.cos(t.anisotropyRotation),t.anisotropy*Math.sin(t.anisotropyRotation)),t.anisotropyMap&&(e.anisotropyMap.value=t.anisotropyMap,n(t.anisotropyMap,e.anisotropyMapTransform))),e.specularIntensity.value=t.specularIntensity,e.specularColor.value.copy(t.specularColor),t.specularColorMap&&(e.specularColorMap.value=t.specularColorMap,n(t.specularColorMap,e.specularColorMapTransform)),t.specularIntensityMap&&(e.specularIntensityMap.value=t.specularIntensityMap,n(t.specularIntensityMap,e.specularIntensityMapTransform))}function m(e,t){t.matcap&&(e.matcap.value=t.matcap)}function h(e,n){let r=t.get(n).light;e.referencePosition.value.setFromMatrixPosition(r.matrixWorld),e.nearDistance.value=r.shadow.camera.near,e.farDistance.value=r.shadow.camera.far}return{refreshFogUniforms:r,refreshMaterialUniforms:i}}function ju(e,t,n,r){let i={},a={},o=[],s=e.getParameter(e.MAX_UNIFORM_BUFFER_BINDINGS);function c(e,t){let n=t.program;r.uniformBlockBinding(e,n)}function l(e,n){let o=i[e.id];o===void 0&&(g(e),o=u(e),i[e.id]=o,e.addEventListener(`dispose`,v));let s=n.program;r.updateUBOMapping(e,s);let c=t.render.frame;a[e.id]!==c&&(f(e),a[e.id]=c)}function u(t){let n=d();t.__bindingPointIndex=n;let r=e.createBuffer(),i=t.__size,a=t.usage;return e.bindBuffer(e.UNIFORM_BUFFER,r),e.bufferData(e.UNIFORM_BUFFER,i,a),e.bindBuffer(e.UNIFORM_BUFFER,null),e.bindBufferBase(e.UNIFORM_BUFFER,n,r),r}function d(){for(let e=0;e<s;e++)if(o.indexOf(e)===-1)return o.push(e),e;return H(`WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached.`),0}function f(t){let n=i[t.id],r=t.uniforms,a=t.__cache;e.bindBuffer(e.UNIFORM_BUFFER,n);for(let e=0,t=r.length;e<t;e++){let t=r[e];if(Array.isArray(t))for(let n=0,r=t.length;n<r;n++)p(t[n],e,n,a);else p(t,e,0,a)}e.bindBuffer(e.UNIFORM_BUFFER,null)}function p(t,n,r,i){if(h(t,n,r,i)===!0){let n=t.__offset,r=t.value;if(Array.isArray(r)){let e=0;for(let n=0;n<r.length;n++){let i=r[n],a=_(i);m(i,t.__data,e),typeof i!=`number`&&typeof i!=`boolean`&&!i.isMatrix3&&!ArrayBuffer.isView(i)&&(e+=a.storage/Float32Array.BYTES_PER_ELEMENT)}}else m(r,t.__data,0);e.bufferSubData(e.UNIFORM_BUFFER,n,t.__data)}}function m(e,t,n){typeof e==`number`||typeof e==`boolean`?t[0]=e:e.isMatrix3?(t[0]=e.elements[0],t[1]=e.elements[1],t[2]=e.elements[2],t[3]=0,t[4]=e.elements[3],t[5]=e.elements[4],t[6]=e.elements[5],t[7]=0,t[8]=e.elements[6],t[9]=e.elements[7],t[10]=e.elements[8],t[11]=0):ArrayBuffer.isView(e)?t.set(new e.constructor(e.buffer,e.byteOffset,t.length)):e.toArray(t,n)}function h(e,t,n,r){let i=e.value,a=t+`_`+n;if(r[a]===void 0)return typeof i==`number`||typeof i==`boolean`?r[a]=i:ArrayBuffer.isView(i)?r[a]=i.slice():r[a]=i.clone(),!0;{let e=r[a];if(typeof i==`number`||typeof i==`boolean`){if(e!==i)return r[a]=i,!0}else if(ArrayBuffer.isView(i))return!0;else if(e.equals(i)===!1)return e.copy(i),!0}return!1}function g(e){let t=e.uniforms,n=0;for(let e=0,r=t.length;e<r;e++){let r=Array.isArray(t[e])?t[e]:[t[e]];for(let e=0,t=r.length;e<t;e++){let t=r[e],i=Array.isArray(t.value)?t.value:[t.value];for(let e=0,r=i.length;e<r;e++){let r=i[e],a=_(r),o=n%16,s=o%a.boundary,c=o+s;n+=s,c!==0&&16-c<a.storage&&(n+=16-c),t.__data=new Float32Array(a.storage/Float32Array.BYTES_PER_ELEMENT),t.__offset=n,n+=a.storage}}}let r=n%16;return r>0&&(n+=16-r),e.__size=n,e.__cache={},this}function _(e){let t={boundary:0,storage:0};return typeof e==`number`||typeof e==`boolean`?(t.boundary=4,t.storage=4):e.isVector2?(t.boundary=8,t.storage=8):e.isVector3||e.isColor?(t.boundary=16,t.storage=12):e.isVector4?(t.boundary=16,t.storage=16):e.isMatrix3?(t.boundary=48,t.storage=48):e.isMatrix4?(t.boundary=64,t.storage=64):e.isTexture?V(`WebGLRenderer: Texture samplers can not be part of an uniforms group.`):ArrayBuffer.isView(e)?(t.boundary=16,t.storage=e.byteLength):V(`WebGLRenderer: Unsupported uniform value type.`,e),t}function v(t){let n=t.target;n.removeEventListener(`dispose`,v);let r=o.indexOf(n.__bindingPointIndex);o.splice(r,1),e.deleteBuffer(i[n.id]),delete i[n.id],delete a[n.id]}function y(){for(let t in i)e.deleteBuffer(i[t]);o=[],i={},a={}}return{bind:c,update:l,dispose:y}}var Mu=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),Nu=null;function Pu(){return Nu===null&&(Nu=new wr(Mu,16,16,b,d),Nu.name=`DFG_LUT`,Nu.minFilter=a,Nu.magFilter=a,Nu.wrapS=n,Nu.wrapT=n,Nu.generateMipmaps=!1,Nu.needsUpdate=!0),Nu}var Fu=class{constructor(e={}){let{canvas:t=B(),context:n=null,depth:r=!0,stencil:i=!1,alpha:a=!1,antialias:u=!1,premultipliedAlpha:h=!0,preserveDrawingBuffer:g=!1,powerPreference:_=`default`,failIfMajorPerformanceCaveat:v=!1,reversedDepthBuffer:b=!1,outputBufferType:C=s}=e;this.isWebGLRenderer=!0;let w;if(n!==null){if(typeof WebGLRenderingContext<`u`&&n instanceof WebGLRenderingContext)throw Error(`THREE.WebGLRenderer: WebGL 1 is not supported since r163.`);w=n.getContextAttributes().alpha}else w=a;let T=C,E=new Set([S,x,y]),D=new Set([s,l,c,m,f,p]),O=new Uint32Array(4),k=new Int32Array(4),j=new q,M=null,N=null,P=[],F=[],I=null;this.domElement=t,this.debug={checkShaderErrors:!0,diagnostics:{keywords:!1},onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=0,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let R=this,ee=!1,z=null,te=null,re=null,ie=null;this._outputColorSpace=A;let oe=0,se=0,U=null,ce=-1,le=null,ue=new Ye,de=new Ye,W=null,fe=new X(0),pe=0,me=t.width,he=t.height,ge=1,_e=null,ve=null,ye=new Ye(0,0,me,he),be=new Ye(0,0,me,he),xe=!1,Se=new Lr,Ce=!1,we=!1,Te=new et,Ee=new q,De=new Ye,Oe={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},ke=!1;function Ae(){return U===null?ge:1}let G=n;function je(e,n){return t.getContext(e,n)}let K,Me,J,Ne,Y,Pe,Fe,Ie,Le,ze,Be,Ve,He,Ue,We,Ge,Ke,qe,Je,Xe,Qe,$e,tt;try{let e={alpha:!0,depth:r,stencil:i,antialias:u,premultipliedAlpha:h,preserveDrawingBuffer:g,powerPreference:_,failIfMajorPerformanceCaveat:v};if(`setAttribute`in t&&t.setAttribute(`data-engine`,`three.js r186`),t.addEventListener(`webglcontextlost`,it,!1),t.addEventListener(`webglcontextrestored`,at,!1),t.addEventListener(`webglcontextcreationerror`,ot,!1),G===null){let t=`webgl2`;if(G=je(t,e),G===null)throw je(t)?Error(`THREE.WebGLRenderer: Error creating WebGL context with your selected attributes.`):Error(`THREE.WebGLRenderer: Error creating WebGL context.`)}nt()}catch(e){throw t.removeEventListener(`webglcontextlost`,it,!1),t.removeEventListener(`webglcontextrestored`,at,!1),t.removeEventListener(`webglcontextcreationerror`,ot,!1),H(`WebGLRenderer: `+e.message),e}function nt(){K=new $s(G),K.init(),Qe=new Cu(G,K),Me=new Os(G,K,e,Qe),J=new xu(G,K),Me.reversedDepthBuffer&&b&&J.buffers.depth.setReversed(!0),te=G.createFramebuffer(),re=G.createFramebuffer(),ie=G.createFramebuffer(),Ne=new nc(G),Y=new tu,Pe=new Su(G,K,J,Y,Me,Qe,Ne),Fe=new Qs(R),Ie=new ys(G),$e=new Es(G,Ie),Le=new ec(G,Ie,Ne,$e),ze=new ic(G,Le,Ie,$e,Ne),qe=new rc(G,Me,Pe),We=new ks(Y),Be=new eu(R,Fe,K,Me,$e,We),Ve=new Au(R,Y),He=new au,Ue=new fu(K),Ke=new Ts(R,Fe,J,ze,w,h),Ge=new bu(R,ze,Me),tt=new ju(G,Ne,Me,J),Je=new Ds(G,K,Ne),Xe=new tc(G,K,Ne),Ne.programs=Be.programs,R.capabilities=Me,R.extensions=K,R.properties=Y,R.renderLists=He,R.shadowMap=Ge,R.state=J,R.info=Ne}T!==1009&&(I=new oc(T,t.width,t.height,u,r,i));let rt=new Du(R,G);this.xr=rt,this.getContext=function(){return G},this.getContextAttributes=function(){return G.getContextAttributes()},this.forceContextLoss=function(){let e=K.get(`WEBGL_lose_context`);e&&e.loseContext()},this.forceContextRestore=function(){let e=K.get(`WEBGL_lose_context`);e&&e.restoreContext()},this.getPixelRatio=function(){return ge},this.setPixelRatio=function(e){e!==void 0&&(ge=e,this.setSize(me,he,!1))},this.getSize=function(e){return e.set(me,he)},this.setSize=function(e,n,r=!0){if(rt.isPresenting){V(`WebGLRenderer: Can't change size while VR device is presenting.`);return}me=e,he=n,t.width=Math.floor(e*ge),t.height=Math.floor(n*ge),r===!0&&(t.style.width=e+`px`,t.style.height=n+`px`),I!==null&&I.setSize(t.width,t.height),this.setViewport(0,0,e,n)},this.getDrawingBufferSize=function(e){return e.set(me*ge,he*ge).floor()},this.setDrawingBufferSize=function(e,n,r){me=e,he=n,ge=r,t.width=Math.floor(e*r),t.height=Math.floor(n*r),this.setViewport(0,0,e,n)},this.setEffects=function(e){if(T===1009){H(`WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.`);return}if(e){for(let t=0;t<e.length;t++)if(e[t].isOutputPass===!0){V(`WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.`);break}}I.setEffects(e||[])},this.getCurrentViewport=function(e){return e.copy(ue)},this.getViewport=function(e){return e.copy(ye)},this.setViewport=function(e,t,n,r){e.isVector4?ye.set(e.x,e.y,e.z,e.w):ye.set(e,t,n,r),J.viewport(ue.copy(ye).multiplyScalar(ge).round())},this.getScissor=function(e){return e.copy(be)},this.setScissor=function(e,t,n,r){e.isVector4?be.set(e.x,e.y,e.z,e.w):be.set(e,t,n,r),J.scissor(de.copy(be).multiplyScalar(ge).round())},this.getScissorTest=function(){return xe},this.setScissorTest=function(e){J.setScissorTest(xe=e)},this.setOpaqueSort=function(e){_e=e},this.setTransparentSort=function(e){ve=e},this.getClearColor=function(e){return e.copy(Ke.getClearColor())},this.setClearColor=function(){Ke.setClearColor(...arguments)},this.getClearAlpha=function(){return Ke.getClearAlpha()},this.setClearAlpha=function(){Ke.setClearAlpha(...arguments)},this.clear=function(e=!0,t=!0,n=!0){let r=0;if(e){let e=!1;if(U!==null){let t=U.texture.format;e=E.has(t)}if(e){let e=U.texture.type,t=D.has(e),n=Ke.getClearColor(),r=Ke.getClearAlpha(),i=n.r,a=n.g,o=n.b;t?(O[0]=i,O[1]=a,O[2]=o,O[3]=r,G.clearBufferuiv(G.COLOR,0,O)):(k[0]=i,k[1]=a,k[2]=o,k[3]=r,G.clearBufferiv(G.COLOR,0,k))}else r|=G.COLOR_BUFFER_BIT}t&&(r|=G.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),n&&(r|=G.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),r!==0&&G.clear(r)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(e){e.setRenderer(this),z=e},this.dispose=function(){t.removeEventListener(`webglcontextlost`,it,!1),t.removeEventListener(`webglcontextrestored`,at,!1),t.removeEventListener(`webglcontextcreationerror`,ot,!1),Ke.dispose(),He.dispose(),Ue.dispose(),Y.dispose(),Fe.dispose(),ze.dispose(),$e.dispose(),tt.dispose(),Be.dispose(),rt.dispose(),rt.removeEventListener(`sessionstart`,pt),rt.removeEventListener(`sessionend`,mt),ht.stop()};function it(e){e.preventDefault(),ne(`WebGLRenderer: Context Lost.`),ee=!0}function at(){ne(`WebGLRenderer: Context Restored.`),ee=!1;let e=Ne.autoReset,t=Ge.enabled,n=Ge.autoUpdate,r=Ge.needsUpdate,i=Ge.type;nt(),Ne.autoReset=e,Ge.enabled=t,Ge.autoUpdate=n,Ge.needsUpdate=r,Ge.type=i}function ot(e){H(`WebGLRenderer: A WebGL context could not be created. Reason: `,e.statusMessage)}function st(e){let t=e.target;t.removeEventListener(`dispose`,st),ct(t)}function ct(e){lt(e),Y.remove(e)}function lt(e){let t=Y.get(e).programs;t!==void 0&&(t.forEach(function(e){Be.releaseProgram(e)}),e.isShaderMaterial&&Be.releaseShaderCache(e))}this.renderBufferDirect=function(e,t,n,r,i,a){t===null&&(t=Oe);let o=i.isMesh&&i.matrixWorld.determinantAffine()<0,s=Tt(e,t,n,r,i);J.setMaterial(r,o);let c=n.index,l=1;if(r.wireframe===!0){if(c=Le.getWireframeAttribute(n),c===void 0)return;l=2}let u=n.drawRange,d=n.attributes.position,f=u.start*l,p=(u.start+u.count)*l;a!==null&&(f=Math.max(f,a.start*l),p=Math.min(p,(a.start+a.count)*l)),c===null?d!=null&&(f=Math.max(f,0),p=Math.min(p,d.count)):(f=Math.max(f,0),p=Math.min(p,c.count));let m=p-f;if(m<0||m===1/0)return;$e.setup(i,r,s,n,c);let h,g=Je;if(c!==null&&(h=Ie.get(c),g=Xe,g.setIndex(h)),i.isMesh)r.wireframe===!0?(J.setLineWidth(r.wireframeLinewidth*Ae()),g.setMode(G.LINES)):g.setMode(G.TRIANGLES);else if(i.isLine){let e=r.linewidth;e===void 0&&(e=1),J.setLineWidth(e*Ae()),i.isLineSegments?g.setMode(G.LINES):i.isLineLoop?g.setMode(G.LINE_LOOP):g.setMode(G.LINE_STRIP)}else i.isPoints?g.setMode(G.POINTS):i.isSprite&&g.setMode(G.TRIANGLES);if(i.isBatchedMesh)if(K.get(`WEBGL_multi_draw`))g.renderMultiDraw(i._multiDrawStarts,i._multiDrawCounts,i._multiDrawCount);else{let e=i._multiDrawStarts,t=i._multiDrawCounts,n=i._multiDrawCount,a=c?Ie.get(c).bytesPerElement:1,o=Y.get(r).currentProgram.getUniforms();for(let r=0;r<n;r++)o.setValue(G,`_gl_DrawID`,r),g.render(e[r]/a,t[r])}else if(i.isInstancedMesh)g.renderInstances(f,m,i.count);else if(n.isInstancedBufferGeometry){let e=n._maxInstanceCount===void 0?1/0:n._maxInstanceCount,t=Math.min(n.instanceCount,e);g.renderInstances(f,m,t)}else g.render(f,m)};function ut(e,t,n,r){z!==null&&e.isNodeMaterial&&z.setObject(r,e),Ce===!0&&We.setState(e,n,!1),e.transparent===!0&&e.side===2&&e.forceSinglePass===!1?(e.side=1,e.needsUpdate=!0,xt(e,t,r),e.side=0,e.needsUpdate=!0,xt(e,t,r),e.side=2):xt(e,t,r)}this.compile=function(e,t,n=null){n===null&&(n=e),z!==null&&z.renderStart(e,t,n),N=Ue.get(n),N.init(t),F.push(N),n.traverseVisible(function(e){e.isLight&&e.layers.test(t.layers)&&(N.pushLight(e),e.castShadow&&N.pushShadow(e))}),e!==n&&e.traverseVisible(function(e){e.isLight&&e.layers.test(t.layers)&&(N.pushLight(e),e.castShadow&&N.pushShadow(e))}),N.setupLights(),z!==null&&z.updateLights(N.state.lightsArray),we=this.localClippingEnabled,Ce=We.init(this.clippingPlanes,we),Ce===!0&&We.setGlobalState(this.clippingPlanes,t),z!==null&&Ge.render(N.state.shadowsArray,n,t);let r=new Set;return e.traverse(function(e){if(!(e.isMesh||e.isPoints||e.isLine||e.isSprite))return;let i=e.material;if(i)if(Array.isArray(i))for(let a=0;a<i.length;a++){let o=i[a];ut(o,n,t,e),r.add(o)}else ut(i,n,t,e),r.add(i)}),N=F.pop(),z!==null&&z.renderEnd(),r},this.compileAsync=function(e,t,n=null){let r=this.compile(e,t,n);return new Promise(t=>{function n(){if(r.forEach(function(e){let t=Y.get(e).currentProgram;(t===void 0||t.isReady())&&r.delete(e)}),r.size===0){t(e);return}setTimeout(n,10)}K.get(`KHR_parallel_shader_compile`)===null?setTimeout(n,10):n()})};let dt=null;function ft(e){dt&&dt(e)}function pt(){ht.stop()}function mt(){ht.start()}let ht=new vs;ht.setAnimationLoop(ft),typeof self<`u`&&ht.setContext(self),this.setAnimationLoop=function(e){dt=e,rt.setAnimationLoop(e),e===null?ht.stop():ht.start()},rt.addEventListener(`sessionstart`,pt),rt.addEventListener(`sessionend`,mt),this.render=function(e,t){if(t!==void 0&&t.isCamera!==!0){H(`WebGLRenderer.render: camera is not an instance of THREE.Camera.`);return}if(ee===!0)return;z!==null&&z.renderStart(e,t);let n=rt.enabled===!0&&rt.isPresenting===!0,r=I!==null&&(U===null||n)&&I.begin(R,U);if(e.matrixWorldAutoUpdate===!0&&e.updateMatrixWorld(),t.parent===null&&t.matrixWorldAutoUpdate===!0&&t.updateMatrixWorld(),rt.enabled===!0&&rt.isPresenting===!0&&(I===null||I.isCompositing()===!1)&&(rt.cameraAutoUpdate===!0&&rt.updateCamera(t),t=rt.getCamera()),e.isScene===!0&&e.onBeforeRender(R,e,t,U),N=Ue.get(e,F.length),N.init(t),N.state.textureUnits=Pe.getTextureUnits(),F.push(N),Te.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),Se.setFromProjectionMatrix(Te,L,t.reversedDepth),we=this.localClippingEnabled,Ce=We.init(this.clippingPlanes,we),M=He.get(e,P.length),M.init(),P.push(M),rt.enabled===!0&&rt.isPresenting===!0){let e=R.xr.getDepthSensingMesh();e!==null&&gt(e,t,-1/0,R.sortObjects)}gt(e,t,0,R.sortObjects),M.finish(),z!==null&&z.updateLights(N.state.lightsArray),R.sortObjects===!0&&M.sort(_e,ve),ke=rt.enabled===!1||rt.isPresenting===!1||rt.hasDepthSensing()===!1,ke&&Ke.addToRenderList(M,e),this.info.render.frame++,this.info.autoReset===!0&&this.info.reset(),Ce===!0&&We.beginShadows();let i=N.state.shadowsArray;if(Ge.render(i,e,t),Ce===!0&&We.endShadows(),(r&&I.hasRenderPass())===!1){let n=M.opaque,r=M.transmissive;if(N.setupLights(),t.isArrayCamera){let i=t.cameras;if(r.length>0)for(let t=0,a=i.length;t<a;t++){let a=i[t];vt(n,r,e,a)}ke&&Ke.render(e);for(let t=0,n=i.length;t<n;t++){let n=i[t];_t(M,e,n,n.viewport)}}else r.length>0&&vt(n,r,e,t),ke&&Ke.render(e),_t(M,e,t)}U!==null&&se===0&&(Pe.updateMultisampleRenderTarget(U),Pe.updateRenderTargetMipmap(U)),r&&I.end(R),e.isScene===!0&&e.onAfterRender(R,e,t),$e.resetDefaultState(),ce=-1,le=null,F.pop(),F.length>0?(N=F[F.length-1],Pe.setTextureUnits(N.state.textureUnits),Ce===!0&&We.setGlobalState(R.clippingPlanes,N.state.camera)):N=null,P.pop(),M=P.length>0?P[P.length-1]:null,z!==null&&z.renderEnd()};function gt(e,t,n,r){if(e.visible===!1)return;if(e.layers.test(t.layers)){if(e.isGroup)n=e.renderOrder;else if(e.isLOD)e.autoUpdate===!0&&e.update(t);else if(e.isLightProbeGrid)N.pushLightProbeGrid(e);else if(e.isLight)N.pushLight(e),e.castShadow&&N.pushShadow(e);else if(e.isSprite){if(!e.frustumCulled||e.intersectsFrustum(Se)){r&&De.setFromMatrixPosition(e.matrixWorld).applyMatrix4(Te);let i=ze.update(e),a=e.material;a.visible&&M.push(e,i,a,n,De.z,null,t)}}else if((e.isMesh||e.isLine||e.isPoints)&&(!e.frustumCulled||e.intersectsFrustum(Se))){let i=ze.update(e),a=e.material;if(r&&(e.boundingSphere===void 0?(i.boundingSphere===null&&i.computeBoundingSphere(),De.copy(i.boundingSphere.center)):(e.boundingSphere===null&&e.computeBoundingSphere(),De.copy(e.boundingSphere.center)),De.applyMatrix4(e.matrixWorld).applyMatrix4(Te)),Array.isArray(a)){let r=i.groups;for(let o=0,s=r.length;o<s;o++){let s=r[o],c=a[s.materialIndex];c&&c.visible&&M.push(e,i,c,n,De.z,s,t)}}else a.visible&&M.push(e,i,a,n,De.z,null,t)}}let i=e.children;for(let e=0,a=i.length;e<a;e++)gt(i[e],t,n,r)}function _t(e,t,n,r){let{opaque:i,transmissive:a,transparent:o}=e;N.setupLightsView(n),Ce===!0&&We.setGlobalState(R.clippingPlanes,n),r&&J.viewport(ue.copy(r)),i.length>0&&yt(i,t,n),a.length>0&&yt(a,t,n),o.length>0&&yt(o,t,n),J.buffers.depth.setTest(!0),J.buffers.depth.setMask(!0),J.buffers.color.setMask(!0),J.setPolygonOffset(!1)}function vt(e,t,n,r){if((n.isScene===!0?n.overrideMaterial:null)!==null)return;if(N.state.transmissionRenderTarget[r.id]===void 0){let e=K.has(`EXT_color_buffer_half_float`)||K.has(`EXT_color_buffer_float`);N.state.transmissionRenderTarget[r.id]=new Ze(1,1,{generateMipmaps:!0,type:e?d:s,minFilter:o,samples:Math.max(4,Me.samples),stencilBuffer:i,resolveDepthBuffer:!1,resolveStencilBuffer:!1,storeMultisampledDepthBuffer:!1,storeMultisampledStencilBuffer:!1,colorSpace:Re.workingColorSpace})}let a=N.state.transmissionRenderTarget[r.id],c=r.viewport||ue;a.setSize(c.z*R.transmissionResolutionScale,c.w*R.transmissionResolutionScale);let l=R.getRenderTarget(),u=R.getActiveCubeFace(),f=R.getActiveMipmapLevel();R.setRenderTarget(a),R.getClearColor(fe),pe=R.getClearAlpha(),pe<1&&R.setClearColor(16777215,.5),R.clear(),ke&&Ke.render(n);let p=R.toneMapping;R.toneMapping=0;let m=r.viewport;if(r.viewport!==void 0&&(r.viewport=void 0),N.setupLightsView(r),Ce===!0&&We.setGlobalState(R.clippingPlanes,r),yt(e,n,r),Pe.updateMultisampleRenderTarget(a),Pe.updateRenderTargetMipmap(a),K.has(`WEBGL_multisampled_render_to_texture`)===!1){let e=!1;for(let i=0,a=t.length;i<a;i++){let{object:a,geometry:o,material:s,group:c}=t[i];if(s.side===2&&a.layers.test(r.layers)){let t=s.side;s.side=1,s.needsUpdate=!0,bt(a,n,r,o,s,c),s.side=t,s.needsUpdate=!0,e=!0}}e===!0&&(Pe.updateMultisampleRenderTarget(a),Pe.updateRenderTargetMipmap(a))}R.setRenderTarget(l,u,f),R.setClearColor(fe,pe),m!==void 0&&(r.viewport=m),R.toneMapping=p}function yt(e,t,n){let r=t.isScene===!0?t.overrideMaterial:null;for(let i=0,a=e.length;i<a;i++){let a=e[i],{object:o,geometry:s,group:c}=a,l=a.material;l.allowOverride===!0&&r!==null&&(l=r),o.layers.test(n.layers)&&bt(o,t,n,s,l,c)}}function bt(e,t,n,r,i,a){z!==null&&i.isNodeMaterial&&z.setObject(e,i),e.onBeforeRender(R,t,n,r,i,a),e.modelViewMatrix.multiplyMatrices(n.matrixWorldInverse,e.matrixWorld),e.normalMatrix.getNormalMatrix(e.modelViewMatrix),i.onBeforeRender(R,t,n,r,e,a),i.transparent===!0&&i.side===2&&i.forceSinglePass===!1?(i.side=1,i.needsUpdate=!0,R.renderBufferDirect(n,t,r,i,e,a),i.side=0,i.needsUpdate=!0,R.renderBufferDirect(n,t,r,i,e,a),i.side=2):R.renderBufferDirect(n,t,r,i,e,a),e.onAfterRender(R,t,n,r,i,a)}function xt(e,t,n){t.isScene!==!0&&(t=Oe);let r=Y.get(e),i=N.state.lights,a=N.state.shadowsArray,o=i.state.version,s=Be.getParameters(e,i.state,a,t,n,N.state.lightProbeGridArray),c=Be.getProgramCacheKey(s),l=r.programs;r.environment=e.isMeshStandardMaterial||e.isMeshLambertMaterial||e.isMeshPhongMaterial?t.environment:null,r.fog=t.fog;let u=e.isMeshStandardMaterial||e.isMeshLambertMaterial&&!e.envMap||e.isMeshPhongMaterial&&!e.envMap;r.envMap=Fe.get(e.envMap||r.environment,u),r.envMapRotation=r.environment!==null&&e.envMap===null?t.environmentRotation:e.envMapRotation,l===void 0&&(e.addEventListener(`dispose`,st),l=new Map,r.programs=l);let d=l.get(c);if(d!==void 0){if(r.currentProgram===d&&r.lightsStateVersion===o)return Ct(e,s),d}else s.uniforms=Be.getUniforms(e),z!==null&&e.isNodeMaterial&&z.build(e,n,s),e.onBeforeCompile(s,R),d=Be.acquireProgram(s,c),l.set(c,d),r.uniforms=s.uniforms;let f=r.uniforms;return(!e.isShaderMaterial&&!e.isRawShaderMaterial||e.clipping===!0)&&(f.clippingPlanes=We.uniform),Ct(e,s),r.needsLights=Dt(e),r.lightsStateVersion=o,r.needsLights&&(f.ambientLightColor.value=i.state.ambient,f.lightProbe.value=i.state.probe,f.sunLights.value=i.state.sun,f.sunLightShadows.value=i.state.sunShadow,f.directionalLights.value=i.state.directional,f.directionalLightShadows.value=i.state.directionalShadow,f.spotLights.value=i.state.spot,f.spotLightShadows.value=i.state.spotShadow,f.rectAreaLights.value=i.state.rectArea,f.ltc_1.value=i.state.rectAreaLTC1,f.ltc_2.value=i.state.rectAreaLTC2,f.pointLights.value=i.state.point,f.pointLightShadows.value=i.state.pointShadow,f.hemisphereLights.value=i.state.hemi,f.sunShadowMatrix.value=i.state.sunShadowMatrix,f.sunShadowCascade.value=i.state.sunShadowCascade,f.directionalShadowMatrix.value=i.state.directionalShadowMatrix,f.spotLightMatrix.value=i.state.spotLightMatrix,f.spotLightMap.value=i.state.spotLightMap,f.pointShadowMatrix.value=i.state.pointShadowMatrix),r.lightProbeGrid=N.state.lightProbeGridArray.length>0,r.currentProgram=d,r.uniformsList=null,d}function St(e){if(e.uniformsList===null){let t=e.currentProgram.getUniforms();e.uniformsList=pl.seqWithValue(t.seq,e.uniforms)}return e.uniformsList}function Ct(e,t){let n=Y.get(e);n.outputColorSpace=t.outputColorSpace,n.batching=t.batching,n.batchingColor=t.batchingColor,n.instancing=t.instancing,n.instancingColor=t.instancingColor,n.instancingMorph=t.instancingMorph,n.skinning=t.skinning,n.morphTargets=t.morphTargets,n.morphNormals=t.morphNormals,n.morphColors=t.morphColors,n.morphTargetsCount=t.morphTargetsCount,n.numClippingPlanes=t.numClippingPlanes,n.numIntersection=t.numClipIntersection,n.vertexAlphas=t.vertexAlphas,n.vertexTangents=t.vertexTangents,n.toneMapping=t.toneMapping}function wt(e,t){if(e.length===0)return null;if(e.length===1)return e[0].texture===null?null:e[0];j.setFromMatrixPosition(t.matrixWorld);for(let t=0,n=e.length;t<n;t++){let n=e[t];if(n.texture!==null&&n.boundingBox.containsPoint(j))return n}return null}function Tt(e,t,n,r,i){t.isScene!==!0&&(t=Oe),Pe.resetTextureUnits();let a=t.fog,o=r.isMeshStandardMaterial||r.isMeshLambertMaterial||r.isMeshPhongMaterial?t.environment:null,s=U===null?R.outputColorSpace:U.isXRRenderTarget===!0?U.texture.colorSpace:Re.workingColorSpace,c=r.isMeshStandardMaterial||r.isMeshLambertMaterial&&!r.envMap||r.isMeshPhongMaterial&&!r.envMap,l=Fe.get(r.envMap||o,c),u=r.vertexColors===!0&&!!n.attributes.color&&n.attributes.color.itemSize===4,d=!!n.attributes.tangent&&(!!r.normalMap||r.anisotropy>0),f=!!n.morphAttributes.position,p=!!n.morphAttributes.normal,m=!!n.morphAttributes.color,h=0;r.toneMapped&&(U===null||U.isXRRenderTarget===!0)&&(h=R.toneMapping);let g=n.morphAttributes.position||n.morphAttributes.normal||n.morphAttributes.color,_=g===void 0?0:g.length,v=Y.get(r),y=N.state.lights;if(Ce===!0&&(we===!0||e!==le)){let t=e===le&&r.id===ce;We.setState(r,e,t)}let b=!1;r.version===v.__version?v.needsLights&&v.lightsStateVersion!==y.state.version?b=!0:v.outputColorSpace===s?i.isBatchedMesh&&v.batching===!1||!i.isBatchedMesh&&v.batching===!0||i.isBatchedMesh&&v.batchingColor===!0&&i._colorsTexture===null||i.isBatchedMesh&&v.batchingColor===!1&&i._colorsTexture!==null||i.isInstancedMesh&&v.instancing===!1||!i.isInstancedMesh&&v.instancing===!0||i.isSkinnedMesh&&v.skinning===!1||!i.isSkinnedMesh&&v.skinning===!0||i.isInstancedMesh&&v.instancingColor===!0&&i.instanceColor===null||i.isInstancedMesh&&v.instancingColor===!1&&i.instanceColor!==null||i.isInstancedMesh&&v.instancingMorph===!0&&i.morphTexture===null||i.isInstancedMesh&&v.instancingMorph===!1&&i.morphTexture!==null?b=!0:v.envMap===l?r.fog===!0&&v.fog!==a||v.numClippingPlanes!==void 0&&(v.numClippingPlanes!==We.numPlanes||v.numIntersection!==We.numIntersection)?b=!0:v.vertexAlphas===u&&v.vertexTangents===d&&v.morphTargets===f&&v.morphNormals===p&&v.morphColors===m&&v.toneMapping===h&&v.morphTargetsCount===_?!!v.lightProbeGrid!=N.state.lightProbeGridArray.length>0&&(b=!0):b=!0:b=!0:b=!0:(b=!0,v.__version=r.version);let x=v.currentProgram;b===!0&&(x=xt(r,t,i),z&&r.isNodeMaterial&&z.onUpdateProgram(r,x,v));let S=!1,C=!1,w=!1,T=x.getUniforms(),E=v.uniforms;if(J.useProgram(x.program)&&(S=!0,C=!0,w=!0),r.id!==ce&&(ce=r.id,C=!0),v.needsLights){let e=wt(N.state.lightProbeGridArray,i);v.lightProbeGrid!==e&&(v.lightProbeGrid=e,C=!0)}if(S||le!==e){J.buffers.depth.getReversed()&&e.reversedDepth!==!0&&(e._reversedDepth=!0,e.updateProjectionMatrix()),T.setValue(G,`projectionMatrix`,e.projectionMatrix),T.setValue(G,`viewMatrix`,e.matrixWorldInverse);let t=T.map.cameraPosition;t!==void 0&&t.setValue(G,Ee.setFromMatrixPosition(e.matrixWorld)),Me.logarithmicDepthBuffer&&T.setValue(G,`logDepthBufFC`,2/(Math.log(e.far+1)/Math.LN2)),(r.isMeshPhongMaterial||r.isMeshToonMaterial||r.isMeshLambertMaterial||r.isMeshBasicMaterial||r.isMeshStandardMaterial||r.isShaderMaterial)&&T.setValue(G,`isOrthographic`,e.isOrthographicCamera===!0),le!==e&&(le=e,C=!0,w=!0)}if(v.needsLights&&(y.state.sunShadowMap.length>0&&T.setValue(G,`sunShadowMap`,y.state.sunShadowMap,Pe),y.state.directionalShadowMap.length>0&&T.setValue(G,`directionalShadowMap`,y.state.directionalShadowMap,Pe),y.state.spotShadowMap.length>0&&T.setValue(G,`spotShadowMap`,y.state.spotShadowMap,Pe),y.state.pointShadowMap.length>0&&T.setValue(G,`pointShadowMap`,y.state.pointShadowMap,Pe)),i.isSkinnedMesh){T.setOptional(G,i,`bindMatrix`),T.setOptional(G,i,`bindMatrixInverse`);let e=i.skeleton;e&&(e.boneTexture===null&&e.computeBoneTexture(),T.setValue(G,`boneTexture`,e.boneTexture,Pe))}i.isBatchedMesh&&(T.setOptional(G,i,`batchingTexture`),T.setValue(G,`batchingTexture`,i._matricesTexture,Pe),T.setOptional(G,i,`batchingIdTexture`),T.setValue(G,`batchingIdTexture`,i._indirectTexture,Pe),T.setOptional(G,i,`batchingColorTexture`),i._colorsTexture!==null&&T.setValue(G,`batchingColorTexture`,i._colorsTexture,Pe));let D=n.morphAttributes;if((D.position!==void 0||D.normal!==void 0||D.color!==void 0)&&qe.update(i,n,x),(C||v.receiveShadow!==i.receiveShadow)&&(v.receiveShadow=i.receiveShadow,T.setValue(G,`receiveShadow`,i.receiveShadow)),(r.isMeshStandardMaterial||r.isMeshLambertMaterial||r.isMeshPhongMaterial)&&r.envMap===null&&t.environment!==null&&(E.envMapIntensity.value=t.environmentIntensity),E.dfgLUT!==void 0&&(E.dfgLUT.value=Pu()),C){if(T.setValue(G,`toneMappingExposure`,R.toneMappingExposure),v.needsLights&&Et(E,w),a&&r.fog===!0&&Ve.refreshFogUniforms(E,a),Ve.refreshMaterialUniforms(E,r,ge,he,N.state.transmissionRenderTarget[e.id]),v.needsLights&&v.lightProbeGrid){let e=v.lightProbeGrid;E.probesSH.value=e.texture,E.probesMin.value.copy(e.boundingBox.min),E.probesMax.value.copy(e.boundingBox.max),E.probesResolution.value.copy(e.resolution)}pl.upload(G,St(v),E,Pe)}if(r.isShaderMaterial&&r.uniformsNeedUpdate===!0&&(pl.upload(G,St(v),E,Pe),r.uniformsNeedUpdate=!1),r.isSpriteMaterial&&T.setValue(G,`center`,i.center),T.setValue(G,`modelViewMatrix`,i.modelViewMatrix),T.setValue(G,`normalMatrix`,i.normalMatrix),T.setValue(G,`modelMatrix`,i.matrixWorld),r.uniformsGroups!==void 0){let e=r.uniformsGroups;for(let t=0,n=e.length;t<n;t++){let n=e[t];tt.update(n,x),tt.bind(n,x)}}return x}function Et(e,t){e.ambientLightColor.needsUpdate=t,e.lightProbe.needsUpdate=t,e.sunLights.needsUpdate=t,e.sunLightShadows.needsUpdate=t,e.directionalLights.needsUpdate=t,e.directionalLightShadows.needsUpdate=t,e.pointLights.needsUpdate=t,e.pointLightShadows.needsUpdate=t,e.spotLights.needsUpdate=t,e.spotLightShadows.needsUpdate=t,e.rectAreaLights.needsUpdate=t,e.hemisphereLights.needsUpdate=t}function Dt(e){return e.isMeshLambertMaterial||e.isMeshToonMaterial||e.isMeshPhongMaterial||e.isMeshStandardMaterial||e.isShadowMaterial||e.isShaderMaterial&&e.lights===!0}this.getActiveCubeFace=function(){return oe},this.getActiveMipmapLevel=function(){return se},this.getRenderTarget=function(){return U},this.setRenderTargetTextures=function(e,t,n){let r=Y.get(e);r.__autoAllocateDepthBuffer=e.resolveDepthBuffer===!1,r.__autoAllocateDepthBuffer===!1&&(r.__useRenderToTexture=!1),Y.get(e.texture).__webglTexture=t,Y.get(e.depthTexture).__webglTexture=r.__autoAllocateDepthBuffer?void 0:n,r.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(e,t){let n=Y.get(e);n.__webglFramebuffer=t,n.__useDefaultFramebuffer=t===void 0},this.setRenderTarget=function(e,t=0,n=0){U=e,oe=t,se=n;let r=null,i=!1,a=!1;if(e){let o=Y.get(e);if(o.__useDefaultFramebuffer!==void 0){J.bindFramebuffer(G.FRAMEBUFFER,o.__webglFramebuffer),ue.copy(e.viewport),de.copy(e.scissor),W=e.scissorTest,J.viewport(ue),J.scissor(de),J.setScissorTest(W),ce=-1;return}else if(o.__webglFramebuffer===void 0)Pe.setupRenderTarget(e);else if(o.__hasExternalTextures)Pe.rebindTextures(e,Y.get(e.texture).__webglTexture,Y.get(e.depthTexture).__webglTexture);else if(e.depthBuffer){let t=e.depthTexture;if(o.__boundDepthTexture!==t){if(t!==null&&Y.has(t)&&(e.width!==t.image.width||e.height!==t.image.height))throw Error(`THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.`);Pe.setupDepthRenderbuffer(e)}}let s=e.texture;(s.isData3DTexture||s.isDataArrayTexture||s.isCompressedArrayTexture)&&(a=!0);let c=Y.get(e).__webglFramebuffer;e.isWebGLCubeRenderTarget?(r=Array.isArray(c[t])?c[t][n]:c[t],i=!0):r=e.samples>0&&Pe.useMultisampledRTT(e)===!1?Y.get(e).__webglMultisampledFramebuffer:Array.isArray(c)?c[n]:c,ue.copy(e.viewport),de.copy(e.scissor),W=e.scissorTest}else ue.copy(ye).multiplyScalar(ge).floor(),de.copy(be).multiplyScalar(ge).floor(),W=xe;if(n!==0&&(r=te),J.bindFramebuffer(G.FRAMEBUFFER,r)&&J.drawBuffers(e,r),J.viewport(ue),J.scissor(de),J.setScissorTest(W),i){let r=Y.get(e.texture);G.framebufferTexture2D(G.FRAMEBUFFER,G.COLOR_ATTACHMENT0,G.TEXTURE_CUBE_MAP_POSITIVE_X+t,r.__webglTexture,n)}else if(a){let r=t;for(let t=0;t<e.textures.length;t++){let i=Y.get(e.textures[t]);G.framebufferTextureLayer(G.FRAMEBUFFER,G.COLOR_ATTACHMENT0+t,i.__webglTexture,n,r)}}else if(e!==null&&n!==0){let t=Y.get(e.texture);G.framebufferTexture2D(G.FRAMEBUFFER,G.COLOR_ATTACHMENT0,G.TEXTURE_2D,t.__webglTexture,n)}ce=-1};function Ot(e){let t=Y.get(e);return(t.__readFormat!==e.format||t.__readType!==e.type)&&(t.__readFormat=e.format,t.__readType=e.type,t.__formatReadable=Me.textureFormatReadable(e.format),t.__typeReadable=Me.textureTypeReadable(e.type)),t}this.readRenderTargetPixels=function(e,t,n,r,i,a,o,s=0){if(!(e&&e.isWebGLRenderTarget)){H(`WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.`);return}let c=Y.get(e).__webglFramebuffer;if(e.isWebGLCubeRenderTarget&&o!==void 0&&(c=c[o]),c){J.bindFramebuffer(G.FRAMEBUFFER,c);try{let o=e.textures[s],c=o.format,l=o.type;e.textures.length>1&&G.readBuffer(G.COLOR_ATTACHMENT0+s);let u=Ot(o);if(u.__formatReadable===!1){H(`WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.`);return}if(u.__typeReadable===!1){H(`WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.`);return}t>=0&&t<=e.width-r&&n>=0&&n<=e.height-i&&G.readPixels(t,n,r,i,Qe.convert(c),Qe.convert(l),a)}finally{let e=U===null?null:Y.get(U).__webglFramebuffer;J.bindFramebuffer(G.FRAMEBUFFER,e)}}},this.readRenderTargetPixelsAsync=async function(e,t,n,r,i,a,o,s=0){if(!(e&&e.isWebGLRenderTarget))throw Error(`THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.`);let c=Y.get(e).__webglFramebuffer;if(e.isWebGLCubeRenderTarget&&o!==void 0&&(c=c[o]),c)if(t>=0&&t<=e.width-r&&n>=0&&n<=e.height-i){J.bindFramebuffer(G.FRAMEBUFFER,c);let o=e.textures[s],l=o.format,u=o.type;e.textures.length>1&&G.readBuffer(G.COLOR_ATTACHMENT0+s);let d=Ot(o);if(d.__formatReadable===!1)throw Error(`THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.`);if(d.__typeReadable===!1)throw Error(`THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.`);let f=G.createBuffer();G.bindBuffer(G.PIXEL_PACK_BUFFER,f),G.bufferData(G.PIXEL_PACK_BUFFER,a.byteLength,G.STREAM_READ),G.readPixels(t,n,r,i,Qe.convert(l),Qe.convert(u),0),G.bindBuffer(G.PIXEL_PACK_BUFFER,null);let p=U===null?null:Y.get(U).__webglFramebuffer;J.bindFramebuffer(G.FRAMEBUFFER,p);let m=G.fenceSync(G.SYNC_GPU_COMMANDS_COMPLETE,0);return G.flush(),await ae(G,m,4),G.bindBuffer(G.PIXEL_PACK_BUFFER,f),G.getBufferSubData(G.PIXEL_PACK_BUFFER,0,a),G.bindBuffer(G.PIXEL_PACK_BUFFER,null),G.deleteBuffer(f),G.deleteSync(m),a}else throw Error(`THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.`)},this.copyFramebufferToTexture=function(e,t=null,n=0){let r=2**-n,i=Math.floor(e.image.width*r),a=Math.floor(e.image.height*r),o=t===null?0:t.x,s=t===null?0:t.y;Pe.setTexture2D(e,0),G.copyTexSubImage2D(G.TEXTURE_2D,n,0,0,o,s,i,a),J.unbindTexture()},this.copyTextureToTexture=function(e,t,n=null,r=null,i=0,a=0){let o,s,c,l,u,d,f,p,m,h=e.isCompressedTexture?e.mipmaps[a]:e.image;if(n!==null)o=n.max.x-n.min.x,s=n.max.y-n.min.y,c=n.isBox3?n.max.z-n.min.z:1,l=n.min.x,u=n.min.y,d=n.isBox3?n.min.z:0;else{let t=2**-i;o=Math.floor(h.width*t),s=Math.floor(h.height*t),c=e.isDataArrayTexture?h.depth:e.isData3DTexture?Math.floor(h.depth*t):1,l=0,u=0,d=0}r===null?(f=0,p=0,m=0):(f=r.x,p=r.y,m=r.z);let g=Qe.convert(t.format),_=Qe.convert(t.type),v;t.isData3DTexture?(Pe.setTexture3D(t,0),v=G.TEXTURE_3D):t.isDataArrayTexture||t.isCompressedArrayTexture?(Pe.setTexture2DArray(t,0),v=G.TEXTURE_2D_ARRAY):(Pe.setTexture2D(t,0),v=G.TEXTURE_2D),J.activeTexture(G.TEXTURE0),J.pixelStorei(G.UNPACK_FLIP_Y_WEBGL,t.flipY),J.pixelStorei(G.UNPACK_PREMULTIPLY_ALPHA_WEBGL,t.premultiplyAlpha),J.pixelStorei(G.UNPACK_ALIGNMENT,t.unpackAlignment);let y=J.getParameter(G.UNPACK_ROW_LENGTH),b=J.getParameter(G.UNPACK_IMAGE_HEIGHT),x=J.getParameter(G.UNPACK_SKIP_PIXELS),S=J.getParameter(G.UNPACK_SKIP_ROWS),C=J.getParameter(G.UNPACK_SKIP_IMAGES);J.pixelStorei(G.UNPACK_ROW_LENGTH,h.width),J.pixelStorei(G.UNPACK_IMAGE_HEIGHT,h.height),J.pixelStorei(G.UNPACK_SKIP_PIXELS,l),J.pixelStorei(G.UNPACK_SKIP_ROWS,u),J.pixelStorei(G.UNPACK_SKIP_IMAGES,d);let w=e.isDataArrayTexture||e.isData3DTexture,T=t.isDataArrayTexture||t.isData3DTexture;if(e.isDepthTexture){let n=Y.get(e),r=Y.get(t),h=Y.get(n.__renderTarget),g=Y.get(r.__renderTarget);J.bindFramebuffer(G.READ_FRAMEBUFFER,h.__webglFramebuffer),J.bindFramebuffer(G.DRAW_FRAMEBUFFER,g.__webglFramebuffer);for(let n=0;n<c;n++)w&&(G.framebufferTextureLayer(G.READ_FRAMEBUFFER,G.COLOR_ATTACHMENT0,Y.get(e).__webglTexture,i,d+n),G.framebufferTextureLayer(G.DRAW_FRAMEBUFFER,G.COLOR_ATTACHMENT0,Y.get(t).__webglTexture,a,m+n)),G.blitFramebuffer(l,u,o,s,f,p,o,s,G.DEPTH_BUFFER_BIT,G.NEAREST);J.bindFramebuffer(G.READ_FRAMEBUFFER,null),J.bindFramebuffer(G.DRAW_FRAMEBUFFER,null)}else if(i!==0||e.isRenderTargetTexture||Y.has(e)){let n=Y.get(e),r=Y.get(t);J.bindFramebuffer(G.READ_FRAMEBUFFER,re),J.bindFramebuffer(G.DRAW_FRAMEBUFFER,ie);for(let e=0;e<c;e++)w?G.framebufferTextureLayer(G.READ_FRAMEBUFFER,G.COLOR_ATTACHMENT0,n.__webglTexture,i,d+e):G.framebufferTexture2D(G.READ_FRAMEBUFFER,G.COLOR_ATTACHMENT0,G.TEXTURE_2D,n.__webglTexture,i),T?G.framebufferTextureLayer(G.DRAW_FRAMEBUFFER,G.COLOR_ATTACHMENT0,r.__webglTexture,a,m+e):G.framebufferTexture2D(G.DRAW_FRAMEBUFFER,G.COLOR_ATTACHMENT0,G.TEXTURE_2D,r.__webglTexture,a),i===0?T?G.copyTexSubImage3D(v,a,f,p,m+e,l,u,o,s):G.copyTexSubImage2D(v,a,f,p,l,u,o,s):G.blitFramebuffer(l,u,o,s,f,p,o,s,G.COLOR_BUFFER_BIT,G.NEAREST);J.bindFramebuffer(G.READ_FRAMEBUFFER,null),J.bindFramebuffer(G.DRAW_FRAMEBUFFER,null)}else T?e.isDataTexture||e.isData3DTexture?G.texSubImage3D(v,a,f,p,m,o,s,c,g,_,h.data):t.isCompressedArrayTexture?G.compressedTexSubImage3D(v,a,f,p,m,o,s,c,g,h.data):G.texSubImage3D(v,a,f,p,m,o,s,c,g,_,h):e.isDataTexture?G.texSubImage2D(G.TEXTURE_2D,a,f,p,o,s,g,_,h.data):e.isCompressedTexture?G.compressedTexSubImage2D(G.TEXTURE_2D,a,f,p,h.width,h.height,g,h.data):G.texSubImage2D(G.TEXTURE_2D,a,f,p,o,s,g,_,h);J.pixelStorei(G.UNPACK_ROW_LENGTH,y),J.pixelStorei(G.UNPACK_IMAGE_HEIGHT,b),J.pixelStorei(G.UNPACK_SKIP_PIXELS,x),J.pixelStorei(G.UNPACK_SKIP_ROWS,S),J.pixelStorei(G.UNPACK_SKIP_IMAGES,C),a===0&&t.generateMipmaps&&G.generateMipmap(v),J.unbindTexture()},this.initRenderTarget=function(e){Y.get(e).__webglFramebuffer===void 0&&Pe.setupRenderTarget(e)},this.initTexture=function(e){e.isCubeTexture?Pe.setTextureCube(e,0):e.isData3DTexture?Pe.setTexture3D(e,0):e.isDataArrayTexture||e.isCompressedArrayTexture?Pe.setTexture2DArray(e,0):Pe.setTexture2D(e,0),J.unbindTexture()},this.resetState=function(){oe=0,se=0,U=null,J.reset(),$e.reset()},typeof __THREE_DEVTOOLS__<`u`&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent(`observe`,{detail:this}))}get coordinateSystem(){return L}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=Re._getDrawingBufferColorSpace(e),t.unpackColorSpace=Re._getUnpackColorSpace()}},Iu=`data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAABQAAAAClCAYAAAADDVANAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAFoiSURBVHhe7Z151C1Fee7vcrlczrOYOATnOEWMeh2jVw1q8BqNQ0QRx0RxHnDWRIkiMcYBBxwjmKAi4hCcB4KCA15wRBQRFAHRU9X7O+dwDlW9v8Pw3lW99/5Od73Ve3d1V1cP+/mt9fxzzttvVffeX/dbz66u+l//CwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAYE0goqvT5va70lQeQOnkYFLiuaSTg2g62Z/Snbe24wEAAAAAAAAAAAAAAAOAaNeNScujSEtaKiUkKflmoh3Xt3MAAAAAAAAAAAAAAAB6CG1u3JmUEMzsWypxPm1O7mjnAgAAAAAAAAAAAAAA9AjaI+9OSu7kBl8FKbmDpuK2dk4AAAAAAAAAAAAAAEAPoHTHvv4z/5jOJdp2LTs3AAAAAAAAAAAAAACgY0jLUxyGnr+U/A87NwAAAAAAAAAAAAAAoENIJY9mRl4TTbfdxm4DAAAAAAAAAAAAAADQEaTFiczEa6I0eYPdBgAAAAAAAAAAAAAAoCOYgddcZ9htAAAAAAAAAAAAAAAAOsC8rusw8JoLm4EAAAAAAAAAAAAAAOCGNrf/BWn5GtLiE6TkV0mLt5t1+uy4EJBK7snMuxCy1gEkLd9HSu4gLc4nJX88Oy/5VtLJk2ia3CEfCwAAAAAAAAAAAADAKCE9uTdp+V1mpi2kREJavsQ+rgm0J7kHayeINm5ZaEfJj/CYnJTcSVp8jrR8IW1u3Dl/LAAAAAAAAAAAAMDaQbT7JpRODiYt3kFKHjMzTsRJpOXppOXZpOXvSclLmMkyLP3aPu8xQ2nyj45r4JaZPRfoFVtKd+zL8ocQ0dUL7Sj5RRazXBeSTv7NGJT5PAAAAPwhLR5AqXwdKfEh0vI4UvJLpOV3SMmfkha/nf3AJKaOe/FwlCb/aJ83WG9ITf6OfU+gdpRO/tq+/rFgffGS+F4hlxLP5TE+Eq/I51vFfNzmyFNBSu4o5Noj/5LF+EjJ/8zniwlp+S7WHx9Nk/9bzCd+y2KqSolt+VyroFQ+g+XwUSr/qZBPi/9mMV7a/mf5fLFofr8V/17IZ96EYzEe2iP/Mp9vGaSSP2XH+0jJrxbyafEKFuMj1DOA9OTmlMpnkZJHkxK/IC2vYF+U8WltDEDS4nGO818h8Tk7T11ICcHzN5ASv2BtaHkGi6uu80iJ59um4rpDKnlU9nq4lqfM7gviAlJiIzeI3z37bM1r1+IsU+RSKj6QFSrpjn3tfH0hdOHD/99H4v/lc/UF2pzckbR8EWl5/Pxv61xS8o+k5a55v6ek5PbsxyAtzyElf5KZ8Kn8J0onD7Xz9YXQgxdTTLIYH6nJ3+XzDQUiuqr5nEmJw0iJb8yWX3Cc39g0ooIZhm0Ymg9IocqCAbjIBwOwBjAAc/kC18GxaH6/hQG4pQjPxzIolQ/KPsv+6zGkxf1JJTezz2GwEO3eh5R8czZ4s78U66G1MADNlzYzavj5r1agmwMp8WGWu5n+tZCftl3LEeMvJbaRTl5ORNfI518nZjN/5SlhBn7ifNLyvTSVt7fb6ZLQhQ//fx/1xwCcz9Z9d2b0sn76Kvv+nEqpfLrdTpeEHrysmwGY/Sig5JdJC83OZR0U6JkYGxi27ZENEux2oXYEA3CRDwZgDWAA5vIFroNj0fx+CwNwSxGej2WYsQ/rT+8lUtLid/Ol1N5rxjd9nuzCoM2Nu8xf61X85NZK62EAmi8pP/dqUvKPdr460Ob2u7LcjWSt/zdN/i+PaaDZzIdXrJMRSDo5NJsJaV+LUMpe0RYPsNvtgtCFD/9/H3VvAM4L+hN434LpQkqTf7bb7YLQg5d1MACJ6GrZgFWJn7H+r5s6LJjrAMO2/c+r+YAUqiwYgIt8MABrAAMwly9wHRyL5vdbGIBbivB8LGOYBmCpLqJUfLC3ZiBN5QHznVEvd3R+HbUmBmDmVtvnXl2B1sgjLY5luetIya+z3KENwIWy11uTl9ntjQkicdOlG8OE1R5SySF2H2ITuvBpdk/t1gCkVDwtmjlgXhO2zPvYhB68jNkAnL0lIN5EWl7M+r2u6rBgrgoM25wifF7NB6RQZcEAXOSDAVgDGIC5fIHr4Fg0v9/CANxShOdjGSMzAOcSm6Tlp3y+E61CJK9NWpzIO7r2Gr0BSETXdJy3nwLdIIjkn8xesXW04avpZH+WP5TB6JKSP6LNyZ3sNodOtgZDF4N7JT9q9yUmoQsf/v8+6s4ANJ8D70/LytYR7G4maOjBy1gNwNkPhma9T0ef11mBnodtAMPWoQifV/MBKVRZMAAX+WAA1gAGYC5f4Do4Fs3vtzAAtxTh+VjGOA3Agr5AU3Fb+7yjQdPkDmu8xt8qrYEBmM3uss/bT0ocZuetC+0R+81er3W046ffE21ct5CbNq4735DAjg2o5NB8m0NmVsR1ugzAkXafYhG68BniDMDGRU8TGWNpKm9n9ykGoQcvYzQAs3XiGn2nR6wOC+ZlwLAtUYTPq/mAFKosGICLfDAAawADMJcvcB0ci+b3WxiAW4rwfCxjDQxAo91m+SOzBrN9/q2S7Vyi5E5Hh6CZ1sAApGs4zttXr7bzNoH0xi1Iix842vGU+C+WezrZn8eFljhx6LsFz2YFt7jeX1Wl8hl232IQuvBpZpbENwDNQ5/3I7LMrtIkr233rW1CD17GZAASbb8eKfkV1kdorzosmMuAYbtEET6v5gNSqLJgAC7ywQCsAQzAXL7AdXAsmt9vYQBuKcLzsYw1MQAX+hWlyUPsa9AKpJO3kZZXODoB7dXoDUBDgBl3T7RzhsAYi5kJwNvL6yLS4iTHv8+kJo9hedPk/SwuuMT3zWDZbnsokJbH83PqQtmOSve3+9c2oQufZoPvuAbgfOZnyvvRgZT8ot2/tgk9eBmLAUib4m69+FGg7+qwYLaBYVtBET6v5gNSqLJgAC7ywQCsAQzAXL7AdXAsmt9vYQBuKcLzsYw1MwCNriAlX2Bfh6CQFu9wNAxxrYkBKD/mOPfqatnoonTnrbMdaM3O1Ep8g7Q8jrR4J2nx+Oz/ia5eOjBVcgfR7psU8mXx4jcsNrzONrMZ820PAUqTBzvOpTsp+QfSk5vb/WyT0IXPoAxALU/mfehQSh5u97FNQg9exmAA0nTbbQL8ULQe6rBgzgPDtqIifF7NB6RQZcEAXOSDAVgDGIC5fIHr4Fg0v9/CANxShOdjGWtoAM4l3mFfiyDM/zCu5A1CDq2HAag37us492pS8iN2vi4gldyT9W1L4r9ZvBb353FtSPzWNiD7Dmn5GX4enesMs3Ol3de2CF34DMUANBvZ9PD5cMXC7I9B6MHL0A1AszYJKflj1i/IrQ4L5gUwbD0U4fNqPiCFKgsG4CIfDMAawADM5QtcB8ei+f0WBuCWIjwfy1hfAzDT8UHXBZwVhXKHoyHIrbUwAA2k5acd579Ku/o0w4108m+OPs6Uiqd6xYdUtpbZJTe02+8jZqbdfJtyfh6dS3zS7m9bhC58BmMAKvEh3n4vtItUci+7v20QevAyeANQy/eyPkHl6rBgNsCw9VSEz6v5gBSqLBiAi3wwAGsAAzCXL3AdHIvm91sYgFuK8HwsY80NQPM9/Lx9TWqRvfaIotBX62MAUnIdUvKXjmtQrql4mJ2na0rXDFTyEtdrpKXxoWX+9ii5jt1+3yAtX8L63iel8rV2n9sgdOEzGAOw9V2yG+lCs2u53efQhB68DNkANOu79nBGaL/VYcFsgGHrqQifV/MBKVRZMAAX+WAA1gAGYC5f4Do4Fs3vtzAAtxTh+VgGDMBMR9rXxZsez+zos9bGADQQbVyXtPyC4zrYuoj0xv3s46tAqXwg6eTJpJOXGjOHUvkPNBWPMDc9O7aM7DVFlTyKtHwR+79lhYcS3+TxYj8W156+YLffN2brK7J+90mX2wVWG4QufIZgANJU3p633TeJ7wWdFu9g6T2kikZiANI0ucPshxNHn6BydVoww7D1VoTPq/mAFKosGICLfDAAawADMJcvcB0ci+b3WxiAW4rwfCwDBuBCycvta1OZ+WLQKAr9tVYG4AKaygPM1FPSQlvX43QzQ8yOXwXp5CBS8kuOfEUp8TNS4jCinTewcxhIiweQFso65vksLk3ewHIvjZf/xOLakhL/YrffJ0jLc1mf+yYldxoT2O57SEIXPoMwANPk2bztHkqJD9t9D0nowctgDcBqPwZBtjoqmGHY1lSEz6v5gBSqLBiAi3wwAGsAAzCXL3AdHIvm91sYgFuK8HwsAwbglq4gnTzJvj6VIC0+7kjYnmbrDF40f6CcPvsQhyh5gn0t2yZ7cBoTzEjLF7W9w26bZLvJKvkT9v1YJWPwlLzqyTfvENqsbcnjMrOS5zYGojNenMZjW5KaPMZuvw+YzUpYX/urc9r82whd+AzCADS7bLO2eyqVHGL3PxShBy9DNABpKm/H+tGqhCIlRLY7u/khiD2LB6SO7u8wbGsqwgCHUvkg9j2B2lGktWJdsO+Wl2AA5vLBADSCAVgLGIC5fDAARyKhzRuL9jVaCWm5hycLpotJy8+STl5mZhrabYNqZH/02Sw5dn13mddl7fi+Qzo51HEuvjrZZfKQli8sxhULpyxmc3JHR77yeDN7QouUx7YgM0tDJTez+9A1NBUPZ32to2xdRXEp+/fQUvLr9jmEInThw//fR5EMQC1P4W17SokN0uJ89u9tqKWZHqEHL4M0AFPxAdaPYMo2GTI/0BxJWjzWdY8HfsCwbaCODFswPvjfiY9gAObywQA0ggFYCxiAuXwwAMcjJc4y+3nY12kpLElzXWEG3/aNDtSD0h23Wr34vni7fVxfIS2P4v2vrbOJdt2YtaHkV4tx4lUsZqkJ6YqXL+ZxLUnJr9jtd81sbUZHX300FQ/fyjd7pfRCFhNU4p3FswhD6MKH/7+PIhmA2UDebttDOUN2vp7g8SwmpJRIaCpuWzyL5oQevAzNADSGXCsGvpJ/ICUPj7GRy7oBwxaA7uF/Oz6CAZjLBwPQCAZgLWAA5vIN2gBMXjr/e+yjjiQljyYtP2P2F4i4ye5R9nVaiiNBA4kTa01DBKWQlt/h19mhNHmIfWzfIC1fzfrdXKfzdiY3Z3GbG3fmcfJUFrc8/lssri2l8pl2+13CZ1Z6i21yYgb7pOV3HbHhlMpn2e02JXThw//fR5EMQC0u4G17yPHqFaXy6a3OrFXi52bzIrvdJoQevAzOAAy9JqqS282PK3Y7IAwwbAHoB+xvyEswAHP5YAAawQCsBQzAXL4BG4BDY1aLyb9vfTkllTzabrsUdnB9vcbObUN6cu9s0wdjJqTJP5uZaw7ndBhK5evs8wsN7ZF3d1znMn3WPr5PZLv58j6HkZJHs/a0fJ8V8xMWk+68Nds4ZG/8T1m83v5npfHBJS7t0+Bqvu6ko5+V5bw/mCnL2YxhHh9IxmAS97fbbULowmcQawBmyw3YbVeUEomdb8F8U6H2/qaU/KLdZhNCD14GZwA2NYLzUvJHq2Zpmk2fsl3dzY7wplg1ppP9LB6UNu5rn2ObwLDtP7S5/a78e9JfFfpOG9e1/7/Xmsrb5/sfE/a35CUYgLl8MACNYADWAgZgLh8MwE6YLSuWvQXVYOxXIiVk5WXE2MG+Mmu9LFlvKXvV0gzwlZiwY4et1ncBNrPAHO26peQf7eP7RKMCooqsGXuU7tiXxShxWD4mi1PJISxub/ybWHzTh6ifCsV2l5jXaR3985B4vJ0zT8kal6F0sZkVardZl9CFD/9/H0UzAB1tV9YZdr48NJ3sT1pMHceFkZKH223WJfTgZUgGoHnOs/brSsmP2vkXZNdYiQ9nMzjt44auyAUzDNumat+wbT4gjazcOkONB6SxtWSs0jasL16CAZjLBwPQCAZgLZrfb2EAbilyPTM2sklxSpzJrmtzHW+35cRxoIdEWvbK73y3WsmPGY0iGIDJPzraLZV9fF8gLQ+0+9qCPuNol7+yq5J7sjglvsHitjS5N4+XX+RxLamqk98yjQufFa+oE8lrk5K/ZMeF0xlEdDW73TqELnya/Qo0BANQnGTns6FUPI0fF0xXrDKgqxJ68DIsAzB5A2u/lsQn7NyGbGd4LU7i8SNSxIIZhm0ARfi8mg9IIwsGYC1YX7wEAzCXDwagEQzAWjS/38IA3FKE52MZszX2HBt39UM/mL/Zdhxp+W5KxVOJdt3IPocFje8rLlV51rGDvCReyfKZqY3ZTp927OjUvgHo99rsr+zj+0LldQybinbvY7Xr2rjj7HzMLC5bM7DsFcdz7J11srXrlNzhiA2vNHl/vu2uaHyDmk72t3PaZLtVtvqjgfik3WYdQhc+4zcA5bfsfC6azzJdql2udQh9CT14GZQBGGaW7kWudRnn5uJljvhxKWLBDMM2gCJ8Xs0HpJEFA7AWrC9eggGYywcD0AgGYC2a329hAG4pwvOxjJnR5uhTv3UGqeQ59rkYzCaZpMSG45h6UuJMuw0GO6iqlDiL5TIFoZKXsNhxqnUD0FD5C+F4XbUPGFOO9bUtqeSQQtubG3dmMZn4rsmUTg7mcVs6ksU3foj4KNzrq3VpXvjs3QF4GZTKB813luQ5QijA2p2hC581MABPsfOV0bKhcGHTdTVDD16GZQAGMOfTycEsr5afZnFjVcSCGYZtAEX4vOLWEgEEA7AWrC9eggGYywcD0AgGYC2a329hAG4pwvOxjIEagHOJ882sQHZOU3n7wG/CvcRuo4DjgGpK5TMKecyaayEGCMNRLAPw+Y62izI78tHOG9jH9gGvdQybi+80y2PmEg/gsUseaKl8oCP+4yyuDaXy9XbbsWle+MgD7JxlNC9uV8hnlyQHS78nlcQMQEdMVQ3CAPyuna+M+U5Z9Qcbq1W5Ly5CD16GYgDS5uROrG1/ncvyavlWR9x4FbFgDlKPwbBt/fNqPiCNLBiAtWB98RIMwFw+GIBGMABr0fx+CwNwSxGej2UM2wCcK1tOzBoP0u6bZG8e2rF1ZCaQ0e6b5PMXYAdU07lEdJWtHERXIyV+5ogbs6IYgAZS4l8c7S90oXl10j6mLwTfhXCZXLNSSwsX8RuibdcqxJo/vNJXe8UFPD4zKy7msaElfpNvtwuCFz7pjlstMwVJy6NYjlAys5Q3t9/VbrMqoQsf/v8+GoIBWBy8zPIlB7lmFhmymbuz3UYduQJIiQ/bbVYl9OBlMAbgss2SqsoqFs26jKTllSxuzIpUMMOwDaQIn1fzAWlkwQCsBeuLl2AA5vLBADSCAViL5vdbGIBbivB8LGMUBuBMF9ubq2XjYy1/74j1Vyo+kM9dgAVXkRLPLeZIXsZixq9oBqDB7EaXW2h712zjiuTlZvMEO7ZPZAtg8mvXjpS8xNH+ySxuIccfBqnJY1jc3vwfYfHmvX07rg2lyYPttmMSvvDJZpFcXrY2oPmBgbQ8leUJp3OMgWu3W4XQhc/4XwG2Bi97X80vfTV4tjNwi68YWssFVCX04GU4BqA8hrXtJfE760dD8/cd4ceTnilSwQzDNpAifF7NB6SRBQOwFqwvXoIBmMsHA9AIBmAtmt9vYQBuKcLzsYwRGYBG55jPtnB+e+TdyyckeemifN4CjuBVuoyIrlHIoeRPHHFjV1QDcKiQkh9zXLvWxNrX8rN2TEGOgpC0OJbFLeSYtWY26mBxwSWOtduNSfDCZ7HOgZJ/NMsH5P9vgdk1ibQ8j+UKptW707oIXfjw//fRAA3AVD597/8lb8v/Xx7SyUt5roCquC5lntCDl8EYgFqewtr2kniHlS/GzvD9U6SCGYZtIEX4vJoPSCMLBmAtWF+8BAMwlw8GoBEMwFo0v9/CANxShOdjGSMzAI2+zc6xMFZqopK/NR64Qkr+pHD8VNyWxayHYABWgLR8r+PatSShWPtKfpXHFcQWOZ+/2uuefmsMK2u9RSK6JqXJQ0jLJ5ASzyMl32xeR2bHNtPufJuxCV74mOu4+D8lziybyUqb4m4tbyzENnhZRejCZ+1mAJqZy3v//0pKxdPy/5+HlDya5wsksz6G5/IJoQcvgzEAmy/xcWAhn5bHOWLGr0gFMwzbQIrweTUfkEYWDMBasL54CQZgLh8MQCMYgLVofr+FAbilCM/HMkZoAJoJES9r5TytPTu2YIGrpOTRheON4WHHrIdgAFbAbGDhuHZt6RzWvpanO+Isif9ix81eQXTEZvqsHe/CrDM3KxhE6sjhrxozlkIRvPBRIin8v5Jfzv9/HprKRzYzyVao7OZYQujCp9m5DdEAlK+x/j81SxzkYxYQ0VVJi9N4zkBS4hdl5rOL0IOXwRiAZkaY3baPaPc+Vr7zWcw6KFLBDMM2kCJ8Xs0HpJEFA7AWrC9eggGYywcD0AgGYC2a329hAG4pwvOxjCDGWO8ktNkJuHCeKnk0j/NUKj6Yz7kFC1wlJZ5fPF58ksWsh2AAViDIl7eyxH/z9uVOHueQY2dYs0Ygi9urwgBpGfNdfZoVDjO9284di8b9twsfs3O1HaPkW/Ixedo1ko0BJe5vt1lG6MJn/QzA5FAWY74Ppa+C794nm6lrHxNKSn7RbrOM0IOXwRiAVe+jTonzC7nW962BaAUzDNtAivB5NR+QRhYMwFqwvngJBmAuHwxAIxiAtWh+v4UBuKUIz8cyxmkAZmITjLKNd3mcj86wc2Y4ApdrKh5WPL7BDWzYggFYAaJdN3Zcu3aUJs8utK2Sm7GYMpkZabTrxoXjzau9ZQMfszgnyT/Jx6+CpuIR5jVllquyigPpmLRQ+LgGqGaB+VJjlbT8lOOYMMoMycnN7TZdhC581s4AVPIFPCb7GzzTXl92AanknuY1eHZMKCl5uN2mi9CDlyEYgPP135ps/lBY26T54HXAilQww7ANpAifV/MBaWTBAKwF64uX7Gdo03soDMA6tFAH1x8/wwCsRfP7LQzALUV4PpYxYgPwcpomd7DO9VWOOA+J1Dm24oErpJJ7Njp+PIIBWJHmD4qKUsnNCu2mk4NZzFKJz+ePz3Jo+Vc8btGe/JpZv4zS5I2UJm8wBmT26jDtuL6dZwHpyb0b7eyzObmTnTMG8Qofoex7zAIiuhop+UN+TDCd4bxJWjT/Pq+7Abhs8ML/BheQFo8lLa/gxwTRFaSTJ9tt2oQevAzCAPT5IcWtLxTyafF2R8x6KELBDMM2oGJ8Xo0HpJEFA7AWrC9e8nmGVhEMwDrEq4MrCAZgLZrfb2EAbinC87GMERuA5m/7Q4VzTXfcisX4ajrZP59zltgOWqV0x622jiV5bfb/66NRGYCkkr/Ndg40s3AyE0ZsyxYSN8bWNPlzO94HSicPdVy/0DqBtavlpx1xy5UmT+F5agxYM6NKPM7OZTDrndWeCWjNcoxF5MLnItvMXZCZEa7Xh8PpM3abNqELHxiAlpQ4LB+fJ9tgx44Ppsx8vpfdZp7Qg5dBGIB75N1Zu14q7mBOWh7FY9ZEEQpmGLYBFeXzajogjSwYgLVgffGS5zN0pWAA1iFyHbxcMABr0fx+CwNwSxGej2WM2wCUO82El+L5yotZnI+UfEE+3yIpD1wmoqtuHdu80ByyRmEAmoKo4vvlnzK749rHV6X1P9acMZ21V/dGaf7w7JmERFdvUACdTJRcJ58vyzmVf+OIXS3rl4FYRC98jIFq3QAXzA3UMBuruJTK19lt5gld+MAAZLrCzPbLH5PHbBjjOCaULiQSN7XbXBB68DIIA3D5hkhV9L5CPvNDE49ZD0UomGHYBlSMz6vxgDSyYADWgvXFS97P0BWCAViH6HXwMsEArEXz+y0MwC1FeD6W0bqn0L2eWDxf+V1HTHWlyRvy+RZJeeASFY6dbruN/f81dep8Z8i/z/44hyDXdMqBQVo+wfFZlEvJHxPtupGdpwq0R+zH8gVTcihrTydv43GV9R6eT9zfEVdNmZnFXwuutaadkj+x88Sgo8LnU/lj8mSvXjd7zW2ZzBoMhf7mCV34wAB0anf5q+Dy2rOZyuyYQBLfy//QlSf04GUQBqB53tnteokVzB/nMd7aRVoeSSp5Dns291klG92EBIZtQEUY4GSDOvt70qqa3TtZ3x0xHjqd969F0e6b5PsfE8e5e0j8oJArlf/AYzyUJv+cz7eK0rWwq0iJpJBLJfdiMT5S8qP5fDHpqA52CwZgLbL7AOuLj1g9AwOwA9bAADzeOt/PO2J8dGQ+3zwpC1qqwrFhFofubGfTdab2a7lK/qjKOmkuGhctLil5NGtHb/8zFuejNHkIzyk+x+K8JL7Pcm5u3JnHVVDN69+EzgqfVL42f1yexubJMpmZoCXrLYYufGAAluoiezfSBcZIISWk45gwUvIjdpsGGIB1FLhgVmJiao98TrCXFj4vGLYjYv6Du/35VFfIGYDWgHTMzP8G+DWoIiXOsnIdyGJ8pOR/5PMtI1t7uVmNYm8q9DAe4yX2A30sOquDXYIBWIvsvs764iP2fGxWz8AArMX4DUBxQeF8lfgQj/GQkh/L55sltYNWqHBsUwPQ+mUIxMG8kprtemt/HlWl5BF2zqqQTl7K8tWW+Lid30BKfIPHVhU3VEiJ5/G4OhJvZ7lrufri/naetumw8LmcpvKR+WPzkBYnOY4JpXNcr72HLnwaFtfs+9oGvF0f1TYAzbGnlc7GS+WDSItNfkwgqeQQ1iYMwBoKXDC7XmUAW/Tu84Jh2ytgAHYDKflHdv6VZZto8gAe4yGzjjLtvEE+Zxlm7Sh2vI+U+Hkhn++bR7aUPDyfLyYd1sFcMABr0bvnIwzAWgQwAN9l52zKzBMTjzMzrLPxI2/TRxcXcit5hCOmupT8Yj7fLKkdtFyXF45tagA6ZkWB9iEl3sQ/C0/VfBXYQKl8euPZO2nyRjuvofEmAa5Bf9PFN/OaytsVcycHsZhVSuU/5HPEoNPCR8lLaFPcLX/8AmPQkZK/ZMeEkjGTia5SaDNw4QMDcIUcs3wXZDtv2/HBJDbNbIVCezAAayhwwaySR+XzgSK9+7xg2PYKGIDdUHGtbbfs12ibLEmzVyevMubNAN+s4ec41kPitGJO+Swe46VX5/PFpNM62BYMwFr07vkIA7AWfTQA8xBtXLfRRCtuADbzNrT8Tj7fLCkPWqrCsc0NwBPz+UAcGi3ou1Aqn27n9cEstM9yVtO3SE/uY+czNH7AZZrcvJhzcjCPaaTCTSczsHjMcjWYgVmX7gsfcX6Z6WxMVVJigx8TTIW1E0IXPjAAK+mF+Rx5SMv3OuLDyHyvcqY9DMA6Clwwz3aq/3890avy59YH+vd5wbDtEzAAu4GU/Ck7/8oSaSHX5sZdeExt/T5bizF/X8v6Ki51xPpLiW8U+t70LSAlnp/PF5Pu62Bb7Hm0RPLX/HgPwQCcK/DzEQZgLebfad6n6mrXAGy61mloA1CJn+XzzZLaQcsVegbgf+fzgfYxJgr/HGpoyaycKniaAGeb12fNK392ngXNjbqs2GFrizRf+89W8VWOeRun8bil+rSdo216UvicnM+Rh6biEY74cErls7baUvIr7P+9xAxAR0xVrY0ByL5DeVp9FTz3ChPpjfux//cRDMDmBXOflCbvz59bH+jd57UnuUc+H+gWGIDdkG0uZZ+/j3JLYZh1oEnLK1hMH6XkMYXroMRhLMZHqXhqPl9MelIHdyMYgHOFfj7CAKxDcwMwO978PYfWu0nJL5sfbXibXgprAFozsWdJWdBSwQAcODRN7sA/h1r6tp3bB+NGO3Ka78QrKE0enA20p9tuYx/nYraLnjiMlHwLaXGs141ByS+RTp6UL2rztDKzjC65YaEN3weIkj/KHx+D+Y2N96WqQhU+qfhgPk8eM0uMxQdTttbc32ftlH53q4oZgJgBWEXZq+AlG7PMftio/4rVan03231YJ092/F91wQD0v9/1WTAAV8tjgAPaBwZgN5AS32Tn7yPr7yjImzxRlLy00G8lj+YxHorwzCujN3VwF4IBOFd3z8fQ99v1NgB7LiXOLJ6vfB+L8ZGSX8vnWyTlgeWCAThwKN15a/451NKpdu6qlM6i8VzTYhmzwXq2U9q3WTta/CDb2MMy4mzmv7LyfjbVHrFfoR0t38pilmt3/vgY9KzwKX8dVMmPOOLDqfHsPyNmADpiqmqNDMCZfuXamMVg1onMTEJ+TCiZV2iaLewLA7B5wdwnwQBcLY8BDmgfGIDdYO797Px9ZK1PTVqewGL6qFQ+0Or3GSzGRx3OKO5ZHRxXMADn6u75GPp+CwOw1yq86Rdg7Hl8Pt8sKQ9aJhiAA8cUb/xzqCP3DrxVKC2ElHyzHRsC2tx+V1Lyo9kswRWLHuehPfLurI8hlCb/p9COlq9hMasUeV2lfhU+ZnOGyf75fAvMazI1XqmOLGYAYgagl8RJ9sYsC8yO0c2uZ8uCAdi8YO6TYACulscAB7QPDMBuoFS+np2/j6y3H8zmOiymf7os/+py1u9mr8btsfPFpF91cGTBAJyru+dj6PstDMAeS4l/KZ5vwxnfrrfnWNBywQAcAUH+cNLk2XbeKmQ749i5FiL5J3Z8bIh23oBU8hz3zMFA2pzcsdCmWTPAjlkpcSltbv+LfJ426V3hY23OkIdo9z7ZpiH2Mb0RDEAe4y22XueCxkVNm4IB2Lxg7pNgAK6WxwAHtA8MwG4gLR7Lzt9L4vuFfHvEfjymdyosFWQ28HPE+OhX+Xyx6V0dHFMwAOfq7vkY+n7buFaGAdimnmidr1mGyo7x0Wvy+eZJWdAywQAcAaTFK/ln4SkSN7XzVoF08jKWK1OzHaFJb9yS9MZ97V18qzCfFWleF/4C71cLInntQvtafobFVJESgvTGLfK52qKXhY+Sv1z6OqiWu9kxvRAMQB5TQ0t+hJitBeo4pmvBAGxeMPdJMABXy2OAA9oHBmA3NB4vKXkJy6nkT1hcn8RfW262TrOSX8zni00v6+BYggE4V3fPx9D3WxiAPZUSiZkstXWuU3l7FuOrqXhY8QrObmg8sFwwAEdAtradkn/kn0dl/audsyqk5XmOfERTeYAdu4qZ6SffQ0r+oZBLye2ZAbC5cRf7mDzZzrHZ68jZDsC8T+3oW6wfSvzCEVdNSvw8f6Noi/4WPuKkfN4881/ce7hTHgxAHlNHYrNsZ3Aiuhop+UN+TMeCAdi8YO6TYACulscAB7QPDMDuIC0UuwY+YnVUjeVjokloM9Yo9FfJL/I4H4l35PPFpr91cATBAJyru+dj6PstDMC+SryqcK6pfC2P8dIV9r14lpgHLhMMwJFgBs7886gicZrzi1QBSicP5fmynOfbsaswfyA8j0vJy4rHZa8gHGk2HOGxEWT/IhrC2Vfy6/mcbdDvwke8PZ87T7buI4vvWjAAeUxNKSEp3bFvPv8CUsnN2I8DXQsGYPOCuU+CAbhaHgMc0D4wALuj+Y9S4vOFfNmSNT17xm3Jvo9kP9g3qHW6NRwM/a6DWxYMwLns73W852Po+y0MwF7qIjOBYes8s3Xt5cWOOB+dXbx6cxyBywQDcESQFo/jn8kSKfljU3DYeapidrVhOWfi76YvgbQ8ypFjiZK3kRJvKp19GE/nOc7l1Y44fyn5UTt3SHpe+FxJqXhaPn8eUzQ7julQMAB5TAMpcab9Wv2C2bIADWddhBQMwOYFc58EA3C1PAY4oH1gAHYHafkpdg28JDbt5Xcolc/icZ3rQnuiACn5Fkecpzbul88Zm57Xwe0KBuBc3T0fQ99vYQD2UEo8r3CeSr6AxfiL7wBscAQuEwzAkUHp5K8rbZig5MeIkuvYx1fFbPDBci5Eu/ex48tofMPy0+mZWTGVtyMtLnD8v6fEAxznEyDvlryMVB/6X/iYneU27ptvY8HslXdxJj+mK8EA5DENpeSX823kma/veSU7pgvBAGxeMPdJMABXy2OAA9oHBmB3kJYvYtfAV0ocxvOK77G4TiUeW+gf0VUaz2JRcqfJk88bm/7XwS0KBuBc3T0fQ99vG4+nYQCG1nGFc8zumxX8mVWy3jzcggUuFwzAkUJq8phsPTyzppyZMTNbI/BkSuXrzOdsx/tCqXw9//wzfcqOLYOIrklKTBw5Qupi0sm/0TT580Lbmxt3brZWYPKkfL4sZ+XXmL10oN1OCAZR+JhXYcpeB0137Ju9Lmof04lgAPKYAFLyiHw7ebK/aTu+C8EAbF4w90kwAFfLY4AD2gcGYHeYH7ubPe8zA3Bib3ZnagrS8tcstgs5Dcogb7pUHiu0xSDq4LYEA3Cu7p6Poe+3MAB7JCU/xs5x9uYij/WSmJbuE8CDlwoGIKhF9l47+/yzG8iD7dgySMu/Z8eHkjE/p+IRdpt55jvLns2OXSazIYnjHM3uvaTlLhYfRHymYVMGU/hkr4O616icrXtpZgo6josqGIA8JojMLL9SA9zMEnQcE1cwAJsXzH0SDMDV8hjggPaBAdgtpOV32HXwlRLfYHlna97+ksXGVCpfy/o1+/Fcs1hvJQfZuWMzmDq4DcEAnKu752Po+y0MwJ7IZf6ZTUobjQ0XEifaubfgwUsFAxBUhmjXjUhN/jdp+WL+2WdyL0xZAmn5PkeOJvquuYGVrR9WBil5eLZNN89n693mGrDjZ7sw/9gRH0ZKbJjXlu12mzCswqe4UHYes1Ygj48tGIA8JpTM7OXknvn2Fpi/884HSDAAmxfMfRIMwNXyGOCA9oEB2C3Bdu51vNZlZnqQlu8lLS9j8a1KXEAqeTTvD12FlPwRj/eVuJRo27Xs/LEZVh0cWDAA5+ru+Rj6fgsDsAdS4kP83CY3D/a2Yzo52M6/BQteLhiAkZgtXp9Nmz8u28TAvIrrmEnWN7JZcmny/orvrb/YPn4ZZiFLRw5PmUJFHh7mtebkKaTkMaTlGfP8Zo2TU7ObqrVQc57mC0FX0nlEl9zQbrsugyt8HK+hLMiMWTs+qmAA8pigusjMhsi3uSBbz9MY5PyYOIIB2Lxg7pNgAK6WxwAHtA8MwG5pPm5ayMyqK661t4D05N6k5Sn8mMDKllURb7fbX0BafI4dU0tLZrFEZHB1cEjBAJyru+dj6PstDMAuJS6gVD6dndds19/TeXwNKXlJfkdhBjtguWAAtkw2S0WLT/JrtaXPEG2/nn1cHyAtPu7ob7lox/XtHMswO92yHH56l53TRTZDL5VPN69ZzP4QN25hx9Ql+/x4v1pS0XhpwgALnytKi+PZwqonOY6JJBiAPCawlPxh2YOPppP9s90U7WNiCAZg84K5T4IBuFoeAxzQPjAAuyf3o3FzpfJZdv48NJV/M19L6njS4gfZWsl2jpXKlk45h5T4ppmxku1MublxF7utPNka4ixPTXVoNOQZYB0cTjAA5+ru+Rj6fgsDsAuZH26St5W9eRj4Tcej7PwFHAcsEwzAFiHaeQPS8lf8OjGdG3J2V1Myw6zOw956GK6C0uQNLIePVgyWaSoeTlr8V/YaYeE4MTH/Z8f7QLT7JqTlt1if2ten7b7UYaCFz+7y10G3Xy/7O+LHRBAMQB7TikoXDac0ebYjvn3BAAQtE/rzijnAAe0DA7B7SInnsWtRX2bt25fYbXRFVuuaH+B4P+vJbEhYsq5zbELXwUMGBuA8X8TnY+j7LQzA2BIn0lTe3j6XBZkxyI6pK/OjzYq/MX7QUsEAbBFS8ov8GpVIyS/Zx3dF9qW2+1dJQtMeeXc7Xxnz1xoceSrKsRMO7UnuYV5hqParqPgfSuUD7RzLMK8Ckxbv7Hjzibfa/fIldOETyQA0usjsvJdvewFtTu6UTZHmx7QsGIA8piWl8nX5tvNkMxns+LYFAxC0TOjPK+YAB7QPDMB+QFr8hl2PRhI/yN5cIbqK3VYMKN2xb1Ynhlq7akviFXZbXRG6Dh4yMADn+SI+H0PfbwdtACp59MwE7KXMTOuvz5f7em+29vyKNzdny705rnFdpeIDdhsMdtBywQBsiWwHL3Z9Vmnjfnae2DS/mcrT7ZzLqL2DmhIfduSqOyPvV9k6hyr5W9Ibt2R5ia5OWj6BtPyC49hu1PBGHbrwiWgAmvvMaWZdhXz7C2gqHxl/wWwYgDymNV1uPuN8+wvma200Gwz7CgYgaJnQn1fMAQ5on8b3PBiAQcjMOvt6hNFF2aBzKh5mtxmabKM/LV9iPkdHP0LoQrvNLgldBw8ZGIDzfBGfj6Hvt0M2AMfC/M3Pb7Nr20gVZv8Z+IFLBQOwJYyZx6/PCin5ZjtPbAItVvlEO28Z2ayt7B16lqNcZsdeazde0uL+LK6+dmUmkxJnzRZFZv/fD03FI/LXwIfQhU9cAzD7Wzkm334e0vKFLL5VwQDkMS3KzPLcFHfL92HBbABTacOiMIIBCFom9OcVc4AD2gcGYH/Iakb7moTUbJOOY836bZTKZ2Tr307l7ex+VGH+tsxjScsXmbdKav8Y7yMlX2D3o0tC18FDBgbgPF/E52Po+y0MwG7JZk238QxQ8mt2W07YgcsFA7AlKJ38Nb8+qyQ+YeeJyXzKv6NfnlLy63buZfjfwPlMybibcfRFQpUZIasIXfhENwBnemG+D3mMMeOIb0kwAHlM2xLn2z8CLMh2LjfrRbJjWhAMwOYFc5+ETUBWy2OAA9oHBmB/MD9+s2vShayBvHlms5joEr8te3OjK0ZSB9cTNgGZq7vnY+j7LQzAbpm/+em/f8JKYQbgoKA0+T/8+qxU6SL3MaBUPNXRp1qyc69iPoNv1YYpF7k2gSAtHueIXRedY1+PKoyk8LlsyeugVwu6cPVSwQDkMVF0atmAYj6z4QrHMWEFA7B5wdwnwQBcLY8BDmgfGID9wqznza5LbPXPALyc0slD833qAyOpg+sJBuBc3T0fQ99vh2wAkk5eOv977LeUPCJ7y2zJkgykxL+wa9tUqfig3Q6DHbRcMABbgvaI/fj1WaE0+Wc7T0xIJ4eyPtUV7bqxnb8K819QPzt7kIqUlPgZaXk8afnifKG6FZ/uuFX4RYqHpsm97euyivnNzJGrovpS+GSvg07ulO/LgvmvMWb9HH5cUMEA5DGRtOShSGnyRhYfWjAAmxfMfRIMwNXyGOCA9oEB2C/ma0Cdy65NTPXNAEyTN+b70xdGUwfXEQzAubp7Poa+3w7bADSbbTj61GeZHc21fI95e5KdT5o82Kx5yo6pLTFd+TfGD1oqGIAtQZRch1+fFdrcuLOdJyak5WtYn+pqc3JHO39oSG/cYlAP3La0J7mHfW1WMbLC59yyHZnMjNHsVWl+TEDBAOQxEZUmz873Jw9p8XkWH1IwAJsXzH0SDMDV8hjggPaBAdg/zN/I7LUtxzWKoV4ZgOKkfF/6xMjqYD/BAJyru+dj6PstDMBOdRQ7p+zHoKBjkPfZbRRwHLBMMABbhLT4JL9GpfqsfXxsKJXPdPSrnkrW5woF7ZF3Jy1+x9pdNynxM/vaVGF8hY84iYiuku/TAtLyQNLySn5MKMEA5DExJTbNYuj5Pi0gomuQEmfyYwIJBmDzgrlPggG4Wh4DHNA+MAD7CankOez6xFJvDEDxu7bHAk0YXx3sIRiAc3X3fAx9v4UB2LGU/IlrU6ZgJqCSO83yVnb+LdgBywUDsEXmrwKcw68T0zlEl9zQPj42pDfu6+hbTYlXul7ZDQFN5QG8vUAyOwybNVyU/CgpeTil4gOk5RfmU315fOfiG6JUYaSFz3vyfcozX7fBjg8kGIA8JrKU2HA9eA2znbnkH9gxIQQDsHnB3CfBAFwtjwEOaB8YgP2FUvnadn98LFE/DMDfly3P0hdGWgdXEwzAubp7Poa+38IA7IUutv8WiOS1K+xxUFHJk/K5C/DgpYIB2DKzV4GXzgQ8znw57OO6Iuh6embQncpn2G2EgFTyqMxtt9usLXEapZOD7XbymFlG8/UIHcd3oifafazKaAufZa+DKvllFh9EMAB5TAdS8pelr4JnP2608EoWDMDmBXOfBANwtTwGOKB9YAD2G1LyBc1qghrq3AAUvzHrc+f70EdGWwdXEQzAubp7Poa+38IA7ImUOMsei9Dmxl2yNevtWH+dkM9bwBG8TDAAI0FaPIC0fDUpcVgmLV5ldr6147qG0uQN/HNtKCV+YXbltNsKgXmIsfa8ZDYaSQ6x8y4j+0PW4vs8V0wlB9n98mG8hY/YpFQ+KN+3BdmvMMYkYsc0FQxAHtOVytcbolQ8jcc3FAzA5gVznwQDcLU8BjigfWAA9h/SyZOz2sS+Xm2pSwPQbNynkj/Nt99XxlsHVxAMwLm6ez6Gvt/CAOyVPs3PMdvktOGMcHEp0bZr2bkzePBSwQAEBUwxGG6qKtO3SU3+t91mU+ZrvNltVZD4Xdlrg1XoZDageRV5Kv/G7osvoy58lJCuXZkM5vPO/t8+ppFgAPKYLiXeke9fnsbfe1swAJsXzH0SDMDV8hjggPaBATgMsrdWtNDsmrWhzgxAcZo986XPNK4H+lwHrxIMwLm6ez6Gvt/CAOybkic7zvMkHuepVDzVzpvBApcLBiBgtLpm1kwn0DS5g92uTbbRRzo5OFtHxSyoPBWPsGMWmBmGjnaW6RxSyc3sPAvMw2z22uDGLe3/y0NKfs2Rux0p+R9EO65v96EOoy98zMYPJa/WmxmCYX+NhwHIYzrVlWa2X76PeYI8gBeCAdi8YO6TYACulscAB7QPDMDhQHvEfqTld9h1C63oBqDQpMSbli5Q30NGXwcvEwzAubp7Poa+38IA7JmU2GY2IiyeZzYLkMf6SMlj8jm3YIHLBQMQODHGF2n5a/4ZlyhN/tnc+EjLb7H/K5MSHyKSf8Lanu2e9nsWP9PZlCYPto8JwXyhztdkO+0U29xtbrS0uf2u/Jjt1yMtznf0M6TO8XmoVGEtCh8lv5zvYx6zViCLry0YgDyma5n1/jbum+/ngtnfrDyXH1NDMACbF8x9EgzA1Qr8LALNgAE4PMyyM9mGc/b1C6W4BuCpNJW3z7c3FNaiDi4TDMC5uns+hr7fwgDsoZR8c+E8ia6SvX1ox/npjHzOLRyBywQDEJRinGvS8kWk5UX8s84+b01afJymyZ8XjpvKR1bc/Xg2UM9+OUyukx2r5ad5jEvilfk2m0J64xak5Xm8HaYnsGPT5CGOuHAyr/0G3lF5bQofJY/I9zOPGeyz+FqCAchjeqBsE6KSV8E3J3fKdg62j/EVDMDmBXOfBANwtTwGOKB9YAAOEyJxU9Li2OZrQjkUwwA0dWkqn5lvZ2isTR3sEgzAubp7Poa+38IA7KV2E+3ep3Cu2T4QLM5DIs3n24IHLhUMQFAJ0uLxWxuYKPG8KrPwSInnVx5km19Dlfgm+/dlSpM32G3WYVaIlZmcDqnkUSxH44fnKolX2W02YY0KH1NcH5jv64LZLzENB0+ZYADymJ4oexW8OAV/wXxX78vYMT6CAdi8YO6TYACulscAB7RP42cYDMBOyV4LNsu7hNkhcqY2DUDzTNXJS8uWWBkSa1QHc8EAnKu752Po+y0MwL5KvL14rpN78xhPqeRe+ZzzxI7AcsEABK1iZvaRlm/l35VQmtzHbtMX0uKTPO8SmVeE7S2+dXIQiwspR5tNWK/CRyhSyT3z/V1AtOtGzV/hhgHIY/ok8fl8f/OQli/k8R6CAdi8YO6TYACulscAB7QPDMBxQLRxXdLJoaTEWey6+iq4AWiW1JAnmPWT83mHznrVwZZgAM7V3fMx9P0WBmBPZSY45Z+zRFdjMb5S4rnFKzi7ofHAcsEABFGYbarRwq655jUEs7twfZ3CclZRKl9fOD/acX0WE1pKviXfZhN6WPiYtSOrrznpr4tIT26e7/OCbLOZRr++MwPQEVNVa2gAzq59+HtDXkoclu9zHlLyaBZfVTAAmxfMfRIMwNXyGOCA9oEBOD7MTvbs2vootAGokj/N5xsLPayD4wkG4FzdPR9D329hAPZYKjmkeL7yQhbjpeTf8vkWSR2B5Soc29wAPDGfD8SHNrf/BU3l7ex/7wuZ2RJjF7S2peSP2LlpcQGLCy0SN7XbrUMLhc9vWIyHshy0e5/ms/GWSMkflu1SN99FuubMPWYA1sxjNEQDMDmEx3jpqFmfGhYvy3WF+Yzz/V4w+zVOnOY4ZrVgADYvmLNXykzx1wsFXWohBL37vDwGOKB9YACOj2wzOvva+iisAViYKDImWqiDGxqA7Hm0RA1/MIcBOFfo52Nyj3y+ZZBKbsaO9xEMwAGpOLarPfloISU+lM+3SMoDyxV6BuD38/lAHEgnT3aYambn2i+TFve34/sAafG4pqZRtxKan1M2o9ARG1LinXa7dehV4aPk9q08m+JuzWbjrZL4ZL7fecysTh5fRcwAdMRU1RANwIYzAHOzac329uz/w2l3WXE2H/hWXwd0IRiAzQtmx5qqYC+9+7xK/oZAN8AAHB8wAOPQrzpYbMvnWgWl8hksh49gAM4V+PnoUc+Q3rgfO95HMACHpIsL56vkxxwxPjo+n2+WlActVeHYpgagEkk+H2ifbAdd+3OwNZWPtI/rC6TlS4wBxPo8ALFz8d3EpI6WvMroQ58Ln2zDmWzGliM2hKzXt/OY9eJY/EoxA3DNZgA2NAC1eMVWrtnaGGfwmGC6yN6Ra4FZJzJbL5IfUy4YgM0L5kCbOY2V3n1eHgMc0D4wAMcHDMA49LkOXgUMwBm9ez561DOk5YvY8T6CAZjXZ7LvQlBlY5t3k5Jfm6+DarfpI9sAPNwRU11Kfj2fb5bUDlqhwrFNDcCZjsznBO1BafIUx/V3SFxK0+TP7eP7AtHOG5gZdbzfvdav2XloebYjLqTOMZuq2O3Woe+FT/Nt0pfq8iWvg14je1WYH7NEMAB5jI/2GoBZPj25efP1MZZJnFb+Krg80Mt8hgHYvGA2O8WnO/bN5wR76d3n5THAAe0DA3B8wACMQ9/r4GXAAJzRu+djxXpmfq+9mB3vIxiAeb3LzhmS2fJl4lJHu1VlG4BvdsR4SPwgn2+WlAUtV+HYdMe+9v/XlHm32dxYh6NUvi5/LfrObPdSuctx7cv0LTtHnyAlvuHos6fMbq/ykuwGrISY31wvnD+Uf01K/jJbb0rJH5OWp5tX1hu8h/+vhf4TXd0RE07mdW7adeN8m02Yf+95O1UVofDJftGxY8Npt3nd2G7TkK3LoeQfHMeUCAYgj/FR0QCc5Uzu5T0bz0dKHmO3ucDrl7lBGoDJo1i7XhLvKOTT4r94jLfMs+wo9lzuvTbum78WbTDUAQ6IAwzA8QEDMA7z+7h9vtUVoQ4uAwbgjIHWM+8L8uabkl+y+v4qFuOjVD4zny8mvTcA/T0XW78v5GtqACr503y+WVI7aJVo1422jiW6Kvv/9RGb0dVnSInnO85hudIdt7Lz9AVTsLD+VtMT7Vy+mEG8I+8SCU20+ybFHMmjeVxQvS/fXlOGUPjMZuOJn7H4YBLn5+9/eczAvvqUbxiAPMZH3AA0zNc2vZLHB9ML7TYXzNZPZfFcQzQAU/lA1q6PlPhwId+s0OVx66AIv5gPdIDTU7Vv2MYGBuD4gAEYh/l9wT7f6opQB5cBA3DGmtczxxX67vPjtVPicfl8MemjAZhNipvKA8wEsewNPN6mj84u5G5qAGp5Sj7fLCkPWq7NyZ2Kx4spi1kPDc0A/LDjHFYoOcjO0ydmu0HafV6q79o56mBm1nnt4KuS57AcTWdVVFJxINeEoRQ+2Q1YCcmOCadTzQ8fdrsGSsXTqhlQMAB5jI/cBqCBdPI2Hh9Ml5Wtj0okr13pfjREA3Bz486sXT8VFh8mJY9wxKyHYhiA6z3ACasIn1dsYACODxiAcRhKHewCBuCMta5nUvGBQt/NzEI7xkdp8uB8vpgEMAB7ruImuQEMwC/k882S8qAVEg8oHK9EwmPWQgMzAOXRjnNYpZfYefqEmc3n6LNbSpxlilU7R13m6479mrVjy7GBRIAHUHXtkX9pt1+HIRU+5qFEWmyy40LJtZ36HNLi7SyeCQYgj/FRuQFoCLM8QInMkgHWj2ALKpnPQzQAafdNWLs+UvJrhXxavprFrIsiGEoBni/DHeCEVoTPKzYwAMcHDMA4DKkOtoEBOGOt6xkljyj2veFElM2Nu+TzxWT0BiB/XfudLMZHSn4sn2+e1BG4TCp5tHV8mzsw9lnDMgDT5I2Oc1gulfytnadPzNfk4/3m+hTRjuvbxzclm/Uzu678PX8lv24GYvYxhuz/7Pi2NBUPs9uvw9AKH1LJIey4sCp/HVSLkxzxOcEA5DE+WmEA0vbrBZh+v0znlr4KnsoHLTWfB2gAGrw2OmESpxVzicfxmDVRBENprQc4oRXh84oNDMDxAQMwDkOrg/PAANzL2tYzqXxWoe9KfonF+Ih275PPF5PRG4D2WsxmTwIW4yX+yrMjaIWSlxeOT8UHeMxaaFgGoJ7c23EOy0XbrmXn6QtLXnPaTVr8T/bLhpJvKZ2tsynuRlp+u7Ks16JsSMu/Ip0cSunk4GUPNlLiTY4+t6Vz7fbrMsTCp+VX1y6j6WR/u01DZkAtvVnDAOQxPlpuABrM3322+QA7NpjMq+BXsds1UJo82xE/01ANwCYLUFt/r3ODtkEBPmBFMpSaXd8BD3BCK9LnFRMYgOMDBmAchlgHL4ABuJf1rWc2blno+9Jxykpdmc8Vm9EbgLnJO7RH7Mf+31dp8obiFZzd0Hjgcn26cHzTm8pwNSgD0OA5W/M99vF9whSOjj6bm/NhdqwNkbgpaXkRO3aVlDzazuVDrY1Y6ms3bW7/C7sPdRli4WMMmrmBy3OEkDGYpvJ2drsG8++lBpS1uQ4MQF+tNgAN5gGaGbXs+GB6r93mgvK1VcSxxbiBGIBmAxy7bR9Zs6HNAscsZh0UyVBa3wFOYEX6vGICA3B8wACMwxDr4AWNx+pjMgDXs565uNBn2rhuo+e6ktvz+WIzcgPwwvwEAzPWcMT46sDiFZwltoNWSPy2cDztvMFs1pUdN3oNzwDMXOQqO5WK37bxymwoaE9yD97nrN/afB/t+DyzV/RqmH979WnSG7ew867CbMjhyNWWLqLN7Xe1+9CEoRY+s63YG7S1SuYXNNp+Pbtdg5kh6DSgNid3LMTBAPRUNQPQYNYx5ccHVJo8227TMDefXQPt4vpqQzEAm+6urcRzC/kqrZU5QkUylNZ0gBNekT6vmJTcl6oLBmDvgAEYh6HWwQYYgHtZy3pGyf8o9lk+gcV4SZyfzxebURuAafLGwrkq+UcW4yvafZN8zlliO6iSrFfY6m0wMXQNzgA0kJ7cZ+lDxyygH3CzjDaYmXCOvmt5pB27YLZAv/yI45i6eusqI3C2M6h8gfnlxXF8O1LiF218foMufGbTp/k6jcEkTrLbXGDWCmTxe8R+VgwMQC9VNwANZvFbniOUxKb5UcFu0zA3ny0jRnyuEDMUA7CpaWAtQDzfRKnB936gimQoreUApw1F+rxi0vhvGQZg74ABGIdB18EwALdofA8cXj1zJZ940HhTiZ/m88VmvAagSPNmHaXy6TzGW26/yhG4Wql8XSHHHnn37Atmx41b7gs6EEiLx5ttofeucSePJpXc047rGzRN7uD4LOay1jfQG7c0ZgFpcSKPDSXzEBSvoFQ8dT7j60CzTma7bS5TcZfuUAy58DHMv+/1p7uvlHiH3eYCUvKjhVj2IG5SOMAAXAURXc1z+QM/mZ1/y14FN2uNmp2D98YPdAagPIa17SMlkrxxkOXU4vMsbuyKZCit4QCnHUX6vGLS+LsBA7B3wACMw5DrYBiAe1m/ekb8T76v8/7W/+7NchZ+zI7NaA1Aa60+0uI3LMZfx+VzbuEIrKLC+8lZHiU+5IgbswZtAA6V0tmmji2uuzPhupR4lX0dQjDkwmdBrZ2wfWTtsJWHtPzuVpz1yjDL4yUYgFUgldyMtPw9zxVISpxp1lSx2zUYk24rLk3eX/i/oRiAyzY2qa7CztnZjzlFc3T8imQord8ApyVF+rxiAgNwfMAAjMOQ62AYgHtZr3pGpGaSVqGvOnkSj/OVeGU+Z2xGagB+q3COYb6nZvPel+bzbsEDKyoVTyvkIbo6KflDFjdewQCMzHwQb38OM1m7/Wa7gNox6yAlvpG/DqEYcuGTh7T8DMsXTGZ9zY372m0aTLGTDaq1PJv/X5OZNTAAq0IquRdpoXi+QFLyy3abC0jLf81iUvmM4r8PxADMZlM72veRkr/kebNCdH3eHohkKAUqHAcywGlRkT6vmMAAHB8wAOMw5DoYBuBe1qqecUxMKExIqK3Jfey8MRmdAZhNIth1o63zo0tuGGj5sCtK/9YcwRUlzjcdLOSi3fuE+WINQjAAI2N2JnZ8Dua7+HkWa792uT7abV+LEAy58LEhJX/CcobTxWa9SbtNQ3Z/nCZ3YP/Oc3gIBqAPlCZP4fkCSskj7DYXuMzhoRiAhmzmv92+t/hnN1vjpMrmVCNQJENprQY4bSrS5xUTGIDjAwZgHIZcB8MALLIG9cweswY9659ODnLE+knJnXbe2IzMADyd+WlafMIR5y8lv5bPW4AF++kElo/oqqTEhx2xYxMMwIiYRTGzXX7550BmZg+PdcSti0jcNH89QjDkwsdmviFM812VyqTkj+02l8GO9xIMQF9IJ2/jOQMqnRxst1lG477ENQA/y9r3lpi61polLe5PSv6Bx49MEQ2lNRjgtK+In1csYACODxiAcRhyHQwDsMio6xklJmZNetavzckdg8ziV+Kbdu7YjMQAND+mHmXWKS+cW37ZoMZKDsrnLsCDPZXKf7BzGihNHkxKfqXdhfc7FQzAiJCSb3F8BkaFd+azWJ38myNufbQnuYd9TZoy5MLHRXZ/Mju42rmDic9KLaNZP2AA1iHb7ZzlDSXzmjGf7edi69XguopqAJoNlRx98Nc5RNuuxfLTzhvM1+kM8dpDPxXRUBr1ACeWIn5esYABOD5gAMZhyHUwDMAio6xnZssM/at524j3J5uc9TN2TB0p+WY7f2wGbwDOPqsn8vOa3CeISWukhLDzF2AH1FNhrZg8tEfsZ3Y1ISW/lO2WyI8dqmAARoJIXtu82ur4DIim4hHF2OQ6pOUuFrdOSuWD8tckBEMufMoglRzCcoeUEv9it+mi2WwaGIB1MBuxZIUbyx1IxhxRyc3sdm1IycPZsT6KaQBmayg6+lBLpngr7tqeJ3tVOxUfJCV/yo8dsCIaSqMc4MRWxM8rFjAAxwcMwDgMuQ6GAVhkNPWMEj8nJT9iry+dZ76e3Mns2LqaiofZbcRmwAbgFaTkf5o3Fdk5bYq7BfbJ3mO3UcBxQD0p+RE7t4usaDTTULV4AKnkUdlUxyHKMb0WhIN0cmj2XrySO9h3be937if8OPEqFrd22riffV2aMuTCZxnZ9Gs7fzhdQVo81m7TptTcriQYgHXJNgpSYoPnDySzKZY1td+GlDiMHeejiAagwawLx/pQV8YkTeUD7TZcZGva7ZF/aQpP9iwekkrWB22D0QxwuhQMQC4YgL0DBmAchlwHwwDkDLKemYqHm7e8ql4/swMwaXke629tiQvsNrpgeAZgNtHj+LLvCE3l7cIs25LT5sad7XYKsAOa6RyzPozdBgBVme/e+2vHd8ulA9nxba7tNhSlO29tX5emDLnwWUXQX8a4dq96HdRxjI++a+drA0e7HuqnAWigqTyA5w+q4+0285CWRzqOqa6pPMDO2SZmUWnWh0YSm6TkMZTuuJXdFmjOIAc4fVJEwzYWMADHBwzAOAy5DoYByBlzPUN6cnNKk/c3e8PIoVS+3m6rC0gnL53/PQ5A4pX5HX5tKBVPbWEywnF2OwzHQc1ltjN2vNsMwDJouu02HrOhzmPHp/JZjrj1kmdRUJX5jYy3V1UdFj6rMDfmRv1ZJWNKT8Vt7XYNjWfpKPllO2cbsHa91F8D0EBavoS3EVLJ2+w2F5CSX+TxPlpuLofGDP7N3x/vR1OJdFasTm5utwnqM+YBDqgHDMDxAQMwDkOug2EAcsZYz5j1/+bf06pj6eoya9PR9uvZbYJ6ZJ6Hkl9m17mpzPqCjleMGaTkdnZwKM1yf2f2aoh4HqWTh5oTtvsAgMFsV82+Q6Xi05BJy1fzuLXTu+3rEoIhFz5VyNYqbXftyN+bGTGs3aZrwGnxCTtnG/B2fdRvA9CQmRqsnaBia3Fk6xA2Xey3xFhuk8avLa/Wr0iLz83aEY9vY1OjdWGMAxzQDBiA4wMGYByGXAfDAHQz5Homm2WfzVTP1uI9gZT4haP9kHqX3Qfgz3w35v/MNlnj17i50uQpdptOzOwEdnAcXZytkZS9xz1EyRPsawnqMzdg7O/Iclk7UDeeTTV0mSnEKvnT/DUJxZALn6pkD2e7rbDabYqArfbSHbcKMO37fcWzaAdHux7qvwFoaDjoqSDxfbP7dK69d/AYPxXPIA7ZjNmmxmUdzdo8hz+LByQ1eYx9PdtmyAMcEB4YgOMDBmAchlwHwwB0M7x6Rp69dG38VtWPz2xoZHtfaPE4UvKIlpecMt+rL9ntl2J2Kgz+jvh6CLsAB6TeTCjxcZaHxayJsp2Dwm/+sWDIhY8P2Y7ldnttSImz2L/VkZKH2+fQBqxdLw3EAMyehYEX4XUpm5ElLmD/7i2R2ucQi9nsL7s/0Ep1sKnE8AY4PVIHhm3bwAAcHzAA4zDkOhgGYDmoZ6qIj7e7hJQ8mj2veyN5embUmoluWlzKr2VbEuebcYx9rZZCqXwdTwStEAzAgJgFKx3XeJVOZ3nCbqE9EIljiXbd2L4WIRly4eMLafkZ1mZflYqn2f1vA9aul4ZhABpms4iF4m32UEr8wu5/LObrZv6O9Qlarg4MQAMGODXV0efVJjAAxwcMwDgMuQ6GAVgO6pkVUkL0bbmPudHG+7quMj+4bm6/q32dKkFKfoUlhJZpLQ3AbEvxzcmd7H9vCin5Mcc1XqXvsDxaaEfcSCVOdK0r1wZDLnx8IaJrkBI/Y+32UUt2lgoJa9dLwzEADaSTJ5OWV/J2eyYlj7H7HhPSk/tkm0LY/YLK1ZGhhAFOTXX0ebUJDMDxAQMwDkOug2EALgf1TKkupzR5iH29ugYGYF5ik6byb+xrVJnZO8ryPJ4YKtFaGIBEG9clLd5OWp7LrsHMJHmxfUwdSCeHsvyrVVhY3+x644gZicSlpMTPZwuHygOJ5LXz5942Qy586kDpjn0HMJv0HLvfbeFo20PDMgANHa6NW13WGqhdQFq+kPULKleHhhIGODXU4efVFjAAxwcMwDgMuQ6GAbga1DMOpckb7OvUB2AA5hRiLJDtKDOU15+61+gNwGynGvNOOT93W6c23RrcPAwceZcrlQ8q5Egnf81iBiuzRpj4BCn5Atrc/hf58+yCIRc+dTEbNvR7wCyOtfvcFrxtHw3PADSQEt/gbfdJ/XglI7tPsb5BTnVsKGGA46mOP682gAE4PmAAxmHIdTAMwGqgnslJya/Z16cvwADMdJnxCOxrUxtKxVMdjUBcozYAZ68Myd87zrtMp9o5fPHbrVB8kh2fig/yuCEpM1uf6L2IZwSGXPg0gVRyCGu/L7KuaZuwtr00UAOQtl/PrLPH2++Dite0S7JX5rOdYO0+Qkw9MJQwwPFQDz6v0MAAHB8wAOMw5DoYBmA1UM8sJH5j3gy1r09fgAFo3gpsYZOy2aAXOwOv0LgNwHo399fYeXwxBaEjr62Tieia/FiROGKHo3RysH1OfWHIhU9TSMujWB+6lhJn2v1sE9a+l4ZpABpoKm9HSmzwPnSuJ9p97RLSG7ckLb7v6CeUVw8MJQxwPNSDzys0MADHBwzAOAy5DoYBWJ21r2fM8l7pjn3t69In1toAzLyOjfvZ1yQYJvnsNURH45DRaA1A0vKvHOdbQeJSouQ6dj4fiLZdi7R8K2m5i+fP9Gr7GAMp+WZH7JAUbT23Ogy58GkKEV2FtPw260eXSuUz7H62CWvfS8M1AA00FQ/LptqzfnSmXt4riOiqpOW7B7GBSlfqiaG09gOcqurJ5xUSGIDjAwZgHIZcB8MA9GNt6xklP5q/x/eV9TUAxW/N8mz29QgO0e59SIv/4R2ARm0Apsn7HedbVUFmpphNLkiLx5ESbyItP0s6ebn5PtpxBlLJvRz9GJZ6PPvPMOTCJwTzXTTr9zms2O7XbePog4eGbQAaSMuX8H50osspnTzU7l+fMPcy0nK3o+9QjwyltR3g+KhHn1coYACODxiAcRhyHQwDsB7rU8+I1L4P9Jk1NACvzJZvoUtuaF+LViElD88GHrxD66zxGoDNZga8y87XJtlGJf18Rc9H59nn1TeGXPiEgvaI/ZbMTI0jJbaZQZfdt7Zh/fDS8A1AAyl5DO9LZClxmN2vPkJ75N3NM5L1f93VwwJ7fQY4NdTDz6spMADHBwzAOAy5DoYBWJ81qGcuIj25j33efWatDEAl/0Bq8nf2NYjGfIfgY7E24JbGawAq8XPH+VbVZ+18bUJa/JejD8NSz2f/GYZc+ISEtHg8aXkF61McXdbV7C9HXzw0EgOQ6Gqk5Rm8P7EkTrL71Gfma829kJT8JT+XNVVPDaU1GODUU08/rybAABwfMADjMOQ6GAZgM0Zaz5xn6mnzxp19vn1nfQxA8cnos/7KMDuUkk7eNvgNF5prvAaglt9ynG81peIDdr62Idp14+wmNswb8yC+R0MufELT3MCqISW3t7LjU0VYf7w0DgPQMB/wdmECnmD3ZUiQFo/NNm9a99dNe2wojXSA00w9/rzqAgNwfMAAjMOQ62AYgOEYfj1j/r6TJ9vnNSRGbwB2PetvGbPNGpKXmgXJWcfXQ4MwbupAWvy743yrKfLmBDbZeoBKfIj1q7dKDrLPoY8MufBpA5pO9icld7C+tSGzI9dU3NbuQ0xYn7w0HgPQYAbAzYvfytpDqXyt3YehMl+v9TjSYuo41/FrIIbS8Ac4gTSQz8sHGIDjAwZgHIZcB8MADM/A6hmzkd1nSYsH2OcxREZrACq5k5Q8gmj79exz7iW0uXFnSuXTScsjs01DzDpV9kmNT+M1AGtvqiF0X6aqkt64hZmNyPvYK/VyN08XQy582oJI3DQzy5WYsD4GUXaNXmQW67fbjg3vm4/GZQAuML/OkZan8P4FkSnWjjfPVrvdMUC0cV2aiofPB67HzZadEJuO6zAuDcxQGtgAJ7wG9nlVAQbg+IABGIch18EwANujh/XMZfOZ/Mebz42m8gCinTew+z1kRmgA7iYt3mk2nLTPdXBQumPf7FdkJV8w38n1fTP3WZ6afTGVkI4LMCSN1gA0kJafcZzzclkPCB+IdlyfUvkgUskhpJNDaSoeQXrjlnacL5k5reV3WV97oeRJdn/7ypALnxiQlq8mJc5ifa2nM4xJZrfRJY4+emicBuAC84sqaXEiKXkJ76u3Ls7W/Bip8bcKSpMHzwcqryYt3p6t8arkV2evXYvfkRaXOq7ZcDRQQ6mHA5w4GujntQwYgOMDBmAchlwHwwCMTzv1jFCkxQWk5I9Iya+TFh8nLd6R3QNS+cyu1gmPzXgMQKFJy6O62NwRACfZunpK/pF/WUt1qp2jCtlMPS0+58g3k5I/JJXc0z7OF9LyxSx3l1Lyl3Yf+8yQC5+YmF9vZhuFmIe9PJmUODNbaDdbz2FhEJkbvjh/XmSbH0XeQ0o8r8+7cLHPwEvjNgDzzGZMmaUxxCfmawWePSvWzJq52YPefH8TUvKnpMQ3SMmPmZ19sx/LaPdN7HwA9Jl2Bjg90ggNQAAAAGDIDMgAvDKb8Kbkj7OJAlq+N9uzQMsnZJuvEV3DPjcAOoemyZ/PjAr2hbZ1ipnBZx+/CtoUdyMlhCOfS0+wj/dlvpN1feMpqIYz+w8AAAAAAAAAAAAAjBizEOVserH4DTOxslksySH2MVWoMcOQaI/Yz87jS3Y+sxkKPH8sKXGW3S8AAAAAAAAAAAAAAHqBeR2XNid3tP/dF9LiWGaMrZKSP7bz1IWUfDPLH09/b/cHAAAAAAAAAAAAAIDRQFN5O4cpVk0qeZSdry7ZBjV2/raF2X8AAAAAAAAAAAAAYOzMF8Dk5lgVKfkRO18TSCXPYW20q8ZrGQIAAAAAAAAAAAAA0GsoFR90GGNVdYadrymUytc72gmvge38CwAAAAAAAAAAAABALUjJjzJzrLLE+Xa+EJCSR/O2gguz/wAAAAAAAAAAAADA+CEl3uQwx6rqFDsfAAAAAAAAAAAAAACgR9B0sr/D2KumNHmjnQ8AAAAAAAAAAAAAANAzSIvfMXOviqbbbmPnAgAAAAAAAAAAAAAA9AxSyd8yc2+VlDzCzgMAAAAAAAAAAAAAAOgppOV7mMlXrm/bxwMAAAAAAAAAAAAAAHoOaflWh9lnSXyeiK5pHwsAAAAAAAAAAAAAABgAtEfsR1q+m7Q8mZTYRlruIi2+R0p+hKbiEXY8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA2uP/A1hKxG8okh8UAAAAAElFTkSuQmCC`,Lu={"#be9057":[.28,.92,4,1],"#17253a":[.42,.35,0,1],"#445571":[.92,0,2,1],"#e3dfd9":[.3,0,3,1],"#192535":[.55,.25,0,1],"#d8a477":[.42,0,1,1],"#f7ecd7":[.18,0,3,1],"#8391aa":[.3,.9,4,1],"#4c525b":[.3,.85,4,1]},Ru=new Set([`#154462`,`#296280`,`#445e81`,`#325074`,`#143152`,`#173361`,`#163b5a`]);function zu(e,t,n,r,i=!1){let a=new X(e),o={h:0,s:0,l:0};if(a.getHSL(o,A),i){if(Ru.has(e))return[.1,.1,8,1];if(n<.5&&t>6&&r>6)return o.l<.3?[.95,0,6,1]:[.85,0,7,1]}return Lu[e]?Lu[e]:n<.06&&t>3&&r>3?[.96,0,2,1]:o.h>.02&&o.h<.125&&o.s>.18&&o.l<.72?[.46,0,1,1]:o.h>.2&&o.h<.48&&o.s>.14?[.8,0,5,1]:o.s<.2&&o.l>.6?[.55,0,3,1]:[.62,.08,0,1]}var Bu;function Vu(){if(Bu)return Bu;let e=new Uint8Array(256*256*4),n=9176,r=()=>((n=Math.imul(1664525,n)+1013904223|0)>>>0)/4294967296,i=(e,t)=>{let n=Float32Array.from({length:e*t},r);return(r,i)=>{let a=r/256*e,o=i/256*t,s=Math.floor(a),c=Math.floor(o),l=e=>e*e*(3-2*e),u=l(a-s),d=l(o-c),f=(r,i)=>n[i%t*e+r%e];return(f(s,c)*(1-u)+f(s+1,c)*u)*(1-d)+(f(s,c+1)*(1-u)+f(s+1,c+1)*u)*d}},s=i(8,8),c=i(16,16),l=i(32,32),u=i(96,96),d=i(3,40),f=i(6,128),p=i(2,12),m=i(5,5),h=i(11,11);for(let t=0;t<256;t++)for(let n=0;n<256;n++){let r=s(n,t)*.45+c(n,t)*.28+l(n,t)*.17+u(n,t)*.1,i=Math.abs(m(n,t)*.7+h(n,t)*.3-.5),a=.5+.25*Math.sin(n*Math.PI/4)*(t>>3&1?1:-1)+.25*Math.sin(t*Math.PI/4)*(n>>3&1?1:-1);e.set([r*255,(d(n,t)*.35+f(n,t)*.4+p(n,t)*.25)*255,(a*.7+u(n,t)*.3)*255,(r*.75+.25*Math.min(1,i*14))*255],(t*256+n)*4)}return Bu=new wr(e,256,256),Bu.wrapS=Bu.wrapT=t,Bu.magFilter=a,Bu.minFilter=o,Bu.generateMipmaps=!0,Bu.anisotropy=4,Bu.needsUpdate=!0,Bu}function Hu(e){let t=new Uint8Array(8192*4),n=new X,r=new X,i=(e,t)=>n.lerp(r.setHex(e),je.clamp(t,0,1)),o=je.smoothstep;for(let r=0;r<64;r++)for(let a=0;a<128;a++){let s=(r+.5)/64*2-1,c=(a+.5)/128;e===`room`?(n.setHex(5921378),i(7827562,o(-s,.1,.9)),i(3882826,o(s,.35,.6)),s>-.12&&s<.3&&(Math.abs(c*14%1-.5)>.45||(i(9677270,.95),i(16762778,o(.24-s,.05,.3)))),s>.52&&s<.62&&i(16769972,.95),s>.76&&Math.abs(c*6%1-.5)<.2&&i(16772299,.9)):(n.setHex(12176352),i(7314640,o(s,.05,.8)),i(16049874,.8*(1-o(Math.abs(s),0,.16))),i(5722959,o(-s,.02,.25)),i(16777215,o(.985-Math.hypot((c-.3)*4,s-.62)*1.2,.82,.95))),t.set([Math.round(n.clone().convertLinearToSRGB().r*255),Math.round(n.clone().convertLinearToSRGB().g*255),Math.round(n.clone().convertLinearToSRGB().b*255),255],(r*128+a)*4)}let s=new wr(t,128,64);return s.mapping=303,s.colorSpace=A,s.magFilter=s.minFilter=a,s.needsUpdate=!0,s}var Uu=`
if(kind<6.5){float fine=texture2D(grain,ground*1.9).a,patch_=texture2D(grain,ground*.027).r;tone*=(.72+.4*fine)*(.8+.42*patch_);coarse-=.18*smoothstep(.55,.8,patch_);}
else if(kind<7.5){vec2 q=ground/vec2(1.2,.6);q.x+=.5*mod(floor(q.y),2.);vec2 f=abs(fract(q)-.5),w=fwidth(q);float joint=max(smoothstep(.49-w.x,.497,f.x),smoothstep(.48-w.y,.495,f.y))*(1.-smoothstep(.25,.8,max(w.x,w.y)));
float slab=fract(sin(dot(floor(q),vec2(12.99,78.2)))*4375.5);tone*=(.86+.2*slab*(1.-smoothstep(.4,1.,max(w.x,w.y))))*(.86+.26*texture2D(grain,ground*.6).a)*(1.-.42*joint);}
else if(kind<8.5){vec2 q=vMetres/vec2(1.5,1.8),f=abs(fract(q)-.5),w=fwidth(q);float bar=max(smoothstep(.46-w.x,.48,f.x),smoothstep(.47-w.y,.485,f.y))*(1.-smoothstep(.3,.9,max(w.x,w.y)));
float one=fract(sin(dot(floor(q),vec2(41.3,17.7)))*913.5);tone*=.62+.55*one;tone=mix(tone,vec3(.42,.47,.52),bar*.7);coarse=mix(.06+.1*one,.5,bar);}
else{float dune=texture2D(grain,ground*vec2(.06,.13)).r,fine=texture2D(grain,ground*3.1).a,steps=texture2D(grain,ground*.71).r;tone*=(.8+.28*dune)*(.86+.22*fine)*(.88+.2*steps);}
`;function Wu(e,t,n=0,r=!1){let i=new Za({color:e,side:n,vertexColors:r});return i.onBeforeCompile=e=>{e.uniforms.grain={value:Vu()},e.vertexShader=`varying vec3 vPlace;
`+e.vertexShader.replace(`#include <project_vertex>`,`#include <project_vertex>
vPlace=(modelMatrix*vec4(transformed,1.)).xyz;`),e.fragmentShader=`uniform sampler2D grain;varying vec3 vPlace;
`+e.fragmentShader.replace(`#include <color_fragment>`,`#include <color_fragment>
float kind=${t}.,coarse=.95;vec2 ground=vPlace.xz,vMetres=vPlace.xy;vec3 tone=diffuseColor.rgb;
if(kind<5.5){float near_=texture2D(grain,ground*.11+vPlace.y*.05).r,far_=texture2D(grain,ground*.019).r;tone*=(.5+.75*near_)*(.45+1.1*far_);}
else{${Uu}}
diffuseColor.rgb=tone;`).replace(`#include <roughnessmap_fragment>`,`float roughnessFactor=clamp(coarse,.05,1.);`)},i.customProgramCacheKey=()=>`ground`+t,i}var Gu=new Map;function Ku(e,t){let n=t===`solid`,r=e+t,i=Gu.get(r);if(i)return i;let a=new Za({vertexColors:n});Gu.set(r,a),n?a.side=2:e&&(a.defines={...a.defines,[t]:``}),a.onBeforeCompile=t=>{t.uniforms.grain={value:Vu()},e&&(t.defines={...t.defines,ROOM:``}),t.vertexShader=`attribute vec4 finish;varying vec4 vFinish;varying vec2 vMetres;varying vec3 vPlace;varying vec3 vFacing;
`+t.vertexShader.replace(`#include <beginnormal_vertex>`,`
vec3 extent=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
vec3 objectNormal=${n?`normal`:`normal*extent`};`).replace(`#include <begin_vertex>`,`
vec3 transformed=position;vec3 facing=abs(normal);
${n?`extent=vec3(1.);`:`float bevel=min(${e?`.014`:`.03`},.3*min(extent.x,min(extent.y,extent.z)));
#ifdef ROUND
if(facing.y>.5)transformed.xz-=normalize(position.xz+1e-6)*bevel/extent.x*step(.01,length(position.xz));else transformed.y-=sign(position.y)*bevel/extent.y;
#elif defined(BLOCK)
transformed-=sign(position)*bevel*(1.-facing)/extent;
#endif`}
vec3 metres=position*extent;vec2 flatUv,span;
if(facing.x>facing.y&&facing.x>facing.z){flatUv=metres.zy;span=extent.zy;}else if(facing.y>facing.z){flatUv=metres.xz;span=extent.xz;}else{flatUv=metres.xy;span=extent.xy;}
if(span.y>span.x)flatUv=flatUv.yx;
vMetres=flatUv+fract(instanceMatrix[3].xz*3.17)*7.;vFinish=finish;`).replace(`#include <project_vertex>`,`#include <project_vertex>
vPlace=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;vFacing=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*(objectNormal/(extent*extent)));`),n&&(t.vertexShader=t.vertexShader.replace(`#include <color_vertex>`,`vColor=vec4(color,1.);
#ifdef USE_INSTANCING_COLOR
vColor.rgb*=mix(vec3(1.),instanceColor.xyz,finish.w);
#endif`)),t.fragmentShader=`uniform sampler2D grain;varying vec4 vFinish;varying vec2 vMetres;varying vec3 vPlace;varying vec3 vFacing;
`+t.fragmentShader.replace(`#include <color_fragment>`,`#include <color_fragment>
float kind=vFinish.z,coarse=vFinish.x;
vec4 soft=texture2D(grain,vMetres*.31);
if(kind<.5){diffuseColor.rgb*=.95+.1*soft.r;coarse+=.12*(soft.r-.5);}
else if(kind<1.5){float f=texture2D(grain,vMetres*vec2(.42,2.3)).g,p=texture2D(grain,vMetres*vec2(1.7,13.)).g;diffuseColor.rgb*=.6+.62*f+.2*p;coarse+=.3*(f-.5);}
else if(kind<2.5){float f=texture2D(grain,vMetres*7.).b;diffuseColor.rgb*=.74+.34*f+.2*soft.r;}
else if(kind<3.5){diffuseColor.rgb*=.9+.16*soft.a;coarse+=.22*(soft.r-.4);}
else if(kind<4.5){coarse+=.3*(texture2D(grain,vMetres*vec2(.6,17.)).g-.5);}
else if(kind<5.5){float clump=texture2D(grain,vMetres*.043).r;diffuseColor.rgb*=(.45+.6*soft.r)*(.45+1.1*clump);}
else{vec2 ground=vPlace.xz;vec3 tone=diffuseColor.rgb;PATTERN diffuseColor.rgb=tone;}
${e?`// Corners collect less light: near the floor and under furniture.
float low=smoothstep(-.05,.55,vPlace.y);diffuseColor.rgb*=mix(mix(.55,1.,low),1.,smoothstep(.2,.9,vFacing.y))*mix(1.,.62,smoothstep(.4,1.,-vFacing.y));`:``}`).replace(`#include <roughnessmap_fragment>`,`float roughnessFactor=clamp(coarse,.05,1.);`).replace(`#include <metalnessmap_fragment>`,`float metalnessFactor=vFinish.y;`)};let o=a.onBeforeCompile;return a.onBeforeCompile=(e,t)=>{o.call(a,e,t),e.fragmentShader=e.fragmentShader.replace(`PATTERN`,Uu)},a.customProgramCacheKey=()=>`surface`+e+n,a}function qu(){let e=[],t=[],n=[],r=new Map,i=(n,i)=>{let a=n.join()+i,o=r.get(a);return o===void 0&&(o=e.length/3,r.set(a,o),e.push(...n.map(e=>e/2)),t.push(...[0,1,2].map(e=>e===i?n[e]:0))),o},a=(r,i,a,o)=>{let s=n=>[0,1,2].map(r=>e[n*3+r]*(t[n*3+r]?1:.8)),[c,l,u]=[s(r),s(i),s(a)],d=l.map((e,t)=>e-c[t]),f=u.map((e,t)=>e-c[t]);[d[1]*f[2]-d[2]*f[1],d[2]*f[0]-d[0]*f[2],d[0]*f[1]-d[1]*f[0]].reduce((e,t,n)=>e+t*o[n],0)>0?n.push(r,i,a):n.push(r,a,i)};for(let e=0;e<3;e++){let t=(e+1)%3,n=(e+2)%3,r=(r,i,a)=>{let o=[0,0,0];return o[e]=r,o[t]=i,o[n]=a,o};for(let n of[-1,1]){let o=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([t,a])=>i(r(n,t,a),e)),s=r(n,0,0);a(o[0],o[1],o[2],s),a(o[0],o[2],o[3],s);for(let o of[-1,1]){let s=[i(r(n,o,-1),e),i(r(n,o,1),e),i(r(n,o,1),t),i(r(n,o,-1),t)],c=r(n,o,0);a(s[0],s[1],s[2],c),a(s[0],s[2],s[3],c)}}}for(let e of[-1,1])for(let t of[-1,1])for(let n of[-1,1])a(i([e,t,n],0),i([e,t,n],1),i([e,t,n],2),[e,t,n]);let o=new Mn;return o.setAttribute(`position`,new Z(e,3)),o.setAttribute(`normal`,new Z(t,3)),o.setIndex(n),o}function Ju(e=20){let t=[],n=[],r=[];for(let i of[-.5,.5]){let a=t.length/3;t.push(0,i,0),n.push(0,Math.sign(i),0);for(let r=0;r<=e;r++){let a=r/e*Math.PI*2,o=Math.cos(a),s=Math.sin(a);t.push(o/2,i,s/2,o/2,i,s/2),n.push(0,Math.sign(i),0,o,0,s)}for(let t=0;t<e;t++){let e=a+1+t*2,n=e+2;i>0?r.push(a,n,e,e,n,e+1,n,n+1,e+1):r.push(a,e,n,e,e+1,n,n,e+1,n+1)}}let i=(e+1)*2+1+2;for(let t=0;t<e;t++){let e=2+t*2,n=i+t*2;r.push(e,n,e+2,e+2,n,n+2)}let a=new Mn;return a.setAttribute(`position`,new Z(t,3)),a.setAttribute(`normal`,new Z(n,3)),a.setIndex(r),a}var Yu=(e,t,n=1)=>new Ia(e,t,n,1);function Xu(e,t,n=0,r=0){let i=Yu(e,t,20),a=i.getAttribute(`position`);for(let e=0;e<a.count;e++){let t=a.getX(e);a.setXYZ(e,t*(1-.05*t*t),a.getY(e)+n,r+.24*t*t-.06*a.getY(e))}return i.computeVertexNormals(),i}var Zu=1.43,Qu=-.2;function $u(){let e=[Xu(1.26,.68,Zu,Qu)],t=Yu(1,1,8),n=t.getAttribute(`position`);for(let e=0;e<n.count;e++){let t=n.getY(e)+.5,r=n.getX(e)*(.34+.86*t);n.setXYZ(e,r,.93+t*.165,-.2+.24*r*r*t+.02*t)}e.push(t),e.push(Yu(.6,.21).rotateX(-Math.PI/2).translate(0,.9185,.3),Yu(.15,.15).rotateX(-Math.PI/2).translate(.42,.9185,.3));let r=[],i=[],a=[],o=[];e.forEach((e,t)=>{let n=r.length/3,s=e.getAttribute(`position`).count;r.push(...e.getAttribute(`position`).array),i.push(...e.getAttribute(`uv`).array);for(let e=0;e<s;e++)a.push(t);for(let t of e.index.array)o.push(t+n);e.dispose()});let s=new Mn;return s.setAttribute(`position`,new Z(r,3)),s.setAttribute(`uv`,new Z(i,2)),s.setAttribute(`part`,new Z(a,1)),s.setIndex(o),s}function ed(e){let t={value:0},n=new Ya({transparent:!0,depthWrite:!1,side:2,uniforms:{clock:t},vertexShader:`attribute float part;varying float kind;varying vec2 at;varying float seed;
      void main(){kind=part;at=uv;seed=fract(instanceMatrix[3].x*.37+instanceMatrix[3].z*.71);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,fragmentShader:`varying float kind;varying vec2 at;varying float seed;uniform float clock;
      float frame(vec2 p,vec2 half_,float r){vec2 q=abs(p)-half_+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
      float line(float d,float w){float a=fwidth(d);return 1.-smoothstep(w,w+a*1.5,abs(d));}
      float body(float d){return 1.-smoothstep(0.,fwidth(d)*1.5,d);}
      void main(){
        vec3 cyan=vec3(.16,.86,1.),gold=vec3(1.,.66,.25),c=cyan;float a=0.,t=clock+seed*40.;
        if(kind<.5){
          vec2 p=(at-.5)*vec2(1.26,.68);float d=frame(p,vec2(.62,.33),.035);
          float in_=body(d);a=in_*(.3+.05*sin(p.y*420.));c=vec3(.012,.09,.2);
          float edge=line(d+.004,.0025);
          float corner=step(.5,abs(p.x))*step(.24,abs(p.y))*line(d+.017,.0022);
          float r=length(p),turn=atan(p.y,p.x);
          float ring=line(r-.115,.004)*step(.25,fract((turn+t*.5)/2.0943951))+line(r-.088,.0018)+line(r-.14,.0012)*step(.6,fract((turn-t*.3)*2.864789));
          float dot_=body(r-.03-.006*sin(t*2.));
          float sweep=exp(-pow((fract(t*.11)*1.3-.15-at.y)*22.,2.))*.16*in_;
          float lit=max(edge*.95,max(ring*.8,dot_*.9))+sweep;
          c=mix(c,cyan,clamp(lit,0.,1.));a=max(a,lit);
          c=mix(c,gold,corner);a=max(a,corner*.9);
        }else if(kind<1.5){
          a=.2*(1.-at.y)*(1.-at.y)*smoothstep(0.,.22,at.x)*smoothstep(1.,.78,at.x)*(.8+.2*sin(at.x*90.+t));
        }else if(kind<2.5){
          vec2 p=at*vec2(15.,5.),cell=floor(p),f=fract(p);
          // The bottom row has one long bar between the side keys.
          if(cell.y<.5&&cell.x>3.5&&cell.x<10.5){f.x=(p.x-4.)/7.;f.x=clamp(f.x,.0,1.);f.x=f.x<.5?min(.5,f.x*7.):max(.5,1.-(1.-f.x)*7.);}
          float d=frame(f-.5,vec2(.41),.12),press=step(.985,fract(sin(dot(cell,vec2(12.9,78.2))+floor(t*7.)*3.7)*4375.5));
          float key=line(d+.03,.03),glyph=body(length((f-.5)*vec2(1.,1.4))-.09)*step(.5,cell.y);
          a=max(body(d)*(.13+press*.55),max(key*.85,glyph*.55));
          c=mix(cyan,gold,step(13.5,cell.x)*step(1.5,cell.y));
          float e=frame((at-.5)*vec2(.6,.21),vec2(.298,.103),.012);a=max(a,.1*body(e));
        }else{
          vec2 p=at-.5;float r=length(p),turn=atan(p.y,p.x);
          a=max(line(r-.44,.02)*.85,max(body(r-.42)*.12,line(r-.3+.02*sin(t*2.),.012)*step(.3,fract((turn-t*.6)/2.0943951))*.8));a=max(a,body(r-.05)*.8);
        }
        if(a<.01)discard;
        gl_FragColor=vec4(c,min(1.,a));
        #include <colorspace_fragment>
      }`}),r=new Nr($u(),n,e.length);return e.forEach((e,t)=>r.setMatrixAt(t,e)),r.renderOrder=3,r.name=`hologramas`,r.onBeforeRender=()=>{t.value=performance.now()/1e3%3600},r}var td=new q;function nd(e,t,n,r,i,a){let o=2*Math.PI*i/4,s=Math.max(a-2*i,0),c=Math.PI/4;td.copy(t),td[r]=0,td.normalize();let l=.5*o/(o+s),u=1-td.angleTo(e)/c;return Math.sign(td[n])===1?u*l:s/(o+s)+l+l*(1-u)}var rd=class e extends ui{constructor(e=1,t=1,n=1,r=2,i=.1){let a=r*2+1;if(i=Math.min(e/2,t/2,n/2,i),super(1,1,1,a,a,a),this.type=`RoundedBoxGeometry`,this.parameters={width:e,height:t,depth:n,segments:r,radius:i},a===1)return;let o=this.toNonIndexed();this.index=null,this.attributes.position=o.attributes.position,this.attributes.normal=o.attributes.normal,this.attributes.uv=o.attributes.uv;let s=new q,c=new q,l=new q(e,t,n).divideScalar(2).subScalar(i),u=this.attributes.position.array,d=this.attributes.normal.array,f=this.attributes.uv.array,p=u.length/6,m=new q,h=.5/a;for(let r=0,a=0;r<u.length;r+=3,a+=2)switch(s.fromArray(u,r),c.copy(s),c.x-=Math.sign(c.x)*h,c.y-=Math.sign(c.y)*h,c.z-=Math.sign(c.z)*h,c.normalize(),u[r+0]=l.x*Math.sign(s.x)+c.x*i,u[r+1]=l.y*Math.sign(s.y)+c.y*i,u[r+2]=l.z*Math.sign(s.z)+c.z*i,d[r+0]=c.x,d[r+1]=c.y,d[r+2]=c.z,Math.floor(r/p)){case 0:m.set(1,0,0),f[a+0]=nd(m,c,`z`,`y`,i,n),f[a+1]=1-nd(m,c,`y`,`z`,i,t);break;case 1:m.set(-1,0,0),f[a+0]=1-nd(m,c,`z`,`y`,i,n),f[a+1]=1-nd(m,c,`y`,`z`,i,t);break;case 2:m.set(0,1,0),f[a+0]=1-nd(m,c,`x`,`z`,i,e),f[a+1]=nd(m,c,`z`,`x`,i,n);break;case 3:m.set(0,-1,0),f[a+0]=1-nd(m,c,`x`,`z`,i,e),f[a+1]=1-nd(m,c,`z`,`x`,i,n);break;case 4:m.set(0,0,1),f[a+0]=1-nd(m,c,`x`,`y`,i,e),f[a+1]=1-nd(m,c,`y`,`x`,i,t);break;case 5:m.set(0,0,-1),f[a+0]=nd(m,c,`x`,`y`,i,e),f[a+1]=1-nd(m,c,`y`,`x`,i,t);break}}static fromJSON(t){return new e(t.width,t.height,t.depth,t.segments,t.radius)}};function id(e,t=!1){let n=e[0].index!==null,r=new Set(Object.keys(e[0].attributes)),i=new Set(Object.keys(e[0].morphAttributes)),a={},o={},s=e[0].morphTargetsRelative,c=new Mn,l=0;for(let u=0;u<e.length;++u){let d=e[u],f=0;if(n!==(d.index!==null))return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them.`),null;for(let e in d.attributes){if(!r.has(e))return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. All geometries must have compatible attributes; make sure "`+e+`" attribute exists among all geometries, or in none of them.`),null;a[e]===void 0&&(a[e]=[]),a[e].push(d.attributes[e]),f++}if(f!==r.size)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. Make sure all geometries have the same number of attributes.`),null;if(s!==d.morphTargetsRelative)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. .morphTargetsRelative must be consistent throughout all geometries.`),null;for(let e in d.morphAttributes){if(!i.has(e))return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`.  .morphAttributes must be consistent throughout all geometries.`),null;o[e]===void 0&&(o[e]=[]),o[e].push(d.morphAttributes[e])}if(t){let e;if(n)e=d.index.count;else if(d.attributes.position!==void 0)e=d.attributes.position.count;else return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index `+u+`. The geometry must have either an index or a position attribute`),null;c.addGroup(l,e,u),l+=e}}if(n){let t=0,n=[];for(let r=0;r<e.length;++r){let i=e[r].index;for(let e=0;e<i.count;++e)n.push(i.getX(e)+t);t+=e[r].attributes.position.count}c.setIndex(n)}for(let e in a){let t=ad(a[e]);if(!t)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the `+e+` attribute.`),null;c.setAttribute(e,t)}for(let e in o){let t=o[e][0].length;if(t!==0){c.morphAttributes=c.morphAttributes||{},c.morphAttributes[e]=[];for(let n=0;n<t;++n){let t=[];for(let r=0;r<o[e].length;++r)t.push(o[e][r][n]);let r=ad(t);if(!r)return console.error(`THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the `+e+` morphAttribute.`),null;c.morphAttributes[e].push(r)}}}return c}function ad(e){let t,n,r,i=-1,a=0;for(let o=0;o<e.length;++o){let s=e[o];if(t===void 0&&(t=s.array.constructor),t!==s.array.constructor)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes.`),null;if(n===void 0&&(n=s.itemSize),n!==s.itemSize)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes.`),null;if(r===void 0&&(r=s.normalized),r!==s.normalized)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes.`),null;if(i===-1&&(i=s.gpuType),i!==s.gpuType)return console.error(`THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes.`),null;a+=s.count*n}let o=new t(a),s=new vn(o,n,r),c=0;for(let t=0;t<e.length;++t){let r=e[t];if(r.isInterleavedBufferAttribute){let e=c/n;for(let t=0,i=r.count;t<i;t++)for(let i=0;i<n;i++){let n=r.getComponent(t,i);s.setComponent(t+e,i,n)}}else o.set(r.array,c);c+=r.count*n}return i!==void 0&&(s.gpuType=i),s}function od(e,t=Math.PI/3){let n=e.index?e.toNonIndexed():e,r=n.attributes.position,i=r.count,a;if(r.isBufferAttribute===!0&&r.itemSize===3&&r.normalized===!1)a=r.array;else{a=new Float64Array(i*3);for(let e=0;e<i;e++)a[3*e+0]=r.getX(e),a[3*e+1]=r.getY(e),a[3*e+2]=r.getZ(e)}let o=Math.cos(t),s=1.0000000001*100,c=i/3,l=new Float64Array(c*3);for(let e=0;e<c;e++){let t=9*e,n=a[t+0],r=a[t+1],i=a[t+2],o=a[t+3],s=a[t+4],c=a[t+5],u=a[t+6],d=a[t+7],f=a[t+8],p=u-o,m=d-s,h=f-c,g=n-o,_=r-s,v=i-c,y=m*v-h*_,b=h*g-p*v,x=p*_-m*g,S=1/(Math.sqrt(y*y+b*b+x*x)||1);l[3*e+0]=y*S,l[3*e+1]=b*S,l[3*e+2]=x*S}let u=new Int32Array(i),d=new Float64Array(i*3),f=1;for(;f<i*2;)f<<=1;let p=f-1,m=new Int32Array(f),h=0;for(let e=0;e<i;e++){let t=3*e,n=Math.trunc(a[t+0]*s),r=Math.trunc(a[t+1]*s),i=Math.trunc(a[t+2]*s),o=(Math.imul(n,73856093)^Math.imul(r,19349663)^Math.imul(i,83492791))&p;for(;;){let t=m[o];if(t===0){let t=3*h;d[t+0]=n,d[t+1]=r,d[t+2]=i,m[o]=h+1,u[e]=h++;break}let a=3*(t-1);if(d[a+0]===n&&d[a+1]===r&&d[a+2]===i){u[e]=t-1;break}o=o+1&p}}let g=new Int32Array(h+1);for(let e=0;e<i;e++)g[u[e]+1]++;for(let e=0;e<h;e++)g[e+1]+=g[e];let _=new Int32Array(i),v=g.slice(0,h);for(let e=0;e<c;e++){let t=3*e;_[v[u[t+0]]++]=e,_[v[u[t+1]]++]=e,_[v[u[t+2]]++]=e}let y=new Float32Array(i*3);for(let e=0;e<c;e++){let t=3*e,n=l[t+0],r=l[t+1],i=l[t+2];for(let e=0;e<3;e++){let a=t+e,s=u[a],c=0,d=0,f=0;for(let e=g[s],t=g[s+1];e<t;e++){let t=3*_[e],a=l[t+0],s=l[t+1],u=l[t+2];n*a+r*s+i*u>o&&(c+=a,d+=s,f+=u)}let p=1/(Math.sqrt(c*c+d*d+f*f)||1);y[3*a+0]=c*p,y[3*a+1]=d*p,y[3*a+2]=f*p}}return n.setAttribute(`normal`,new vn(y,3,!1)),n}var sd=[.3,.88,4,0],cd=[.5,.05,0,0],ld=[.95,0,2,1],ud=(e,t,n,r=0,i=0,a=0,o=.01,s=2)=>new rd(e,t,n,s,Math.min(o,e/2.01,t/2.01,n/2.01)).translate(r,i,a),dd=(e,t,n=0,r=0,i=0,a=e,o=14)=>new pi(a,e,t,o).translate(n,r,i),fd=(e,t,n=8)=>new Ba(new Ti(e.map(e=>new q(...e))),e.length*5,t,n);function pd(e,t){let n=e.getAttribute(`position`),r=new q;for(let e=0;e<n.count;e++)r.fromBufferAttribute(n,e),t(r),n.setXYZ(e,r.x,r.y,r.z);return e.computeVertexNormals(),e}function md(e){return id(e.map(([e,t,n])=>{let r=e.index?e.toNonIndexed():e,i=r.getAttribute(`position`).count,a=new X(t);for(let e of Object.keys(r.attributes))e!==`position`&&e!==`normal`&&r.deleteAttribute(e);return r.setAttribute(`color`,new vn(Float32Array.from({length:i*3},(e,t)=>a.toArray()[t%3]),3)),r.setAttribute(`finish`,new vn(Float32Array.from({length:i*4},(e,t)=>n[t%4]),4)),r.morphAttributes={},r}))}var hd=()=>{let e=[];for(let t=0;t<5;t++){let n=t*Math.PI*.4+.3,r=Math.sin(n),i=Math.cos(n);e.push([ud(.045,.035,.29,0,.085,.15,.012,1).rotateY(n),10134446,sd]),e.push([new za(.022,.013,6,12).rotateY(n+.8).translate(r*.29,.036,i*.29),1382429,cd])}e.push([dd(.036,.06,0,.1,0,.03),10134446,sd],[dd(.024,.36,0,.28,0),11976134,sd],[dd(.034,.16,0,.2,0),1843239,cd],[ud(.2,.03,.22,0,.47,0,.01,1),1843239,cd]),e.push([pd(new rd(.52,.1,.51,5,.045),e=>{e.y+=.535+.05*e.x*e.x*4-(e.z<-.12?(e.z+.12)**2*1.6:0)}),16777215,ld]),e.push([pd(new rd(.48,.6,.055,6,.026),e=>{let t=e.y+.3;e.z+=.255-e.x*e.x*.9+.2*t*t-.05*Math.sin(t*5),e.x*=1-.22*t*t,e.y+=.92}),16777215,ld]),e.push([fd([[0,.47,.1],[0,.49,.27],[0,.66,.325],[0,.86,.32]],.019),1843239,cd]);for(let t of[-1,1])e.push([fd([[t*.2,.475,.04],[t*.3,.5,.04],[t*.305,.62,.04],[t*.3,.755,.03]],.013),10134446,sd],[ud(.06,.026,.25,t*.3,.77,0,.012),1843239,cd]);return md(e)},gd=()=>md([[ud(.46,.018,.075,0,.925,-.2,.009,3),1777705,[.25,.8,4,0]],[ud(.36,.004,.018,0,.9355,-.2,.002,1),12449535,[1,0,0,0]],[ud(.462,.005,.077,0,.92,-.2,.0025,1),15775082,sd],[dd(.012,.006,.2,.936,-.2),15775082,sd]]),_d=()=>md([[new Pa([[0,.004],[.034,.004],[.04,.012],[.043,.1],[.0405,.103],[.0375,.1],[.036,.085]].map(([e,t])=>new K(e,t)),24),16777215,[.2,0,0,1]],[new za(.027,.0065,8,18,Math.PI*1.15).rotateZ(-Math.PI*.575).translate(.041,.055,0),16777215,[.2,0,0,1]],[new fi(.037,20).rotateX(-Math.PI/2).translate(0,.086,0),2823949,[.1,0,0,0]]]),vd=()=>md([[ud(.23,.012,.31,0,.922,0,.004),16777215,[.7,0,2,1]],[ud(.216,.01,.296,.004,.931,0,.002,1),16052714,[.9,0,0,0]],[ud(.23,.004,.31,0,.938,0,.002,1),16777215,[.7,0,2,1]],[dd(.0045,.15).rotateX(Math.PI/2).rotateY(.35).translate(.16,.921,.02),13214044,sd]]),yd=()=>md([[dd(.075,.016,0,.923,0,.07,24),2106412,sd],[fd([[0,.925,0],[-.03,1.1,0],[-.02,1.27,.02]],.007),2106412,sd],[fd([[-.02,1.27,.02],[.06,1.4,.08],[.13,1.42,.13]],.007),2106412,sd],[new mi(.066,.1,24,1,!0).rotateX(-.35).rotateZ(-.3).translate(.15,1.38,.145),2106412,sd],[new Ra(.026,12,8).translate(.156,1.352,.15),16773327,[1,0,0,0]]]),bd=()=>md([[new rd(1,1,1,5,.16),16777215,ld]]);function xd(e,t,n,r){let i=[],a=[],o=[],s=[],c=new X(n),l=new X(r),u=new X;for(let n=0;n<e;n++){let e=t(n),r=(t,n)=>{let r=e.width*Math.sin(Math.PI*(n*.97+.02)**.75)**.9*(t-.5),i=e.length*n*Math.cos(e.lift-e.droop*n*.6),a=e.length*n*Math.sin(e.lift-e.droop*n*.6)-Math.abs(t-.5)*-r*.4;return new q((e.x??0)+Math.sin(e.turn)*i+Math.cos(e.turn)*r,(e.y??0)+a+Math.abs(r)*.35,(e.z??0)+Math.cos(e.turn)*i-Math.sin(e.turn)*r)};u.copy(c).lerp(l,n*37%17/17);for(let e=0;e<7;e++)for(let t=0;t<2;t++){let n=[[t,e],[t+1,e],[t+1,e+1],[t,e],[t+1,e+1],[t,e+1]].map(([e,t])=>r(e/2,t/7));for(let t=0;t<6;t+=3){let r=new q().crossVectors(n[t+1].clone().sub(n[t]),n[t+2].clone().sub(n[t])).normalize();r.y<0&&r.negate();for(let c=0;c<3;c++){i.push(...n[t+c].toArray()),a.push(r.x,r.y,r.z);let l=.72+e/7*.4;o.push(u.r*l,u.g*l,u.b*l),s.push(.52,0,5,0)}}}}let d=new Mn;return d.setAttribute(`position`,new Z(i,3)),d.setAttribute(`normal`,new Z(a,3)),d.setAttribute(`color`,new Z(o,3)),d.setAttribute(`finish`,new Z(s,4)),d}var Sd=()=>id([md([[new Pa([[0,0],[.22,0],[.25,.02],[.3,.5],[.31,.56],[.28,.565],[.27,.5]].map(([e,t])=>new K(e,t)),32),15789284,[.45,0,3,0]],[new fi(.275,24).rotateX(-Math.PI/2).translate(0,.51,0),2957337,[1,0,2,0]],...[0,1,2,3,4].map(e=>[fd([[.05*Math.sin(e*2),.5,.05*Math.cos(e*2)],[.09*Math.sin(e*2.2),.9,.09*Math.cos(e*2.2)],[.16*Math.sin(e*2.5),1.2+.08*e,.16*Math.cos(e*2.5)]],.011,5),5857852,[.8,0,1,0]])]),xd(46,e=>{let t=e/46;return{lift:1.35-1.15*(e*13%46)/46,turn:e*2.399,length:.42+.26*(e*7%11)/11,width:.17+.07*(e*5%7)/7,droop:1.1+.5*(e*3%5)/5,x:.1*Math.sin(e*2.4),y:.72+.62*t,z:.1*Math.cos(e*2.4)}},1919539,5212749)]),Cd=[.7,0,5,1],wd=()=>{let e=[],t=[],n=[],r=[],i=new q,a=new q,o=new q,s=new q;for(let c=0;c<180;c++){let l=1-2*(c+.5)/180,u=Math.sqrt(1-l*l),d=c*2.399,f=.36+.14*(c*29%13/13);i.set(Math.sin(d)*u,l,Math.cos(d)*u),s.copy(i).multiplyScalar(f),a.set(Math.cos(d*1.7),.35*Math.sin(c),-Math.sin(d*1.7)).addScaledVector(i,-.3).normalize(),o.crossVectors(i,a).normalize().addScaledVector(i,.35);let p=.068+.028*(c*7%5)/5,m=.62+.45*(l*.5+.5)+.12*(c*11%7/7),h=[[-1,0],[0,-.62],[0,.62],[0,.62],[0,-.62],[1.15,0]].map(([e,t])=>s.clone().addScaledVector(a,e*p).addScaledVector(o,t*p));for(let a of h){e.push(a.x,a.y,a.z);let s=i.clone().lerp(o,.15).normalize();t.push(s.x,s.y,s.z),n.push(m,m,m),r.push(...Cd)}}let c=new Mn;return c.setAttribute(`position`,new Z(e,3)),c.setAttribute(`normal`,new Z(t,3)),c.setAttribute(`color`,new Z(n,3)),c.setAttribute(`finish`,new Z(r,4)),id([c,md([[Td(1,.37),8026746,Cd]])])};function Td(e,t){return pd(new Na(t,e),e=>{let n=e.length()/t;e.multiplyScalar((.86+.13*Math.sin(e.x/t*5.1+1)*Math.sin(e.y/t*4.3+2)*Math.sin(e.z/t*4.7)+.09*Math.sin(e.x/t*9+e.z/t*7))/n)})}var Ed={chair:hd,projector:gd,mug:_d,papers:vd,lamp:yd,cushion:bd,plant:Sd,crown:wd,canopy:()=>{let e=Td(1,.5),t=e.getAttribute(`normal`),n=e.getAttribute(`position`);for(let e=0;e<t.count;e++){let r=new q().fromBufferAttribute(n,e).normalize().lerp(new q().fromBufferAttribute(t,e),.45).normalize();t.setXYZ(e,r.x,r.y,r.z)}return md([[e,16777215,Cd]])},palm:()=>{let e=[],t=[],n=[],r=[],i=new X(2906924),a=new X(7182917),o=new X;for(let s=0;s<15;s++){let c=s*2.399,l=1.15-1.45*(s*7%15)/15,u=e=>{let t=Math.cos(l)*e*.95+.05*e,n=Math.sin(l)*e*.8-.62*e*e*(1.1-l*.3);return new q(Math.sin(c)*t,n,Math.cos(c)*t)},d=new q(Math.cos(c),0,-Math.sin(c));for(let c=1;c<17;c++){let l=c/17,f=u(l),p=u(l+.045),m=p.clone().sub(f).normalize(),h=.3*Math.sin(Math.PI*Math.min(1,l*.86+.12))+.03;o.copy(i).lerp(a,.25+.6*l*(s%3+1)/3);for(let i of[-1,1]){let a=f.clone().addScaledVector(d,i*h).addScaledVector(m,h*.75);a.y-=h*.42;let s=new q(d.x*i*.4,1,d.z*i*.4).normalize();for(let i of[f,p,a]){e.push(i.x,i.y,i.z),t.push(s.x,s.y,s.z);let c=i===a?1.15:.8;n.push(o.r*c,o.g*c,o.b*c),r.push(.55,0,0,0)}}}}let s=new Mn;return s.setAttribute(`position`,new Z(e,3)),s.setAttribute(`normal`,new Z(t,3)),s.setAttribute(`color`,new Z(n,3)),s.setAttribute(`finish`,new Z(r,4)),s}},Dd=Iu;function Od(e){return()=>((e=Math.imul(1664525,e)+1013904223|0)>>>0)/4294967296}function kd(e,t,n){let r=document.createElement(`canvas`);r.width=e,r.height=t,n(r.getContext(`2d`));let i=new oi(r);return i.colorSpace=A,i.anisotropy=4,i}var Ad=new lr,jd=class{place;scene=new Rt;dummy=new Dt;batches=new Map;grounded=[];constructor(e=`street`){this.place=e}haze=kd(96,96,e=>{let t=e.createRadialGradient(48,48,0,48,48,48);for(let[e,n]of[[0,1],[.12,.72],[.38,.25],[.7,.06],[1,0]])t.addColorStop(e,`rgba(255,255,255,`+n+`)`);e.fillStyle=t,e.fillRect(0,0,96,96)});lightMaterials=new Map;shape(e,t,n,r,i,a,o,s,c=0){let l=s[0]!==`+`,u=e+l,d=this.batches.get(u);if(!d){let t=this.place===`room`;d={type:e,geometry:e===`ball`?new Ra(.5,t?24:9,t?16:6):e===`rod`?t&&l?Ju():new pi(.5,.5,1,12):t&&l?qu():new ui,lit:l,matrices:[],colors:[],finishes:[]},this.batches.set(u,d)}let f=this.dummy;f.position.set(t,n,r),f.scale.set(i,a,o),f.rotation.y=c,f.updateMatrix(),d.matrices.push(f.matrix.clone()),d.colors.push(new X(l?s:s.slice(1))),l&&(d.finishes.push(...this.finish_??zu(s,i,a,o,this.place===`street`)),n-a/2<.3&&a>.05&&i<12&&o<12&&this.grounded.push([t,r,i,o,c,a]))}finish_;made(e,t){this.finish_=e,t(),this.finish_=void 0}stations=[];station(e,t){this.put(`projector`,e,0,t),this.stations.push(new et().makeTranslation(e,0,t))}put(e,t,n,r,i=0,a=`#ffffff`,o=1,s=o,c=o){let l=this.batches.get(e);l||(l={type:e,geometry:Ed[e](),lit:!0,matrices:[],colors:[],finishes:[]},this.batches.set(e,l));let u=this.dummy;u.position.set(t,n,r),u.scale.set(o,s,c),u.rotation.y=i,u.updateMatrix(),l.matrices.push(u.matrix.clone()),l.colors.push(new X(a));let d=e===`chair`?.5:e===`plant`?.56:+(e===`cushion`);d&&n<.8&&this.grounded.push([t,r,d*o,d*c,i,1])}box=(e,t,n,r,i,a,o,s=0)=>this.shape(`box`,e,t,n,r,i,a,o,s);rod=(e,t,n,r,i,a)=>this.shape(`rod`,e,t,n,r,i,r,a);ball=(e,t,n,r,i,a,o)=>{if(this.place===`street`&&i>1&&/^#[0-9a-f]{6}$/i.test(o)){let s=new X(o);if(s.g>s.r*1.25&&s.g>s.b*.95){this.put(r>4.5?`canopy`:`crown`,e,t,n,(e*7.3+n*3.1)%6.28,`#`+s.lerp(new X(`#6b8f3f`),.42).getHexString(),r*1.12,i*1.1,a*1.12);return}}this.shape(`ball`,e,t,n,r,i,a,o)};finish(){let e=this.place===`room`,t=new Map;for(let{type:n,geometry:r,matrices:i,lit:a,colors:o,finishes:s}of this.batches.values()){let c=n in Ed,l=n===`ball`?`BALL`:n===`rod`?`ROUND`:`BLOCK`,u=a?c?`solid`:l:`light`,d=t.get(u);d||(d=a?Ku(e,c?`solid`:l):Ad,t.set(u,d)),a&&!c&&r.setAttribute(`finish`,new Tr(new Float32Array(s),4));let f=new Nr(r,d,i.length);i.forEach((e,t)=>{f.setMatrixAt(t,e),f.setColorAt(t,o[t])}),!e&&a&&(f.castShadow=n!==`canopy`,f.receiveShadow=!0),this.scene.add(f)}this.batches.clear(),this.stations.length&&this.scene.add(ed(this.stations)),this.stations=[]}settle(e,t,n){let r=kd(Math.round(e*16),Math.round(t*16),n=>{let r=n.canvas.width;n.canvas.height;for(let[i,a,o]of[[7,.5,0],[20,.34,.16]])for(let[s,c,l,u,d,f]of this.grounded)Math.abs(s)>e/2||Math.abs(c)>t/2||(n.save(),n.shadowColor=`rgba(12,14,24,`+a*Math.min(1,.45+f)+`)`,n.shadowBlur=i,n.shadowOffsetX=r*3,n.translate((s+e/2)*16-r*3,(c+t/2)*16),n.rotate(-d),n.fillStyle=`#000`,n.fillRect(-(l/2+o)*16,-(u/2+o)*16,(l+o*2)*16,(u+o*2)*16),n.restore())}),i=new xr(new Ia(e,t),new lr({map:r,transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));i.rotation.x=-Math.PI/2,i.position.y=n,i.renderOrder=1,this.scene.add(i),this.grounded=[]}reflect(e){this.scene.environment=Hu(this.place),this.scene.environmentIntensity=e}glow(e,t,n,r,i,a=.6){let o=i+a;this.lightMaterials.has(o)||this.lightMaterials.set(o,new Hn({map:this.haze,color:i,depthWrite:!1,opacity:a,transparent:!0,blending:2}));let s=new nr(this.lightMaterials.get(o));return s.scale.setScalar(r),s.position.set(e,t,n),this.scene.add(s),s}floorLight(e,t,n,r,i,a,o=.5){let s=a===`#000`,c=new xr(new Ia(r,i),new lr({map:this.haze,color:a,transparent:!0,opacity:o,depthWrite:!1,blending:s?1:2}));return c.rotation.x=-Math.PI/2,c.position.set(e,t,n),this.scene.add(c),c}panel(e,t,n,r,i,a,o=0,s=!1){let c=new xr(new Ia(r,i),new lr({map:a,transparent:s,depthWrite:!s}));return c.rotation.y=o,c.position.set(e,t,n),this.scene.add(c),c}logo(e,t,n,r,i=0){let a=new ko().load(Dd,()=>window.dispatchEvent(new Event(`tower-texture`)));return a.colorSpace=A,a.anisotropy=8,this.panel(e,t,n,r,r*165/1280,a,i,!0)}lights(e=!1){let t=new jo(e?16775935:9813759,e?10594764:6639788,e?1.62:1.18);this.scene.add(t);let n=new Jo(e?16772045:11586303,e?1.87:1.65);n.position.set(-40,60,32),this.scene.add(n);let r=new Jo(e?9814015:12227071,1.1);return r.position.set(25,23,-40),this.scene.add(r),{hemi:t,key:n,rim:r}}dispose=()=>{let e=new Set,t=new Set,n=new Set;this.scene.traverse(r=>{if(r instanceof xr||r instanceof Kr||r instanceof nr){r instanceof Nr&&r.dispose(),(r instanceof xr||r instanceof Kr)&&n.add(r.geometry);for(let n of Array.isArray(r.material)?r.material:[r.material])e.add(n),n.map&&t.add(n.map)}}),t.add(this.haze),this.scene.background instanceof Je&&t.add(this.scene.background),this.scene.environment&&t.add(this.scene.environment);for(let r of[...n,...t,...e])r.dispose();this.scene.clear()}};function Md(e,n,r,i){let a=new jd(`room`),{box:o,rod:s}=a,c=`#192535`,l=`#8f5734`,u=`+#ffce8f`,d=kd(1024,1024,e=>{e.fillStyle=`#273445`,e.fillRect(0,0,1024,1024);for(let t=0;t<1024;t+=256)for(let n=0;n<1024;n+=128){let r=e.createLinearGradient(t,n,t+180,n+110);r.addColorStop(0,`#435065`),r.addColorStop(1,`#263347`),e.fillStyle=r,e.fillRect(t+1,n+1,254,126)}for(let t of[27,997])e.fillStyle=`#ffe0b0`,e.shadowColor=`#ff931f`,e.shadowBlur=34,e.fillRect(t,0,5,1024),e.fillRect(t,0,5,1024)});d.wrapS=d.wrapT=t,d.repeat.set(n>30?3:2,2);let f=new xr(new Ia(n+.24,r+.24),new lr({map:d}));f.rotation.x=Math.PI/2,f.position.y=i,a.scene.add(f);for(let e of[-1,1]){o(0,i-.17,e*(r/2-.04),n,.36,.24,c),o(0,i-.31,e*(r/2-.175),n,.038,.032,u),o(e*(n/2-.04),i-.17,0,.24,.36,r,c),o(e*(n/2-.175),i-.31,0,.032,.038,r,u);for(let t of[-r/2+.32,0,r/2-.32]){let r=e*(n/2-.24);o(r,i/2,t,.48,i,1.02,c);for(let n=-3;n<=3;n++)o(r-e*.27,i/2,t+.123*n,.09,i,.087,l);o(r-e*.28,i/2,t+.49,.06,i,.025,u)}o(e*(n/2-.07),.27,0,.23,.55,r,c),o(e*(n/2-.1),.56,0,.32,.055,r,l),o(0,.16,e*(r/2-.05),n,.33,.16,c)}for(let e of n>30?[-13,0,13]:[0])for(let t of[-r*.29,r*.29]){o(e,i-.06,t,8.8,.12,5.9,c);for(let n=-8;n<=8;n++)o(e+n*.48,i-.14,t,.43,.12,5.48,n%3==0?`#694632`:`#79533f`);for(let n of[-1,1]){o(e,i-.16,t+n*2.82,8.7,.04,.056,u);for(let r=-1;r<=1;r++)s(e+r*3,i-.225,t+n*1.99,.26,.076,c),s(e+r*3,i-.27,t+n*1.99,.18,.018,`+#fff3d0`)}for(let n of[-1,1])s(e+n,i-.38,t,.025,.42,c);for(let[n,r]of[[1.3,`#472f23`],[1.265,`#ffe3b1`]]){let o=new xr(new za(n,.042,8,64),new lr({color:r}));o.rotation.x=Math.PI/2,o.position.set(e,i-(n===1.3?.56:.616),t),a.scene.add(o)}}a.finish();let p=new Ot;p.name=`interior-shell`,p.add(...a.scene.children.slice()),e.add(p),e.userData.enclosure={group:p,w:n,d:r,h:i}}function Nd(e,t){let n=e.userData.enclosure;n&&(n.group.visible=t.y<n.h-.025&&Math.abs(t.x)<n.w/2&&Math.abs(t.z)<n.d/2)}var Pd=864e5,Fd=Math.PI/180;function Id(e){let t=Math.floor,n=t(e/100),r=e%19,i=t((n+8)/25),a=(19*r+n-t(n/4)-t((n-i+1)/3)+15)%30,o=(32+n%4*2+2*t(e%100/4)-a-e%4)%7,s=a+o-7*t((r+11*a+22*o)/451);return Date.UTC(e,2,22+s)}function Ld(e){let t=e.getFullYear(),n=e.getMonth()+1,r=e.getDate();if(n===12&&r>=29||n===1&&r<=6)return`newYear`;if(n===12||n===11&&r>=25)return`christmas`;if(n===6)return`june`;let i=(Date.UTC(t,n-1,r)-Id(t))/Pd;return i>=-51&&i<=-46?`carnival`:i>=-7&&i<=0?`easter`:`normal`}function Rd(e){let t=e.getFullYear(),n=Date.UTC(t,0,1),r=(Date.UTC(t,e.getMonth(),e.getDate())-n)/Pd,i=e.getHours()+e.getMinutes()/60+e.getSeconds()/3600,a=2*Math.PI*(r+i/24-.5)/((Date.UTC(t+1,0,1)-n)/Pd),{sin:o,cos:s}=Math,c=229.18*(75e-6+.001868*s(a)-.032077*o(a)-.014615*s(2*a)-.040849*o(2*a)),l=.006918-.399912*s(a)+.070257*o(a)-.006758*s(2*a)+907e-6*o(2*a)-.002697*s(3*a)+.00148*o(3*a),u=(15*(i-12)+c/4-3.63)*Fd,d=-26.99*Fd,f=-s(l)*o(u),p=o(d)*o(l)+s(d)*s(l)*s(u),m=o(d)*s(l)*s(u)-s(d)*o(l),h=Math.asin(p)/Fd,g=(e,t)=>{let n=Math.max(0,Math.min(1,(h-e)/(t-e)));return n*n*(3-2*n)};return{x:f,y:p,z:m,altitude:h,daylight:g(-7,12),gold:g(-10,0)*(1-g(0,16)),night:1-g(-6,4),activity:.14+.86*((1+s((i-20)*Math.PI/12))/2)**2,hour:i}}var zd=173.1446326846693,Bd=149597870.69098932,Vd=.017453292519943295,Hd=.26179938779914946,Ud=57.29577951308232,Wd=3.819718634205488,Gd=365.24217,Kd=new Date(`2000-01-01T12:00:00Z`),qd=2*Math.PI,Jd=180/Math.PI*3600,Yd=484813681109536e-20,Xd=10800*60,Zd=2*Xd,Qd=7292115e-11,$d=Xd/Math.PI,ef=-.17-5*Math.log10($d);695700/Bd;var tf=.996647180302104,nf=tf*tf,rf=6378.1366,af=rf/Bd;rf*tf,1738.1/Bd,1736/Bd;var of=81.30056,sf=.0002959122082855911,cf=8887692390113509e-25,lf=2.825345909524226e-7,uf=8.459715185680659e-8,df=1.292024916781969e-8,ff=1.524358900784276e-8;cf/of;function pf(e){if(e!==!0&&e!==!1)throw console.trace(),`Value is not boolean: ${e}`;return e}function mf(e){if(!Number.isFinite(e))throw console.trace(),`Value is not a finite number: ${e}`;return e}function hf(e){return e-Math.floor(e)}function gf(e,t){let n=e.x*e.x+e.y*e.y+e.z*e.z;if(Math.abs(n)<1e-8)throw`AngleBetween: first vector is too short.`;let r=t.x*t.x+t.y*t.y+t.z*t.z;if(Math.abs(r)<1e-8)throw`AngleBetween: second vector is too short.`;let i=(e.x*t.x+e.y*t.y+e.z*t.z)/Math.sqrt(n*r);return i<=-1?180:i>=1?0:Ud*Math.acos(i)}var $;(function(e){e.Sun=`Sun`,e.Moon=`Moon`,e.Mercury=`Mercury`,e.Venus=`Venus`,e.Earth=`Earth`,e.Mars=`Mars`,e.Jupiter=`Jupiter`,e.Saturn=`Saturn`,e.Uranus=`Uranus`,e.Neptune=`Neptune`,e.Pluto=`Pluto`,e.SSB=`SSB`,e.EMB=`EMB`,e.Star1=`Star1`,e.Star2=`Star2`,e.Star3=`Star3`,e.Star4=`Star4`,e.Star5=`Star5`,e.Star6=`Star6`,e.Star7=`Star7`,e.Star8=`Star8`})($||={});var _f=[$.Star1,$.Star2,$.Star3,$.Star4,$.Star5,$.Star6,$.Star7,$.Star8],vf=[{ra:0,dec:0,dist:0},{ra:0,dec:0,dist:0},{ra:0,dec:0,dist:0},{ra:0,dec:0,dist:0},{ra:0,dec:0,dist:0},{ra:0,dec:0,dist:0},{ra:0,dec:0,dist:0},{ra:0,dec:0,dist:0}];function yf(e){let t=_f.indexOf(e);return t>=0?vf[t]:null}function bf(e){let t=yf(e);return t&&t.dist>0?t:null}var xf;(function(e){e[e.From2000=0]=`From2000`,e[e.Into2000=1]=`Into2000`})(xf||={});var Sf={Mercury:[[[[4.40250710144,0,0],[.40989414977,1.48302034195,26087.9031415742],[.050462942,4.47785489551,52175.8062831484],[.00855346844,1.16520322459,78263.70942472259],[.00165590362,4.11969163423,104351.61256629678],[.00034561897,.77930768443,130439.51570787099],[7583476e-11,3.71348404924,156527.41884944518]],[[26087.90313685529,0,0],[.01131199811,6.21874197797,26087.9031415742],[.00292242298,3.04449355541,52175.8062831484],[.00075775081,6.08568821653,78263.70942472259],[.00019676525,2.80965111777,104351.61256629678]]],[[[.11737528961,1.98357498767,26087.9031415742],[.02388076996,5.03738959686,52175.8062831484],[.01222839532,3.14159265359,0],[.0054325181,1.79644363964,78263.70942472259],[.0012977877,4.83232503958,104351.61256629678],[.00031866927,1.58088495658,130439.51570787099],[7963301e-11,4.60972126127,156527.41884944518]],[[.00274646065,3.95008450011,26087.9031415742],[.00099737713,3.14159265359,0]]],[[[.39528271651,0,0],[.07834131818,6.19233722598,26087.9031415742],[.00795525558,2.95989690104,52175.8062831484],[.00121281764,6.01064153797,78263.70942472259],[.00021921969,2.77820093972,104351.61256629678],[4354065e-11,5.82894543774,130439.51570787099]],[[.0021734774,4.65617158665,26087.9031415742],[.00044141826,1.42385544001,52175.8062831484]]]],Venus:[[[[3.17614666774,0,0],[.01353968419,5.59313319619,10213.285546211],[.00089891645,5.30650047764,20426.571092422],[5477194e-11,4.41630661466,7860.4193924392],[3455741e-11,2.6996444782,11790.6290886588],[2372061e-11,2.99377542079,3930.2096962196],[1317168e-11,5.18668228402,26.2983197998],[1664146e-11,4.25018630147,1577.3435424478],[1438387e-11,4.15745084182,9683.5945811164],[1200521e-11,6.15357116043,30639.856638633]],[[10213.28554621638,0,0],[.00095617813,2.4640651111,10213.285546211],[7787201e-11,.6247848222,20426.571092422]]],[[[.05923638472,.26702775812,10213.285546211],[.00040107978,1.14737178112,20426.571092422],[.00032814918,3.14159265359,0]],[[.00287821243,1.88964962838,10213.285546211]]],[[[.72334820891,0,0],[.00489824182,4.02151831717,10213.285546211],[1658058e-11,4.90206728031,20426.571092422],[1378043e-11,1.12846591367,11790.6290886588],[1632096e-11,2.84548795207,7860.4193924392],[498395e-11,2.58682193892,9683.5945811164],[221985e-11,2.01346696541,19367.1891622328],[237454e-11,2.55136053886,15720.8387848784]],[[.00034551041,.89198706276,10213.285546211]]]],Earth:[[[[1.75347045673,0,0],[.03341656453,4.66925680415,6283.0758499914],[.00034894275,4.62610242189,12566.1516999828],[3417572e-11,2.82886579754,3.523118349],[3497056e-11,2.74411783405,5753.3848848968],[3135899e-11,3.62767041756,77713.7714681205],[2676218e-11,4.41808345438,7860.4193924392],[2342691e-11,6.13516214446,3930.2096962196],[1273165e-11,2.03709657878,529.6909650946],[1324294e-11,.74246341673,11506.7697697936],[901854e-11,2.04505446477,26.2983197998],[1199167e-11,1.10962946234,1577.3435424478],[857223e-11,3.50849152283,398.1490034082],[779786e-11,1.17882681962,5223.6939198022],[99025e-10,5.23268072088,5884.9268465832],[753141e-11,2.53339052847,5507.5532386674],[505267e-11,4.58292599973,18849.2275499742],[492392e-11,4.20505711826,775.522611324],[356672e-11,2.91954114478,.0673103028],[284125e-11,1.89869240932,796.2980068164],[242879e-11,.34481445893,5486.777843175],[317087e-11,5.84901948512,11790.6290886588],[271112e-11,.31486255375,10977.078804699],[206217e-11,4.80646631478,2544.3144198834],[205478e-11,1.86953770281,5573.1428014331],[202318e-11,2.45767790232,6069.7767545534],[126225e-11,1.08295459501,20.7753954924],[155516e-11,.83306084617,213.299095438]],[[6283.0758499914,0,0],[.00206058863,2.67823455808,6283.0758499914],[4303419e-11,2.63512233481,12566.1516999828]],[[8721859e-11,1.07253635559,6283.0758499914]]],[[],[[.00227777722,3.4137662053,6283.0758499914],[3805678e-11,3.37063423795,12566.1516999828]]],[[[1.00013988784,0,0],[.01670699632,3.09846350258,6283.0758499914],[.00013956024,3.05524609456,12566.1516999828],[308372e-10,5.19846674381,77713.7714681205],[1628463e-11,1.17387558054,5753.3848848968],[1575572e-11,2.84685214877,7860.4193924392],[924799e-11,5.45292236722,11506.7697697936],[542439e-11,4.56409151453,3930.2096962196],[47211e-10,3.66100022149,5884.9268465832],[8.5831e-7,1.27079125277,161000.6857376741],[5.7056e-7,2.01374292245,83996.84731811189],[5.5736e-7,5.2415979917,71430.69561812909],[174844e-11,3.01193636733,18849.2275499742],[243181e-11,4.2734953079,11790.6290886588]],[[.00103018607,1.10748968172,6283.0758499914],[1721238e-11,1.06442300386,12566.1516999828]],[[4359385e-11,5.78455133808,6283.0758499914]]]],Mars:[[[[6.20347711581,0,0],[.18656368093,5.0503710027,3340.6124266998],[.01108216816,5.40099836344,6681.2248533996],[.00091798406,5.75478744667,10021.8372800994],[.00027744987,5.97049513147,3.523118349],[.00010610235,2.93958560338,2281.2304965106],[.00012315897,.84956094002,2810.9214616052],[8926784e-11,4.15697846427,.0172536522],[8715691e-11,6.11005153139,13362.4497067992],[6797556e-11,.36462229657,398.1490034082],[7774872e-11,3.33968761376,5621.8429232104],[3575078e-11,1.6618650571,2544.3144198834],[4161108e-11,.22814971327,2942.4634232916],[3075252e-11,.85696614132,191.4482661116],[2628117e-11,.64806124465,3337.0893083508],[2937546e-11,6.07893711402,.0673103028],[2389414e-11,5.03896442664,796.2980068164],[2579844e-11,.02996736156,3344.1355450488],[1528141e-11,1.14979301996,6151.533888305],[1798806e-11,.65634057445,529.6909650946],[1264357e-11,3.62275122593,5092.1519581158],[1286228e-11,3.06796065034,2146.1654164752],[1546404e-11,2.91579701718,1751.539531416],[1024902e-11,3.69334099279,8962.4553499102],[891566e-11,.18293837498,16703.062133499],[858759e-11,2.4009381194,2914.0142358238],[832715e-11,2.46418619474,3340.5951730476],[83272e-10,4.49495782139,3340.629680352],[712902e-11,3.66335473479,1059.3819301892],[748723e-11,3.82248614017,155.4203994342],[723861e-11,.67497311481,3738.761430108],[635548e-11,2.92182225127,8432.7643848156],[655162e-11,.48864064125,3127.3133312618],[550474e-11,3.81001042328,.9803210682],[55275e-10,4.47479317037,1748.016413067],[425966e-11,.55364317304,6283.0758499914],[415131e-11,.49662285038,213.299095438],[472167e-11,3.62547124025,1194.4470102246],[306551e-11,.38052848348,6684.7479717486],[312141e-11,.99853944405,6677.7017350506],[293198e-11,4.22131299634,20.7753954924],[302375e-11,4.48618007156,3532.0606928114],[274027e-11,.54222167059,3340.545116397],[281079e-11,5.88163521788,1349.8674096588],[231183e-11,1.28242156993,3870.3033917944],[283602e-11,5.7688543494,3149.1641605882],[236117e-11,5.75503217933,3333.498879699],[274033e-11,.13372524985,3340.6797370026],[299395e-11,2.78323740866,6254.6266625236]],[[3340.61242700512,0,0],[.01457554523,3.60433733236,3340.6124266998],[.00168414711,3.92318567804,6681.2248533996],[.00020622975,4.26108844583,10021.8372800994],[3452392e-11,4.7321039319,3.523118349],[2586332e-11,4.60670058555,13362.4497067992],[841535e-11,4.45864030426,2281.2304965106]],[[.00058152577,2.04961712429,3340.6124266998],[.00013459579,2.45738706163,6681.2248533996]]],[[[.03197134986,3.76832042431,3340.6124266998],[.00298033234,4.10616996305,6681.2248533996],[.00289104742,0,0],[.00031365539,4.4465105309,10021.8372800994],[34841e-9,4.7881254926,13362.4497067992]],[[.00217310991,6.04472194776,3340.6124266998],[.00020976948,3.14159265359,0],[.00012834709,1.60810667915,6681.2248533996]]],[[[1.53033488271,0,0],[.1418495316,3.47971283528,3340.6124266998],[.00660776362,3.81783443019,6681.2248533996],[.00046179117,4.15595316782,10021.8372800994],[8109733e-11,5.55958416318,2810.9214616052],[7485318e-11,1.77239078402,5621.8429232104],[5523191e-11,1.3643630377,2281.2304965106],[382516e-10,4.49407183687,13362.4497067992],[2306537e-11,.09081579001,2544.3144198834],[1999396e-11,5.36059617709,3337.0893083508],[2484394e-11,4.9254563992,2942.4634232916],[1960195e-11,4.74249437639,3344.1355450488],[1167119e-11,2.11260868341,5092.1519581158],[1102816e-11,5.00908403998,398.1490034082],[899066e-11,4.40791133207,529.6909650946],[992252e-11,5.83861961952,6151.533888305],[807354e-11,2.10217065501,1059.3819301892],[797915e-11,3.44839203899,796.2980068164],[740975e-11,1.49906336885,2146.1654164752]],[[.01107433345,2.03250524857,3340.6124266998],[.00103175887,2.37071847807,6681.2248533996],[128772e-9,0,0],[.0001081588,2.70888095665,10021.8372800994]],[[.00044242249,.47930604954,3340.6124266998],[8138042e-11,.86998389204,6681.2248533996]]]],Jupiter:[[[[.59954691494,0,0],[.09695898719,5.06191793158,529.6909650946],[.00573610142,1.44406205629,7.1135470008],[.00306389205,5.41734730184,1059.3819301892],[.00097178296,4.14264726552,632.7837393132],[.00072903078,3.64042916389,522.5774180938],[.00064263975,3.41145165351,103.0927742186],[.00039806064,2.29376740788,419.4846438752],[.00038857767,1.27231755835,316.3918696566],[.00027964629,1.7845459182,536.8045120954],[.0001358973,5.7748104079,1589.0728952838],[8246349e-11,3.5822792584,206.1855484372],[8768704e-11,3.63000308199,949.1756089698],[7368042e-11,5.0810119427,735.8765135318],[626315e-10,.02497628807,213.299095438],[6114062e-11,4.51319998626,1162.4747044078],[4905396e-11,1.32084470588,110.2063212194],[5305285e-11,1.30671216791,14.2270940016],[5305441e-11,4.18625634012,1052.2683831884],[4647248e-11,4.69958103684,3.9321532631],[3045023e-11,4.31676431084,426.598190876],[2609999e-11,1.56667394063,846.0828347512],[2028191e-11,1.06376530715,3.1813937377],[1764763e-11,2.14148655117,1066.49547719],[1722972e-11,3.88036268267,1265.5674786264],[1920945e-11,.97168196472,639.897286314],[1633223e-11,3.58201833555,515.463871093],[1431999e-11,4.29685556046,625.6701923124],[973272e-11,4.09764549134,95.9792272178]],[[529.69096508814,0,0],[.00489503243,4.2208293947,529.6909650946],[.00228917222,6.02646855621,7.1135470008],[.00030099479,4.54540782858,1059.3819301892],[.0002072092,5.45943156902,522.5774180938],[.00012103653,.16994816098,536.8045120954],[6067987e-11,4.42422292017,103.0927742186],[5433968e-11,3.98480737746,419.4846438752],[4237744e-11,5.89008707199,14.2270940016]],[[.00047233601,4.32148536482,7.1135470008],[.00030649436,2.929777887,529.6909650946],[.00014837605,3.14159265359,0]]],[[[.02268615702,3.55852606721,529.6909650946],[.00109971634,3.90809347197,1059.3819301892],[.00110090358,0,0],[8101428e-11,3.60509572885,522.5774180938],[6043996e-11,4.25883108339,1589.0728952838],[6437782e-11,.30627119215,536.8045120954]],[[.00078203446,1.52377859742,529.6909650946]]],[[[5.20887429326,0,0],[.25209327119,3.49108639871,529.6909650946],[.00610599976,3.84115365948,1059.3819301892],[.00282029458,2.57419881293,632.7837393132],[.00187647346,2.07590383214,522.5774180938],[.00086792905,.71001145545,419.4846438752],[.00072062974,.21465724607,536.8045120954],[.00065517248,5.9799588479,316.3918696566],[.00029134542,1.67759379655,103.0927742186],[.00030135335,2.16132003734,949.1756089698],[.00023453271,3.54023522184,735.8765135318],[.00022283743,4.19362594399,1589.0728952838],[.00023947298,.2745803748,7.1135470008],[.00013032614,2.96042965363,1162.4747044078],[970336e-10,1.90669633585,206.1855484372],[.00012749023,2.71550286592,1052.2683831884],[7057931e-11,2.18184839926,1265.5674786264],[6137703e-11,6.26418240033,846.0828347512],[2616976e-11,2.00994012876,1581.959348283]],[[.0127180152,2.64937512894,529.6909650946],[.00061661816,3.00076460387,1059.3819301892],[.00053443713,3.89717383175,522.5774180938],[.00031185171,4.88276958012,536.8045120954],[.00041390269,0,0]]]],Saturn:[[[[.87401354025,0,0],[.11107659762,3.96205090159,213.299095438],[.01414150957,4.58581516874,7.1135470008],[.00398379389,.52112032699,206.1855484372],[.00350769243,3.30329907896,426.598190876],[.00206816305,.24658372002,103.0927742186],[792713e-9,3.84007056878,220.4126424388],[.00023990355,4.66976924553,110.2063212194],[.00016573588,.43719228296,419.4846438752],[.00014906995,5.76903183869,316.3918696566],[.0001582029,.93809155235,632.7837393132],[.00014609559,1.56518472,3.9321532631],[.00013160301,4.44891291899,14.2270940016],[.00015053543,2.71669915667,639.897286314],[.00013005299,5.98119023644,11.0457002639],[.00010725067,3.12939523827,202.2533951741],[5863206e-11,.23656938524,529.6909650946],[5227757e-11,4.20783365759,3.1813937377],[6126317e-11,1.76328667907,277.0349937414],[5019687e-11,3.17787728405,433.7117378768],[459255e-10,.61977744975,199.0720014364],[4005867e-11,2.24479718502,63.7358983034],[2953796e-11,.98280366998,95.9792272178],[387367e-10,3.22283226966,138.5174968707],[2461186e-11,2.03163875071,735.8765135318],[3269484e-11,.77492638211,949.1756089698],[1758145e-11,3.2658010994,522.5774180938],[1640172e-11,5.5050445305,846.0828347512],[1391327e-11,4.02333150505,323.5054166574],[1580648e-11,4.37265307169,309.2783226558],[1123498e-11,2.83726798446,415.5524906121],[1017275e-11,3.71700135395,227.5261894396],[848642e-11,3.1915017083,209.3669421749]],[[213.2990952169,0,0],[.01297370862,1.82834923978,213.299095438],[.00564345393,2.88499717272,7.1135470008],[.00093734369,1.06311793502,426.598190876],[.00107674962,2.27769131009,206.1855484372],[.00040244455,2.04108104671,220.4126424388],[.00019941774,1.2795439047,103.0927742186],[.00010511678,2.7488034213,14.2270940016],[6416106e-11,.38238295041,639.897286314],[4848994e-11,2.43037610229,419.4846438752],[4056892e-11,2.92133209468,110.2063212194],[3768635e-11,3.6496533078,3.9321532631]],[[.0011644133,1.17988132879,7.1135470008],[.00091841837,.0732519584,213.299095438],[.00036661728,0,0],[.00015274496,4.06493179167,206.1855484372]]],[[[.04330678039,3.60284428399,213.299095438],[.00240348302,2.85238489373,426.598190876],[.00084745939,0,0],[.00030863357,3.48441504555,220.4126424388],[.00034116062,.57297307557,206.1855484372],[.0001473407,2.11846596715,639.897286314],[9916667e-11,5.79003188904,419.4846438752],[6993564e-11,4.7360468972,7.1135470008],[4807588e-11,5.43305312061,316.3918696566]],[[.00198927992,4.93901017903,213.299095438],[.00036947916,3.14159265359,0],[.00017966989,.5197943111,426.598190876]]],[[[9.55758135486,0,0],[.52921382865,2.39226219573,213.299095438],[.01873679867,5.2354960466,206.1855484372],[.01464663929,1.64763042902,426.598190876],[.00821891141,5.93520042303,316.3918696566],[.00547506923,5.0153261898,103.0927742186],[.0037168465,2.27114821115,220.4126424388],[.00361778765,3.13904301847,7.1135470008],[.00140617506,5.70406606781,632.7837393132],[.00108974848,3.29313390175,110.2063212194],[.00069006962,5.94099540992,419.4846438752],[.00061053367,.94037691801,639.897286314],[.00048913294,1.55733638681,202.2533951741],[.00034143772,.19519102597,277.0349937414],[.00032401773,5.47084567016,949.1756089698],[.00020936596,.46349251129,735.8765135318],[9796004e-11,5.20477537945,1265.5674786264],[.00011993338,5.98050967385,846.0828347512],[208393e-9,1.52102476129,433.7117378768],[.00015298404,3.0594381494,529.6909650946],[6465823e-11,.17732249942,1052.2683831884],[.00011380257,1.7310542704,522.5774180938],[3419618e-11,4.94550542171,1581.959348283]],[[.0618298134,.2584351148,213.299095438],[.00506577242,.71114625261,206.1855484372],[.00341394029,5.79635741658,426.598190876],[.00188491195,.47215589652,220.4126424388],[.00186261486,3.14159265359,0],[.00143891146,1.40744822888,7.1135470008]],[[.00436902572,4.78671677509,213.299095438]]]],Uranus:[[[[5.48129294297,0,0],[.09260408234,.89106421507,74.7815985673],[.01504247898,3.6271926092,1.4844727083],[.00365981674,1.89962179044,73.297125859],[.00272328168,3.35823706307,149.5631971346],[.00070328461,5.39254450063,63.7358983034],[.00068892678,6.09292483287,76.2660712756],[.00061998615,2.26952066061,2.9689454166],[.00061950719,2.85098872691,11.0457002639],[.0002646877,3.14152083966,71.8126531507],[.00025710476,6.11379840493,454.9093665273],[.0002107885,4.36059339067,148.0787244263],[.00017818647,1.74436930289,36.6485629295],[.00014613507,4.73732166022,3.9321532631],[.00011162509,5.8268179635,224.3447957019],[.0001099791,.48865004018,138.5174968707],[9527478e-11,2.95516862826,35.1640902212],[7545601e-11,5.236265824,109.9456887885],[4220241e-11,3.23328220918,70.8494453042],[40519e-9,2.277550173,151.0476698429],[3354596e-11,1.0654900738,4.4534181249],[2926718e-11,4.62903718891,9.5612275556],[349034e-10,5.48306144511,146.594251718],[3144069e-11,4.75199570434,77.7505439839],[2922333e-11,5.35235361027,85.8272988312],[2272788e-11,4.36600400036,70.3281804424],[2051219e-11,1.51773566586,.1118745846],[2148602e-11,.60745949945,38.1330356378],[1991643e-11,4.92437588682,277.0349937414],[1376226e-11,2.04283539351,65.2203710117],[1666902e-11,3.62744066769,380.12776796],[1284107e-11,3.11347961505,202.2533951741],[1150429e-11,.93343589092,3.1813937377],[1533221e-11,2.58594681212,52.6901980395],[1281604e-11,.54271272721,222.8603229936],[1372139e-11,4.19641530878,111.4301614968],[1221029e-11,.1990065003,108.4612160802],[946181e-11,1.19253165736,127.4717966068],[1150989e-11,4.17898916639,33.6796175129]],[[74.7815986091,0,0],[.00154332863,5.24158770553,74.7815985673],[.00024456474,1.71260334156,1.4844727083],[9258442e-11,.4282973235,11.0457002639],[8265977e-11,1.50218091379,63.7358983034],[915016e-10,1.41213765216,149.5631971346]]],[[[.01346277648,2.61877810547,74.7815985673],[623414e-9,5.08111189648,149.5631971346],[.00061601196,3.14159265359,0],[9963722e-11,1.61603805646,76.2660712756],[992616e-10,.57630380333,73.297125859]],[[.00034101978,.01321929936,74.7815985673]]],[[[19.21264847206,0,0],[.88784984413,5.60377527014,74.7815985673],[.03440836062,.32836099706,73.297125859],[.0205565386,1.7829515933,149.5631971346],[.0064932241,4.52247285911,76.2660712756],[.00602247865,3.86003823674,63.7358983034],[.00496404167,1.40139935333,454.9093665273],[.00338525369,1.58002770318,138.5174968707],[.00243509114,1.57086606044,71.8126531507],[.00190522303,1.99809394714,1.4844727083],[.00161858838,2.79137786799,148.0787244263],[.00143706183,1.38368544947,11.0457002639],[.00093192405,.17437220467,36.6485629295],[.00071424548,4.24509236074,224.3447957019],[.00089806014,3.66105364565,109.9456887885],[.00039009723,1.66971401684,70.8494453042],[.00046677296,1.39976401694,35.1640902212],[.00039025624,3.36234773834,277.0349937414],[.00036755274,3.88649278513,146.594251718],[.00030348723,.70100838798,151.0476698429],[.00029156413,3.180563367,77.7505439839],[.00022637073,.72518687029,529.6909650946],[.00011959076,1.7504339214,984.6003316219],[.00025620756,5.25656086672,380.12776796]],[[.01479896629,3.67205697578,74.7815985673]]]],Neptune:[[[[5.31188633046,0,0],[.0179847553,2.9010127389,38.1330356378],[.01019727652,.48580922867,1.4844727083],[.00124531845,4.83008090676,36.6485629295],[.00042064466,5.41054993053,2.9689454166],[.00037714584,6.09221808686,35.1640902212],[.00033784738,1.24488874087,76.2660712756],[.00016482741,7727998e-11,491.5579294568],[9198584e-11,4.93747051954,39.6175083461],[899425e-10,.27462171806,175.1660598002]],[[38.13303563957,0,0],[.00016604172,4.86323329249,1.4844727083],[.00015744045,2.27887427527,38.1330356378]]],[[[.03088622933,1.44104372644,38.1330356378],[.00027780087,5.91271884599,76.2660712756],[.00027623609,0,0],[.00015355489,2.52123799551,36.6485629295],[.00015448133,3.50877079215,39.6175083461]]],[[[30.07013205828,0,0],[.27062259632,1.32999459377,38.1330356378],[.01691764014,3.25186135653,36.6485629295],[.00807830553,5.18592878704,1.4844727083],[.0053776051,4.52113935896,35.1640902212],[.00495725141,1.5710564165,491.5579294568],[.00274571975,1.84552258866,175.1660598002],[.0001201232,1.92059384991,1021.2488945514],[.00121801746,5.79754470298,76.2660712756],[.00100896068,.3770272493,73.297125859],[.00135134092,3.37220609835,39.6175083461],[7571796e-11,1.07149207335,388.4651552382]]]]};function Cf(e){var t,n,r,i,a,o,s;let c=2e3+(e-14)/Gd;return c<-500?(t=(c-1820)/100,-20+32*t*t):c<500?(t=c/100,n=t*t,r=t*n,i=n*n,a=n*r,o=r*r,10583.6-1014.41*t+33.78311*n-5.952053*r-.1798452*i+.022174192*a+.0090316521*o):c<1600?(t=(c-1e3)/100,n=t*t,r=t*n,i=n*n,a=n*r,o=r*r,1574.2-556.01*t+71.23472*n+.319781*r-.8503463*i-.005050998*a+.0083572073*o):c<1700?(t=c-1600,n=t*t,r=t*n,120-.9808*t-.01532*n+r/7129):c<1800?(t=c-1700,n=t*t,r=t*n,i=n*n,8.83+.1603*t-.0059285*n+13336e-8*r-i/1174e3):c<1860?(t=c-1800,n=t*t,r=t*n,i=n*n,a=n*r,o=r*r,s=r*i,13.72-.332447*t+.0068612*n+.0041116*r-37436e-8*i+121272e-10*a-1.699e-7*o+875e-12*s):c<1900?(t=c-1860,n=t*t,r=t*n,i=n*n,a=n*r,7.62+.5737*t-.251754*n+.01680668*r-.0004473624*i+a/233174):c<1920?(t=c-1900,n=t*t,r=t*n,i=n*n,-2.79+1.494119*t-.0598939*n+.0061966*r-197e-6*i):c<1941?(t=c-1920,n=t*t,r=t*n,21.2+.84493*t-.0761*n+.0020936*r):c<1961?(t=c-1950,n=t*t,r=t*n,29.07+.407*t-n/233+r/2547):c<1986?(t=c-1975,n=t*t,r=t*n,45.45+1.067*t-n/260-r/718):c<2005?(t=c-2e3,n=t*t,r=t*n,i=n*n,a=n*r,63.86+.3345*t-.060374*n+.0017275*r+651814e-9*i+2373599e-11*a):c<2050?(t=c-2e3,62.92+.32217*t+.005589*t*t):c<2150?(t=(c-1820)/100,-20+32*t*t-.5628*(2150-c)):(t=(c-1820)/100,-20+32*t*t)}var wf=Cf;function Tf(e){return e+wf(e)/86400}var Ef=class e{constructor(t){if(t instanceof e){this.date=t.date,this.ut=t.ut,this.tt=t.tt;return}let n=1e3*3600*24;if(t instanceof Date&&Number.isFinite(t.getTime())){this.date=t,this.ut=(t.getTime()-Kd.getTime())/n,this.tt=Tf(this.ut);return}if(Number.isFinite(t)){this.date=new Date(Kd.getTime()+t*n),this.ut=t,this.tt=Tf(this.ut);return}throw`Argument must be a Date object, an AstroTime object, or a numeric UTC Julian date.`}static FromTerrestrialTime(t){let n=new e(t);for(;;){let e=t-n.tt;if(Math.abs(e)<1e-12)return n;n=n.AddDays(e)}}toString(){return this.date.toISOString()}AddDays(t){return new e(this.ut+t)}};function Df(e){return e instanceof Ef?e:new Ef(e)}function Of(e){function t(e){return e%Zd*Yd}let n=e.tt/36525,r=t(1287104.79305+n*129596581.0481),i=t(335779.526232+n*1739527262.8478),a=t(1072260.70369+n*1602961601.209),o=t(450160.398036-n*6962890.5431),s=Math.sin(o),c=Math.cos(o),l=(-172064161-174666*n)*s+33386*c,u=(92052331+9086*n)*c+15377*s,d=2*(i-a+o);return s=Math.sin(d),c=Math.cos(d),l+=(-13170906-1675*n)*s-13696*c,u+=(5730336-3015*n)*c-4587*s,d=2*(i+o),s=Math.sin(d),c=Math.cos(d),l+=(-2276413-234*n)*s+2796*c,u+=(978459-485*n)*c+1374*s,d=2*o,s=Math.sin(d),c=Math.cos(d),l+=(2074554+207*n)*s-698*c,u+=(-897492+470*n)*c-291*s,s=Math.sin(r),c=Math.cos(r),l+=(1475877-3633*n)*s+11817*c,u+=(73871-184*n)*c-1924*s,{dpsi:-135e-6+l*1e-7,deps:388e-6+u*1e-7}}function kf(e){var t=e.tt/36525;return(((((-4.34e-8*t-576e-9)*t+.0020034)*t-1831e-7)*t-46.836769)*t+84381.406)/3600}var Af;function jf(e){if(!Af||Math.abs(Af.tt-e.tt)>1e-6){let t=Of(e),n=kf(e),r=n+t.deps/3600;Af={tt:e.tt,dpsi:t.dpsi,deps:t.deps,ee:t.dpsi*Math.cos(n*Vd)/15,mobl:n,tobl:r}}return Af}function Mf(e,t){let n=e*Vd,r=Math.cos(n),i=Math.sin(n);return[t[0],t[1]*r-t[2]*i,t[1]*i+t[2]*r]}function Nf(e,t){return Mf(kf(e),t)}var Pf=0;function Ff(e){++Pf;let t=e.tt/36525;function n(e,t){let n=[],r;for(r=0;r<=t-e;++r)n.push(0);return{min:e,array:n}}function r(e,t,r,i){let a=[];for(let o=0;o<=t-e;++o)a.push(n(r,i));return{min:e,array:a}}function i(e,t,n){let r=e.array[t-e.min];return r.array[n-r.min]}function a(e,t,n,r){let i=e.array[t-e.min];i.array[n-i.min]=r}let o,s,c,l,u,d,f,p,m,h,g,_,v,y,b,x,S,C,w,T,E,D,O,k=r(-6,6,1,4),A=r(-6,6,1,4);function j(e,t){return i(k,e,t)}function M(e,t){return i(A,e,t)}function N(e,t,n){return a(k,e,t,n)}function P(e,t,n){return a(A,e,t,n)}function F(e,t,n,r,i){i(e*n-t*r,t*n+e*r)}function I(e){return Math.sin(qd*e)}f=t*t,m=0,O=0,g=0,_=3422.7;var L=I(.19833+.05611*t),R=I(.27869+.04508*t),ee=I(.16827-.36903*t),z=I(.34734-5.37261*t),B=I(.10498-5.37899*t),te=I(.42681-.41855*t),ne=I(.14943-5.37511*t);for(C=.84*L+.31*R+14.27*ee+7.26*z+.28*B+.24*te,w=2.94*L+.31*R+14.27*ee+9.34*z+1.12*B+.83*te,T=-6.4*L-1.89*te,E=.21*L+.31*R+14.27*ee-88.7*z-15.3*B+.24*te-1.86*ne,D=C-T,p=-3332e-9*I(.59734-5.37261*t)-539e-9*I(.35498-5.37899*t)-64e-9*I(.39943-5.37511*t),v=qd*hf(.60643382+1336.85522467*t-313e-8*f)+C/Jd,y=qd*hf(.37489701+1325.55240982*t+2565e-8*f)+w/Jd,b=qd*hf(.99312619+99.99735956*t-44e-8*f)+T/Jd,x=qd*hf(.25909118+1342.2278298*t-892e-8*f)+E/Jd,S=qd*hf(.82736186+1236.85308708*t-397e-8*f)+D/Jd,u=1;u<=4;++u){switch(u){case 1:c=y,s=4,l=1.000002208;break;case 2:c=b,s=3,l=.997504612-.002495388*t;break;case 3:c=x,s=4,l=1.000002708+139.978*p;break;case 4:c=S,s=6,l=1;break;default:throw`Internal error: I = ${u}`}for(N(0,u,1),N(1,u,Math.cos(c)*l),P(0,u,0),P(1,u,Math.sin(c)*l),d=2;d<=s;++d)F(j(d-1,u),M(d-1,u),j(1,u),M(1,u),(e,t)=>(N(d,u,e),P(d,u,t)));for(d=1;d<=s;++d)N(-d,u,j(d,u)),P(-d,u,-M(d,u))}function re(e,t,n,r){for(var i={x:1,y:0},a=[0,e,t,n,r],o=1;o<=4;++o)a[o]!==0&&F(i.x,i.y,j(a[o],o),M(a[o],o),(e,t)=>(i.x=e,i.y=t));return i}function V(e,t,n,r,i,a,o,s){var c=re(i,a,o,s);m+=e*c.y,O+=t*c.y,g+=n*c.x,_+=r*c.x}V(13.902,14.06,-.001,.2607,0,0,0,4),V(.403,-4.01,.394,.0023,0,0,0,3),V(2369.912,2373.36,.601,28.2333,0,0,0,2),V(-125.154,-112.79,-.725,-.9781,0,0,0,1),V(1.979,6.98,-.445,.0433,1,0,0,4),V(191.953,192.72,.029,3.0861,1,0,0,2),V(-8.466,-13.51,.455,-.1093,1,0,0,1),V(22639.5,22609.07,.079,186.5398,1,0,0,0),V(18.609,3.59,-.094,.0118,1,0,0,-1),V(-4586.465,-4578.13,-.077,34.3117,1,0,0,-2),V(3.215,5.44,.192,-.0386,1,0,0,-3),V(-38.428,-38.64,.001,.6008,1,0,0,-4),V(-.393,-1.43,-.092,.0086,1,0,0,-6),V(-.289,-1.59,.123,-.0053,0,1,0,4),V(-24.42,-25.1,.04,-.3,0,1,0,2),V(18.023,17.93,.007,.1494,0,1,0,1),V(-668.146,-126.98,-1.302,-.3997,0,1,0,0),V(.56,.32,-.001,-.0037,0,1,0,-1),V(-165.145,-165.06,.054,1.9178,0,1,0,-2),V(-1.877,-6.46,-.416,.0339,0,1,0,-4),V(.213,1.02,-.074,.0054,2,0,0,4),V(14.387,14.78,-.017,.2833,2,0,0,2),V(-.586,-1.2,.054,-.01,2,0,0,1),V(769.016,767.96,.107,10.1657,2,0,0,0),V(1.75,2.01,-.018,.0155,2,0,0,-1),V(-211.656,-152.53,5.679,-.3039,2,0,0,-2),V(1.225,.91,-.03,-.0088,2,0,0,-3),V(-30.773,-34.07,-.308,.3722,2,0,0,-4),V(-.57,-1.4,-.074,.0109,2,0,0,-6),V(-2.921,-11.75,.787,-.0484,1,1,0,2),V(1.267,1.52,-.022,.0164,1,1,0,1),V(-109.673,-115.18,.461,-.949,1,1,0,0),V(-205.962,-182.36,2.056,1.4437,1,1,0,-2),V(.233,.36,.012,-.0025,1,1,0,-3),V(-4.391,-9.66,-.471,.0673,1,1,0,-4),V(.283,1.53,-.111,.006,1,-1,0,4),V(14.577,31.7,-1.54,.2302,1,-1,0,2),V(147.687,138.76,.679,1.1528,1,-1,0,0),V(-1.089,.55,.021,0,1,-1,0,-1),V(28.475,23.59,-.443,-.2257,1,-1,0,-2),V(-.276,-.38,-.006,-.0036,1,-1,0,-3),V(.636,2.27,.146,-.0102,1,-1,0,-4),V(-.189,-1.68,.131,-.0028,0,2,0,2),V(-7.486,-.66,-.037,-.0086,0,2,0,0),V(-8.096,-16.35,-.74,.0918,0,2,0,-2),V(-5.741,-.04,0,-9e-4,0,0,2,2),V(.255,0,0,0,0,0,2,1),V(-411.608,-.2,0,-.0124,0,0,2,0),V(.584,.84,0,.0071,0,0,2,-1),V(-55.173,-52.14,0,-.1052,0,0,2,-2),V(.254,.25,0,-.0017,0,0,2,-3),V(.025,-1.67,0,.0031,0,0,2,-4),V(1.06,2.96,-.166,.0243,3,0,0,2),V(36.124,50.64,-1.3,.6215,3,0,0,0),V(-13.193,-16.4,.258,-.1187,3,0,0,-2),V(-1.187,-.74,.042,.0074,3,0,0,-4),V(-.293,-.31,-.002,.0046,3,0,0,-6),V(-.29,-1.45,.116,-.0051,2,1,0,2),V(-7.649,-10.56,.259,-.1038,2,1,0,0),V(-8.627,-7.59,.078,-.0192,2,1,0,-2),V(-2.74,-2.54,.022,.0324,2,1,0,-4),V(1.181,3.32,-.212,.0213,2,-1,0,2),V(9.703,11.67,-.151,.1268,2,-1,0,0),V(-.352,-.37,.001,-.0028,2,-1,0,-1),V(-2.494,-1.17,-.003,-.0017,2,-1,0,-2),V(.36,.2,-.012,-.0043,2,-1,0,-4),V(-1.167,-1.25,.008,-.0106,1,2,0,0),V(-7.412,-6.12,.117,.0484,1,2,0,-2),V(-.311,-.65,-.032,.0044,1,2,0,-4),V(.757,1.82,-.105,.0112,1,-2,0,2),V(2.58,2.32,.027,.0196,1,-2,0,0),V(2.533,2.4,-.014,-.0212,1,-2,0,-2),V(-.344,-.57,-.025,.0036,0,3,0,-2),V(-.992,-.02,0,0,1,0,2,2),V(-45.099,-.02,0,-.001,1,0,2,0),V(-.179,-9.52,0,-.0833,1,0,2,-2),V(-.301,-.33,0,.0014,1,0,2,-4),V(-6.382,-3.37,0,-.0481,1,0,-2,2),V(39.528,85.13,0,-.7136,1,0,-2,0),V(9.366,.71,0,-.0112,1,0,-2,-2),V(.202,.02,0,0,1,0,-2,-4),V(.415,.1,0,.0013,0,1,2,0),V(-2.152,-2.26,0,-.0066,0,1,2,-2),V(-1.44,-1.3,0,.0014,0,1,-2,2),V(.384,-.04,0,0,0,1,-2,-2),V(1.938,3.6,-.145,.0401,4,0,0,0),V(-.952,-1.58,.052,-.013,4,0,0,-2),V(-.551,-.94,.032,-.0097,3,1,0,0),V(-.482,-.57,.005,-.0045,3,1,0,-2),V(.681,.96,-.026,.0115,3,-1,0,0),V(-.297,-.27,.002,-9e-4,2,2,0,-2),V(.254,.21,-.003,0,2,-2,0,-2),V(-.25,-.22,.004,.0014,1,3,0,-2),V(-3.996,0,0,4e-4,2,0,2,0),V(.557,-.75,0,-.009,2,0,2,-2),V(-.459,-.38,0,-.0053,2,0,-2,2),V(-1.298,.74,0,4e-4,2,0,-2,0),V(.538,1.14,0,-.0141,2,0,-2,-2),V(.263,.02,0,0,1,1,2,0),V(.426,.07,0,-6e-4,1,1,-2,-2),V(-.304,.03,0,3e-4,1,-1,2,0),V(-.372,-.19,0,-.0027,1,-1,-2,2),V(.418,0,0,0,0,0,4,0),V(-.33,-.04,0,0,3,0,2,0);function H(e,t,n,r,i){return e*re(t,n,r,i).y}h=0,h+=H(-526.069,0,0,1,-2),h+=H(-3.352,0,0,1,-4),h+=H(44.297,1,0,1,-2),h+=H(-6,1,0,1,-4),h+=H(20.599,-1,0,1,0),h+=H(-30.598,-1,0,1,-2),h+=H(-24.649,-2,0,1,0),h+=H(-2,-2,0,1,-2),h+=H(-22.571,0,1,1,-2),h+=H(10.985,0,-1,1,-2),m+=.82*I(.7736-62.5512*t)+.31*I(.0466-125.1025*t)+.35*I(.5785-25.1042*t)+.66*I(.4591+1335.8075*t)+.64*I(.313-91.568*t)+1.14*I(.148+1331.2898*t)+.21*I(.5918+1056.5859*t)+.44*I(.5784+1322.8595*t)+.24*I(.2275-5.7374*t)+.28*I(.2965+2.6929*t)+.33*I(.3132+6.3368*t),o=x+O/Jd;let ie=(1.000002708+139.978*p)*(18519.699999999997+g)*Math.sin(o)-6.24*Math.sin(3*o)+h;return{geo_eclip_lon:qd*hf((v+m/Jd)/qd),geo_eclip_lat:Math.PI/(180*3600)*ie,distance_au:Jd*af/(.999953253*_)}}function If(e,t){return[e.rot[0][0]*t[0]+e.rot[1][0]*t[1]+e.rot[2][0]*t[2],e.rot[0][1]*t[0]+e.rot[1][1]*t[1]+e.rot[2][1]*t[2],e.rot[0][2]*t[0]+e.rot[1][2]*t[1]+e.rot[2][2]*t[2]]}function Lf(e,t,n){return If(Rf(t,n),e)}function Rf(e,t){let n=e.tt/36525,r=84381.406,i=((((-9.51e-8*n+132851e-9)*n-.00114045)*n-1.0790069)*n+5038.481507)*n,a=((((3.337e-7*n-467e-9)*n-.00772503)*n+.0512623)*n-.025754)*n+r,o=((((-56e-9*n+170663e-9)*n-.00121197)*n-2.3814292)*n+10.556403)*n;r*=Yd,i*=Yd,a*=Yd,o*=Yd;let s=Math.sin(r),c=Math.cos(r),l=Math.sin(-i),u=Math.cos(-i),d=Math.sin(-a),f=Math.cos(-a),p=Math.sin(o),m=Math.cos(o),h=m*u-l*p*f,g=m*l*c+p*f*u*c-s*p*d,_=m*l*s+p*f*u*s+c*p*d,v=-p*u-l*m*f,y=-p*l*c+m*f*u*c-s*m*d,b=-p*l*s+m*f*u*s+c*m*d,x=l*d,S=-d*u*c-s*f,C=-d*u*s+f*c;if(t===xf.Into2000)return new Qf([[h,g,_],[v,y,b],[x,S,C]]);if(t===xf.From2000)return new Qf([[h,v,x],[g,y,S],[_,b,C]]);throw`Invalid precess direction`}function zf(e){let t=360*((.779057273264+.00273781191135448*e.ut+e.ut%1)%1);return t<0&&(t+=360),t}var Bf;function Vf(e){if(!Bf||Bf.tt!==e.tt){let t=e.tt/36525,n=15*jf(e).ee,r=zf(e),i=((n+.014506+((((-3.68e-8*t-29956e-9)*t-44e-8)*t+1.3915817)*t+4612.156534)*t)/3600+r)%360/15;i<0&&(i+=24),Bf={tt:e.tt,st:i}}return Bf.st}function Hf(e){return Vf(Df(e))}function Uf(e,t){let n=e.latitude*Vd,r=Math.sin(n),i=Math.cos(n),a=1/Math.hypot(i,tf*r),o=nf*a,s=e.height/1e3,c=rf*a+s,l=rf*o+s,u=(15*t+e.longitude)*Vd,d=Math.sin(u),f=Math.cos(u);return{pos:[c*i*f/Bd,c*i*d/Bd,l*r/Bd],vel:[-7292115e-11*c*i*d*86400/Bd,Qd*c*i*f*86400/Bd,0]}}function Wf(e,t,n){return If(Gf(t,n),e)}function Gf(e,t){let n=jf(e),r=n.mobl*Vd,i=n.tobl*Vd,a=n.dpsi*Yd,o=Math.cos(r),s=Math.sin(r),c=Math.cos(i),l=Math.sin(i),u=Math.cos(a),d=Math.sin(a),f=u,p=-d*o,m=-d*s,h=d*c,g=u*o*c+s*l,_=u*s*c-o*l,v=d*l,y=u*o*l-s*c,b=u*s*l+o*c;if(t===xf.From2000)return new Qf([[f,h,v],[p,g,y],[m,_,b]]);if(t===xf.Into2000)return new Qf([[f,p,m],[h,g,_],[v,y,b]]);throw`Invalid precess direction`}function Kf(e,t,n){return n===xf.Into2000?Lf(Wf(e,t,n),t,n):Wf(Lf(e,t,n),t,n)}function qf(e,t){let n=Uf(t,Vf(e)).pos;return Kf(n,e,xf.Into2000)}var Jf=class{constructor(e,t,n,r){this.x=e,this.y=t,this.z=n,this.t=r}Length(){return Math.hypot(this.x,this.y,this.z)}},Yf=class{constructor(e,t,n,r,i,a,o){this.x=e,this.y=t,this.z=n,this.vx=r,this.vy=i,this.vz=a,this.t=o}},Xf=class{constructor(e,t,n){this.lat=mf(e),this.lon=mf(t),this.dist=mf(n)}},Zf=class{constructor(e,t,n,r){this.ra=mf(e),this.dec=mf(t),this.dist=mf(n),this.vec=r}},Qf=class{constructor(e){this.rot=e}},$f=class{constructor(e,t,n,r){this.azimuth=mf(e),this.altitude=mf(t),this.ra=mf(n),this.dec=mf(r)}},ep=class{constructor(e,t,n){this.vec=e,this.elat=mf(t),this.elon=mf(n)}};function tp(e,t){return new Jf(e[0],e[1],e[2],t)}function np(e,t){let n=tp(e,t),r=n.x*n.x+n.y*n.y,i=Math.sqrt(r+n.z*n.z);if(r===0){if(n.z===0)throw`Indeterminate sky coordinates`;return new Zf(0,n.z<0?-90:90,i,n)}let a=Wd*Math.atan2(n.y,n.x);a<0&&(a+=24);let o=Ud*Math.atan2(e[2],Math.sqrt(r));return new Zf(a,o,i,n)}function rp(e,t){let n=e*Vd,r=Math.cos(n),i=Math.sin(n);return[r*t[0]+i*t[1],r*t[1]-i*t[0],t[2]]}function ip(e,t,n,r,i){let a=Df(e);ap(t),mf(n),mf(r);let o=Math.sin(t.latitude*Vd),s=Math.cos(t.latitude*Vd),c=Math.sin(t.longitude*Vd),l=Math.cos(t.longitude*Vd),u=Math.sin(r*Vd),d=Math.cos(r*Vd),f=Math.sin(n*Hd),p=Math.cos(n*Hd),m=[s*l,s*c,o],h=[-o*l,-o*c,s],g=[c,-l,0],_=-15*Vf(a),v=rp(_,m),y=rp(_,h),b=rp(_,g),x=[d*p,d*f,u],S=x[0]*v[0]+x[1]*v[1]+x[2]*v[2],C=x[0]*y[0]+x[1]*y[1]+x[2]*y[2],w=x[0]*b[0]+x[1]*b[1]+x[2]*b[2],T=Math.hypot(C,w),E;T>0?(E=-57.29577951308232*Math.atan2(w,C),E<0&&(E+=360)):E=0;let D=Ud*Math.atan2(T,S),O=n,k=r;if(i){let e=D,t=um(i,90-D);if(D-=t,t>0&&D>3e-4){let t=Math.sin(D*Vd),n=Math.cos(D*Vd),r=Math.sin(e*Vd),i=Math.cos(e*Vd),a=[];for(let e=0;e<3;++e)a.push((x[e]-i*v[e])/r*t+v[e]*n);T=Math.hypot(a[0],a[1]),T>0?(O=Wd*Math.atan2(a[1],a[0]),O<0&&(O+=24)):O=0,k=Ud*Math.atan2(a[2],T)}}return new $f(E,90-D,O,k)}function ap(e){if(!(e instanceof op))throw`Not an instance of the Observer class: ${e}`;if(mf(e.latitude),mf(e.longitude),mf(e.height),e.latitude<-90||e.latitude>90)throw`Latitude ${e.latitude} is out of range. Must be -90..+90.`;return e}var op=class{constructor(e,t,n){this.latitude=e,this.longitude=t,this.height=n,ap(this)}};function sp(e,t,n,r,i){ap(n),pf(r),pf(i);let a=Df(t),o=qf(a,n),s=Zp(e,a,i),c=[s.x-o[0],s.y-o[1],s.z-o[2]];return np(r?Kf(c,a,xf.From2000):c,a)}function cp(e,t,n){let r=e.x,i=e.y*t+e.z*n,a=-e.y*n+e.z*t,o=Math.hypot(r,i),s=0;o>0&&(s=Ud*Math.atan2(i,r),s<0&&(s+=360));let c=Ud*Math.atan2(a,o);return new ep(new Jf(r,i,a,e.t),c,s)}function lp(e){let t=jf(e.t),[n,r,i]=Wf(Lf([e.x,e.y,e.z],e.t,xf.From2000),e.t,xf.From2000),a=new Jf(n,r,i,e.t),o=t.tobl*Vd;return cp(a,Math.cos(o),Math.sin(o))}function up(e){let t=Df(e),n=Ff(t),r=n.distance_au*Math.cos(n.geo_eclip_lat),i=Lf(Nf(t,[r*Math.cos(n.geo_eclip_lon),r*Math.sin(n.geo_eclip_lon),n.distance_au*Math.sin(n.geo_eclip_lat)]),t,xf.Into2000);return new Jf(i[0],i[1],i[2],t)}function dp(e){let t=Df(e),n=1e-5,r=t.AddDays(-1e-5),i=t.AddDays(1e-5),a=up(r),o=up(i);return new Yf((a.x+o.x)/2,(a.y+o.y)/2,(a.z+o.z)/2,(o.x-a.x)/(2*n),(o.y-a.y)/(2*n),(o.z-a.z)/(2*n),t)}function fp(e){let t=Df(e),n=dp(t),r=82.30056;return new Yf(n.x/r,n.y/r,n.z/r,n.vx/r,n.vy/r,n.vz/r,t)}function pp(e,t,n){let r=1,i=0;for(let a of e){let e=0;for(let[n,r,i]of a)e+=n*Math.cos(r+t*i);let o=r*e;n&&(o%=qd),i+=o,r*=t}return i}function mp(e,t){let n=1,r=0,i=0,a=0;for(let o of e){let e=0,s=0;for(let[n,r,i]of o){let o=r+t*i;e+=n*i*Math.sin(o),a>0&&(s+=n*Math.cos(o))}i+=a*r*s-n*e,r=n,n*=t,++a}return i}var hp=365250,gp=0,_p=1,vp=2;function yp(e){return new Ap(e[0]+4.4036e-7*e[1]-1.90919e-7*e[2],-4.79966e-7*e[0]+.917482137087*e[1]-.397776982902*e[2],.397776982902*e[1]+.917482137087*e[2])}function bp(e,t,n){let r=n*Math.cos(t),i=Math.cos(e),a=Math.sin(e);return[r*i,r*a,n*Math.sin(t)]}function xp(e,t){let n=t.tt/hp;return yp(bp(pp(e[gp],n,!0),pp(e[_p],n,!1),pp(e[vp],n,!1))).ToAstroVector(t)}function Sp(e,t){let n=t/hp,r=pp(e[gp],n,!0),i=pp(e[_p],n,!1),a=pp(e[vp],n,!1),o=mp(e[gp],n),s=mp(e[_p],n),c=mp(e[vp],n),l=Math.cos(r),u=Math.sin(r),d=Math.cos(i),f=Math.sin(i),p=+(c*d*l)-a*f*l*s-a*d*u*o,m=+(c*d*u)-a*f*u*s+a*d*l*o,h=+(c*f)+a*d*s,g=bp(r,i,a),_=[p/hp,m/hp,h/hp];return new jp(t,yp(g),yp(_))}function Cp(e,t,n,r){let i=r/(r+sf),a=xp(Sf[n],t);e.x+=i*a.x,e.y+=i*a.y,e.z+=i*a.z}function wp(e){let t=new Jf(0,0,0,e);return Cp(t,e,$.Jupiter,lf),Cp(t,e,$.Saturn,uf),Cp(t,e,$.Uranus,df),Cp(t,e,$.Neptune,ff),t}var Tp=51,Ep=29200,Dp=146,Op=201,kp=[[-73e4,[-26.118207232108,-14.376168177825,3.384402515299],[.0016339372163656,-.0027861699588508,-.0013585880229445]],[-700800,[41.974905202127,-.448502952929,-12.770351505989],[.00073458569351457,.0022785014891658,.00048619778602049]],[-671600,[14.706930780744,44.269110540027,9.353698474772],[-.00210001479998,.00022295915939915,.00070143443551414]],[-642400,[-29.441003929957,-6.43016153057,6.858481011305],[.00084495803960544,-.0030783914758711,-.0012106305981192]],[-613200,[39.444396946234,-6.557989760571,-13.913760296463],[.0011480029005873,.0022400006880665,.00035168075922288]],[-584e3,[20.2303809507,43.266966657189,7.382966091923],[-.0019754081700585,.00053457141292226,.00075929169129793]],[-554800,[-30.65832536462,2.093818874552,9.880531138071],[61010603013347e-18,-.0031326500935382,-.00099346125151067]],[-525600,[35.737703251673,-12.587706024764,-14.677847247563],[.0015802939375649,.0021347678412429,.00019074436384343]],[-496400,[25.466295188546,41.367478338417,5.216476873382],[-.0018054401046468,.0008328308359951,.00080260156912107]],[-467200,[-29.847174904071,10.636426313081,12.297904180106],[-.00063257063052907,-.0029969577578221,-.00074476074151596]],[-438e3,[30.774692107687,-18.236637015304,-14.945535879896],[.0020113162005465,.0019353827024189,-20937793168297e-19]],[-408800,[30.243153324028,38.656267888503,2.938501750218],[-.0016052508674468,.0011183495337525,.00083333973416824]],[-379600,[-27.288984772533,18.643162147874,14.023633623329],[-.0011856388898191,-.0027170609282181,-.00049015526126399]],[-350400,[24.519605196774,-23.245756064727,-14.626862367368],[.0024322321483154,.0016062008146048,-.00023369181613312]],[-321200,[34.505274805875,35.125338586954,.557361475637],[-.0013824391637782,.0013833397561817,.00084823598806262]],[-292e3,[-23.275363915119,25.818514298769,15.055381588598],[-.0016062295460975,-.0023395961498533,-.00024377362639479]],[-262800,[17.050384798092,-27.180376290126,-13.608963321694],[.0028175521080578,.0011358749093955,-.00049548725258825]],[-233600,[38.093671910285,30.880588383337,-1.843688067413],[-.0011317697153459,.0016128814698472,.00084177586176055]],[-204400,[-18.197852930878,31.932869934309,15.438294826279],[-.0019117272501813,-.0019146495909842,-19657304369835e-18]],[-175200,[8.528924039997,-29.618422200048,-11.805400994258],[.0031034370787005,.0005139363329243,-.00077293066202546]],[-146e3,[40.94685725864,25.904973592021,-4.256336240499],[-.00083652705194051,.0018129497136404,.0008156422827306]],[-116800,[-12.326958895325,36.881883446292,15.217158258711],[-.0021166103705038,-.001481442003599,.00017401209844705]],[-87600,[-.633258375909,-30.018759794709,-9.17193287495],[.0032016994581737,-.00025279858672148,-.0010411088271861]],[-58400,[42.936048423883,20.344685584452,-6.588027007912],[-.00050525450073192,.0019910074335507,.00077440196540269]],[-29200,[-5.975910552974,40.61180995846,14.470131723673],[-.0022184202156107,-.0010562361130164,.00033652250216211]],[0,[-9.875369580774,-27.978926224737,-5.753711824704],[.0030287533248818,-.0011276087003636,-.0012651326732361]],[29200,[43.958831986165,14.214147973292,-8.808306227163],[-.00014717608981871,.0021404187242141,.00071486567806614]],[58400,[.67813676352,43.094461639362,13.243238780721],[-.0022358226110718,-.00063233636090933,.00047664798895648]],[87600,[-18.282602096834,-23.30503958666,-1.766620508028],[.0025567245263557,-.0019902940754171,-.0013943491701082]],[116800,[43.873338744526,7.700705617215,-10.814273666425],[.00023174803055677,.0022402163127924,.00062988756452032]],[146e3,[7.392949027906,44.382678951534,11.629500214854],[-.002193281545383,-.00021751799585364,.00059556516201114]],[175200,[-24.981690229261,-16.204012851426,2.466457544298],[.001819398914958,-.0026765419531201,-.0013848283502247]],[204400,[42.530187039511,.845935508021,-12.554907527683],[.00065059779150669,.0022725657282262,.00051133743202822]],[233600,[13.999526486822,44.462363044894,9.669418486465],[-.0021079296569252,.00017533423831993,.00069128485798076]],[262800,[-29.184024803031,-7.371243995762,6.493275957928],[.00093581363109681,-.0030610357109184,-.0012364201089345]],[292e3,[39.831980671753,-6.078405766765,-13.909815358656],[.0011117769689167,.0022362097830152,.00036230548231153]],[321200,[20.294955108476,43.417190420251,7.450091985932],[-.0019742157451535,.00053102050468554,.00075938408813008]],[350400,[-30.66999230216,2.318743558955,9.973480913858],[45605107450676e-18,-.0031308219926928,-.00099066533301924]],[379600,[35.626122155983,-12.897647509224,-14.777586508444],[.0016015684949743,.0021171931182284,.00018002516202204]],[408800,[26.133186148561,41.232139187599,5.00640132622],[-.0017857704419579,.00086046232702817,.00080614690298954]],[438e3,[-29.57674022923,11.863535943587,12.631323039872],[-.00072292830060955,-.0029587820140709,-.000708242964503]],[467200,[29.910805787391,-19.159019294,-15.013363865194],[.0020871080437997,.0018848372554514,-38528655083926e-18]],[496400,[31.375957451819,38.050372720763,2.433138343754],[-.0015546055556611,.0011699815465629,.00083565439266001]],[525600,[-26.360071336928,20.662505904952,14.414696258958],[-.0013142373118349,-.0026236647854842,-.00042542017598193]],[554800,[22.599441488648,-24.508879898306,-14.484045731468],[.0025454108304806,.0014917058755191,-.00030243665086079]],[584e3,[35.877864013014,33.894226366071,-.224524636277],[-.0012941245730845,.0014560427668319,.00084762160640137]],[613200,[-21.538149762417,28.204068269761,15.321973799534],[-.001731211740901,-.0021939631314577,-.0001631691327518]],[642400,[13.971521374415,-28.339941764789,-13.083792871886],[.0029334630526035,.00091860931752944,-.00059939422488627]],[671600,[39.526942044143,28.93989736011,-2.872799527539],[-.0010068481658095,.001702113288809,.00083578230511981]],[700800,[-15.576200701394,34.399412961275,15.466033737854],[-.0020098814612884,-.0017191109825989,70414782780416e-18]],[73e4,[4.24325283709,-30.118201690825,-10.707441231349],[.0031725847067411,.0001609846120227,-.00090672150593868]]],Ap=class e{constructor(e,t,n){this.x=e,this.y=t,this.z=n}clone(){return new e(this.x,this.y,this.z)}ToAstroVector(e){return new Jf(this.x,this.y,this.z,e)}static zero(){return new e(0,0,0)}quadrature(){return this.x*this.x+this.y*this.y+this.z*this.z}add(t){return new e(this.x+t.x,this.y+t.y,this.z+t.z)}sub(t){return new e(this.x-t.x,this.y-t.y,this.z-t.z)}incr(e){this.x+=e.x,this.y+=e.y,this.z+=e.z}decr(e){this.x-=e.x,this.y-=e.y,this.z-=e.z}mul(t){return new e(t*this.x,t*this.y,t*this.z)}div(t){return new e(this.x/t,this.y/t,this.z/t)}mean(t){return new e((this.x+t.x)/2,(this.y+t.y)/2,(this.z+t.z)/2)}neg(){return new e(-this.x,-this.y,-this.z)}},jp=class e{constructor(e,t,n){this.tt=e,this.r=t,this.v=n}clone(){return new e(this.tt,this.r,this.v)}sub(t){return new e(this.tt,this.r.sub(t.r),this.v.sub(t.v))}};function Mp(e){let[t,[n,r,i],[a,o,s]]=e;return new jp(t,new Ap(n,r,i),new Ap(a,o,s))}function Np(e,t,n,r){let i=r/(r+sf),a=Sp(Sf[n],t);return e.r.incr(a.r.mul(i)),e.v.incr(a.v.mul(i)),a}function Pp(e,t,n){let r=n.sub(e),i=r.quadrature();return r.mul(t/(i*Math.sqrt(i)))}var Fp=class{constructor(e){let t=new jp(e,new Ap(0,0,0),new Ap(0,0,0));this.Jupiter=Np(t,e,$.Jupiter,lf),this.Saturn=Np(t,e,$.Saturn,uf),this.Uranus=Np(t,e,$.Uranus,df),this.Neptune=Np(t,e,$.Neptune,ff),this.Jupiter.r.decr(t.r),this.Jupiter.v.decr(t.v),this.Saturn.r.decr(t.r),this.Saturn.v.decr(t.v),this.Uranus.r.decr(t.r),this.Uranus.v.decr(t.v),this.Neptune.r.decr(t.r),this.Neptune.v.decr(t.v),this.Sun=new jp(e,t.r.mul(-1),t.v.mul(-1))}Acceleration(e){let t=Pp(e,sf,this.Sun.r);return t.incr(Pp(e,lf,this.Jupiter.r)),t.incr(Pp(e,uf,this.Saturn.r)),t.incr(Pp(e,df,this.Uranus.r)),t.incr(Pp(e,ff,this.Neptune.r)),t}},Ip=class e{constructor(e,t,n,r){this.tt=e,this.r=t,this.v=n,this.a=r}clone(){return new e(this.tt,this.r.clone(),this.v.clone(),this.a.clone())}},Lp=class{constructor(e,t){this.bary=e,this.grav=t}};function Rp(e,t,n,r){return new Ap(t.x+e*(n.x+e*r.x/2),t.y+e*(n.y+e*r.y/2),t.z+e*(n.z+e*r.z/2))}function zp(e,t,n){return new Ap(t.x+e*n.x,t.y+e*n.y,t.z+e*n.z)}function Bp(e,t){let n=e-t.tt,r=new Fp(e),i=Rp(n,t.r,t.v,t.a),a=r.Acceleration(i).mean(t.a),o=Rp(n,t.r,t.v,a);return new Lp(r,new Ip(e,o,t.v.add(a.mul(n)),r.Acceleration(o)))}var Vp=[];function Hp(e,t){let n=Math.floor(e);return n<0?0:n>=t?t-1:n}function Up(e){let t=Mp(e),n=new Fp(t.tt),r=t.r.add(n.Sun.r),i=t.v.add(n.Sun.v),a=n.Acceleration(r);return new Lp(n,new Ip(t.tt,r,i,a))}function Wp(e,t){let n=kp[0][0];if(t<n||t>kp[Tp-1][0])return null;let r=Hp((t-n)/Ep,Tp-1);if(!e[r]){let t=e[r]=[];t[0]=Up(kp[r]).grav,t[Op-1]=Up(kp[r+1]).grav;let n,a=t[0].tt;for(n=1;n<Op-1;++n)t[n]=Bp(a+=Dp,t[n-1]).grav;a=t[Op-1].tt;var i=[];for(i[Op-1]=t[Op-1],n=Op-2;n>0;--n)i[n]=Bp(a-=Dp,i[n+1]).grav;for(n=Op-2;n>0;--n){let e=n/(Op-1);t[n].r=t[n].r.mul(1-e).add(i[n].r.mul(e)),t[n].v=t[n].v.mul(1-e).add(i[n].v.mul(e)),t[n].a=t[n].a.mul(1-e).add(i[n].a.mul(e))}}return e[r]}function Gp(e,t,n){let r=Up(e),i=Math.ceil((t-r.grav.tt)/n);for(let e=0;e<i;++e)r=Bp(e+1===i?t:r.grav.tt+n,r.grav);return r}function Kp(e,t){let n,r,i,a=Wp(Vp,e.tt);if(a){let t=Hp((e.tt-a[0].tt)/Dp,Op-1),i=a[t],o=a[t+1],s=i.a.mean(o.a),c=Rp(e.tt-i.tt,i.r,i.v,s),l=zp(e.tt-i.tt,i.v,s),u=Rp(e.tt-o.tt,o.r,o.v,s),d=zp(e.tt-o.tt,o.v,s),f=(e.tt-i.tt)/Dp;n=c.mul(1-f).add(u.mul(f)),r=l.mul(1-f).add(d.mul(f))}else{let t;t=e.tt<kp[0][0]?Gp(kp[0],e.tt,-146):Gp(kp[Tp-1],e.tt,146),n=t.grav.r,r=t.grav.v,i=t.bary}return t&&(i||=new Fp(e.tt),n=n.sub(i.Sun.r),r=r.sub(i.Sun.v)),new Yf(n.x,n.y,n.z,r.x,r.y,r.z,e)}new Qf([[.999432765338654,-.0336771074697641,0],[.0303959428906285,.902057912352809,.430543388542295],[-.0144994559663353,-.430299169409101,.902569881273754]]);function qp(e,t){var n=Df(t);if(e in Sf)return xp(Sf[e],n);if(e===$.Pluto){let e=Kp(n,!0);return new Jf(e.x,e.y,e.z,n)}if(e===$.Sun)return new Jf(0,0,0,n);if(e===$.Moon){var r=xp(Sf.Earth,n),i=up(n);return new Jf(r.x+i.x,r.y+i.y,r.z+i.z,n)}if(e===$.EMB){let e=xp(Sf.Earth,n),t=up(n),r=82.30056;return new Jf(e.x+t.x/r,e.y+t.y/r,e.z+t.z/r,n)}if(e===$.SSB)return wp(n);let a=bf(e);if(a)return lm(new Xf(a.dec,15*a.ra,a.dist),n);throw`HelioVector: Unknown body "${e}"`}function Jp(e,t){let n=t,r=0;for(let i=0;i<10;++i){let i=e(n),a=i.Length()/zd;if(a>1)throw`Object is too distant for light-travel solver.`;let o=t.AddDays(-a);if(r=Math.abs(o.tt-n.tt),r<1e-9)return i;n=o}throw`Light-travel time solver did not converge: dt = ${r}`}var Yp=class{constructor(e,t,n,r){this.observerBody=e,this.targetBody=t,this.aberration=n,this.observerPos=r}Position(e){this.aberration&&(this.observerPos=qp(this.observerBody,e));let t=qp(this.targetBody,e);return new Jf(t.x-this.observerPos.x,t.y-this.observerPos.y,t.z-this.observerPos.z,e)}};function Xp(e,t,n,r){pf(r);let i=Df(e);if(bf(n)){let e=qp(n,i);if(r){let n=$p(t,i),r=new Jf(e.x-n.x,e.y-n.y,e.z-n.z,i),a=zd/r.Length();return new Jf(r.x+n.vx/a,r.y+n.vy/a,r.z+n.vz/a,i)}let a=qp(t,i);return new Jf(e.x-a.x,e.y-a.y,e.z-a.z,i)}let a;a=r?new Jf(0,0,0,i):qp(t,i);let o=new Yp(t,n,r,a);return Jp(e=>o.Position(e),i)}function Zp(e,t,n){pf(n);let r=Df(t);switch(e){case $.Earth:return new Jf(0,0,0,r);case $.Moon:return up(r);default:let t=Xp(r,$.Earth,e,n);return t.t=r,t}}function Qp(e,t){return new Yf(e.r.x,e.r.y,e.r.z,e.v.x,e.v.y,e.v.z,t)}function $p(e,t){let n=Df(t);switch(e){case $.Sun:return new Yf(0,0,0,0,0,0,n);case $.SSB:let t=new Fp(n.tt);return new Yf(-t.Sun.r.x,-t.Sun.r.y,-t.Sun.r.z,-t.Sun.v.x,-t.Sun.v.y,-t.Sun.v.z,n);case $.Mercury:case $.Venus:case $.Earth:case $.Mars:case $.Jupiter:case $.Saturn:case $.Uranus:case $.Neptune:return Qp(Sp(Sf[e],n.tt),n);case $.Pluto:return Kp(n,!0);case $.Moon:case $.EMB:let r=Sp(Sf.Earth,n.tt),i=e==$.Moon?dp(n):fp(n);return new Yf(i.x+r.r.x,i.y+r.r.y,i.z+r.r.z,i.vx+r.v.x,i.vy+r.v.y,i.vz+r.v.z,n);default:if(bf(e)){let t=qp(e,n);return new Yf(t.x,t.y,t.z,0,0,0,n)}throw`HelioState: Unsupported body "${e}"`}}function em(e){for(;e<0;)e+=360;for(;e>=360;)e-=360;return e}function tm(e,t,n){if(e===$.Earth||t===$.Earth)throw`The Earth does not have a longitude as seen from itself.`;let r=Df(n),i=lp(Zp(e,r,!1)),a=lp(Zp(t,r,!1));return em(i.elon-a.elon)}function nm(e,t,n,r){let i,a=0,o=0,s=0;switch(e){case $.Mercury:i=-.6,a=4.98,o=-4.88,s=3.02;break;case $.Venus:t<163.6?(i=-4.47,a=1.03,o=.57,s=.13):(i=.98,a=-1.02);break;case $.Mars:i=-1.52,a=1.6;break;case $.Jupiter:i=-9.4,a=.5;break;case $.Uranus:i=-7.19,a=.25;break;case $.Neptune:i=-6.87;break;case $.Pluto:i=-1,a=4;break;default:throw`VisualMagnitude: unsupported body ${e}`}let c=t/100,l=i+c*(a+c*(o+c*s));return l+=5*Math.log10(n*r),l}function rm(e,t,n,r,i){let a=lp(r),o=Vd*28.06,s=Vd*(169.51+382e-7*i.tt),c=Vd*a.elat,l=Vd*a.elon,u=Math.asin(Math.sin(c)*Math.cos(o)-Math.cos(c)*Math.sin(o)*Math.sin(l-s)),d=Math.sin(Math.abs(u)),f=-9+.044*e;return f+=d*(-2.6+1.2*d),f+=5*Math.log10(t*n),{mag:f,ring_tilt:Ud*u}}function im(e,t,n){let r=e*Vd,i=r*r,a=i*i,o=-12.717+1.49*Math.abs(r)+.0431*a,s=n/(385000.6/Bd);return o+=5*Math.log10(t*s),o}var am=class{constructor(e,t,n,r,i,a,o,s){this.time=e,this.mag=t,this.phase_angle=n,this.helio_dist=r,this.geo_dist=i,this.gc=a,this.hc=o,this.ring_tilt=s,this.phase_fraction=(1+Math.cos(Vd*n))/2}};function om(e,t){if(e===$.Earth)throw`The illumination of the Earth is not defined.`;let n=Df(t),r=xp(Sf.Earth,n),i,a,o,s;e===$.Sun?(o=new Jf(-r.x,-r.y,-r.z,n),a=new Jf(0,0,0,n),i=0):(e===$.Moon?(o=up(n),a=new Jf(r.x+o.x,r.y+o.y,r.z+o.z,n)):(a=qp(e,t),o=new Jf(a.x-r.x,a.y-r.y,a.z-r.z,n)),i=gf(o,a));let c=o.Length(),l=a.Length(),u;if(e===$.Sun)s=ef+5*Math.log10(c);else if(e===$.Moon)s=im(i,l,c);else if(e===$.Saturn){let e=rm(i,l,c,o,n);s=e.mag,u=e.ring_tilt}else s=nm(e,i,l,c);return new am(n,s,i,l,c,o,a,u)}function sm(e){return tm($.Moon,$.Sun,e)}var cm;(function(e){e[e.Pericenter=0]=`Pericenter`,e[e.Apocenter=1]=`Apocenter`})(cm||={});function lm(e,t){t=Df(t);let n=e.lat*Vd,r=e.lon*Vd,i=e.dist*Math.cos(n);return new Jf(i*Math.cos(r),i*Math.sin(r),e.dist*Math.sin(n),t)}function um(e,t){let n;if(mf(t),t<-90||t>90)return 0;if(e===`normal`||e===`jplhor`){let r=t;r<-1&&(r=-1),n=1.02/Math.tan((r+10.3/(r+5.11))*Vd)/60,e===`normal`&&t<-1&&(n*=(t+90)/89)}else if(!e)n=0;else throw`Invalid refraction option: ${e}`;return n}var dm;(function(e){e.Penumbral=`penumbral`,e.Partial=`partial`,e.Annular=`annular`,e.Total=`total`})(dm||={});var fm;(function(e){e[e.Invalid=0]=`Invalid`,e[e.Ascending=1]=`Ascending`,e[e.Descending=-1]=`Descending`})(fm||={});var pm=new op(-26.99,-48.63,3),mm=Math.PI/180;function hm(e){let t=sp($.Moon,e,pm,!0,!0),{altitude:n,azimuth:r}=ip(e,pm,t.ra,t.dec,`normal`),i=sm(e),a=om($.Moon,e).phase_fraction,o=i<3||i>=357?`nova`:i<90?`crescente`:i<93?`quarto crescente`:i<177?`gibosa crescente`:i<183?`cheia`:i<270?`gibosa minguante`:i<273?`quarto minguante`:`minguante`,s=r*mm,c=n*mm;return{altitude:n,azimuth:r,phase:i,fraction:a,name:o,sidereal:(15*Hf(e)+pm.longitude)*mm,x:Math.cos(s)*Math.cos(c),y:Math.sin(c),z:Math.sin(s)*Math.cos(c)}}function gm(e,t,n,r){let i=[[88.79,7.41,3.5],[81.28,6.35,2.9],[83,-.3,2.6],[84.05,-1.2,2.8],[85.19,-1.94,2.7],[86.94,-9.67,2.7],[78.63,-8.2,3.6],[186.65,-63.1,3.3],[191.93,-59.69,3],[187.79,-57.11,3],[183.79,-58.75,2.6],[101.29,-16.72,4.3],[95.99,-52.7,4],[219.9,-60.84,3.6],[210.96,-60.37,3.3]],a=Od(88172),o=Math.PI/180;for(let e=0;e<4100;e++)i.push([360*a(),Math.asin(2*a()-1)/o,.6+1.7*a()**3]);let s=new Mn;s.setAttribute(`position`,new Z(i.flatMap(([e,t,n])=>[e*o,t*o,n]),3));let c=new ri(s,new Ya({uniforms:{clock:t,sidereal:n,night:r},depthWrite:!1,depthTest:!1,transparent:!1,blending:2,vertexShader:`
      uniform float clock,sidereal,night;
      varying float flux;
      varying vec3 tint;
      void main(){
        float ha=sidereal-position.x,cd=cos(position.y),sd=sin(position.y);
        float a=cd*cos(ha),lat=radians(-26.99);
        vec3 d=vec3(sd*cos(lat)-a*sin(lat),sd*sin(lat)+a*cos(lat),-cd*sin(ha));
        vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*d,1.);
        gl_Position=p.xyww;
        float seed=fract(sin(position.x*157.1+position.y*42.)*451.12);
        float twinkle=.68+.23*sin(clock*(2.+seed*5.)+seed*89.)+.09*sin(clock*1.3+seed*196.);
        flux=night*smoothstep(.01,.18,d.y)*twinkle*min(1.,position.z*.42);
        tint=mix(vec3(.58,.79,1.),vec3(1.,.83,.62),seed);
        gl_PointSize=max(1.7,position.z*1.7);
      }`,fragmentShader:`
      varying float flux;
      varying vec3 tint;
      void main(){
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(tint*flux*(1.-smoothstep(.015,.49,d)),1.);
      }`}));c.frustumCulled=!1,c.renderOrder=-99,e.scene.add(c);let l=e.dispose;e.dispose=()=>{c.geometry.dispose(),c.material.dispose(),l()}}function _m(e,t=!1){let{scene:n}=e,{hemi:r,key:i,rim:a}=e.lights(t),o=new q(20,0,28),s=new q;if(!t){let e=i.shadow.camera;i.castShadow=!(Math.min(innerWidth,innerHeight)<600),i.shadow.autoUpdate=!1,e.left=e.bottom=-150,e.right=e.top=150,e.near=20,e.far=560,i.shadow.mapSize.setScalar(3072),i.shadow.normalBias=.35,i.shadow.bias=-6e-4,i.target.position.copy(o),n.add(i.target)}let c={value:new q},l={value:0},u={value:0},d={value:new q},f={value:0},p={value:0},m={value:0};t||gm(e,f,p,m);let h=new xr(new Ra(1,32,16),new Ya({side:1,depthWrite:!1,depthTest:!1,uniforms:{sun:c,day:l,gold:u,moon:d,clock:f},vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position;
        vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
        gl_Position=clip.xyww;
      }`,fragmentShader:`
      varying vec3 ray;
      uniform vec3 sun,moon;
      uniform float clock;
      uniform float day,gold;
      float hash(vec2 p){
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main(){
        vec3 v=normalize(ray);
        float h=max(0.,v.y);
        float facing=max(dot(v,sun),0.);
        vec3 night=mix(vec3(.064,.079,.24),vec3(.001,.003,.014),smoothstep(-.14,.27,v.y));
        // A short decaying trail on a different great circle each pass.
        float epoch=floor(clock/29.),seed=hash(vec2(epoch,13.));
        float age=mod(clock,29.)-3.-seed*16.;
        if(age>0.&&age<1.25){
          float az=seed*6.2831853;
          vec3 d=normalize(vec3(cos(az),.47+seed,sin(az)));
          vec3 right=vec3(-sin(az),0.,cos(az));
          vec3 velocity=normalize(right*.88+cross(d,right)*.48);
          vec3 head=d*cos(age*.57)+velocity*sin(age*.57);
          float behind=dot(v,d*sin(age*.57)-velocity*cos(age*.57));
          float side=abs(dot(v,cross(d,velocity)));
          float mask=smoothstep(0.,.12,age)*(1.-smoothstep(.7,1.25,age))*step(.9,dot(v,head));
          night+=vec3(.65,.85,1.)*mask*(exp(-side*1050.-abs(behind)*13.)*smoothstep(-.003,.002,behind)+1.9*exp(-distance(v,head)*410.));
        }
        vec3 noon=mix(vec3(.58,.79,1.),vec3(.022,.18,.53),pow(h,.36));
        vec3 horizon=mix(vec3(.53,.18,.13),vec3(1.,.57,.18),pow(facing,4.));
        vec3 warm=mix(horizon,vec3(.045,.056,.19),smoothstep(-.04,.41,h));
        vec3 color=mix(mix(night,noon,day),warm,gold*.93);
        if(h>.01&&day+gold>.01){
          vec2 p=v.xz/(h+.11)*vec2(2.7,4.2);
          float cloud=noise(p)*.55+noise(p*2.5)*.3+noise(p*5.6)*.15;
          color=mix(color,mix(vec3(1.),vec3(1.,.51,.28),gold),smoothstep(.53,.81,cloud)*.56*smoothstep(.01,.15,h));
        }
        // The terminator follows the Sun. The disc is enlarged to match the city's stylized Sun.
        float md=distance(v,moon);
        if(moon.y>0.&&v.y>0.&&md<.22){
          float r=md/.022;
          float lit=.5-.5*dot(moon,sun);
          color+=vec3(.24,.31,.52)*exp(-md*32.)*lit*(1.-day*.88);
          if(r<1.04){
            vec3 p=(v-moon)/.022;
            vec3 n=normalize(p-moon*sqrt(max(0.,1.-r*r)));
            float shade=smoothstep(-.035,.035,dot(n,sun));
            vec2 uv=vec2(p.x+p.z*.39,p.y-p.z*.51);
            float maria=noise(uv*3.7)*.53+noise(uv*8.)*.27+noise(uv*28.)*.20;
            vec3 disc=vec3(.011,.017,.038)+vec3(1.,.96,.82)*(.42+.81*maria)*shade;
            color=mix(color,disc,(1.-smoothstep(.975,1.02,r))*(1.-day*.64));
          }
        }
        float dist=distance(v,sun);
        vec3 light=mix(vec3(1.,.997,.90),vec3(1.,.71,.26),gold);
        color+=light*(.30*exp(-6.*dist)+.74*exp(-32.*dist)+2.*(1.-smoothstep(.026,.028,dist)))*smoothstep(-.085,.0,sun.y);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`}));h.frustumCulled=!1,h.renderOrder=-100,h.visible=!t,n.add(h),h.onBeforeRender=()=>{f.value=performance.now()/1e3};let g=new X;function _(e,f=new Date){let h=hm(f);return d.value.set(h.x,h.y,h.z),p.value=h.sidereal,m.value=e.night,l.value=e.daylight,u.value=e.gold,c.value.set(-e.z,e.y,e.x),n.fog instanceof It&&(n.fog.density=.00215-57e-5*e.daylight),n.fog&&n.fog.color.set(t?`#243856`:`#253765`).lerp(g.set(`#bdddf7`),e.daylight).lerp(g.set(`#f5a271`),e.gold*.8),r.color.set(t?16775935:9813759).lerp(g.set(`#ebf6ff`),e.daylight),r.groundColor.set(t?10594764:6639788).lerp(g.set(`#b1bfce`),e.daylight),r.intensity=t?1.62:1.05+e.daylight*.55,i.position.set(-e.z,Math.max(t?.08:.16,e.y),e.x).normalize().multiplyScalar(t?90:280),t||(s.distanceTo(i.position)>1.5&&(s.copy(i.position),i.shadow.needsUpdate=!0),i.position.copy(s).add(o),i.shadow.intensity=je.clamp(e.daylight*1.6,0,.95)),i.color.set(t?16772045:11586303).lerp(g.set(`#fff7dd`),e.daylight).lerp(g.set(`#ffaf62`),e.gold),i.intensity=t?1.87:1.3+e.daylight*2.5,t||(a.intensity=1.1-.75*e.daylight),a.color.set(t?9814015:12227071).lerp(g.set(`#d4ecff`),e.daylight),h}return _(Rd(new Date)),_}var vm={ops:{floor:29},hq:{floor:30,coCEOs:[]}},ym=[`vision`,`hora`,`gather`],bm=e=>ym.includes(e),xm=e=>{let t=e.split(`-`)[0];return bm(t)?t:`hq`},Sm=(e,t)=>e===`hq`?t:t===`hq`?e:e+`-`+t;Object.keys(vm).filter(e=>!bm(e)).sort((e,t)=>vm[e].floor-vm[t].floor);var Cm={hq:{accent:`#94defe`,bg:`#102744`,file:`connectyhub-logo-white.png`,aspect:1280/165},gather:{accent:`#d9aaff`,bg:`#54206e`,file:`gather.svg`,aspect:264.61/55.77},hora:{accent:`#a5bbff`,bg:`#e9ecf7`,file:`horaspace.png`,aspect:998/335},vision:{accent:`#f5c376`,bg:`#111c2b`,file:`vision-mark.png`,aspect:1200/909}};function wm(e,t,n,r,i,a,o,s=``,c=0){let l=Cm[t],u=t===`hora`,d=1024,f=Math.round(d*o/a),p=kd(d,f,e=>{if(e.fillStyle=l.bg,e.fillRect(0,0,d,f),e.fillStyle=l.accent,e.fillRect(0,f-5,d,5),s&&(e.fillStyle=u?`#142038`:`#f4f7ff`,e.font=`600 `+Math.round(Math.min(56,f*.18))+`px Segoe UI`,e.textAlign=`center`,e.fillText(s,d*.5,f*.9,d*.92)),t===`vision`&&(e.fillStyle=`#fff2db`,e.textAlign=`left`,e.textBaseline=`middle`,e.font=`500 60px Segoe UI`,e.fillText(`CONNECTYHUB`,328,f*(s?.38:.5),650)),typeof Image>`u`)return;let n=new Image;n.onload=()=>{let r=Math.min(t===`vision`?260:d*.87,f*(s?.57:.8)*l.aspect),i=r/l.aspect;e.drawImage(n,(t===`vision`?169:d/2)-r/2,f*(s?.37:.5)-i/2,r,i),p.needsUpdate=!0,window.dispatchEvent(new Event(`tower-texture`))},n.src=Iu}),m=e.panel(n,r,i,a,o,p);return m.rotation.x=c,m.userData.brand=t,m}function Tm(e,t,n,r,i,a,o,s,c,l=0){let u=1024,d=Math.round(1024*a/i),f=kd(u,d,e=>{e.fillStyle=`#112135`,e.fillRect(0,0,u,d),e.textBaseline=`middle`,e.fillStyle=`#82deff`,e.font=`600 `+Math.round(d*.5)+`px Segoe UI`,e.textAlign=`center`,e.fillText(o,123,d*.48,201),e.fillStyle=`#48607a`,e.fillRect(242,d*.2,3,d*.6),e.textAlign=`left`,e.fillStyle=`#f3f6ff`,e.font=`500 `+Math.round(d*.4)+`px Segoe UI`,e.fillText(s,290,d*.48,672)}),p=e.panel(t,n,r,i,a,f);p.rotation.x=l,p.userData.door=c}function Em(e){for(let[t,n]of[`hq`,`ops`,`hall`].entries()){let r=2.91-t%3*.79,i=kd(950,194,e=>{if(e.fillStyle=`#e9c38c`,e.font=`106px Georgia`,e.textBaseline=`middle`,e.fillText(String(vm[n].floor).padStart(2,`0`),30,92),e.fillRect(192,53,2,82),n===`ops`||n===`hall`)e.fillStyle=`#faf0db`,e.font=`500 68px Segoe UI`,e.fillText(n===`ops`?`Operações`:`Auditório`,255,96);else if(typeof Image<`u`){let t=new Image,r=Cm[n];t.onload=()=>{e.save(),e.filter=`brightness(0) invert(1)`,e.drawImage(t,245,97-615/r.aspect/2,615,615/r.aspect),e.restore(),i.needsUpdate=!0,window.dispatchEvent(new Event(`tower-texture`))},t.src=Iu}}),a=e.panel(0,r,-7.12,3.32,.678,i,0,!0);a.userData.door=n,n!==`ops`&&n!==`hall`&&(a.userData.brand=n)}}function Dm(e,t=!1,n,r){let i=xm(e),a=Cm[i],o=vm[i],s=e===`lobby`||e===`hall`?e:e===`ops`||e.endsWith(`-ops`)?`ops`:`hq`,c=new jd(`room`),{box:l,ball:u,rod:d,scene:f}=c,p=Od(137),m=`#be9057`,h=`#9f6746`,g=`#17253a`,_=`#e3dfd9`,v=`#445571`,y=_m(c,!0);c.reflect(.55),f.fog=new Lt(`#243856`,60,s===`hq`?221:145);let b=s===`hq`||s===`ops`,x=b?39:26,S=b?25:19,C=-S/2,w=b?4.16:s===`lobby`?5.65:7.15;Md(f,x,S,w),l(0,-.52,0,x+.32,.9,S+.32,g),l(0,-.33,0,x+.36,.065,S+.36,`+#679ff5`),l(0,-.07,0,x,.13,S,_);for(let e=-Math.floor(x/4);e<=x/4;e++)l(e*2,.003,0,.018,.008,S,`#bab5ae`);for(let e=-Math.floor(S/4);e<=S/4;e++)l(0,.003,e*2,x,.008,.018,`#bab5ae`);function T(e,t,n,r,i){let a=kd(640,88,e=>{e.fillStyle=`#162339`,e.fillRect(0,0,640,88),e.textBaseline=`middle`,e.textAlign=`center`,e.fillStyle=`#ffe3b9`,e.font=`600 37px Segoe UI`,e.fillText(i.toUpperCase().split(``).join(` `),320,42,585)});c.panel(e,t,n,r,r*88/640,a)}function E(e,t,n){l(e,2.05,t,n,4.1,.25,`#633c2a`);for(let r=0;r<n-.12;r+=.2)l(e-n/2+.1+r,2.05,t+.14,.121,4.1,.12,r%1>.65?`#b67c51`:h);l(e,4.08,t+.25,n,.07,.06,`+#ffe1a4`),l(e,.13,t+.2,n,.08,.07,`+#ffca86`)}function D(e,t,n,r,i=.035){c.floorLight(e,i,t,n,r,`#000`,.66)}function O(e,t,n=1){c.put(`plant`,e,0,t,p()*6.28,`#ffffff`,n*1.12)}let k=new Za({color:`#9fc6dc`,roughness:.04,metalness:.1,transparent:!0,opacity:.13,side:2,depthWrite:!1});function A(e,t,n,r=!1,i=3.3){let a=new xr(new Ia(n,i),k);a.rotation.y=r?Math.PI/2:0,a.position.set(e,i/2,t),f.add(a);for(let a=0,o=Math.ceil(n/2.25);a<=o;a++){let s=n*(a/o-.5);l(e+(r?0:s),i/2,t+(r?s:0),.064,i,.064,g)}for(let a of[.1,i*.46,i])l(e,a,t,r?.08:n,.055,r?n:.08,a===i*.46?`+#beddfa`:g)}let j=new Ot;j.name=`sea-glass`,f.add(j);let M=new Za({color:`#20304a`,metalness:.28,roughness:.44}),N=new lr({color:`#a3bad0`}),P=new ui,F=(e,t,n,r,i=!1)=>{let a=new xr(P,i?N:M);a.scale.set(n,r,i?.01:.084),a.position.set(e,t,S/2-(i?.045:0)),j.add(a)},I=b?13:9;for(let e=0;e<=I;e++){let t=x*(e/I-.5);s===`lobby`&&Math.abs(t)<3.1||(F(t,w/2,.067,w),F(t-.022,w/2,.009,w,!0))}F(0,w,x,.095);let L=new lr({color:`#92c5e2`,transparent:!0,opacity:.042,depthWrite:!1,side:1});for(let e of[-1,1]){let t=s===`lobby`?3.1:0,n=x/2-t,r=e*(t+n/2),i=new xr(new Ia(n,w),L);i.position.set(r,w/2,S/2),j.add(i),F(r,.047,n,.094),F(r,.098,n,.012,!0)}let R=x/2;A(0,C,x,!1,w);for(let e of[-1,1])A(e*R,0,S,!0,w);function ee(e,t,n=1,r=`#33415a`,i=0){c.put(`chair`,e,i,t,n>0?0:Math.PI,r)}function z(e,t,n=2.2,r=!1){let i=`#2b3038`,a=[.36,.7,4,1];l(e,.893,t,n,.044,.99,`#d8a477`),l(e,.866,t,n-.05,.012,.93,`#7d5636`),c.made(a,()=>{for(let r of[-1,1]){let a=e+r*(n/2-.13);l(a,.45,t-.36,.055,.82,.055,i),l(a,.45,t+.36,.055,.82,.055,i),l(a,.035,t,.06,.03,.86,i),l(a,.845,t,.055,.03,.78,i)}l(e,.8,t-.33,n-.3,.05,.03,i)});let o=e-n/2+.4;if(c.made([.5,.05,0,1],()=>{l(o,.36,t+.05,.4,.56,.62,`#e7e4de`);for(let e=0;e<3;e++)l(o,.17+e*.185,t+.367,.375,.172,.02,`#f4f1eb`)}),c.made(a,()=>{for(let e=0;e<3;e++)l(o,.225+e*.185,t+.384,.13,.012,.014,`#aeb5bf`);for(let e of[-1,1])l(o+e*.16,.045,t+.05,.05,.06,.5,i)}),r){l(e,.46,t+.29,n-.23,.77,.089,`#6d4939`);for(let n=-18;n<=18;n++)l(e+n*.089,.46,t+.352,.052,.75,.061,h);l(e,.811,t+.388,n-.24,.021,.029,`+#ffdc99`)}c.station(e+(r?1.05:0),t),c.put(`mug`,e-.72,.915,t-.12,p()*6.28,[`#f4efe6`,`#5b4bc4`,`#2f6b57`,`#d9643a`,`#24324a`][Math.floor(p()*5)]),c.put(`papers`,e+.8,0,t-.02,.25-p()*.5,[`#2c3a58`,`#8c4a35`,`#3d6a5c`,`#b98b45`][Math.floor(p()*4)]),p()<.45&&c.put(`lamp`,e-.9,0,t-.3,.5),r||ee(e,t+.88)}let B=[],te={C01:`engineering`,C02:`ceo`,C03:`director`,C04:`marketing`,C05:`commercial`,C06:`board`,C07:`servers`,201:`finance`,202:`strategy`,203:`accounting`,204:`support`,205:`review`,206:`insights`};function ne(t,r,i,s,l,u=8.3){if(e===`ops`||n!==void 0){s={201:`Tráfego e métricas`,202:`Administração`,203:`Vendas e Social Media`,205:`Reuniões`,206:`Automações e IA`}[l]??s;let e=ae[te[l]];e&&(e.name=s)}B.push(s);let p=b?a.accent:`#94d4ff`,m=1.16,h=u/m,_=kd(Math.round(170*h),170,t=>{let r=t.canvas.width,i=t.createLinearGradient(0,0,r,170);i.addColorStop(0,`#203348`),i.addColorStop(1,`#091528`),t.fillStyle=i,t.fillRect(0,0,r,170),t.strokeStyle=`#5b7187`,t.lineWidth=4,t.strokeRect(3,3,r-6,164),t.fillStyle=p,t.fillRect(4,4,10,162),t.textBaseline=`middle`,t.textAlign=`center`,t.font=`600 58px "Segoe UI",sans-serif`,t.fillText(n===void 0?b?String(e===`ops`?vm.ops.floor:o.floor)+(e.endsWith(`-ops`)?String(7+Number(l.slice(-2))).padStart(2,`0`):l.slice(-2)):l:String(n||`—`),106,82,166),t.fillStyle=`#73889a`,t.fillRect(197,36,3,98),t.fillStyle=`#f8fbff`,t.font=`600 89px "Segoe UI",sans-serif`,t.fillText(s.toUpperCase(),(r+192)/2,81,r-268)}),v=c.panel(t,i,r,u,m,_);v.rotation.x=-.65;let y=new xr(new ui(u+.06,1.22,.155),new $a({color:g}));y.rotation.x=v.rotation.x,y.position.set(t,i-.065,r-.08),f.add(y);for(let e of[-1,1])d(t+e*u*.435,i/2,r-.39,.055,i,g);v.name=`placa-`+l,v.userData.label=s,v.userData.room=te[l]}function re(e,t){l(e,1.75,t,3.5,3.5,.27,g);for(let n of[-1,1])l(e+n*.66,1.48,t+.17,1.28,2.92,.12,`#8391aa`),l(e+n*1.4,1.51,t+.19,.04,3,.03,`+#f5d39d`);l(e+1.57,1.45,t+.2,.18,.39,.06,v),l(e+1.57,1.51,t+.24,.1,.08,.05,`+#6ae5ff`),T(e,3.24,t+.16,2.14,`Elevador`)}function V(e,t,n,r){let i=(n,r,i,a,o,s,l)=>c.put(`cushion`,e+n,r,t+i,0,l,a,o,s);i(0,.27,0,3.4,.32,1.2,n),i(0,.66,-.5,3.3,.72,.3,n);for(let e of[-1,1])i(e*1.62,.47,.02,.26,.62,1.22,n);for(let e=-1;e<=1;e++)i(e,.53,.08,.98,.23,.98,r),i(e,.86,-.33,.94,.46,.24,r);c.made([.3,.88,4,1],()=>{for(let n of[-1.5,1.5])for(let r of[-.45,.45])d(e+n,.06,t+r,.05,.12,`#8d949e`)})}function H(e,t,n=v){V(e,t,n,`#b8b9b7`),d(e,.32,t+2,.1,.6,g),d(e,.025,t+2,.6,.03,g),d(e,.65,t+2,1.44,.045,h)}function ie(){l(16.3,.014,0,5.4,.02,4.3,`#6b7f8f`),V(16.4,-1.35,v,`#c9b79e`),c.put(`cushion`,15.1,.82,-1.4,.3,`#d9643a`,.42,.42,.16),c.put(`cushion`,17.7,.82,-1.4,-.35,`#5b4bc4`,.42,.42,.16),d(16.4,.28,.37,.09,.52,g),d(16.4,.025,.37,.6,.03,g),d(16.4,.56,.37,1.24,.045,h),c.put(`mug`,16.1,.583,.3,1,`#f4efe6`),c.put(`mug`,16.65,.583,.5,4,`#5b4bc4`);for(let e of[15.3,16.4,17.5])ee(e,1.75,1,`#8a5b45`);l(13.05,.5,-1.95,1.4,1,.62,h),l(13.05,1.02,-1.95,1.46,.06,.68,_),l(12.8,1.3,-2,.46,.5,.36,g),l(12.8,1.38,-1.81,.3,.1,.02,`+#6ae5ff`);for(let e=0;e<3;e++)c.put(`mug`,13.3+e*.16,1.05,-1.9,e*2,`#f2ede4`);O(18.85,-1.85,.8),c.floorLight(16.4,.05,0,5,4,`#ffdca8`,.42),T(16.4,3.02,-2.42,2.6,`Descanso`)}let ae={},oe;if(s===`lobby`){E(0,C,26);for(let e of[-1,1]){O(e*6,C+1.25,1.3),O(e*11.8,7),l(e*8,.024,2.3,7,.034,7,`#758496`),H(e*8,.3);for(let t=0;t<3;t++){let n=e*(5.4+t*2.55);d(n,2.1,3,.044,4.18,m),d(n,.08,3,.57,.1,m),u(n,4.2,3,.56,.56,.56,`+#fff2bf`),c.glow(n,4.2,3,2.15,`#ffc46e`),c.floorLight(n,.075,3,5,5,`#ffe0a9`,.36)}}let e=kd(1536,640,e=>{let t=e.createLinearGradient(0,0,0,640);for(let[e,n]of[[0,`#160f0e`],[.17,`#514335`],[.36,`#302c2b`],[.83,`#1c1d21`],[1,`#58402c`]])t.addColorStop(e,n);e.fillStyle=t,e.fillRect(0,0,1536,640);for(let t=0;t<450;t++){let t=p()*1670-90;e.beginPath(),e.moveTo(t,0),e.lineTo(t-125,640),e.strokeStyle=`rgba(216,200,174,`+p()*.032+`)`,e.lineWidth=p()*6,e.stroke()}for(let t of[271,768,1265]){let n=e.createRadialGradient(t,146,0,t,146,293);n.addColorStop(0,`#f3ba766b`),n.addColorStop(1,`#cd965900`),e.fillStyle=n,e.fillRect(t-300,0,600,540)}});l(0,2.65,-7.38,13.2,5.3,.3,g),c.panel(0,2.65,-7.216,13.2,5.3,e);for(let e of[-1,1]){for(let t of[1.95,5.57])l(e*t,2.65,-7.193,.047,5.3,.034,`#120f12`),l(e*(t+.026),2.65,-7.171,.013,5.3,.025,`+#b38b5e`);for(let t=0;t<8;t++)l(e*(5.77+t*.117),2.65,-7.12,.064,5.3,.18,`#946346`);l(e*5.65,2.65,-7.02,.026,5.3,.04,`+#ffdea0`),O(e*6.23,-6.27,1.12),c.floorLight(e*4,.014,-6.6,6,3,`#ffdba8`,.51)}l(0,4.14,-7.04,13.3,.085,.38,`#795339`),l(0,4.08,-6.927,13.25,.03,.064,`+#ffe1a7`),l(0,.17,-7.06,13.25,.043,.08,`+#ffce83`),c.logo(0,3.46,-7.11,3.28),c.panel(0,3.008,-7.109,2.2,.24,kd(660,72,e=>{e.font=`48px Segoe UI`,e.fillStyle=`#eac393`,e.textAlign=`center`,e.fillText(`T   O   W   E   R`,330,53)}),0,!0);let t=kd(1024,250,e=>{let t=e.createLinearGradient(0,0,900,165);t.addColorStop(0,`#cbb9a2`),t.addColorStop(.48,`#fbf4e8`),t.addColorStop(1,`#c6b399`),e.fillStyle=t,e.fillRect(0,0,1024,250);for(let t=0;t<55;t++){let t=p()*1440-240;e.beginPath(),e.moveTo(t,0);for(let n=0;n<=260;n+=7)e.lineTo(t+n*.9+12*Math.sin(n*.038+t*.08)+p()*6,n);e.strokeStyle=`rgba(95,74,65,`+p()*.13+`)`,e.lineWidth=p()*3,e.stroke()}});l(0,.56,-3.5,4.34,1.03,.83,`#503326`);for(let e=-32;e<=32;e++)l(e*.066,.545,-3.049,.036,.9,.1,`#ac7446`);l(0,1.116,-3.48,4.53,.085,1.04,`#f7ecd7`),l(0,1.053,-2.994,4.49,.021,.019,`+#ffe5ac`),l(0,.1,-3.005,4.33,.041,.025,`+#ffdc90`),l(0,.62,-3,2.86,.72,.17,_),c.panel(0,.62,-2.91,2.86,.72,t),c.panel(0,.62,-2.89,1.82,.225,kd(840,100,e=>{e.fillStyle=`#493226`,e.font=`500 66px Segoe UI`,e.textAlign=`center`,e.fillText(`R E C E P Ç Ã O`,420,74)}),0,!0),D(0,-3.43,9,3),l(1.12,1.19,-3.43,.48,.055,.25,m),l(1.12,1.37,-3.47,.63,.35,.053,g,-.23),d(-1.21,1.272,-3.37,.199,.24,m);for(let e=0;e<5;e++){let t=-1.21+.075*(e-2),n=.22+.13*Math.cos(e*2);d(t,1.39+n/2,-3.37,.013,n,`#40573c`);for(let e=0;e<5;e++)u(t+.05*Math.sin(e*1.25),1.39+n+.05*Math.cos(e*1.25),-3.35,.094,.079,.08,`#fff6e9`);u(t,1.39+n,-3.308,.042,.044,.04,`+#ecad53`)}oe=e=>{(void 0)(e),(void 0)(e)},oe(0),B.push(`Recepção`),Em(c),ae.lobby={name:`Recepção · Diretório da torre`,target:[0,1.97,-5.2],eye:[0,2.1,2.87],pin:[0,2,-4]},ae.lift={name:`Elevadores`,target:[8,1.7,-8.5],eye:[5.4,3.45,-.1]}}else if(s===`hall`){E(0,C,x),l(0,.37,-6.5,21,.75,5.3,h),l(0,.71,-3.83,21,.07,.06,`+#ffcb75`),l(0,4.03,-8.88,14.45,6.74,.8,g),c.panel(0,4.04,-8.46,14,6.24,kd(960,440,e=>{let t=e.createLinearGradient(0,0,960,440);t.addColorStop(0,`#0b1546`),t.addColorStop(.62,`#203791`),t.addColorStop(1,`#7d5ce0`),e.fillStyle=t,e.fillRect(0,0,960,440),e.strokeStyle=`#b9eaff45`;for(let t=0;t<32;t++)e.beginPath(),e.moveTo(0,380-t*2),e.bezierCurveTo(440,100+t*9,560,632-t*9,960,80-t*3),e.stroke()})),c.logo(0,4.04,-8.405,9.65).userData.brand=`hq`;for(let e of[-1,1]){l(e*8.35,2.6,-8.6,1.1,3.7,.68,g),O(e*11.8,-7);for(let t=0;t<3;t++)l(e*(9.6+t*.53),2.05,-8.95,.075,3.8,.08,`+#ffcb83`)}c.floorLight(-5,.77,-5.1,3,2,`#000`),l(-5,1.46,-5.1,.94,1.45,.58,g),l(-5,2.2,-5.1,1.1,.1,.82,m);for(let e of[-1,1])for(let t=0;t<3;t++)l(e*9,.13+t*.125,-2.87-t*.33,2.4,.26+t*.25,.33,h);for(let e=0;e<6;e++){let t=-1.5+e*1.77,n=.14+e*.22;l(0,n/2,t,23,n,1.77,`#273048`);for(let e of[-1,1]){l(e*1.09,n+.015,t,.044,.04,1.71,`+#ffd290`);for(let r=0;r<9;r++)ee(e*(1.92+r*1.02),t,1,r%3?`#48547a`:`#3d4566`,n)}}ne(0,-3.56,1.02,`Auditório`,`01`,6.1),ae.hall={name:`Auditório compartilhado`,target:[0,2,-3],eye:[8,12,19]},ae.stage={name:`Palco`,target:[0,4.08,-8],eye:[0,4.65,4.25]}}else{let e=s===`ops`;e&&ie(),E(0,C,12.9);for(let t of[-1,1])A(t*6.55,-7.55,9.9,!0),A(t*13.05,-2.6,8.35,!1,3.2),A(t*13.05,2.6,8.35,!1,3.2),A(t*(e?3.88:4.35),-2.6,e?5.25:4.25,!1,3.2),e||A(t*.54,-2.6,1.08,!1,3.2);e||A(0,-7.55,9.9,!0,3.8);for(let n of e?[0]:[-3.25,3.25]){let a=e?8:5.3;l(n,2.15,C+.28,a,3.6,.17,g);let o=e?`OPERAÇÕES`:n>0?`DIRETORIA DE TECNOLOGIA`:i===`hq`?vm.hq.coCEOs.join(`  +  `).toUpperCase()+`  /  CO-CEOs`:vm[i].ceo.toUpperCase()+`   /   CEO`,s=!e&&n>0&&(i!==`hq`||t);if(e&&r?c.panel(n,2.12,C+.39,a*.97,2.28,r):s?wm(c,i,n,2.595,C+.39,a*.79,.66):wm(c,i,n,2.12,C+.39,a*.97,2.28,o),l(n,.023,-7.35,e?10:5.65,.04,7,n>0?`#677d91`:`#93857c`),z(n,-8.35,e?4.7:3.55,s),s){oe=void 0,oe(0);let e=i===`hq`?0:-9.79;ee(n,e,-1);for(let t of[-1,1])l(n+t*.16,.557,e+.56,.264,.198,.76,g)}O(n+(e?5.2:2.45),-10.8,.94);for(let e of[-1,1])ee(n+e*.99,-5.87,-1,`#815432`);c.floorLight(n,.1,-10.7,5,5,`#ffd797`,.45)}function n(e,t,n){l(e,.021,t,10,.028,7.6,n);for(let n of[-2.7,0,2.7])for(let r of[-2.5,1.15])z(e+n,t+r);for(let n of[-1,1])l(e+n*4.92,.46,t,.65,.91,3.02,h),l(e+n*4.92,.94,t,.69,.08,3.06,g);O(e+5.4,t-3),O(e-5.4,t+2.93)}n(-13,-7.5,`#738e9b`),n(13,-7.5,`#9c888b`),n(-13,7.25,`#859690`),A(6.55,7.55,9.9,!0),A(-6.55,7.55,9.9,!0),l(0,.02,7.5,10,.033,7.55,`#75819a`),l(0,.905,7,7.8,.055,2.33,h),l(0,.865,7,7.6,.03,2.13,`#4a3021`);for(let e of[-1,1]){l(e*2.7,.47,7,.36,.9,1.84,g);for(let t=-2;t<=2;t++)ee(t*1.43,7+e*1.86,e);O(e*5,10.8)}l(0,.937,7,5.9,.012,.34,`#3a3542`);for(let e=-2;e<=2;e++)for(let t of[-1,1])c.put(`papers`,e*1.43+.28,.018,7+t*.78,t>0?0:Math.PI,`#2c3a58`),(e+t)%2&&c.put(`mug`,e*1.43-.3,.933,7+t*.7,e,`#f4efe6`);if(e)n(13,7.35,`#957d69`);else{l(13,.033,7.48,11.7,.05,9,g);for(let e=0;e<6;e++){let t=8.7+e*1.64;l(t,1.63,6,1.45,3.2,1.52,`#222d43`);for(let e=0;e<14;e++)l(t,.24+e*.2,6.78,1.23,.14,.05,`#060d1c`),l(t-.43,.24+e*.2,6.82,.045,.04,.035,`#485868`);l(t,3.22,6,1.4,.045,1.4,v)}for(let e=0;e<6;e++){let t=8.7+e*1.64;for(let e=0;e<2;e++)l(t+(e?1:-1)*.678,1.66,6.8,.027,3.03,.033,`#73849a`);for(let e=0;e<14;e++)l(t-.2,.24+e*.2,6.819,.3,.024,.022,`#273652`),l(t+.48,.24+e*.2,6.819,.029,.027,.016,`+#dfac6b`);T(t,3.077,6.82,1.24,`MCP  0`+(e+1))}f.userData.mcp={company:i,connected:!1,hub:`hq`}}for(let e=0;e<2;e++)re(-17.5+e*3.55,-1.62);for(let e=-9;e<18;e+=6)l(e,.019,0,3.8,.015,.04,m);e?(ae.ops={name:`Operações`,target:[0,0,0],eye:[-9,42,36]},ae.finance={name:`Financeiro`,target:[-13,1,-7.5],eye:[-16,9,1],pin:[-13,1.8,-7.5]},ae.accounting={name:`Contabilidade`,target:[13,1,-7.5],eye:[10,9,1],pin:[13,1.8,-7.5]},ae.support={name:`Atendimento`,target:[-13,1,7.5],eye:[-17,10,16],pin:[-13,2,7.5]},ae.insights={name:`Inteligência`,target:[13,1,7.5],eye:[10,10,16],pin:[13,2,7.5]},ae.strategy={name:`Estratégia`,target:[0,1.55,-8.7],eye:[-.9,5.7,1.35],pin:[0,2.2,-8]},ae.review={name:`Sala de projetos`,target:[0,1,7.4],eye:[4,7.6,16],pin:[0,1.8,7]}):(ae.hq={name:`Sede corporativa`,target:[0,0,0],eye:[10,42,37]},ae.ceo={name:i===`hq`?`Sala dos co-CEOs`:`Sala do CEO`,target:[-3.25,1.55,-8.7],eye:[-4.3,5.9,1.2],pin:[-3.25,2.2,-8]},ae.director={name:`CTO · Diretoria do Max`,target:[3.25,1.55,-8.7],eye:i===`hq`&&!t?[4.3,5.9,1.2]:[3.62,2.62,-3.17],pin:[3.25,2.2,-8]},ae.engineering={name:`Desenvolvimento`,target:[-13,1,-7.5],eye:[-16,9,1],pin:[-13,1.8,-7.5]},ae.marketing={name:`Marketing`,target:[13,1,-7.5],eye:[10,9,1],pin:[13,1.8,-7.5]},ae.commercial={name:`Comercial`,target:[-13,1,7.5],eye:[-17,10,16],pin:[-13,2,7.5]},ae.board={name:`Sala de reuniões`,target:[0,1,7.4],eye:[4,7.6,16],pin:[0,1.8,7]},ae.servers={name:`Sala de servidores`,target:[12.84,1.6,6],eye:[9.4,4.12,16.2],pin:[13,2.5,6]}),e?(ne(-13,-11.86,3.48,`Financeiro`,`201`),ne(0,-11.86,3.48,`Estratégia`,`202`),ne(13,-11.86,3.48,`Contabilidade`,`203`),ne(-13,3.12,3.48,`Atendimento`,`204`),ne(0,3.12,3.48,`Projetos`,`205`),ne(13,3.12,3.48,`Inteligência`,`206`)):(ne(-13,-11.86,3.48,`Desenvolvimento`,`C01`,10.1),ne(-3.25,-11.86,3.48,i===`hq`?`Co-CEOs`:`CEO`,`C02`,4.6),ne(3.25,-11.86,3.48,`CTO`,`C03`,4.6),ne(13,-11.86,3.48,`Marketing`,`C04`),ne(-13,3.12,3.48,`Comercial`,`C05`),ne(0,3.12,3.48,`Reuniões`,`C06`),ne(13,3.12,3.76,`Servidores`,`C07`))}if(b&&n===void 0){let t=f.children.length,n=s===`ops`,r=e===`ops`?vm.ops.floor+`º ANDAR   /   OPERAÇÕES`:o.floor+`º ANDAR   /   `+(n?`OPERAÇÕES`:`DIRETORIA`),a=-.91;wm(c,i,0,1.46,12.48,8.8,2.54,r,a),Tm(c,-10.27,1.44,12.47,9.76,1.83,`01`,`Auditório comum`,`hall`,a);let l=n?i:Sm(i,`ops`);Tm(c,10.27,1.44,12.47,9.76,1.83,n?`↗`:`→`,n?`Diretoria`:`Operações`,l,a);for(let e of f.children.slice(t))e.userData.overview=!0;if(i!==`hq`){for(let[e,t]of Object.entries(ae))delete ae[e],ae[Sm(i,e)]={...t,name:e===`hq`?`Diretoria`:t.name};for(let e of f.children)e.userData.room&&(e.userData.room=Sm(i,e.userData.room));f.userData.project={id:i,floor:o.floor,workers:0,avatar:n?null:`cto`}}}c.finish(),typeof document<`u`&&c.settle(x,S,.048),f.userData.rooms=B;let se=-1/0;return{scene:f,places:ae,animated:!!oe,tick(e){oe?.(e);let t=Date.now();Math.abs(t-se)>=1e3&&(se=t,y(Rd(new Date(t))))},dispose(){f.userData.disposed=!0,c.dispose()}}}var Om=1.02,km=je.smoothstep,Am=class{agents=new Set;orders=0},jm=new WeakMap;function Mm(e,t=1.7,n){let r=jm.get(e);r||jm.set(e,r=new Am);let i=r.agents,a=new Map,o={x:0,z:0,blocked:!1},s=0;return{begin(){s++},end(){for(let[e,t]of a)t.frame!==s&&(i.delete(t),a.delete(e))},clear(){for(let e of a.values())i.delete(e);a.clear()},step(e,c,l,u,d,f,p){let m=a.get(e);m||(m={x:c,y:l,z:u,off:0,heading:d,moving:f,wantX:c,wantZ:u,frame:s,order:r.orders++},a.set(e,m),i.add(m)),Math.hypot(c-m.wantX,u-m.wantZ)>1.5&&(m.off=0),m.wantX=c,m.wantZ=u,m.y=l,m.frame=s,m.heading=d,m.moving=f;let h=Math.sin(d),g=Math.cos(d),_=g,v=-h,y=0,b=!1;if(o.blocked=!1,f){let e=c+_*m.off,r=u+v*m.off;for(let a of i){if(a===m||Math.abs(a.y-l)>1.4)continue;let i=a.x-e,s=a.z-r;if(i*i+s*s>25)continue;let d=i*h+s*g,f=i*_+s*v,p=a.moving?Math.sin(a.heading)*h+Math.cos(a.heading)*g:0,x=Om*(1-km(Math.abs(d),.95,d>0?p<-.3?4.6:3:1.7)),S=Math.abs(f);if(a.moving&&m.order>a.order&&Math.abs(p)<.75&&d>-.2&&d<2.1&&S<1.5&&(o.blocked=!0),x>.02&&S<x+.12&&(b=!0),S>=x)continue;let C=S<.1?p<-.3?-1:m.off?Math.sign(m.off):a.moving?m.order<a.order?-1:1:-1:-Math.sign(f),w=e=>{let r=je.clamp(m.off+f+e*Om,-t,t);return!n||n(a.x+_*e*Om,a.z+v*e*Om)&&n(c+_*r,u+v*r)};!a.moving&&!w(C)&&w(-C)?y-=C*(x+S):y+=C*(x-S)*(a.moving?.6:1),d>0&&d<1.6&&S<.75&&a.moving&&m.order>a.order&&(o.blocked=!0)}}let x=m.off;return y?x+=je.clamp(y*6*p,-1.1*p,1.1*p):(!b||!f)&&(x-=je.clamp(x,-.45*p*(f?1:3),.45*p*(f?1:3))),x=je.clamp(x,-t,t),!n||n(c+_*x,u+v*x)?m.off=x:n(c+_*m.off,u+v*m.off)||(m.off*=Math.max(0,1-p*8)),m.x=o.x=c+_*m.off,m.z=o.z=u+v*m.off,o}}}var Nm=.118,Pm=.018,Fm=-.062;function Im(e,t,n,r,i=0){let a=[],o=t===`light`,s=e!==`resting`&&(n+r*1.37)%(3.6+r%3*.7)<.13;for(let t of[-1,1]){let n=(e,n,r,i=0,o=Pm)=>a.push({shape:e,x:t*Nm,y:o,w:e===`blade`?-t*n:n,h:r,tilt:t*i});if(s?n(`disc`,.07,.009):e===`happy`?o?n(`arc`,.098,.06,-.1):n(`blade`,.085,.06,.08):e===`focus`?o?n(`disc`,.05,.07):n(`blade`,.085,.05,-.06):e===`curious`?n(`disc`,t>0?.056:.044,t>0?.074:.044,0,Pm+(t>0?.012:0)):e===`surprised`?n(`disc`,.062,.084,0,.024):e===`proud`?n(`arc`,.104,.056,-.06):e===`worried`?o?n(`arc`,.082,.034,-.42):n(`disc`,.066,.036,-.36):n(`arc`,.084,-.04),o&&e!==`surprised`)for(let n of[0,1])a.push({shape:`arc`,x:t*(.174+n*.004),y:Pm+(e===`resting`?-.004:.006)+n*.014,w:.034,h:-.012,tilt:t*(.5-n*.12)})}return i>.15?a.push({shape:`disc`,x:0,y:Fm,w:.04+.012*Math.sin(n*11+r),h:.018+.014*Math.abs(Math.sin(n*8+r)),tilt:0}):e===`surprised`?a.push({shape:`disc`,x:0,y:Fm,w:.024,h:.03,tilt:0}):e===`worried`?a.push({shape:`arc`,x:0,y:Fm,w:.05,h:.026,tilt:0}):a.push({shape:`arc`,x:e===`curious`?.012:0,y:Fm,w:e===`proud`?.095:e===`happy`?o?.05:.08:.044,h:e===`proud`?-.044:-.03,tilt:e===`curious`?.16:0}),a}function Lm(e){return e.greeting?`surprised`:e.mode===`working`?`focus`:e.finished?`proud`:e.mode===`attention`?`worried`:e.mode===`setup`?`curious`:e.moving||e.talk>.15||!e.seated?`happy`:e.turn%3==0?`curious`:e.turn%3==1?`happy`:`resting`}var Rm=16777215,zm=3421242,Bm=9404268,Vm=3533522,Hm=.76,Um={light:{petal:[[0,0],[.06,.028],[.15,.076],[.27,.139],[.38,.183],[.48,.2],[.55,.192],[.62,.165]],chest:[[.2,.05],[.35,.098],[.5,.136],[.62,.153],[.7,.142],[.75,.105],[.78,.05]],low:.31,high:.6,a:.3,b:.182,c:.225,n:2.45,vx:.236,vy:.133,vn:2.7,dip:.2,wide:.075,shoulder:.166,pad:.05,arm:.019},strong:{petal:[[0,0],[.06,.027],[.15,.07],[.27,.125],[.38,.168],[.48,.19],[.54,.188],[.62,.17]],chest:[[.2,.05],[.35,.105],[.48,.15],[.6,.196],[.69,.208],[.745,.165],[.78,.06]],low:.31,high:.56,a:.272,b:.163,c:.21,n:3,vx:.212,vy:.112,vn:3.6,dip:.3,wide:.05,shoulder:.226,pad:.083,arm:.032}},Wm=e=>Um[e].shoulder,Gm=e=>Um[e].pad,Km=e=>Um[e].arm;function qm(e){let t=new Ti(e.map(([e,t])=>new q(t,e,0)),!1,`centripetal`).getPoints(80);return e=>{let n=1;for(;n<t.length-1&&t[n].y<e;)n++;let r=t[n-1],i=t[n],a=je.clamp((e-r.y)/(i.y-r.y||1),0,1);return Math.max(0,r.x+(i.x-r.x)*a)}}function Jm(e,t){e.deleteAttribute(`uv`),e.index||e.setIndex(Array.from({length:e.getAttribute(`position`).count},(e,t)=>t));let n=new X(t),r=e.getAttribute(`position`).count,i=new Float32Array(r*3);for(let e=0;e<r;e++)n.toArray(i,e*3);return e.setAttribute(`color`,new vn(i,3))}var Ym=1;function Xm(e,t){let n=Ym;Ym=e;try{return t()}finally{Ym=n}}function Zm(e,t,n,r,i=!1){t=Math.max(4,Math.round(t*Ym)),n=Math.max(2,Math.round(n*Ym));let a=[],o=[];for(let r=0;r<=n;r++)for(let i=0;i<=t;i++)a.push(...e(i/t,r/n));for(let e=0;e<n;e++)for(let n=0;n<t;n++){let r=e*(t+1)+n,i=r+t+1;o.push(r,r+1,i,i,r+1,i+1)}let s=new Mn;if(s.setAttribute(`position`,new Z(a,3)),s.setIndex(o),s.computeVertexNormals(),i){let e=s.getAttribute(`normal`),r=new q,i=new q;for(let a=0;a<=n;a++){let n=a*(t+1),o=n+t;r.fromBufferAttribute(e,n).add(i.fromBufferAttribute(e,o)).normalize(),e.setXYZ(n,r.x,r.y,r.z),e.setXYZ(o,r.x,r.y,r.z)}}return Jm(s,r)}var Qm=(e,t,n,r=!1,i=5)=>Jm(new Ba(new Ti(e.map(e=>new q(...e)),r),Math.max(6,Math.round(Math.max(12,e.length*2)*Ym)),t,Ym<1?3:i,r),n),$m=e=>Array.from({length:e+1},(t,n)=>n/e),eh=(e,t,n,r=0)=>Jm(new Ra(1,Ym<1?6:16,Ym<1?4:12).scale(...t).rotateZ(r).translate(...e),n),th=e=>{let t=id(e);if(!t)throw Error(`Peças do robô incompatíveis.`);return e.forEach(e=>e.dispose()),t};function nh(e){let t=Um[e],n=qm(t.petal),r=qm(t.chest),i=(e,t,n)=>[e*Math.sin(n),t,e*Math.cos(n)*Hm],a=e=>t.low+(t.high-t.low)*Math.abs(Math.sin(e))**.8,o=e=>.012+t.wide*Math.abs(Math.sin(e))**1.4,s=e=>e<t.low?n(e)*.9:Math.min(r(e),e<.62?n(e):1)*.88,c=[Zm((e,t)=>{let r=e*Math.PI*2,o=a(r)*t;return i(n(o)*(1-.02*t**12),o,r)},72,22,Rm,!0),Zm((e,t)=>{let n=e*Math.PI*2,s=a(n)+o(n),c=s+(.78-s)*t;return i(r(c)+.004,c,n)},72,18,Rm,!0),Zm((e,t)=>{let n=.02+.76*t;return i(s(n),n,e*Math.PI*2)},36,20,zm,!0),Qm($m(72).slice(0,-1).map(e=>{let t=e*Math.PI*2;return i(n(a(t))*.985,a(t),t)}),.0042,Bm,!0),Qm($m(72).slice(0,-1).map(e=>{let t=e*Math.PI*2,n=a(t)+o(t);return i(r(n)+.003,n,t)}),.0034,Bm,!0),...[0,Math.PI].flatMap(e=>[Qm($m(10).map(r=>{let a=.01+(t.low-.01)*r;return i(n(a)+5e-4,a,e)}),.004,zm),Qm($m(10).map(n=>{let a=t.low+.02+(.77-t.low-.02)*n;return i(r(a)+.004,a,e)}),.003,Bm)]),Jm(new pi(.04,.062,.05,20).translate(0,.795,0),Bm),Jm(new pi(.046,.04,.075,20).translate(0,.845,0),zm)],l=[...[[.2,.44],[.56,.8]].flatMap(([e,t])=>[Qm($m(12).map(n=>{let r=Math.PI*(e+(t-e)*n),c=a(r)+o(r)*.5;return i(s(c)+.006,c,r)}),.0062,Vm),Qm($m(12).map(n=>{let r=-Math.PI*(e+(t-e)*n),c=a(r)+o(r)*.5;return i(s(c)+.006,c,r)}),.0062,Vm)]),Jm(new Fa(1).scale(.0135,.05,.008).translate(0,.62,(r(.62)+.006)*Hm),Vm),Qm($m(8).map(e=>{let t=.025+.09*e;return i(n(t)+.003,t,0)}),.0042,Vm),Jm(new za(.052,.0065,8,28).rotateX(Math.PI/2).translate(0,.838,0),Vm)];return{solid:th(c),glow:th(l)}}var rh=(e,t)=>Math.sign(e)*Math.abs(e)**+t;function ih(e,t,n){let{a:r,b:i,c:a,n:o}=Um[e];return a*Math.max(0,1-Math.abs(t/r)**+o-Math.abs(n/i)**+o)**(1/o)}function ah(e,t,n){let r=Um[e],i=Math.min(1,Math.abs(t/r.vx)**2+Math.abs((n+.008)/r.vy)**2);return ih(e,t,n)+.004+.014*(1-i)}function oh(e){let t=Um[e],n=(n,r=1)=>{let i=rh(Math.cos(n),2/t.vn)*t.vx*r,a=rh(Math.sin(n),2/t.vn)*t.vy*r;return a>0&&(a*=1-t.dip*(e===`strong`?Math.max(0,1-Math.abs(i)/.13):Math.exp(-((i/.075)**2)))),[i,a-.008]},r=n(Math.PI/2)[1],i=(t,n,r,i,a)=>Zm((a,o)=>{let s=t+(n-t)*o,c=(a*2-1)*r*o**.8;return[c,s,ih(e,c,s)+i]},8,10,a),a=t.b*.955,o=[Zm((e,n)=>{let r=e*Math.PI*2,i=(n-.5)*Math.PI,a=2/t.n,o=Math.cos(i);return[t.a*rh(Math.sin(r),a)*o**+a,t.b*rh(Math.sin(i),a),t.c*rh(Math.cos(r),a)*o**+a]},64,32,Rm,!0),Qm($m(72).slice(0,-1).map(t=>{let[r,i]=n(t*Math.PI*2,1.012);return[r,i,ih(e,r,i)+.002]}),.0065,Bm,!0,6),i(r+.006,a,.062,.0035,Bm)];for(let n of[-1,1]){o.push(eh([n*(t.a-.002),-.02,-.01],[.026,.07,.058],zm,-n*.12));for(let[r,i,a,s,c]of[[-.075,e===`strong`?.225:.205,.05,.05,-.015],[-.1,.1,.036,.016,.012]])o.push(Zm((e,o)=>{let l=e*Math.PI*2,u=Math.sin(Math.PI*(o*.985+.0075)**.62)**.8;return[n*(t.a+.012+s*o*o+.013*u*Math.cos(l)),r+i*o,c-.03*o+a*u*Math.sin(l)]},14,16,Rm,!0))}let s=Zm((t,r)=>{let[i,a]=n(t*Math.PI*2,r);return[i,a,ah(e,i,a)]},64,14,Rm,!0),c=[i(r+(a-r)*.38,a*.985,.03,.0065,Vm)];for(let e of[-1,1])c.push(Qm([[e*(t.a+.024),-.055,.045],[e*(t.a+.03),-.015,.04],[e*(t.a+.034),.03,.018]],.0036,Vm));return{solid:th(o),visor:s,glow:th(c)}}function sh(){let e=qm([[0,.02],[.08,.042],[.3,.058],[.6,.052],[.88,.036],[1,.026]]);return{solid:th([Zm((t,n)=>{let r=t*Math.PI*2;return[e(n)*Math.sin(r),n,e(n)*Math.cos(r)]},22,16,Rm,!0),Jm(new pi(.027,.027,.05,14).translate(0,.985,0),zm)]),glow:th([0,Math.PI].map(t=>Qm($m(12).map(n=>{let r=.14+.74*n,i=t+.5*Math.sin(n*Math.PI*1.6);return[(e(r)+.0012)*Math.sin(i),r,(e(r)+.0012)*Math.cos(i)]}),.0045,Vm)))}}function ch(){let e=[eh([0,.03,0],[.027,.034,.016],zm),eh([0,.026,-.009],[.022,.026,.012],Rm)];for(let[t,n,r]of[[-.021,.16,.9],[0,0,1],[.021,-.16,.92],[.03,-.85,.75]]){let i=t===.03?.02:.055,a=-Math.sin(n),o=Math.cos(n);for(let[s,c,l]of[[.016,.0088,.017],[.046,.0082,.018]])e.push(eh([t+a*s*r,i+o*s*r,s*s*7],[c,l*r,c],Rm,n));e.push(eh([t+a*.031*r,i+o*.031*r,.005],[.0066,.01,.0066],zm,n))}return th(e)}function lh(){return th([Zm((e,t)=>{let n=e*Math.PI*2,r=t*1.85;return[Math.sin(r)*Math.cos(n),Math.cos(r),Math.sin(r)*Math.sin(n)*1.02]},26,14,Rm,!0),eh([0,-.12,0],[.7,.62,.7],zm)])}var uh=e=>Jm(e,Rm),dh=()=>Zm((e,t)=>{let n=1-(2*e-1)**2;return[e-.5,n*.9-.45+(t-.5)*(.05+.3*n),0]},16,2,Rm),fh=()=>Zm((e,t)=>{let n=.5-.46*e,r=.5-.62*Math.sqrt(e)-.3*e;return[e-.5,r+(n-r)*t,0]},12,2,Rm);function ph(e){let t=new Uint8Array(16384*4),n=new X,r=(e,t,n)=>{let r=je.clamp((n-e)/(t-e),0,1);return r*r*(3-2*r)},i=new X,o=(e,t)=>{i.setHex(e,j),n.r+=(i.r-n.r)*t,n.g+=(i.g-n.g)*t,n.b+=(i.b-n.b)*t};for(let i=0;i<128;i++)for(let a=0;a<128;a++){let s=(a+.5)/128*2-1,c=(i+.5)/128*2-1,l=Math.min(1,Math.hypot(s,c));e===`pearl`?(n.setHex(6248032,j),o(12168876,r(-.95,-.1,c+.22*s)),o(14998485,r(-.25,.45,c-.2*s)),o(16052202,r(.35,.85,c-.3*s)),o(14272234,.35*r(.35,.75,l)*r(-.1,.5,c)*r(-.2,.6,s)),o(15250552,.7*r(.78,.97,l)*r(.25,-.5,c)),o(7037290,.6*r(.86,1,l)*r(-.1,.5,c)),o(16777215,r(.26,.1,Math.hypot((s+.36)*.85,(c-.48)*1.3))),o(16777215,.7*r(.09,.03,Math.abs(s-.62))*r(.5,.25,Math.abs(c-.1)))):(n.setHex(329244,j),o(1777510,r(.25,.95,l)),o(4935598,.75*r(.6,.95,l)*r(-.3,.7,c)),o(10463472,.55*r(.06,.02,Math.abs(l-.74))*r(.1,.5,Math.abs(s))*r(0,.3,c)),o(2781088,.5*r(.55,.95,l)*r(0,-.7,c))),t.set([n.r*255,n.g*255,n.b*255,255],(i*128+a)*4)}let s=new wr(t,128,128);return s.colorSpace=A,s.magFilter=s.minFilter=a,s.needsUpdate=!0,s}var mh=15775082,hh=[`light`,`strong`];function gh(e,t,n=!1){return Xm(n?.3:1,()=>yh(e,t))}var _h;function vh(){return{shell:new no({matcap:ph(`pearl`),vertexColors:!0,side:2}),glass:new no({matcap:ph(`visor`),side:2}),lit:new lr({vertexColors:!0,side:2,toneMapped:!1})}}function yh(e,t){let{shell:n,glass:r,lit:i}=_h??=vh(),a=(e,n,r)=>new Nr(e,n,t*r),o=Object.fromEntries(hh.map(e=>{let t=nh(e),o=oh(e);return[e,{body:a(t.solid,n,1),lines:a(t.glow,i,1),head:a(o.solid,n,1),visor:a(o.visor,r,1),gem:a(o.glow,i,1)}]})),s=sh(),c=a(s.solid,n,2),l=a(s.glow,i,2),u=a(ch(),n,2),d=a(lh(),n,2),f=a(uh(new pi(1,1,1,16)),n,9),p=a(uh(new Ra(.5,14,10)),n,20),m=a(uh(new rd(1,1,1,3,.2)),n,5),h=a(uh(new za(.5,.055,8,28)),n,3),g=a(uh(new za(.5,.07,6,24)),i,4),_=a(uh(new La(.485,.5,48)),i,1),v={arc:a(dh(),i,10),blade:a(fh(),i,2),disc:a(uh(new fi(.5,18)),i,3)},y=a(new fi(.5,24),new lr({color:463644,transparent:!0,opacity:.3,depthWrite:!1}),1),b=[...hh.flatMap(e=>Object.values(o[e])),c,l,u,d,f,p,m,h,g,_,...Object.values(v),y];for(let t of b)t.count=0,t.frustumCulled=!1,t.instanceMatrix.setUsage(I),e.add(t);let x=new Dt,S=new X,C=new et,w=new et,T=new et,E=new et,D=new et,O=new q(1,1,1),k=new Me,A=new ut(0,0,0,`YXZ`),j=new q;function M(e,t,n){e.setMatrixAt(e.count,T.multiplyMatrices(t,x.matrix)),e!==y&&e.setColorAt(e.count,S.setHex(n)),e.count++}function N(e,t,n,r,i,a,o,s,c=Rm,l=0,u=0,d=0){x.position.set(n,r,i),x.rotation.set(l,u,d,`YXZ`),x.scale.set(a,o,s),x.updateMatrix(),M(e,t,c)}let P=new q(0,1,0),F=new q,L=new q,R=new q;function ee(e,t,n,r,i,a,o=Rm,s=!1){R.subVectors(r,n);let c=R.length();x.quaternion.setFromUnitVectors(P,R.normalize()),x.scale.set(i,a??c,i),s?x.position.addVectors(n,r).multiplyScalar(.5):x.position.copy(n),x.updateMatrix(),M(e,t,o)}let z=new q,B=new q,te=new q,ne=new q;function re(e,t,n){if(e===`support`){let e=n===`light`?.3:.272;for(let t of[-1,1])N(p,w,t*(e+.014),-.03,.012,.05,.085,.085,Bm);ee(f,w,F.set(e+.012,-.06,.04),L.set(e*.52,-.15,.2),.0055,void 0,Bm,!0),N(p,w,e*.5,-.152,.205,.034,.024,.024,Vm);return}if(e===`management`){for(let e of[-1,1])N(p,C,e*.032,.772,.066,.062,.042,.026,mh,0,0,e*.35);N(p,C,0,.772,.074,.024,.026,.026,zm);return}if(t.busy&&t.seated)return;let r=ne.x,i=ne.y,a=ne.z,o=n===`light`?.2:.185,s=(e,t,n=.17)=>{N(f,w,0,o-.005,-.01,n,.05,n,e),N(p,w,0,o+.02,-.01,n*2,.09,n*2,e),N(f,w,0,o-.025,.05,n*1.02,.012,n*1.25,t)};if(e===`police`){N(f,w,0,o,-.01,.165,.06,.165,1252143),N(f,w,0,o+.045,-.01,.215,.045,.215,2045286),N(p,w,0,o+.065,-.01,.43,.05,.43,2045286),N(f,w,0,o-.02,.055,.16,.012,.19,724243),N(p,w,0,o+.03,.18,.05,.06,.03,mh);let e=Math.sin(t.time*9)>0,r=Wm(n);N(g,C,r+.02,.785,0,.085,.085,.5,e?16722474:5902352,-Math.PI/2),N(g,C,-r-.02,.785,0,.085,.085,.5,e?1056858:2780159,-Math.PI/2),N(m,C,-.085,.66,.135,.055,.065,.02,mh);return}if(e===`traffic`){s(13230111,1910592);let e=.5*Math.sin(t.time*4);ee(f,C,F.set(r,i,a+.02),L.set(r+.2*Math.sin(e),i+.34,a+.08),.017,void 0,16734762,!0);for(let[e,t]of[[.5,.31],[.6,.36]])N(h,C,0,e,0,t,t*.86,.5,13230111,Math.PI/2);return}if(e===`cleaner`){s(15229979,2303534);let e=.12*Math.sin(t.time*4.5);ee(f,C,F.set(r-.03,i+.38,a-.06),L.set(r-.1+e,-.03,a+.34),.013,void 0,12159564,!0),N(m,C,r-.1+e,-.06,a+.35,.32,.13,.08,3116887);return}if(e===`gardener`){N(f,w,0,o-.01,-.01,.31,.014,.31,14070380),N(p,w,0,o+.01,-.01,.36,.16,.36,14070380),N(f,C,r,i-.13,a+.04,.085,.17,.085,3116887),ee(f,C,F.set(r,i-.16,a+.1),L.set(r,i-.02,a+.3),.011,void 0,3116887,!0);return}if(e===`lifeguard`){s(13836843,16052714),N(p,C,r,i-.1,a+.03,.15,.6,.15,14891566,.2,0,.2),N(f,C,r,i-.1,a+.03,.077,.07,.077,16052714,.2,0,.2);return}if(e===`fire`){N(p,w,0,o-.02,-.01,.42,.26,.44,13116703),N(f,w,0,o-.03,-.03,.23,.016,.27,13116703),N(m,w,0,o+.03,.2,.06,.06,.02,mh);for(let[e,t]of[[.5,.31],[.6,.36]])N(h,C,0,e,0,t,t*.86,.5,15134522,Math.PI/2);return}if(e===`courier`){s(5981654,3812e3),N(m,C,0,.5,.4,.36,.28,.3,12094038),N(m,C,0,.5,.4,.364,.284,.05,5981654);return}if(e===`waiter`){N(f,C,r,i+.05,a+.05,.19,.012,.19,12896978),N(f,C,r-.05,i+.12,a+.05,.03,.13,.03,15901242),N(f,C,r+.07,i+.1,a+.02,.03,.1,.03,10475972);for(let e of[-1,1])N(p,C,e*.032,.772,.066,.062,.042,.026,1513759,0,0,e*.35);return}if(e===`guide`){s(1222064,16052714),ee(f,C,F.set(r,i-.1,a+.02),L.set(r,i+.6,a+.02),.008,void 0,12896978,!0),N(m,C,r+.14,i+.5,a+.02,.28,.18,.012,1222064);return}if(e===`sales`)N(m,C,r,i-.1,a,.1,.12,.05,mh),N(h,C,r,i-.035,a,.06,.075,.06,Bm);else if(e===`social`)N(m,C,r,i+.02,a+.03,.12,.08,.05,zm),N(p,C,r,i+.02,a+.06,.055,.055,.03,Vm),N(p,C,r+.04,i+.062,a+.03,.02,.014,.02,mh);else if(e===`ads`)N(h,C,r,i+.03,a+.03,.13,.13,.13,mh),N(h,C,r,i+.03,a+.03,.07,.07,.1,Rm),N(p,C,r,i+.03,a+.03,.026,.026,.026,Vm);else if(e===`automation`){let e=t.time*.5;N(h,C,r,i+.05,a+.03,.085,.085,.16,mh);for(let t=0;t<6;t++)N(p,C,r+.053*Math.cos(e+t*Math.PI/3),i+.05+.053*Math.sin(e+t*Math.PI/3),a+.03,.022,.022,.022,mh)}else e===`tools`&&(ee(f,C,F.set(r,i-.06,a+.02),L.set(r-.02,i+.13,a+.05),.006,void 0,zm,!0),N(p,C,r-.02,i+.14,a+.05,.034,.034,.034,Vm))}return{begin(){for(let e of b)e.count=0},robot(e,t){let n=t.model??hh[e%2],r=o[n],i=t.time+e*1.7,a=t.mood===`resting`,s=t.seated?.86:1.13,m=t.y+(t.seated?.44:.17)+(a?.01:.022)*Math.sin(i*(a?1.1:1.9));A.set(t.pace*.2+(t.busy&&t.seated?.05:0),t.heading,(t.turn??0)*-.24+.014*Math.sin(i*1.3),`YXZ`),C.compose(j.set(t.x,m,t.z),k.setFromEuler(A),O.setScalar(s));let h=t.talk*Math.sin(t.time*6+e),b={happy:.02,focus:.12,curious:.02,surprised:-.1,proud:-.09,worried:.1,resting:.17}[t.mood],S=t.mood===`curious`?.16*Math.sin(i*.7):t.mood===`worried`?-.07:t.mood===`happy`?-.05+.03*Math.sin(i*.9):.03*Math.sin(i*.9);A.set(b+h*.05-t.pace*.13,a||t.busy?0:.2*Math.sin(i*.43),S,`YXZ`);let F=n===`light`?.165:.15;E.compose(j.set(0,.858,0),k.setFromEuler(A),O.setScalar(1)),w.multiplyMatrices(C,E).multiply(T.makeTranslation(0,F,.012)),t.seated||(D.makeTranslation(t.x,t.y,t.z),N(y,D,0,.034,0,.42,.42,1,0,-Math.PI/2),N(_,D,0,.038,0,.6,.6,1,mh,-Math.PI/2)),N(r.body,C,0,0,0,1,1,1),N(r.lines,C,0,0,0,1,1,1),N(r.head,w,0,0,0,1,1,1),N(r.visor,w,0,0,0,1,1,1),N(r.gem,w,0,0,0,1,1,1);for(let r of Im(t.mood,n,t.time,e,t.talk)){let e=ah(n,r.x,r.y),t=(ah(n,r.x+.02,r.y)-ah(n,r.x-.02,r.y))/.04;N(v[r.shape],w,r.x,r.y,e+.006,r.w,r.h,1,Vm,0,-Math.atan(t),r.tilt)}let I=Wm(n),V=Gm(n),H=Km(n);for(let e of[-1,1]){let r=t.busy&&t.seated,o=t.mood===`proud`&&!t.pace,s=t.mood===`surprised`&&e<0,m=Math.sin(i*(r?9:1.6)+e*1.4),h=t.mood===`happy`&&!t.pace&&!t.seated&&e<0;z.set(e*(I+.012),.69,0),r?te.set(e*.15,.5+.012*m,.43):o?te.set(e*(I+.17),.93+.03*m,.1):s?te.set(e*(I+.2)+.05*Math.sin(t.time*9),.92,.12):a?te.set(e*.1,.42,.25):h?te.set(e*(I+.24),.72+.014*m,.18):te.set(e*(I+.14),.42+.012*m+t.talk*(.14+.08*Math.sin(t.time*5+e*1.2)),.12-t.pace*.2+t.talk*.12),B.addVectors(z,te).multiplyScalar(.5),B.x+=e*(a||r?.1:.045),B.y-=o||s||h?.12:.035,B.z-=r||a?.03:.075,x.position.set(e*(I+.018),.705,0),x.rotation.set(0,0,-e*.42),x.scale.set(V,V*.92,V*1.05),x.updateMatrix(),M(d,C,Rm),ee(f,C,z,B,H,void 0,n===`light`?Bm:zm,!0),N(p,C,B.x,B.y,B.z,H*2.9,H*2.9,H*2.9,zm);let _=n===`light`?.86:1.12;ee(c,C,B,te,_,void 0),ee(l,C,B,te,_,void 0),R.subVectors(te,B).normalize(),x.position.copy(B).addScaledVector(R,.012),x.quaternion.setFromUnitVectors(j.set(0,0,1),R),x.scale.set(H*3.1,H*3.1,H*3.1),x.updateMatrix(),M(g,C,Vm),ne.copy(te).addScaledVector(R,.02),L.copy(R),r?L.set(-e*.1,-.18,1).normalize():(h||s||o)&&L.set(e*.35,1,.2).normalize(),x.position.copy(te),x.quaternion.setFromUnitVectors(P,L);let v=n===`light`?1.12:1.3;x.scale.set(e<0?v:-v,v,v),x.updateMatrix(),M(u,C,Rm),ne.addScaledVector(L,.05)}re(t.sector,t,n)},end(){for(let t of b)t.count>t.instanceMatrix.count&&(e.userData.crowded=!0,t.count=t.instanceMatrix.count),t.visible=t.count>0,t.count&&(t.instanceMatrix.needsUpdate=!0,t.instanceColor&&(t.instanceColor.needsUpdate=!0))}}}var bh=[`pelvis`,`spine1`,`spine2`,`spine3`,`neck`,`head`,`clavicleL`,`armL`,`forearmL`,`handL`,`thighL`,`calfL`,`footL`,`ballL`,`clavicleR`,`armR`,`forearmR`,`handR`,`thighR`,`calfR`,`footR`,`ballR`],xh=[-1,0,1,2,3,4,3,6,7,8,0,10,11,12,3,14,15,16,0,18,19,20],Sh=Math.PI*2,Ch=()=>new q,wh=()=>new Me,Th=bh.map(wh),Eh=bh.map(Ch),Dh=new ut,Oh=wh(),kh=wh(),Ah=Ch(),jh=Ch(),Mh=Ch(),Nh=Ch(),Ph=Ch(),Fh=Ch(),Ih=Ch(),Lh=new q(1,1,1),Rh=new et;function zh(e,t,n){let r=e.joints,i=(e,t=0,n=0)=>Oh.setFromEuler(Dh.set(e,t,n,`YXZ`)),a=(e,t)=>{let n=xh[e];Eh[e].subVectors(r[e],r[n]).applyQuaternion(Th[n]).add(Eh[n]),Th[e].copy(Th[n]),t&&Th[e].premultiply(t)},o=(e,t,n,i=0)=>{Ah.subVectors(t,r[e]).normalize(),jh.subVectors(n,Eh[e]).normalize(),Th[e].setFromUnitVectors(Ah,jh),i&&Th[e].premultiply(kh.setFromAxisAngle(jh,i))},s=(e,t,n,i=0)=>{let a=r[e].distanceTo(r[e+1]),s=r[e+1].distanceTo(r[e+2]);Nh.subVectors(t,Eh[e]);let c=Math.min(Nh.length(),(a+s)*.999);Nh.normalize(),t.copy(Eh[e]).addScaledVector(Nh,c);let l=(a*a-s*s+c*c)/(2*c),u=Math.sqrt(Math.max(0,a*a-l*l));Ph.copy(n).addScaledVector(Nh,-n.dot(Nh)).normalize(),Mh.copy(Eh[e]).addScaledVector(Nh,l).addScaledVector(Ph,u),o(e,r[e+1],Mh,i*.5),Eh[e+1].copy(Mh),o(e+1,r[e+2],t,i),Eh[e+2].copy(t)},c=r[10].distanceTo(r[11])+r[11].distanceTo(r[12]),l=Math.min(1,c/.88),u=.31*l;!t.seated&&t.pace&&(t={...t,phase:t.phase/l});let d=Math.sin(t.phase*(t.seated?.6:.9)+t.id),f=t.seated?0:t.pace,p=t.seated?t.typing?.1:-.05:-.012+.012*f,m=(t.phase/Math.PI%1+1)%1,h=f*u*(1-2*m)*.86,g=r[10].x-r[12].x*(.55-.2*f),_=t.seated?(t.base??.6)+.1:r[12].y+Math.sqrt((c*(.9985-.0035*f))**2-h*h-g*g)+r[0].y-r[10].y;Eh[0].set(t.seated?0:.012*f*Math.cos(t.phase),_,t.seated?-.03:0),Th[0].copy(i(t.seated?-.08:0,-.1*f*Math.cos(t.phase),(t.seated?0:.035)*f*Math.sin(t.phase))),a(1,i(p+.008*d,.05*f*Math.cos(t.phase))),a(2,i(p*.6,.07*f*Math.cos(t.phase))),a(3,i(.012*d,.05*f*Math.cos(t.phase)));let v=t.look??(t.typing?.04*Math.sin(t.phase*.21):.22*Math.sin(t.phase*.17+t.id*2)*(1-.7*f));a(4,i(t.typing?.08:.02,v*.4)),a(5,i(t.nod*.25+(t.typing?.1:0)+t.talk*.07*Math.sin(t.phase*5),v*.6,t.talk*.05*Math.sin(t.phase*3)));for(let e of[1,-1]){let n=e>0?0:8,o=t.phase+(e>0?0:Math.PI);a(10+n);let c=r[12+n];if(t.seated)Fh.set(e*.115,c.y+(t.base?t.base-.6:0),.43+(t.typing?0:.05*Math.sin(t.id*3+e)));else{let e=(o/Sh%1+1)%1,t=Math.max(0,e*2-1);Fh.set(c.x*(.55-.2*f),c.y+.075*f*Math.sin(Math.PI*t)+.045*f*je.smoothstep(e,.34,.5)*(1-t),c.z+f*(e<.5?u-4*u*e:-u*Math.cos(Math.PI*t)))}s(10+n,Fh,Ih.set(e*.06,.1,1));let l=(o/Sh%1+1)%1,d=t.seated?0:f*(.55*je.smoothstep(l,.3,.55)*(1-je.smoothstep(l,.6,.9))-.3*je.smoothstep(l,.85,1)-.3*(1-je.smoothstep(l,0,.08)));Th[12+n].copy(i(d,e*.08)),a(13+n,i(-Math.max(0,d)*.8)),a(6+n,i(0,0,e*(t.typing?0:-.06))),a(7+n);let p=e*Math.cos(t.phase)*f,m=t.seated||!f?t.talk*(.6+.4*Math.sin(t.phase*7+e*1.3)):0,h=Eh[7+n],g=e<0?t.wave??0:0;t.typing?Fh.set(e*.15,.985+.008*Math.sin(t.phase*3+e)+(t.base?t.base-.6:0),.585+.012*Math.cos(t.phase*1.5+e)):t.seated?Fh.set(e*(.15+m*.08),_+.13+m*(e>0?.3:.2),.27+m*.1):Fh.set(h.x+e*(.055-.02*f+m*.05),h.y-.5+.05*Math.abs(p)+m*(e>0?.36:.26),h.z+.05-p*.27+m*.26);let v=!t.seated;if(v&&t.act===`sweep`){let n=.16*Math.sin(t.phase*1.6);e<0?Fh.set(-.06+n*.5,1.17,.3):Fh.set(.1+n,.93,.4)}else if(v&&t.act===`halt`){let n=je.smoothstep(Math.sin(t.phase*.28),-.3,.1);e<0?Fh.lerp(jh.set(h.x-.1,h.y+.25,h.z+.38),n):Fh.set(h.x+.4,h.y-.12+.14*Math.sin(t.phase*1.4),h.z+.22)}else v&&t.act===`carry`?Fh.set(e*.185,1.03,.36):v&&t.act===`tray`&&e>0?Fh.set(.27,1.2,.27):v&&t.act===`hold`&&e<0&&Fh.set(-.27,1.02,.27);g&&Fh.lerp(jh.set(h.x+e*(.2+.05*Math.sin(t.phase*9)),h.y+.32,h.z+.16),g),s(7+n,Fh,Ih.set(e*(t.seated?.55:.25),-.5,-1),e*(t.typing?-.75:t.seated?-.35:0)),Th[9+n].copy(Th[8+n]).premultiply(i(t.typing?-.12+.05*Math.sin(t.phase*6+e*2):t.seated&&!m?.25:.05))}for(let e=0;e<bh.length;e++)n[e].compose(Eh[e],Th[e],Lh),n[e].multiply(Rh.makeTranslation(-r[e].x,-r[e].y,-r[e].z));return n}var Bh=[`lia`,`mei`,`rita`,`dandara`],Vh=[`caio`,`davi`,`bruno`,`kenji`,`jorge`,`otto`],Hh=Vh.flatMap((e,t)=>Bh[t]?[Bh[t],e]:[e]),Uh=bh.length*3,Wh=(e,t)=>t===`female`?Bh[e%Bh.length]:t===`male`?Vh[e%Vh.length]:Hh[e%Hh.length],Gh=`/tower/people/`,Kh=`?v=2cb1036e45`,qh=e=>e().catch(()=>new Promise(e=>setTimeout(e,1500)).then(e)),Jh=async e=>{let t=await fetch(Gh+e+Kh);if(!t.ok)throw Error(`Arquivo de pessoa indisponível: `+e);return t},Yh,Xh=new Map;function Zh(e,t){let n=t?`far`:`near`,r=e+`.`+n,i=Xh.get(r);return i||(i=qh(async()=>{Yh??=Jh(`people.json`).then(e=>e.json()).catch(e=>{throw Yh=void 0,e});let i=(await Yh)[e],a=i[n],o=a.vertices,[s,c]=await Promise.all([Jh(r+`.bin`).then(e=>e.arrayBuffer()),new ko().loadAsync(Gh+e+(t?`.far`:``)+`.webp?v=2cb1036e45`)]);c.colorSpace=A,c.flipY=!1,c.anisotropy=t?1:4,c.needsUpdate=!0;let l=new Mn,u=0,d=(e,t,n)=>{let r=new e(s,u,o*t);return u+=r.byteLength,new vn(r,t,n)};l.setAttribute(`position`,d(Uint16Array,4,!0)),l.setAttribute(`uv`,d(Uint16Array,2,!0)),l.setAttribute(`normal`,d(Int8Array,4,!0)),l.setAttribute(`joint`,d(Uint8Array,4,!1)),l.setAttribute(`weight`,d(Uint8Array,4,!0)),l.setIndex(new vn(new Uint16Array(s,u,a.indices),1));let f=e=>bh.map((t,n)=>new q(e[n*3],e[n*3+1],e[n*3+2]));return{geometry:l,map:c,level:a,body:{joints:f(i.joints),tips:f(i.tips)}}}),i.catch(()=>Xh.delete(r)),Xh.set(r,i)),i}var Qh=class{room;gone;mesh;body;used=0;data;bonesMap;constructor(e,t,n,r,i,a){this.room=n,this.gone=a,this.data=new Float32Array(Uh*n*4),this.bonesMap=new wr(this.data,Uh,n,h,u),Zh(t,r).then(({geometry:n,map:r,body:a,level:o})=>{if(this.gone())return;let s=new Yo;s.setIndex(n.index);for(let e of Object.keys(n.attributes))s.setAttribute(e,n.attributes[e]);s.instanceCount=0;let c=new Za({map:r,roughness:.78,metalness:0,alphaTest:.45,transparent:!0,side:2}),l={crew:{value:this.bonesMap},low:{value:new q(...o.low)},size:{value:new q(...o.size)}};c.onBeforeCompile=e=>{Object.assign(e.uniforms,l),e.vertexShader=`uniform highp sampler2D crew;uniform vec3 low;uniform vec3 size;attribute vec4 joint;attribute vec4 weight;
mat4 boneOf(float j){int x=int(j)*3;vec4 a=texelFetch(crew,ivec2(x,gl_InstanceID),0),b=texelFetch(crew,ivec2(x+1,gl_InstanceID),0),c=texelFetch(crew,ivec2(x+2,gl_InstanceID),0);
return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.);}
`+e.vertexShader.replace(`#include <beginnormal_vertex>`,`mat4 person=boneOf(joint.x)*weight.x+boneOf(joint.y)*weight.y+boneOf(joint.z)*weight.z+boneOf(joint.w)*weight.w;
vec3 objectNormal=normalize(mat3(person)*normal.xyz);`).replace(`#include <begin_vertex>`,`vec3 transformed=(person*vec4(low+position.xyz*size,1.)).xyz;`),e.fragmentShader=e.fragmentShader.replace(`#include <opaque_fragment>`,`#include <opaque_fragment>
{float rim=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),1.6),tone=dot(diffuseColor.rgb,vec3(.3,.59,.11));
float line_=.9+.1*sin(gl_FragCoord.y*1.6);
gl_FragColor=vec4((mix(vec3(.02,.13,.3),vec3(.16,.62,.95),.18+.75*sqrt(tone))+vec3(.3,.85,1.)*rim*.9)*line_,.7+.25*rim);}`)},c.customProgramCacheKey=()=>`holo`,this.mesh=new xr(s,c),this.mesh.frustumCulled=!1,this.mesh.name=`pessoa-`+t,this.body=a,this.mesh.userData.release=()=>this.bonesMap.dispose(),e.add(this.mesh),i()}).catch(()=>{})}add(e){if(this.used>=this.room)throw Error(`Capacidade de personagens excedida.`);let t=this.used++*Uh*4;for(let{elements:n}of e)for(let e=0;e<3;e++)this.data[t++]=n[e],this.data[t++]=n[e+4],this.data[t++]=n[e+8],this.data[t++]=n[e+12]}end(){this.mesh&&(this.mesh.geometry.instanceCount=this.used,this.mesh.visible=this.used>0,this.used&&(this.bonesMap.needsUpdate=!0))}};function $h(e,t,n=!1){let r=new Map,i=bh.map(()=>new et),a=new et,o=new Me,s=new q(0,1,0),c=new Nr(new fi(.5,20),new lr({color:528158,transparent:!0,opacity:.34,depthWrite:!1}),t),l=(n,r)=>{let i=new Nr(n,new lr({color:r}),t*2);return i.count=0,i.frustumCulled=!1,e.add(i),i},u=n?void 0:l(new za(.098,.007,8,28,Math.PI),10481919),d=n?void 0:l(new pi(.031,.034,.022,18).rotateZ(Math.PI/2),10481919),f=n?void 0:l(new di(.0035,.085,3,6),10481919);c.count=0,c.frustumCulled=!1,e.add(c);let p=new Dt,m=new et,h=!1;c.addEventListener(`dispose`,()=>{h=!0});let g=(e,t,n,r,a=0,o=0,s=0)=>{p.position.set(t,n,r),p.rotation.set(a,o,s),p.scale.setScalar(1),p.updateMatrix(),e.setMatrixAt(e.count++,m.multiplyMatrices(i[5],p.matrix))};return{begin(){r.forEach(e=>{e.used=0});for(let e of[c,u,d,f])e&&(e.count=0)},person(l){let m=l.name,_=r.get(m);if(_||(_=new Qh(e,l.name,t,n,()=>{},()=>h),r.set(m,_)),_.body){zh(_.body,l,i),a.compose(p.position.set(l.x,l.y,l.z),o.setFromAxisAngle(s,l.heading),p.scale.setScalar(l.scale??1));for(let e of i)e.premultiply(a);if(_.add(i),l.seated||(p.position.set(l.x,l.y+.02,l.z),p.rotation.set(-Math.PI/2,0,0),p.scale.set(.62,.62,1),p.updateMatrix(),c.setMatrixAt(c.count++,p.matrix)),l.headset&&u&&d&&f){let e=_.body.joints[5],t=e.y+.085,n=e.z+.012;g(u,e.x,t,n);for(let r of[-1,1])g(d,e.x+r*.094,t-.006,n);g(f,e.x+.078,t-.042,n+.048,1.15,0,.32)}}},end(){r.forEach(e=>e.end());for(let e of[c,u,d,f])e&&(e.visible=e.count>0,e.count&&(e.instanceMatrix.needsUpdate=!0))}}}var eg=Math.PI*2;function tg(e,t,n=!1){let r=ng(e,t,n);return{begin:r.begin,end:r.end,person(e,t,i,a,o,s,c,l=!1,u=1,d=0,f,p=!1,m=0){f?r.human({name:Wh(e,f),x:i,y:a,z:o,heading:s,phase:c,seated:l,pace:l?0:u,nod:d,typing:l&&!p,talk:m,id:e,headset:!0}):r.robot(e,{x:i,y:a,z:o,heading:s,time:c/3,seated:l,pace:l?0:u,busy:l&&!p&&!n,mood:l&&!n&&!p?`focus`:`happy`,sector:``,talk:m})}}}function ng(e,t,n=!1){let r=new q(1e9,0,0),i=gh(e,t,!0),a=n?i:gh(e,t),o=new xr(new Ia(1e-5,1e-5),new lr({colorWrite:!1,depthWrite:!1}));o.frustumCulled=!1,o.onBeforeRender=(e,t,n)=>{o.worldToLocal(r.setFromMatrixPosition(n.matrixWorld))},e.add(o);let s=n?[i]:[i,a],c=typeof innerWidth<`u`&&Math.min(innerWidth,innerHeight)<600,l=c?130:190,u=c?9:14,d=Mm(e),f=e=>{let t=Math.hypot(e.x-r.x,e.y-r.y,e.z-r.z);return t>l&&r.x<1e8?void 0:n||t>u?i:a},p,m=0,h=0;return{begin(){let e=performance.now();h=je.clamp((e-m)/1e3,0,.4),m=e,d.begin();for(let e of s)e.begin();p?.begin()},robot(e,t){if(!t.seated&&!n){let n=d.step(e,t.x,t.y,t.z,t.heading,t.pace>.05,h);t={...t,x:n.x,z:n.z}}f(t)?.robot(e,t)},human(n){p||(p=$h(e,t),p.begin()),p.person(n)},end(){d.end();for(let e of s)e.end();p?.end()}}}function rg(e){let t=new Ti([[1,31.3],[2,32],[2,36],[2.15,41],[4,45],[9,46],[24,46],[25.4,44],[25.4,15],[26,10],[26.6,15],[26.6,45],[24,49.6],[9,49.6],[3,48.8],[1,45],[1,40],[1,35]].map(([t,n])=>new q(25+t*e,0,n)),!0);t.arcLengthDivisions=600;let n=t.getLength(),r=new q,i=new q;return{length:n,at(e){let a=e%n/n;t.getPointAt(a,r),t.getPointAt((a+.001)%1,i);let o=r.z>44.48||Math.abs(r.x-25)>7?.116:Math.min(.71,.23+.12*Math.floor((44.48-r.z)/.86));return{x:r.x,y:o,z:r.z,yaw:Math.atan2(i.x-r.x,i.z-r.z)}}}}function ig(e,t,n,r,i){if(!e)return;let a=t.x-e.x,o=t.z-e.z;if(a*a+o*o>16){r[i]=0;return}let s=Math.cos(n),c=Math.sin(n),l=Math.abs(a*c+o*s),u=a*s-o*c;(!r[i]||Math.abs(u)>1.05)&&(r[i]=u<0?-1:1);let d=r[i]*Math.max(0,1-u*r[i])*(1-je.smoothstep(l,1,3.7));t.x+=d*s,t.z-=d*c}function ag(e){let t=[rg(-1),rg(1)],n=tg(e,t.length*10),r=new Int8Array(t.length*10);return i=>{n.begin(),t.forEach((t,a)=>{for(let o=0;o<10;o++){let s=(o+.17+a*.51+o*7%5*.09)*t.length/10+i*1.12,c=t.at(s);ig(e.userData.pedestrian,c,c.yaw,r,o+a*10),n.person(o+a*10,(o+a)%2==0,c.x,c.y,c.z,c.yaw,s*eg/1.24)}}),n.end()}}function og(e){let t=tg(e,12),n=new Int8Array(12),r=new Ti([[-46,63.9],[12,63.9],[88,63.9],[90,64.6],[88,65.3],[12,65.3],[-46,65.3],[-48,64.6]].map(([e,t])=>new q(e,.145,t)),!0),i=r.getLength(),a=new q,o=new q;return s=>{t.begin();for(let c=0;c<12;c++){let l=s*1.16+i*(c+c%3*.17)/12,u=l/i%1;r.getPointAt(u,a),r.getTangentAt(u,o),ig(e.userData.pedestrian,a,Math.atan2(o.x,o.z),n,c),t.person(c,c%3==0,a.x,a.y,a.z,Math.atan2(o.x,o.z),eg*l/1.24)}t.end()}}function sg(e,t,n){if(!e.every(Number.isFinite)||!t.every(Number.isFinite)||!n(...t)||!n(...e))return[];let r=([e,t],[r,i])=>{let a=Math.ceil(Math.hypot(e-r,t-i)/.16);for(let o=1;o<=a;o++)if(!n(e+(r-e)*o/a,t+(i-t)*o/a))return!1;return!0};if(r(e,t))return[t];let i=(e,t)=>e*1024+t,a=new Set,o=[];for(let t of[Math.floor(e[0]),Math.ceil(e[0])])for(let n of[Math.floor(e[1]),Math.ceil(e[1])])!a.has(i(t,n))&&r(e,[t,n])&&(o.push({p:[t,n],prev:-1}),a.add(i(t,n)));for(let s=0;s<o.length&&s<1e5;s++){let[c,l]=o[s].p;if(Math.hypot(c-t[0],l-t[1])<=1.5&&r([c,l],t)){let n=[t];for(let e=s;e>=0;e=o[e].prev)n.push(o[e].p);let i=[],a=e;for(let e=n.length-1;e>=0;){let t=e;for(;t>0&&r(a,n[t-1]);)t--;a=n[t],i.push(a),e=t-1}return i}for(let[e,t]of[[1,0],[-1,0],[0,1],[0,-1]]){let r=c+e,u=l+t,d=i(r,u);a.has(d)||(a.add(d),n(r,u)&&n(c+e*.5,l+t*.5)&&o.push({p:[r,u],prev:s}))}}return[]}var cg={finance:[-17.25,-3.25],support:[-17.25,11.5],accounting:[8.75,-3.25],insights:[8.75,11.6],review:[-4.05,10.8],strategy:[-4.25,-4.45]};function lg(e,t=!1,n=!1){return e===`support`&&n?[-17.14,7.07]:e===`strategy`&&t?[1.65,-3.9]:cg[e]??cg.finance}function ug(e,t,n=!1){let r=Math.abs(e),i=Math.abs(t);if(!Number.isFinite(r+i)||r>18.85||i>11.85)return!1;if(i<2.26)return!(e<-12&&t<-.81||!n&&e>12&&(e<13.8&&t<-1.45||e>14.4&&e<18.4&&t<-.55||Math.abs(e-16.4)<.88&&t>-.2&&t<.95||e>14.8&&e<18&&t>1.3));if(Math.abs(r-6.55)<.35||Math.abs(i-2.6)<.37&&(r>8.5&&r<17.57||t<0&&r<6.6&&(n?r<1.4||r>1.93:r>.88)))return!1;if(r<6.55)return t>0?!(r<4.45&&t>4.27&&t<9.79)&&!(r>4.36&&t>10):n&&r<.34?!1:t>=-4.95;if(n&&e>0&&t>0)return!(r>7.6&&r<18.17&&t>4.8&&t<7.2);let a=t-(t<0?-7.5:e<0?7.25:7.35);return Math.abs(Math.abs(r-13)-4.92)<.6&&Math.abs(a)<1.81||Math.abs(e-(Math.sign(e)*13+5.4))<.66&&Math.abs(a+3)<.79||Math.abs(e-(Math.sign(e)*13-5.4))<.66&&Math.abs(a-2.93)<.79?!1:r<9.27||r>16.73||!(a>-3.35&&a<-1.02||a>.31&&a<2.66)}function dg(e,t,n,r=!1){let i=(e,t)=>ug(e/2,t/2,r),a=[e[0]*2,e[1]*2];if(t=Math.max(-18.6,Math.min(t,18.6)),n=Math.max(-11.6,Math.min(n,11.6)),!ug(t,n,r)){let e=1/0,r;for(let a=Math.round(t*2)-7;a<=t*2+7;a++)for(let o=Math.round(n*2)-7;o<=n*2+7;o++){let s=Math.hypot(a-t*2,o-n*2);s<e&&i(a,o)&&(e=s,r=[a,o])}if(!r)return[];[t,n]=[r[0]/2,r[1]/2]}return sg(a,[2*t,2*n],i).map(([e,t])=>[e/2,t/2])}var fg=(e,t,n,r,i=`stand`)=>({key:e,x:t,z:n,heading:r,pose:i}),pg=[15.4,16.4,17.4].map((e,t)=>fg(`sofa`+t,e,-1.27,0,`sofa`)).concat([15.3,16.4,17.5].map((e,t)=>fg(`puff`+t,e,1.75,Math.PI,`chair`))),mg=[fg(`west0`,-9,1.3,-1.2),fg(`west1`,-9,-1.2,-1.9),...[-3,-1.2].map((e,t)=>fg(`sea`+t,e,11.2,0)),fg(`hall0`,-3.4,1.4,.6)],hg=[fg(`coffee0`,12.5,-1.05,Math.PI),fg(`coffee1`,13.6,-1.02,Math.PI),fg(`hall2`,10,1.3,-1.2),...[1.2,3].map((e,t)=>fg(`sea`+(t+2),e,11.2,0)),fg(`hall1`,3.2,1.45,-.5),fg(`hall3`,5,-1.3,.4)],gg=[...mg,...hg];[...pg,...gg];var _g=[-1,1].flatMap(e=>[-2,-1,0,1,2].map(t=>fg(`meeting`+e+t,t*1.43,7+e*1.86,e>0?Math.PI:0,`chair`))),vg=[-1,1].flatMap(e=>[0,1,2,3].map(t=>fg(`reception`+e+t,-11.6+t*1.15,e*1.5,-Math.PI/2)));function yg(e){let t=2166136261;for(let n=0;n<e.length;n++)t=Math.imul(t^e.charCodeAt(n),16777619);return t=Math.imul(t^t>>>15,2246822507),(t^t>>>13)>>>0}var bg=75e3,xg=2e4;function Sg(e,t){let n=Math.floor(t/bg),r=new Map,i=new Set,a=e.filter(e=>e.mode===`idle`).map(e=>e.id).sort((e,t)=>yg(e+n)-yg(t+n)||(e<t?-1:1)),o=a.length<3?n%3==2?0:a.length:Math.min(16,a.length-Math.ceil(a.length/3)),s=_g.map((e,t)=>_g[(t*5+(t>>1))%10]),c=o>1&&n%2?[...s,...pg]:[...pg,...s];a.slice(0,o).forEach((e,t)=>r.set(e,c[t]));let l=(e,n)=>{let a=Math.floor((t+yg(e)%xg)/xg),o=a%2?hg:n,s=[...o,...gg,...vg];for(let t=0,n=yg(e+`:`+a)%o.length;t<s.length;t++){let a=t<o.length?o[(n+t)%o.length]:s[t];if(!i.has(a.key)){i.add(a.key),r.set(e,a);return}}};return a.slice(o).sort().forEach(e=>l(e,mg)),e.filter(e=>e.mode===`setup`).map(e=>e.id).sort().forEach(e=>l(e,vg)),r}function Cg(e,t){if(ug(e,t))return[e,t];let n=[e,t],r=1/0;for(let i=Math.round(e*2)-6;i<=e*2+6;i++)for(let a=Math.round(t*2)-6;a<=t*2+6;a++){let o=Math.hypot(i/2-e,a/2-t);o<r&&ug(i/2,a/2)&&(r=o,n=[i/2,a/2])}return n}function wg(e,t,n,r=!1){let[i,a]=n?[e,t]:Cg(e,t+(t<0?1.5:-1.5)),o=[i,a],s=1/0;for(let e=0;e<24;e++)for(let t of[2.7,2.2,3.2]){let n=e*Math.PI/12,c=i+Math.sin(n)*t,l=a+Math.cos(n)*t;if(!ug(c,l,r))continue;let u=0;for(let e=1;e<6;e++)ug(i+(c-i)*e/6,a+(l-a)*e/6,r)||u++;let d=u*3+Math.abs(l)*.4+Math.abs(t-2.7);d<s&&(s=d,o=[c,l])}return{x:i,z:a,eye:o,heading:Math.atan2(o[0]-i,o[1]-a)}}var Tg=1.25;function Eg(e){return{spot:e,x:e.x,z:e.z,heading:e.heading,path:[],walked:0}}function Dg(e,t){if(e.spot.key===t.key)return;e.spot=t;let n=Cg(e.x,e.z),r=dg(n,...Cg(t.x,t.z));e.path=r.length?[n,...r,[t.x,t.z]]:[],r.length||Object.assign(e,Eg(t))}var Og=(e,t)=>Math.atan2(Math.sin(t-e),Math.cos(t-e));function kg(e,t){let n=Tg*t;for(;e.path.length&&n>0;){let[r,i]=e.path[0],a=r-e.x,o=i-e.z,s=Math.hypot(a,o);if(s<1e-4){e.path.shift();continue}let c=Math.min(s,n);e.x+=a/s*c,e.z+=o/s*c,e.walked+=c,n-=c,e.heading+=Og(e.heading,Math.atan2(a,o))*Math.min(1,t*7),c===s&&e.path.shift()}e.path.length||(e.heading+=Og(e.heading,e.spot.heading)*Math.min(1,t*6))}var Ag=new q,jg=new q,Mg=new q;function Ng(e,t,n,r){Ag.set(t,.15,n),jg.set(t,r?1.72:1.4,n);let i=e.distanceSqToSegment(Ag,jg,Mg),a=Mg.sub(e.origin).dot(e.direction);return i<.13&&a>.5&&a<16?a:void 0}var Pg=[[-13,7.25],[13,-7.5],[-13,-7.5],[13,7.35]];function Fg(e){let t=new Map;for(let n of e){if(n.sector===`management`&&!t.has(24)){t.set(24,n);continue}let e=n.sector===`support`?0:n.sector===`social`||n.sector===`sales`?1:n.sector===`ads`?2:3;for(let r=0;r<24;r++){let i=(e*6+r)%24;if(!t.has(i)){t.set(i,n);break}}}return Array.from(t,([e,t])=>{let[n,r]=e===24?[0,-8.35]:[Pg[Math.floor(e/6)][0]+(Math.floor(e%6/2)-1)*2.7,Pg[Math.floor(e/6)][1]+(e%2==0?-2.5:1.15)];return{m:t,x:n,z:r,pz:r+.88,heading:Math.PI}})}var Ig=e=>e.working?`working`:e.mode??(e.sector===`management`?`desk`:e.idle?`attention`:`idle`),Lg=e=>e.id??e.sector+`:`+e.name,Rg={working:`#34e3af`,idle:`#91afcc`,setup:`#ffcf7a`,attention:`#ff9f7a`,desk:`#91afcc`};function zg(e,t,n=!1,r={}){let i=new Ot;e.add(i);let a=``,o,s,c=[],l=0,u=0,d=``;function f(){i.traverse(e=>{e instanceof Nr&&e.dispose(),(e instanceof xr||e instanceof nr)&&(e instanceof xr&&e.geometry.dispose(),e.material.map?.dispose(),e.material.dispose())}),i.clear(),c=[],o=s=void 0}function p(e){let t=e.m.name+`|`+e.m.state+`|`+e.mode;t!==e.text&&(e.text=t,e.tag.material.map?.dispose(),e.tag.material.map=kd(512,104,t=>{t.fillStyle=`#0e1d32`,t.fillRect(0,0,512,104),t.fillStyle=Rg[e.mode],t.fillRect(0,0,9,104),t.textAlign=`center`,t.font=`600 38px Segoe UI, sans-serif`,t.fillStyle=`#f1f6ff`,t.fillText(e.m.name.slice(0,64),258,45,468),t.font=`30px Segoe UI, sans-serif`,t.fillStyle=e.mode===`idle`||e.mode===`desk`?`#c4d7e9`:Rg[e.mode],t.fillText(e.m.state,258,87,468)}),e.tag.material.needsUpdate=!0)}let m=e=>({key:`desk`+e.x+`/`+e.z,x:e.x,z:e.pz,heading:e.heading,pose:`desk`}),h=(e,t)=>Math.hypot(e.x-t.x,e.z-t.z);function g(e,t){let n=Sg(c.map(e=>({id:Lg(e.m),mode:e.mode})),e),i=c.filter(e=>e.body.path.length).length;for(let e of[...c].sort((e,t)=>(t.mode===`working`)-+(e.mode===`working`))){if(Lg(e.m)===d)continue;let a=n.get(Lg(e.m))??m(e.seat);if(a.key===e.body.spot.key)continue;if(!t){e.body=Eg(a);continue}if(e.mode!==`working`&&!e.body.path.length&&i>=Math.min(r.walkers??6,Math.max(2,Math.ceil(c.length/4))))continue;let o=c.filter(t=>t!==e),s=e.mode!==`working`;if(s&&o.some(e=>h(e.body.path.length?e.body.spot:e.body,a)<.95))continue;let l=o.some(t=>t.body.path.length>0&&(h(t.body.spot,a)<2.6||h(t.body,e.body)<2.2||h(t.body.spot,e.body)<1.8));s&&!e.body.path.length&&l&&e.held++<8||(e.held=0,e.body.path.length||i++,Dg(e.body,a))}}function _(e){let l=e.slice(0,25),d=l.map(e=>Lg(e)+e.sector+e.human+e.officeAvatar).join(`|`);if(d!==a){let e=new Map(c.map(e=>[Lg(e.m),e.body]));a=d,f();let r=Fg(l);if(!r.length)return;let h=r.filter(e=>e.m.human).length;o=h?tg(i,h):void 0,s=r.length>h?gh(i,r.length-h):void 0,c=r.map((r,a)=>{let o=new nr(new Hn);o.scale.set(2.44,.5,1),o.visible=n||!t,o.renderOrder=10,o.material.depthTest=n||!t,o.userData.seatLabel=!!t,i.add(o);let s=r.m,c=t?.(r.x,r.z,s,a);return c&&i.add(c.screen),{m:s,mode:Ig(s),seat:r,body:e.get(Lg(s))??Eg(m(r)),tag:o,text:``,draw:c?.draw??(()=>{}),index:a,finished:-1e9,greeted:-1e9,last:0,wait:0,blocked:!1,held:0}}),c.forEach(p),g(Date.now(),e.size>0),u=performance.now();return}let h=new Map(l.map(e=>[Lg(e),e]));for(let e of c){Object.assign(e.m,{mode:void 0,idle:void 0},h.get(Lg(e.m)));let t=e.mode;e.mode=Ig(e.m),t===`working`&&e.mode===`idle`&&(e.finished=performance.now()),p(e)}g(Date.now(),!r.still?.())}let v={x:0,z:0},y=Mm(i,1.3,ug);function b(e){if(!o&&!s)return;let t=performance.now(),n=Math.min(.12,Math.max(0,(t-l)/1e3)),i=!!r.still?.();l=t,t-u>2500&&(u=t,g(Date.now(),!i));let a=r.viewer?.position,d=x;o?.begin(),s?.begin(),y.begin();let f=Date.now()/5e3,p=Math.floor(f),m=Math.sin(Math.PI*(f-p)),h=e=>{let t=c.filter(t=>!t.body.path.length&&t.body.spot.key.startsWith(e)).map(e=>Lg(e.m)).sort();return t.length>1?t[p%t.length]:``},_=[h(`meeting`),h(`sofa`),h(`puff`)];c.forEach((r,c)=>{let l=r.body,u=l.path.length>0;r.wait<0?r.wait=Math.min(0,r.wait+n):r.blocked&&u&&!i?r.wait=r.wait>2.5?-4:r.wait+n:r.wait=0;let p=r.blocked&&r.wait>0;!p&&(u||Math.abs(l.heading-l.spot.heading)>.001)&&kg(l,i?60:n);let h=!u&&l.spot.pose!==`stand`,g=h&&l.spot.pose===`desk`,b=r.mode===`working`;if(v.x=l.x,v.z=l.z,h)r.blocked=!1;else{let e=y.step(c,l.x,0,l.z,l.heading,u&&!i,n);v.x=e.x,v.z=e.z,r.blocked=e.blocked}u&&a&&ig(a,v,l.heading,d,c);let x=u?l.walked*Math.PI*2/1.24:e*(g&&b?4:r.mode===`attention`?0:.55)+c*1.82,S=h&&!g&&_.includes(Lg(r.m))?m:0;if(r.m.human)o.person(c,!1,v.x,l.spot.pose===`sofa`&&h?.1:0,v.z,l.heading,x,h,+!!u,b||u?0:.1*Math.sin(x),r.m.officeAvatar??`neutral`,h&&!(g&&b),S);else{let a=Math.atan2(Math.sin(l.heading-r.last),Math.cos(l.heading-r.last));r.last=l.heading;let o=Lm({mode:r.mode,moving:u,seated:h,finished:t-r.finished<2e4,greeting:t-r.greeted<2200,talk:S,turn:Math.floor(f/4)+c});s.robot(c,{x:v.x,y:l.spot.pose===`sofa`&&h?.08:0,z:v.z,heading:l.heading,time:e,seated:h,pace:u&&!i&&!p?1:0,busy:b,mood:o,sector:r.m.sector,talk:S,turn:n?je.clamp(a/n/3,-1,1):0})}r.tag.position.set(v.x,h?1.93:2.24,v.z),r.draw(e)}),o?.end(),s?.end(),y.end()}let x=new Int8Array(32);return new q,{set:_,tick:b,receive(e){d=``;let t=c.find(t=>Lg(t.m)===e);if(!t)return;let n=t.mode===`working`,r=wg(t.seat.x,n?t.seat.pz:t.seat.z,n);return t.body=Eg(n?m(t.seat):{key:`host`,x:r.x,z:r.z,heading:r.heading,pose:`stand`}),d=Lg(t.m),t.greeted=performance.now(),r},pick(e){let t,n=1/0;for(let r of c){let i=Ng(e,r.body.x,r.body.z,!!r.body.path.length||r.body.spot.pose===`stand`);i!==void 0&&i<n&&(n=i,t=r.m)}return t},dispose(){f(),a=``,e.remove(i)}}}function Bg(e,t,n){let r=document.createElement(`div`);r.style.cssText=`position:absolute;inset:0;pointer-events:none;overflow:hidden;color:white;isolation:isolate;font:600 12px system-ui`;let i=document.createElement(`canvas`),a=document.createElement(`button`);i.tabIndex=0,i.setAttribute(`role`,`button`),i.setAttribute(`aria-label`,`Ampliar mapa. Clique em um ponto para ir até lá.`),i.style.cssText=`position:absolute;left:12px;border:2px solid #fffe;border-radius:12px;box-shadow:0 2px 10px #020e2455;pointer-events:auto;cursor:crosshair;box-sizing:content-box;touch-action:manipulation`,a.type=`button`,a.setAttribute(`aria-label`,`Avançar`),a.title=`Avançar`,a.style.cssText=`position:absolute;left:50%;transform:translate(-50%,50%);background:transparent;border:none;padding:0;pointer-events:auto;cursor:pointer;filter:drop-shadow(0 2px 4px #05122655)`,a.innerHTML=`<svg viewBox="0 0 160 68" width="100%" height="100%" aria-hidden="true"><ellipse cx="80" cy="34" rx="78" ry="32" fill="#f2f7ff" fill-opacity=".44" stroke="#ffffffbc" stroke-width="2"/><path d="M18 49 80 9 142 49 80 31Z" fill="#0c1c35" fill-opacity=".86" stroke="white" stroke-width="2" stroke-linejoin="round"/></svg>`;let o=document.createElement(`div`);i.className=o.className=`scene-map`,o.style.cssText=`position:absolute;right:12px;display:grid;gap:4px;pointer-events:auto`;function s(e,t,n){let r=document.createElement(`button`);return r.type=`button`,r.title=e,r.setAttribute(`aria-label`,e),r.textContent=t,r.style.cssText=`background:#07162dda;color:white;cursor:pointer;width:34px;height:34px;line-height:1;padding:0;border:1px solid #ffffff47;border-radius:10px;font-size:21px;display:grid;place-items:center;box-shadow:0 2px 7px #0002`,r.onclick=n,o.append(r),r}let c=s(`Recentrar vista`,``,n.center);c.innerHTML=`<svg width="18" height="22" viewBox="0 0 18 22"><path fill="#ff7666" d="M9 0 15 11 9 9 3 11Z"/><path fill="white" d="M9 22 15 11 9 13 3 11Z"/></svg>`,s(`Aproximar`,`+`,()=>n.zoom(1.24)),s(`Afastar`,`−`,()=>n.zoom(1/1.24)),n.passive?(i.removeAttribute(`role`),i.tabIndex=-1,i.setAttribute(`aria-label`,`Mapa do passeio`),i.style.pointerEvents=`none`,r.append(i)):r.append(a,i,o);let l=i.getContext(`2d`),u=new q,d=0,f=0,p=0,m=0,h=0,g=!1,_=!1,v=!1,y=``,b=0,x=n.city,S=n.rooms??[`Tráfego`,`Admin.`,`Vendas`,`Atendimento`,`Reuniões`,`IA`];function C(){let e=t.position.x,s=t.position.z,c=r.clientWidth,u=r.clientHeight;if(c<=34||u<=(n.compact?124:79)){i.hidden=!0,h=0;return}i.hidden=!1;let _=c<580,v=n.compact?_?59:46:14;d=Math.min(c-34,g?Math.min(318,c*.78,(u-v-65)*1.53):_?84:Math.min(162,c*.16)),f=Math.round(d*.65),i.style.width=d+`px`,i.style.height=f+`px`,i.style.bottom=o.style.bottom=v+`px`,a.style.width=(_?88:Math.min(232,c*.159,u*.39))+`px`,a.style.bottom=v+Math.min(u*.097,85)+`px`,a.style.visibility=g&&c<730?`hidden`:`visible`,(i.width!==Math.round(d*2)||i.height!==f*2)&&(i.width=Math.round(d*2),i.height=f*2),l.setTransform(2,0,0,2,0,0),p=x?e:0,m=x?s:0,h=d/(x?g?220:94:42);let y=e=>d/2+(e-p)*h,C=e=>f/2+(e-m)*h;if(l.fillStyle=x?`#e8ede7`:`#13243c`,l.fillRect(0,0,d,f),x){l.beginPath();for(let e=-4;e<=d+4;e+=3)l.lineTo(e,C(x.avenue(p+(e-d/2)/h)+10));l.strokeStyle=`#fbce81`,l.lineWidth=h*10,l.stroke(),l.lineTo(d,f+300),l.lineTo(0,f+300),l.closePath(),l.fillStyle=`#8fcfe7`,l.fill(),l.lineWidth=h*3,l.strokeStyle=`#fff`,l.beginPath();for(let e=-4;e<=d+4;e+=3)l.lineTo(e,C(x.avenue(p+(e-d/2)/h)));l.stroke();for(let[e,t,n,r]of x.lots)l.fillStyle=`#b0c3ce`,l.fillRect(y(e-n/2),C(t-r/2),n*h,r*h);l.fillStyle=`#1c64c6`,l.fillRect(y(11),C(12),28*h,20*h),l.font=`bold 11px system-ui`,l.textAlign=`center`,l.fillStyle=`#13345b`;for(let[e,t,n]of x.labels??[])l.fillText(n,y(e),C(t),Math.max(19*h,42));l.fillText(`Tower`,y(25),C(40)),l.fillText(`Jumeirah Beach Road`,y(p+10),C(x.avenue(p)+4))}else{l.fillStyle=`#95b4d1`,l.fillRect(y(-19.5),C(-12.5),39*h,25*h),l.fillStyle=`#e6f2ff`,l.fillRect(y(-19),C(-1.65),38*h,3.3*h);for(let t=0;t<6;t++){let n=t%3*13-13,r=t<3?-7.4:7.4,i=Math.abs(e-n)<6.55&&Math.abs(s-r)<5.1;l.fillStyle=i?`#0963c2`:`#344e6c`,l.fillRect(y(n-6.05),C(r-4.62),12.1*h,9.24*h),d>125&&(l.fillStyle=`#fff`,l.font=`600 `+(g?11:8)+`px system-ui`,l.textAlign=`center`,l.fillText(S[t],y(n),C(r)+3,11.3*h))}}l.save(),l.translate(y(e),C(s)),l.rotate(b),l.beginPath(),l.moveTo(0,0),l.arc(0,0,d*.19,-2.13,-1.01),l.closePath(),l.fillStyle=`#00c7ff99`,l.fill(),l.beginPath(),l.arc(0,0,5,0,Math.PI*2),l.fillStyle=`#0074ff`,l.fill(),l.strokeStyle=`white`,l.lineWidth=2,l.stroke(),l.restore()}let w=()=>{g=_||v,i.setAttribute(`aria-expanded`,String(g)),y=``,C()};i.onpointerenter=e=>{e.pointerType===`mouse`&&(v=!0,w())},i.onpointerleave=()=>{v=!1,w()},i.onkeydown=e=>{(e.key===`Enter`||e.key===` `)&&(e.preventDefault(),e.stopPropagation(),_=!_,w())},i.onclick=e=>{if(!h||n.passive)return;if(!g){_=!0,w();return}let t=i.getBoundingClientRect();n.go(p+(e.clientX-t.left-2-d/2)/h,m+(e.clientY-t.top-2-f/2)/h),_=!1,v=!1,w()};let T=0,E=e=>{T=Math.atan((e*2-1)*t.aspect*Math.tan(t.fov*Math.PI/360)/t.zoom),a.style.left=100*e+`%`,a.querySelector(`path`).setAttribute(`transform`,`translate(80 34) scale(1 .54) rotate(`+T*180/Math.PI+`) scale(1 1.85) translate(-80 -34)`)};a.onpointerenter=()=>{a.style.filter=`drop-shadow(0 0 6px #dff4ff)`},a.onpointerleave=()=>{a.style.filter=`drop-shadow(0 2px 4px #05122655)`};let D=t=>{if(t.buttons){E(.5);return}if(t.pointerType!==`mouse`)return;let n=e.getBoundingClientRect(),r=(t.clientX-n.left)/n.width;E((t.clientY-n.top)/n.height>.52?je.clamp(r,.28,.8):.5)};e.addEventListener(`pointermove`,D);let O=()=>{g&&(_=!1,v=!1,w())};return e.addEventListener(`pointerdown`,O),a.onclick=()=>{let e=x?7:3.4;n.go(t.position.x+Math.sin(b+T)*e,t.position.z-Math.cos(b+T)*e),E(.5)},{container:r,update(e){if(r.hidden===e&&(r.hidden=!e),!e)return;t.getWorldDirection(u),b=Math.atan2(u.x,-u.z);let i=[t.position.x.toFixed(1),t.position.z.toFixed(1),b.toFixed(2),r.clientWidth,r.clientHeight,n.compact].join(`/`);i!==y&&(y=i,c.firstElementChild.style.transform=`rotate(`+-b*180/Math.PI+`deg)`,C())},dispose(){e.removeEventListener(`pointerdown`,O),e.removeEventListener(`pointermove`,D),r.remove()}}}var Vg=je.clamp,Hg=e=>Math.atan2(Math.sin(e),Math.cos(e));function Ug(e,t,n,r,i,a,o=!1,s){let c=new AbortController,l={signal:c.signal},u=new Map,d=new q,f=new q,p=new zn(new q(0,1,0),0),m=`finance`,h=!1,g=0,_=0,v=1,y=1,b=!1,x=0,S=0,C=null;t.rotation.order=`YXZ`;let w=()=>{t.rotation.set(_,g,0),t.getWorldDirection(f),h&&t.position.copy(d).addScaledVector(f,-v),t.zoom=y,t.updateProjectionMatrix(),t.updateMatrixWorld()};function T(e,n,i,a=!0){k.visible=!1;let o=t.position.clone(),s=g,c=_,l=performance.now(),u=Hg(n-s);C=n=>{let d=!a||r.matches?1:Vg((n-l)/540,0,1),f=d*d*(3-2*d);t.position.lerpVectors(o,e,f),t.rotation.set(c+(i-c)*f,s+u*f,0),t.updateMatrixWorld(),d===1&&(C=null,w())},g=n,_=i,C(l)}function E(n,r=!0){m=n;let a={finance:[-13,-7.5],support:[-13,7.25],accounting:[13,-7.5],insights:[13,7.35],review:[0,7.4],strategy:[0,-8.7],lounge:[16.4,0]},[s,c]=a[n]??a.finance;h=n===`ops`,y=1,e.dispatchEvent(new CustomEvent(`roomchange`,{detail:n})),d.set(s,1.38,c);let l=new q(-9,42,36);if(n===`arrival`)l.set(-15.6,1.72,0),d.set(7,1.56,0);else if(n===`sea`)l.set(0,1.78,11.18),d.set(0,1.25,18);else if(n===`lounge`&&!o)l.set(10.9,1.84,.9),d.set(16.4,1.05,-.2);else if(n===`reception`)l.set(-15.9,1.76,.1),d.set(-9.8,1.3,0);else if(n===`welcome`)l.set(-17.7,1.84,3.28),d.set(-12.5,1.68,9.65);else if(h)d.set(0,0,0),v=Math.max(48,33/t.aspect+20),l.setLength(v);else{let e=n===`support`&&i(),[t,r]=lg(n,o,e);l.set(t,1.84,r),e?d.set(-15.16,1.39,5.2):o&&n===`strategy`?d.set(3.25,1.45,-8.7):d.set(s-.38,1.62,c-.24)}let u=l.clone().sub(d);t.zoom=y,t.updateProjectionMatrix(),T(l,Math.atan2(u.x,u.z),-Math.atan2(u.y,Math.hypot(u.x,u.z)),r)}function D([e,t],n,r){h=!1,y=1,d.set(n,1.42,r),T(new q(e,1.66,t),Math.atan2(e-n,t-r),-Math.atan2(.24,Math.hypot(e-n,t-r)))}function O(n,i){let a=dg([t.position.x,t.position.z],n,i,o);if(!a.length){E(m,!1);return}h=!1,k.visible=!1;let s=performance.now(),c=t.position.clone();C=n=>{let[i,o]=a[0],l=Math.hypot(i-c.x,o-c.z),u=r.matches?1:Vg((n-s)/Vg(l*105,210,1e3),0,1),d=u*u*(3-2*u);if(t.position.lerpVectors(c,new q(i,1.74,o),d),t.updateMatrixWorld(),u===1&&(a.shift(),c=t.position.clone(),s=n,!a.length)){C=null;let t=Math.abs(o)<2.6?`corridor`:i<-6.55?o<0?`finance`:`support`:i>6.55?o<0?`accounting`:`insights`:o<0?`strategy`:`review`;t!==`corridor`&&(m=t),e.dispatchEvent(new CustomEvent(`roomchange`,{detail:t}))}}}let k=new xr(new La(.23,.29,32),new lr({color:16777215,transparent:!0,opacity:.9}));k.rotation.x=-Math.PI/2,k.visible=!1,n.scene.add(k);function A(n,r){let i=e.getBoundingClientRect(),a=new ps;a.setFromCamera(new K(2*(n-i.left)/i.width-1,1-2*(r-i.top)/i.height),t);let s=new q;if(k.visible=!1,!a.ray.intersectPlane(p,s)||Math.abs(s.x)>19||Math.abs(s.z)>12)return;let{x:c,z:l}=s;ug(c,l,o)&&(k.position.set(c,.09,l),k.visible=!0)}e.addEventListener(`pointerleave`,()=>{k.visible=!1},l);function j(n,r){let i=e.getBoundingClientRect(),a=new K(2*(n-i.left)/i.width-1,1-2*(r-i.top)/i.height),o=new ps;if(o.setFromCamera(a,t),!h&&s?.(o.ray))return;let c=new q;if(!o.ray.intersectPlane(p,c)||Math.abs(c.x)>21||Math.abs(c.z)>14){h||O(t.position.x-Math.sin(g)*3,t.position.z-Math.cos(g)*3);return}h?E(c.x<-6?c.z<0?`finance`:`support`:c.x>6?c.z<0?`accounting`:`insights`:c.z<0?`strategy`:`review`):O(c.x,c.z)}function M(e){h?v=Vg(v/e,7,95):y=Vg(y*e,.8,2.4),w()}function N(e,n){C&&!h&&!ug(t.position.x,t.position.z,o)&&E(m,!1),C&&=(g=t.rotation.y,_=t.rotation.x,null),g+=e*(h?-.006:.005)/y,_=Vg(_+n*(h?-.005:.004)/y,h?-1.48:-1.13,h?-.12:.86),w()}e.addEventListener(`pointerdown`,t=>{t.button===0&&(e.focus({preventScroll:!0}),e.setPointerCapture(t.pointerId),u.set(t.pointerId,new K(t.clientX,t.clientY)),x=t.clientX,S=t.clientY,b=u.size>1,e.style.cursor=`grabbing`)},l),e.addEventListener(`pointermove`,e=>{let t=u.get(e.pointerId);if(!t){e.pointerType===`mouse`&&!h&&A(e.clientX,e.clientY);return}if(!b&&Math.hypot(e.clientX-x,e.clientY-S)<5)return;k.visible=!1,b=!0;let n=[...u.values()].find(e=>e!==t);if(n){let r=t.distanceTo(n);t.set(e.clientX,e.clientY),r>2&&M(t.distanceTo(n)/r)}else N(e.clientX-t.x,e.clientY-t.y),t.set(e.clientX,e.clientY)},l);let P=t=>{u.delete(t.pointerId)&&(u.size||(e.style.cursor=`grab`),t.type===`pointerup`&&!b&&!u.size&&j(t.clientX,t.clientY))};for(let t of[`pointerup`,`lostpointercapture`,`pointercancel`])e.addEventListener(t,P,l);e.addEventListener(`wheel`,t=>{!a&&document.activeElement!==e||t.ctrlKey||(t.preventDefault(),M(Math.exp(-Vg(t.deltaY,-120,120)*.0018)))},{...l,passive:!1}),e.addEventListener(`keydown`,e=>{if(e.metaKey||e.altKey||e.ctrlKey)return;let n=e.key.toLowerCase();if(n===`home`)E(a?m:`welcome`);else if(n===`+`||n===`-`)M(n===`+`?1.13:1/1.13);else if(n===`arrowleft`||n===`arrowright`)N((n===`arrowleft`?1:-1)*(h?-1:1)*48,0);else if([`w`,`a`,`s`,`d`,`arrowup`,`arrowdown`].includes(n))if(h)E(`finance`);else{let e=g+({a:Math.PI/2,d:-Math.PI/2,s:Math.PI,arrowdown:Math.PI}[n]??0);O(t.position.x-3.5*Math.sin(e),t.position.z-3.5*Math.cos(e))}else return;e.preventDefault()},l);let F={go:O,zoom:M,center:()=>E(m),rooms:a,compact:!a},I=Bg(e,t,F);return{focus:E,meet:D,look:N,magnify:M,overlay:I.container,expanded:e=>{F.compact=!e},tick(e){C?.(e),I.update(!h&&t.position.y<4)},dispose(){I.dispose(),c.abort(),k.removeFromParent(),k.geometry.dispose(),k.material.dispose()}}}function Wg(e,t,n,r){let i=kd(192,100,()=>{});i.generateMipmaps=!1,i.minFilter=a;let o=i.image.getContext(`2d`),s=new xr(Xu(1.16,.585,Zu,Qu+.006),new lr({map:i,transparent:!0,depthWrite:!1,side:2}));s.position.set(e,0,t),s.renderOrder=4;let c=n.human?`#31e1b8`:n.sector===`ads`?`#62c9ff`:n.sector===`social`?`#db97ff`:`#78b4ff`,l=-1;function u(e){let t=Math.floor(e*(n.working?9:4)+r*.7);if(l!==t){l=t,o.clearRect(0,0,192,100),o.fillStyle=`rgba(4,24,52,.62)`,o.fillRect(0,0,192,100),o.fillStyle=`rgba(40,150,210,.42)`,o.fillRect(0,0,192,14),o.fillRect(0,14,29,86),o.fillStyle=c,o.fillRect(6,5,15,4),o.fillRect(7,22,15,9),o.fillStyle=`#588ab3`;for(let e=0;e<4;e++)o.fillRect(8,41+e*15,13,4);if(n.human)for(let e=0;e<5;e++){let n=(e+Math.floor(t/5))%5;o.fillStyle=n%2?c:`#b4d4ff`,o.fillRect(n%2?111:38,99-e*19-t%5*3,54+n*4,12)}else if(n.sector===`ads`||n.sector===`sales`||n.sector===`management`){o.strokeStyle=c,o.lineWidth=3,o.beginPath();for(let e=0;e<13;e++){let n=18+Math.sin(e*.97+t*.24)*11+e*2.6;o.fillStyle=`#2652ac`,o.fillRect(36+e*12,94-n,8,n),o.lineTo(40+e*12,78-n)}o.stroke()}else for(let e=0;e<8;e++){let n=(e+Math.floor(t/4))%8;o.fillStyle=n%3?c:`#ffc68a`,o.fillRect(38+n%3*9,20+e*10,18,4),o.fillStyle=`#9dc4ec`,o.fillRect(81,20+e*10,e===7?t%4*23:36+n*29%67,4)}i.needsUpdate=!0}}return{screen:s,draw:u}}function Gg(e){let t=kd(4096,1024,e=>{let t=Od(128),n=e.createLinearGradient(0,0,0,1024);for(let[e,t]of[[0,`#152b56`],[.32,`#526baa`],[.45,`#de8e95`],[.51,`#ffca8a`],[.61,`#384e78`],[1,`#0b1933`]])n.addColorStop(e,t);e.fillStyle=n,e.fillRect(0,0,4096,1024);for(let n=0;n<3;n++)for(let r=0;r<4096;){let i=12+Math.floor(t()*36),a=Math.floor(549+n*54-t()**3*195);e.fillStyle=[`#695779`,`#364569`,`#1d314f`][n],e.fillRect(r,a,i,790-a),e.fillStyle=`#8195b9`,e.fillRect(r,a,2,790-a);for(let n=a+5;n<767;n+=7)for(let a=r+4;a<r+i-3;a+=6)t()>.36||(e.fillStyle=t()>.57?`#ffce8d`:`#90c3eb`,e.fillRect(a,n,3,2));r+=i+2+t()*4}for(let t of[0,4096]){e.save(),e.translate(t,0),e.fillStyle=n,e.fillRect(-1080,0,2160,1024);let r=e.createRadialGradient(-310,478,12,-310,478,200);r.addColorStop(0,`#fff8ce`),r.addColorStop(.12,`#ffca84bb`),r.addColorStop(1,`#ff956600`),e.fillStyle=r,e.fillRect(-520,240,420,305),e.fillStyle=`#fff6d7`,e.beginPath(),e.arc(-310,478,19,0,Math.PI*2),e.fill();for(let t of[-1,1]){e.save(),e.scale(t,1);for(let t=0;t<3;t++){e.fillStyle=[`#b47d88`,`#785e80`,`#354866`][t],e.beginPath(),e.moveTo(1080,548);for(let n=330+t*130;n<=1082;n+=3){let r=(n-330-t*130)*.22;e.lineTo(n,520-r*(.7+.23*Math.cos(n*.024+t)+.09*Math.sin(n*.068)))}e.closePath(),e.fill()}e.restore()}let i=e.createLinearGradient(0,519,0,900);for(let[e,t]of[[0,`#78acc0`],[.16,`#447a9e`],[.55,`#145273`],[1,`#0e364e`]])i.addColorStop(e,t);e.fillStyle=i,e.fillRect(-1080,519,2160,505);let a=Od(54);for(let t=0;t<9700;t++){let t=a()*2160-1080,n=a()**2*360;e.fillStyle=Math.abs(t+310)<a()*(34+n*.52)?`#ffd599a8`:a()>.46?`#b7f4ff33`:`#0a335229`,e.fillRect(t,519+n,2+a()*18,.45+n*.004)}for(let[t,n,r]of[[-180,589,1],[410,547,.52],[170,645,1.55],[-577,561,.7]])e.save(),e.translate(t,n),e.scale(r,r),e.fillStyle=`#fef3df`,e.beginPath(),e.moveTo(0,-24),e.lineTo(-10,-4),e.lineTo(0,-4),e.fill(),e.fillRect(-12,-2,23,2),e.fillStyle=`#17314d`,e.fillRect(-9,0,17,2),e.restore();e.restore()}let r=e.createLinearGradient(0,730,0,790);r.addColorStop(0,`#10234200`),r.addColorStop(1,`#102342`),e.fillStyle=r,e.fillRect(0,630,4096,394)}),n=new xr(new pi(60,60,96,64,1,!0),new lr({side:1,map:t,fog:!1}));return e.add(n),e.background=new X(`#102342`),n}function Kg(e,t){let n=e.trim().slice(0,120)||`Meu escritório`,r=kd(1360,400,()=>{}),i=r.image.getContext(`2d`);function a(e){let t=i.createLinearGradient(0,0,1360,400);t.addColorStop(0,`#1b3659`),t.addColorStop(1,`#0b172a`),i.fillStyle=t,i.fillRect(0,0,1360,400),i.fillStyle=`#7dd3fc`,i.fillRect(0,392,1360,8);let a=680,o=1240;if(e){let t=Math.min(360/e.naturalWidth,220/e.naturalHeight),n=e.naturalWidth*t,r=e.naturalHeight*t;i.fillStyle=`#f8fafc`,i.beginPath(),i.roundRect(60,172-r/2,n+40,r+40,22),i.fill(),i.drawImage(e,80,192-r/2,n,r),o-=n+90,a+=(n+90)/2}i.textAlign=`center`,i.textBaseline=`middle`,i.fillStyle=`#f6faff`,i.font=`650 96px Segoe UI, sans-serif`;let s=n.split(/\s+/);if(i.measureText(n).width>o&&s.length>1){let e=1;for(;e+1<s.length&&s.slice(0,e).join(` `).length<n.length*.43;)e++;i.font=`650 76px Segoe UI, sans-serif`,i.fillText(s.slice(0,e).join(` `),a,135,o),i.fillText(s.slice(e).join(` `),a,218,o)}else i.fillText(n,a,173,o);i.fillStyle=`#a8dffa`,i.font=`500 34px Segoe UI, sans-serif`,i.fillText(`A D M I N I S T R A Ç Ã O`,a,305,o),r.needsUpdate=!0}if(a(),t){let e=new Image;e.onload=()=>a(e),r.addEventListener(`dispose`,()=>{e.onload=null}),e.src=t}return r}var qg=(e,t)=>typeof e==`string`?e.trim().slice(0,t):``;function Jg(e){let t=e?.sites;if(Array.isArray(t))return{version:Number(e.version)||1,sites:t.slice(0,60).flatMap(e=>{let t=e??{},n=qg(t.key,40),r=qg(t.name,60);if(!n||!r)return[];let i=Array.isArray(t.lot)&&t.lot.length===2&&t.lot.every(e=>Number.isFinite(e))?t.lot:null;return[{key:n,name:r,activity:qg(t.activity,60),color:/^#[0-9a-f]{6}$/i.test(qg(t.color,7))?qg(t.color,7):`#94defe`,lot:i}]})}}var Yg;function Xg(e=``){return Yg??=fetch(e+`/api/public/universe`,{signal:AbortSignal.timeout(6e3),credentials:`omit`}).then(async e=>e.ok?Jg(await e.json()):void 0).catch(()=>void 0).finally(()=>{setTimeout(()=>{Yg=void 0},6e4)})}var Zg=`modulepreload`,Qg=function(e){return`/`+e},$g={},e_=function(e,t,n){let r=Promise.resolve();if(t&&t.length>0){let e=document.getElementsByTagName(`link`),i=document.querySelector(`meta[property=csp-nonce]`),a=i?.nonce||i?.getAttribute(`nonce`);function o(e){return Promise.all(e.map(e=>Promise.resolve(e).then(e=>({status:`fulfilled`,value:e}),e=>({status:`rejected`,reason:e}))))}function s(e){return import.meta.resolve?import.meta.resolve(e):new URL(e,import.meta.url).href}r=o(t.map(t=>{if(t=Qg(t,n),t=s(t),t in $g)return;$g[t]=!0;let r=t.endsWith(`.css`);for(let n=e.length-1;n>=0;n--){let i=e[n];if(i.href===t&&(!r||i.rel===`stylesheet`))return}let i=document.createElement(`link`);if(i.rel=r?`stylesheet`:Zg,r||(i.as=`script`),i.crossOrigin=``,i.href=t,a&&i.setAttribute(`nonce`,a),document.head.appendChild(i),r)return new Promise((e,n)=>{i.addEventListener(`load`,e),i.addEventListener(`error`,()=>n(Error(`Unable to preload CSS for ${t}`)))})}))}function i(e){let t=new Event(`vite:preloadError`,{cancelable:!0});if(t.payload=e,window.dispatchEvent(t),!t.defaultPrevented)throw e}return r.then(t=>{for(let e of t||[])e.status===`rejected`&&i(e.reason);return e().catch(i)})},t_=class extends HTMLElement{close;update;present;visit;guide;choose;introduce;static get observedAttributes(){return[`roster`]}attributeChangedCallback(){this.update?.()}connectedCallback(){let t;try{t=new Fu({antialias:!0,powerPreference:`low-power`})}catch{this.dispatchEvent(new Event(`unavailable`));return}let n=e();t.shadowMap.enabled=!0;let r=t.domElement;r.style.cssText=`display:block;width:100%;height:100%;touch-action:none;cursor:grab;outline-offset:-4px`,r.tabIndex=0,r.setAttribute(`aria-label`,`Escritório 3D. Arraste para olhar, toque no chão para andar ou use as setas. Home retorna à posição inicial.`);let i=Kg(this.getAttribute(`brand`)||``,this.getAttribute(`logo`)),a=Dm(`ops`,!1,Number(this.getAttribute(`floor`))||0,i),o=Gg(a.scene),s=new K(-5,-5),c=[];r.addEventListener(`pointermove`,e=>{let t=r.getBoundingClientRect();s.set((e.clientX-t.left)/t.width*2-1,1-(e.clientY-t.top)/t.height*2)}),r.addEventListener(`pointerleave`,()=>s.set(-5,-5)),r.addEventListener(`roomchange`,e=>{this.setAttribute(`current-room`,e.detail),this.dispatchEvent(new CustomEvent(`roomchange`,{detail:e.detail})),s.set(-5,-5)});let l=new Uo(48,1,.06,180),u=matchMedia(`(prefers-reduced-motion: reduce)`),d=matchMedia(`(pointer: coarse)`).matches||(navigator.hardwareConcurrency||4)<=4,f=zg(a.scene,Wg,!1,{viewer:l,walkers:d?3:8,still:()=>u.matches}),p=[],m=Ug(r,l,a,u,()=>p.some(e=>e.human&&e.sector===`support`),void 0,!1,e=>{let t=f.pick(e);return t&&this.dispatchEvent(new CustomEvent(`memberselect`,{detail:t.id??t.name})),!!t}),h=!0,g=!0,_=0,v=0,y=()=>{if(!r.isConnected)return;let e=r.clientWidth,n=r.clientHeight;if(!e||!n)return;let i=Math.min(1.5,devicePixelRatio,Math.sqrt((S||w?d?64e4:13e5:d?9e5:14e5)/(e*n)));t.getPixelRatio()!==i&&t.setPixelRatio(i),(r.width!==Math.floor(e*i)||r.height!==Math.floor(n*i))&&t.setSize(e,n,!1),l.aspect=e/n,l.fov=je.clamp(108/l.aspect,46,78),l.updateProjectionMatrix(),h&&(h=!1,m.focus(`welcome`,!1)),document.hidden||P(performance.now())},b=new ResizeObserver(y),x=new IntersectionObserver(e=>{g=e[e.length-1].isIntersecting}),S,C=0,w,T=0,E=document.createElement(`div`),D=document.createElement(`button`);E.className=`scene-veil`,D.className=`scene-skip`,D.type=`button`,D.textContent=`Pular`,E.style.cssText=`position:absolute;inset:0;pointer-events:none;background:linear-gradient(#8dbce8,#d8eaf8);transition:opacity .7s`,D.style.cssText=`position:absolute;right:12px;top:64px;padding:6px 12px;border:1px solid #ffffff4d;border-radius:9px;background:#0a182bb3;color:#fff;font:600 13px system-ui;cursor:pointer`;let O=!1,k=e=>{O&&(O=!1,w?.dispose(),w=void 0,D.remove(),m.overlay.style.display=``,T=e?performance.now():0,y(),e?(E.style.transition=`opacity .7s`,requestAnimationFrame(()=>{E.style.opacity=`0`}),setTimeout(()=>E.remove(),900)):E.remove())},A=async()=>{let e=this.getAttribute(`intro`),t=`office-intro:`+e,n=Number(this.getAttribute(`floor`)),r=navigator.connection;if(!e||!(n>0)||u.matches||r?.saveData)return;try{if(sessionStorage.getItem(t))return}catch{return}O=!0,m.overlay.style.display=`none`,this.append(E,D),D.onclick=()=>k(!0);let i=setTimeout(()=>k(!0),6e3);try{let[{arrival:e},r]=await Promise.all([e_(()=>import(`./tower-city-visit-D7yPTC-K.js`),[]),Xg()]);if(!O)return;w=e(n,r),sessionStorage.setItem(t,`1`),y()}catch{k(!0)}finally{clearTimeout(i)}},j=()=>{k(!1),C++,S?.dispose(),S=void 0,m.overlay.style.display=``,r.isConnected&&(v=0)};this.present=e=>{e&&k(!1),!e&&r.parentElement!==this&&j();let t=e??this;n.attach(e),t.style.position=`relative`,m.expanded(!!e),r.parentElement!==t&&(t.append(r,m.overlay),h||y())},this.introduce=e=>{j();let t=f.receive(e);t&&m.meet(t.eye,t.x,t.z)},this.choose=e=>S?.choose(e),this.guide=()=>{S?S.guide():this.visit?.(`universe`).then(()=>S?.guide())},this.visit=async e=>{if(f.receive(),k(!1),e!==`universe`){let t=!S;j(),m.focus(e,t),t||y();return}let t=Number(this.getAttribute(`floor`)),i=r.parentElement;if(S||!Number.isSafeInteger(t)||t<1||!i||i===this)return;let a=++C,o=document.createElement(`span`);o.style.cssText=`position:absolute;left:16px;top:16px;padding:8px 16px;background:#132337;color:#fff;border-radius:10px`,o.role=`status`,o.textContent=`Abrindo cidade…`,i.append(o);try{let[{visitCity:e},o]=await Promise.all([e_(()=>import(`./tower-city-visit-D7yPTC-K.js`),[]),Xg()]);if(a!==C||i!==r.parentElement)return;S=e(i,t,this.getAttribute(`brand`)||`Meu escritório`,()=>{j(),m.focus(`arrival`,!1),y()},n,o,e=>this.dispatchEvent(new CustomEvent(`placeschange`,{detail:e}))),m.overlay.style.display=`none`,y()}catch{a===C&&(j(),m.focus(`welcome`,!1),this.dispatchEvent(new Event(`cityerror`)))}finally{o.remove()}},this.present(null),A(),this.update=()=>{p=JSON.parse(this.getAttribute(`roster`)||`[]`).slice(0,24),f.set(p),c=[],a.scene.traverse(e=>{e instanceof nr&&e.userData.seatLabel&&c.push(e)})},this.update(),b.observe(r),x.observe(r);let M=new q;function N(e){_=requestAnimationFrame(N),!(h||document.hidden||!g||e-v<(u.matches?90:33))&&P(e)}function P(e){if(v=e,S){S.draw(t,e);return}if(O){if(!w)return;let n=w.draw(t,e,r.clientWidth/Math.max(1,r.clientHeight));E.style.transition=n<.5?`opacity .7s`:`none`,E.style.opacity=String(n<.5?0:je.smoothstep(n,.93,1)),n===1&&k(!0);return}n.update(`office`);let i=u.matches?0:e/1e3;if(T){let t=Math.min(1,(e-T)/2200),n=je.clamp(108/l.aspect,46,78);l.fov=n+(112-n)*(1-t)**3,l.updateProjectionMatrix(),t===1&&(T=0)}m.tick(e),a.tick(i),f.tick(i),o.visible=l.position.y<8;let d,p=1/0;for(let e of c){if(e.visible=!1,!o.visible||s.x<-1)continue;M.copy(e.position),M.y-=.64,M.applyMatrix4(l.matrixWorldInverse);let t=-M.z;if(t<.5||t>14)continue;M.applyMatrix4(l.projectionMatrix);let n=2*t*Math.tan(l.fov*Math.PI/360)/l.zoom,i=(M.x-s.x)*l.aspect*n/2,a=(M.y-s.y)*n/2;if(Math.abs(i)<.43&&Math.abs(a)<.58&&t<p){d=e,p=t;let i=n*158/r.clientHeight;e.scale.set(i,i*.204,1)}}d&&(d.visible=!0),Nd(a.scene,l.position),t.render(a.scene,l)}let F=()=>this.dispatchEvent(new Event(`unavailable`));r.addEventListener(`webglcontextlost`,F),_=requestAnimationFrame(N),this.close=()=>{cancelAnimationFrame(_),b.disconnect(),x.disconnect(),r.removeEventListener(`webglcontextlost`,F),k(!1),n.dispose(),j(),m.dispose(),f.dispose(),a.dispose(),t.dispose(),t.forceContextLoss(),r.remove()}}disconnectedCallback(){this.close?.(),this.close=this.update=this.present=this.visit=this.guide=this.choose=this.introduce=void 0}};customElements.get(`tower-explore`)||customElements.define(`tower-explore`,t_);export{Go as $,It as A,je as B,fi as C,I as D,pi as E,Kr as F,Qa as G,xr as H,Rr as I,Fa as J,Za as K,Zr as L,jo as M,Tr as N,Aa as O,Nr as P,Ia as Q,Xr as R,Ti as S,mi as T,lr as U,et as V,$a as W,Uo as X,Gi as Y,zn as Z,Wu as _,og as a,Ra as at,vn as b,Ld as c,K as ct,Dd as d,ps as et,kd as f,rd as g,od as h,tg as i,Ki as it,Ot as j,Z as k,Rd as l,q as lt,id as m,sg as n,A as nt,ag as o,ko as ot,Od as p,Dt as q,ng as r,Ya as rt,_m as s,za as st,Bg as t,t as tt,jd as u,Iu as v,X as w,Mn as x,ui as y,a as z};