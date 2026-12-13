require('./helpers/register-ts.cjs')
const {test}=require('node:test'),assert=require('node:assert/strict')
const {readConfirmationHash}=require('../src/lib/auth/confirmation-hash.ts')
const jwt=payload=>`h.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.s`
test('signup confirmation link is recognised and prefills the email',()=>{
  assert.deepEqual(readConfirmationHash(`#access_token=${jwt({email:'ana@example.invalid'})}&refresh_token=r&type=signup`),{kind:'confirmed',email:'ana@example.invalid'})
})
test('an unreadable token still confirms, just without an email',()=>{
  assert.deepEqual(readConfirmationHash('#access_token=garbage&type=signup'),{kind:'confirmed',email:''})
})
test('expired and failed links are told apart',()=>{
  assert.deepEqual(readConfirmationHash('#error=access_denied&error_code=otp_expired'),{kind:'expired'})
  assert.deepEqual(readConfirmationHash('#error=server_error'),{kind:'failed'})
})
test('recovery link yields the token and prefills the email',()=>{
  const token=jwt({email:'ana@example.invalid'})
  assert.deepEqual(readConfirmationHash(`#access_token=${token}&type=recovery`),{kind:'recovery',accessToken:token,email:'ana@example.invalid'})
})
test('anything else is not a confirmation, so no welcome appears',()=>{
  for(const hash of ['','#','#access_token=x&type=magiclink','#type=signup','#foo=bar'])assert.equal(readConfirmationHash(hash),null,hash)
})
