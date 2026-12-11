import {execFileSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
const dir=mkdtempSync(join(tmpdir(),'nexus-drill-'));
try {
  const key=join(dir,'identity'),bundle=join(dir,'drill.age'),source=join(dir,'exports'),target=join(dir,'restored');
  execFileSync('age-keygen',['-o',key]);
  const recipient=execFileSync('age-keygen',['-y',key],{encoding:'utf8'}).trim();
  const env={...process.env,AGE_RECIPIENT:recipient,AGE_IDENTITY:key,RESTORE_DIRECTORY:target};
  mkdirSync(source);
  for(const scope of ['PUBLIC','PRIVATE']){
    mkdirSync(join(source,scope));
    writeFileSync(join(source,scope,'fixture'),scope+' object');
    writeFileSync(join(source,scope+'.sql'),"CREATE TABLE fixture(scope TEXT); INSERT INTO fixture VALUES('"+scope+"');");
  }
  const run=(...args)=>execFileSync(process.execPath,['scripts/backup.mjs',...args],{env});
  run('seal',bundle,source);
  run('restore',bundle);
  for(const scope of ['PUBLIC','PRIVATE']){
    const db=new DatabaseSync(':memory:');db.exec(readFileSync(join(target,scope+'.sql'),'utf8'));
    assert.equal(db.prepare('SELECT scope FROM fixture').get().scope,scope);
    db.close();
    assert.equal(readFileSync(join(target,scope,'fixture'),'utf8'),scope+' object');
  }
  console.log('Recovered both fixture databases and both media directories.');
} finally {rmSync(dir,{recursive:true,force:true})}
