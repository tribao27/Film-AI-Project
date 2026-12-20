import { useEffect, useRef, useState } from "react";
import { ArrowDownToLine, ArrowLeft, ArrowUp, Camera, Check, CheckCheck, ChevronLeft, ChevronRight,
  Clapperboard, FilePenLine, ImagePlus, LoaderCircle, PanelTop, RotateCcw, Sparkles, Undo2, Video, X } from "lucide-react";
import { duration, generate, models, suggest, type Line, type Project, type Shot } from "@/lib/film";
import { uploadClip, uploadImage } from "@/lib/export";
import { Choices, Modal, Still } from "./studio-ui";
import { ExportModal, Preview } from "./preview";

export function Editor({film,update,saving,remix}:{film:Project;update:(next:Project)=>void;saving:"saving"|"saved"|"error";remix:(story:string)=>void}) {
  const [index,setIndex]=useState(0);
  const [dialog,setDialog]=useState<"export"|"story"|null>(null);
  const [draft,setDraft]=useState(film.story);
  const [instruction,setInstruction]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [imageError,setImageError]=useState("");
  const [undo,setUndo]=useState<Shot[]|null>(null);
  const [proposal,setProposal]=useState<{line:Line;index:number;original:Shot}|null>(null);
  const bottom=useRef<HTMLDivElement>(null);
  const file=useRef<HTMLInputElement>(null);
  const videoFile=useRef<HTMLInputElement>(null);
  const [importing,setImporting]=useState(false);
  const last=useRef(film);
  const active=useRef(true);
  const [seek,setSeek]=useState(0);
  useEffect(()=>{active.current=true;return ()=>{active.current=false;};},[]);
  useEffect(()=>{last.current=film;},[film]);
  useEffect(()=>{
    if(film.messages.length>1 || proposal)bottom.current?.scrollTo({top:bottom.current.scrollHeight});
  },[film.messages.length,proposal,busy,error]);
  const shot=film.shots[index];
  const local=film.model==="local";

  function change(i:number,part:Partial<Shot>,snapshot=false){
    const current=last.current;
    if(snapshot)setUndo(current.shots);
    const shots=current.shots.map((s,k)=>k===i?{...s,...part}:s);
    update({...current,shots,seconds:duration(shots)});
  }
  function move(offset:number) {
    const shots=[...film.shots];
    const other=index+offset;
    [shots[other],shots[index]]=[shots[index],shots[other]];
    setUndo(film.shots);setIndex(other);setProposal(null);
    update({...film,shots});
  }
  async function importMedia(input:HTMLInputElement,video:boolean){
    const chosen=input.files?.[0];input.value="";
    if(!chosen||importing)return;
    setImageError("");setImporting(true);
    try{
      const media=video?await uploadClip(chosen):{image:await uploadImage(chosen),clip:undefined};
      if(!active.current)return;
      change(last.current.shots.findIndex(s=>s.panel===shot.panel),media,true);
      setSeek(n=>n+1);
    } catch(e){
      setImageError(video?(e as Error).message:"Không đọc được ảnh. Chọn JPG, WebP hoặc PNG tối đa 12 MB.");
    } finally{setImporting(false);}
  }
  async function send(value:string) {
    if(!value.trim()||busy||proposal)return;
    setError("");setBusy(true);setInstruction("");
    const messages=[...film.messages,{who:"user" as const,text:value,model:film.model}].slice(-39);
    update({...film,messages});
    try {
      const board=local?null:await generate(film.story,film,{current:film.shots,focus:index,instruction:value,messages:film.messages});
      if(!active.current)return;
      const line=board?.shots[index]??suggest(shot,value);
      const reply=board?.reply??"Bản mẫu đề xuất cho cảnh "+(index+1)+". Ảnh minh họa được giữ nguyên.";
      update({...last.current,messages:[...messages,{who:"ai" as const,text:reply,model:film.model}]});
      setProposal({line,index,original:shot});
    } catch(e) {
      setError((e as Error).message);setInstruction(value);
    }finally{setBusy(false);}
  }
  return <div className="studio editor">
    <header className="edit-bar row between">
      <a href="#du-an" aria-label="Về dự án" className="icon-btn"><ArrowLeft/></a>
      <input className="film-name" aria-label="Tên phim" maxLength={90} value={film.title}
        onChange={e=>update({...film,title:e.target.value})} onBlur={()=>{if(!film.title.trim())update({...film,title:"Phim chưa đặt tên"});}}/>
      <span className="save-state" role="status">{saving==="saved"?<><CheckCheck/>Đã lưu trên máy</>:saving==="saving"?"Đang lưu…":"Chưa lưu được"}</span>
      <button className="soft story-btn" aria-label="Sửa cốt truyện" onClick={()=>{setDraft(film.story);setDialog("story");}}><FilePenLine/><span>Cốt truyện</span></button>
      <button className="primary" onClick={()=>setDialog("export")}><ArrowDownToLine/>Xuất phim</button>
    </header>
    {saving==="error"&&<div className="error-note" role="alert">Bộ nhớ trình duyệt không khả dụng. Hãy tải kịch bản trước khi đóng.</div>}
    <main className="workspace">
      <div className="cut">
        <div className="row between">
          <h2 className="row"><Clapperboard/>Bản dựng thử</h2><span className="meta">{film.style} · {film.ratio} · {film.seconds}s</span>
        </div>
        <Preview key={[seek,index,shot.panel,film.seconds,film.ratio].join("-")} film={film} focus={index}/>
        <div className="row between timeline-head">
          <h3 className="row"><PanelTop/>Phân cảnh</h3>
          <button className="text-btn" disabled={!undo||busy} onClick={()=>{
            if(!undo)return;
            update({...film,shots:undo,seconds:duration(undo)});setUndo(null);setProposal(null);
          }}><Undo2/>Hoàn tác</button>
        </div>
        <div className="timeline">
          {film.shots.map((s,i)=><button key={s.panel} aria-pressed={index===i} aria-label={"Chọn cảnh "+(i+1)} onClick={()=>{setIndex(i);setImageError("");setSeek(n=>n+1);}}>
            <Still cover={film.cover} panel={s.panel} image={s.image}/>
            <span className="scene-info">0{i+1} · {s.duration}s{s.clip?" · Clip":""}</span><span className="scene-name">{s.title}</span>
          </button>)}
        </div>
        <div className="row between editing-title">
          <div className="row"><button disabled={index===0||busy} className="icon-btn" aria-label="Chuyển cảnh sang trái" onClick={()=>move(-1)}><ChevronLeft/></button>
            <button disabled={index===2||busy} className="icon-btn" aria-label="Chuyển cảnh sang phải" onClick={()=>move(1)}><ChevronRight/></button>
            <input aria-label="Tên cảnh" maxLength={90} value={shot.title} onFocus={()=>setUndo(film.shots)} onChange={e=>change(index,{title:e.target.value})}/></div>
          <select value={shot.duration} aria-label="Thời lượng cảnh" onChange={e=>change(index,{duration:Number(e.target.value)},true)}>
            {Array.from({length:14},(_,i)=>i+2).map(n=><option key={n} value={n}>{n} giây</option>)}
          </select>
        </div>
        <textarea aria-label="Nội dung cảnh" maxLength={600} value={shot.text} onFocus={()=>setUndo(film.shots)} onChange={e=>change(index,{text:e.target.value})}/>
        <div className="row image-actions">
          <label className="row"><Camera/><input aria-label="Góc máy" value={shot.camera} maxLength={120} onFocus={()=>setUndo(film.shots)} onChange={e=>change(index,{camera:e.target.value})}/></label>
          <button className="soft" disabled={importing} onClick={()=>file.current?.click()}><ImagePlus/>Thay ảnh</button>
          <button className="soft" disabled={importing} onClick={()=>videoFile.current?.click()}><Video/>{shot.clip?"Thay clip":"Nhập clip"}</button>
          {shot.image&&<button className="icon-btn" aria-label="Dùng lại ảnh mẫu" title="Dùng lại ảnh mẫu" onClick={()=>change(index,{image:undefined,clip:undefined},true)}><RotateCcw/></button>}
          <input hidden ref={file} type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>void importMedia(e.target,false)}/>
          <input hidden ref={videoFile} type="file" accept="video/mp4,video/webm" onChange={e=>void importMedia(e.target,true)}/>
        </div>
        <p className="hint">{imageError||(importing?"Đang nhập tệp…":shot.clip?"Clip phát từ đầu, tắt tiếng và cắt theo thời lượng cảnh. Clip ngắn sẽ giữ lại khung hình cuối.":shot.image?"Ảnh bạn chọn được lưu trong trình duyệt.":"Ảnh minh họa có sẵn. Bạn có thể thay ảnh hoặc nhập clip MP4, WebM tối đa 25 MB.")}</p>
      </div>
      <aside className="assistant">
        <div className="row between assistant-heading">
          <h2 className="row"><Sparkles/>Trợ lý kịch bản</h2>
          <Choices onlyModel value={film} onChange={o=>{update({...film,model:o.model});setError("");}}/>
        </div>
        <div ref={bottom} className="thread" aria-live="polite">
          {film.messages.map((m,i)=><div className={"bubble "+m.who} key={i}>{m.text}</div>)}
          {busy&&<span className="row waiting"><LoaderCircle className="spin"/>Đang viết đề xuất…</span>}
          {proposal&&<div className="proposal">
            <strong>Cảnh {proposal.index+1} · {proposal.line.title}</strong>
            <p>{proposal.line.text}</p><small>{proposal.line.camera}</small>
            {film.shots[proposal.index]!==proposal.original&&<p className="error-note">Cảnh vừa thay đổi. Hãy yêu cầu lại để giữ phần sửa mới.</p>}
            <div className="row">
              <button className="primary" disabled={film.shots[proposal.index]!==proposal.original} onClick={()=>{
                change(proposal.index,proposal.line,true);setIndex(proposal.index);setProposal(null);setSeek(n=>n+1);
              }}><Check/>Áp dụng</button>
              <button className="soft" onClick={()=>setProposal(null)}><X/>Bỏ qua</button>
            </div>
          </div>}
          {error&&<p role="alert" className="error-note">{error}</p>}
        </div>
        <div className="chat-box">
          <small>{local?"Bản mẫu theo quy tắc · Văn bản tự nhập sẽ thay lời cảnh.":models[film.model]+" · Khi gửi, Groq nhận kịch bản và tối đa 4 tin gần đây với mô hình này."}</small>
          <div className="row quick">{["Cận cảnh","Thêm mưa","Bí ẩn hơn"].map(txt=><button disabled={busy||!!proposal} key={txt} onClick={()=>send(txt)}>{txt}</button>)}</div>
          <form onSubmit={e=>{e.preventDefault();void send(instruction);}}>
            <textarea placeholder={"Góp ý cho cảnh "+(index+1)+"…"} aria-label="Nhắn trợ lý" value={instruction} maxLength={600} onChange={e=>setInstruction(e.target.value)}
              onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();void send(instruction);}}}/>
            <button className="primary" disabled={busy||!instruction.trim()||!!proposal} aria-label="Gửi"><ArrowUp/></button>
          </form>
        </div>
      </aside>
    </main>
    {dialog==="export"&&<ExportModal film={film} close={()=>setDialog(null)}/>}
    {dialog==="story"&&<Modal title="Cốt truyện" onClose={()=>setDialog(null)}>
      <textarea className="story-draft" value={draft} aria-label="Cốt truyện gốc" onChange={e=>setDraft(e.target.value)} maxLength={4000}/>
      <Choices value={film} onChange={o=>{
        if(o.seconds===film.seconds)update({...film,...o});
        else update({...film,...o,shots:film.shots.map(s=>({...s,duration:o.seconds/3}))});
      }}/>
      <p className="hint">Cài đặt được lưu ngay. Sửa cốt truyện sẽ giữ nguyên từng cảnh. Chọn tạo lại để mở thành một dự án mới.</p>
      <div className="row end">
        <button className="soft" disabled={!draft.trim()} onClick={()=>{update({...film,story:draft.trim()});setDialog(null);}}>Lưu cốt truyện</button>
        <button className="primary" disabled={!draft.trim()||busy} onClick={()=>remix(draft.trim())}>Tạo lại</button>
      </div>
    </Modal>}
  </div>;
}
