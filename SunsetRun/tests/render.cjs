// Run the actual bundled game renderer and textures in native Canvas.
const fs=require('node:fs'),path=require('node:path');
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const read=f=>fs.readFileSync(f,'utf8');
const readHere=f=>read(path.join(__dirname,f));
const html=read(process.argv[2]||path.join(__dirname,'../dist/SunsetRun.html'));
const chunks=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
if(chunks.length!==47||!chunks[14].includes('function modelFrame'))throw Error('Use SunsetRun60.html');
const images=[10,11,12].flatMap(n=>[...chunks[n].matchAll(/\.src='(data:image\/png;base64,[^']+)'/g)].map(m=>m[1]));
images.push(html.match(/--rimSheet:url\((data:image\/png;base64,[^)]+)\)/)[1]);
const pre=`class OffscreenCanvas{
 constructor(w,h){this.c=createCanvas(w,h)}
 getContext(){return this.c.getContext("2d")}
 transferToImageBitmap(){return this.c}
}
let race=null,innerWidth=1152,innerHeight=648,devicePixelRatio=1;
const document={querySelector(){return this.createElement()},createElement(){const c=createCanvas(1,1);c.addEventListener=()=>{};return c}};
${chunks[22].split('\n').find(l=>l.includes('const paintFilter='))}`;
async function make(test) {
 // Some PNG buffers include SVG metadata. Load by extension for native Canvas.
 const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'sr060_'));
 const imgs=[];
 try{
   for(const [i,s] of images.entries()){
     const file=path.join(tmp,i+'.png');
     fs.writeFileSync(file,Buffer.from(s.split(',')[1],'base64'));
     imgs.push(await loadImage(file));
   }
 }finally{fs.rmSync(tmp,{recursive:true,force:true})}
 const code=chunks.slice(0,22);
 const src=code.join('\n').replaceAll(/\w+\.src='(?:assets\/\w+.png|data:image\/png;base64,[^']+)';/g,'').replaceAll('new Image()','imgs.shift()');
 return new Function('imgs','createCanvas',pre+src+'\n'+readHere(test+'.js'))(imgs,createCanvas);
}
(async()=>{
   await make('silhouettes');
   await make('motion');
})().catch(err=>{console.error(err);process.exitCode=1});
