require('./helpers/register-ts.cjs')
const {test}=require('node:test'),assert=require('node:assert/strict')
const {mobileEntryTarget}=require('../src/lib/pwa/entry.ts')
test('mobile UA and explicit PWA entry use the server auth decision without affecting normal desktop landing',()=>{
 for(const ua of ['Android','iPhone','iPad','iPod']) {
  assert.equal(mobileEntryTarget('/',ua,false,true),'/dashboard?gasto=normal')
  assert.equal(mobileEntryTarget('/',ua,false,false),null)
  assert.equal(mobileEntryTarget('/',ua,true,false),'/auth/login')
 }
 assert.equal(mobileEntryTarget('/','Desktop',true,true),'/dashboard?gasto=normal')
 assert.equal(mobileEntryTarget('/','Desktop',true,false),'/auth/login')
 assert.equal(mobileEntryTarget('/','Desktop',false,true),null)
 assert.equal(mobileEntryTarget('/auth/login','Android',true,true),null)
})
test('crawlers with mobile UAs get the public landing, not the login redirect',()=>{
 for(const ua of [
  'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (compatible; Applebot/0.1; +http://www.apple.com/go/applebot)',
  'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.2; +https://openai.com/gptbot',
  'Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
  'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0)',
 ]) assert.equal(mobileEntryTarget('/',ua,false,false),null)
})
