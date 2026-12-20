import { apiBase } from "./api";

export const models = {
  local: "Bản mẫu",
  "openai/gpt-oss-20b": "GPT-OSS 20B",
  "openai/gpt-oss-120b": "GPT-OSS 120B",
};
export type Model = keyof typeof models;
export const styles = ["Điện ảnh", "Hoạt hình", "Kỳ ảo", "Hoài niệm"] as const;
export type Style = typeof styles[number];
export const ratios = ["16:9", "9:16", "1:1"] as const;
export type Ratio = typeof ratios[number];
export type Settings = { model: Model; style: Style; ratio: Ratio; seconds: number };
export const initial: Settings = { model: "local", style: "Điện ảnh", ratio: "16:9", seconds: 15 };
export type Line = { title: string; text: string; camera: string };
export type Shot = Line & { panel: number; duration: number; image?: string; clip?: Blob };
export type Message = { who: "user" | "ai"; text: string; model?: Model };
export type Project = Settings & {
  id: string; updated: number; story: string; title: string; cover: string;
  shots: Shot[]; messages: Message[]; sample: boolean;
};
type Example = { id: string; title: string; style: Style; genre: string; story: string; shots: Line[] };
export const examples: Example[] = [
  {
    id: "signal", title: "Tín hiệu cuối cùng", style: "Điện ảnh", genre: "Khoa học viễn tưởng",
    story: "Giữa Sài Gòn năm 2089, một nữ giao liên nhận được cuộn băng từ chính mình trong tương lai. Cô có đến bình minh để phát đi tín hiệu cuối cùng.",
    shots: [
      {title:"Người giao liên",text:"Giữa dòng xe dưới mưa, An trong chiếc áo đỏ bất chợt dừng lại khi nghe tiếng gọi từ túi áo.",camera:"Toàn cảnh phố đêm, máy tiến chậm"},
      {title:"Lời nhắn từ tương lai",text:"Ánh xanh bật sáng trên cuộn băng. Giọng của An thì thầm “Lên mái nhà trước khi trời sáng.”",camera:"Đặc tả cuộn băng, chuyển nét vào đôi mắt"},
      {title:"Bình minh",text:"An nhấn nút phát. Một cột sáng xanh vút lên khỏi thành phố khi mặt trời vừa nhô lên.",camera:"Sau vai, nâng máy qua đường chân trời"},
    ],
  },
  {
    id:"ember", title:"Đốm sáng trong rừng", style:"Hoạt hình", genre:"Hoạt hình",
    story:"Một chú cáo nhỏ đi lạc trong khu rừng tối. Chú đuổi theo một con đom đóm và tìm thấy cả thung lũng đang thắp sáng đường về nhà.",
    shots:[
      {title:"Lạc đường", text:"Cáo nhỏ cuộn khăn xanh, nép bên hốc cây. Một đốm sáng vàng chạm khẽ vào mũi chú.",camera:"Trung cảnh ngang tầm mắt cáo"},
      {title:"Bên kia dòng suối",text:"Đom đóm lượn một vòng rồi bay qua suối. Cáo lấy đà nhảy theo, nước bắn lên lấp lánh.",camera:"Máy bám ngang theo cú nhảy"},
      {title:"Đường về",text:"Cáo bước lên đỉnh đồi. Hàng nghìn đốm sáng lần lượt bật lên dẫn về ngôi làng nhỏ.",camera:"Toàn cảnh từ sau lưng, lùi chậm"},
    ],
  },
  {
    id:"cloud", title:"Đại dương trên mây", style:"Kỳ ảo", genre:"Phiêu lưu",
    story:"Trên đường tìm biển ở nơi cao nhất thế giới, một nhà thám hiểm nghe tiếng cá voi vọng qua mây. Anh bước qua đỉnh núi và nhìn thấy một đại dương giữa bầu trời.",
    shots:[
      {title:"Tiếng gọi",text:"Người lữ khách áo vàng trèo lên bậc đá cuối cùng. Một âm thanh rất trầm vọng qua thung lũng.",camera:"Toàn cảnh theo chân người leo núi"},
      {title:"Chạm vào mây",text:"Một chiếc vây khổng lồ lướt sát đỉnh đầu anh, để lại những hạt sáng lơ lửng.",camera:"Góc thấp, ngước theo chiếc vây"},
      {title:"Biển trời",text:"Cá voi tung đuôi rồi lặn vào biển mây nhuộm màu hoàng hôn. Người lữ khách vẫy tay chào.",camera:"Góc rộng, máy giữ yên đối sáng"},
    ],
  },
  {
    id:"summer",title:"Chuyến tàu mùa hạ",style:"Hoài niệm",genre:"Tình cảm",
    story:"Sau mười năm xa quê, Hạ lên chuyến tàu cũ, mang theo bức ảnh của một lời hẹn. Ở sân ga cuối cùng, có người vẫn chờ cô.",
    shots:[
      {title:"Về miền nắng",text:"Đoàn tàu xanh rẽ qua đồng lúa chín, khói trắng tan trong nắng cuối ngày.",camera:"Toàn cảnh từ trên cao"},
      {title:"Lời hẹn cũ",text:"Hạ vuốt phẳng tấm ảnh ga xép. Trong ô cửa, kỷ niệm mười năm trước hiện về.",camera:"Cận cảnh bàn tay trong nắng xiên"},
      {title:"Người vẫn đợi",text:"Hạ bước xuống sân ga và khựng lại. Dưới hàng cây, người năm ấy vẫn đứng chờ.",camera:"Máy theo sau, chuyển nét về cuối sân ga"},
    ],
  },
];

export const filmArt = (cover: string) => "/films/" + cover + ".webp";
export const clock = (value: number) => "00:" + String(Math.max(0, Math.floor(value))).padStart(2, "0");
export function duration(shots: Shot[]) {
  return shots.reduce((n, shot) => n + shot.duration, 0);
}
export function atTime(shots: Shot[], elapsed: number) {
  let total = 0;
  const index = shots.findIndex(s => (total += s.duration) > elapsed);
  return index === -1 ? shots.length - 1 : index;
}

function localScript(story: string, style: Style): Line[] {
  const lines = story.split(/(?<=[.!?…])\s+|\n+/u).map(t => t.trim()).filter(Boolean);
  const parts = lines.length >= 3 ? lines : lines.flatMap(line => line.split(/,\s*|;\s*|\s+(?:rồi|sau đó|nhưng)\s+/iu));
  const shots = ["Mở đầu", "Chuyển biến", "Kết"].map((title, i) => {
    const start = Math.ceil(i * parts.length / 3);
    const end = Math.ceil((i + 1) * parts.length / 3);
    const fallback = i === 1 ? "Một chuyển động bất ngờ khiến nhân vật dừng lại và nhìn về phía xa." :
      "Máy quay lùi dần, giữ lại một khoảnh khắc lặng trước khi khép cảnh.";
    const camera = ["Toàn cảnh, máy tiến chậm", "Cận cảnh theo chuyển động", "Góc rộng, lùi máy"][i];
    return { title, text: (parts.slice(start, end).join(" ").trim() || fallback).slice(0, 600), camera: camera + " · " + style };
  });
  return shots;
}

export function makeProject(story: string, opts: Settings, board?: Board): Project {
  const template = examples.find(e => e.story === story);
  const cover = template ?? examples.find(e => e.style === opts.style) ?? examples[0];
  const shots = board?.shots ?? template?.shots ?? localScript(story, opts.style);
  const title = board?.title ?? template?.title ?? story.split(/[,.!?\n]/)[0].split(/\s+/).slice(0, 8).join(" ").slice(0, 80);
  return { ...opts, title: title || "Phim chưa đặt tên", id: crypto.randomUUID(),
    story, updated: Date.now(), cover:cover.id, sample: !!template,
    shots: shots.map((s,i) => ({...s,panel:i+1,duration:opts.seconds/3})),
    messages:[{who:"ai", model:opts.model, text:board?.reply ??
      "Đây là bản mẫu 3 cảnh. Chọn một cảnh để thử đổi góc máy, thêm mưa hoặc viết lại nội dung. Bạn duyệt trước khi thay đổi được áp dụng."}],
  };
}

export const scriptOnly = ({title,text,camera}: Shot): Line => ({title,text,camera});
export function suggest(shot: Shot, instruction: string): Line {
  const line = scriptOnly(shot);
  if (/mưa/i.test(instruction)) return {...line, text:("Mưa rơi dày trong ánh đèn. " + line.text).slice(0,600),camera:"Cận cảnh, lấy nét qua làn mưa"};
  if (/cận|gần/i.test(instruction)) return {...line, camera:"Cận cảnh, tiến chậm vào chi tiết biểu cảm"};
  if (/xa|toàn cảnh|rộng/i.test(instruction)) return {...line, camera:"Toàn cảnh từ trên cao, lùi máy để lộ không gian"};
  if (/tối|bí ẩn|kịch tính/i.test(instruction)) return {...line, camera:"Góc thấp, ánh sáng ngược, chuyển động gấp",text:("Ánh đèn vụt tắt. " + line.text).slice(0,600)};
  return {...line,text:instruction.slice(0,600)};
}

type Board = {title:string; shots:Line[];reply:string};
export async function generate(story: string, opts: Settings, edit?: {current: Shot[]; focus:number; instruction:string; messages:Message[]}): Promise<Board> {
  const result = await fetch(apiBase + "/api/v1/storyboard", {
    method: "POST", headers: {"Content-Type":"application/json"},
    body: JSON.stringify({model:opts.model,style:opts.style,ratio:opts.ratio,seconds:opts.seconds,story,
      current:edit?.current.map(scriptOnly), focus:edit?.focus, instruction: edit?.instruction,
      history:edit?.messages.filter(m=>m.model===opts.model).slice(-4).map(({who,text})=>({who,text}))}),
    signal: AbortSignal.timeout(42000),
  }).catch(() => { throw new Error("Không kết nối được FastAPI. Kiểm tra backend hoặc dùng Bản mẫu."); });
  if (!result.ok) {
    const error = await result.json().catch(() => ({}));
    throw new Error(typeof error.detail === "string" ? error.detail : "Chưa tạo được phân cảnh. Kiểm tra backend và thử lại.");
  }
  return result.json();
}
