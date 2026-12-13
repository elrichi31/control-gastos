require('./helpers/register-ts.cjs')
const {test}=require('node:test'),assert=require('node:assert/strict'),Module=require('node:module')
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222'
Object.assign(process.env,{NEXT_PUBLIC_SUPABASE_URL:'https://fixture.invalid',NEXT_PUBLIC_SUPABASE_ANON_KEY:'synthetic-anon',SUPABASE_SERVICE_ROLE_KEY:'synthetic-service',NEXTAUTH_URL:'https://fixture.invalid'})
let sessionUser,loginUserId,loginFails,deleteError,deleted,logins
const reset=()=>{sessionUser=owner;loginUserId=owner;loginFails=false;deleteError=null;deleted=[];logins=[]}
reset()
const load=Module._load
Module._load=function(id,...args){
  if(id==='next-auth')return{getServerSession:async()=>sessionUser?{user:{id:sessionUser}}:null}
  if(id==='@supabase/supabase-js')return{createClient:(url,key)=>({auth:{
    signInWithPassword:async input=>{logins.push(input);return loginFails?{data:{user:null},error:{message:'bad'}}:{data:{user:{id:loginUserId}},error:null}},
    admin:{getUserById:async id=>({data:{user:{id,email:'real@example.invalid'}},error:null}),deleteUser:async id=>{deleted.push(id);return{error:deleteError}}},
  }})}
  return load.call(this,id,...args)}
const {POST}=require('../src/app/api/auth/delete-account/route.ts')
Module._load=load
const req=(body={password:'secret'},origin='https://fixture.invalid')=>new Request('https://fixture.invalid/api/auth/delete-account',{method:'POST',headers:{'content-type':'application/json',...(origin?{origin}:{})},body:typeof body==='string'?body:JSON.stringify(body)})
let n=0
// Un usuario distinto por test: el límite de intentos es por usuario y no debe filtrarse entre casos.
const fresh=()=>`00000000-0000-4000-8000-${String(++n).padStart(12,'0')}`
test.beforeEach(()=>{reset();sessionUser=loginUserId=fresh()})

test('deletes the signed-in account after re-checking its password with the email stored in Supabase',async()=>{
  const r=await POST(req());assert.equal(r.status,200);assert.deepEqual(deleted,[sessionUser]);assert.equal(logins[0].email,'real@example.invalid');assert.equal(logins[0].password,'secret')
})
test('anonymous, foreign-origin and non-JSON requests never reach the database',async()=>{
  const me=sessionUser;sessionUser=null;assert.equal((await POST(req())).status,401)
  sessionUser=me;assert.equal((await POST(req(undefined,'https://evil.invalid'))).status,403);assert.equal((await POST(req(undefined,''))).status,403)
  assert.equal((await POST(new Request('https://fixture.invalid/x',{method:'POST',headers:{origin:'https://fixture.invalid','content-type':'text/plain'},body:'{}'}))).status,415)
  assert.equal(deleted.length+logins.length,0)
})
test('wrong password or a password of another user deletes nothing',async()=>{
  loginFails=true;assert.equal((await POST(req())).status,403)
  loginFails=false;loginUserId=other;assert.equal((await POST(req())).status,403);assert.equal(deleted.length,0)
})
test('missing password is rejected without a login attempt',async()=>{
  for(const body of [{},{password:''},'{bad json'])assert.equal((await POST(req(body))).status,400)
  assert.equal(logins.length,0)
})
test('provider failure is reported without leaking details',async()=>{
  deleteError={message:'private diagnostic'};const r=await POST(req());assert.equal(r.status,503);assert.doesNotMatch(JSON.stringify(await r.json()),/private diagnostic/)
})
test('password guesses are rate limited per user',async()=>{
  sessionUser='33333333-3333-4333-8333-333333333333';loginFails=true;const results=[]
  for(let i=0;i<7;i++)results.push((await POST(req())).status)
  assert.deepEqual(results,[403,403,403,403,403,429,429]);assert.equal(logins.length,5)
})
