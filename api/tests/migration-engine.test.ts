import {test} from 'node:test';
import assert from 'node:assert/strict';
import {splitStatements,checksum} from '../db/migration-engine.js';
test('SQL: cuerpos dollar, strings, identificadores y comentarios con punto y coma',()=>{
  const sql=`-- inicio;\ncreate function demo() returns void language plpgsql as $fn$ begin perform ';'; end; $fn$;
    /* externo; /* anidado; */ fin */ select 'it''s;ok', "a;b"; select E'escape\\\';value';`;
  const parts=splitStatements(sql);assert.equal(parts.length,3);
  assert.ok(parts[0]!.includes('end;'));assert.ok(parts[1]!.includes('it\'\'s;ok'));
  assert.equal(splitStatements("select 'backslash\\'; select 2;").length,2);
});
test('SQL incompleto falla antes de tocar DB y checksum normaliza CRLF',()=>{
  for(const sql of ["select 'x",'select "x','/* x','do $$ begin'])assert.throws(()=>splitStatements(sql));
  assert.equal(checksum('a\r\nb'),checksum('a\nb'));assert.notEqual(checksum('a'),checksum('b'));
});
