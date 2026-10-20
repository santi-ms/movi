import {spawnSync} from 'node:child_process';
const suites=process.argv.slice(2);const selected=suites.length?suites:['otp','sessions','privacy','schema','migrations','consistency','review','social','driver'];
for(const suite of selected){
 const start=Date.now();const result=spawnSync(process.execPath,['--import','tsx','scripts/run-integration.ts',suite],{encoding:'utf8',maxBuffer:8*1024*1024});
 if(result.status!==0){console.error(`FAIL ${suite}: exit ${result.status}. Repetir esa suite individualmente para diagnóstico.`);process.exit(1);}
 const summary=(result.stdout??'').split(/\r?\n/).filter(s=>/PASS|OK|pasaron|escenarios|Fixtures|Schema|Ledger/.test(s)&&!s.startsWith('{')).slice(-3);
 console.log(`${suite}: PASS (${Date.now()-start} ms) ${summary.join(' | ')}`);
}
