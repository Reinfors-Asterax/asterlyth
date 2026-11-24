import{r as s}from"./index-Cfu_D67K.js";/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const p=t=>t.replace(/([a-z0-9])([A-Z])/g,"$1-$2").toLowerCase(),f=(...t)=>t.filter((r,n,e)=>!!r&&r.trim()!==""&&e.indexOf(r)===n).join(" ").trim();/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */var S={xmlns:"http://www.w3.org/2000/svg",width:24,height:24,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"};/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const y=s.forwardRef(({color:t="currentColor",size:r=24,strokeWidth:n=2,absoluteStrokeWidth:e,className:c="",children:o,iconNode:i,...l},a)=>s.createElement("svg",{ref:a,...S,width:r,height:r,stroke:t,strokeWidth:e?Number(n)*24/Number(r):n,className:f("lucide",c),...l},[...i.map(([w,k])=>s.createElement(w,k)),...Array.isArray(o)?o:[o]]));/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const C=(t,r)=>{const n=s.forwardRef(({className:e,...c},o)=>s.createElement(y,{ref:o,iconNode:r,className:f(`lucide-${p(t)}`,e),...c}));return n.displayName=`${t}`,n},u="color-scheme";function g(){return typeof window>"u"||!window.matchMedia?"light":window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}function d(){try{const t=localStorage.getItem(u);return t==="light"||t==="dark"?t:null}catch{return null}}function m(t){if(typeof document>"u")return;const r=document.querySelector('meta[name="color-scheme"]');r&&(r.content=t==="light"||t==="dark"?t:"light dark")}function h(){return d()??g()}function v(){const r=h()==="dark"?"light":"dark",n=g(),e=r===n?null:r;try{e===null?localStorage.removeItem(u):localStorage.setItem(u,e)}catch{}return m(e),r}function L(){const[t,r]=s.useState(h);s.useEffect(()=>{var i,l;m(d());const e=(i=window.matchMedia)==null?void 0:i.call(window,"(prefers-color-scheme: dark)"),c=()=>{m(d()),r(h())},o=a=>{(a.key===u||a.key===null)&&c()};return(l=e==null?void 0:e.addEventListener)==null||l.call(e,"change",c),window.addEventListener("storage",o),()=>{var a;(a=e==null?void 0:e.removeEventListener)==null||a.call(e,"change",c),window.removeEventListener("storage",o)}},[]);function n(){const e=v();r(e)}return{theme:t,toggleTheme:n}}export{C as c,h as g,L as u};
