import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('cloudflare/worker-terpadu-operasional-teruji.js','utf8');
const block=source.split('// BANK_WEEKLY_WEIGHING_START')[1].split('// BANK_WEEKLY_WEIGHING_END')[0];
const settings=new Map(),audits=[];
class FixedDate extends Date { static now(){return Date.parse('2026-12-10T00:00:00Z')} }
const context={Date:FixedDate,crypto:globalThis.crypto,__name:()=>{},
 one:async(db,sql,[key])=>settings.has(key)?{setting_value:settings.get(key)}:null,
 list:async(db,sql,[length,prefix])=>[...settings].filter(([k])=>k.startsWith(prefix)).map(([setting_key,setting_value])=>({setting_key,setting_value})),
 requireRole:(who,roles)=>roles.includes(who?.role)?null:{status:403},
 safeError:(error,status)=>({error,status}),json:data=>data,requestJson:async r=>r.body};
const db={prepare(sql){return {bind(...args){return {sql,args}}}},async batch(stmts){for(const {sql,args} of stmts){if(sql.startsWith('INSERT INTO app_settings'))settings.set(args[0],args[1]);else if(sql.startsWith('DELETE FROM app_settings'))settings.delete(args[0]);else if(sql.startsWith('INSERT INTO audit_log'))audits.push(args);else throw Error(sql)}}};
vm.createContext(context);vm.runInContext(block+';globalThis.schedule={readBankWeighingDay,bankWeighingDayUpdate,bankScheduleActual};',context);
const {readBankWeighingDay,bankWeighingDayUpdate,bankScheduleActual}=context.schedule;
const who={role:'superadmin',id:'test-admin'},env={DB:db};
const write=body=>bankWeighingDayUpdate({method:'POST',body},env,who);
const arr=v=>Array.from(v);
let r=await write({frequency:'monthly',weekday:0,dayOfMonth:13});
assert.equal(r.nextOccurrence,'2026-12-13');assert.equal(r.supportsExceptions,true);
r=await write({action:'move',originalDate:'2026-12-13',date:'2026-12-12'});
assert.equal(r.nextOccurrence,'2026-12-12');assert.equal(r.nextRoutineOccurrence,'2026-12-13');
assert.deepEqual(arr(r.occurrences.slice(0,3)),['2026-12-12','2027-01-13','2027-02-13']);
assert.equal(r.dayOfMonth,13);
r=await write({action:'cancel',originalDate:'2027-01-13'});
assert.deepEqual(arr(r.occurrences.slice(0,3)),['2026-12-12','2027-02-13','2027-03-13']);
r=await write({action:'add',date:'2026-12-20'});
assert.deepEqual(arr(r.occurrences.slice(0,3)),['2026-12-12','2026-12-20','2027-02-13']);
assert.equal((await write({action:'add',date:'2027-02-13'})).status,409);
assert.equal((await write({action:'move',originalDate:'2027-02-13',date:'2026-12-20'})).status,409);
assert.equal((await write({action:'cancel',originalDate:'2027-02-14'})).status,400);
assert.equal((await write({action:'add',date:'2026-12-09'})).status,400);
assert.equal((await bankWeighingDayUpdate({method:'POST',body:{action:'add',date:'2027-01-14'}},env,{role:'admin'})).status,403);
r=await write({action:'restore',kind:'routine',originalDate:'2026-12-13'});
assert.equal(r.nextOccurrence,'2026-12-13');
r=await write({action:'restore',kind:'routine',originalDate:'2027-01-13'});
r=await write({action:'restore',kind:'add',originalDate:'2026-12-20'});
assert.deepEqual(arr(r.occurrences.slice(0,3)),['2026-12-13','2027-01-13','2027-02-13']);
assert.equal(r.exceptions.length,0);assert.equal(audits.length,7);
const weekly=bankScheduleActual({frequency:'weekly',weekday:0},[{action:'move',originalDate:'2026-12-13',date:'2026-12-12'}],'2026-12-10','2027-01-01');
assert.deepEqual(arr(weekly.actual),['2026-12-12','2026-12-20','2026-12-27']);
const biweekly=bankScheduleActual({frequency:'biweekly',anchorDate:'2026-12-13',weekday:0},[{action:'cancel',originalDate:'2026-12-13',date:null}],'2026-12-10','2027-01-15');
assert.deepEqual(arr(biweekly.actual),['2026-12-27','2027-01-10']);
const monthly=bankScheduleActual({frequency:'monthly',dayOfMonth:31,weekday:0},[],'2027-01-01','2027-04-30');
assert.deepEqual(arr(monthly.actual),['2027-01-31','2027-02-28','2027-03-31','2027-04-30']);
const persisted=await readBankWeighingDay(db);assert.equal(persisted.dayOfMonth,13);
r=await write({frequency:'monthly',weekday:0,weekOfMonth:2});
assert.equal(r.supportsMonthlyWeekday,true);assert.equal(r.weekOfMonth,2);assert.equal(r.dayOfMonth,undefined);
assert.deepEqual(arr(r.occurrences.slice(0,4)),['2026-12-13','2027-01-10','2027-02-14','2027-03-14']);
r=await write({action:'move',originalDate:'2026-12-13',date:'2026-12-20'});
assert.deepEqual(arr(r.occurrences.slice(0,4)),['2026-12-20','2027-01-10','2027-02-14','2027-03-14']);
assert.equal(r.weekOfMonth,2);
assert.equal((await write({frequency:'monthly',weekday:1,weekOfMonth:2})).status,400);
assert.equal((await write({frequency:'monthly',weekday:0,weekOfMonth:5})).status,400);
const last=bankScheduleActual({frequency:'monthly',weekday:0,weekOfMonth:-1},[],'2027-01-01','2027-04-30');
assert.deepEqual(arr(last.actual),['2027-01-31','2027-02-28','2027-03-28','2027-04-25']);
console.log('BANK_WEIGHING_EXCEPTIONS_OK');
