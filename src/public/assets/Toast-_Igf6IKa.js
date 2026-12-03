import{c as a,r as n,j as e,b as k}from"./MarkdownBody-D3E24iMI.js";/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const j=[["path",{d:"m12 19-7-7 7-7",key:"1l729n"}],["path",{d:"M19 12H5",key:"x3x0zl"}]],S=a("arrow-left",j);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const N=[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["line",{x1:"12",x2:"12",y1:"8",y2:"12",key:"1pkeuh"}],["line",{x1:"12",x2:"12.01",y1:"16",y2:"16",key:"4dfq90"}]],v=a("circle-alert",N);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const w=[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["path",{d:"m9 12 2 2 4-4",key:"dzmm74"}]],f=a("circle-check",w);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const g=[["rect",{width:"18",height:"11",x:"3",y:"11",rx:"2",ry:"2",key:"1w4ew1"}],["path",{d:"M7 11V7a5 5 0 0 1 10 0v4",key:"fwvmzm"}]],b=a("lock",g);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const _=[["path",{d:"M4 12h16",key:"1lakjw"}],["path",{d:"M4 18h16",key:"19g7jn"}],["path",{d:"M4 6h16",key:"1o0s65"}]],z=a("menu",_);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const M=[["path",{d:"M3 6h18",key:"d0wm0j"}],["path",{d:"M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6",key:"4alrt4"}],["path",{d:"M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2",key:"v07s0e"}],["line",{x1:"10",x2:"10",y1:"11",y2:"17",key:"1uufr5"}],["line",{x1:"14",x2:"14",y1:"11",y2:"17",key:"xtxkd"}]],L=a("trash-2",M),$=({title:r="Memos · 私人书房",subtitle:s="登录后即可安静阅读、撰写随记与管理文档",onSuccess:m})=>{const[c,x]=n.useState(""),[l,p]=n.useState(""),[o,d]=n.useState(!1),[h,i]=n.useState(null),y=async t=>{if(t.preventDefault(),!c.trim()||!l){i("请输入用户名和密码");return}d(!0),i(null);try{await k.login(c.trim(),l),m()}catch(u){i(u instanceof Error?u.message:"登录失败，请检查账号或密码")}finally{d(!1)}};return e.jsx("div",{className:"auth-screen",children:e.jsxs("form",{className:"auth-card",onSubmit:y,children:[e.jsxs("div",{className:"auth-header",children:[e.jsxs("div",{className:"brand",children:[e.jsx("span",{className:"seal-dot","aria-hidden":"true"}),e.jsx("span",{children:r})]}),e.jsx("p",{className:"auth-subtitle",children:s})]}),h&&e.jsx("div",{className:"error-banner",children:h}),e.jsxs("div",{className:"field",children:[e.jsx("label",{htmlFor:"auth-username",children:"用户名"}),e.jsx("input",{id:"auth-username",name:"username",type:"text",className:"input",autoComplete:"username",autoFocus:!0,value:c,onChange:t=>x(t.target.value),placeholder:"输入用户名"})]}),e.jsxs("div",{className:"field",children:[e.jsx("label",{htmlFor:"auth-password",children:"密码"}),e.jsx("input",{id:"auth-password",name:"password",type:"password",className:"input",autoComplete:"current-password",value:l,onChange:t=>p(t.target.value),placeholder:"输入密码"})]}),e.jsxs("button",{type:"submit",className:"btn btn-primary",style:{width:"100%",height:38},disabled:o,children:[e.jsx(b,{size:14}),e.jsx("span",{children:o?"正在验证...":"登录"})]})]})})},E=({toasts:r})=>r.length===0?null:e.jsx("div",{className:"toast-stack",role:"status","aria-live":"polite",children:r.map(s=>e.jsxs("div",{className:`toast ${s.kind==="error"?"error":""}`,children:[s.kind==="error"?e.jsx(v,{size:15}):e.jsx(f,{size:15}),e.jsx("span",{children:s.message})]},s.id))});export{S as A,$ as L,z as M,E as T,L as a};
