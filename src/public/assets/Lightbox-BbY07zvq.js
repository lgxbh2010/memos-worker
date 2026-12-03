import{c as g,r as d,j as c,X as f,C as p}from"./MarkdownBody-BqIIvgqd.js";/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const $=[["path",{d:"m15 18-6-6 6-6",key:"1wnfg3"}]],M=g("chevron-left",$);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const D=[["path",{d:"M12 15V3",key:"m9g1x1"}],["path",{d:"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",key:"ih7n3h"}],["path",{d:"m7 10 5 5 5-5",key:"brsn70"}]],b=g("download",D);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const w=[["path",{d:"M15 3h6v6",key:"1q9fwt"}],["path",{d:"M10 14 21 3",key:"gplh6r"}],["path",{d:"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",key:"a6xqqp"}]],F=g("external-link",w);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const k=[["path",{d:"M13.234 20.252 21 12.3",key:"1cbrk9"}],["path",{d:"m16 6-8.414 8.586a2 2 0 0 0 0 2.828 2 2 0 0 0 2.828 0l8.414-8.586a4 4 0 0 0 0-5.656 4 4 0 0 0-5.656 0l-8.415 8.585a6 6 0 1 0 8.486 8.486",key:"1pkts6"}]],m=g("paperclip",k);function v(n){const t=Date.now(),e=Math.floor((t-n)/1e3);if(e<60)return"刚刚";const o=Math.floor(e/60);if(o<60)return`${o} 分钟前`;const l=Math.floor(o/60);if(l<24)return`${l} 小时前`;const a=new Date(n),r=new Date(t),s=u=>String(u).padStart(2,"0"),h=`${s(a.getHours())}:${s(a.getMinutes())}`,i=new Date(r.getFullYear(),r.getMonth(),r.getDate()-1);return a.getFullYear()===i.getFullYear()&&a.getMonth()===i.getMonth()&&a.getDate()===i.getDate()?`昨天 ${h}`:a.getFullYear()===r.getFullYear()?`${s(a.getMonth()+1)}-${s(a.getDate())} ${h}`:`${a.getFullYear()}-${s(a.getMonth()+1)}-${s(a.getDate())}`}function x(n){const t=new Date(n),e=new Date,o=s=>String(s).padStart(2,"0"),l=`${o(t.getHours())}:${o(t.getMinutes())}`;if(t.getFullYear()===e.getFullYear()&&t.getMonth()===e.getMonth()&&t.getDate()===e.getDate())return`今天 ${l}`;const r=new Date(e.getFullYear(),e.getMonth(),e.getDate()-1);return t.getFullYear()===r.getFullYear()&&t.getMonth()===r.getMonth()&&t.getDate()===r.getDate()?`昨天 ${l}`:t.getFullYear()===e.getFullYear()?`${t.getMonth()+1}月${t.getDate()}日 · ${l}`:`${t.getFullYear()}年${t.getMonth()+1}月${t.getDate()}日`}function Y(n){const t=new Date(n),e=o=>String(o).padStart(2,"0");return`${t.getFullYear()}-${e(t.getMonth()+1)}-${e(t.getDate())} ${e(t.getHours())}:${e(t.getMinutes())}:${e(t.getSeconds())}`}function j(n){if(!n||n<=0)return"0 B";const t=["B","KB","MB","GB"];let e=0,o=n;for(;o>=1024&&e<t.length-1;)o/=1024,e++;return`${o<10&&e>0?o.toFixed(1):Math.round(o)} ${t[e]}`}const N=({images:n,index:t,onClose:e,onChangeIndex:o})=>{if(d.useEffect(()=>{const a=r=>{r.key==="Escape"&&e(),r.key==="ArrowLeft"&&n.length>1&&o((t-1+n.length)%n.length),r.key==="ArrowRight"&&n.length>1&&o((t+1)%n.length)};return window.addEventListener("keydown",a),()=>window.removeEventListener("keydown",a)},[n.length,t,e,o]),n.length===0)return null;const l=n[t]||n[0];return c.jsxs("div",{className:"lightbox-backdrop",onClick:e,role:"dialog","aria-modal":"true",children:[c.jsx("button",{type:"button",className:"lightbox-close",onClick:e,"aria-label":"关闭预览",children:c.jsx(f,{size:18})}),n.length>1&&c.jsx("button",{type:"button",className:"lightbox-nav prev",onClick:a=>{a.stopPropagation(),o((t-1+n.length)%n.length)},"aria-label":"上一张",children:c.jsx(M,{size:20})}),c.jsx("img",{className:"lightbox-img",src:l,alt:"图片预览",onClick:a=>a.stopPropagation()}),n.length>1&&c.jsx("button",{type:"button",className:"lightbox-nav next",onClick:a=>{a.stopPropagation(),o((t+1)%n.length)},"aria-label":"下一张",children:c.jsx(p,{size:20})})]})};export{b as D,F as E,N as L,m as P,x as a,Y as b,v as c,j as f};
