require('./helpers/register-ts.cjs')
const {test}=require('node:test'),assert=require('node:assert/strict'),Module=require('node:module')
Object.assign(process.env,{NEXT_PUBLIC_SUPABASE_URL:'https://fixture.invalid',NEXT_PUBLIC_SUPABASE_ANON_KEY:'synthetic-anon',SUPABASE_SERVICE_ROLE_KEY:'synthetic-service',NEXTAUTH_URL:'https://fixture.invalid'})
let user,n=0,loginId,loginFails,updates,logins,registry,revoked
const load=Module._load
Module._load=function(id,...args){
  if(id==='next-auth')return{getServerSession:async()=>user?{user:{id:user}}:null}
  if(id==='@/lib/auth/session-registry'||id==='./session-registry')return{registerAuthSession:async()=>'s',authSessionActive:async()=>true,googleAccountActive:async()=>true,sessionRegistryEnabled:()=>registry,revokeUserSessions:async who=>{revoked.push(who)}}
  if(id==='@supabase/supabase-js')return{createClient:()=>({auth:{
    signInWithPassword:async input=>{logins.push(input);return loginFails?{data:{user:null},error:{message:'bad'}}:{data:{user:{id:loginId}},error:null}},
    admin:{getUserById:async id=>({data:{user:{id,email:'real@example.invalid',user_metadata:{full_name:'Antes',last_name:'Viejo',locale:'es'}}},error:null}),updateUserById:async(id,change)=>{updates.push([id,change]);return{error:null}}},
  }})}
  return load.call(this,id,...args)}
const profile=require('../src/app/api/auth/profile/route.ts').POST,password=require('../src/app/api/auth/change-password/route.ts').POST
const {authOptions}=require('../src/lib/auth/auth.ts')
Module._load=load
// Un usuario distinto por test: el límite de intentos es por usuario.
test.beforeEach(()=>{user=loginId=`00000000-0000-4000-9000-${String(++n).padStart(12,'0')}`;loginFails=false;registry=false;updates=[];logins=[];revoked=[]})
const req=(body,headers={})=>new Request('https://fixture.invalid/x',{method:'POST',headers:{origin:'https://fixture.invalid','content-type':'application/json',...headers},body:JSON.stringify(body)})
const good={currentPassword:'la-de-antes',password:'una-clave-nueva'}

test('el nombre se guarda solo en la propia cuenta y conserva el resto de los datos',async()=>{
  const r=await profile(req({name:'  Ana Pérez ',id:'otro'}));assert.equal(r.status,200);assert.deepEqual(await r.json(),{name:'Ana Pérez'})
  assert.deepEqual(updates,[[user,{user_metadata:{full_name:'Ana Pérez',first_name:'Ana Pérez',last_name:'',locale:'es'}}]])
})
test('sin sesión, desde otro sitio, sin JSON o con datos inválidos no se toca nada',async()=>{
  const me=user
  for(const [route,ok] of [[profile,{name:'Ana'}],[password,good]]){
    user=null;assert.equal((await route(req(ok))).status,401);user=me
    assert.equal((await route(req(ok,{origin:'https://evil.invalid'}))).status,403)
    assert.equal((await route(req(ok,{'content-type':'text/plain'}))).status,415)
  }
  for(const name of ['','   ','x'.repeat(81),5])assert.equal((await profile(req({name}))).status,400)
  assert.equal((await password(req({...good,password:'corta'}))).status,400)
  assert.equal(updates.length+logins.length,0)
})
test('cambiar la contraseña exige la actual y usa el correo guardado en Supabase',async()=>{
  const r=await password(req(good));assert.equal(r.status,200);assert.deepEqual(await r.json(),{success:true,signedOut:false})
  assert.deepEqual(logins,[{email:'real@example.invalid',password:'la-de-antes'}]);assert.deepEqual(updates,[[user,{password:'una-clave-nueva'}]])
})
test('una contraseña actual equivocada, ajena o repetida no cambia nada',async()=>{
  loginFails=true;assert.equal((await password(req(good))).status,403)
  loginFails=false;loginId='otra-persona';assert.equal((await password(req(good))).status,403)
  loginId=user;assert.equal((await password(req({currentPassword:'misma-clave-larga',password:'misma-clave-larga'}))).status,400)
  assert.equal(updates.length,0)
})
test('con el registro de sesiones activo, el cambio las cierra todas y lo avisa',async()=>{
  registry=true;assert.deepEqual(await (await password(req(good))).json(),{success:true,signedOut:true});assert.deepEqual(revoked,[user])
})
test('los intentos de contraseña están limitados por usuario',async()=>{
  loginFails=true;const seen=[];for(let i=0;i<6;i++)seen.push((await password(req(good))).status)
  assert.deepEqual(seen,[403,403,403,403,403,429]);assert.equal(logins.length,5)
})
test('actualizar la sesión solo puede cambiar el nombre visible, nunca la identidad',async()=>{
  const token={id:'yo',name:'Antes',email:'yo@example.invalid',sessionId:'s',sessionStartedAt:Math.floor(Date.now()/1000)}
  const next=await authOptions.callbacks.jwt({token:{...token},trigger:'update',session:{name:' Ana ',id:'otro',email:'otro@example.invalid'}})
  const {name,...rest}=next;assert.equal(name,'Ana');assert.equal(rest.id,'yo');assert.equal(rest.email,'yo@example.invalid')
})
