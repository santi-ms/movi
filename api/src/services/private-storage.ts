import {createHash,randomUUID} from 'node:crypto';
import {env} from '../env.js';
import {ApiError} from '../lib/errors.js';
export interface PrivateStorage {put(key:string,data:Buffer,mime:string,owner:string):Promise<void>;get(key:string):Promise<{data:Buffer;mime:string}|null>;remove(key:string):Promise<void>}
/** Ephemeral mock, deliberately unavailable on Vercel/demo/production. No files/secrets on disk. */
const objects=new Map<string,{data:Buffer;mime:string;expires:number;owner:string}>();
function prune(){for(const [k,v]of objects)if(v.expires<Date.now())objects.delete(k);}
export const memoryPrivateStorage:PrivateStorage={
 async put(key,data,mime,owner){prune();if([...objects.values()].reduce((n,v)=>n+v.data.length,0)+data.length>50*1024*1024)throw new ApiError(503,'storage_capacity','Almacenamiento de prueba lleno.');objects.set(key,{data,mime,owner,expires:Date.now()+10*60_000});},
 async get(key){prune();return objects.get(key)??null;},async remove(key){objects.delete(key);}
};
export function forgetPrivateDocuments(owner:string){for(const [key,obj]of objects)if(obj.owner===owner)objects.delete(key);}
export function privateStorage():PrivateStorage{
 if(!['test','development'].includes(env.mode)||env.hosted)throw new ApiError(503,'document_storage_unconfigured','Documentos privados todavía no habilitados.');
 return memoryPrivateStorage;
}
export function inspectDocument(mime:string,base64:string){
 if(base64.length>7*1024*1024||!/^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64))throw new ApiError(400,'invalid_document','Documento inválido.');
 const data=Buffer.from(base64,'base64');
 if(!data.length||data.length>5*1024*1024)throw new ApiError(413,'document_too_large','Máximo 5 MB.');
 const valid=mime==='application/pdf'?data.subarray(0,5).toString()==='%PDF-':mime==='image/png'?data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):mime==='image/jpeg'?data[0]===255&&data[1]===216&&data[2]===255:false;
 if(!valid)throw new ApiError(400,'invalid_document','El formato no coincide con el contenido.');
 return {data,key:randomUUID(),digest:createHash('sha256').update(data).digest('hex')};
}
