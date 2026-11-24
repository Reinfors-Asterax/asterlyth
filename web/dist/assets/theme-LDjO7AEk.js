import{r as s}from"./index-DUT86zB8.js";/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const y=t=>t.replace(/([a-z0-9])([A-Z])/g,"$1-$2").toLowerCase(),f=(...t)=>t.filter((r,n,e)=>!!r&&r.trim()!==""&&e.indexOf(r)===n).join(" ").trim();/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */var C={xmlns:"http://www.w3.org/2000/svg",width:24,height:24,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"};/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const S=s.forwardRef(({color:t="currentColor",size:r=24,strokeWidth:n=2,absoluteStrokeWidth:e,className:c="",children:o,iconNode:l,...i},a)=>s.createElement("svg",{ref:a,...C,width:r,height:r,stroke:t,strokeWidth:e?Number(n)*24/Number(r):n,className:f("lucide",c),...i},[...l.map(([p,w])=>s.createElement(p,w)),...Array.isArray(o)?o:[o]]));/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const d=(t,r)=>{const n=s.forwardRef(({className:e,...c},o)=>s.createElement(S,{ref:o,iconNode:r,className:f(`lucide-${y(t)}`,e),...c}));return n.displayName=`${t}`,n};/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const x=d("ChevronDown",[["path",{d:"m6 9 6 6 6-6",key:"qrunsl"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const A=d("CircleCheck",[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["path",{d:"m9 12 2 2 4-4",key:"dzmm74"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const L=d("ShieldCheck",[["path",{d:"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",key:"oel41y"}],["path",{d:"m9 12 2 2 4-4",key:"dzmm74"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const M=d("TriangleAlert",[["path",{d:"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3",key:"wmoenq"}],["path",{d:"M12 9v4",key:"juzpu7"}],["path",{d:"M12 17h.01",key:"p32p05"}]]),h="color-scheme";function k(){return typeof window>"u"||!window.matchMedia?"light":window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}function u(){try{const t=localStorage.getItem(h);return t==="light"||t==="dark"?t:null}catch{return null}}function m(t){if(typeof document>"u")return;const r=document.querySelector('meta[name="color-scheme"]');r&&(r.content=t==="light"||t==="dark"?t:"light dark")}function g(){return u()??k()}function v(){const r=g()==="dark"?"light":"dark",n=k(),e=r===n?null:r;try{e===null?localStorage.removeItem(h):localStorage.setItem(h,e)}catch{}return m(e),r}function T(){const[t,r]=s.useState(g);s.useEffect(()=>{var l,i;m(u());const e=(l=window.matchMedia)==null?void 0:l.call(window,"(prefers-color-scheme: dark)"),c=()=>{m(u()),r(g())},o=a=>{(a.key===h||a.key===null)&&c()};return(i=e==null?void 0:e.addEventListener)==null||i.call(e,"change",c),window.addEventListener("storage",o),()=>{var a;(a=e==null?void 0:e.removeEventListener)==null||a.call(e,"change",c),window.removeEventListener("storage",o)}},[]);function n(){const e=v();r(e)}return{theme:t,toggleTheme:n}}export{A as C,L as S,M as T,x as a,d as c,g,T as u};
