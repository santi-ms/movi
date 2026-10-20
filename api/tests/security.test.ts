import test from 'node:test';
import assert from 'node:assert/strict';
import {readEnvironment} from '../src/config/environment.js';
import {countRequest,telemetrySnapshot} from '../src/lib/telemetry.js';
test('conservative retention and HTTP limits default safely and reject invalid values',()=>{
 const c=readEnvironment({MOVI_ENV:'test'});assert.equal(c.retentionEnabled,false);assert.deepEqual(c.retentionDays,{otp:1,sessions:7,quotes:1,chat:30});assert.equal(c.httpIpPerMinute,600);assert.deepEqual(c.corsOrigins,[]);
 for(const patch of [{RETENTION_CHAT_DAYS:'0'},{RETENTION_OTP_DAYS:'.5'},{HTTP_TOKEN_PER_MINUTE:'1000001'},{HTTP_IP_PER_MINUTE:'NaN'}])assert.throws(()=>readEnvironment({MOVI_ENV:'test',...patch}));
});
test('telemetry aggregates route patterns without request data',()=>{countRequest('GET','/v1/rides/:id',200,10);countRequest('GET','/v1/rides/:id',500,30);const r=telemetrySnapshot().routes['GET /v1/rides/:id']!;assert.equal(r.requests,2);assert.equal(r.errors,1);assert.equal(r.averageMs,20);assert.equal(r.maxMs,30);});
