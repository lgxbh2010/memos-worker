import{c,r as p,j as l,X as d,C as f}from"./MarkdownBody-xI1CbOvm.js";/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const k=[["path",{d:"m15 18-6-6 6-6",key:"1wnfg3"}]],w=c("chevron-left",k);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const $=[["path",{d:"M12 15V3",key:"m9g1x1"}],["path",{d:"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",key:"ih7n3h"}],["path",{d:"m7 10 5 5 5-5",key:"brsn70"}]],D=c("download",$);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const m=[["path",{d:"M15 3h6v6",key:"1q9fwt"}],["path",{d:"M10 14 21 3",key:"gplh6r"}],["path",{d:"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",key:"a6xqqp"}]],b=c("external-link",m);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const M=[["path",{d:"M13.234 20.252 21 12.3",key:"1cbrk9"}],["path",{d:"m16 6-8.414 8.586a2 2 0 0 0 0 2.828 2 2 0 0 0 2.828 0l8.414-8.586a4 4 0 0 0 0-5.656 4 4 0 0 0-5.656 0l-8.415 8.585a6 6 0 1 0 8.486 8.486",key:"1pkts6"}]],v=c("paperclip",M);function x(t){const e=Date.now(),n=Math.floor((e-t)/1e3);if(n<60)return"刚刚";const o=Math.floor(n/60);if(o<60)return`${o} 分钟前`;const s=Math.floor(o/60);if(s<24)return`${s} 小时前`;const a=new Date(t),r=new Date(e),i=u=>String(u).padStart(2,"0"),g=`${i(a.getHours())}:${i(a.getMinutes())}`,h=new Date(r.getFullYear(),r.getMonth(),r.getDate()-1);return a.getFullYear()===h.getFullYear()&&a.getMonth()===h.getMonth()&&a.getDate()===h.getDate()?`昨天 ${g}`:a.getFullYear()===r.getFullYear()?`${i(a.getMonth()+1)}-${i(a.getDate())} ${g}`:`${a.getFullYear()}-${i(a.getMonth()+1)}-${i(a.getDate())}`}function j(t){const e=new Date(t),n=o=>String(o).padStart(2,"0");return`${e.getFullYear()}-${n(e.getMonth()+1)}-${n(e.getDate())} ${n(e.getHours())}:${n(e.getMinutes())}:${n(e.getSeconds())}`}function F(t){if(!t||t<=0)return"0 B";const e=["B","KB","MB","GB"];let n=0,o=t;for(;o>=1024&&n<e.length-1;)o/=1024,n++;return`${o<10&&n>0?o.toFixed(1):Math.round(o)} ${e[n]}`}function L(t,e,n){const o=new Date(t,e-1,n,0,0,0,0).getTime(),s=new Date(t,e-1,n+1,0,0,0,0).getTime();return{startTimestamp:o,endTimestamp:s}}function N(){try{return Intl.DateTimeFormat().resolvedOptions().timeZone||"Asia/Shanghai"}catch{return"Asia/Shanghai"}}const T=({images:t,index:e,onClose:n,onChangeIndex:o})=>{if(p.useEffect(()=>{const a=r=>{r.key==="Escape"&&n(),r.key==="ArrowLeft"&&t.length>1&&o((e-1+t.length)%t.length),r.key==="ArrowRight"&&t.length>1&&o((e+1)%t.length)};return window.addEventListener("keydown",a),()=>window.removeEventListener("keydown",a)},[t.length,e,n,o]),t.length===0)return null;const s=t[e]||t[0];return l.jsxs("div",{className:"lightbox-backdrop",onClick:n,role:"dialog","aria-modal":"true",children:[l.jsx("button",{type:"button",className:"lightbox-close",onClick:n,"aria-label":"关闭预览",children:l.jsx(d,{size:18})}),t.length>1&&l.jsx("button",{type:"button",className:"lightbox-nav prev",onClick:a=>{a.stopPropagation(),o((e-1+t.length)%t.length)},"aria-label":"上一张",children:l.jsx(w,{size:20})}),l.jsx("img",{className:"lightbox-img",src:s,alt:"图片预览",onClick:a=>a.stopPropagation()}),t.length>1&&l.jsx("button",{type:"button",className:"lightbox-nav next",onClick:a=>{a.stopPropagation(),o((e+1)%t.length)},"aria-label":"下一张",children:l.jsx(f,{size:20})})]})};export{D,b as E,T as L,v as P,x as a,j as b,L as c,F as f,N as g};
