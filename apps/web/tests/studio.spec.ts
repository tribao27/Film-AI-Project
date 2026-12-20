import { expect, test, type Page } from "@playwright/test";

async function startSample(page:Page){
  await page.goto("/");
  await page.getByRole("button",{name:"Gợi ý cho tôi"}).click();
  await page.getByRole("button",{name:"Tạo phân cảnh"}).click();
  await expect(page.getByRole("heading",{name:"Bản dựng thử"})).toBeVisible();
}

test("Local edit, review before applying, undo, reorder and reopen",async({page})=>{
  const sent:string[]=[];
  page.on("request",req=>{if(req.url().includes("/api/v1/storyboard"))sent.push(req.method());});
  await startSample(page);
  await page.getByLabel("Tên phim").fill("Tín hiệu lúc nửa đêm");
  const text=page.getByLabel("Nội dung cảnh");
  const original=await text.inputValue();
  await page.getByRole("button",{name:"Thêm mưa"}).click();
  await expect(text).toHaveValue(original);
  await page.getByRole("button",{name:"Áp dụng"}).click();
  await expect(text).toHaveValue(/Mưa rơi dày/);
  await page.getByRole("button",{name:"Hoàn tác"}).click();
  await expect(text).toHaveValue(original);
  await page.getByLabel("Thời lượng cảnh").selectOption("7");
  await page.getByRole("button",{name:"Chuyển cảnh sang phải"}).click();
  await expect(page.getByLabel("Chọn cảnh 2")).toHaveAttribute("aria-pressed","true");
  await expect(page.getByText("Đã lưu trên máy")).toBeVisible();
  await page.reload();
  await page.getByLabel("Chọn cảnh 2").click();
  await expect(text).toHaveValue(original);
  await expect(page.getByLabel("Thời lượng cảnh")).toHaveValue("7");
  await page.getByLabel("Về dự án").click();
  await page.getByLabel("Nhân bản Tín hiệu lúc nửa đêm").click();
  await expect(page.getByLabel("Tên phim")).toHaveValue(/bản sao/);
  await page.getByLabel("Về dự án").click();
  await page.getByLabel(/Xóa Tín hiệu lúc nửa đêm .*bản sao/).click();
  await page.getByRole("button",{name:"Xóa dự án",exact:true}).click();
  await expect(page.getByText(/1 dự án trên trình duyệt/)).toBeVisible();
  await page.getByLabel("Mở Tín hiệu lúc nửa đêm").click();
  await expect(page.getByLabel("Tên phim")).toHaveValue("Tín hiệu lúc nửa đêm");
  expect(sent).toEqual([]);
});

test("Mobile discovery, use a template, choose portrait and replace an image",async({page})=>{
  await page.setViewportSize({width:375,height:812});
  await page.goto("/");
  await page.getByRole("link",{name:"Khám phá"}).click();
  await page.getByLabel("Yêu thích Đốm sáng trong rừng").click();
  await page.getByRole("button",{name:"Yêu thích (1)"}).click();
  await expect(page.locator("article")).toHaveCount(1);
  await page.getByLabel("Xem Đốm sáng trong rừng").click();
  await page.getByRole("dialog").getByText("Dùng cốt truyện").click();
  await expect(page.getByLabel("Cốt truyện")).toHaveValue(/cáo nhỏ/);
  await page.getByLabel(/Khung hình/).click();
  await page.getByRole("button",{name:"9:16"}).click();
  await page.getByRole("button",{name:"Tạo phân cảnh"}).click();
  const screen=page.getByLabel("Phát phim");
  await expect(screen).toBeVisible();
  const rect=await screen.boundingBox();
  expect(rect!.width/rect!.height).toBeCloseTo(9/16,2);
  await page.locator('input[accept^="image"]').setInputFiles("public/films/cloud.webp");
  await expect(page.getByLabel("Dùng lại ảnh mẫu")).toBeVisible();
  await page.getByLabel("Dùng lại ảnh mẫu").click();
  await page.getByRole("button",{name:"Cận cảnh"}).click();
  await page.getByRole("button",{name:"Bỏ qua"}).click();
  await expect(page.getByLabel("Góc máy")).toHaveValue(/Trung cảnh/);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});

test("Groq mock keeps the story on a limit error and sends only text when editing",async({page})=>{
  const shots=Array.from({length:3},(_,i)=>({title:"Cảnh "+i,text:"Đèn bật sáng.",camera:"Góc cao"}));
  const bodies:Record<string,unknown>[]=[];
  await page.route("**/api/v1/storyboard/models",r=>r.fulfill({json:{groq:true}}));
  await page.route("**/api/v1/storyboard",r=>{
    bodies.push(r.request().postDataJSON());
    if (bodies.length===1)return r.fulfill({status:429,json:{detail:"Tạm hết hạn mức."}});
    return r.fulfill({json:{title:"Đèn đêm",shots,reply:"Chú ý ánh sáng."}});
  });
  await page.goto("/");
  await page.locator('input[type=file]').setInputFiles({name:"story.md",mimeType:"text/markdown",buffer:Buffer.from("Đêm trên phố.")});
  await page.getByLabel(/Mô hình kịch bản/).click();
  await page.getByRole("button",{name:/GPT-OSS 20B/}).click();
  await page.getByText("Tạo phân cảnh").click();
  await expect(page.getByText("Tạm hết hạn mức.")).toBeVisible();
  await expect(page.getByLabel("Cốt truyện")).toHaveValue("Đêm trên phố.");
  await page.getByText("Tạo phân cảnh").click();
  await page.getByLabel("Chọn cảnh 3").click();
  await page.locator('input[accept^="image"]').setInputFiles("public/films/summer.webp");
  await expect(page.getByLabel("Dùng lại ảnh mẫu")).toBeVisible();
  await page.getByLabel("Nhắn trợ lý").fill("Để trời sáng sớm.");
  await page.getByRole("button",{name:"Gửi",exact:true}).click();
  await expect(page.getByRole("button",{name:"Áp dụng"})).toBeVisible();
  expect(bodies[2]).toMatchObject({model:"openai/gpt-oss-20b",focus:2,current:shots,
    history:[{who:"ai",text:"Chú ý ánh sáng."}]});
  expect(JSON.stringify(bodies)).not.toContain("data:image");
});

test("Export a playable silent WebM and a UTF-8 script",async({page})=>{
  test.setTimeout(50000);
  await startSample(page);
  for(let i=1;i<=3;i++){
    await page.getByLabel("Chọn cảnh "+i).click();
    await page.getByLabel("Thời lượng cảnh").selectOption("2");
  }
  await page.getByText("Xuất phim").click();
  const txt=page.waitForEvent("download");
  await page.getByText("Tải kịch bản TXT").click();
  const bytes:Buffer[]=[];
  for await(const chunk of await (await txt).createReadStream())bytes.push(chunk);
  expect(Buffer.concat(bytes).toString()).toContain("CẢNH 3 · Bình minh · 2 giây");
  const webm=page.waitForEvent("download",{timeout:24000});
  await page.getByText("Xuất video WebM").click();
  const file=await webm;
  expect(file.suggestedFilename()).toMatch(/\.webm$/);
  const chunks:Buffer[]=[];
  for await(const chunk of await file.createReadStream())chunks.push(chunk);
  const dimensions=await page.evaluate(async b64=>{
    const player=document.createElement("video");
    player.muted=true;
    player.src="data:video/webm;base64,"+b64;
    await player.play();
    player.pause();
    return [player.videoWidth,player.videoHeight];
  },Buffer.concat(chunks).toString("base64"));
  expect(dimensions).toEqual([1280,720]);
});

test("Keep imported video after reload, preview and render its frames",async({page})=>{
  test.setTimeout(45000);
  await startSample(page);
  for(let i=3;i>=1;i--){
    await page.getByLabel("Chọn cảnh "+i).click();
    await page.getByLabel("Thời lượng cảnh").selectOption("2");
  }
  const sample=await page.evaluate(async()=>{
    const canvas=document.createElement("canvas");
    canvas.width=160;canvas.height=90;
    const stream=canvas.captureStream(20);
    const recorder=new MediaRecorder(stream,{mimeType:"video/webm"});
    const result=new Promise<number[]>(resolve=>{
      recorder.ondataavailable=async e=>resolve(Array.from(new Uint8Array(await e.data.arrayBuffer())));
    });
    recorder.start();
    const ctx=canvas.getContext("2d")!;
    for(let i=0;i<18;i++){
      ctx.fillStyle=i<6?"red":"blue";
      ctx.fillRect(0,0,160,90);
      await new Promise(r=>setTimeout(r,55));
    }
    recorder.stop();
    stream.getTracks().forEach(t=>t.stop());
    return result;
  });
  await page.locator('input[accept^="video"]').setInputFiles({name:"test.webm",mimeType:"video/webm",buffer:Buffer.from(sample)});
  await expect(page.getByText("Thay clip")).toBeVisible();
  await expect(page.getByText("Đã lưu trên máy")).toBeVisible();
  await page.reload();
  await page.getByLabel("Phát phim").click();
  await expect.poll(()=>page.locator("video").evaluate((v:HTMLVideoElement)=>v.currentTime)).toBeGreaterThan(.2);
  await page.getByRole("button",{name:"Chọn cảnh 1"}).click();
  await page.getByText("Xuất phim").click();
  const webm=page.waitForEvent("download",{timeout:24000});
  await page.getByText("Xuất video WebM").click();
  const chunks:Buffer[]=[];
  for await(const chunk of await (await webm).createReadStream())chunks.push(chunk);
  const colors=await page.evaluate(async b64=>{
    const video=document.createElement("video");
    video.muted=true;
    video.src="data:video/webm;base64,"+b64;
    const ctx=document.createElement("canvas").getContext("2d")!;
    const rgb=()=>{ctx.drawImage(video,0,0,300,150);return Array.from(ctx.getImageData(50,20,1,1).data);};
    await video.play();
    const first=rgb();
    await new Promise(resolve=>setTimeout(resolve,950));
    const second=rgb();
    video.pause();
    return [first,second];
  },Buffer.concat(chunks).toString("base64"));
  expect(colors[0][0]).toBeGreaterThan(200);
  expect(colors[1][2]).toBeGreaterThan(200);
});
