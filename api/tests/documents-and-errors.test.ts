import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {test} from 'node:test';
import {errorFingerprint,scrubText} from '../src/lib/error-report.js';
import {documentKeyFrom,openDocument,sealDocument} from '../src/services/private-storage.js';

const key=randomBytes(32);
const object='3f1e8f6e-9d52-4c0a-9a0e-2f0d6b7c1a11';

test('un documento cifrado se abre con la misma clave y no deja el contenido a la vista',()=>{
 const data=Buffer.from('%PDF-1.4 DNI 12345678 Santino');
 const sealed=sealDocument(data,object,key);
 assert.equal(sealed.includes('Santino'),false);
 assert.equal(Buffer.from(sealed,'base64').includes(Buffer.from('12345678')),false);
 assert.deepEqual(openDocument(sealed,object,key),data);
 assert.notEqual(sealDocument(data,object,key),sealed,'cada cifrado usa un IV distinto');
});

test('no se abre con otra clave, con otro id de objeto ni si se altera un byte',()=>{
 const sealed=sealDocument(Buffer.from('contenido'),object,key);
 assert.throws(()=>openDocument(sealed,object,randomBytes(32)));
 assert.throws(()=>openDocument(sealed,'00000000-0000-4000-8000-000000000000',key));
 const raw=Buffer.from(sealed,'base64');raw[raw.length-1]=(raw[raw.length-1]??0)^1;
 assert.throws(()=>openDocument(raw.toString('base64'),object,key));
 assert.throws(()=>openDocument('AAAA',object,key));
 assert.throws(()=>sealDocument(Buffer.from('x'),object,randomBytes(16)),/32 bytes/);
});

test('la clave de los documentos sale de SECRET_KEY: 32 bytes, estable y distinta para cada secreto',()=>{
 const secret='x'.repeat(40);
 assert.equal(documentKeyFrom(secret).length,32);
 assert.deepEqual(documentKeyFrom(secret),documentKeyFrom(secret));
 assert.notDeepEqual(documentKeyFrom(secret),documentKeyFrom('y'.repeat(40)));
 const sealed=sealDocument(Buffer.from('contenido'),object,documentKeyFrom(secret));
 assert.deepEqual(openDocument(sealed,object,documentKeyFrom(secret)),Buffer.from('contenido'));
 assert.throws(()=>openDocument(sealed,object,documentKeyFrom('otro-secreto-'+'z'.repeat(30))),'con otro SECRET_KEY no se abre');
});

test('el texto de un error se limpia de correos, teléfonos, tokens y query de URLs',()=>{
 const raw='Fallo para santino@example.com tel +54 9 376 412-3456 con Bearer abcdefghijklmnop y https://movi.example/v1/x?token=secreto&id=7 jwt eyJhbGciOiJIUzI1.eyJzdWIiOiIxMjM0.firmaFirmaFirma';
 const clean=scrubText(raw,1000);
 for(const leak of ['santino@example.com','412-3456','abcdefghijklmnop','secreto','eyJhbGciOiJIUzI1'])assert.equal(clean.includes(leak),false,leak);
 assert.ok(clean.includes('[correo]')&&clean.includes('[número]')&&clean.includes('?[query]')&&clean.includes('[token]'));
 assert.equal(scrubText('z'.repeat(600),500).length,500);
 assert.equal(scrubText('a'.repeat(64),500),'[código]');
});

test('la huella agrupa el mismo error aunque cambien los números y separa los distintos',()=>{
 const a=errorFingerprint('js_error','Falló el viaje 123','at f (app.js:10:5)\nat g (app.js:20:1)');
 const b=errorFingerprint('js_error','Falló el viaje 987','at f (app.js:11:7)\nat g (app.js:21:2)');
 assert.equal(a,b);
 assert.notEqual(a,errorFingerprint('render_error','Falló el viaje 123','at f (app.js:10:5)\nat g (app.js:20:1)'));
 assert.notEqual(a,errorFingerprint('js_error','Otro mensaje','at f (app.js:10:5)'));
 assert.equal(a.length,32);
});
