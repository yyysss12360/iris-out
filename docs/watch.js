const video = document.querySelector('video');
const start = document.querySelector('#start');
const statusBox = document.querySelector('#status');
const share = document.querySelector('#share');
const stream = 'media/2160/index.m3u8';
let hls, failed = false;
function show(text) {
  statusBox.textContent = text;
  statusBox.hidden = !text;
}
function fail() {
  failed = true;
  hls?.destroy();
  show('4K 加载失败，请刷新重试或使用系统浏览器打开。');
}
video.addEventListener('playing', () => show(''));
video.addEventListener('waiting', () => {
  if (!failed && !video.paused) show('正在缓冲 4K…');
});
video.addEventListener('pause', () => { if (!failed) show(''); });
video.addEventListener('error', fail);
start.onclick = () => {
  start.hidden = true;
  video.controls = true;
  show('正在加载 4K…');
  if (video.canPlayType('application/vnd.apple.mpegurl')) {
    video.src = stream;
  } else if (window.Hls?.isSupported()) {
    hls = new Hls({
      maxBufferLength: 18,
      backBufferLength: 8,
      fragLoadPolicy: {
        default: {
          ...Hls.DefaultConfig.fragLoadPolicy.default,
          maxTimeToFirstByteMs: 60000,
          maxLoadTimeMs: 180000
        }
      }
    });
    let progressTimer;
    hls.on(Hls.Events.FRAG_LOADING, (_, {frag}) => {
      clearInterval(progressTimer);
      progressTimer = setInterval(() => {
        const {loaded, total} = frag.stats;
        if (total && !video.paused && video.readyState < 3 && !failed) {
          show('正在缓冲 4K · ' + Math.floor(100 * loaded / total) + '%');
        }
      }, 400);
    });
    hls.on(Hls.Events.FRAG_LOADED, () => clearInterval(progressTimer));
    hls.on(Hls.Events.DESTROYING, () => clearInterval(progressTimer));
    hls.on(Hls.Events.ERROR, (_, data) => { if (data.fatal) fail(); });
    hls.loadSource(stream);
    hls.attachMedia(video);
  } else {
    fail();
    return;
  }
  video.play().catch(err => {
    if (failed) return;
    if (err.name === 'NotAllowedError') show('请点播放器左下角的播放键');
    else if (err.name !== 'AbortError') fail();
  });
};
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
