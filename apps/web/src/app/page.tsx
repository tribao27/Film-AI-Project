"use client";

import { useEffect, useRef, useState } from "react";
import { Composer, Gallery, Header, Library, type View } from "@/components/landing";
import { Editor } from "@/components/editor";
import { examples, initial, type Project } from "@/lib/film";
import { projects, remove, save } from "@/lib/library";
import "./editor.css";

export default function Studio(){
  const [story,setStory] = useState("");
  const [options,setOptions] = useState(initial);
  const [hash,setHash] = useState("");
  const [films,setFilms] = useState<Project[]>([]);
  const [ready,setReady] = useState(false);
  const [saving,setSaving] = useState<"saving"|"saved"|"error">("saved");
  const pending=useRef(Promise.resolve());
  useEffect(()=>{
    function route(){setHash(window.location.hash);window.scrollTo(0,0);}
    const timer=window.setTimeout(route,0);
    window.addEventListener("hashchange",route);
    let alive=true;
    projects().then(list=>{if(alive)setFilms(list.sort((a,b)=>b.updated-a.updated));})
      .catch(()=>{if(alive)setSaving("error");}).finally(()=>{if(alive)setReady(true);});
    return ()=>{alive=false;window.clearTimeout(timer);window.removeEventListener("hashchange",route);};
  },[]);

  function persist(task:()=>Promise<unknown>){
    setSaving("saving");
    const job=pending.current.then(task).then(()=>{if(job===pending.current)setSaving("saved");})
      .catch(()=>setSaving("error"));
    pending.current=job;
  }
  function update(value:Project) {
    const next={...value, updated:Date.now()};
    setFilms(all=>[next,...all.filter(p=>p.id!==next.id)]);
    persist(()=>save(next));
  }
  function open(film:Project){
    update(film);
    location.hash="phim/"+film.id;
  }
  function pickStory(i:number){
    const e=examples[i];
    setStory(e.story);
    setOptions(s=>({...s,style:e.style}));
    if(hash&&hash!=="#tao-phim")location.hash="tao-phim";
    window.scrollTo({top:0,behavior:"smooth"});
    setTimeout(()=>document.getElementById("story")?.focus({preventScroll:true}),80);
  }
  const project=films.find(f=>hash==="#phim/"+f.id);
  const view:View=hash==="#du-an"?"library":hash==="#kham-pha"?"explore":"home";
  if(project)return <Editor key={project.id} film={project} update={update} saving={saving}
    remix={story=>{
      const {model,style,ratio,seconds}=project;
      setOptions({model,style,ratio,seconds:[9,15,30].includes(seconds)?seconds:15});
      setStory(story);
      location.hash="tao-phim";
    }}/>;
  return <div className={"studio "+view}>
    <Header view={view}/>
    {saving==="error"&&<p className="error-note" role="alert">Trình duyệt không lưu được dự án. Kiểm tra dung lượng hoặc tải kịch bản trước khi đóng trang.</p>}
    {hash.startsWith("#phim/")?
      <div className="empty">{ready?"Không tìm thấy dự án trên trình duyệt này.":"Đang mở dự án…"}<a className="soft" href="#du-an">Về dự án</a></div>:
      view==="library"?<Library list={films} open={open} remove={id=>{
        setFilms(all=>all.filter(p=>p.id!==id));persist(()=>remove(id));
      }}/>:
      <main>
        {view==="home"&&<Composer story={story} setStory={setStory} options={options} setOptions={setOptions}
          open={open} suggest={()=>pickStory((examples.findIndex(e=>e.story===story)+1)%examples.length)}/>}
        <Gallery key={view} full={view==="explore"} pickStory={pickStory}/>
      </main>}
  </div>;
}
