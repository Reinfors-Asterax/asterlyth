import{r as s}from"./index-Olmt_Ujz.js";/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const S=t=>t.replace(/([a-z0-9])([A-Z])/g,"$1-$2").toLowerCase(),f=(...t)=>t.filter((r,n,e)=>!!r&&r.trim()!==""&&e.indexOf(r)===n).join(" ").trim();/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */var p={xmlns:"http://www.w3.org/2000/svg",width:24,height:24,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"};/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const y=s.forwardRef(({color:t="currentColor",size:r=24,strokeWidth:n=2,absoluteStrokeWidth:e,className:c="",children:o,iconNode:i,...l},a)=>s.createElement("svg",{ref:a,...p,width:r,height:r,stroke:t,strokeWidth:e?Number(n)*24/Number(r):n,className:f("lucide",c),...l},[...i.map(([w,k])=>s.createElement(w,k)),...Array.isArray(o)?o:[o]]));/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const v=(t,r)=>{const n=s.forwardRef(({className:e,...c},o)=>s.createElement(y,{ref:o,iconNode:r,className:f(`lucide-${S(t)}`,e),...c}));return n.displayName=`${t}`,n};/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const L=v("ShieldCheck",[["path",{d:"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",key:"oel41y"}],["path",{d:"m9 12 2 2 4-4",key:"dzmm74"}]]),u="color-scheme";function g(){return typeof window>"u"||!window.matchMedia?"light":window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}function d(){try{const t=localStorage.getItem(u);return t==="light"||t==="dark"?t:null}catch{return null}}function h(t){if(typeof document>"u")return;const r=document.querySelector('meta[name="color-scheme"]');r&&(r.content=t==="light"||t==="dark"?t:"light dark")}function m(){return d()??g()}function C(){const r=m()==="dark"?"light":"dark",n=g(),e=r===n?null:r;try{e===null?localStorage.removeItem(u):localStorage.setItem(u,e)}catch{}return h(e),r}function x(){const[t,r]=s.useState(m);s.useEffect(()=>{var i,l;h(d());const e=(i=window.matchMedia)==null?void 0:i.call(window,"(prefers-color-scheme: dark)"),c=()=>{h(d()),r(m())},o=a=>{(a.key===u||a.key===null)&&c()};return(l=e==null?void 0:e.addEventListener)==null||l.call(e,"change",c),window.addEventListener("storage",o),()=>{var a;(a=e==null?void 0:e.removeEventListener)==null||a.call(e,"change",c),window.removeEventListener("storage",o)}},[]);function n(){const e=C();r(e)}return{theme:t,toggleTheme:n}}export{L as S,v as c,m as g,x as u};
