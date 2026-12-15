import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
const sql=async q=>(await db.query(q)).rows
await db.exec(`
create role authenticated;create role anon;create role service_role;
create schema auth;create schema tech_lab_private;create schema net;
create table auth.users(id uuid primary key,raw_app_meta_data jsonb);
create table tech_lab_state(user_id uuid,payload jsonb);
create table tech_lab_catalog(id int,items jsonb);
create function auth.uid()returns uuid language sql as $$select current_setting('test.uid')::uuid$$;
create function auth.jwt()returns jsonb language sql as $$select '{"app_metadata":{"tech_lab_access":true}}'::jsonb$$;
create function tech_lab_private.is_active()returns boolean language sql as $$select current_setting('test.aal')='2'$$;
create function net.http_post(url text,body jsonb,timeout_milliseconds int)returns int language sql as $$select 1$$;
set test.uid='10000000-0000-0000-0000-000000000001';set test.aal='2';
insert into auth.users values(auth.uid(),'{"tech_lab_access":true,"tech_lab_role":"owner"}');
insert into tech_lab_catalog values(1,'[{"id":0},{"id":1},{"id":2},{"id":3}]');
insert into tech_lab_state values(auth.uid(),'{"done":{"0":true},"deleted":{"1":true},"received":{"2":true},"edits":{"3":{"url":"edited"}},"added":[{"id":"custom","url":"manual"}]}');
`)
await db.exec(fs.readFileSync('supabase/migrations/20261215080000_smart.sql','utf8').replace(/^create extension.*$/gm,''))
assert.equal((await sql('select tl_check() ok'))[0].ok,true)
assert.equal((await sql('select tl_check() ok'))[0].ok,false)
const claim=async()=> (await sql('select tl_claim(nonce) items from tech_lab_private.tl_runs'))[0].items
assert.deepEqual((await claim()).map(x=>x.url).sort(),['edited','manual'])
assert.equal(await claim(),null)
await db.exec(`select tl_record(nonce,'[{"id":"3","url":"edited","status":"in","gross":20}]',false) from tech_lab_private.tl_runs;
update tech_lab_private.tl_runs set lease=now()-interval '1 minute';
select tech_lab_private.tl_dispatch();`)
assert.deepEqual((await claim()).map(x=>x.id),['custom'])
await db.exec(`select tl_record(nonce,'[{"id":"custom","url":"manual","status":"out"}]',true) from tech_lab_private.tl_runs;
set role authenticated;`)
assert.equal((await sql('select * from tl_changes')).length,2)
await db.exec("set test.aal='1'")
assert.equal((await sql('select * from tl_prices')).length,0)
await assert.rejects(sql('select tl_check()'))
await db.exec("set test.aal='2';set test.uid='10000000-0000-0000-0000-000000000002'")
assert.equal((await sql('select * from tl_prices')).length,0)
await assert.rejects(sql('delete from tl_prices'))
console.log('DB OK')
await db.close()
