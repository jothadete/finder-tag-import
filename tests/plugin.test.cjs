const {test}=require('node:test'),assert=require('assert'),cp=require('child_process'),fs=require('fs'),yaml=require('yaml');
const plist=a=>cp.execFileSync('python3',['-c','import plistlib,sys,json;sys.stdout.buffer.write(plistlib.dumps(json.loads(sys.argv[1]),fmt=plistlib.FMT_BINARY))',JSON.stringify(a)]);
const realExec=cp.execFile;
// simulated macOS disk: absolute path -> hex attribute
const disk={}; let dropOnWrite=false;
cp.execFile=(cmd,args,o,cb)=>{
 if(cmd.endsWith('find'))return cb(null,Object.keys(disk).map(p=>p+'\0').join(''),'');
 const p=args.at(-1);
 if(args[0]==='-wx'){disk[p]=args[2];return cb(null,'','')}
 if(!disk[p]){const e=new Error('x');e.code=1;return cb(e,'',`xattr: ${p}: No such xattr: ${args[1]}`)}
 cb(null,disk[p].toUpperCase().match(/.{1,32}/g).map(l=>l.match(/../g).join(' ')).join('\n')+'\n','');
};
const M=require('module'),load=M._load;M._load=(n,...a)=>load(n==='obsidian'?require.resolve('./obsidian-stub.cjs'):n,...a);
const core=require('../build/core.js'),O=require('./obsidian-stub.cjs'),P=require('../build/main.js').default;
test('plist',()=>{for(const a of [[],['Rot\n6'],['Büro & Söhne\n0','日本\n2','x'.repeat(300)],Array.from({length:40},(_,i)=>'tag'+i+'\n1')])
 assert.deepEqual(core.parseTagPlist(plist(a)),a.map(s=>s.split('\n')[0]))});
test('sanitise',()=>{for(const [i,o] of [['Wichtig','Wichtig'],['In Arbeit','InArbeit'],['in  arbeit','InArbeit'],['rot','rot'],['E-Mail privat','E-MailPrivat'],['Projekt ABC (neu)','ProjektABCNeu'],['über uns','ÜberUns'],['A / b c','A/BC'],['2024','_2024'],['Arbeit/Kunde A','Arbeit/KundeA'],['Bu\u0308ro','Büro'],['#x!','x'],['🔥','🔥'],['!!','']])assert.equal(core.toObsidianTag(i),o)});
test('existing forms',()=>{assert.deepEqual(core.currentTags('a, b #c'),['a','b','c']);assert.deepEqual(core.currentTags([null,2024,'x']),['2024','x']);assert.deepEqual(core.missingTags(['Rot'],['rot','Neu','neu','']),['Neu'])});
function app(notes){const files=Object.keys(notes).map(p=>new O.TFile(p));const split=s=>{const m=s.match(/^---\n([\s\S]*?)\n---\n/);return m?[yaml.parse(m[1])||{},s.slice(m[0].length)]:[{},s]};
 return{vault:{getRoot:()=>new O.TFolder('/'),getMarkdownFiles:()=>files,adapter:{getBasePath:()=>'/V',getFullPath:p=>'/V/'+p}},workspace:{on(){},onLayoutReady(f){f()},getActiveFile:()=>files[0]},
 metadataCache:{getFileCache:f=>{try{return{frontmatter:split(notes[f.path])[0]}}catch{return{}}}},
 fileManager:{processFrontMatter:async(f,fn)=>{const[fm,b]=split(notes[f.path]);fn(fm);notes[f.path]='---\n'+yaml.stringify(fm)+'---\n'+b;if(dropOnWrite)delete disk['/V/'+f.path]}}}}
test('end to end',async()=>{
 const h=a=>plist(a).toString('hex');
 disk['/V/Pro\u0308j/a.md']=h(['In Arbeit\n4']);disk['/V/Pro\u0308j']=h(['Kunde\n1']);disk['/V/c.md']=h(['Rot\n6']);disk['/V/bad.md']=h(['Rot\n6']);
 const notes={'Pröj/a.md':'Text\n','Pröj/sub/b.md':'---\ntitle: T\nTags: alt, kunde\n---\nB\n','Pröj/x.md':'X','c.md':'---\ntags: [rot]\n---\nC','d.md':'D','bad.md':'---\n a: [\n---\n'};
 const p=new P(app(notes));await p.onload();const root=p.app.vault.getRoot();
 O.Modal.answer=false;const orig={...notes};await p.importInto(root,true);assert.deepEqual(notes,orig);assert.equal(O.Modal.opened,1);
 O.Modal.answer=true;dropOnWrite=true;
 // on macOS getFullPath may be NFC while find reports NFD; APFS treats them alike, mirror that here
 disk['/V/Pröj/a.md']=disk['/V/Pro\u0308j/a.md'];
 await p.importInto(root,true);
 assert.equal(notes['Pröj/a.md'],'---\ntags:\n  - InArbeit\n  - Kunde\n---\nText\n');
 assert.equal(notes['Pröj/sub/b.md'],orig['Pröj/sub/b.md']);assert.match(notes['Pröj/x.md'],/- Kunde/);
 assert.equal(notes['c.md'],orig['c.md']);assert.equal(notes['d.md'],'D');assert.equal(notes['bad.md'],orig['bad.md']);
 assert.match(O.Notice.log.at(-1),/2 Notizen[\s\S]*bad\.md/);
 assert.ok(disk['/V/Pröj/a.md'],'Finder tag restored');
 const after={...notes};await p.importInto(root,true);assert.deepEqual(notes,after);
 p.settings.folders=false;assert.deepEqual((await p.plan(root)).jobs.map(j=>j.file.path),['bad.md']);
});

test('real macOS tools',{skip:process.platform!=='darwin'},async()=>{
 const os=require('os'),path=require('path');
 const run=(c,a)=>new Promise(res=>realExec(c,a,(e,stdout,stderr)=>res({code:e?e.code:0,stdout,stderr})));
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'tags-')));
 fs.mkdirSync(path.join(root,'Pröj'));const f=path.join(root,'Pröj','ä.md');fs.writeFileSync(f,'x');fs.writeFileSync(path.join(root,'none.md'),'x');
 const hex=plist(['In Arbeit\n4','Büro\n0']).toString('hex');
 await core.writeRaw(f,hex,run);await core.writeRaw(path.join(root,'Pröj'),hex,run);
 assert.deepEqual([...(await core.findTagged(root,run)).keys()].sort(),['Pröj','Pröj/ä.md']);
 assert.deepEqual(core.parseTagPlist(Buffer.from(await core.readRaw(f,run),'hex')),['In Arbeit','Büro']);
 assert.equal(await core.readRaw(path.join(root,'none.md'),run),'');
 fs.writeFileSync(f,'changed');assert.notEqual(await core.readRaw(f,run),'');
});
