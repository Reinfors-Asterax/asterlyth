import{r as _,j as i}from"./index-0tpQryjw.js";import{u as I,G as D,L as H}from"./i18n-DuBi0tIJ.js";import{S as B}from"./shield-check-DwvkbZXB.js";import{c as M}from"./createLucideIcon-BsDQB_93.js";import{C as F}from"./chevron-down-C8640lJn.js";/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const W=M("CircleCheck",[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["path",{d:"m9 12 2 2 4-4",key:"dzmm74"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const V=M("CircleX",[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["path",{d:"m15 9-6 6",key:"1uzhvr"}],["path",{d:"m9 9 6 6",key:"z0biqf"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const q=M("Lock",[["rect",{width:"18",height:"11",x:"3",y:"11",rx:"2",ry:"2",key:"1w4ew1"}],["path",{d:"M7 11V7a5 5 0 0 1 10 0v4",key:"fwvmzm"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const X=M("TriangleAlert",[["path",{d:"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3",key:"wmoenq"}],["path",{d:"M12 9v4",key:"juzpu7"}],["path",{d:"M12 17h.01",key:"p32p05"}]]);(function(x,k){var v=k();typeof window<"u"&&(window.AstgatVerify=v),typeof module=="object"&&module.exports?module.exports=v:x.AstgatVerify=v})(typeof globalThis<"u"?globalThis:void 0,function(){async function x(r){const e=new TextEncoder().encode(String(r)),n=await crypto.subtle.digest("SHA-256",e);return Array.from(new Uint8Array(n)).map(o=>o.toString(16).padStart(2,"0")).join("")}async function k(r,e=4,n={isCancelled:!1}){const o=new TextEncoder;let l=0;const s=1e3,u=Math.floor(e/2),a=e%2===1;for(;!n.isCancelled;){for(let f=0;f<s;f++){const c=o.encode(`${r}:${l}`),m=await crypto.subtle.digest("SHA-256",c),d=new Uint8Array(m);let w=!0;for(let t=0;t<u;t++)if(d[t]!==0){w=!1;break}if(w&&a&&(d[u]&240)!==0&&(w=!1),w)return String(l);l++}await new Promise(f=>setTimeout(f,0))}return null}function v(r,e=4,n={isCancelled:!1}){var o;return typeof Worker<"u"&&typeof Blob<"u"&&typeof URL<"u"&&typeof((o=crypto==null?void 0:crypto.subtle)==null?void 0:o.digest)=="function"?new Promise(l=>{let s=!1,u="",a=null;const f=c=>{if(!s){s=!0;try{a==null||a.terminate()}catch{}if(u)try{URL.revokeObjectURL(u)}catch{}l(c)}};try{const c=`
            self.onmessage = async (e) => {
              const { challenge, difficulty } = e.data;
              const encoder = new TextEncoder();
              const fullBytes = Math.floor(difficulty / 2);
              const hasOddNibble = difficulty % 2 === 1;
              let counter = 0;
              while (true) {
                const data = encoder.encode(challenge + ':' + counter);
                const buf = await crypto.subtle.digest('SHA-256', data);
                const u8 = new Uint8Array(buf);
                let match = true;
                for (let b = 0; b < fullBytes; b++) {
                  if (u8[b] !== 0) { match = false; break; }
                }
                if (match && hasOddNibble && (u8[fullBytes] & 0xF0) !== 0) match = false;
                if (match) { self.postMessage({ solution: String(counter) }); return; }
                counter++;
              }
            };
          `;u=URL.createObjectURL(new Blob([c],{type:"application/javascript"})),a=new Worker(u),a.onmessage=m=>{var d;return f(((d=m.data)==null?void 0:d.solution)??null)},a.onerror=()=>{f(k(r,e,n))},a.postMessage({challenge:r,difficulty:e})}catch{f(k(r,e,n))}}):k(r,e,n)}function P(){try{const r=document.createElement("canvas").getContext("webgl"),e=r&&r.getExtension("WEBGL_debug_renderer_info");return!r||!e?"unknown_gpu":`${r.getParameter(e.UNMASKED_VENDOR_WEBGL)||""} ${r.getParameter(e.UNMASKED_RENDERER_WEBGL)||""}`.replace(/ANGLE\s*\(|Direct3D\d+|vs_\d+_\d+|ps_\d+_\d+|Google Inc\.|Google|Microsoft|OpenGL.*$|PCIe.*$|SSE\d*/gi,"").replace(/[(),]/g,"").replace(/\s+/g," ").trim().toLowerCase()||"unknown_gpu"}catch{return"gpu_error"}}function U(){try{const r=document.createElement("canvas").getContext("webgl");return r?[r.MAX_TEXTURE_SIZE,r.MAX_RENDERBUFFER_SIZE,r.MAX_VERTEX_UNIFORM_VECTORS,r.MAX_FRAGMENT_UNIFORM_VECTORS].map(e=>r.getParameter(e)).join("_"):"no_gl"}catch{return"gl_err"}}function C(){var r;try{const e=document.createElement("canvas").getContext("webgl");if(!e)return{renderer:"no_gl",extensions:0};const n=e.getExtension("WEBGL_debug_renderer_info");return{renderer:String(n?e.getParameter(n.UNMASKED_RENDERER_WEBGL):e.getParameter(e.RENDERER)||"").slice(0,240),extensions:((r=e.getSupportedExtensions())==null?void 0:r.length)||0}}catch{return{renderer:"gl_error",extensions:0}}}async function h(r=""){const e=[],n=document.createElement("canvas");n.width=240,n.height=60;const o=async()=>{const t=n.getContext("2d");return t.clearRect(0,0,n.width,n.height),t.textBaseline="alphabetic",t.font="17px Arial",t.fillStyle="#173b72",t.fillRect(3,4,67,29),t.fillStyle="#f1c40f",t.fillText(`Astgat ${r.slice(0,8)} ☃ 🔒`,11,33),x(n.toDataURL())},l=await o(),s=await o();l!==s&&e.push("canvas_unstable");let u="unsupported";try{const t=Uint8Array.from([0,97,115,109,1,0,0,0,1,7,1,96,2,127,127,1,127,3,2,1,0,7,7,1,3,97,100,100,0,0,10,9,1,7,0,32,0,32,1,106,11]);u=(await WebAssembly.instantiate(t)).instance.exports.add(19,23)===42?"ok":"invalid"}catch{u=typeof WebAssembly=="object"?"error":"unsupported"}u!=="ok"&&e.push("wasm_behavior");const a=document.createElement("canvas").getContext("2d");a.font="72px monospace";const f=a.measureText("mmmmmmmmmmlli").width,c=["Segoe UI","Helvetica Neue","Ubuntu","San Francisco","Calibri"].filter(t=>(a.font=`72px "${t}", monospace`,a.measureText("mmmmmmmmmmlli").width!==f)).map(t=>t.replace(/\s+/g,"_").toLowerCase()).join(",")||"none",m=[];for(let t=0;t<12;t+=1){const p=performance.now();let g=t;for(let y=0;y<2500;y+=1)g=Math.imul(g^y,2654435761);m.push(performance.now()-p+(g===Number.MIN_VALUE?1:0))}const d=m.reduce((t,p)=>t+p,0)/m.length,w=Math.sqrt(m.reduce((t,p)=>t+(p-d)**2,0)/m.length);return{reasons:e,canvasHash:l,wasmState:u,fontProfile:c,timingJitter:w}}async function S(){try{const r=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!r)return"no_audio";const e=new r(1,44100,44100),n=e.createOscillator(),o=e.createDynamicsCompressor();n.type="triangle",n.frequency.setValueAtTime(1e4,0),o.threshold.setValueAtTime(-50,0),o.knee.setValueAtTime(40,0),o.ratio.setValueAtTime(12,0),o.attack.setValueAtTime(0,0),o.release.setValueAtTime(.25,0),n.connect(o),o.connect(e.destination),n.start(0);const l=(await e.startRendering()).getChannelData(0);let s=0;for(let u=4500;u<5e3;u+=1)s+=Math.abs(l[u]);return s.toFixed(5)}catch{return"audio_error"}}function O(r){const e=`${r} ${navigator.platform||""} ${navigator.userAgent||""}`.toLowerCase();return/adreno|mali|apple gpu|apple a|powervr|sgx|xclipse|immortalis|android|iphone|ipad|ipod|harmonyos|mobile/.test(e)}function A(){var n,o,l,s,u;const r=[];try{navigator.webdriver&&r.push("webdriver"),(window.__playwright||window.__pw_manual||window.__puppeteer_evaluation_script__)&&r.push("automation_runtime"),(window._phantom||window.callPhantom||window.__nightmare)&&r.push("headless_runtime"),Object.keys(window).some(a=>/^cdc_[a-z0-9]+/i.test(a))&&r.push("chromedriver_cdc")}catch{}let e;try{e=document.createElement("iframe"),e.hidden=!0,document.documentElement.appendChild(e);const a=e.contentWindow,f=a.Function.prototype.toString,c=t=>typeof t=="function"&&/\[native code\]/.test(f.call(t)),m=(n=window.WebGLRenderingContext)==null?void 0:n.prototype,d=(l=Object.getOwnPropertyDescriptor(((o=window.Navigator)==null?void 0:o.prototype)||{},"hardwareConcurrency"))==null?void 0:l.get,w=(s=a.WebAssembly)==null?void 0:s.compile;m!=null&&m.getParameter&&!c(m.getParameter)&&r.push("webgl_get_parameter"),d&&!c(d)&&r.push("hardware_concurrency"),c(Function.prototype.toString)||r.push("function_to_string"),w&&!c(w)&&r.push("wasm_compile"),Object.prototype.hasOwnProperty.call(navigator,"hardwareConcurrency")&&r.push("hardware_concurrency_override"),Object.prototype.hasOwnProperty.call(m||{},"getParameter")&&((u=Object.getOwnPropertyDescriptor(m,"getParameter"))==null?void 0:u.writable)===!1&&r.push("webgl_descriptor")}catch{}finally{e==null||e.remove()}return[...new Set(r)].sort()}async function z(r){var p,g;const e=await h(r),n=C(),o=A(),l=o.length?`tampered:${o.join(",")}`:"ok",s=P(),u=U(),a=await S(),f=navigator.hardwareConcurrency||0,c=navigator.platform||"",m=Intl.DateTimeFormat().resolvedOptions().timeZone||"unknown_tz",d=`ENV:${m}|LANG:${navigator.language||""}|LANGS:${(navigator.languages||[]).join(",")}|MEM:${navigator.deviceMemory||0}|DEPTH:${screen.colorDepth||0}|PIXEL:${window.devicePixelRatio||1}|COOKIE:${navigator.cookieEnabled?1:0}`;let w="";try{const j=(await((g=(p=navigator.mediaDevices)==null?void 0:p.enumerateDevices)==null?void 0:g.call(p))||[]).reduce((E,N)=>({...E,[N.kind]:(E[N.kind]||0)+1}),{});w=await x(`MEDIA:${j.audioinput||0}|${j.videoinput||0}|${j.audiooutput||0}`)}catch{}return{fp:`hw_${(await x(`GPU:[${s}]|RAWGL:[${n.renderer}]|GL:[${u}]|CPU:[${f}]|PLAT:[${c.toLowerCase()}]|TZ:[${m}]|FONTS:[${e.fontProfile}]|CANVAS:[${e.canvasHash}]`)).slice(0,20)}`,gpu:s,gpu_hash:`gpu_${(await x(`GPU:${s}`)).slice(0,16)}`,cpu_hash:`cpu_${(await x(`CPU:${f}|GL:${u}|AUDIO:${a}`)).slice(0,16)}`,screen:`${screen.width}x${screen.height}`,cpu:f,plat:c,audio:a,gl:u,webgl_renderer:n.renderer,webgl_extensions:n.extensions,canvas_hash:e.canvasHash,wasm_state:e.wasmState,font_profile:e.fontProfile,timing_jitter:e.timingJitter.toFixed(4),signal_version:"2",env_hash:await x(d),media_hash:w,integrity_state:l,integrity_hash:await x(`${r}|${l}`),webrtc_ip:"",is_mobile:O(s)?"1":"0"}}async function $({baseUrl:r="",sessionId:e=null,siteKey:n=null,onProgress:o=null}={}){const l=String(r||"").replace(/\/+$/,""),s=p=>{typeof o=="function"&&o(p)};s("context");const u=e?`?session=${encodeURIComponent(e)}`:n?`?siteKey=${encodeURIComponent(n)}`:"",a=`${l}/api/gateway/context${u}`,f=await fetch(a,{credentials:"include"}),c=await f.json();if(!f.ok||!c.success)throw new Error(c.error||"Failed to initialize verification context.");s("signals");const[m,d]=await Promise.all([z(c.nonce),c.powChallenge?v(c.powChallenge,c.powDifficulty||4):Promise.resolve("")]);s("submitting");const w=await fetch(`${l}/api/gateway/verify`,{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({...m,siteKey:n||void 0,csrf_nonce:c.nonce,pow_solution:d,device_token:c.deviceToken})}),t=await w.json();if(!w.ok&&!t.result)throw new Error(t.error||"Verification request failed.");return s("completed"),t}function T(r,e={}){const n=typeof r=="string"?document.querySelector(r):r;if(!n)throw new Error("ASTGAT widget container not found.");const o=e.siteKey||n.getAttribute("data-sitekey");if(!o)throw new Error("siteKey is required to render ASTGAT widget.");const l=(e.baseUrl||n.getAttribute("data-baseurl")||"").replace(/\/+$/,""),s=e.inputName||n.getAttribute("data-input-name")||"astgat-token",u=(e.mode||n.getAttribute("data-mode")||"managed").toLowerCase(),a=(e.theme||n.getAttribute("data-theme")||"auto").toLowerCase();n.innerHTML="";const f=document.createElement("input");f.type="hidden",f.name=s;const c=document.createElement("div"),m=c.attachShadow({mode:"open"}),d=l?`${l}/privacy`:"/privacy",w=l?`${l}/terms`:"/terms";m.innerHTML=`
      <style>
        :host {
          display: block;
          max-width: 320px;
          width: 100%;
          font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          color-scheme: ${a==="dark"?"dark":a==="light"?"light":"light dark"};
        }
        .card {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          min-height: 62px;
          padding: 10px 14px;
          border-radius: 8px;
          border: 1px solid ${a==="dark"?"#27272a":a==="light"?"#e4e4e7":"light-dark(#e4e4e7, #27272a)"};
          background: ${a==="dark"?"#111113":a==="light"?"#ffffff":"light-dark(#ffffff, #111113)"};
          color: ${a==="dark"?"#f4f4f5":a==="light"?"#18181b":"light-dark(#18181b, #f4f4f5)"};
          box-sizing: border-box;
        }
        .left {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }
        .trigger {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 28px;
          height: 28px;
          padding: 0;
          border-radius: 6px;
          border: 1.5px solid ${a==="dark"?"#52525b":a==="light"?"#d4d4d8":"light-dark(#d4d4d8, #52525b)"};
          background: transparent;
          color: inherit;
          cursor: pointer;
          flex-shrink: 0;
        }
        .trigger:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
        .trigger[data-state="verifying"] {
          border-color: transparent;
          cursor: wait;
        }
        .trigger[data-state="passed"] {
          border-color: #10b981;
          background: #10b981;
          color: #ffffff;
          cursor: default;
        }
        .trigger[data-state="blocked"],
        .trigger[data-state="error"] {
          border-color: #ef4444;
          background: rgba(239, 68, 68, 0.12);
          color: #ef4444;
        }
        .spinner {
          width: 18px;
          height: 18px;
          border: 2px solid currentColor;
          border-right-color: transparent;
          border-radius: 50%;
          opacity: 0.7;
          animation: spin 0.75s linear infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .spinner { animation: none; }
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        .label {
          font-size: 13px;
          font-weight: 500;
          line-height: 1.3;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .brand {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 2px;
          flex-shrink: 0;
          text-align: right;
        }
        .brand-row {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.06em;
          opacity: 0.85;
        }
        .links {
          font-size: 9px;
          opacity: 0.6;
        }
        .links a {
          color: inherit;
          text-decoration: none;
        }
        .links a:hover {
          text-decoration: underline;
        }
      </style>
      <div class="card" role="group" aria-label="ASTGAT Security Verification">
        <div class="left">
          <button type="button" class="trigger" data-state="idle" aria-label="Verify you are human"></button>
          <span class="label" role="status" aria-live="polite">Verify you are human</span>
        </div>
        <div class="brand">
          <span class="brand-row">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
            </svg>
            ASTGAT
          </span>
          <span class="links">
            <a href="${d}" target="_blank" rel="noopener">Privacy</a> &middot;
            <a href="${w}" target="_blank" rel="noopener">Terms</a>
          </span>
        </div>
      </div>
    `;const t=m.querySelector(".trigger"),p=m.querySelector(".label");let g=!1;const y='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',j='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';function E(b,R){t.setAttribute("data-state",b),p.textContent=R,b==="verifying"?(t.innerHTML='<span class="spinner" aria-hidden="true"></span>',t.disabled=!0):b==="passed"?(t.innerHTML=y,t.disabled=!0):b==="blocked"||b==="error"?(t.innerHTML=j,t.disabled=!1,t.setAttribute("aria-label","Retry verification")):(t.innerHTML="",t.disabled=!1)}function N(){g||(g=!0,f.value="",E("verifying","Verifying..."),$({baseUrl:l,siteKey:o}).then(b=>{var G;b.verificationToken&&(f.value=b.verificationToken);const R=((G=b.result)==null?void 0:G.status)!=="blocked";E(R?"passed":"blocked",R?"Success!":"Verification blocked"),typeof e.onVerify=="function"&&e.onVerify(b.verificationToken,b)}).catch(b=>{E("error","Failed. Click to retry"),typeof e.onError=="function"&&e.onError(b)}).finally(()=>{g=!1}))}return t.addEventListener("click",b=>{b.isTrusted&&N()}),n.appendChild(c),n.appendChild(f),u!=="interactive"&&N(),n}if(typeof document<"u"){const r=()=>{document.querySelectorAll(".astgat-widget[data-sitekey]").forEach(e=>{e.dataset.astgatMounted||(e.dataset.astgatMounted="1",T(e))})};document.readyState==="loading"?document.addEventListener("DOMContentLoaded",r):r()}function L({baseUrl:r="",sessionId:e,onComplete:n,onError:o}={}){if(!e)throw new Error("sessionId is required for openModal.");const l=String(r||"").replace(/\/+$/,""),s=`${l}/verify?session=${encodeURIComponent(e)}&embed=popup`,u=480,a=640,f=Math.max(0,(window.screen.width-u)/2),c=Math.max(0,(window.screen.height-a)/2),m=window.open(s,"astgat_verify",`width=${u},height=${a},left=${f},top=${c},resizable=yes,scrollbars=yes`);if(!m){const t=new Error("Popup was blocked by the browser.");return typeof o=="function"&&o(t),null}const d=l?new URL(l,window.location.origin).origin:window.location.origin;function w(t){t.origin===d&&t.data&&t.data.type==="astgat:verified"&&(window.removeEventListener("message",w),typeof n=="function"&&n(t.data.payload))}return window.addEventListener("message",w),m}return{digest:x,solvePoW:v,collectSignals:z,verify:$,render:T,openModal:L}});function ee(){var m;const x=new URLSearchParams(window.location.search),k=x.get("session")||"",v=x.get("embed")==="popup",{lang:P,setLang:U,t:C}=I(),h=C.verify,[S,O]=_.useState(null),[A,z]=_.useState(null),[$,T]=_.useState(""),[L,r]=_.useState(!1),[e,n]=_.useState("init"),[o,l]=_.useState(""),[s,u]=_.useState(null);_.useEffect(()=>{let d=!1;async function w(){try{const t=`/api/gateway/context${k?`?session=${encodeURIComponent(k)}`:""}`,p=await fetch(t,{credentials:"include"}),g=await p.json();if(!p.ok||!g.success)throw new Error(g.error||h.errInvalidSession);if(d)return;O(g);const[y,j]=await Promise.all([window.AstgatVerify.collectSignals(g.nonce),g.powChallenge?window.AstgatVerify.solvePoW(g.powChallenge,g.powDifficulty||4):Promise.resolve("")]);if(d)return;z(y),T(j),n("ready")}catch(t){if(d)return;l(t.message||h.errInit),n("error")}}return w(),()=>{d=!0}},[k]);const a=e==="ready"&&!!A&&L;async function f(){var d,w;if(a){n("submitting"),l("");try{const t=await fetch("/api/gateway/verify",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({...A,csrf_nonce:S.nonce,pow_solution:$,device_token:S.deviceToken})}),p=await t.json();if(!t.ok||!p.success)throw new Error(p.error||h.errRejected);if(u(p),n("done"),v&&window.opener){let g=window.location.origin;if(p.redirectUrl)try{const y=new URL(p.redirectUrl);(y.protocol==="http:"||y.protocol==="https:")&&(g=y.origin)}catch{}window.opener.postMessage({type:"astgat:verified",payload:p},g),setTimeout(()=>window.close(),900)}else if(p.redirectUrl){const g=new URL(p.redirectUrl);(g.protocol==="http:"||g.protocol==="https:")&&(p.verificationToken&&g.searchParams.set("verification_token",p.verificationToken),(d=p.result)!=null&&d.sessionId&&g.searchParams.set("session_id",p.result.sessionId),g.searchParams.set("status",((w=p.result)==null?void 0:w.status)||""),setTimeout(()=>{window.location.href=g.toString()},900))}}catch(t){l(t.message||h.errNetwork),n("error")}}}const c=(m=s==null?void 0:s.result)==null?void 0:m.status;return i.jsx("main",{className:"min-h-screen bg-zinc-50 dark:bg-[#09090b] flex items-center justify-center p-4",children:i.jsxs("div",{className:"w-full max-w-md bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200/80 dark:border-zinc-800 shadow-sm p-6 sm:p-7",children:[i.jsxs("div",{className:"flex items-start justify-between gap-3 mb-5",children:[i.jsxs("div",{className:"flex items-center gap-3 min-w-0",children:[i.jsx("div",{className:"w-9 h-9 rounded-lg bg-zinc-900 dark:bg-emerald-500 text-white dark:text-zinc-950 flex items-center justify-center shrink-0",children:i.jsx(B,{className:"w-5 h-5","aria-hidden":"true"})}),i.jsxs("div",{className:"min-w-0",children:[i.jsx("span",{className:"inline-block text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 truncate",children:(S==null?void 0:S.siteName)||"ASTGAT Security"}),i.jsx("h1",{className:"text-base font-semibold text-zinc-900 dark:text-zinc-100 leading-tight",children:h.title})]})]}),i.jsxs("label",{className:"inline-flex items-center gap-1 px-2 py-1 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-zinc-600 dark:text-zinc-300 text-[11px] shrink-0",children:[i.jsx(D,{className:"w-3 h-3 text-zinc-400","aria-hidden":"true"}),i.jsx("span",{className:"sr-only",children:C.footer.languageLabel}),i.jsx("select",{"aria-label":C.footer.languageLabel,value:P,onChange:d=>U(d.target.value),className:"bg-transparent text-[11px] font-medium text-zinc-700 dark:text-zinc-200 cursor-pointer focus:outline-none",children:H.map(d=>i.jsx("option",{value:d.code,className:"bg-white dark:bg-zinc-900",children:d.code.toUpperCase()},d.code))})]})]}),i.jsx("p",{className:"text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed mb-4",children:h.subtitle}),i.jsxs("div",{className:"rounded-lg bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200/80 dark:border-zinc-800 p-3.5 text-xs text-zinc-600 dark:text-zinc-300 mb-4 space-y-1",children:[i.jsx("div",{className:"font-semibold text-zinc-800 dark:text-zinc-100",children:h.checksHeading}),i.jsxs("div",{children:["• ",h.check1]}),i.jsxs("div",{children:["• ",h.check2]})]}),e!=="done"&&i.jsxs(i.Fragment,{children:[i.jsxs("label",{className:"flex items-start gap-2.5 text-xs text-zinc-600 dark:text-zinc-300 mb-5 cursor-pointer",children:[i.jsx("input",{type:"checkbox",checked:L,onChange:d=>r(d.target.checked),className:"mt-0.5 w-4 h-4 accent-zinc-900 dark:accent-emerald-500"}),i.jsx("span",{children:h.consent})]}),i.jsxs("button",{type:"button",disabled:!a,onClick:f,className:"w-full py-2.5 px-4 rounded-lg bg-zinc-900 dark:bg-emerald-500 hover:bg-zinc-800 dark:hover:bg-emerald-400 disabled:opacity-45 disabled:cursor-not-allowed text-white dark:text-zinc-950 text-xs font-semibold tracking-wide cursor-pointer flex items-center justify-center gap-2",children:[i.jsx(q,{className:"w-3.5 h-3.5","aria-hidden":"true"}),e==="init"&&h.btnInit,e==="ready"&&h.btnReady,e==="submitting"&&h.btnSubmitting,e==="error"&&h.btnError]})]}),o&&i.jsxs("div",{role:"alert",className:"mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-start gap-2",children:[i.jsx(V,{className:"w-4 h-4 shrink-0 mt-0.5","aria-hidden":"true"}),i.jsx("span",{children:o})]}),e==="done"&&(s==null?void 0:s.result)&&i.jsxs("div",{role:"status",className:`mt-4 p-4 rounded-lg border text-xs flex items-start gap-2.5 ${c==="passed"?"bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-200":c==="review"?"bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-200":"bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/60 text-red-800 dark:text-red-200"}`,children:[c==="passed"?i.jsx(W,{className:"w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400","aria-hidden":"true"}):c==="review"?i.jsx(X,{className:"w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400","aria-hidden":"true"}):i.jsx(V,{className:"w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400","aria-hidden":"true"}),i.jsxs("div",{children:[i.jsxs("div",{className:"font-bold uppercase tracking-wide tabular-nums",children:[c," (",h.riskScore,": ",s.result.riskScore,"/100)"]}),i.jsx("div",{className:"mt-1",children:s.result.reason})]})]}),i.jsxs("details",{className:"astgat-disclosure mt-5 pt-4 border-t border-zinc-200/70 dark:border-zinc-800",children:[i.jsxs("summary",{className:"flex items-center justify-between text-[11px] text-zinc-400 rounded-md py-0.5",children:[i.jsx("span",{children:h.footerNote}),i.jsxs("span",{className:"inline-flex items-center gap-1 text-zinc-600 dark:text-zinc-300 font-medium hover:underline",children:[i.jsx(F,{className:"disclosure-chevron w-3.5 h-3.5","aria-hidden":"true"}),h.privacySummary]})]}),i.jsxs("div",{className:"mt-3 p-3.5 rounded-lg bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200/80 dark:border-zinc-800 text-[11px] text-zinc-600 dark:text-zinc-300 space-y-2 leading-relaxed",children:[i.jsxs("div",{children:[i.jsx("strong",{className:"text-zinc-800 dark:text-zinc-100",children:h.privacyProcessedLabel})," ",h.privacyProcessed]}),i.jsxs("div",{children:[i.jsx("strong",{className:"text-zinc-800 dark:text-zinc-100",children:h.privacyNeverLabel})," ",h.privacyNever]}),i.jsxs("div",{children:[i.jsx("strong",{className:"text-zinc-800 dark:text-zinc-100",children:h.privacyRetentionLabel})," ",h.privacyRetention]})]})]})]})})}export{ee as default};
