import { atTime, duration, filmArt, type Project } from "./film";

export function download(name:string, blob:Blob) {
  const link=document.createElement("a");
  const url=URL.createObjectURL(blob);
  link.href=url;
  link.download=name.replace(/[<>:"/\\|?*]/g,"-");
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url), 60000);
}

export function script(film:Project) {
  const sections = [
    film.title, film.story, film.style + " · " + film.ratio + " · " + film.seconds+" giây",
    ...film.shots.map((s,i)=>[`CẢNH ${i+1} · ${s.title} · ${s.duration} giây`,s.text,s.camera].join("\n")),
  ];
  download(film.title+".txt",new Blob(["\ufeff",sections.join("\n\n")],{type:"text/plain;charset=utf-8"}));
}

export async function loadImage(src:string) {
  const image=new Image();
  image.src=src;
  await image.decode();
  return image;
}

export async function uploadImage(file: File) {
  if (!["image/png","image/jpeg","image/webp"].includes(file.type) || file.size>12*1024*1024)
    throw new Error("Hãy dùng ảnh JPG, PNG hoặc WebP tối đa 12 MB.");
  const url=URL.createObjectURL(file);
  try {
    const img=await loadImage(url);
    const scale=Math.min(1, 1600/Math.max(img.width,img.height));
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(img.width*scale));
    canvas.height=Math.max(1,Math.round(img.height*scale));
    canvas.getContext("2d")!.drawImage(img,0,0,canvas.width,canvas.height);
    return canvas.toDataURL("image/webp",.9);
  } finally { URL.revokeObjectURL(url); }
}

function releaseVideo(video:HTMLVideoElement) {
  video.pause();
  URL.revokeObjectURL(video.src);
  video.removeAttribute("src");
  video.load();
}

async function loadVideo(clip: Blob){
  const video=document.createElement("video");
  video.muted=true;
  video.playsInline=true;
  video.preload="auto";
  video.src=URL.createObjectURL(clip);
  try {
    await new Promise<void>((resolve,reject)=>{
      const fail=()=>reject(new Error("Không đọc được clip. Hãy dùng MP4 hoặc WebM được trình duyệt hỗ trợ."));
      const timer=window.setTimeout(fail,12000);
      video.onloadeddata=()=>{clearTimeout(timer);resolve();};
      video.onerror=()=>{clearTimeout(timer);fail();};
    });
    if(!video.videoWidth||!video.videoHeight)throw new Error("Tệp này không có hình ảnh.");
    return video;
  }catch(error){
    releaseVideo(video);
    throw error;
  }
}

export async function uploadClip(file:File) {
  if(!["video/mp4","video/webm"].includes(file.type)||file.size>25*1024*1024)
    throw new Error("Chọn clip MP4 hoặc WebM tối đa 25 MB.");
  // Keep a private snapshot so moving the original file doesn't break saved drafts.
  const clip = new Blob([await file.arrayBuffer()],{type:file.type});
  const video=await loadVideo(clip);
  try{
    const canvas=document.createElement("canvas");
    const scale=Math.min(1,640/Math.max(video.videoWidth,video.videoHeight));
    canvas.width=Math.max(1,Math.round(video.videoWidth*scale));
    canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
    canvas.getContext("2d")!.drawImage(video,0,0,canvas.width,canvas.height);
    return {clip,image:canvas.toDataURL("image/webp",.86)};
  }finally{releaseVideo(video);}
}

// Render a silent storyboard in real time, entirely on the user's device.
export async function exportBoard(film:Project, captions:boolean, progress:(percent:number)=>void, signal:AbortSignal) {
  if (typeof MediaRecorder==="undefined" || !MediaRecorder.isTypeSupported("video/webm"))
    throw new Error("Hãy mở bằng Chrome hoặc Edge để xuất WebM.");
  const canvas=document.createElement("canvas");
  canvas.width=film.ratio==="16:9"?1280:720;
  canvas.height=film.ratio==="9:16"?1280:720;
  const ctx=canvas.getContext("2d")!;
  const w=canvas.width, h=canvas.height;
  const pictures:(HTMLVideoElement|HTMLImageElement)[]=[];
  try{
  for(const shot of film.shots){
    signal.throwIfAborted();
    pictures.push(shot.clip?await loadVideo(shot.clip):await loadImage(shot.image || filmArt(film.cover)));
  }
  await document.fonts.ready;
  signal.throwIfAborted();
  const total=duration(film.shots)*1000;
  let current=-1;
  let playError=false;
  function draw(index:number) {
    const img=pictures[index], shot=film.shots[index];
    if(playError)throw new Error("Không phát được clip trong khi xuất phim.");
    if(current!==index){
      const previous=pictures[current];
      if(previous instanceof HTMLVideoElement)previous.pause();
      current=index;
      if(img instanceof HTMLVideoElement)void img.play().catch(()=>{playError=true;});
    }
    const regionW=img instanceof HTMLVideoElement?img.videoWidth:shot.image?img.width:img.width/2;
    const regionH=img instanceof HTMLVideoElement?img.videoHeight:shot.image?img.height:img.height/2;
    const inset=shot.image?0:2;
    const scale=Math.min((regionW-inset)/w,(regionH-inset)/h);
    const x=(shot.image?0:shot.panel%2)*regionW+(regionW-scale*w)/2;
    const y=(shot.image?0:Math.floor(shot.panel/2))*regionH+(regionH-scale*h)/2;
    ctx.fillStyle="#101017";
    ctx.fillRect(0,0,w,h);
    ctx.drawImage(img,x,y,scale*w,scale*h,0,0,w,h);
    if (!captions) return;
    const fontSize=w>800?27:23;
    ctx.font=`500 ${fontSize}px "Be Vietnam Pro", sans-serif`;
    const lines:string[]=[];
    let line="";
    for (const word of shot.text.split(/\s+/)) {
      const next = line ? line+" "+word : word;
      if (line && ctx.measureText(next).width>w*.86) {lines.push(line);line=word;}
      else line=next;
    }
    if(line)lines.push(line);
    const step=fontSize*1.5;
    const max=Math.floor(h*.68/step);
    if(lines.length>max) throw new Error("Lời cảnh quá dài. Hãy rút gọn hoặc tắt phụ đề.");
    const shade=ctx.createLinearGradient(0,h-100-step*lines.length,0,h);
    shade.addColorStop(0,"transparent");shade.addColorStop(1,"rgba(0,0,0,0.93)");
    ctx.fillStyle=shade;ctx.fillRect(0,0,w,h);
    ctx.textAlign="center";ctx.fillStyle="white";
    ctx.shadowColor="black";ctx.shadowBlur=5;
    lines.forEach((v,i)=>ctx.fillText(v,w/2,h-54-(lines.length-i-1)*step,w*.88));
    ctx.shadowBlur=0;
  }
  draw(0);
  const stream=canvas.captureStream(24);
  try {
    const recorder=new MediaRecorder(stream,{mimeType:"video/webm",videoBitsPerSecond:3500000});
    const parts:Blob[]=[];
    const result=await new Promise<Blob>((resolve,reject)=>{
      recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
      const started=performance.now();
      const abort=()=>stop(new Error("Đã hủy xuất phim."));
      const visibility=()=>{if(document.hidden)stop(new Error("Đã dừng vì tab bị ẩn. Hãy giữ trang mở trong lúc xuất."));};
      function stop(error?:Error) {
        clearInterval(timer);
        document.removeEventListener("visibilitychange",visibility);
        signal.removeEventListener("abort",abort);
        if(error)reject(error);
        if(recorder.state!=="inactive")recorder.stop();
      }
      recorder.onstop=()=>resolve(new Blob(parts,{type:"video/webm"}));
      recorder.onerror=()=>stop(new Error("Trình duyệt không thể ghi video."));
      recorder.start();
      signal.addEventListener("abort",abort);
      document.addEventListener("visibilitychange",visibility);
      const timer=window.setInterval(()=>{
        const ms=performance.now()-started;
        try {
          draw(atTime(film.shots,ms/1000));
          progress(Math.min(100,Math.round(ms/total*100)));
          if(ms>=total)stop();
        } catch(e){stop(e as Error);}
      }, 1000/24);
    });
    if(!result.size)throw new Error("Video bị trống. Hãy thử lại.");
    download(film.title+".webm",result);
  } finally {
    stream.getTracks().forEach(track=>track.stop());
  }
  }finally{
    for(const image of pictures)if(image instanceof HTMLVideoElement)releaseVideo(image);
  }
}
