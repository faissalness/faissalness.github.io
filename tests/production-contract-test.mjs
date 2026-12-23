import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { handleLegacyEqub } from "./legacy-handler.mjs";
import { handleProductionEqub } from "../backend/equb-production.mjs";
const schema=readFileSync(new URL("./production-schema.sql",import.meta.url),"utf8");
let checks=0;
function setup(handler){
 const db=new DatabaseSync(":memory:");db.exec(schema);
 const env={DB:{prepare(sql){let args=[];return{bind(...x){args=x;return this},async first(){return db.prepare(sql).get(...args)},async all(){return {results:db.prepare(sql).all(...args)}},async run(){return {meta:db.prepare(sql).run(...args)}}}},async batch(stmts){db.exec("BEGIN");try{const result=[];for(const stmt of stmts)result.push(await stmt.run());db.exec("COMMIT");return result}catch(e){db.exec("ROLLBACK");throw e}}}};
 async function req(uid,route,body,expected=200){const url=new URL("https://test.example/api/equb"+route);const request=new Request(url,{method:body?"POST":"GET",...(body?{body:JSON.stringify(body),headers:{"Content-Type":"application/json"}}:{})});const r=await handler(request,env,url,{}, {readIdentity:async()=>uid?{sub:uid,email_verified:true}:null,accountIsActive:async uid=>uid!=="inactive"});const d=await r.json();assert.equal(r.status,expected,JSON.stringify(d));checks++;return d}
 return {db,req};
}
const create={title:"Circle",description:"Community",rules:"Fixed contribution",contributionAmount:500,currency:"ETB",frequency:"weekly",maxMembers:3,passphrase:"safe passphrase"};
const join={passphrase:create.passphrase,termsAccepted:true,termsVersion:"Equb 08 Terms v1"};
{
 const {db,req}=setup(handleLegacyEqub);
 const a=await req("alice","/groups",create,201);const path="/groups/"+a.id;
 const list=await req("alice","/groups");assert.equal(list.groups[0].title,"Circle");assert.equal(list.groups[0].sequenceNumber,1);
 await req("bob",path+"/join",join,201);
 await req("alice",path+"/action",{action:"approve",targetUid:"bob"});
 await req("alice",path+"/action",{action:"post",body:"Welcome"},201);
 const room=await req("bob",path);assert.equal(room.membership.status,"active");assert.equal(room.posts[0].body,"Welcome");
 await req("bob",path+"/action",{action:"comment",body:"Hello",parentId:room.posts[0].id},201);
 assert.equal((await req("alice",path)).posts.length,2);
 db.close();
}
{
 const {db,req}=setup(handleProductionEqub);
 await req(null,"/groups",undefined,401);
 const a=await req("alice","/groups",create,201);const path="/groups/"+a.id;const action=(uid,action,more={},status=200)=>req(uid,path+"/action",{action,...more},status);
 const list=await req("alice","/groups");assert.equal(list.equbProtocol,2);assert.equal(list.groups[0].rules,undefined);
 await req("bob",path+"/join",join,201);await req("carol",path+"/join",join,201);await req("dave",path+"/join",join,409);
 await req("bob",path,undefined,403);await action("bob","post",{body:"No"},403);
 await action("alice","approve",{targetUid:"bob"});await action("alice","approve",{targetUid:"carol"});
 await action("alice","post",{body:"Hello"},201);
 const room=await req("bob",path);assert.equal(room.equbProtocol,2);
 await action("bob","comment",{parentId:"missing",body:"No"},404);
 await action("bob","comment",{parentId:room.posts[0].id,body:"Yes"},201);
 await action("bob","start",{},403);await action("alice","start");
 const initial=JSON.parse((await req("alice",path)).cycle.rotation_json);assert.deepEqual(initial.slice().sort(),["alice","bob","carol"]);
 await action("alice","start",{},409);
 await action("alice","remove",{targetUid:"bob"},409);
 await action("alice","advance_round",{},409);
 for(let cycle=1;cycle<=2;cycle++){
   for(let round=1;round<=3;round++){
     const rr=await req("alice",path);assert.equal(rr.group.cycleNumber,cycle);assert.equal(rr.cycle.round_number,round);assert.equal(rr.cycle.recipient_uid,initial[round-1]);assert.equal(rr.contributions.length,3);
     const recipient=initial[round-1];const others=initial.filter(x=>x!==recipient);
     await action(recipient,"receipt",{receiptRef:"self"+cycle+round},409);
     await action(recipient,"payout_confirm",{evidence:"Premature"},409);
     for(const payer of others){await action(payer,"receipt",{receiptRef:"test"+cycle+round+payer});await action(payer,"receipt",{receiptRef:"repeat"+cycle+round+payer},409);await action(payer,"receipt_confirm",{targetUid:payer},403);await action(recipient,"receipt_confirm",{targetUid:payer});}
     await action(recipient,"payout_confirm",{evidence:"All external contributions acknowledged"});
     if(!(cycle===2&&round===3))await action("alice","advance_round");
   }
 }
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM equb_cycles").get().n,2);
 db.close();
}
console.log("Production schema: historical adapter and compatible round handler",checks,"HTTP cases passed");
