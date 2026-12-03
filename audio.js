/* ==========================================================================
   《东海理工学院异常档案 · 第十七号坐标系》真实音频与心理声效引擎
   优先调用 assets/audio/*.mp3 全部 10 个真实录音音效，无外部依赖并自带 WebAudio 兜底
   ========================================================================== */
(function () {
  const FILES = {
    startup: "assets/audio/win_startup.mp3",
    notify: "assets/audio/win_notify.mp3",
    error: "assets/audio/win_error.mp3",
    wechatMsg: "assets/audio/wechat_msg.mp3",
    wechatCall: "assets/audio/wechat_call.mp3",
    click: "assets/audio/mouse_click.mp3",
    knock: "assets/audio/door_knock.mp3",
    static: "assets/audio/cctv_static.mp3",
    scare: "assets/audio/cctv_scare.mp3",
    sting: "assets/audio/horror_sting.mp3"
  };

  let muted = false;
  let ctx = null;
  let humOsc = null;
  let humGain = null;
  let callAudio = null;

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playFile(key, volume = 0.72, loop = false) {
    if (muted) return null;
    const src = FILES[key];
    if (!src) return null;
    try {
      const a = new Audio(src);
      a.volume = Math.max(0, Math.min(1, volume));
      a.loop = loop;
      a.play().catch(() => {});
      return a;
    } catch (_) {
      return null;
    }
  }

  // 轻微 50Hz 深夜机箱/电流环境低鸣（只在第四幕开启，极克制不刺耳）
  function setAmbientHum(level) {
    if (muted || level <= 0) {
      if (humGain && ctx) humGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.35);
      return;
    }
    const c = ensureCtx();
    if (!c) return;
    if (!humOsc) {
      humOsc = c.createOscillator();
      humGain = c.createGain();
      const filter = c.createBiquadFilter();
      humOsc.type = "sine";
      humOsc.frequency.value = 50;
      filter.type = "lowpass";
      filter.frequency.value = 110;
      humGain.gain.value = 0.0001;
      humOsc.connect(filter);
      filter.connect(humGain);
      humGain.connect(c.destination);
      humOsc.start();
    }
    humGain.gain.setTargetAtTime(Math.min(0.055, level), c.currentTime, 0.8);
  }

  // 微信语音条：低通水声+50Hz 失真声纹质感
  function playWaterVoice(durSec = 3.8) {
    if (muted) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * durSec), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      const t = i / c.sampleRate;
      const env = Math.sin(Math.PI * (t / durSec)) * (0.55 + 0.45 * Math.sin(t * 7.5));
      d[i] = ((Math.random() * 2 - 1) * 0.32 + Math.sin(2 * Math.PI * 50 * t) * 0.28 + Math.sin(2 * Math.PI * 195 * t) * 0.09) * env;
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const lp = c.createBiquadFilter();
    lp.type = "bandpass";
    lp.frequency.value = 390;
    lp.Q.value = 1.6;
    const g = c.createGain();
    g.gain.value = 0.36;
    src.connect(lp);
    lp.connect(g);
    g.connect(c.destination);
    src.start(now);
  }

  // 1999 老式校园广播三声清脆报时（NE / TE 破晓治愈用）
  function playDawnChime() {
    if (muted) return;
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = "triangle";
      o.frequency.value = freq;
      const t0 = now + idx * 0.42;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.14, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
      o.connect(g);
      g.connect(c.destination);
      o.start(t0);
      o.stop(t0 + 0.95);
    });
  }

  // 2 秒死寂 → 真实沉重木门敲门声
  function playSilenceThenKnock() {
    if (muted) return;
    setAmbientHum(0);
    setTimeout(() => {
      playFile("knock", 0.85, false);
    }, 1800);
  }

  window.OS_AUDIO = {
    init: ensureCtx,
    isMuted: () => muted,
    toggleMute() {
      muted = !muted;
      if (muted) {
        setAmbientHum(0);
        this.stopCallRing();
      }
      return muted;
    },
    playStartup: () => playFile("startup", 0.65),
    playNotify: () => playFile("notify", 0.62),
    playError: () => playFile("error", 0.65),
    playWeChatMsg: () => playFile("wechatMsg", 0.72),
    playClick: () => playFile("click", 0.32),
    playKnock: () => playFile("knock", 0.85),
    playSilenceThenKnock,
    playStatic: () => playFile("static", 0.55),
    playCctvScare: () => playFile("scare", 0.92),
    playHorrorSting: () => playFile("sting", 0.75),
    playWaterVoice,
    playDawnChime,
    setAmbientHum,
    startCallRing() {
      this.stopCallRing();
      callAudio = playFile("wechatCall", 0.7, true);
    },
    stopCallRing() {
      if (callAudio) {
        try { callAudio.pause(); callAudio.currentTime = 0; } catch (_) {}
        callAudio = null;
      }
    }
  };
})();
