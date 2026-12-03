import{c as t,r as n,j as e,b as j}from"./MarkdownBody-Dk6iF5P3.js";/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const k=[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["line",{x1:"12",x2:"12",y1:"8",y2:"12",key:"1pkeuh"}],["line",{x1:"12",x2:"12.01",y1:"16",y2:"16",key:"4dfq90"}]],v=t("circle-alert",k);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const N=[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["path",{d:"m9 12 2 2 4-4",key:"dzmm74"}]],g=t("circle-check",N);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const w=[["rect",{width:"18",height:"11",x:"3",y:"11",rx:"2",ry:"2",key:"1w4ew1"}],["path",{d:"M7 11V7a5 5 0 0 1 10 0v4",key:"fwvmzm"}]],b=t("lock",w);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const f=[["path",{d:"M4 12h16",key:"1lakjw"}],["path",{d:"M4 18h16",key:"19g7jn"}],["path",{d:"M4 6h16",key:"1o0s65"}]],C=t("menu",f);/**
 * @license lucide-react v0.511.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const M=[["path",{d:"M3 6h18",key:"d0wm0j"}],["path",{d:"M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6",key:"4alrt4"}],["path",{d:"M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2",key:"v07s0e"}],["line",{x1:"10",x2:"10",y1:"11",y2:"17",key:"1uufr5"}],["line",{x1:"14",x2:"14",y1:"11",y2:"17",key:"xtxkd"}]],S=t("trash-2",M),z=({title:r="Memos · 暖光手账",subtitle:s="登录后即可安静阅读、撰写随记与管理文档",onSuccess:m})=>{const[c,x]=n.useState(""),[i,p]=n.useState(""),[o,d]=n.useState(!1),[h,l]=n.useState(null),y=async a=>{if(a.preventDefault(),!c.trim()||!i){l("请输入用户名和密码");return}d(!0),l(null);try{await j.login(c.trim(),i),m()}catch(u){l(u instanceof Error?u.message:"登录失败，请检查账号或密码")}finally{d(!1)}};return e.jsxs("div",{className:"auth-screen",children:[e.jsx("div",{className:"ambient-backdrop","aria-hidden":"true"}),e.jsxs("form",{className:"auth-card",onSubmit:y,children:[e.jsxs("div",{className:"auth-header",children:[e.jsxs("div",{className:"brand",children:[e.jsx("span",{className:"seal-dot","aria-hidden":"true"}),e.jsx("span",{children:r})]}),e.jsx("p",{className:"auth-subtitle",children:s})]}),h&&e.jsx("div",{className:"error-banner",children:h}),e.jsxs("div",{className:"field",children:[e.jsx("label",{htmlFor:"auth-username",children:"用户名"}),e.jsx("input",{id:"auth-username",name:"username",type:"text",className:"input",autoComplete:"username",autoFocus:!0,value:c,onChange:a=>x(a.target.value),placeholder:"输入用户名"})]}),e.jsxs("div",{className:"field",children:[e.jsx("label",{htmlFor:"auth-password",children:"密码"}),e.jsx("input",{id:"auth-password",name:"password",type:"password",className:"input",autoComplete:"current-password",value:i,onChange:a=>p(a.target.value),placeholder:"输入密码"})]}),e.jsxs("button",{type:"submit",className:"btn btn-primary",style:{width:"100%",height:38},disabled:o,children:[e.jsx(b,{size:14}),e.jsx("span",{children:o?"正在验证...":"登录"})]})]})]})},L=({toasts:r})=>r.length===0?null:e.jsx("div",{className:"toast-stack",role:"status","aria-live":"polite",children:r.map(s=>e.jsxs("div",{className:`toast ${s.kind==="error"?"error":""}`,children:[s.kind==="error"?e.jsx(v,{size:15}):e.jsx(g,{size:15}),e.jsx("span",{children:s.message})]},s.id))});export{z as L,C as M,L as T,S as a};
