function notifyTeacher() {
  if (!teacherWindow || teacherWindow.closed) return;
  const doc = teacherWindow.document;
  const put = (k, text) => (doc.getElementById(k).textContent = text);
  put(
    'position',
    (recording ? '● Recording  •  ' : '') + 'Slide ' + (lesson.index + 1) + ' of ' + lesson.slides.length,
  );
  put(
    'status',
    !presenting
      ? 'Ready • start from the editor'
      : !visible
        ? 'Blank board'
        : mode === 'Read & Recite'
          ? ['Listen', 'Listen', 'Read together', 'Your turn', 'Great job!'][phase]
          : mode,
  );
  put('current', slide().text || 'Picture slide');
  put('upcoming', lesson.slides[lesson.index + 1]?.text || 'End of lesson');
  put('notes', slide().notes || 'No notes on this slide.');
  put('cue', mode === 'Read & Recite' ? 'Enter • Next stage' : '↓ • Next word');
  for (const b of doc.querySelectorAll('button')) b.disabled = !presenting;
}
function teacher() {
  if (teacherWindow && !teacherWindow.closed) {
    teacherWindow.focus();
    return;
  }
  const w = window.open('', '_blank', 'popup=yes,width=610,height=820');
  if (!w) return notice('Allow pop-ups for this site, then open Presenter again.');
  teacherWindow = w;
  w.document.write(`<!doctype html><meta charset="utf-8"><title>Presenter • Teacher Stephie</title>
 <style>*{box-sizing:border-box}body{margin:0 auto;background:#f5f5fe;color:#272542;font:16px/1.45 system-ui;max-width:860px;padding:22px}
 header,footer{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap}
 header{font-weight:650;color:#6845d9}section{margin:16px 0;padding:20px;border-radius:18px;background:white}
 div{white-space:pre-wrap;overflow-wrap:anywhere}b{color:#69658b;font-size:14px}#current{font-size:30px;font-weight:700;margin-bottom:14px}
 #upcoming,#notes{font-size:19px}button{font:inherit;cursor:pointer;border:none;border-radius:11px;background:white;color:#4d3994;padding:10px;flex:auto;box-shadow:0 1px 5px #27254a14}button:disabled{opacity:.45}#cue{background:#6046d4;color:white}
 p{font-size:14px;color:#69658b}time{font-variant-numeric:tabular-nums}</style>
 <header><span id="position"></span><time>00:00</time></header>
 <section><b id="status"></b><div id="current"></div><b>Teaching notes</b><div id="notes"></div></section>
 <section><b>Up next</b><div id="upcoming"></div></section>
 <footer><button data-key="arrowleft">← Previous</button><button data-key=" ">Show / hide</button><button id="cue" data-key="enter"></button><button data-key="arrowright">Next →</button>
 <button data-key="s">Sound</button><button data-key="a">Answer</button><button data-key="p">Picture</button><button data-key="r">Reset</button><button data-key="escape">Finish</button></footer>
 <p>Move this window to a second display before starting full screen or recording in the editor. Only the reading board appears in built-in recordings.</p>`);
  w.document.close();
  w.addEventListener('keydown', keys);
  w.document.querySelectorAll('button').forEach(
    (b) =>
      (b.onclick = () => {
        command(b.dataset.key);
        b.blur();
      }),
  );
  const tick = setInterval(() => {
    if (w.closed) {
      clearInterval(tick);
      return;
    }
    const sec = presenting ? Math.floor((Date.now() - started) / 1000) : 0;
    w.document.querySelector('time').textContent = [Math.floor(sec / 60), sec % 60]
      .map((s) => String(s).padStart(2, '0'))
      .join(':');
  }, 500);
  notifyTeacher();
}
$('teacher').onclick = teacher;
let microphone = null,
  unsavedTake = false;
function releaseMic() {
  microphone?.getTracks().forEach((t) => t.stop());
  microphone = null;
}
$('record').onclick = () => {
  if (!canvas.captureStream || !window.MediaRecorder)
    return notice('Open this lesson in Chrome to record the board.');
  panel(
    'Record a video',
    `<p>Capture the 16:9 board at 1080p, including the pointer and highlights. Notes, controls, and other windows stay private.</p>
 <label class="tick"><input type="checkbox" id="mic">Include my microphone</label>
 <p class="note">Recording begins with a blank board on this slide. Press Space to start reading and Esc to finish. You can review and download the video afterward.</p>`,
  );
  const startBtn = action('Start recording', async () => {
    startBtn.disabled = true;
    try {
      if ($('mic').checked) {
        const input = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        if (!startBtn.isConnected || !modal.open) {
          input.getTracks().forEach((t) => t.stop());
          return;
        }
        microphone = input;
      }
      recordPending = true;
      closePanel();
      await present();
    } catch {
      startBtn.disabled = false;
      recordPending = false;
      releaseMic();
      error(
        'Microphone unavailable. Check browser permissions or uncheck the microphone to record silently.',
      );
    }
  });
};
function startCapture() {
  recordPending = false;
  let stream;
  try {
    stream = canvas.captureStream(30);
    for (const t of microphone?.getAudioTracks() || []) stream.addTrack(t);
    const mimeType = [
      'video/mp4;codecs=avc1.42E028' + (microphone ? ',mp4a.40.2' : ''),
      'video/webm;codecs=vp9' + (microphone ? ',opus' : ''),
      'video/webm',
    ].find((type) => MediaRecorder.isTypeSupported(type));
    const recorder = new MediaRecorder(stream, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: 5800000,
    });
    const chunks = [],
      title = lesson.name || 'Teacher Stephie';
    let failed = false;
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    recorder.onerror = () => {
      failed = true;
      if (presenting) leave();
    };
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      releaseMic();
      if (!chunks.length) {
        unsavedTake = false;
        return notice('No frames were captured. Try recording again in Chrome.');
      }
      const type = chunks[0].type || recorder.mimeType;
      const blob = new Blob(chunks, { type });
      reviewRecording(blob, title, failed);
    };
    recorder.start(1000);
    recording = { recorder, stream, heartbeat: setInterval(redraw, 200) };
    unsavedTake = true;
    redraw();
  } catch {
    stream?.getTracks().forEach((t) => t.stop());
    releaseMic();
    leave();
    notice('Unable to record in this browser. Try Chrome or your screen recorder.');
  }
}
function endCapture() {
  const { recorder, heartbeat } = recording;
  recording = null;
  clearInterval(heartbeat);
  if (recorder.state !== 'inactive') recorder.stop();
  releaseMic();
}
function reviewRecording(blob, title, failed) {
  const url = URL.createObjectURL(blob),
    ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
  panel(
    'Your recording',
    `<video controls playsinline preload="metadata" id="review"></video>
 <p>${failed ? 'Recording was interrupted. Check this partial take before saving. ' : ''}${ext.toUpperCase()} • ${(blob.size / 1048576).toFixed(1)} MB • Stored in this tab until you download or discard it.</p>`,
    true,
  );
  $('review').src = url;
  modalExit = () => {
    if (unsavedTake && !confirm('Discard this recording without downloading it?')) return false;
    $('review').pause();
    URL.revokeObjectURL(url);
    unsavedTake = false;
  };
  action('Close', closePanel, 'soft');
  action('Download video', () => {
    download(blob, title + ' - ' + new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '.' + ext);
    unsavedTake = false;
  });
}
window.addEventListener('beforeunload', (e) => {
  if (unsavedTake) {
    e.preventDefault();
    e.returnValue = '';
  }
});
window.addEventListener('pagehide', () => {
  releaseMic();
  teacherWindow?.close();
});
init();
