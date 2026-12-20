const video = document.querySelector("main video");
const nav = document.querySelector("nav");
const scene = video.closest("main");
const reportArea = document.querySelector(".report");

// 只產生一次雜訊貼圖，捲動時不用逐幀重畫。
function makeNoise() {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 256;
    const ctx = tile.getContext("2d");
    const pixels = ctx.createImageData(256, 256);
    for (let i = 0; i < pixels.data.length; i += 4) {
        const gray = Math.random() * 235;
        pixels.data[i] = pixels.data[i + 1] = gray;
        pixels.data[i + 2] = gray + 12;
        pixels.data[i + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    document.body.style.setProperty("--tv-noise", "url(" + tile.toDataURL() + ")");
}
makeNoise();

new IntersectionObserver(([entry]) => {
    reportArea.classList.toggle("in-view", entry.isIntersecting);
}).observe(reportArea);

let pending = false;
const fps = 30; // D-scroll.mp4 的影格率
let position = 0;
let previousTime = 0;
let desiredFrame = 0;
let requestedFrame = 0;

function seekLatest() {
    if (video.seeking || requestedFrame === desiredFrame) return;
    requestedFrame = desiredFrame;
    video.currentTime = requestedFrame / fps;
}

function syncVideo(now) {
    pending = false;
    scene.classList.toggle("scrolled", window.scrollY > 0);
    if (!Number.isFinite(video.duration)) return;

    const page = document.scrollingElement;
    // 回報單不計入影片進度。
    const distance = Math.max(1, scene.offsetTop + scene.offsetHeight - page.clientHeight);
    const progress = Math.min(1, Math.max(0, page.scrollTop / distance));
    const lastFrame = Math.max(0, Math.round(video.duration * fps) - 1);
    const target = Math.round(progress * lastFrame);
    // 平滑滑鼠滾輪的大幅跳動，快速拖動時限制延遲。
    const elapsed = previousTime ? now - previousTime : 16;
    previousTime = now;
    const lag = (position - target) * Math.exp(-elapsed / 55);
    position = target + Math.max(-8, Math.min(8, lag));
    desiredFrame = Math.round(position);
    if (desiredFrame !== target) {
        scheduleSync();
    } else {
        position = target;
        previousTime = 0;
    }
    seekLatest();
}

function scheduleSync() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(syncVideo);
}

// 等上一幀定位完成，再追上最新的捲動位置。
video.addEventListener("seeked", seekLatest);
video.addEventListener("loadedmetadata", scheduleSync);
window.addEventListener("scroll", scheduleSync, { passive: true });
window.addEventListener("resize", scheduleSync);
window.addEventListener("pageshow", scheduleSync);

new ResizeObserver(() => {
    video.style.setProperty("--nav-height", nav.offsetHeight + "px");
    scheduleSync();
}).observe(nav);
scheduleSync();

const report = document.querySelector("#report");
const feedback = report.querySelector('[role="status"]');
const submitReport = report.querySelector("button");
const correctFinding = "E";

report.addEventListener("change", (event) => {
    if (event.target.name === "finding") report.elements.confirmed.checked = false;
    feedback.textContent = "";
});

report.addEventListener("submit", (event) => {
    event.preventDefault();
    if (report.elements.finding.value !== correctFinding) {
        feedback.textContent = "回報與監視紀錄不符。請往上滑，再檢查一次辦公室。";
        report.elements.confirmed.checked = false;
        return;
    }
    report.querySelector("fieldset").disabled = true;
    report.elements.confirmed.disabled = true;
    submitReport.hidden = true;
    report.querySelector(".record").hidden = false;
    report.classList.add("approved");
    feedback.textContent = "已核准";
    feedback.scrollIntoView({ block: "nearest" });
});
