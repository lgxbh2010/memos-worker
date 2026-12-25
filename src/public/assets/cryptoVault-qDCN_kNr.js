import{c as d}from"./Toast-Cavp8AfM.js";/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const x=[["path",{d:"M12 15V3",key:"m9g1x1"}],["path",{d:"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4",key:"ih7n3h"}],["path",{d:"m7 10 5 5 5-5",key:"brsn70"}]],N=d("download",x);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const E=[["path",{d:"M15 3h6v6",key:"1q9fwt"}],["path",{d:"M10 14 21 3",key:"gplh6r"}],["path",{d:"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6",key:"a6xqqp"}]],M=d("external-link",E);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const A=[["rect",{width:"18",height:"18",x:"3",y:"3",rx:"2",ry:"2",key:"1m3agn"}],["circle",{cx:"9",cy:"9",r:"2",key:"af1f0g"}],["path",{d:"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21",key:"1xmnt7"}]],$=d("image",A);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const _=[["rect",{width:"18",height:"11",x:"3",y:"11",rx:"2",ry:"2",key:"1w4ew1"}],["path",{d:"M7 11V7a5 5 0 0 1 9.9-1",key:"1mm8w8"}]],B=d("lock-open",_);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const b=[["path",{d:"M13.234 20.252 21 12.3",key:"1cbrk9"}],["path",{d:"m16 6-8.414 8.586a2 2 0 0 0 0 2.828 2 2 0 0 0 2.828 0l8.414-8.586a4 4 0 0 0 0-5.656 4 4 0 0 0-5.656 0l-8.415 8.585a6 6 0 1 0 8.486 8.486",key:"1pkts6"}]],C=d("paperclip",b),m=/```memos-vault\s+(v1:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=\s]+?)\s*```/i,v=21e4;function w(t){let e="";for(let n=0;n<t.length;n++)e+=String.fromCharCode(t[n]);return btoa(e)}function h(t){const e=t.replace(/\s+/g,""),n=atob(e),r=new Uint8Array(n.length);for(let o=0;o<n.length;o++)r[o]=n.charCodeAt(o);return r}async function g(t,e){const n=new TextEncoder,r=await window.crypto.subtle.importKey("raw",n.encode(t),"PBKDF2",!1,["deriveKey"]);return window.crypto.subtle.deriveKey({name:"PBKDF2",salt:e,iterations:v,hash:"SHA-256"},r,{name:"AES-GCM",length:256},!1,["encrypt","decrypt"])}function V(t){return t?m.test(t):!1}function T(t){if(!t)return null;const e=t.match(m);if(!e)return null;const n=e[1].replace(/\s+/g,""),r=t.slice(0,e.index).trim(),o=t.slice((e.index||0)+e[0].length).trim(),c=[r,o].filter(Boolean).join(" "),a=[],s=c.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu);for(const l of s){const y=l[1].toLowerCase();a.includes(y)||a.push(y)}return{title:(r.split(/\r?\n/).find(l=>l.trim())||"").replace(/^#+\s*/,"").replace(/^(?:🔒\s*)?(?:\[加密保险箱\]|加密保险箱)\s*[·:：-]?\s*/i,"").replace(/(?:^|\s)#[\p{L}\p{N}_-]+/gu,"").trim()||"私密加密记录",tags:a,payload:n}}async function K(t){var f;const e=t.password;if(!e||e.length<4)throw new Error("请设置至少 4 位独立解锁口令");if(!t.plaintext.trim())throw new Error("加密正文不能为空");if(!((f=window.crypto)!=null&&f.subtle))throw new Error("当前浏览器环境不支持 Web Crypto 安全加密");const n=window.crypto.getRandomValues(new Uint8Array(16)),r=window.crypto.getRandomValues(new Uint8Array(12)),o=await g(e,n),c=new TextEncoder().encode(t.plaintext),a=await window.crypto.subtle.encrypt({name:"AES-GCM",iv:r},o,c),s=`v1:${w(n)}:${w(r)}:${w(new Uint8Array(a))}`,i=(t.title||"").trim(),l=Array.from(i.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu)).map(p=>p[1]),y=i.replace(/^(?:🔒\s*)?(?:\[加密保险箱\]|加密保险箱)\s*[·:：-]?\s*/i,"").replace(/(?:^|\s)#[\p{L}\p{N}_-]+/gu,"").trim()||"私密加密记录",u=Array.from(new Set([...(t.tags||[]).map(p=>p.replace(/^#/,"").trim()).filter(Boolean),...l])),k=u.length>0?` ${u.map(p=>`#${p}`).join(" ")}`:" #保险箱";return`[加密保险箱] ${y}${k}

\`\`\`memos-vault
${s}
\`\`\``}async function S(t,e){if(!e)throw new Error("请输入解锁口令");const n=T(t);if(!n)throw new Error("未检测到有效的加密数据块");const r=n.payload.split(":");if(r.length!==4||r[0]!=="v1")throw new Error("不支持的加密版本");try{const o=h(r[1]),c=h(r[2]),a=h(r[3]),s=await g(e,o),i=await window.crypto.subtle.decrypt({name:"AES-GCM",iv:c},s,a);return new TextDecoder().decode(i)}catch{throw new Error("解锁口令错误，无法解密此保险箱笔记")}}export{N as D,M as E,$ as I,B as L,C as P,S as d,K as e,V as i,T as p};
