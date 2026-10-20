import {readdirSync} from 'node:fs';import {spawnSync} from 'node:child_process';
const files=readdirSync('tests').filter(f=>f.endsWith('.test.ts')).sort().map(f=>'tests/'+f);
const result=spawnSync(process.execPath,['--import','tsx','--test',...files],{stdio:'inherit'});
if(result.error)throw result.error;process.exit(result.status??1);
