const video = document.querySelector('video');
const start = document.querySelector('#start');
const statusBox = document.querySelector('#status');
const share = document.querySelector('#share');
const buffer = document.querySelector('#buffer');
const source = video.src;
let loading = false;
let localUrl;
function show(message) {
  statusBox.textContent = message;
  statusBox.hidden = !message;
}
function warn() {
  if (!loading) show('连接中断，请重试或换用另一条线路。');
}
video.addEventListener('playing', () => show(''));
video.addEventListener('waiting', () => {
  if (!video.paused && !loading) show('正在缓冲 4K…');
});
video.addEventListener('pause', () => { if (!video.error) show(''); });
video.addEventListener('error', warn);
function play() {
  start.hidden = true;
  video.controls = true;
  if (video.error) video.load();
  if (video.readyState < 3) show('正在缓冲 4K…');
  video.play().catch(err => {
    if (err.name === 'AbortError') return;
    start.hidden = false;
    video.controls = false;
    show('');
  });
}
start.onclick = play;

// For slow networks, assemble one complete copy in this tab before playback.
buffer.onclick = async () => {
  if (loading || localUrl) return;
  loading = true;
  const at = video.currentTime;
  video.pause();
  video.removeAttribute('src');
  video.load();
  video.controls = false;
  start.hidden = true;
  buffer.textContent = '取消预载';
  const controller = new AbortController();
  buffer.onclick = () => controller.abort();
  const report = value => show('预载全片 · ' + value + '%');
  report(0);
  try {
    const get = async (from, to) => {
      const response = await fetch(source, {
        headers: {Range: 'bytes=' + from + '-' + to}, signal: controller.signal
      });
      const range = response.headers.get('Content-Range');
      if (response.status !== 206 || !range?.startsWith('bytes ' + from + '-')) {
        throw new Error('Invalid range response');
      }
      const size = Number(range.split('/')[1]);
      const blob = await response.blob();
      if (!size || blob.size !== Math.min(to + 1, size) - from) throw new Error('Incomplete data');
      return {blob, size};
    };
    const step = 4 * 1024 * 1024;
    const first = await get(0, step - 1);
    const parts = [first.blob];
    let next = 1, received = first.blob.size;
    async function download() {
      while (next * step < first.size) {
        const index = next++;
        const {blob} = await get(index * step, Math.min(first.size, (index + 1) * step) - 1);
        parts[index] = blob;
        received += blob.size;
        report(Math.floor(100 * received / first.size));
      }
    }
    await Promise.all(Array.from({length: 4}, download));
    localUrl = URL.createObjectURL(new Blob(parts, {type: 'video/mp4'}));
    buffer.textContent = '已预载全片';
    buffer.disabled = true;
  } catch (error) {
    controller.abort();
    buffer.textContent = error.name === 'AbortError' ? '预载全片' : '重试预载';
    buffer.onclick = preload;
  } finally {
    loading = false;
    video.src = localUrl || source;
    if (at > 0 && at < 58.6) video.currentTime = at;
    start.hidden = false;
    show('');
  }
};
const preload = buffer.onclick;
share.onclick = async () => {
  const url = location.href;
  try {
    if (navigator.share) return await navigator.share({title: document.title, url});
    await navigator.clipboard.writeText(url);
    share.lastElementChild.textContent = '已复制链接';
    setTimeout(() => share.lastElementChild.textContent = '分享', 2000);
  } catch (error) {
    if (error.name !== 'AbortError') prompt('复制观看链接', url);
  }
};
