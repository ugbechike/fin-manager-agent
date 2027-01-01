const {join}=require('node:path');
const {copyFileSync,constants,readdirSync,lstatSync,unlinkSync}=require('node:fs');

// The worker can write only inside StillReview. Publish its encrypted output after it exits.
function publish(stage,directory){
  const source=lstatSync(stage);
  if(!source.isFile()||source.nlink!==1||source.size>4000000||!source.size)throw Error();
  let number=0;
  for(const name of readdirSync(directory)){
    const match=/^Still-(\d{4,9})\.json$/i.exec(name);
    if(match)number=Math.max(number,Number(match[1]));
  }
  while(++number<=999999999){
    const file=join(directory,'Still-'+String(number).padStart(4,'0')+'.json');
    try{
      copyFileSync(stage,file,constants.COPYFILE_EXCL);
      unlinkSync(stage);
      return file;
    }catch(error){if(error.code!=='EEXIST')throw error;}
  }
  throw Error();
}
module.exports={publish};
