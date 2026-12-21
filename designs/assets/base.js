const $ = (s, ref = document) => ref.querySelector(s);
const $$ = (s, ref = document) => Array.from(ref.querySelectorAll(s));
const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
const films = [
  {
    img: "signal",
    title: "Tín hiệu cuối cùng",
    kind: "Khoa học viễn tưởng",
    color: "#99345e",
    story:
      "Giữa Sài Gòn năm 2089, một nữ giao liên nghe thấy lời nhắn từ tương lai. Cô chỉ còn một đêm để thay đổi lịch sử.",
  },
  {
    img: "cloud",
    title: "Đại dương trên mây",
    kind: "Kỳ ảo",
    color: "#577ed3",
    story:
      "Một nhà thám hiểm đi tìm đại dương trên đỉnh núi. Giữa biển mây, anh nghe tiếng gọi của một chú cá voi khổng lồ.",
  },
  {
    img: "ember",
    title: "Đốm sáng trong rừng",
    kind: "Hoạt hình",
    color: "#a54d22",
    story:
      "Một chú cáo nhỏ đi lạc giữa rừng sâu. Một đốm sáng dẫn chú qua con suối, về ngôi làng bên kia thung lũng.",
  },
  {
    img: "summer",
    title: "Chuyến tàu mùa hạ",
    kind: "Tình cảm",
    color: "#ae7c4a",
    story:
      "Sau mười năm, Hạ lên lại chuyến tàu cũ. Cô mang theo bức ảnh của một lời hẹn và đi tìm người đã đợi mình.",
  },
];
const mark =
  '<svg viewBox="0 0 42 40" fill="none" aria-hidden="true"><path d="m1 15 18 7L41 13 31 33H11Z" fill="var(--accent)"/><path d="M10 15 20 1 19 20Z" fill="currentColor"/><path d="M23 6 32 15 22 20Z" fill="var(--accent)"/><path d="M19 22 31 33H11Z" fill="currentColor" opacity=".5"/></svg>';
function art(i, panel = 0) {
  const f = films[i];
  return `<span aria-hidden="true" class="art ${i === 4 ? "single" : ""}" style="--src:url('${new URL("assets/" + f.img + ".webp", document.baseURI).href}');--pos:${panel % 2 ? "99.6%" : "0.4%"} ${panel > 1 ? "99.6%" : "0.4%"}"></span>`;
}
const num = (n) => String(n).padStart(2, "0");
function posters(list) {
  return list
    .map(
      (i) =>
        `<button class="poster" data-film="${i}">${art(i)}<span class="caption row spread"><span><b>${films[i].title}</b><small>${films[i].kind}</small></span><span class="play-badge">${icons.Play}</span></span></button>`,
    )
    .join("");
}
function select(label, icon, opts) {
  return `<label class="select">${icons[icon]}<select aria-label="${label}">${opts.map((t) => "<option>" + t + "</option>").join("")}</select>${icons.ChevronDown}</label>`;
}
function storybox() {
  return `<form class="storybox"><textarea aria-label="Cốt truyện" maxlength="2000" placeholder="Kể câu chuyện bạn muốn đưa lên màn ảnh…"></textarea><footer>${select("Mô hình", "Aperture", ["Veo 3", "Kling", "Wan 2.2"])}${select("Khung hình", "Monitor", ["16:9", "9:16", "1:1"])}${select("Thời lượng", "Timer", ["15 giây", "30 giây", "60 giây"])}<button type="button" class="link idea" aria-label="Gợi ý cốt truyện" data-do="idea">${icons.Shuffle}</button><button class="solid" type="submit">${icons.Sparkles}Tạo phân cảnh</button></footer></form>`;
}
function hydrate() {
  $$("[data-i]").forEach((el) => (el.outerHTML = icons[el.dataset.i]));
  $$("[data-brand]").forEach((el) => (el.innerHTML = mark + "Phim AI"));
  $$("[data-stories]").forEach(
    (el) => (el.innerHTML = posters(el.dataset.stories.split(",").map(Number))),
  );
  $$("[data-compose]").forEach((el) => (el.innerHTML = storybox()));
  $$("[data-home]").forEach((el) => {
    el.innerHTML = icons.LayoutGrid;
    el.href = "http://127.0.0.1:3000/";
    el.title = "Mở website Quỹ đạo";
    el.setAttribute("aria-label", el.title);
  });
  if (window.top !== window) $$('a[href="http://127.0.0.1:3000/"]').forEach((el) => (el.target = "_top"));
}
const modal = document.createElement("dialog");
document.body.append(modal);
const toast = document.createElement("div");
toast.id = "toast";
toast.hidden = true;
toast.role = "status";
document.body.append(toast);
let counter = 0,
  lastStory = "",
  timer;
function say(msg) {
  toast.hidden = false;
  toast.textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(() => (toast.hidden = true), 2700);
}
function show(title, content) {
  modal.innerHTML = `<div class="panel"><header class="row spread"><h2 id="dlg-title">${title}</h2><button class="circle" aria-label="Đóng" data-do="close">${icons.X}</button></header>${content}<small class="notice">Bản xem thử giao diện · Dữ liệu mẫu · Không gọi AI</small></div>`;
  modal.setAttribute("aria-labelledby", "dlg-title");
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
modal.onclick = (e) => {
  if (e.target === modal) modal.close();
};
function useStory(s = "") {
  if (modal.open) modal.close();
  let box = $("main .storybox textarea");
  if (!box) {
    show("Tạo phim mới", storybox());
    box = $("textarea", modal);
  }
  box.value = s;
  box.focus();
  box.scrollIntoView({ behavior: motion ? "smooth" : "instant", block: "center" });
}
function filmDetails(i) {
  const f = films[i];
  show(
    f.title,
    `<div class="artbox">${art(i)}</div><p>${f.story}</p><div class="row spread"><span class="small">${f.kind} · 15 giây</span><button class="solid" data-use="${i}">${icons.WandSparkles}Dùng ý tưởng</button></div>`,
  );
}
function scenes(form) {
  const data = $("textarea", form).value.trim() || films[0].story;
  const settings = $$("select", form).map((el) => el.value);
  const idx = films.findIndex((f) => f.story === data);
  lastStory = data;
  const lines = data.split(/(?<=[.!?…])\s+|\n+/).filter(Boolean);
  const names = ["Mở đầu", "Cao trào", "Kết thúc"];
  show(
    "Phân cảnh dự kiến",
    `<p>${settings.join(" · ")} · 3 cảnh minh họa</p>${names.map((name, i) => `<div class="frame row"><div class="thumb">${art(idx < 0 ? [2, 0, 1][i] : idx, i + 1)}</div><label>${num(i + 1)} / ${name}<input aria-label="Cảnh ${i + 1}"></label></div>`).join("")}<footer class="row spread"><button class="link" data-do="edit">${icons.ArrowLeft}Sửa truyện</button><button class="solid" data-do="close">${icons.Check}Xong</button></footer>`,
  );
  $$("input", modal).forEach(
    (el, i) =>
      (el.value =
        lines[i] || ["Khám phá bối cảnh", "Sự xuất hiện bất ngờ", "Hành trình mới bắt đầu"][i]),
  );
}
document.addEventListener("submit", (e) => {
  if (e.target.matches(".storybox")) {
    e.preventDefault();
    scenes(e.target);
  }
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-do],[data-film],[data-use]");
  if (!b) return;
  if (b.dataset.film !== undefined) return filmDetails(+b.dataset.film);
  if (b.dataset.use !== undefined) return useStory(films[+b.dataset.use].story);
  switch (b.dataset.do) {
    case "close":
      modal.close();
      break;
    case "new":
      useStory();
      break;
    case "edit":
      useStory(lastStory);
      break;
    case "idea": {
      const el = modal.open ? $("textarea", modal) : $(".storybox textarea");
      el.value = films[counter++ % films.length].story;
      el.focus();
      break;
    }
    case "projects":
      show(
        "Dự án của tôi",
        '<p>Chọn để xem lại cốt truyện của một dự án mẫu.</p><div class="poster-row">' +
          posters([0, 3, 2, 1]) +
          "</div>",
      );
      break;
    case "library":
      show("Kho cảm hứng", '<div class="poster-row">' + posters([0, 2, 1, 3]) + "</div>");
      break;
    case "help":
      show(
        "Chào bạn đến với Phim AI",
        "<p>" +
          document.body.dataset.guide +
          '</p><p>Bạn có thể thử nhập truyện, chọn mô hình và xem bố cục ba cảnh. Đóng hoặc tải lại trang sẽ đặt lại bản thử.</p><a class="solid" href="http://127.0.0.1:3000/">' +
          icons.LayoutGrid +
          "Mở website Quỹ đạo</a>",
      );
      break;
  }
});
hydrate();
