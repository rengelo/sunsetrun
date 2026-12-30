"use strict";

// The close camera uses two paint atlases, with independent UVs for the
// rear panels, glass, tapered roof, quarter panels, sidewalls and rims.
const profileArt=new Image();
profileArt.src='assets/profile.png';
// The two cars keep independent textures and depth buffers throughout a race.
const carViews=[{},{ }];
function readAtlas(im,tint,stripped=false){
 const sheet=surface(im.naturalWidth,im.naturalHeight),g=sheet.getContext('2d',{willReadFrequently:true});
 if(!im.naturalWidth||!im.naturalHeight||!g.getImageData)return null;
 if(tint)g.filter=paintFilter(tint);
 g.drawImage(stripped?bareSheet(im)?.s||im:im,0,0);
 if(tint&&im===rear){
   // Keep the rear lights red, just as on the garage sprite.
   g.filter='none';
   const old=models[tint.id].body,y=old?947:345,half=old?35:103;
   for(const side of [-1,1]){
     const x=627+side*(old?382:275);
     g.drawImage(im,x-half,y-19,half*2,38,x-half,y-19,half*2,38)
   }
 }
 return {width:sheet.width,data:g.getImageData(0,0,sheet.width,sheet.height).data}
}
function paintBody(c,front,side){
 const body=models[c.id].body,old=body===1,detail=classics[body-2];
 const tone=[[1,0,0],[.12,.52,1.07],[1.13,.77,.055],[.10,.94,.71],[.63,.24,1.05],[.91,.944,.99]][c.paint];
 // Limit the paint job to enamel. Taillights, chrome and glass stay neutral.
 if(c.paint)for(const tex of [front,side]){
   const data=tex.data;
   for(let j=0;j<data.length;j+=4){
     const R=data[j],G=data[j+1],B=data[j+2];
     if(!data[j+3]||R<24)continue;
     if(c.paint===BLACK ? R<=Math.max(G,B) : R<1.38*G||R<1.45*B)continue;
     const v=(j/4/tex.width)|0,u=Math.abs(j/4%tex.width-627);
     if(body===5){
        if(v>725&&v<775&&Math.abs(Math.abs(j/4%tex.width-595)-222)<18)continue
      }else if(tex===front&&detail){
        const lamp=body===3?Math.hypot(Math.abs(u-278)-40,v-346)<30:Math.abs(u-detail.light)<detail.span&&v>=308&&v<384;
        if(lamp||(v>428&&u<85))continue
      }else if(tex===front&&(old?v>875&&v<1024&&u>311||v>1090&&u<92:v>=310&&v<386&&u>130||v>424&&u<85))continue;
     if(c.paint===BLACK){
       // Retain reflected light without tinting the chrome or the red lamps.
       const shine=(G+B)*.5, pigment=R-shine;
       data[j]=shine+.045*pigment;data[j+1]=shine+.055*pigment;data[j+2]=shine+.075*pigment;
       continue
     }
     const base=Math.min(G,B),intensity=(R-base)*Math.min(1,(R-G)/(.56*R));
     data[j]=R+(tone[0]-1)*intensity;data[j+1]=G+tone[1]*intensity;data[j+2]=B+tone[2]*intensity
   }
 }
 return {id:c.id+':'+c.paint+(c.stripped?':bare':''),front,side}
}
function loadPaint(c,view,self){
 const id=c.id+':'+c.paint+(c.stripped?':bare':'');
 if(view.art?.id===id)return true;
 if(c.id===7){view.art=masterPaint(c);return !!view.art}
 if(!rear.naturalWidth||!profileArt.naturalWidth)return false;
 const body=models[c.id].body;
 if(body>=2){
   const back=classicSheet(body,'rear',c.stripped),flank=classicSheet(body,'side',c.stripped);
   if(!back||!flank)return false;
   const copy=tex=>({width:tex.width,data:tex.data.slice()});
   view.art=paintBody(c,copy(back.atlas),copy(flank.atlas));return true
 }
 const tint=self?null:c,front=readAtlas(rear,tint,c.stripped),side=readAtlas(profileArt,tint,c.stripped);
 if(!front?.data||!side?.data)return false;
 view.art=self?paintBody(c,front,side):{id,front,side};
 return true
}
// Interpolate inverse depth and UV divided by depth in screen space.
// An optional backing texel belongs to a solid panel. Decals and cutouts
// leave it unset so the original alpha mask still defines their silhouette.
function panelTriangle(f,a,b,c,atlas,light,backing=-1){
 if(f.mesh){f.mesh.push([a,b,c,atlas,light,backing]);return}
 const ax=a[0],ay=a[1],bx=b[0]-ax,by=b[1]-ay,cx=c[0]-ax,cy=c[1]-ay;
 const det=bx*cy-cx*by;
 if(Math.abs(det)<.00001)return;
 const left=Math.max(0,Math.ceil(Math.min(ax,b[0],c[0]))),right=Math.min(f.w-1,Math.floor(Math.max(ax,b[0],c[0])));
 const top=Math.max(0,Math.ceil(Math.min(ay,b[1],c[1]))),bottom=Math.min(f.h-1,Math.floor(Math.max(ay,b[1],c[1])));
 if(left>right||top>bottom)return;
 const du=cy/det,dv=-by/det,qa=1/a[2],qb=1/b[2],qc=1/c[2];
 const ds1=(b[3]-a[3])*qb,ds2=(c[3]-a[3])*qc,dt1=(b[4]-a[4])*qb,dt2=(c[4]-a[4])*qc;
 const pix=f.pixels,zbuf=f.z,map=atlas.data,stride=atlas.width*4;
 const maxU=atlas.width-1,maxV=map.length/stride-1;
 for(let y=top;y<=bottom;y++){
   const u0=(left-ax)*du-(y-ay)*cx/det,v0=(left-ax)*dv+(y-ay)*bx/det;
   // Go straight to the pixels of this row that the triangle covers.
   let from=0,to=right-left;
   for(const [value,rate] of [[u0+.00001,du],[v0+.00001,dv],[1.00001-u0-v0,-du-dv]]){
     if(rate>0)from=Math.max(from,Math.ceil(-value/rate)-1);
     else if(rate<0)to=Math.min(to,Math.floor(-value/rate)+1);
     else if(value<0)to=-1
   }
   let u=u0+from*du,v=v0+from*dv,index=y*f.w+left+from;
   for(let x=left+from,end=left+to;x<=end;x++,index++,u+=du,v+=dv){
     if(u<-.00001||v<-.00001||u+v>1.00001)continue;
     const z=1/(qa+u*(qb-qa)+v*(qc-qa));
     if(z>=zbuf[index])continue;
     const s=a[3]+(u*ds1+v*ds2)*z,t=a[4]+(u*dt1+v*dt2)*z;
     const ix=s|0,iy=t|0,j=iy*stride+ix*4,k=index*4;
     if(s<0||t<0||ix>=maxU||iy>=maxV||map[j+3]<92){
       if(backing<0)continue;
       pix[k]=map[backing]*light;pix[k+1]=map[backing+1]*light;pix[k+2]=map[backing+2]*light
     }else{
       const sx=s-ix,sy=t-iy,p=(1-sx)*(1-sy)*light,q=sx*(1-sy)*light,r=(1-sx)*sy*light,m=sx*sy*light;
       for(let l=0;l<3;l++)pix[k+l]=map[j+l]*p+map[j+l+4]*q+map[j+l+stride]*r+map[j+l+stride+4]*m
     }
     zbuf[index]=z;pix[k+3]=255
   }
 }
}
