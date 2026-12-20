import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, BookOpen, ChevronRight, Clapperboard, Compass, FileUp, FolderOpen, HelpCircle,
  WandSparkles, Shuffle, Play, Sparkles, Heart, Layers3, Plus, Search, Trash2, Settings2, CircleHelp,
  ArrowRight, Monitor, BookText, LoaderCircle, Copy, Clock3 } from "lucide-react";
import Link from "next/link";
import { apiBase } from "@/lib/api";
import { clock, examples, generate, initial, makeProject, type Project, type Settings } from "@/lib/film";
import { Choices, Mark, Modal, Still } from "./studio-ui";
import { Preview } from "./preview";

export type View = "home"|"library"|"explore";
const nav = [
  { id:"home", name:"Tạo phim", icon:Clapperboard, path:"#tao-phim" },
  { id:"library", name:"Dự án của tôi", icon:FolderOpen, path:"#du-an" },
  { id:"explore", name:"Khám phá", icon:Compass, path:"#kham-pha" },
];

export function Header({view}:{view:View}) {
  const [popup,setPopup] = useState<"help"|"profile"|null>(null);
  return <header className="bar">
    <div className="bound bar-inner">
      <a className="logo" href="#tao-phim"><Mark/>Phim AI</a>
      <nav aria-label="Điều hướng chính">{nav.map(({id,name,icon:Icon,path})=>
        <a key={id} href={path} aria-current={view===id?"page":undefined}><Icon/>{name}</a>)}
      </nav>
      <div className="row account">
        <button className="row guide" onClick={()=>setPopup("help")} aria-label="Hướng dẫn"><CircleHelp/><span>Hướng dẫn</span></button>
        <button className="avatar" aria-label="Không gian cá nhân" onClick={()=>setPopup("profile")}>TB</button>
      </div>
    </div>
    {popup==="help"&&<Modal title="Từ cốt truyện đến bản dựng" onClose={()=>setPopup(null)}>
      <div className="steps">
        <p><BookOpen/>Nhập cốt truyện hoặc dùng một trong bốn ý tưởng mẫu. Chọn phong cách, tỉ lệ và thời lượng.</p>
        <p><Sparkles/>“Bản mẫu” chia câu theo quy tắc, không gọi AI. Muốn dùng GPT-OSS, thêm GROQ_API_KEY vào apps/backend/.env và khởi động lại FastAPI.</p>
        <p><Layers3/>Chỉnh từng cảnh, đổi ảnh và duyệt đề xuất của trợ lý. Các thay đổi tự lưu trong trình duyệt này.</p>
        <p><Clapperboard/>Nhập clip của bạn hoặc dùng ảnh tĩnh để xuất WebM không tiếng. Bạn cũng có thể tải kịch bản. Bản này chưa sinh chuyển động bằng AI.</p>
      </div>
      <Link href="/system" className="soft row"><Monitor/>Kiểm tra kết nối <ArrowUpRight/></Link>
    </Modal>}
    {popup==="profile"&&<Modal title="Không gian của tôi" onClose={()=>setPopup(null)}>
      <p className="hint">Các dự án và ảnh được lưu bằng IndexedDB trong trình duyệt này. Xóa dữ liệu trang hoặc đổi địa chỉ truy cập sẽ khiến bạn không thấy dự án cũ.</p>
      <div className="profile">
        <a href="#du-an" onClick={()=>setPopup(null)}><FolderOpen/>Dự án của tôi</a>
        <Link href="/system"><Settings2/>Trạng thái hệ thống</Link>
        <a target="_blank" rel="noreferrer" href={apiBase+"/docs"}><BookText/>Tài liệu FastAPI</a>
        <button onClick={()=>setPopup("help")}><HelpCircle/>Cách tạo phim</button>
      </div>
    </Modal>}
  </header>;
}

type ComposerProps = {story:string; setStory:(s:string)=>void; options:Settings;
  setOptions:(s:Settings)=>void; open:(film:Project)=>void; suggest:()=>void};
export function Composer({story,setStory,options,setOptions,open,suggest}:ComposerProps){
  const file=useRef<HTMLInputElement>(null);
  const area=useRef<HTMLTextAreaElement>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function start(){
    const value=story.trim();
    if(!value){
      setError("Hãy viết vài dòng cốt truyện hoặc bấm Gợi ý cho tôi.");
      area.current?.focus();
      return;
    }
    if(busy)return;
    setError("");setBusy(true);
    try {
      const result= options.model==="local" ? undefined : await generate(value,options);
      open(makeProject(value,options,result));
    } catch(e) {setError((e as Error).message);}
    finally {setBusy(false);}
  }
  return <section className="creation">
    <h1>Từ câu chuyện đến <em>thước phim</em></h1>
    <p className="intro">Viết ý tưởng, cùng AI chia cảnh và dựng nên bộ phim của bạn.</p>
    <div className="prompt-wrap">
      <div className="prompt">
        <div className="row between input-heading">
          <label htmlFor="story"><BookOpen/>Cốt truyện</label>
          <button className="import" onClick={()=>file.current?.click()} disabled={busy}><FileUp/>Nhập tệp</button>
          <input hidden type="file" accept=".txt,.md,text/plain,text/markdown" ref={file} onChange={async e=>{
            const chosen=e.target.files?.[0];e.target.value="";
            if(!chosen)return;
            if(!/\.(txt|md)$/i.test(chosen.name)||chosen.size>64000){setError("Chọn tệp TXT hoặc Markdown tối đa 4.000 ký tự.");return;}
            try{
              const text=await chosen.text();
              if(text.length>4000){setError("Cốt truyện dài hơn 4.000 ký tự. Hãy rút gọn rồi thử lại.");return;}
              setError("");setStory(text);
            }catch{setError("Không đọc được tệp này.");}
          }}/>
        </div>
        <textarea id="story" ref={area} aria-label="Cốt truyện" value={story} disabled={busy} maxLength={4000}
          onChange={e=>{setStory(e.target.value);setError("");}}
          onKeyDown={e=>{if((e.ctrlKey||e.metaKey)&&e.key==="Enter"){e.preventDefault();void start();}}}
          placeholder="Kể câu chuyện của bạn… Một ý tưởng nhỏ cũng có thể trở thành bộ phim tuyệt vời."/>
        <div className="row prompt-footer">
          <Choices value={options} onChange={v=>{setOptions(v);setError("");}}/>
          <button className="primary generate" onClick={start} disabled={busy}>{busy?<LoaderCircle className="spin"/>:<Sparkles/>}{busy?"Đang viết…":"Tạo phân cảnh"}</button>
        </div>
      </div>
    </div>
    {error&&<p className="error-note" role="alert">{error}</p>}
    <div className="suggestions row">
      <button onClick={()=>{setError("");suggest();area.current?.focus();}} disabled={busy}><Shuffle/>Gợi ý cho tôi</button>
      <span className="counter">{story.length} / 4000</span>
    </div>
  </section>;
}

export function Gallery({full,pickStory}:{full:boolean;pickStory:(i:number)=>void}) {
  const [fav,setFav]=useState<string[]>([]);
  const [filter,setFilter]=useState(false);
  const [sample,setSample]=useState<Project|null>(null);
  const [storageError,setStorageError]=useState(false);
  useEffect(()=>{
    const timer=window.setTimeout(()=>{
      try{setFav(JSON.parse(localStorage.getItem("phim-favorites") || "[]"));}catch{setStorageError(true);}
    },0);
    return ()=>clearTimeout(timer);
  },[]);
  function toggle(id:string){
    const next=fav.includes(id)?fav.filter(k=>k!==id):[...fav,id];
    setFav(next);
    try{localStorage.setItem("phim-favorites",JSON.stringify(next));}catch{setStorageError(true);}
  }
  return <section className={"gallery bound "+(full?"full":"")}>
    <div className="row between section-title">
      <h2>{full?"Khám phá":"Cảm hứng sáng tạo"}</h2>
      {full?<button className={"soft "+(filter?"picked":"")} onClick={()=>setFilter(!filter)}><Heart/>Yêu thích ({fav.length})</button>
        :<a className="text-link" href="#kham-pha">Xem tất cả<ChevronRight/></a>}
    </div>
    {full&&<p className="hint">Xem bản dựng thử, chọn một cốt truyện rồi kể lại theo cách của bạn.</p>}
    {storageError&&<p role="alert">Không lưu được mục yêu thích trong trình duyệt này.</p>}
    {filter&&!fav.length&&<div className="empty"><Heart/>Chưa có phim yêu thích.<button className="soft" onClick={()=>setFilter(false)}>Xem tất cả</button></div>}
    <div className="poster-grid">{examples.map((example,i)=>{
      if(filter&&!fav.includes(example.id))return null;
      return <article className="sample-card" key={example.id}>
        <div className="poster">
          <button className="picture" onClick={()=>setSample(makeProject(example.story,{...initial,style:example.style}))} aria-label={"Xem "+example.title}>
            <Still cover={example.id}/><span className="cover-gradient"/>
            <span className="play-disc"><Play fill="currentColor"/></span>
            <span className="time">00:15</span>
          </button>
          <button className="favorite" aria-label={"Yêu thích "+example.title} aria-pressed={fav.includes(example.id)} onClick={()=>toggle(example.id)}>
            <Heart fill={fav.includes(example.id)?"currentColor":"none"}/>
          </button>
        </div>
        <button className="poster-title row between" onClick={()=>pickStory(i)}>
          <span>{example.title}<small>{example.genre}</small></span><ArrowUpRight/>
        </button>
        {full&&<><p>{example.story}</p><button className="use" onClick={()=>pickStory(i)}>Dùng cốt truyện<ArrowRight/></button></>}
      </article>;
    })}</div>
    {sample&&<Modal title={sample.title} onClose={()=>setSample(null)} wide>
      <Preview film={sample} autoPlay/>
      <p className="hint">{sample.story}</p>
      <div className="row between foot-actions"><small>3 cảnh · 15 giây · Ảnh mẫu</small>
        <button className="primary" onClick={()=>{setSample(null);pickStory(examples.findIndex(e=>e.id===sample.cover));}}><WandSparkles/>Dùng cốt truyện</button>
      </div>
    </Modal>}
  </section>;
}

export function Library({list,open,remove}:{list:Project[];open:(film:Project)=>void;remove:(id:string)=>void}){
  const [query,setQuery]=useState("");
  const [deleting,setDeleting]=useState<Project|null>(null);
  const filtered = list.filter(p=>p.title.toLowerCase().includes(query.trim().toLowerCase()));
  return <main className="bound library">
    <div className="row between section-title"><h1>Dự án của tôi</h1><a className="primary" href="#tao-phim"><Plus/>Tạo phim mới</a></div>
    <div className="row between library-tools"><span>{list.length} dự án trên trình duyệt này</span>
      <label><Search/><input value={query} placeholder="Tìm tên phim" aria-label="Tìm tên phim" onChange={e=>setQuery(e.target.value)}/></label>
    </div>
    {!filtered.length&&<div className="empty"><FolderOpen/>{query?"Không tìm thấy phim phù hợp.":"Bạn chưa có bản dựng nào."}
      {query?<button className="soft" onClick={()=>setQuery("")}>Xóa tìm kiếm</button>:<a className="soft" href="#tao-phim">Bắt đầu câu chuyện<ArrowRight/></a>}</div>}
    <div className="poster-grid">{filtered.map(p=><article className="sample-card" key={p.id}>
      <button className="poster project-open" aria-label={"Mở "+p.title} onClick={()=>open(p)}>
        <Still cover={p.cover} panel={p.shots[0].panel} image={p.shots[0].image}/>
        <span className="cover-gradient"/><span className="time">{clock(p.seconds)}</span>
      </button>
      <button className="poster-title row between" onClick={()=>open(p)}>{p.title}<ArrowUpRight/></button>
      <div className="row library-meta"><Clock3/>{new Date(p.updated).toLocaleDateString("vi-VN")}
        <button aria-label={"Nhân bản "+p.title} title="Nhân bản" className="icon-btn" onClick={()=>open({...p,id:crypto.randomUUID(),title:(p.title+" (bản sao)").slice(0,90)})}><Copy/></button>
        <button aria-label={"Xóa "+p.title} className="icon-btn" onClick={()=>setDeleting(p)}><Trash2/></button>
      </div>
    </article>)}</div>
    {deleting&&<Modal title="Xóa dự án?" onClose={()=>setDeleting(null)}>
      <p className="hint">“{deleting.title}” cùng các ảnh và chỉnh sửa sẽ bị xóa khỏi trình duyệt này.</p>
      <div className="row end"><button className="soft" onClick={()=>setDeleting(null)}>Hủy</button>
        <button className="danger" onClick={()=>{remove(deleting.id);setDeleting(null);}}>Xóa dự án</button>
      </div>
    </Modal>}
  </main>;
}
