require('./helpers/register-ts.cjs')
const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {createHash}=require('node:crypto')
const {PGlite}=require('@electric-sql/pglite')
const {createOAuthHandlers}=require('../src/lib/mcp/oauth.ts')
const {createMcpHandler}=require('../src/lib/mcp/http.ts')
const config={origin:'https://gastos.example',resource:'https://gastos.example/api/mcp',clientId:'legacy',clientSecret:'',redirects:['https://chatgpt.com/connector_platform_oauth_redirect']}
const user='11111111-1111-4111-8111-111111111111',verifier='v'.repeat(43)
const challenge=createHash('sha256').update(verifier).digest('base64url')
const CALLBACK='https://grok.example.com/oauth/callback'
const form=(url,values,headers={})=>new Request(url,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded',...headers},body:new URLSearchParams(values)})
const json=(body,headers={})=>new Request(config.origin+'/api/mcp/oauth/register',{method:'POST',headers:{'content-type':'application/json',...headers},body:typeof body==='string'?body:JSON.stringify(body)})
async function setup(){
 const sql=new PGlite()
 await sql.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;CREATE SCHEMA auth;CREATE TABLE auth.users(id uuid primary key,encrypted_password text,banned_until timestamptz);INSERT INTO auth.users(id) VALUES('${user}');`)
 for(const n of ['20261001_mcp_oauth.sql','20261013_mcp_account_security.sql','20261019_mcp_dcr_clients.sql'])await sql.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations',n),'utf8'))
 let revoked=0
 const db={
  rpc:async(name,params)=>{try{const keys=Object.keys(params),r=await sql.query('SELECT public.'+name+'('+keys.map((k,i)=>'$'+(i+1)+(/(uris|scopes|types|ids)$/.test(k)?'::text[]':'')).join(',')+') AS result',Object.values(params));return {data:r.rows[0].result,error:null}}catch(error){return {data:null,error}}},
  from(){const q={update(){return q},eq(){return q},select(){return q},maybeSingle(){revoked++;return Promise.resolve({data:{id:'x'},error:null})}};return q},
 }
 return {sql,db,revoked:()=>revoked}
}
const handlers=(db,session={user:{id:user,email:'fixture@example.test'}})=>createOAuthHandlers(config,db,async()=>session)
const valid={client_name:'Grok Bot',redirect_uris:[CALLBACK]}

test('DCR registers a public client and returns the RFC 7591 document',async()=>{
 const {sql,db}=await setup()
 try{
  const res=await handlers(db).register(json({...valid,scope:'expenses:read',grant_types:['authorization_code'],response_types:['code'],token_endpoint_auth_method:'none'}))
  assert.equal(res.status,201);assert.equal(res.headers.get('cache-control'),'no-store')
  const body=await res.json()
  assert.match(body.client_id,/^dcr_[A-Za-z0-9_-]{32}$/);assert.equal(typeof body.client_id_issued_at,'number')
  assert.deepEqual({...body,client_id:0,client_id_issued_at:0},{client_id:0,client_id_issued_at:0,client_name:'Grok Bot',redirect_uris:[CALLBACK],grant_types:['authorization_code'],response_types:['code'],token_endpoint_auth_method:'none',scope:'expenses:read'})
  const defaults=await (await handlers(db).register(json({redirect_uris:[CALLBACK]}))).json()
  assert.deepEqual(defaults.grant_types,['authorization_code','refresh_token']);assert.deepEqual(defaults.response_types,['code']);assert.equal(defaults.token_endpoint_auth_method,'none');assert.equal(defaults.scope,'expenses:read expenses:write')
  const named=await (await handlers(db).register(json({...valid,client_name:'  <b>Evil</b>\n\u0000 Bot  '}))).json();assert.equal(named.client_name,'b Evil /b Bot')
  assert.equal((await (await handlers(db).register(json({...valid,client_name:'x'.repeat(500)}))).json()).client_name.length,100)
  const stored=await sql.query('SELECT has_table_privilege(\'anon\',\'public.mcp_dcr_clients\',\'SELECT\') AS anon,has_function_privilege(\'anon\',\'public.mcp_register_client(text,text,text[],text[],text[],text)\',\'EXECUTE\') AS fn');assert.deepEqual(stored.rows[0],{anon:false,fn:false})
 }finally{await sql.close()}
})
test('DCR rejects unsafe redirect URIs and unsupported metadata',async()=>{
 const {sql,db}=await setup()
 try{
  const o=handlers(db)
  const badUris=['http://grok.example.com/cb','javascript:alert(1)','https://grok.example.com/cb#frag','https://user:pw@grok.example.com/cb','https://localhost/cb','https://app.localhost/cb','https://127.0.0.1/cb','https://127.1/cb','https://2130706433/cb','https://10.0.0.5/cb','https://172.16.0.1/cb','https://192.168.1.1/cb','https://169.254.169.254/cb','https://0.0.0.0/cb','https://[::1]/cb','https://[fc00::1]/cb','https://[fe80::1]/cb','https://printer.local/cb','https://db.internal/cb','https://intranet/cb','myapp://callback','not a url','',42,null]
  for(const uri of badUris){const res=await o.register(json({...valid,redirect_uris:[uri]}));assert.equal(res.status,400,String(uri));assert.equal((await res.json()).error,'invalid_redirect_uri',String(uri))}
  for(const bad of [{redirect_uris:[]},{redirect_uris:'https://grok.example.com/cb'},{redirect_uris:undefined},{redirect_uris:[CALLBACK,'http://x.example.com/cb']}]){const res=await o.register(json({...valid,...bad}));assert.equal(res.status,400);assert.equal((await res.json()).error,'invalid_redirect_uri')}
  for(const bad of [{token_endpoint_auth_method:'client_secret_basic'},{token_endpoint_auth_method:'private_key_jwt'},{grant_types:['password']},{grant_types:['refresh_token']},{grant_types:[]},{response_types:['token']},{scope:'admin'},{scope:'expenses:read admin'},{scope:''},{scope:['expenses:read']},{client_name:42}]){const res=await o.register(json({...valid,...bad}));assert.equal(res.status,400,JSON.stringify(bad));assert.equal((await res.json()).error,'invalid_client_metadata',JSON.stringify(bad))}
  assert.equal((await o.register(json('{not json'))).status,400)
  assert.equal((await o.register(json('[]'))).status,400)
  assert.equal((await o.register(new Request(config.origin+'/api/mcp/oauth/register',{method:'POST',headers:{'content-type':'text/plain'},body:'{}'}))).status,415)
  assert.equal((await o.register(json({...valid,client_name:'x'.repeat(20000)}))).status,413)
  assert.equal((await sql.query('SELECT count(*)::int AS n FROM public.mcp_dcr_clients')).rows[0].n,0)
 }finally{await sql.close()}
})
test('DCR registration is rate limited per IP in the database',async()=>{
 const {sql,db}=await setup()
 try{
  const o=handlers(db),from=ip=>json(valid,{'x-real-ip':ip})
  for(let i=0;i<10;i++)assert.equal((await o.register(from('203.0.113.7'))).status,201)
  const limited=await o.register(from('203.0.113.7'));assert.equal(limited.status,429);assert.equal(limited.headers.get('retry-after'),'3600');assert.equal((await limited.json()).error,'rate_limit_exceeded')
  assert.equal((await o.register(from('203.0.113.8'))).status,201)
  assert.equal((await sql.query('SELECT count(*)::int AS n FROM public.mcp_dcr_clients')).rows[0].n,11)
 }finally{await sql.close()}
})
test('authorization server metadata advertises DCR, public clients and S256',async()=>{
 const keys=['MCP_PUBLIC_ORIGIN','MCP_CLIENT_ID','MCP_CLIENT_SECRET','MCP_REDIRECT_URIS'],saved=keys.map(k=>process.env[k])
 try{
  for(const k of keys)delete process.env[k];process.env.MCP_PUBLIC_ORIGIN=config.origin
  const meta=await (await require('../src/app/.well-known/oauth-authorization-server/route.ts').GET()).json()
  assert.equal(meta.registration_endpoint,config.origin+'/api/mcp/oauth/register');assert.deepEqual(meta.token_endpoint_auth_methods_supported,['private_key_jwt','none'])
  assert.deepEqual(meta.code_challenge_methods_supported,['S256']);assert.deepEqual(meta.scopes_supported,['expenses:read','expenses:write']);assert.deepEqual(meta.grant_types_supported,['authorization_code','refresh_token']);assert.deepEqual(meta.response_types_supported,['code'])
  const resource=await (await require('../src/app/.well-known/oauth-protected-resource/route.ts').GET()).json()
  assert.equal(resource.resource,config.resource);assert.deepEqual(resource.authorization_servers,[config.origin])
 }finally{keys.forEach((k,i)=>{if(saved[i]===undefined)delete process.env[k];else process.env[k]=saved[i]})}
})
test('DCR public client: consent, PKCE token exchange, refresh rotation, connections, MCP, revocation',async()=>{
 const {sql,db}=await setup()
 try{
  const o=handlers(db),mcp=createMcpHandler(config,db)
  const reg=async(extra={})=>(await (await o.register(json({...valid,client_name:'Grok "Bot" & <Co>',...extra}))).json())
  const grok=await reg({client_name:'Grok "Bot" & Co'}),other=await reg(),narrow=await reg({scope:'expenses:read'})
  const authParams=(c,extra={})=>new URLSearchParams({response_type:'code',client_id:c.client_id,redirect_uri:CALLBACK,state:'st',code_challenge:challenge,code_challenge_method:'S256',resource:config.resource,scope:'expenses:read expenses:write',...extra})
  const authorize=(params)=>o.authorizeGet(new Request(config.origin+'/api/mcp/oauth/authorize?'+params))
  // authorize validation: exact redirect, S256 only, resource, scopes, registered scope, unknown client
  for(const extra of [{redirect_uri:CALLBACK+'/x'},{redirect_uri:'https://evil.example/cb'},{code_challenge_method:'plain'},{code_challenge:'short'},{resource:'https://evil.example/api/mcp'},{scope:'admin'},{response_type:'token'},{client_id:'dcr_'+'A'.repeat(32)}])assert.equal((await authorize(authParams(grok,extra))).status,400,JSON.stringify(extra))
  assert.equal((await authorize(authParams(narrow))).status,400,'scope beyond the registered scope')
  assert.equal((await authorize(authParams(narrow,{scope:'expenses:read'}))).status,200)
  const consent=await authorize(authParams(grok));assert.equal(consent.status,200)
  const html=await consent.text();assert.ok(html.includes('Grok &quot;Bot&quot; &amp; Co'));assert.ok(!html.includes('Grok "Bot"'));assert.ok(!html.includes('ChatGPT'))
  assert.match(consent.headers.get('content-security-policy'),/form-action 'self' https:\/\/grok\.example\.com;/)
  const csrf=html.match(/name="csrf" value="([A-Za-z0-9_-]+)"/)[1],cookie=consent.headers.get('set-cookie').split(';')[0]
  const approve={...Object.fromEntries(authParams(grok)),csrf,decision:'approve'},url=config.origin+'/api/mcp/oauth/authorize'
  for(const headers of [{cookie},{origin:'https://evil.example',cookie},{origin:'null',cookie}])assert.equal((await o.authorizePost(form(url,approve,headers))).status,403,'browser CSRF protection stays on consent POST')
  const approved=await o.authorizePost(form(url,approve,{origin:config.origin,cookie}));assert.equal(approved.status,303)
  const cb=new URL(approved.headers.get('location'));assert.equal(cb.origin+cb.pathname,CALLBACK);assert.equal(cb.searchParams.get('state'),'st');assert.equal(cb.searchParams.get('iss'),config.origin)
  const code=cb.searchParams.get('code'),tokenUrl=config.origin+'/api/mcp/oauth/token'
  const exchange={grant_type:'authorization_code',client_id:grok.client_id,code,code_verifier:verifier,redirect_uri:CALLBACK,resource:config.resource}
  // mixed authentication, wrong client, wrong verifier/redirect: all rejected and the code stays usable
  assert.equal((await o.token(form(tokenUrl,{...exchange,client_secret:'x'.repeat(40)}))).status,401)
  assert.equal((await o.token(form(tokenUrl,{...exchange,client_assertion:'a.b.c',client_assertion_type:'urn:ietf:params:oauth:client-assertion-type:jwt-bearer'}))).status,401)
  assert.equal((await o.token(form(tokenUrl,exchange,{authorization:'Basic '+Buffer.from(grok.client_id+':x').toString('base64')}))).status,401)
  assert.equal((await o.token(form(tokenUrl,{...exchange,client_id:other.client_id}))).status,400)
  assert.equal((await o.token(form(tokenUrl,{...exchange,client_id:'dcr_'+'A'.repeat(32)}))).status,401)
  assert.equal((await o.token(form(tokenUrl,{...exchange,code_verifier:'x'.repeat(43)}))).status,400)
  assert.equal((await o.token(form(tokenUrl,{...exchange,redirect_uri:'https://grok.example.com/other'}))).status,400)
  assert.equal((await o.token(form(tokenUrl,{...exchange,resource:'https://evil.example/api/mcp'}))).status,400)
  const issued=await o.token(form(tokenUrl,exchange));assert.equal(issued.status,200);const tokens=await issued.json();assert.equal(tokens.token_type,'Bearer');assert.equal(tokens.scope,'expenses:read expenses:write')
  assert.equal((await o.token(form(tokenUrl,exchange))).status,400,'authorization code is single use')
  // MCP: no Origin (server-side client), registered callback origin, hostile origin
  const call=(token,origin)=>mcp(new Request(config.resource,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json',accept:'application/json, text/event-stream','mcp-protocol-version':'2025-06-18',...(origin?{origin}:{})},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/list',params:{}})}))
  const listed=await call(tokens.access_token);assert.equal(listed.status,200);assert.equal((await listed.json()).result.tools.length,11)
  assert.equal((await call(tokens.access_token,'https://grok.example.com')).status,200)
  assert.equal((await call(tokens.access_token,config.origin)).status,200)
  assert.equal((await call(tokens.access_token,'https://evil.example')).status,403)
  assert.equal((await call('z'.repeat(43))).status,401)
  // connections identify the client by its registered name
  const list=await (await o.connectionsGet(new Request(config.origin+'/api/mcp/connections',{headers:{accept:'application/json'}}))).json()
  assert.deepEqual(list.connections.map(c=>c.client_name),['Grok "Bot" & Co']);assert.deepEqual(list.connections[0].scopes,['expenses:read','expenses:write'])
  const page=await (await o.connectionsGet(new Request(config.origin+'/api/mcp/connections'))).text();assert.ok(page.includes('Grok &quot;Bot&quot; &amp; Co'))
  // refresh: bound to the registered client, rotates, replay revokes the grant
  const refreshUrl={grant_type:'refresh_token',resource:config.resource}
  assert.equal((await o.token(form(tokenUrl,{...refreshUrl,client_id:other.client_id,refresh_token:tokens.refresh_token}))).status,400)
  assert.equal((await o.token(form(tokenUrl,{...refreshUrl,client_id:grok.client_id,refresh_token:tokens.refresh_token,client_secret:'x'.repeat(40)}))).status,401)
  const rotated=await o.token(form(tokenUrl,{...refreshUrl,client_id:grok.client_id,refresh_token:tokens.refresh_token}));assert.equal(rotated.status,200);const next=await rotated.json()
  assert.notEqual(next.refresh_token,tokens.refresh_token);assert.equal((await call(next.access_token)).status,200)
  assert.equal((await o.token(form(tokenUrl,{...refreshUrl,client_id:grok.client_id,refresh_token:tokens.refresh_token}))).status,400,'replayed refresh token')
  assert.equal((await call(next.access_token)).status,401,'replay revokes the grant')
  // revocation by the public client
  const second=await (async()=>{const p=authParams(other),c=await authorize(p),h=await c.text(),t=h.match(/name="csrf" value="([^"]+)"/)[1],k=c.headers.get('set-cookie').split(';')[0]
   const a=await o.authorizePost(form(url,{...Object.fromEntries(p),csrf:t,decision:'approve'},{origin:config.origin,cookie:k}))
   return (await o.token(form(tokenUrl,{...exchange,client_id:other.client_id,code:new URL(a.headers.get('location')).searchParams.get('code')}))).json()})()
  const revokeUrl=config.origin+'/api/mcp/oauth/revoke'
  assert.equal((await call(second.access_token)).status,200)
  await o.revoke(form(revokeUrl,{token:second.refresh_token,client_id:grok.client_id}));assert.equal((await call(second.access_token)).status,200,'another client cannot revoke it')
  assert.equal((await o.revoke(form(revokeUrl,{token:second.refresh_token,client_id:other.client_id,client_secret:'x'.repeat(40)}))).status,401)
  assert.equal((await o.revoke(form(revokeUrl,{token:second.refresh_token,client_id:other.client_id}))).status,200);assert.equal((await call(second.access_token)).status,401)
 }finally{await sql.close()}
})
test('the fixed legacy client keeps working next to DCR clients and cannot be impersonated',async()=>{
 const {sql,db}=await setup()
 try{
  const legacy={...config,clientId:'legacy',clientSecret:'s'.repeat(40)},o=createOAuthHandlers(legacy,db,async()=>({user:{id:user,email:'f@example.test'}}))
  const p=new URLSearchParams({response_type:'code',client_id:'legacy',redirect_uri:legacy.redirects[0],state:'s',code_challenge:challenge,code_challenge_method:'S256',resource:config.resource,scope:'expenses:read'})
  const c=await o.authorizeGet(new Request(config.origin+'/api/mcp/oauth/authorize?'+p));assert.equal(c.status,200);const h=await c.text();assert.ok(h.includes('ChatGPT'))
  const csrf=h.match(/name="csrf" value="([^"]+)"/)[1],cookie=c.headers.get('set-cookie').split(';')[0]
  const a=await o.authorizePost(form(config.origin+'/api/mcp/oauth/authorize',{...Object.fromEntries(p),csrf,decision:'approve'},{origin:config.origin,cookie}))
  const code=new URL(a.headers.get('location')).searchParams.get('code'),body={grant_type:'authorization_code',client_id:'legacy',code,code_verifier:verifier,redirect_uri:legacy.redirects[0],resource:config.resource}
  assert.equal((await o.token(form(config.origin+'/api/mcp/oauth/token',body))).status,401,'legacy client still requires its secret')
  assert.equal((await o.token(form(config.origin+'/api/mcp/oauth/token',{...body,client_secret:legacy.clientSecret}))).status,200)
  const list=await (await o.connectionsGet(new Request(config.origin+'/api/mcp/connections',{headers:{accept:'application/json'}}))).json();assert.equal(list.connections.length,1);assert.equal(list.connections[0].client_name,'Cliente MCP')
 }finally{await sql.close()}
})
