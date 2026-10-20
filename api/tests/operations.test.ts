import test from 'node:test';import assert from 'node:assert/strict';
import {readEnvironment} from '../src/config/environment.js';
import {decisionSchema} from '../src/services/driver-review.js';
import {inspectDocument} from '../src/services/private-storage.js';
test('operación: acceso solo test y período configurable acotado; soporte iniciado apagado',()=>{
 assert.equal(readEnvironment({MOVI_ENV:'test'}).opsTestBootstrap,false);
 assert.equal(readEnvironment({MOVI_ENV:'test'}).opsAllowInProgressCancel,false);
 assert.throws(()=>readEnvironment({MOVI_ENV:'production',OPS_TEST_BOOTSTRAP:'true'}));
 assert.throws(()=>readEnvironment({MOVI_ENV:'test',SETTLEMENT_PERIOD_DAYS:'0.5'}));
 assert.equal(readEnvironment({MOVI_ENV:'test',SETTLEMENT_PERIOD_DAYS:'14'}).settlementPeriodDays,14);
});
test('motivos cerrados y documento consistente con MIME, límite y base64',()=>{
 assert.equal(decisionSchema.safeParse({status:'rejected',reasonCode:'other'}).success,false);
 assert.equal(decisionSchema.safeParse({status:'rejected',reasonCode:'unknown',text:'Motivo extendido'}).success,false);
 const pdf=Buffer.from('%PDF-1.4\nSynthetic').toString('base64');assert.equal(inspectDocument('application/pdf',pdf).data.length,18);
 assert.throws(()=>inspectDocument('image/png',pdf));assert.throws(()=>inspectDocument('application/pdf','%%'));
 assert.throws(()=>inspectDocument('application/pdf',''));assert.throws(()=>inspectDocument('application/pdf','A'.repeat(8*1024*1024)));
});
