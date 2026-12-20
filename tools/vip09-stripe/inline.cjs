const fs=require('node:fs'),path=require('node:path')
const {execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')
const [pin,dir,key]=process.argv.slice(2)
assert(/^[a-f0-9]{40}$/.test(pin))
assert(/^pk_live_[a-zA-Z0-9_]+$/.test(key),'Use the live publishable key')
const read=ref=>execFileSync('git',['show',ref],{encoding:'utf8'})
const write=(name,body)=>fs.writeFileSync(path.join(dir,name),body,{flag:'wx'})
const page=read('b48e9228de69240bc9e78439db7d725edfd7ca70:vip-09/index.html')
const content=page.match(/<section[^>]*id="private-home"[^>]*>([\s\S]*?)<\/section>/)?.[1]
assert(content?.includes('VIP <span>09</span>'))
const cfg={"name":"fj-vip09-stripe","main":"service.mjs","compatibility_date":"2026-03-01","compatibility_flags":["nodejs_compat"],"workers_dev":true,"durable_objects":{"bindings":[{"name":"ACCESS","class_name":"Vip"}]},"migrations":[{"tag":"v1","new_sqlite_classes":["Vip"]}]}
cfg.triggers={crons:['17 * * * *']}
cfg.vars={PUBLISHABLE_KEY:key,RELEASE:pin}
for(const name of ['service.mjs','billing.mjs'])write(name,read(pin+':tools/vip09-stripe/'+name))
write('bundle.mjs','export const content='+JSON.stringify(content))
write('wrangler.json',JSON.stringify(cfg,null,2))
