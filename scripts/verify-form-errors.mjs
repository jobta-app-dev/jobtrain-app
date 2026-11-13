import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

function load(path, dependencies) {
  const exports = {};
  const code = ts.transpileModule(readFileSync(path,'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  new Function('require','exports',code)(name => {
    if (name in dependencies) return dependencies[name];
    if (name.startsWith('@/components/ui/') || name === 'lucide-react') return new Proxy({}, {get:(_,key)=>String(key)});
    throw new Error(`Unexpected import ${name}`);
  },exports);
  return exports;
}
const jsx = (type,props)=>({type,props});
const runtime = {'react/jsx-runtime':{jsx,jsxs:jsx}};
const failedRequest = async()=>{throw new Error('Simulated response loss');};
for(const [path,component,actionModule,actionName,props,guidance] of [
  ['components/student/check-in-form.tsx','CheckInForm','@/app/student/actions','checkInAction',{},/Refresh.*attendance/],
  ['components/workspace/profile-form.tsx','ProfileForm','@/app/profile/actions','updateOwnProfile',{name:'Test',email:'test@mail.com'},/Refresh.*profile/],
]) {
  let handler;
  let request = failedRequest;
  const componentModule=load(path,{...runtime,react:{useActionState:fn=>{handler=fn;return [{message:''},()=>{},false];}},'@/lib/action-state':{emptyActionState:{ok:false,message:''}},[actionModule]:{[actionName]:(...args)=>request(...args)}});
  componentModule[component](props);
  const result=await handler({},new FormData());
  assert.equal(result.ok,false); assert.match(result.message,guidance);
  const success={ok:true,message:'Saved'};request=async()=>success;
  assert.equal(await handler({},new FormData()),success);
}
let submitted;
let transition;
let message;
let destination;
let request=failedRequest;
const reset=load('components/auth/reset-password.tsx',{...runtime,react:{useState:()=>['',value=>{message=value;}],useTransition:()=>[false,fn=>{transition=fn();}]},'next/link':{default:'Link'},'next/navigation':{useRouter:()=>({replace:value=>{destination=value;}})},sonner:{toast:{success:()=>{},error:()=>{}}},'@/app/reset-password/actions':{updateOwnPassword:value=>{submitted=value;return request();}}});
const tree=reset.ResetPassword({available:true,invalid:false});
function findForm(node){if(!node)return null;if(Array.isArray(node))return node.map(findForm).find(Boolean);if(node.type==='form')return node;return findForm(node.props?.children);}
const form=findForm(tree);assert.ok(form);
const OriginalFormData=globalThis.FormData;
try {
  globalThis.FormData=class{get(){return 'test-password-123';}};
  form.props.onSubmit({preventDefault(){},currentTarget:{}});await transition;
  assert.match(message,/Try signing in with your new password/);assert.equal(destination,undefined);
  assert.equal(submitted,'test-password-123');
  request=async()=>({ok:true,message:'Updated',home:'/student/today'});
  form.props.onSubmit({preventDefault(){},currentTarget:{}});await transition;
  assert.equal(destination,'/student/today');
} finally {globalThis.FormData=OriginalFormData;}
const action=load('app/reset-password/actions.ts',{'@/lib/supabase/server':{createClient:()=>{throw new Error('Invalid input must not contact Auth');}},'@/lib/roles':{homeForProfile:()=>'/student/today'}});
for(const value of [null,undefined,123,{},'short','x'.repeat(73)]) assert.equal((await action.updateOwnPassword(value)).ok,false);
console.log('PASS response loss returns check-in/profile guidance and uncertain password guidance; success paths remain intact; malformed passwords never reach Auth');
