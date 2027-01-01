const {spawnSync}=require('node:child_process');
const {homedir}=require('node:os');
const {join,resolve}=require('node:path');
const {mkdirSync,lstatSync,realpathSync}=require('node:fs');
const [mode,...args]=process.argv.slice(2);
if(process.platform!=='darwin'||process.arch!=='arm64'||!['doctor','local','review','export','cancel'].includes(mode))process.exit(1);
const home=homedir(), state=join(home,'Library/Application Support/StillReview');
mkdirSync(state,{mode:0o700,recursive:true});
if(lstatSync(state).isSymbolicLink()||(lstatSync(state).mode&0o077))throw Error('Unsafe review directory permissions');
const repo=resolve(__dirname,'../..');
let input;
try{input=mode==='local'&&args.length===2?realpathSync(resolve(args[1])):state;}catch{process.stderr.write('Source unavailable.\\n');process.exit(1);}
const env={HOME:home,PATH:'/usr/bin:/bin',TSX_DISABLE_CACHE:'1',LANG:'en_US.UTF-8'};
const profile=`(version 1)(allow default)
(deny network*)
(deny file-write* (require-not (require-any (subpath (param "STATE")) (subpath "/dev"))))
(deny file-read-data (require-all (require-any (subpath "/Users") (subpath "/Volumes") (subpath "/private/tmp") (subpath "/private/var/folders"))
 (require-not (require-any (subpath (param "STATE")) (subpath (param "NODE"))
 (subpath (param "CODE")) (subpath (param "RUNTIME")) (subpath (param "INPUT"))))))
(deny file-read* (regex #"/[.]env($|[.])") (subpath (param "SSH")))`;
const vars={STATE:state,INPUT:input,CODE:repo,NODE:resolve(process.execPath,'../..'),
  RUNTIME:join(home,'Library/Application Support/StillLocal'),SSH:join(home,'.ssh')};
process.on('SIGINT',()=>{});
const result=spawnSync('/usr/bin/sandbox-exec',[
  ...Object.entries(vars).flatMap(([k,v])=>['-D',k+'='+v]),'-p',profile,
  process.execPath,'--import','tsx',join(__dirname,'src','offline.ts'),mode,...args
],{env,stdio:'inherit',cwd:repo});
if(process.stdin.isTTY)spawnSync('/bin/stty',['echo'],{stdio:'inherit'});
process.exitCode=result.status??1;
