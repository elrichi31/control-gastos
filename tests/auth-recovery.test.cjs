require('./helpers/register-ts.cjs')
const {test}=require('node:test'),assert=require('node:assert/strict'),Module=require('node:module')
Object.assign(process.env,{NEXT_PUBLIC_SUPABASE_URL:'https://provider.invalid',NEXT_PUBLIC_SUPABASE_ANON_KEY:'synthetic-public',SUPABASE_SERVICE_ROLE_KEY:'synthetic-service',NEXTAUTH_URL:'https://app.invalid'})
let calls,resetError,resendError,userForToken,updateError
const reset=()=>{calls={reset:[],resend:[],update:[]};resetError=null;resendError=null;userForToken={id:'u1'};updateError=null}
reset()
const originalLoad=Module._load
Module._load=function(id,...args){if(id==='@supabase/supabase-js')return{createClient:(url,key)=>({auth:{
  resetPasswordForEmail:async(email,opts)=>{calls.reset.push({email,opts});return{error:resetError}},
  resend:async(input)=>{calls.resend.push(input);return{error:resendError}},
  getUser:async(token)=>userForToken&&token==='valid-token-valid-token-1'?{data:{user:userForToken},error:null}:{data:{user:null},error:{message:'bad'}},
  admin:{updateUserById:async(id,attrs)=>{calls.update.push({id,attrs,key});return{error:updateError}}},
}})};return originalLoad.call(this,id,...args)}
const forgot=require('../src/app/api/auth/forgot-password/route.ts').POST
const resend=require('../src/app/api/auth/resend-confirmation/route.ts').POST
const resetRoute=require('../src/app/api/auth/reset-password/route.ts').POST
Module._load=originalLoad
const {NextRequest}=require('next/server')
let ip=0
const req=(path,body,address=`10.1.0.${++ip}`)=>new NextRequest('https://untrusted.invalid/api/auth/'+path,{method:'POST',headers:{'content-type':'application/json','x-forwarded-for':address},body:typeof body==='string'?body:JSON.stringify(body)})
test.beforeEach(reset)

test('forgot-password uses the configured origin and answers the same for any account',async()=>{
  const ok=await forgot(req('forgot-password',{email:' User@Example.invalid '}));assert.equal(ok.status,200)
  assert.equal(calls.reset[0].email,'user@example.invalid');assert.equal(calls.reset[0].opts.redirectTo,'https://app.invalid/auth/login')
  resetError={message:'User not found'};const missing=await forgot(req('forgot-password',{email:'nobody@example.invalid'}))
  assert.equal(missing.status,200);assert.deepEqual(await missing.json(),await (await forgot(req('forgot-password',{email:'other@example.invalid'}))).json())
})
test('forgot-password and resend reject bad input without calling the provider',async()=>{
  for(const body of [null,{},{email:'bad'},'{bad json']){assert.equal((await forgot(req('forgot-password',body))).status,400);assert.equal((await resend(req('resend-confirmation',body))).status,400)}
  assert.equal(calls.reset.length+calls.resend.length,0)
})
test('resend-confirmation asks for a signup email pointing at the login page',async()=>{
  assert.equal((await resend(req('resend-confirmation',{email:'new@example.invalid'}))).status,200)
  assert.equal(calls.resend[0].type,'signup');assert.equal(calls.resend[0].options.emailRedirectTo,'https://app.invalid/auth/login')
})
test('mail per recipient is capped silently, so nothing is revealed or bombed',async()=>{
  const statuses=[];for(let i=0;i<5;i++)statuses.push((await forgot(req('forgot-password',{email:'victim@example.invalid'}))).status)
  assert.deepEqual(statuses,[200,200,200,200,200]);assert.equal(calls.reset.length,3)
})
test('mail per IP is rate limited',async()=>{
  const results=[];for(let i=0;i<10;i++)results.push((await resend(req('resend-confirmation',{email:`u${i}@example.invalid`},'203.0.113.50'))).status)
  assert.deepEqual(results.slice(0,8),Array(8).fill(200));assert.deepEqual(results.slice(8),[429,429])
})
test('reset-password changes the password only for a valid recovery token',async()=>{
  const ok=await resetRoute(req('reset-password',{accessToken:'valid-token-valid-token-1',password:'new-password'}));assert.equal(ok.status,200)
  assert.equal(calls.update[0].id,'u1');assert.equal(calls.update[0].attrs.password,'new-password');assert.equal(calls.update[0].key,'synthetic-service')
  const bad=await resetRoute(req('reset-password',{accessToken:'invalid-token-invalid-token',password:'new-password'}));assert.equal(bad.status,400);assert.equal(calls.update.length,1)
  assert.equal((await resetRoute(req('reset-password',{accessToken:'valid-token-valid-token-1',password:'short'}))).status,400);assert.equal((await resetRoute(req('reset-password',{accessToken:'valid-token-valid-token-1',password:'123456789'}))).status,400);assert.equal(calls.update.length,1)
})
test('reset-password does not leak provider details',async()=>{
  updateError={message:'private diagnostic'};const r=await resetRoute(req('reset-password',{accessToken:'valid-token-valid-token-1',password:'new-password'}))
  assert.equal(r.status,400);assert.doesNotMatch(JSON.stringify(await r.json()),/private diagnostic/)
})
