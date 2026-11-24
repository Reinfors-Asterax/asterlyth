import{c as l}from"./createLucideIcon-BsDQB_93.js";import{r as g}from"./index-0tpQryjw.js";/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const w=l("Moon",[["path",{d:"M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z",key:"a7tn18"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const M=l("Shield",[["path",{d:"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",key:"oel41y"}]]);/**
 * @license lucide-react v0.468.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const v=l("Sun",[["circle",{cx:"12",cy:"12",r:"4",key:"4exip2"}],["path",{d:"M12 2v2",key:"tus03m"}],["path",{d:"M12 20v2",key:"1lh1kg"}],["path",{d:"m4.93 4.93 1.41 1.41",key:"149t6j"}],["path",{d:"m17.66 17.66 1.41 1.41",key:"ptbguv"}],["path",{d:"M2 12h2",key:"1t8f8n"}],["path",{d:"M20 12h2",key:"1q8mjw"}],["path",{d:"m6.34 17.66-1.41 1.41",key:"1m8zz5"}],["path",{d:"m19.07 4.93-1.41 1.41",key:"1shlcs"}]]),r="color-scheme";let o;function y(){return typeof window>"u"||!window.matchMedia?"light":window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}function s(){if(o!==void 0)return o;try{const t=localStorage.getItem(r);o=t==="light"||t==="dark"?t:null}catch{o=null}return o}function h(t){if(typeof document>"u")return;const n=document.querySelector('meta[name="color-scheme"]');n&&(n.content=t==="light"||t==="dark"?t:"light dark")}function i(){return s()??y()}function k(){const n=i()==="dark"?"light":"dark",a=y(),e=n===a?null:n;o=e;try{e===null?localStorage.removeItem(r):localStorage.setItem(r,e)}catch{}return h(e),n}function E(){const[t,n]=g.useState(i);g.useEffect(()=>{var m,f;h(s());const e=(m=window.matchMedia)==null?void 0:m.call(window,"(prefers-color-scheme: dark)"),d=()=>{h(s()),n(i())},u=c=>{(c.key===r||c.key===null)&&(o=void 0,d())};return(f=e==null?void 0:e.addEventListener)==null||f.call(e,"change",d),window.addEventListener("storage",u),()=>{var c;(c=e==null?void 0:e.removeEventListener)==null||c.call(e,"change",d),window.removeEventListener("storage",u)}},[]);function a(){const e=k();n(e)}return{theme:t,toggleTheme:a}}export{w as M,M as S,v as a,E as u};
