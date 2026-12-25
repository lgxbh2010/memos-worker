import{c as a,r as t,j as e,q as N,a as v}from"./Toast-Cavp8AfM.js";/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const M=[["path",{d:"M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49",key:"ct8e1f"}],["path",{d:"M14.084 14.158a3 3 0 0 1-4.242-4.242",key:"151rxh"}],["path",{d:"M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143",key:"13bj9a"}],["path",{d:"m2 2 20 20",key:"1ooewy"}]],f=a("eye-off",M);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const w=[["path",{d:"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0",key:"1nclc0"}],["circle",{cx:"12",cy:"12",r:"3",key:"1v7zrd"}]],g=a("eye",w);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const _=[["path",{d:"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z",key:"1rqfz7"}],["path",{d:"M14 2v4a2 2 0 0 0 2 2h4",key:"tnqrlb"}],["path",{d:"M12 18v-6",key:"17g6i2"}],["path",{d:"m9 15 3 3 3-3",key:"1npd3o"}]],P=a("file-down",_);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const S=[["path",{d:"M16 5h6",key:"1vod17"}],["path",{d:"M19 2v6",key:"4bpg5p"}],["path",{d:"M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5",key:"1ue2ih"}],["path",{d:"m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21",key:"1xmnt7"}],["circle",{cx:"9",cy:"9",r:"2",key:"af1f0g"}]],q=a("image-plus",S);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const C=[["path",{d:"M21 12a9 9 0 1 1-6.219-8.56",key:"13zald"}]],H=a("loader-circle",C);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const z=[["path",{d:"M4 12h16",key:"1lakjw"}],["path",{d:"M4 18h16",key:"19g7jn"}],["path",{d:"M4 6h16",key:"1o0s65"}]],I=a("menu",z);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const E=[["path",{d:"m21 21-4.34-4.34",key:"14j7rj"}],["circle",{cx:"11",cy:"11",r:"8",key:"4ej97u"}]],D=a("search",E);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const $=[["path",{d:"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",key:"oel41y"}],["path",{d:"m9 12 2 2 4-4",key:"dzmm74"}]],L=a("shield-check",$);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const V=[["path",{d:"M3 6h18",key:"d0wm0j"}],["path",{d:"M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6",key:"4alrt4"}],["path",{d:"M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2",key:"v07s0e"}],["line",{x1:"10",x2:"10",y1:"11",y2:"17",key:"1uufr5"}],["line",{x1:"14",x2:"14",y1:"11",y2:"17",key:"xtxkd"}]],T=a("trash-2",V),A=({title:p="Memos",subtitle:m="私人知识画廊与端到端加密手账",badge:o,onSuccess:y})=>{const[c,x]=t.useState(""),[r,k]=t.useState(""),[n,j]=t.useState(!1),[i,l]=t.useState(!1),[h,d]=t.useState(null),b=async s=>{if(s.preventDefault(),!c.trim()||!r){d("请输入用户名和密码");return}l(!0),d(null);try{await v.login(c.trim(),r),y()}catch(u){d(u instanceof Error?u.message:"登录失败，请检查账号或密码")}finally{l(!1)}};return e.jsxs("div",{className:"auth-screen",children:[e.jsx("div",{className:"ambient-backdrop","aria-hidden":"true"}),e.jsxs("form",{className:"auth-card auth-card-v13",onSubmit:b,children:[e.jsxs("div",{className:"auth-header",children:[e.jsxs("div",{className:"brand auth-brand",children:[e.jsx("span",{className:"brand-mark","aria-hidden":"true",children:"M"}),e.jsx("span",{children:p}),o&&e.jsx("span",{className:"auth-brand-badge",children:o})]}),e.jsx("p",{className:"auth-subtitle",children:m})]}),h&&e.jsx("div",{className:"error-banner",children:h}),e.jsxs("div",{className:"field",children:[e.jsx("label",{htmlFor:"auth-username",children:"用户名"}),e.jsx("input",{id:"auth-username",name:"username",type:"text",className:"input",autoComplete:"username",autoFocus:!0,value:c,onChange:s=>x(s.target.value),placeholder:"输入管理员账号"})]}),e.jsxs("div",{className:"field",style:{marginBottom:22},children:[e.jsx("label",{htmlFor:"auth-password",children:"访问密码"}),e.jsxs("div",{className:"auth-pwd-wrap",children:[e.jsx("input",{id:"auth-password",name:"password",type:n?"text":"password",className:"input auth-pwd-input",autoComplete:"current-password",value:r,onChange:s=>k(s.target.value),placeholder:"输入访问密码"}),e.jsx("button",{type:"button",className:"icon-btn auth-pwd-toggle",onClick:()=>j(s=>!s),"aria-label":n?"隐藏密码":"显示密码",title:n?"隐藏密码":"显示密码",children:n?e.jsx(f,{size:15}):e.jsx(g,{size:15})})]})]}),e.jsxs("button",{type:"submit",className:"btn btn-primary auth-submit-btn",disabled:i,children:[e.jsx(N,{size:14}),e.jsx("span",{children:i?"正在验证身份…":"解锁进入书房"})]}),e.jsxs("div",{className:"auth-security-foot",children:[e.jsx(L,{size:14}),e.jsx("span",{children:"支持 AES-256-GCM 本地加密与防爆破保护"})]})]})]})};export{f as E,P as F,q as I,A as L,I as M,D as S,T,H as a,L as b,g as c};
