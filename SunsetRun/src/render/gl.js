"use strict";

// Draws a race with the graphics card. It offers the few canvas calls that the
// race uses, collects a whole frame as triangles and sends them in one go.
// Returns null where WebGL 2 is missing or slow; the plain canvas then does it all.
function glPainter(canvas){
 if(typeof WebGL2RenderingContext!=='function'||typeof OffscreenCanvas!=='function'||!OffscreenCanvas.prototype.transferToImageBitmap)return null;
 let gl=null;
 try{gl=canvas.getContext('webgl2',{alpha:false,antialias:true,stencil:true,depth:false,powerPreference:'high-performance',failIfMajorPerformanceCaveat:true})}catch{}
 if(!gl)return null;

 const WORDS=6,layers=[];
 const models=new Set();
 let program,bodyProgram,bodySize,bodySheet,size,buffer,ramps,rampRows,pictures,letters,frameCount=0,lost=false,thumbs,thumbPen,thumbTex;

 // Colors are kept multiplied by their opacity, as the blending expects.
 const colors=new Map();let namePen=null;
 function color(text){
   let c=colors.get(text);
   if(c)return c;
   let hex=text;
   if(text[0]!=='#'){namePen??=surface(1,1).getContext('2d');namePen.fillStyle=text;hex=namePen.fillStyle}
   hex=hex.slice(1);
   if(hex.length<5)hex=[...hex].map(x=>x+x).join('');
   c=[0,2,4,6].map(i=>i<hex.length?parseInt(hex.slice(i,i+2),16)/255:1);
   if(colors.size>4000)colors.clear();
   colors.set(text,c);return c
 }
 function texture(filter,wrap=gl.CLAMP_TO_EDGE){
   const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap);
   return t
 }
 function setup(){
   function build(points,pixels){
     const made=gl.createProgram();
     for(const [type,text] of [[gl.VERTEX_SHADER,points],[gl.FRAGMENT_SHADER,pixels]]){
       const s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\n'+text);gl.compileShader(s);gl.attachShader(made,s)
     }
     gl.linkProgram(made);
     if(!gl.getProgramParameter(made,gl.LINK_STATUS)&&!gl.isContextLost())throw Error('Race shader: '+gl.getProgramInfoLog(made));
     return made
   }
   program=build(`layout(location=0)in vec2 p;layout(location=1)in vec2 t;layout(location=2)in vec4 c;layout(location=3)in float k;
uniform vec3 size;out vec2 uv;out vec4 tone;out float keep;
// k is zero for additive light, one for flat art, or twice the camera
// depth (at least .5 m) for perspective-correct road texture coordinates.
void main(){uv=t;tone=c;keep=min(k,1.);gl_Position=vec4((p/size.xy*2.-1.)*vec2(1.,size.z),0.,1.)*max(1.,k);}`,
   `precision mediump float;in highp vec2 uv;in vec4 tone;in float keep;uniform sampler2D art;out vec4 result;
void main(){result=texture(art,uv,-.7)*tone;result.a*=keep;}`);
   // Car panels: depth decides what is in front, and the paint sheet's own
   // cutouts either show the panel color behind them or nothing.
   bodyProgram=build(`layout(location=0)in vec3 p;layout(location=1)in vec2 t;layout(location=2)in vec4 c;layout(location=3)in float k;
uniform vec4 size;out vec2 spot;flat out vec4 back;flat out float light;
void main(){spot=t;back=c;light=k;float n=size.z,f=size.w;
gl_Position=vec4(((p.xy+.5)/size.xy*2.-1.)*p.z,((f+n)*p.z-2.*f*n)/(f-n),p.z);}`,
   `precision highp float;in vec2 spot;flat in vec4 back;flat in float light;uniform sampler2D art;out vec4 result;
void main(){ivec2 area=textureSize(art,0),at=ivec2(floor(spot));vec3 paint=textureLod(art,(spot+.5)/vec2(area),0.).rgb;
if(at.x<0||at.y<0||at.x>=area.x-1||at.y>=area.y-1||texelFetch(art,clamp(at,ivec2(0),area-1),0).a<.3595){if(back.a<.5)discard;paint=back.rgb;}
result=vec4(min(paint*light,1.),1.);}`);
   bodySize=gl.getUniformLocation(bodyProgram,'size');models.clear();
   size=gl.getUniformLocation(program,'size');buffer=gl.createBuffer();
   pictures=new Map();letters=new Map();rampRows=new Map();
   // Distant scenery shares one texture of small copies, so a whole hillside of
   // it goes to the card in one go. Its first cell is white, for single colors.
   thumbs=new Map([[null,{u:0,v:0}]]);thumbTex=texture(gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,3);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,2048,1024,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,128,80,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(128*80*4).fill(255));
   // Row 0 is plain white, for single colors. Every other row is one gradient.
   ramps=texture(gl.LINEAR);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,64,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,256,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(1024).fill(255));
   for(const layer of layers)layer.reset()
 }
 function ramp(stops){
   const key=stops.map(s=>s[0]+s[1]).join();
   let row=rampRows.get(key);
   if(row)return row;
   row=1+rampRows.size%63;
   for(const [k,v] of rampRows)if(v===row)rampRows.delete(k);
   rampRows.set(key,row);
   const line=new Uint8Array(1024),list=[...stops].sort((a,b)=>a[0]-b[0]);
   for(let i=0;i<256;i++){
     const at=i/255;let j=0;
     while(j<list.length-1&&list[j+1][0]<at)j++;
     const a=list[j],b=list[Math.min(j+1,list.length-1)],A=color(a[1]),B=color(b[1]);
     const f=b[0]>a[0]?clamp((at-a[0])/(b[0]-a[0]),0,1):at<a[0]?0:1,mix=A.map((x,n)=>x+(B[n]-x)*f);
     for(let n=0;n<4;n++)line[i*4+n]=Math.round(255*(n<3?mix[n]*mix[3]:mix[3]))
   }
   gl.bindTexture(gl.TEXTURE_2D,ramps);
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,row,256,1,gl.RGBA,gl.UNSIGNED_BYTE,line);
   return row
 }
 // Fixed pictures go to the card once, with smaller copies for the distance.
 function picture(source){
   for(const layer of layers)if(layer.target&&layer.canvas===source)return layer.target.art;
   let art=pictures.get(source);
   if(!art){
     let from=source;
     if(source instanceof ImageBitmap){from=surface(source.width,source.height);from.getContext('2d',{willReadFrequently:true}).drawImage(source,0,0)}
     art={tex:texture(gl.LINEAR_MIPMAP_LINEAR),w:from.naturalWidth||from.width,h:from.naturalHeight||from.height};
     gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,from);
     gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
     gl.generateMipmap(gl.TEXTURE_2D);
     pictures.set(source,art)
   }
   art.used=frameCount;return art
 }
 // A copy of at most 112 by 64 pixels, or null once all 192 cells are taken.
 function thumb(source){
   let cell=thumbs.get(source);
   if(cell||thumbs.size>=192)return cell||null;
   const w=source.width,h=source.height,k=Math.min(1,112/w,64/h),n=thumbs.size,x=n%16*128,y=(n>>4)*80;
   thumbPen??=surface(128,80).getContext('2d',{willReadFrequently:true});
   thumbPen.clearRect(0,0,128,80);thumbPen.imageSmoothingQuality='high';thumbPen.drawImage(source,8,8,w*k,h*k);
   gl.bindTexture(gl.TEXTURE_2D,thumbTex);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
   gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,thumbPen.canvas);
   gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.generateMipmap(gl.TEXTURE_2D);
   cell={tex:thumbTex,w,h,u:(x+8)/2048,v:(y+8)/1024,du:w*k/2048,dv:h*k/1024};
   thumbs.set(source,cell);return cell
 }
 // The untouched paint sheet of a car, as read for the pixel by pixel version.
 function sheet(atlas){
   let art=pictures.get(atlas);
   if(!art){
     art={tex:texture(gl.LINEAR)};pictures.set(atlas,art);
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,atlas.width,atlas.data.length/atlas.width/4,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(atlas.data.buffer,atlas.data.byteOffset,atlas.data.length))
   }
   art.used=frameCount;return art.tex
 }
 function attributes(list,stride){
   for(const [i,n,type,scaled,at] of list){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,type,scaled,stride,at)}
 }
 let panels=new Float32Array(7*3*600),panelTones=new Uint8Array(panels.buffer);
 function paintModels(){
   if(!models.size)return;
   gl.useProgram(bodyProgram);gl.disable(gl.BLEND);gl.disable(gl.STENCIL_TEST);gl.disable(gl.SCISSOR_TEST);
   gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);
   attributes([[0,3,gl.FLOAT,false,0],[1,2,gl.FLOAT,false,12],[2,4,gl.UNSIGNED_BYTE,true,20],[3,1,gl.FLOAT,false,24]],28);
   for(const f of models){
     const {mesh}=f,need=mesh.length*21;
     if(need>panels.length){panels=new Float32Array(need*2);panelTones=new Uint8Array(panels.buffer)}
     let near=Infinity,far=0,i=0;
     for(const [a,b,c,atlas,light,back] of mesh)for(const v of [a,b,c]){
       near=Math.min(near,v[2]);far=Math.max(far,v[2]);
       panels[i]=v[0];panels[i+1]=v[1];panels[i+2]=v[2];panels[i+3]=v[3];panels[i+4]=v[4];panels[i+6]=light;
       const k=(i+5)*4;
       for(let n=0;n<3;n++)panelTones[k+n]=back<0?0:atlas.data[back+n];
       panelTones[k+3]=back<0?0:255;i+=7
     }
     gl.bindFramebuffer(gl.FRAMEBUFFER,pictures.get(f).frame);gl.viewport(0,0,f.w,f.h);
     gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
     gl.uniform4f(bodySize,f.w,f.h,near*.98,far*1.02);
     gl.bufferData(gl.ARRAY_BUFFER,panels.subarray(0,i),gl.STREAM_DRAW);
     for(let from=0;from<mesh.length;){
       let to=from+1;while(to<mesh.length&&mesh[to][3]===mesh[from][3])to++;
       gl.bindTexture(gl.TEXTURE_2D,sheet(mesh[from][3]));
       gl.drawArrays(gl.TRIANGLES,from*3,(to-from)*3);from=to
     }
   }
   models.clear();gl.disable(gl.DEPTH_TEST)
 }
 const LETTER=96;
 function lettering(font,text,tone){
   const key=font+'|'+tone+'|'+text;
   let art=letters.get(key);
   if(!art){
     const c=surface(8,8);let pen=c.getContext('2d');pen.font=font;
     const wide=pen.measureText(text).width;
     c.width=Math.ceil(wide)+8;c.height=Math.ceil(LETTER*1.45);
     pen.font=font;pen.fillStyle=tone;pen.fillText(text,4,LETTER*1.1);
     art={source:c,wide};letters.set(key,art)
   }
   return art
 }

 // One picture under construction: the road itself or the mirror glass.
 function layer(canvas,offscreen){
   let floats=new Float32Array(WORDS*32768),tones=new Uint32Array(floats.buffer),count=0,batches=[],open=null;
   let m=[1,0,0,1,0,0],alpha=1,light=false,clip=null,saved=[];
   let paths=[],path=null;
   const g={direct:true,canvas,target:null,fillStyle:'#000',font:'',textAlign:'left',
     reset(){
       count=0;batches=[];open=null;m=[1,0,0,1,0,0];alpha=1;light=false;clip=null;saved=[];
       if(!offscreen)return;
       const w=canvas.width,h=canvas.height,smooth=gl.createFramebuffer(),flat=gl.createFramebuffer();
       const samples=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));
       gl.bindFramebuffer(gl.FRAMEBUFFER,smooth);
       for(const [format,slot] of [[gl.RGBA8,gl.COLOR_ATTACHMENT0],[gl.DEPTH24_STENCIL8,gl.DEPTH_STENCIL_ATTACHMENT]]){
         const store=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,store);
         gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,format,w,h);
         gl.framebufferRenderbuffer(gl.FRAMEBUFFER,slot,gl.RENDERBUFFER,store)
       }
       const tex=texture(gl.LINEAR);
       gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
       gl.bindFramebuffer(gl.FRAMEBUFFER,flat);
       gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
       g.target={smooth,flat,art:{tex,w,h}}
     },
     get globalAlpha(){return alpha},set globalAlpha(v){if(v>=0&&v<=1)alpha=v},
     get globalCompositeOperation(){return light?'lighter':'source-over'},set globalCompositeOperation(v){light=v==='lighter'},
     save(){saved.push([m,alpha,light,clip,g.fillStyle,g.font,g.textAlign])},
     restore(){if(saved.length)[m,alpha,light,clip,g.fillStyle,g.font,g.textAlign]=saved.pop()},
     transform(a,b,c,d,e,f){const [A,B,C,D,E,F]=m;m=[A*a+C*b,B*a+D*b,A*c+C*d,B*c+D*d,A*e+C*f+E,B*e+D*f+F]},
     translate(x,y){g.transform(1,0,0,1,x,y)},scale(x,y){g.transform(x,0,0,y,0,0)},
     rotate(a){const c=Math.cos(a),s=Math.sin(a);g.transform(c,s,-s,c,0,0)},
     createLinearGradient:(x,y,xx,yy)=>({x,y,dx:xx-x,dy:yy-y,stops:[],addColorStop(at,c){this.stops.push([at,c])}}),
     beginPath(){paths=[];path=null},
     moveTo(x,y){path=[];path.simple=false;path.box=false;paths.push(path);point(x,y)},
     lineTo(x,y){if(path)point(x,y);else g.moveTo(x,y)},
     closePath(){},
     quadraticCurveTo(cx,cy,x,y){const [a,b]=path.last;for(let i=1;i<=8;i++){const t=i/8,u=1-t;point(u*u*a+2*u*t*cx+t*t*x,u*u*b+2*u*t*cy+t*t*y)}},
     bezierCurveTo(cx,cy,ex,ey,x,y){const [a,b]=path.last;for(let i=1;i<=12;i++){const t=i/12,u=1-t;point(u*u*u*a+3*u*u*t*cx+3*u*t*t*ex+t*t*t*x,u*u*u*b+3*u*u*t*cy+3*u*t*t*ey+t*t*t*y)}},
     rect(x,y,w,h){g.moveTo(x,y);point(x+w,y);point(x+w,y+h);point(x,y+h);path.simple=true;path.box=!m[1]&&!m[2]},
     ellipse(x,y,rx,ry,turn=0){
       // Enough corners to look round at this size on the screen.
       const reach=Math.max(Math.abs(rx)*Math.hypot(m[0],m[1]),Math.abs(ry)*Math.hypot(m[2],m[3])),n=clamp(Math.ceil(5*Math.sqrt(reach)),10,96);
       const c=Math.cos(turn),s=Math.sin(turn);
       for(let i=0;i<n;i++){
         const a=i/n*Math.PI*2,u=rx*Math.cos(a),v=ry*Math.sin(a);
         if(i)point(x+u*c-v*s,y+u*s+v*c);else g.moveTo(x+u*c-v*s,y+u*s+v*c)
       }
       path.simple=true
     },
     fill(){
       const ink=pen(g.fillStyle);
       if(!ink)return;
       for(const p of paths){
         if(p.length<6)continue;
         if(p.box&&clip?.box){
           const [x,y,xx,yy]=within(p[0],p[1],p[4],p[5]);
           if(x>=xx||y>=yy)continue;
           const q=[x,y,xx,y,xx,yy,x,yy];base(ink,null);
           for(const i of [0,2,4,0,4,6])corner(q,i,ink);
           continue
         }
         base(ink);
         if(p.simple||p.length<=8||convex(p))for(let i=2;i<p.length-2;i+=2)corner(p,0,ink),corner(p,i,ink),corner(p,i+2,ink);
         else for(const i of ears(p))corner(p,i*2,ink)
       }
     },
     // A band between two edges, given as pairs of points across it.
     strip(style,p){
       const ink=pen(style);
       if(!ink)return;
       base(ink);
       // A line thinner than a pixel would break into dots. Keep it a pixel wide
       // and let it fade instead, as the plain canvas does.
       if(!ink.style&&p.length>7){
         const n=p.length,edge=[];let thin=false;
         for(let i=0;i<n;i+=4){
           const x=(p[i]+p[i+2])/2,y=(p[i+1]+p[i+3])/2,ax=p[i+2]-p[i],ay=p[i+3]-p[i+1];
           const j=Math.max(0,i-4),k=Math.min(n-4,i+4),dx=(p[k]+p[k+2]-p[j]-p[j+2])/2,dy=(p[k+1]+p[k+3]-p[j+1]-p[j+3])/2,run=Math.hypot(dx,dy);
           const turn=ax*dy-ay*dx,wide=run?Math.abs(turn)/run:9;
           if(wide<1.2&&Math.hypot(ax,ay)<3&&run){
             thin=true;const f=.6*Math.sign(turn||1)/run;
             edge.push(x-dy*f,y+dx*f,x+dy*f,y-dx*f,fade(ink.tone,wide/1.2))
           }else edge.push(p[i],p[i+1],p[i+2],p[i+3],ink.tone)
         }
         if(thin){
           const put=(i,side)=>vertex(edge[i+side],edge[i+side+1],flatU,flatV,edge[i+4]);
           for(let i=0;i+9<edge.length;i+=5){put(i,0);put(i,2);put(i+5,0);put(i+5,0);put(i,2);put(i+5,2)}
           return
         }
       }
       for(let i=0;i+7<p.length;i+=4){corner(p,i,ink);corner(p,i+2,ink);corner(p,i+4,ink);corner(p,i+4,ink);corner(p,i+2,ink);corner(p,i+6,ink)}
     },
     fillRect(x,y,w,h){const p=paths,q=path;g.beginPath();g.rect(x,y,w,h);g.fill();paths=p;path=q},
     // Only one clip at a time. That is all the race needs.
     clip(){
       if(paths.length===1&&paths[0].box){
         const [a,b,,,c,d]=paths[0];
         clip={box:[Math.min(a,c),Math.min(b,d),Math.max(a,c),Math.max(b,d)].map(Math.round)};return
       }
       close(); // The outline itself is never painted.
       const first=count,ink={tone:0xffffffff,row:0};
       for(const p of paths)for(let i=2;i<p.length-2;i+=2){corner(p,0,ink);corner(p,i,ink);corner(p,i+2,ink)}
       clip={first,count:count-first}
     },
     drawImage(source,...a){
       const small=a.length===4&&source instanceof ImageBitmap&&source.width<=400&&Math.abs(a[3]*m[3])<=48&&Math.abs(a[2]*m[0])<=84&&thumb(source);
       place(small||picture(source),...a)
     },
     roadBand(source,a,b,c,d,top,bottom,zoom){
       batch(picture(source).tex);
       const tone=pack(1,1,1,1);
       const put=(p,u,v)=>vertex(p.x,p.y,u,v,tone,2*zoom/p.k);
       put(a,0,top);put(b,1,top);put(c,0,bottom);
       put(c,0,bottom);put(b,1,top);put(d,1,bottom)
     },
     // A car body, set up as panels in f.mesh and painted before the road.
     holds:f=>pictures.has(f),
     model(f){
       let art=pictures.get(f);
       if(!art){
         art={tex:texture(gl.LINEAR),w:f.w,h:f.h,frame:gl.createFramebuffer(),depth:gl.createRenderbuffer()};pictures.set(f,art);
         gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,f.w,f.h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
         gl.bindFramebuffer(gl.FRAMEBUFFER,art.frame);
         gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,art.tex,0);
         gl.bindRenderbuffer(gl.RENDERBUFFER,art.depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,f.w,f.h);
         gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,art.depth)
       }
       art.used=frameCount;models.add(f)
     },
     drawModel(f,...a){const art=pictures.get(f);art.used=frameCount;place(art,...a)},
     fillText(text,x,y,limit=Infinity){
       const [,style,px,family]=/^(.*?)([\d.e+-]+)px (.*)$/.exec(g.font)||[];
       if(!(px>0))return;
       const art=lettering(style+LETTER+'px '+family,text,g.fillStyle),k=px/LETTER,squeeze=Math.min(1,limit/(art.wide*k)),wide=art.wide*k*squeeze;
       const left=x-(g.textAlign==='center'?wide*.5:g.textAlign==='right'?wide:0);
       g.drawImage(art.source,left-4*k*squeeze,y-LETTER*1.1*k,art.source.width*k*squeeze,art.source.height*k)
     },
     send(){
       close();
       const w=canvas.width,h=canvas.height,flip=offscreen?1:-1;
       gl.bindFramebuffer(gl.FRAMEBUFFER,offscreen?g.target.smooth:null);
       gl.viewport(0,0,w,h);gl.uniform3f(size,w,h,flip);
       gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.stencilMask(255);
       gl.clearColor(0,0,0,1);gl.clearStencil(0);gl.clear(gl.COLOR_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);
       gl.bufferData(gl.ARRAY_BUFFER,floats.subarray(0,count*WORDS),gl.STREAM_DRAW);
       let shape=null,art=null;
       function mask(next){
         if(next===shape)return;
         if(shape?.box)gl.disable(gl.SCISSOR_TEST);
         // Turning the same area over a second time leaves the mask empty again.
         if(shape?.count)flipMask(shape);
         shape=next;
         if(!next){gl.disable(gl.STENCIL_TEST);return}
         if(next.box){
           gl.disable(gl.STENCIL_TEST);gl.enable(gl.SCISSOR_TEST);
           const [a,b,c,d]=next.box;
           gl.scissor(a,offscreen?b:h-d,Math.max(0,c-a),Math.max(0,d-b));return
         }
         gl.enable(gl.STENCIL_TEST);flipMask(next);
         gl.stencilFunc(gl.EQUAL,1,1);gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP)
       }
       function flipMask(s){
         gl.colorMask(false,false,false,false);gl.stencilFunc(gl.ALWAYS,0,1);gl.stencilOp(gl.KEEP,gl.KEEP,gl.INVERT);gl.stencilMask(1);
         gl.drawArrays(gl.TRIANGLES,s.first,s.count);gl.colorMask(true,true,true,true)
       }
       for(const b of batches){
         mask(b.clip);
         if(art!==b.tex)gl.bindTexture(gl.TEXTURE_2D,art=b.tex);
         gl.drawArrays(gl.TRIANGLES,b.first,b.count)
       }
       mask(null);
       if(offscreen){
         gl.bindFramebuffer(gl.READ_FRAMEBUFFER,g.target.smooth);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,g.target.flat);
         gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST)
       }
     },
     clear(){count=0;batches=[];open=null}
   };
   function point(x,y){path.last=[x,y];path.push(m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5])}
   function batch(tex,within=clip){
     if(open&&open.tex===tex&&open.clip===within)return;
     close();batches.push(open={tex,clip:within,first:count,count:0})
   }
   function close(){if(open)open.count=count-open.first;open=null}
   // A single color is white times that color, from whichever texture is in use.
   let flatU=.5,flatV=.5/64;
   function base(ink,within=clip){
     if(!ink.style&&open&&open.tex===thumbTex&&open.clip===within){flatU=64/2048;flatV=40/1024;return}
     flatU=.5;flatV=.5/64;batch(ramps,within)
   }
   // Upright rectangles are cut to a clip box here, which saves the card a stop.
   function within(x,y,xx,yy){
     const [a,b,c,d]=clip.box;
     return [Math.max(a,Math.min(x,xx)),Math.max(b,Math.min(y,yy)),Math.min(c,Math.max(x,xx)),Math.min(d,Math.max(y,yy))]
   }
   function pack(r,g,b,a){a*=alpha;const k=255*a;return (Math.round(a*255)<<24|Math.round(b*k)<<16|Math.round(g*k)<<8|Math.round(r*k))>>>0}
   const fade=(tone,f)=>(Math.round((tone>>>24)*f)<<24|Math.round((tone>>>16&255)*f)<<16|Math.round((tone>>>8&255)*f)<<8|Math.round((tone&255)*f))>>>0;
   function pen(style){
     if(alpha<=0)return null;
     if(typeof style==='string')return {tone:pack(...color(style)),row:0};
     return {tone:pack(1,1,1,1),row:ramp(style.stops),style,scale:1/(style.dx**2+style.dy**2||1)}
   }
   function vertex(x,y,u,v,tone,k=light?0:1){
     if((count+1)*WORDS>floats.length){const more=new Float32Array(floats.length*2);more.set(floats);floats=more;tones=new Uint32Array(floats.buffer)}
     const i=count++*WORDS;
     floats[i]=x;floats[i+1]=y;floats[i+2]=u;floats[i+3]=v;tones[i+4]=tone;floats[i+5]=k
   }
   function corner(p,i,ink){
     const x=p[i],y=p[i+1],s=ink.style;
     if(!s)return vertex(x,y,flatU,flatV,ink.tone);
     const t=((x-s.x)*s.dx+(y-s.y)*s.dy)*ink.scale;
     vertex(x,y,(t*255+.5)/256,(ink.row+.5)/64,ink.tone)
   }
   function place(art,...a){
     if(alpha<=0)return;
     const [sx,sy,sw,sh,x,y,w,h]=a.length===8?a:[0,0,art.w,art.h,a[0],a[1],a[2]??art.w,a[3]??art.h];
     const tone=pack(1,1,1,1),{u:U=0,v:V=0,du=1,dv=1}=art;
     const u=U+sx/art.w*du,v=V+sy/art.h*dv,uu=U+(sx+sw)/art.w*du,vv=V+(sy+sh)/art.h*dv;
     const A=m[0],B=m[1],C=m[2],D=m[3],E=m[4],F=m[5];
     if(clip?.box&&!B&&!C&&A>0&&D>0&&w>0&&h>0){
       const l=A*x+E,t=D*y+F,W=A*w,H=D*h,box=clip.box;
       const a=Math.max(l,box[0]),b=Math.max(t,box[1]),c=Math.min(l+W,box[2]),d=Math.min(t+H,box[3]);
       if(a>=c||b>=d)return;
       const p=u+(a-l)/W*(uu-u),q=v+(b-t)/H*(vv-v),pp=u+(c-l)/W*(uu-u),qq=v+(d-t)/H*(vv-v);
       batch(art.tex,null);
       vertex(a,b,p,q,tone);vertex(c,b,pp,q,tone);vertex(c,d,pp,qq,tone);vertex(a,b,p,q,tone);vertex(c,d,pp,qq,tone);vertex(a,d,p,qq,tone);return
     }
     const put=(x,y,u,v)=>vertex(A*x+C*y+E,B*x+D*y+F,u,v,tone);
     batch(art.tex);
     put(x,y,u,v);put(x+w,y,uu,v);put(x+w,y+h,uu,vv);put(x,y,u,v);put(x+w,y+h,uu,vv);put(x,y+h,u,vv)
   }
   return g
 }
 function convex(p){
   let sign=0;
   for(let i=0,n=p.length;i<n;i+=2){
     const j=(i+2)%n,k=(i+4)%n,z=(p[j]-p[i])*(p[k+1]-p[j+1])-(p[j+1]-p[i+1])*(p[k]-p[j]);
     if(Math.abs(z)<1e-6)continue;
     if(sign&&z>0!==sign>0)return false;
     sign=z
   }
   return true
 }
 // Cut a shape with hollows into triangles, one corner at a time.
 function ears(p){
   const left=[],out=[];let area=0;
   for(let i=0,n=p.length/2;i<n;i++){left.push(i);const j=(i+1)%n;area+=p[2*i]*p[2*j+1]-p[2*j]*p[2*i+1]}
   const turn=(a,b,c)=>((p[2*b]-p[2*a])*(p[2*c+1]-p[2*a+1])-(p[2*b+1]-p[2*a+1])*(p[2*c]-p[2*a]))*Math.sign(area);
   while(left.length>3){
     let cut=-1;
     for(let i=0;i<left.length&&cut<0;i++){
       const a=left[(i+left.length-1)%left.length],b=left[i],c=left[(i+1)%left.length];
       if(turn(a,b,c)<0)continue;
       if(!left.some(q=>q!==a&&q!==b&&q!==c&&turn(a,b,q)>0&&turn(b,c,q)>0&&turn(c,a,q)>0))cut=i
     }
     if(cut<0)cut=0;
     out.push(left[(cut+left.length-1)%left.length],left[cut],left[(cut+1)%left.length]);left.splice(cut,1)
   }
   return out.concat(left)
 }

 const main=layer(canvas,false);
 layers.push(main);
 main.offscreen=c=>{const g=layer(c,true);layers.unshift(g);g.reset();return g};
 // Call once a frame is complete. The mirror goes first, because the road shows it.
 main.present=()=>{
   if(!lost&&!gl.isContextLost()){
     frameCount++;
     gl.activeTexture(gl.TEXTURE0);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
     paintModels();
     gl.useProgram(program);
     attributes([[0,2,gl.FLOAT,false,0],[1,2,gl.FLOAT,false,8],[2,4,gl.UNSIGNED_BYTE,true,16],[3,1,gl.FLOAT,false,20]],WORDS*4);
     gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
     for(const g of layers)g.send();
     // Forget pictures that have not been on screen for a while.
     if(frameCount%300===0)for(const [k,art] of pictures)if(frameCount-art.used>900){
       gl.deleteTexture(art.tex);if(art.frame){gl.deleteFramebuffer(art.frame);gl.deleteRenderbuffer(art.depth)}
       pictures.delete(k)
     }
   }
   for(const g of layers)g.clear()
 };
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true});
 canvas.addEventListener('webglcontextrestored',()=>{lost=false;setup();refreshRoadGraphics()});
 try{setup()}catch(error){console.warn(error);return null}
 return main
}
