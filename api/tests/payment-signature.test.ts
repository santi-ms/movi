import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { validPaymentSignature } from '../src/services/payment-signature.js';

test('firma de pago valida recurso, request-id, secreto y reloj', () => {
  const now = 1792357200000;
  const secret = 'synthetic-secret', requestId = 'synthetic-request', dataId = '990001';
  for (const ts of [String(now),String(now / 1000)]) {
    const hash = createHmac('sha256',secret).update(`id:${dataId};request-id:${requestId};ts:${ts};`).digest('hex');
    const signature = `ts=${ts},v1=${hash}`;
    assert.equal(validPaymentSignature(secret,signature,requestId,dataId,now),true);
    assert.equal(validPaymentSignature(secret,signature,'other',dataId,now),false);
    assert.equal(validPaymentSignature(secret,signature,requestId,'990002',now),false);
    assert.equal(validPaymentSignature('wrong',signature,requestId,dataId,now),false);
    assert.equal(validPaymentSignature(secret,signature,requestId,dataId,now+301000),false);
    assert.equal(validPaymentSignature(secret,signature,requestId,dataId,now-301000),false);
  }
});
test('firma malformada o campos faltantes se rechazan sin excepción', () => {
  for (const signature of ['', 'v1=a', 'ts=wat,v1=ab', 'ts=1792357200,v1=' + 'z'.repeat(64)]) {
    assert.equal(validPaymentSignature('secret',signature,'request','123'),false);
  }
});
