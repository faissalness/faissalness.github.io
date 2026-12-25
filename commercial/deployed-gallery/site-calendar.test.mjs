import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,project,host} from './studio-fixture.mjs';
import {createCalendarEvent,cleanCalendarEvent,calendarStamp} from './asset-overrides/studio/site-utilities.mjs';
import {clean,publicProject,createPage} from './asset-overrides/studio/studio.js';
import {render,renderExport} from './asset-overrides/studio/hosted-view.mjs';
import {validate,publicFacts} from './studio.mjs';

const event={title:'Coffee, አማርኛ; café \\ brunch',date:'2027-03-26',allDay:false,time:'12:30',timeZone:'Europe/Stockholm',minutes:90,stamp:'20261225T084530Z'};
const read=html=>{const m=html.match(/data:text\/calendar;charset=utf-8;base64,([A-Za-z0-9+/=]+)/);return m?Buffer.from(m[1],'base64').toString('utf8'):''};
const data=calendarEvent=>({slug:'cafe',pageCount:1,project:{...project,calendarEvent}});
test('Calendar timed events are UTC RFC 5545, with a stable UID, CRLF and escaping',()=>{
 const c=createCalendarEvent(event,'Café');
 assert.match(c,/^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/);assert.match(c,/\r\nDTSTAMP:20261225T084530Z\r\n/);
 assert.match(c,/\r\nDTSTART:20270326T113000Z\r\nDTEND:20270326T130000Z\r\n/);
 assert.match(c,/SUMMARY:Coffee\\, አማርኛ\\; café \\\\ brunch\r\n/);
 assert.match(c,/END:VEVENT\r\nEND:VCALENDAR\r\n$/);assert.doesNotMatch(c,/ATTENDEE|ORGANIZER|METHOD:REQUEST|VALARM|PRIVATE|@example|mailto:/);
 assert.equal(c.match(/UID:[^\r]+/)[0],createCalendarEvent({...event,stamp:'20261225T084531Z'},'Café').match(/UID:[^\r]+/)[0]);
 assert.match(createCalendarEvent({...event,date:'2027-07-26'},'Café'),/DTSTART:20270726T103000Z/);
 assert.match(createCalendarEvent({...event,timeZone:'Africa/Addis_Ababa'},'Café'),/DTSTART:20270326T093000Z/);
 assert.match(createCalendarEvent({...event,timeZone:'Asia/Kolkata'},'Café'),/DTSTART:20270326T070000Z/);
 assert.match(calendarStamp(),/^\d{8}T\d{6}Z$/);
 const long=createCalendarEvent({...event,title:'አ'.repeat(100)},'Café');
 for(const line of long.split('\r\n'))assert(Buffer.byteLength(line)<=75);
 assert.match(long.replace(/\r\n /g,''),new RegExp('SUMMARY:'+'አ'.repeat(100)));
});
test('All-day date is exclusive next day and invalid dates, DST, injection, and private fields fail closed',()=>{
 const allDay={...event,date:'2028-02-29',allDay:true};
 const c=createCalendarEvent(allDay);assert.match(c,/DTSTART;VALUE=DATE:20280229\r\nDTEND;VALUE=DATE:20280301/);
 assert.match(createCalendarEvent({...allDay,date:'2027-12-31'}),/DTEND;VALUE=DATE:20280101/);
 for(const bad of [{date:'2027-02-29'},{date:'2027-03-28',time:'02:30'},{date:'2027-10-31',time:'02:30'},{timeZone:'not/a-zone'},{time:'24:00'},{minutes:4},{minutes:1441},{title:'Meeting\r\nATTENDEE:bad'},{title:'https://example.net'},{stamp:'20270230T084530Z'},{title:''},{privateNotes:'secret'},{allDay:'true'}]){
  assert.equal(cleanCalendarEvent({...event,...bad}),null,JSON.stringify(bad));
  assert.equal(createCalendarEvent({...event,...bad}),'');
  assert.throws(()=>validate(data({...event,...bad})),/Invalid public calendar event/);
 }
});
test('Opt-in only; public project drops invalid/incomplete events and strips private draft fields',()=>{
 const old=publicProject(project);assert(!('calendarEvent' in old));
 assert.equal(render(project,'cafe'),render({...project,calendarEvent:null},'cafe'));
 assert(!('calendarEvent' in publicProject({...project,calendarEvent:{...event,date:''}})));
 assert.equal(clean({...project,calendarEvent:{...event,date:''}}).calendarEvent.date,'');
 const safe=publicProject({...project,calendarEvent:event,notes:'PRIVATE-DO-NOT-PUBLISH',pages:42});
 assert.deepEqual(safe.calendarEvent,cleanCalendarEvent(event));assert(!('notes' in safe));assert(!('pages' in safe));
 assert.deepEqual(validate(data(safe.calendarEvent)).calendarEvent,safe.calendarEvent);
 assert.match(JSON.stringify(publicFacts(safe)),/Event.*Coffee, አማርኛ/);
 assert.doesNotMatch(JSON.stringify(publicFacts(safe)),/PRIVATE-DO-NOT-PUBLISH/);
 const publicPage={...safe,notes:'PRIVATE-DO-NOT-PUBLISH',uid:'secret-owner',contact:'contact@example.net'};
 for(const html of [render(publicPage,'cafe'),renderExport(publicPage,false),createPage(publicPage)]){
  assert.match(html,/Add to calendar/);assert.match(html,/download="event\.ics"/);assert.match(html,/Coffee, አማርኛ; café/);
  assert.doesNotMatch(html,/<script\b|<form\b|<iframe\b|PRIVATE-DO-NOT-PUBLISH|secret-owner/);
  assert.equal(read(html),createCalendarEvent(event,safe.name));assert.doesNotMatch(read(html),/contact@example|PRIVATE|secret-owner/);
 }
});
test('Actual hosted/public Worker publishes calendar and keeps public pages inert',async()=>{
 const f=fixture();assert.equal((await f.publish('alice','calendar',{project:publicProject({...project,calendarEvent:event,notes:'PRIVATE'})})).status,200);
 const r=await f.view('calendar');assert.equal(r.status,200);assert.match(r.headers.get('Content-Security-Policy'),/default-src 'none'/);
 const body=await r.text();assert.equal(read(body),createCalendarEvent(event,project.name));assert.doesNotMatch(body,/PRIVATE|alice|<script|<form/);
});

test('Same-slug editor loads and preserves public calendar event, allows explicit removal without billing',async()=>{
 const f=fixture(),draft=publicProject({...project,calendarEvent:event});
 assert.equal((await f.publish('alice','calendar',{project:draft})).status,200);
 const req=(data,uid='alice')=>f.w.fetch(new Request(host+'/studio/sites/calendar',{method:data?'POST':'GET',headers:{Origin:host,Authorization:'Bearer '+uid,...(data?{'Content-Type':'application/json'}:{})},body:data?JSON.stringify(data):undefined}),f.e);
 assert.equal((await req(null,'bob')).status,404);
 const initial=await (await req()).json();assert.deepEqual(initial.project.calendarEvent,cleanCalendarEvent(event));
 const edit=(snapshot,project)=>({operation:'update',confirm:true,pageCount:1,project,projectRevision:snapshot.projectRevision,visibilityRevision:snapshot.site.visibilityRevision});
 assert.equal((await req(edit(initial,{...initial.project,tagline:'Edited public content'}))).status,200);
 const updated=await (await req()).json();assert.deepEqual(updated.project.calendarEvent,initial.project.calendarEvent);
 assert.match(await(await f.view('calendar')).text(),/Add to calendar/);
 const {calendarEvent,...without}=updated.project;
 assert.equal((await req(edit(updated,without))).status,200);
 assert(!('calendarEvent' in (await(await req()).json()).project));assert.doesNotMatch(await(await f.view('calendar')).text(),/Add to calendar/);
 assert.equal(f.sql.prepare('SELECT COUNT(*) n FROM merchant_orders').get().n,0);
});
