import { Check, ChevronDown, Cpu, X, VenetianMask, Crop, Timer } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { apiBase } from "@/lib/api";
import { filmArt, models, ratios, styles, type Settings, type Model } from "@/lib/film";

export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 40 38" fill="none" aria-hidden>
      <defs>
        <linearGradient id="mark-light" x1="8" y1="1" x2="32" y2="33" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E8DBFF"/><stop offset="1" stopColor="#9974FF"/>
        </linearGradient>
      </defs>
      <path d="M1 14 19 21 39 13 30 31 11 33Z" fill="url(#mark-light)"/>
      <path d="M9 15 20 1 19 19Z" fill="#F4EBFF"/>
      <path d="M22 6 30 15 21 19ZM19 21 30 31 11 33Z" fill="#9869F3"/>
    </svg>
  );
}

export function Modal({title,onClose,children,wide=false}:{
  title:string;onClose:()=>void;children:ReactNode;wide?:boolean
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {dialog.close(); document.body.style.overflow = old;};
  },[]);
  return <dialog className={"studio-modal" + (wide?" wide":"")} aria-label={title}
    ref={ref} onCancel={e=> {e.preventDefault();onClose();}}
    onClick={e=> {if(e.target===e.currentTarget)onClose();}}>
    <div className="modal-body">
      <div className="row between"><h2>{title}</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Đóng"><X/></button>
      </div>
      {children}
    </div>
  </dialog>;
}

export function Still({cover,panel=0,image}: {cover:string;panel?:number;image?:string}) {
  return <span aria-hidden className="still" style={{
    backgroundImage: "url("+(image??filmArt(cover))+")",
    backgroundSize:image?"cover":"202% 202%",
    backgroundPosition:image?"50% 50%":(panel%2 ? "99.6%" : "0.4%")+" "+(panel>1 ? "99.6%" : "0.4%")
  }}/>;
}

type OptionsProps = {value:Settings; onChange:(s:Settings)=>void; onlyModel?:boolean};
export function Choices({value,onChange,onlyModel}:OptionsProps) {
  const [open,setOpen] = useState<keyof Settings|null>(null);
  const [online, setOnline] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if (!open) return;
    function dismiss(e:PointerEvent){if (!ref.current?.contains(e.target as Node))setOpen(null);}
    function escape(e:KeyboardEvent){if(e.key==="Escape")setOpen(null);}
    document.addEventListener("pointerdown",dismiss);
    document.addEventListener("keydown",escape);
    const controller=new AbortController();
    if(open==="model")fetch(apiBase+"/api/v1/storyboard/models",{signal:controller.signal,cache:"no-store"})
      .then(r=>r.json()).then(data=>setOnline(Boolean(data.groq))).catch(()=>{if(!controller.signal.aborted)setOnline(false);});
    return ()=>{document.removeEventListener("pointerdown",dismiss);document.removeEventListener("keydown",escape);controller.abort();};
  },[open]);

  const options = [
    {field:"model", title:"Mô hình kịch bản", icon:Cpu, items:Object.keys(models)},
    {field:"style",title:"Phong cách",icon:VenetianMask,items:styles},
    {field:"ratio",title:"Khung hình",icon:Crop,items:ratios},
    {field:"seconds",title:"Tổng thời lượng",icon:Timer,items:[9,15,30]},
  ] as const;
  function label(field:keyof Settings, val:string|number){
    if(field==="model")return models[val as Model];
    return field==="seconds"?val+" giây":String(val);
  }
  return <div ref={ref} className="choices row">
    {options.slice(0,onlyModel?1:4).map(({field,title,icon:Glyph,items})=>
      <div key={field} className={"selector "+field}>
        <button className="choice" aria-expanded={open===field} aria-label={title+" · "+label(field,value[field])}
          onClick={()=>setOpen(open===field?null:field)}>
          <Glyph/>{label(field,value[field])}<ChevronDown className="chev"/>
        </button>
        {open===field&&<div className="choice-menu">
          <strong>{title}</strong>
          {items.map(item=><button key={item} onClick={()=>{
            onChange({...value,[field]:item});
            setOpen(null);
          }} className={item===value[field]?"chosen":""}>
            <span>{label(field,item)}
              {field==="model"&&<small>{item==="local"?"Chia cảnh theo mẫu · Không gửi dữ liệu":online?"Groq · Dùng văn bản của bạn":"Groq · Cần khóa API"}</small>}
            </span>
            {item===value[field]&&<Check/>}
          </button>)}
          {field==="model"&&<p>{online?"Khi chọn GPT-OSS, nội dung bạn gửi sẽ được xử lý trên Groq.":"Để dùng AI, đặt GROQ_API_KEY trong apps/backend/.env rồi mở lại FastAPI."}</p>}
        </div>}
      </div>)}
  </div>;
}
