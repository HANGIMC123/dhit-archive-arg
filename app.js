/* ==========================================================================
   app.js — Windows 10/11桌面操作系统引擎 + 8大独立拟真应用 + 全剧情状态机
   ========================================================================== */
(function () {
  const LIFE = window.DHIT_LIFE;
  const MYS = window.DHIT_MYSTERY;
  const AUD = window.OS_AUDIO;

  const STORE_KEY = "dhit_os_v3_state";
  const SNAP_KEY = "dhit_os_v3_snap";
  const END_KEY = "dhit_os_v3_endings";
  const ANCHOR_ORDER = ["n07", "n02", "n09", "n16"];

  let UNLOCKED_ENDINGS = [];
  let topZ = 120;
  let dragState = null;
  let cctvTimers = [];

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function cloneContacts() {
    return JSON.parse(JSON.stringify(LIFE.WECHAT_CONTACTS));
  }

  function defaultState() {
    return {
      desktopUnlocked: false,
      act: 1, // 1=日常开局(02:14), 2=解包进入1999(02:28), 3=核验旧档/解开家书(02:41), 4=异常反噬+突脸高能(02:51), 5=环湖锁闭+302决战(02:58)
      clock: "02:14",
      wifi: "DHIT-Dorm4-5G",
      selectedIcon: null,

      // 关键解密进度标志
      zip2016Unlocked: false,
      intranetDiscovered: false,
      archiveLoggedIn: false,
      unlockedArchives: ["pub1999", "med112"],
      readArchives: [], // pub1999, med112, pool09, survey1989
      unlockedBonusArchives: [],
      readBonusArchives: [],
      w99SearchMsg: "",
      w99SearchOk: false,
      dmQuestionStep: 0,
      dm990417Unlocked: false,
      readLinLetter: false,
      act4Triggered: false,
      nvrLoggedIn: false,
      nvrChannel: "CH01",
      nvrExposure: 110,
      nvrScarePhase: "idle", // idle | empty | face
      nvrScaredOnce: false,
      libEncroach: 1,
      medGaslit: false,
      mapStart: "n01",
      mapEnd: "n08",
      mapMode: "normal",
      lockedAnchors: [],
      ringLocked: false,
      puttyConnected: false,
      sectorOpened: false,
      mirrorNag: 0,
      terminalLogs: [
        { cls: "term-cyan", text: "CONNECTING 192.168.14.302:302 [教学楼2·302机房14号终端]..." },
        { cls: "term-warn", text: "POWER_RAIL: 0.00V // DATUM_RING: LOCKED (16 NODES)" },
        { cls: "term-err",  text: "NOTICE: 检测到未签名弹窗进程(OPERATOR: 990417)" },
        { cls: "", text: "输入help查看可用终端命令。" }
      ],

      // 应用内部状态
      expFolder: "desktop",
      noteFileTitle: "我的调查草稿.txt",
      noteEditable: true,
      noteDraft: "【陈屿的深夜备忘】\n- 电脑密码：240402\n- 怪事：02:14文件传输助手莫名多出一份离校证明\n- 线索随手记在这里：\n",
      noteReadContent: "",

      pdfCurrentId: "leave_notice",
      pdfPage: 0,
      pdfNegative: false,
      pdfXrayExp: 110,
      discoveredPdfs: ["leave_notice"],

      wxContacts: cloneContacts(),
      wxActiveId: "zhoukai",
      wxMobileChatOpen: false,
      wxStageFlags: {},
      seenFlags: {},

      chromeTabs: [
        { id: "tab1", title: "千度搜索", url: "search://home", query: "", sub: "home", bbsTab: "posts", bbsBoard: "全部", bbsThreadId: null, bbsDmId: "dm_990417", mailId: "m_leave", libTab: "seat", libQuery: "" }
      ],
      chromeActiveTab: "tab1",

      // Windows浮动窗口表
      windows: {
        explorer: { id: "explorer", title: "此电脑", icon: "💻", open: false, minimized: false, maximized: false, z: 101, x: 108, y: 36, w: 760, h: 490 },
        wechat:   { id: "wechat",   title: "微信",   icon: "💬", open: false, minimized: false, maximized: false, z: 102, x: 120, y: 34, w: 820, h: 540 },
        chrome:   { id: "chrome",   title: "Google Chrome", icon: "🌐", open: false, minimized: false, maximized: false, z: 103, x: 102, y: 18, w: 900, h: 590 },
        notepad:  { id: "notepad",  title: "记事本", icon: "📝", open: false, minimized: false, maximized: false, z: 104, x: 180, y: 64, w: 620, h: 450 },
        pdf:      { id: "pdf",      title: "PDF文档阅读器", icon: "📄", open: false, minimized: false, maximized: false, z: 105, x: 132, y: 26, w: 800, h: 580, dark: true },
        nvr:      { id: "nvr",      title: "DH-NVR东海安防监控客户端", icon: "📹", open: false, minimized: false, maximized: false, z: 106, x: 122, y: 32, w: 820, h: 550, dark: true },
        putty:    { id: "putty",    title: "PuTTY — 教学楼2·302机房终端", icon: "⬛", open: false, minimized: false, maximized: false, z: 107, x: 142, y: 38, w: 800, h: 550, dark: true }
      }
    };
  }

  let S = defaultState();

  // --------------------------------------------------------------------------
  // 持久化存档与结局管理
  // --------------------------------------------------------------------------
  function loadAll() {
    try {
      const e = JSON.parse(localStorage.getItem(END_KEY) || "[]");
      if (Array.isArray(e)) UNLOCKED_ENDINGS = e;
    } catch (_) {}
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const def = defaultState();
        S = Object.assign(def, parsed);
        // 合并窗口结构防止缺项
        Object.keys(def.windows).forEach((k) => {
          S.windows[k] = Object.assign({}, def.windows[k], (parsed.windows && parsed.windows[k]) || {});
        });
        S.seenFlags = Object.assign({}, parsed.seenFlags || {});
        if (!Array.isArray(S.unlockedBonusArchives)) S.unlockedBonusArchives = [];
        if (!Array.isArray(S.readBonusArchives)) S.readBonusArchives = [];
        S.w99SearchMsg = "";
        S.w99SearchOk = false;
        // 若CH03首次突脸已播放过，重启或再次打开NVR时保持首张湿脚印监控，不再定格鬼脸
        if (S.nvrScaredOnce) S.nvrScarePhase = "empty";
        // 每次重新打开/刷新网页都先进入Windows开机锁屏输入密码界面（调查进度完整保留）
        S.desktopUnlocked = false;
      }
    } catch (_) {}
  }

  function saveState() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(S));
    } catch (_) {}
  }

  function markSeen(flag) {
    if (!S.seenFlags) S.seenFlags = {};
    if (S.seenFlags[flag]) return;
    S.seenFlags[flag] = true;
    saveState();
    if (S.windows.wechat && S.windows.wechat.open) renderWindowContent("wechat");
  }

  function saveEnding(id) {
    if (!UNLOCKED_ENDINGS.includes(id)) {
      UNLOCKED_ENDINGS.push(id);
      try { localStorage.setItem(END_KEY, JSON.stringify(UNLOCKED_ENDINGS)); } catch (_) {}
    }
    updateStartMenuBadges();
  }

  function saveCrisisSnapshot() {
    try {
      localStorage.setItem(SNAP_KEY, JSON.stringify(S));
    } catch (_) {}
    updateStartMenuBadges();
  }

  function restoreCrisisSnapshot() {
    const raw = localStorage.getItem(SNAP_KEY);
    if (!raw) return;
    try {
      S = JSON.parse(raw);
      S.desktopUnlocked = true;
      document.getElementById("ending-overlay").classList.add("hidden");
      document.getElementById("start-menu").classList.add("hidden");
      saveState();
      renderAll();
      showToast("系统还原", "已回溯至02:51临界快照", "你可以重新探索锁环、监控与302终端的不同结局。", "info");
    } catch (_) {}
  }

  // --------------------------------------------------------------------------
  // 智能图片槽位渲染器（放入assets/img/ 自动显真图；无图时优雅展示纪实占位框）
  // --------------------------------------------------------------------------
  function renderPhotoSlot(slotId, imgStyle = "", noCaption = false) {
    const info = LIFE.PHOTO_SLOTS[slotId];
    if (!info) return "";
    return `
      <div class="photo-slot ${noCaption ? "photo-raw" : ""}" data-slot="${slotId}">
        <img src="${info.file}" alt="${escapeHtml(info.title)}" style="${imgStyle}"
          onload="this.style.display='block'; this.nextElementSibling.style.display='none';"
          onerror="this.style.display='none'; this.nextElementSibling.style.display='block';" />
        <div class="photo-slot-fallback">
          <div class="photo-slot-tag">${escapeHtml(info.file)}</div>
          <div class="photo-slot-title">${escapeHtml(info.title)}</div>
          <div class="photo-slot-desc">${escapeHtml(info.desc || info.meta)}</div>
        </div>
        ${noCaption ? "" : `<div class="photo-slot-cap">
          <span>${escapeHtml(info.title)}</span>
          <span style="font-family:var(--font-mono);">${escapeHtml(info.meta)}</span>
        </div>`}
      </div>
    `;
  }

  function tryLoadWallpapers() {
    const info = LIFE.PHOTO_SLOTS.wallpaper_desktop;
    if (!info) return;
    const img = new Image();
    img.onload = () => {
      const el = document.getElementById("desktop-bg-img");
      if (el) {
        el.style.backgroundImage = `url('${info.file}')`;
        el.classList.add("loaded");
      }
    };
    img.src = info.file;
  }

  // --------------------------------------------------------------------------
  // Windows通知气泡 & 微信消息推送
  // --------------------------------------------------------------------------
  function showToast(appName, title, body, kind = "info", onClick = null) {
    const stack = document.getElementById("toast-stack");
    const el = document.createElement("div");
    el.className = "win-toast " + (kind === "wx" ? "wx" : kind === "danger" ? "danger" : "");
    el.innerHTML = `
      <div class="toast-app"><span>${escapeHtml(appName)}</span><span>${S.clock}</span></div>
      <div class="toast-title">${escapeHtml(title)}</div>
      <div class="toast-body">${escapeHtml(body)}</div>
    `;
    el.addEventListener("click", () => {
      el.remove();
      if (onClick) onClick();
    });
    stack.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.remove(); }, 6500);
  }

  function getContact(id) {
    return S.wxContacts.find((c) => c.id === id);
  }

  function totalWxUnread() {
    return S.wxContacts.reduce((acc, c) => acc + (c.initUnread || 0), 0);
  }

  function pushWxMsg(contactId, msgObj, notify = true) {
    const c = getContact(contactId);
    if (!c) return;
    c.messages.push(msgObj);
    const wxOpenFocused = S.windows.wechat.open && !S.windows.wechat.minimized && S.wxActiveId === contactId;
    if (!wxOpenFocused && msgObj.type !== "me" && msgObj.type !== "time") {
      c.initUnread = (c.initUnread || 0) + 1;
    }
    saveState();
    renderDesktopIcons();
    renderTaskbar();
    if (S.windows.wechat.open) renderWindowContent("wechat");

    if (notify && msgObj.type !== "me" && msgObj.type !== "time") {
      AUD.playWeChatMsg();
      const preview = msgObj.text || (msgObj.type === "loc" ? "[位置] " + msgObj.title : msgObj.type === "voice" ? "[语音] " + msgObj.sec + "\"" : msgObj.type === "file" ? "[文件] " + msgObj.fileName : "新消息");
      showToast("微信", c.name, preview, "wx", () => {
        S.wxActiveId = contactId;
        S.wxMobileChatOpen = true;
        c.initUnread = 0;
        openWindow("wechat");
      });
    }
  }

  // --------------------------------------------------------------------------
  // 剧情阶段推进（Act 2 / Act 3 / Act 4桌面反噬 + 微信来电 + 敲门！）
  // --------------------------------------------------------------------------
  function updateActVisuals() {
    document.body.classList.remove("act-1", "act-2", "act-3", "act-4", "act-5");
    document.body.classList.add("act-" + S.act);
    const tEl = document.getElementById("tray-time");
    if (tEl) tEl.textContent = S.clock;
    const ltEl = document.getElementById("lock-clock-time");
    if (ltEl) ltEl.textContent = S.clock;
    const wEl = document.getElementById("tray-wifi");
    if (wEl) {
      wEl.textContent = "📶 " + S.wifi;
      wEl.className = "tb-tray-item" + (S.act >= 4 ? " eerie-net" : "");
    }
    if (S.act >= 4) AUD.setAmbientHum(0.032);
    else AUD.setAmbientHum(0);
    document.title = S.act >= 4 ? `DESKTOP-DHIT402 — 室内4.1℃` : "DESKTOP-DHIT402 — Windows";
  }

  function advanceToAct2() {
    if (S.act >= 2) return;
    S.act = 2;
    S.clock = "02:28";
    S.intranetDiscovered = true;
    saveState();
    updateActVisuals();
    renderAll();
  }

  function advanceToAct3() {
    if (S.act >= 3) return;
    S.act = 3;
    S.clock = "02:41";
    S.libEncroach = 2;
    saveState();
    updateActVisuals();
    // 阿泽发来查老报纸的消息
    setTimeout(() => {
      pushWxMsg("aze", { type: "time", text: "02:41" }, false);
      pushWxMsg("aze", { type: "them", text: "诶陈屿，你刚才跟我提你们学校1989年那个明月湖和990417搞得我心里毛毛的，我正好想起我表哥在东海晚报资料室实习，刚发微信让他顺手帮我查下89年旧报纸微缩档了，有消息我立刻告诉你！" }, true);
    }, 900);
  }

  function triggerAct4Crisis() {
    if (S.act4Triggered) return;
    S.act4Triggered = true;
    S.act = 4;
    S.clock = "02:51";
    S.wifi = "DHIT-402-DOOR";
    S.libEncroach = 3;
    if (!S.discoveredPdfs.includes("leave_final")) S.discoveredPdfs.push("leave_final");
    saveCrisisSnapshot(); // 自动存下02:51临界快照！
    saveState();
    updateActVisuals();
    renderDesktopIcons();
    renderAll();

    // 1. 系统通知：桌面凭空多出诡异文件
    AUD.playNotify();
    showToast("Windows安全中心", "桌面新增2个未授权文件", "已生成：不要回头.txt、离校证明_最终生效版.pdf（操作员：990417）", "danger", () => openWindow("explorer"));

    // 2. 周凯发来水下位置卡 + 9"语音 + 撤回 + 冰冷要求开门！
    const zk = getContact("zhoukai");
    if (zk) { zk.color = "#1e293b"; zk.sub = "明月湖（4.1℃）"; }
    setTimeout(() => {
      pushWxMsg("zhoukai", { type: "time", text: "02:51" }, false);
      pushWxMsg("zhoukai", { type: "loc", title: "明月湖木栈道（水下-12m）", sub: "东海理工学院明月湖心 · 岳泳馆", coord: "558, 456" }, true);
    }, 1200);

    setTimeout(() => {
      pushWxMsg("zhoukai", { type: "voice", sec: 9, transcript: "……陈屿……别查1989了……外面4.1度……水太冷了……开门……" }, false);
      pushWxMsg("zhoukai", { type: "sys", text: "“周凯（402）”撤回了一条消息" }, false);
      pushWxMsg("zhoukai", { type: "them", text: "没事，刚才手滑按错了。我就在402门口呢，你开下门吧，外面挺凉快的，4.1度。" }, true);
    }, 3000);

    // 3. 阿泽发来紧急预警
    setTimeout(() => {
      pushWxMsg("aze", { type: "time", text: "02:52" }, false);
      pushWxMsg("aze", { type: "them", text: "卧槽卧槽陈屿你还在吗！！我表哥刚翻出89年11月被撤掉的样报底片，你们明月湖清淤真失踪过5个测绘员！！还有99年那个林致远……" }, true);
      pushWxMsg("aze", { type: "them", text: "千万别开门！！拿桌子椅子把402门死死顶住！！不管外面谁叫你名字都别开！！" }, false);
    }, 5200);

    // 4. 妈妈突发真实微信来电铃声！！
    setTimeout(() => {
      triggerMomEerieCall();
    }, 7600);

    // 5. 死寂2秒 → 真实沉重木门敲门声！
    setTimeout(() => {
      AUD.playSilenceThenKnock();
    }, 11500);
  }

  function triggerMomEerieCall() {
    const ov = document.getElementById("wx-call-overlay");
    document.getElementById("wx-call-ava").textContent = "妈";
    document.getElementById("wx-call-ava").style.background = "#db2777";
    document.getElementById("wx-call-name").textContent = "妈妈";
    document.getElementById("wx-call-status").textContent = "邀请你进行语音通话…";
    ov.classList.remove("hidden");
    AUD.startCallRing();

    const finishCall = (accepted) => {
      AUD.stopCallRing();
      if (accepted) {
        document.getElementById("wx-call-status").textContent = "通话中00:01（仅传来哗啦水声与50Hz电流…）";
        AUD.playWaterVoice(3.0);
        setTimeout(() => {
          ov.classList.add("hidden");
          pushWxMsg("mom", { type: "time", text: "02:52" }, false);
          pushWxMsg("mom", { type: "them", text: "儿子？！刚接通怎么又是哗啦啦的水声和滋滋电流声，一句话听不见就断了？！你两分钟前给我打语音也是这样，你手机掉水盆里了？赶紧打字回妈一声，吓得妈心直跳！" }, true);
        }, 2800);
      } else {
        ov.classList.add("hidden");
        pushWxMsg("mom", { type: "time", text: "02:52" }, false);
        pushWxMsg("mom", { type: "them", text: "儿子怎么挂了？你刚才两点五十给我打了个微信语音，妈一接全是哗啦啦的水声和电流声，吓死我了！你没事吧？怎么这么晚还不睡？" }, true);
      }
    };

    const btnA = document.getElementById("wx-call-accept");
    const btnD = document.getElementById("wx-call-decline");
    btnA.onclick = () => finishCall(true);
    btnD.onclick = () => finishCall(false);
  }

  // --------------------------------------------------------------------------
  // Windows窗口管理（打开、关闭、最小化、最大化、拖拽、层级）
  // --------------------------------------------------------------------------
  function openWindow(winId) {
    const w = S.windows[winId];
    if (!w) return;
    w.open = true;
    w.minimized = false;
    w.z = ++topZ;
    document.getElementById("start-menu").classList.add("hidden");
    AUD.playClick();
    if (winId === "wechat") {
      const c = getContact(S.wxActiveId);
      if (c) c.initUnread = 0;
    }
    saveState();
    renderWindows();
    renderTaskbar();
    renderDesktopIcons();
  }

  function closeWindow(winId) {
    const w = S.windows[winId];
    if (!w) return;
    w.open = false;
    w.minimized = false;
    if (winId === "nvr") {
      cctvTimers.forEach((t) => clearTimeout(t));
      cctvTimers = [];
      if (S.nvrScaredOnce) S.nvrScarePhase = "empty";
    }
    saveState();
    renderWindows();
    renderTaskbar();
  }

  function focusWindow(winId) {
    const w = S.windows[winId];
    if (!w) return;
    w.minimized = false;
    w.z = ++topZ;
    const dom = document.getElementById("win-" + winId);
    if (dom) {
      dom.classList.remove("minimized");
      dom.style.zIndex = w.z;
    }
    renderTaskbar();
  }

  function openPdf(pdfId, pageIdx = 0) {
    if (!MYS.PDF_DOCS[pdfId]) return;
    if (!S.discoveredPdfs.includes(pdfId)) S.discoveredPdfs.push(pdfId);
    if (S.pdfCurrentId !== pdfId) S.pdfNegative = false;
    S.pdfCurrentId = pdfId;
    S.pdfPage = pageIdx;
    // 记录1999四大主控档案与旁支诡异残卷的已查阅进度
    if (["pub1999", "med112", "pool09", "survey1989"].includes(pdfId)) {
      if (!S.readArchives.includes(pdfId)) {
        S.readArchives.push(pdfId);
        if (S.readArchives.length >= 2 && S.act < 3) advanceToAct3();
      }
    }
    if ((MYS.BONUS_ARCHIVES_1999 || []).some((b) => b.id === pdfId)) {
      if (!Array.isArray(S.readBonusArchives)) S.readBonusArchives = [];
      if (!S.readBonusArchives.includes(pdfId)) S.readBonusArchives.push(pdfId);
    }
    if (pdfId === "lin_letter" && pageIdx >= 4 && !S.readLinLetter) {
      S.readLinLetter = true;
      setTimeout(() => triggerAct4Crisis(), 1100);
    }
    saveState();
    // 同步刷新背后的Chrome窗口（确保1999档案镜像站即时从“可打开”更新为“已查阅”及“已阅X/4份”）
    if (S.windows.chrome && S.windows.chrome.open) renderWindowContent("chrome");
    openWindow("pdf");
    renderWindowContent("pdf");
  }

  function openNotepadFile(title, content, editable = false) {
    S.noteFileTitle = title;
    S.noteEditable = editable;
    S.noteReadContent = content;
    saveState();
    openWindow("notepad");
    renderWindowContent("notepad");
  }

  function openChromeUrl(url, newTab = false) {
    const norm = normalizeUrl(url);
    if (norm === "ANCHOR_17") {
      triggerEnding("HID");
      return;
    }
    if (norm.startsWith("http://192.168.14.302:1999")) {
      S.intranetDiscovered = true;
      markSeen("seen1989");
      markSeen("linZhiyuan");
      if (S.act < 2) advanceToAct2();
    }
    let tab = S.chromeTabs.find((t) => t.id === S.chromeActiveTab);
    if (newTab || !tab) {
      const id = "tab_" + Date.now();
      tab = { id, title: urlToTitle(norm), url: norm, query: "", sub: "home", bbsTab: "posts", bbsBoard: "全部", bbsThreadId: null, bbsDmId: "dm_990417", mailId: "m_leave", libTab: "seat", libQuery: "" };
      S.chromeTabs.push(tab);
      S.chromeActiveTab = id;
    } else {
      tab.url = norm;
      tab.title = urlToTitle(norm);
      if (norm.startsWith("http://bbs.dhit")) {
        tab.bbsTab = "posts";
        tab.bbsThreadId = null;
      }
    }
    saveState();
    openWindow("chrome");
    renderWindowContent("chrome");
  }

  function normalizeUrl(raw) {
    const t = (raw || "").trim();
    if (!t) return "search://home";
    if (t.toUpperCase() === "ANCHOR_17") return "ANCHOR_17";
    const tl = t.toLowerCase();
    if (tl.includes("192.168.14.302") || tl.includes(":1999")) return "http://192.168.14.302:1999/index.htm";
    if (tl.includes("portal.dhit")) return "https://portal.dhit.edu.cn/home";
    if (tl.includes("bbs.dhit")) return "http://bbs.dhit.edu.cn/index";
    if (tl.includes("mail.dhit")) return "https://mail.dhit.edu.cn/inbox";
    if (tl.includes("lib.dhit")) return "http://lib.dhit.edu.cn/seat";
    if (tl.includes("map.dhit") || tl.includes("campusnav")) return "http://map.dhit.edu.cn/v1";
    if (tl.startsWith("search://")) return t;
    return "search://q?k=" + encodeURIComponent(t);
  }

  function urlToTitle(u) {
    if (u.startsWith("http://192.168.14.302:1999")) return "1999校园旧内网";
    if (u.startsWith("https://portal.dhit")) return "东海理工智慧门户";
    if (u.startsWith("http://bbs.dhit")) return "明月畔 · 校内论坛";
    if (u.startsWith("https://mail.dhit")) return "东海理工学生邮箱";
    if (u.startsWith("http://lib.dhit")) return "图书馆选座与目录";
    if (u.startsWith("http://map.dhit")) return "CampusNav v1.0";
    if (u.startsWith("search://q")) return "千度搜索结果";
    return "千度搜索";
  }

  // --------------------------------------------------------------------------
  // 桌面图标、任务栏与开始菜单渲染
  // --------------------------------------------------------------------------
  function renderDesktopIcons() {
    const container = document.getElementById("desktop-icons");
    const wxUnread = totalWxUnread();
    const icons = [
      { id: "explorer", label: "此电脑", glyph: "💻", cls: "glyph-pc", onOpen: () => { S.expFolder = "desktop"; openWindow("explorer"); } },
      { id: "wechat",   label: "微信",   glyph: "💬", cls: "glyph-wx", badge: wxUnread, onOpen: () => openWindow("wechat") },
      { id: "chrome",   label: "Chrome", glyph: "🌐", cls: "glyph-chrome", onOpen: () => openWindow("chrome") },
      { id: "notepad",  label: "记事本", glyph: "📝", cls: "glyph-note", onOpen: () => openNotepadFile("我的调查草稿.txt", S.noteDraft, true) },
      { id: "pdf",      label: "PDF阅读器", glyph: "📄", cls: "glyph-pdf", onOpen: () => openWindow("pdf") },
      { id: "nvr",      label: "DH-NVR监控", glyph: "📹", cls: "glyph-cctv", onOpen: () => openWindow("nvr") },
      { id: "putty",    label: "PuTTY 302", glyph: ">_", cls: "glyph-term", onOpen: () => openWindow("putty") },
      { id: "recycle",  label: "回收站", glyph: "🗑️", cls: "glyph-trash", onOpen: () => { S.expFolder = "recycle"; openWindow("explorer"); } }
    ];

    if (S.act >= 4) {
      icons.push(
        { id: "f_dont_turn", label: "不要回头.txt", glyph: "📄", cls: "glyph-eerie", eerie: true, onOpen: () => {
          const f = LIFE.FS_FILES.find((x) => x.id === "f_dont_turn");
          openNotepadFile(f.name, f.content, false);
        }},
        { id: "f_final_leave", label: "离校证明_最终生效版.pdf", glyph: "📕", cls: "glyph-eerie", eerie: true, onOpen: () => openPdf("leave_final", 0) }
      );
    }

    container.innerHTML = icons.map((ic) => `
      <button class="d-icon ${S.selectedIcon === ic.id ? "selected" : ""} ${ic.eerie ? "eerie-file" : ""}" data-dicon="${ic.id}" type="button">
        <div class="d-icon-glyph ${ic.cls}">${ic.glyph}</div>
        <div class="d-icon-label">${escapeHtml(ic.label)}</div>
        ${ic.badge ? `<span class="d-icon-badge">${ic.badge}</span>` : ""}
      </button>
    `).join("");

    icons.forEach((ic) => {
      const el = container.querySelector(`[data-dicon="${ic.id}"]`);
      if (!el) return;
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        S.selectedIcon = ic.id;
        container.querySelectorAll(".d-icon").forEach((d) => d.classList.remove("selected"));
        el.classList.add("selected");
        if (window.innerWidth <= 768) ic.onOpen();
      });
      el.addEventListener("dblclick", (e) => {
        e.stopPropagation();
        ic.onOpen();
      });
    });

    // 同步开始菜单常用图标
    const sg = document.getElementById("start-app-grid");
    if (sg) {
      sg.innerHTML = icons.slice(0, 8).map((ic) => `
        <button class="start-app-tile" data-start-open="${ic.id}" type="button">
          <span style="font-size:20px;">${ic.glyph}</span>
          <span>${escapeHtml(ic.label.slice(0, 6))}</span>
        </button>
      `).join("");
      icons.slice(0, 8).forEach((ic) => {
        const b = sg.querySelector(`[data-start-open="${ic.id}"]`);
        if (b) b.addEventListener("click", ic.onOpen);
      });
    }
  }

  function renderTaskbar() {
    const bar = document.getElementById("tb-windows");
    const openWins = Object.values(S.windows).filter((w) => w.open);
    const maxZ = openWins.reduce((m, w) => (!w.minimized && w.z > m ? w.z : m), -1);
    const wxUnread = totalWxUnread();

    bar.innerHTML = openWins.map((w) => {
      const focused = !w.minimized && w.z === maxZ;
      const flash = w.id === "wechat" && wxUnread > 0 && !focused;
      return `
        <button class="tb-app-btn ${focused ? "focused" : ""} ${w.minimized ? "minimized" : ""} ${flash ? "flashing" : ""}" data-tb-win="${w.id}" type="button">
          <span>${w.icon}</span>
          <span>${escapeHtml(w.title)}</span>
          ${w.id === "wechat" && wxUnread > 0 ? `<span style="background:#fa5151;color:#fff;border-radius:99px;padding:0 5px;font-size:10px;font-weight:700;">${wxUnread}</span>` : ""}
        </button>
      `;
    }).join("");

    bar.querySelectorAll("[data-tb-win]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-tb-win");
        const w = S.windows[id];
        if (!w) return;
        const isTop = !w.minimized && w.z === maxZ;
        if (isTop) {
          w.minimized = true;
          saveState();
          renderWindows();
          renderTaskbar();
        } else {
          focusWindow(id);
          if (id === "wechat") {
            const c = getContact(S.wxActiveId);
            if (c) c.initUnread = 0;
            renderDesktopIcons();
            renderTaskbar();
          }
        }
      });
    });
  }

  function updateStartMenuBadges() {
    const b1 = document.getElementById("start-ending-badge");
    if (b1) b1.textContent = `${UNLOCKED_ENDINGS.length} / 5`;
    const m1 = document.getElementById("modal-end-cnt");
    if (m1) m1.textContent = UNLOCKED_ENDINGS.length;
    const hasSnap = !!localStorage.getItem(SNAP_KEY);
    const sBtn = document.getElementById("start-btn-snap");
    const sBad = document.getElementById("start-snap-badge");
    if (sBtn) sBtn.disabled = !hasSnap;
    if (sBad) {
      sBad.textContent = hasSnap ? "可回溯" : "未生成";
      sBad.className = "start-pill" + (hasSnap ? "" : " muted");
    }
  }

  // --------------------------------------------------------------------------
  // 浮动窗口框架渲染（保留已有DOM状态，仅增量更新）
  // --------------------------------------------------------------------------
  function renderWindows() {
    const layer = document.getElementById("window-layer");
    Object.values(S.windows).forEach((w) => {
      let dom = document.getElementById("win-" + w.id);
      if (!w.open) {
        if (dom) dom.remove();
        return;
      }
      if (!dom) {
        dom = document.createElement("div");
        dom.id = "win-" + w.id;
        dom.className = "os-win" + (w.dark ? " dark-win" : "");
        dom.innerHTML = `
          <div class="os-win-titlebar" data-drag-win="${w.id}">
            <div class="os-win-title"><span>${w.icon}</span><span id="win-title-${w.id}">${escapeHtml(w.title)}</span></div>
            <div class="os-win-ctrls">
              <button class="win-ctrl-btn" data-wact="min" data-wid="${w.id}" title="最小化">—</button>
              <button class="win-ctrl-btn" data-wact="max" data-wid="${w.id}" title="最大化">□</button>
              <button class="win-ctrl-btn close" data-wact="close" data-wid="${w.id}" title="关闭">×</button>
            </div>
          </div>
          <div class="os-win-body" id="win-body-${w.id}"></div>
        `;
        layer.appendChild(dom);
        dom.addEventListener("mousedown", () => focusWindow(w.id));
        dom.querySelector(`[data-drag-win="${w.id}"]`).addEventListener("mousedown", (e) => {
          if (e.target.closest("button") || w.maximized || window.innerWidth <= 768) return;
          dragState = { id: w.id, startX: e.clientX, startY: e.clientY, origX: w.x, origY: w.y };
        });
        dom.querySelectorAll("[data-wact]").forEach((btn) => {
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            const act = btn.getAttribute("data-wact");
            if (act === "close") closeWindow(w.id);
            else if (act === "min") { w.minimized = true; saveState(); renderWindows(); renderTaskbar(); }
            else if (act === "max") { w.maximized = !w.maximized; saveState(); renderWindows(); }
          });
        });
        renderWindowContent(w.id);
      }
      if (window.innerWidth <= 768) {
        dom.style.left = "0px";
        dom.style.top = "0px";
        dom.style.width = "100%";
        dom.style.height = "100%";
      } else {
        const maxW = Math.max(360, window.innerWidth - 20);
        const maxH = Math.max(300, window.innerHeight - 56);
        const cw = Math.min(w.w, maxW);
        const ch = Math.min(w.h, maxH);
        const cx = Math.max(8, Math.min(w.x, window.innerWidth - cw - 8));
        const cy = Math.max(8, Math.min(w.y, window.innerHeight - 44 - ch - 8));
        w.x = cx; w.y = cy;
        dom.style.left = cx + "px";
        dom.style.top = cy + "px";
        dom.style.width = cw + "px";
        dom.style.height = ch + "px";
      }
      dom.style.zIndex = w.z;
      dom.classList.toggle("minimized", !!w.minimized);
      dom.classList.toggle("maximized", !!w.maximized);
    });
  }

  function renderWindowContent(winId) {
    const body = document.getElementById("win-body-" + winId);
    if (!body) return;
    if (winId === "explorer") renderExplorer(body);
    else if (winId === "wechat") renderWeChat(body);
    else if (winId === "chrome") renderChrome(body);
    else if (winId === "notepad") renderNotepad(body);
    else if (winId === "pdf") renderPdfViewer(body);
    else if (winId === "nvr") renderNvrClient(body);
    else if (winId === "putty") renderPutty(body);
  }

  // --------------------------------------------------------------------------
  // 应用1：此电脑 / 文件资源管理器(Explorer)
  // --------------------------------------------------------------------------
  function renderExplorer(body) {
    const curFolder = LIFE.FS_FOLDERS.find((f) => f.id === S.expFolder) || LIFE.FS_FOLDERS[0];
    const files = LIFE.FS_FILES.filter((f) => {
      if (f.folder !== curFolder.id) return false;
      if (f.requiresFlag && !S[f.requiresFlag]) return false;
      if (f.requiresAct && S.act < f.requiresAct) return false;
      return true;
    });

    body.innerHTML = `
      <div class="exp-shell">
        <div class="exp-toolbar">
          <span style="color:#64748b;">路径：</span>
          <div class="exp-path">${escapeHtml(curFolder.path)}</div>
        </div>
        <div class="exp-main">
          <div class="exp-sidebar">
            ${LIFE.FS_FOLDERS.map((fl) => `
              <button class="exp-nav-item ${fl.id === curFolder.id ? "active" : ""}" data-exp-dir="${fl.id}" type="button">
                <span>${fl.icon}</span><span>${escapeHtml(fl.label)}</span>
              </button>
            `).join("")}
          </div>
          <div class="exp-files">
            <table class="exp-table">
              <thead><tr><th>名称</th><th>修改日期</th><th>类型</th><th>大小</th></tr></thead>
              <tbody>
                ${files.length ? files.map((f) => `
                  <tr class="exp-row ${f.eerie ? "eerie" : ""}" data-exp-file="${f.id}">
                    <td>${f.action === "zip" ? (S.zip2016Unlocked ? "🔓 " : "🔒 ") : f.action === "pdf" ? "📕 " : f.action === "openUrl" ? "🌐 " : "📄 "}${escapeHtml(f.name)}</td>
                    <td style="font-family:var(--font-mono);color:#64748b;">${escapeHtml(f.date)}</td>
                    <td style="color:#64748b;">${escapeHtml(f.type)}</td>
                    <td style="color:#64748b;">${escapeHtml(f.size)}</td>
                  </tr>
                `).join("") : `<tr><td colspan="4" style="color:#94a3b8;text-align:center;padding:24px;">此文件夹为空</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    body.querySelectorAll("[data-exp-dir]").forEach((b) => {
      b.addEventListener("click", () => { S.expFolder = b.getAttribute("data-exp-dir"); renderExplorer(body); });
    });
    body.querySelectorAll("[data-exp-file]").forEach((tr) => {
      tr.addEventListener("click", () => {
        const f = LIFE.FS_FILES.find((x) => x.id === tr.getAttribute("data-exp-file"));
        if (!f) return;
        AUD.playClick();
        if (f.id === "f_rec_log") markSeen("recycleLog");
        if (f.id === "f_suwan_readme" || f.id === "f_zip_2016") markSeen("zip2016");
        if (f.id === "f_club_2016_log") { markSeen("libSeat30"); markSeen("linZhiyuan"); markSeen("seen1989"); }
        if (f.action === "notepad") openNotepadFile(f.name, f.content, false);
        else if (f.action === "pdf") openPdf(f.pdfId, 0);
        else if (f.action === "openUrl") openChromeUrl(f.url, true);
        else if (f.action === "zip") openZipDialog(f);
      });
    });
  }

  function openZipDialog(file) {
    if (S.zip2016Unlocked) {
      showToast("压缩管理器", "该压缩包已解压", "请直接点击下方已解压的《考察社解散前实录.txt》阅读。", "info");
      return;
    }
    const dlg = document.getElementById("os-dialog");
    const card = document.getElementById("os-dialog-card");
    card.innerHTML = `
      <div class="modal-head">
        <span>🔒 解压加密文件：${escapeHtml(file.name)}</span>
        <button id="dlg-close" class="modal-close" type="button">&times;</button>
      </div>
      <div class="modal-body">
        <p style="font-size:13px;color:#334155;line-height:1.7;margin-top:0;">${escapeHtml(file.hint)}</p>
        <form id="zip-pwd-form" style="display:flex;gap:8px;margin-top:12px;">
          <input id="zip-pwd-inp" type="text" placeholder="输入8位解压密码" style="flex:1;padding:7px 10px;border:1px solid #cbd5e1;border-radius:4px;font-family:var(--font-mono);" />
          <button class="btn-primary" type="submit">解压</button>
        </form>
        <div id="zip-pwd-err" style="font-size:12px;color:#b91c1c;margin-top:8px;"></div>
      </div>
    `;
    dlg.classList.remove("hidden");
    document.getElementById("dlg-close").onclick = () => dlg.classList.add("hidden");
    document.getElementById("zip-pwd-form").onsubmit = (e) => {
      e.preventDefault();
      const v = document.getElementById("zip-pwd-inp").value.trim();
      if (v === "20161119") {
        S.zip2016Unlocked = true;
        advanceToAct2();
        dlg.classList.add("hidden");
        AUD.playNotify();
        renderWindowContent("explorer");
        showToast("压缩管理器", "解压成功！", "已释出《考察社解散前实录(已解压).txt》及1999旧内网快捷方式。", "info");
      } else {
        AUD.playError();
        document.getElementById("zip-pwd-err").textContent = "密码错误，无法解压。";
      }
    };
  }

  // --------------------------------------------------------------------------
  // 应用2：高度拟真PC微信三栏客户端(WeChat)
  // --------------------------------------------------------------------------
  function renderWeChat(body) {
    const active = getContact(S.wxActiveId) || S.wxContacts[0];
    const replyOpts = getWeChatReplies(active.id);

    const contactsHtml = S.wxContacts.map((c) => {
      const last = c.messages[c.messages.length - 1];
      const preview = !last ? "" : last.text ? last.text : last.type === "transfer" ? "[微信转账]" : last.type === "photo" ? "[图片]" : last.type === "file" ? "[文件] " + last.fileName : last.type === "loc" ? "[位置] " + last.title : last.type === "voice" ? "[语音]" : "";
      const timeStr = (c.messages.slice().reverse().find((m) => m.type === "time") || {}).text || "";
      return `
        <div class="wx-contact-item ${c.id === active.id ? "active" : ""}" data-wx-cid="${c.id}">
          <div class="wx-ava" style="background:${c.color};">
            ${escapeHtml(c.ava)}
            ${c.initUnread ? `<span class="wx-unread-dot">${c.initUnread}</span>` : ""}
          </div>
          <div class="wx-c-meta">
            <div class="wx-c-top">
              <span class="wx-c-name">${escapeHtml(c.name)}</span>
              <span class="wx-c-time">${escapeHtml(timeStr.replace("今天 ", ""))}</span>
            </div>
            <div class="wx-c-last">${escapeHtml(preview)}</div>
          </div>
        </div>
      `;
    }).join("");

    const msgsHtml = active.messages.map((m, idx) => {
      if (m.type === "time" || m.type === "sys") return `<div class="wx-time-pill">${escapeHtml(m.text)}</div>`;
      const isMe = m.type === "me" || m.from === "me";
      const avaHtml = isMe
        ? `<div class="wx-ava wx-ava-sm" style="background:#2563eb;">陈</div>`
        : `<div class="wx-ava wx-ava-sm" style="background:${active.color};">${escapeHtml(m.sender ? m.sender[0] : active.ava)}</div>`;
      const senderTag = !isMe && active.isGroup && m.sender ? `<div class="wx-sender-name">${escapeHtml(m.sender)}</div>` : "";

      let contentHtml = "";
      if (m.type === "transfer") {
        contentHtml = `
          <div class="wx-transfer-card">
            <div class="wx-transfer-top">
              <span style="font-size:24px;">￥</span>
              <div><div style="font-weight:700;font-size:15px;">¥${escapeHtml(m.amount)}</div><div style="font-size:11.5px;opacity:0.9;">${escapeHtml(m.note)}</div></div>
            </div>
            <div class="wx-transfer-bot">微信转账 · 已收款</div>
          </div>`;
      } else if (m.type === "photo") {
        contentHtml = `<div style="width:270px;max-width:68vw;">${renderPhotoSlot(m.slotId, "", true)}</div>`;
      } else if (m.type === "file") {
        contentHtml = `
          <div class="wx-file-card" data-wx-pdf="${m.pdfId}">
            <div style="font-size:26px;">📕</div>
            <div style="flex:1;min-width:0;">
              <div style="font-size:13px;font-weight:600;color:${m.eerie ? "#991b1b" : "#111"};word-break:break-all;">${escapeHtml(m.fileName)}</div>
              <div style="font-size:11px;color:#888;margin-top:3px;">${escapeHtml(m.fileSize)} · 点击用PDF阅读器打开</div>
            </div>
          </div>`;
      } else if (m.type === "loc") {
        contentHtml = `
          <div class="wx-loc-card" data-wx-openmap="1">
            <div class="wx-loc-body">
              <div style="font-size:13px;font-weight:600;">${escapeHtml(m.title)}</div>
              <div style="font-size:11px;color:#888;margin-top:2px;">${escapeHtml(m.sub)}</div>
            </div>
            <div class="wx-loc-map"><span>📍 定位坐标</span><span>${escapeHtml(m.coord)}</span></div>
          </div>`;
      } else if (m.type === "voice") {
        contentHtml = `
          <div class="wx-bubble">
            <button class="wx-voice-btn" data-wx-voice="${idx}" type="button">
              <span>📶</span><span>${m.sec}"</span><span style="font-size:11px;color:#64748b;">点击播放语音</span>
            </button>
            <div class="wx-voice-trans hidden" id="wx-vt-${idx}">转文字：${escapeHtml(m.transcript)}</div>
          </div>`;
      } else {
        contentHtml = `<div class="wx-bubble">${escapeHtml(m.text)}</div>`;
      }

      return `
        <div class="wx-msg-row ${isMe ? "me" : "them"}">
          ${avaHtml}
          <div>${senderTag}${contentHtml}</div>
        </div>
      `;
    }).join("");

    body.innerHTML = `
      <div class="wx-shell ${S.wxMobileChatOpen ? "mobile-chat-open" : ""}">
        <div class="wx-rail">
          <div class="wx-rail-me">陈</div>
          <div class="wx-rail-ico active">💬</div>
          <div class="wx-rail-ico">👥</div>
          <div class="wx-rail-ico">⭐</div>
          <div class="wx-rail-ico">📁</div>
        </div>
        <div class="wx-contacts">
          <div class="wx-search-bar"><input class="wx-search-box" type="text" placeholder="搜索联系人或聊天记录" readonly /></div>
          <div class="wx-contact-list">${contactsHtml}</div>
        </div>
        <div class="wx-chat-area">
          <div class="wx-chat-head">
            <div style="display:flex;align-items:center;gap:8px;">
              <button class="wx-mobile-back" id="wx-mobile-back" type="button">‹ 返回</button>
              <div>
                <div class="wx-chat-title">${escapeHtml(active.name)}</div>
                ${active.sub ? `<div class="wx-chat-sub">${escapeHtml(active.sub)}</div>` : ""}
              </div>
            </div>
            <span style="font-size:16px;color:#888;">···</span>
          </div>
          <div class="wx-chat-msgs" id="wx-msg-box">${msgsHtml}</div>
          <div class="wx-composer">
            ${replyOpts.length ? `<div class="wx-reply-options">${replyOpts.map((o) => `<button class="wx-reply-chip" data-wx-reply="${escapeHtml(o)}" type="button">${escapeHtml(o)}</button>`).join("")}</div>` : ""}
            <form class="wx-input-row" id="wx-send-form">
              <textarea class="wx-textarea" id="wx-input" placeholder="输入消息发送给${escapeHtml(active.name)}..."></textarea>
              <button class="wx-send-btn" type="submit">发送(S)</button>
            </form>
          </div>
        </div>
      </div>
    `;

    const msgBox = body.querySelector("#wx-msg-box");
    if (msgBox) msgBox.scrollTop = msgBox.scrollHeight;

    body.querySelectorAll("[data-wx-cid]").forEach((el) => {
      el.addEventListener("click", () => {
        const cid = el.getAttribute("data-wx-cid");
        S.wxActiveId = cid;
        S.wxMobileChatOpen = true;
        const c = getContact(cid);
        if (c) c.initUnread = 0;
        saveState();
        renderDesktopIcons();
        renderTaskbar();
        renderWeChat(body);
      });
    });

    const mBack = body.querySelector("#wx-mobile-back");
    if (mBack) mBack.addEventListener("click", () => { S.wxMobileChatOpen = false; renderWeChat(body); });

    body.querySelectorAll("[data-wx-pdf]").forEach((el) => {
      el.addEventListener("click", () => openPdf(el.getAttribute("data-wx-pdf"), 0));
    });
    body.querySelectorAll("[data-wx-openmap]").forEach((el) => {
      el.addEventListener("click", () => openChromeUrl("http://map.dhit.edu.cn/v1", true));
    });
    body.querySelectorAll("[data-wx-voice]").forEach((btn) => {
      btn.addEventListener("click", () => {
        AUD.playWaterVoice(3.4);
        const vt = body.querySelector("#wx-vt-" + btn.getAttribute("data-wx-voice"));
        if (vt) vt.classList.remove("hidden");
      });
    });

    const wxInp = body.querySelector("#wx-input");
    wxInp.addEventListener("input", () => {
      if (S.act >= 4 && /(救命|报警|门外|怪物|救我|快帮我)/.test(wxInp.value)) {
        wxInp.value = "别来402，我睡了";
      }
    });
    wxInp.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendWxUserText(active.id, wxInp.value);
      }
    });
    body.querySelector("#wx-send-form").addEventListener("submit", (e) => {
      e.preventDefault();
      sendWxUserText(active.id, wxInp.value);
    });
    body.querySelectorAll("[data-wx-reply]").forEach((b) => {
      b.addEventListener("click", () => sendWxUserText(active.id, b.getAttribute("data-wx-reply")));
    });
  }

  function getWeChatReplies(cid) {
    const sf = S.seenFlags || {};
    const opts = [];
    if (cid === "mom") {
      if (S.act >= 4) {
        opts.push("妈我没事！手机刚才误触了，我门反锁得好好的", "妈，周末我肯定回家喝排骨汤");
      } else {
        opts.push("妈我写完课设马上睡，你别操心啦", "周五晚上的动车我明天买票");
      }
    } else if (cid === "dad") {
      opts.push("爸，大鲫鱼真不错哈哈，周末回家吃", "计算机三级复习得差不多了");
    } else if (cid === "dorm402") {
      opts.push("周凯你到哪了？门禁都锁了怎么还不回寝室", "楼道灯刚才又自己闪了两下");
    } else if (cid === "suwan") {
      opts.push("学姐晚安，你给的资料我都存D盘啦");
      if (sf.zip2016 && !S.zip2016Unlocked) {
        opts.push("学姐，D盘那个2016校史考察社压缩包密码你知道在哪找吗？");
      }
      if (sf.linZhiyuan) {
        opts.push("学姐听过咱学校1999年信息中心林致远吗？");
      }
    } else if (cid === "aze") {
      if (S.act >= 4) {
        opts.push("我用书桌把门顶死了！门外真有敲门声！");
        if (S.nvrScaredOnce) opts.push("我刚看到监控CH03了，太吓人了，我要赶紧锁死校园网闭环");
      } else {
        opts.push("别提了，半夜教务处推送说我办了离校证明，还说6点半生效");
        if (sf.seen1989 || sf.linZhiyuan || S.act >= 2) {
          opts.push("咱学校好像真藏着1989和1999年的旧事，我越查越冷");
        }
      }
    } else if (cid === "zhoukai") {
      if (S.act >= 4) {
        opts.push("你根本不是周凯，周凯现在到底在哪？！", "我不会开门的");
      } else {
        opts.push("真不是我办的！我也不知道教务处半夜抽什么风");
        if (sf.recycleLog) opts.push("我刚才翻回收站和邮箱，凌晨02:14真有人动过我电脑记录");
        if (sf.libSeat30) opts.push("你还在图书馆四楼吗？30号座旁边有人吗？");
      }
    }
    const c = getContact(cid);
    const sent = new Set((c ? c.messages : []).filter((m) => m.type === "me").map((m) => m.text));
    return opts.filter((o) => !sent.has(o));
  }

  function sendWxUserText(cid, raw) {
    const txt = (raw || "").trim();
    if (!txt) return;
    const c = getContact(cid);
    if (!c) return;
    // 同一句消息不可重复刷屏发送
    if (c.messages.some((m) => m.type === "me" && m.text === txt)) return;

    pushWxMsg(cid, { type: "me", text: txt }, false);

    setTimeout(() => {
      let reply = null;
      if (cid === "mom") {
        if (S.act >= 4) {
          reply = txt.includes("排骨")
            ? { type: "them", text: "好嘞，妈明早就去菜场挑最新鲜的排骨！今晚千万别开窗户吹风，早点安心睡啊。" }
            : { type: "them", text: "那就好那就好！门反锁严实点，千万别半夜乱跑出去吹冷风，天亮给妈发个消息报平安啊儿子！" };
        } else {
          reply = txt.includes("动车") || txt.includes("买票")
            ? { type: "them", text: "买到票把车次截个图发妈，爸开车去高铁站接你。" }
            : { type: "them", text: "行，写完赶紧上床盖好被子，别喝冰水！周五回家妈给你买排骨。" };
        }
      } else if (cid === "dad") {
        reply = txt.includes("三级")
          ? { type: "them", text: "稳着点考，别紧张。考完给家里打个电话。" }
          : { type: "them", text: "嗯，早点睡，注意安全。" };
      } else if (cid === "dorm402") {
        reply = txt.includes("灯")
          ? { type: "them", sender: "陈浩（实习坐牢版）", text: "我之前也遇到过，大半夜走廊感应灯跟有人走过去似的咔咔响，你赶紧把门反锁了睡觉吧。" }
          : { type: "them", sender: "林森", text: "周凯这家伙电话关机了，不会真在图书馆趴桌睡死过去了吧？陈屿你记得把咱寝室门反锁好再睡。" };
      } else if (cid === "suwan") {
        if (txt.includes("密码") || txt.includes("2016")) {
          reply = { type: "them", text: "我记得压缩包注释写的是当年考察社最后一次去明月湖测水温的日期（8位数字），你去Chrome打开【明月畔】论坛的历史归档区翻一翻2016年的旧帖，或者去图书馆电子目录搜一下“校史考察社”准能对上！" };
        } else if (txt.includes("林致远") || txt.includes("1999")) {
          reply = { type: "them", text: "林致远好像是1999年写校内地图的老师吧？我以前听实验室师兄提过一嘴，说【明月畔】论坛归档区里有个挂了二十年的寻人帖，还有站内私信箱好像能收到老服务器的推送，你自己看看哈。" };
        } else {
          reply = { type: "them", text: "好呀，不客气，早点睡别熬太晚啦学弟！" };
        }
      } else if (cid === "aze") {
        if (S.act >= 4) {
          reply = txt.includes("监控")
            ? { type: "them", text: "卧槽监控里真有东西贴在镜头上？！你赶紧按1989简报把环湖闭环锁死，再去连302终端熬到06:30！挺住兄弟！" }
            : { type: "them", text: "死都别开门！！不管外面拿谁的声音喊你都别开！！撑住兄弟，天亮我就给你打电话！" };
        } else if (txt.includes("1989") || txt.includes("1999")) {
          reply = { type: "them", text: "卧槽听着越来越玄乎了……你别一个人硬扛，先去翻翻你们学校论坛的历史旧帖和旧档案，我也让我东海晚报的表哥帮你扒一下1989年的老报纸！" };
        } else {
          reply = { type: "them", text: "哈哈哈教务处程序员拿脚写的代码吧？不过还是保险点，你去你们校内论坛和电脑文件里翻翻看有没有别人中招，别真被盗号办退学了！" };
        }
      } else if (cid === "zhoukai") {
        if (S.act >= 4) {
          reply = txt.includes("不会开门")
            ? { type: "them", text: "没关系呀，我可以等。离06:30还有三个多小时呢，402的门锁很旧了。" }
            : { type: "them", text: "别紧张呀陈屿，我就站在402门外呢。你看一眼桌面的DH-NVR监控CH03不就知道我是谁了？外面真的才4.1度，开条缝让我进去暖和暖和嘛。" };
        } else if (txt.includes("图书馆") || txt.includes("30号")) {
          reply = { type: "them", text: "我刚在图书馆四楼临湖区收拾书包准备走，你说的30号座空着啊，桌面冷冰冰的还有点水汽……不说了我感觉后背发凉，先回寝了。" };
        } else if (txt.includes("回收站") || txt.includes("动过")) {
          reply = { type: "them", text: "卧槽真有人动你电脑记录了？！那你快去Chrome看看教务门户一卡通流水，再去【明月畔】论坛搜搜有没有其他人遇见过。我这边四楼靠窗冷得要死，先不聊了我也收拾东西回寝。" };
        } else {
          reply = { type: "them", text: "估计是教务网半夜维护抽风了吧哈哈，你先上智慧门户或者翻翻电脑和校园邮箱确认一下，我写完这两道高数题就回寝。" };
        }
      }
      if (reply && !c.messages.some((m) => m.type === "them" && m.text === reply.text)) {
        pushWxMsg(cid, reply, true);
      }
    }, 650);
  }

  // --------------------------------------------------------------------------
  // 应用3：Google Chrome多标签真实浏览器
  // --------------------------------------------------------------------------
  function renderChrome(body) {
    const tab = S.chromeTabs.find((t) => t.id === S.chromeActiveTab) || S.chromeTabs[0];
    if (!tab) return;

    const tabsHtml = S.chromeTabs.map((t) => `
      <div class="chrome-tab ${t.id === tab.id ? "active" : ""}" data-ch-tab="${t.id}">
        <span class="chrome-tab-title">${escapeHtml(t.title)}</span>
        ${S.chromeTabs.length > 1 ? `<button class="chrome-tab-close" data-ch-close="${t.id}" type="button">×</button>` : ""}
      </div>
    `).join("");

    const bmHtml = `
      <button class="ch-bm" data-ch-go="search://home">🔍 千度搜索</button>
      <button class="ch-bm" data-ch-go="https://portal.dhit.edu.cn/home">🏛️ 智慧校园门户</button>
      <button class="ch-bm" data-ch-go="http://bbs.dhit.edu.cn/index">💬 明月畔论坛</button>
      <button class="ch-bm" data-ch-go="https://mail.dhit.edu.cn/inbox">📧 学生邮箱</button>
      <button class="ch-bm" data-ch-go="http://lib.dhit.edu.cn/seat">📚 图书馆系统</button>
      <button class="ch-bm" data-ch-go="http://map.dhit.edu.cn/v1">🗺️ CampusNav地图</button>
      ${S.intranetDiscovered ? `<button class="ch-bm legacy" data-ch-go="http://192.168.14.302:1999/index.htm">📟 1999旧内网归档</button>` : ""}
    `;

    let pageHtml = "";
    if (tab.url.startsWith("search://")) pageHtml = renderSiteSearch(tab);
    else if (tab.url.startsWith("https://portal.dhit")) pageHtml = renderSitePortal(tab);
    else if (tab.url.startsWith("http://bbs.dhit")) pageHtml = renderSiteBBS(tab);
    else if (tab.url.startsWith("https://mail.dhit")) pageHtml = renderSiteMail(tab);
    else if (tab.url.startsWith("http://lib.dhit")) pageHtml = renderSiteLibrary(tab);
    else if (tab.url.startsWith("http://192.168.14.302:1999")) pageHtml = renderSite1999(tab);
    else if (tab.url.startsWith("http://map.dhit")) pageHtml = renderSiteMap(tab);
    else pageHtml = renderSiteSearch(tab);

    body.innerHTML = `
      <div class="chrome-shell">
        <div class="chrome-tabs">
          ${tabsHtml}
          <button class="chrome-new-tab" id="ch-new-tab" type="button" title="新标签页">+</button>
        </div>
        <div class="chrome-nav">
          <button class="ch-btn" id="ch-home" type="button" title="主页">🏠</button>
          <button class="ch-btn" id="ch-reload" type="button" title="刷新">↻</button>
          <form class="ch-url-form" id="ch-url-form">
            <input class="ch-url-input" id="ch-url-input" type="text" value="${escapeHtml(tab.url)}" placeholder="输入网址（如192.168.14.302:1999）或关键词搜索..." />
          </form>
        </div>
        <div class="chrome-bookmarks">${bmHtml}</div>
        <div class="chrome-page" id="ch-page">${pageHtml}</div>
      </div>
    `;

    body.querySelectorAll("[data-ch-tab]").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest("[data-ch-close]")) return;
        S.chromeActiveTab = el.getAttribute("data-ch-tab");
        renderChrome(body);
      });
    });
    body.querySelectorAll("[data-ch-close]").forEach((b) => {
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        const cid = b.getAttribute("data-ch-close");
        S.chromeTabs = S.chromeTabs.filter((t) => t.id !== cid);
        if (S.chromeActiveTab === cid && S.chromeTabs.length) S.chromeActiveTab = S.chromeTabs[0].id;
        renderChrome(body);
      });
    });
    body.querySelector("#ch-new-tab").addEventListener("click", () => openChromeUrl("search://home", true));
    body.querySelector("#ch-home").addEventListener("click", () => openChromeUrl("search://home", false));
    body.querySelector("#ch-reload").addEventListener("click", () => renderChrome(body));
    body.querySelector("#ch-url-form").addEventListener("submit", (e) => {
      e.preventDefault();
      openChromeUrl(body.querySelector("#ch-url-input").value, false);
    });
    body.querySelectorAll("[data-ch-go]").forEach((b) => {
      b.addEventListener("click", () => openChromeUrl(b.getAttribute("data-ch-go"), false));
    });

    bindChromePageEvents(body, tab);
  }

  // --- Chrome站点1：千度搜索 ---
  function renderSiteSearch(tab) {
    let q = "";
    if (tab.url.startsWith("search://q?k=")) q = decodeURIComponent(tab.url.slice(13));
    const hits = q ? buildSearchResults(q) : [];

    return `
      <div class="search-home" style="${q ? "margin:22px auto 14px;" : ""}">
        <div class="search-logo">千度<span>校内搜</span></div>
        <form id="site-search-form" class="search-bar-big">
          <input id="site-search-inp" type="text" value="${escapeHtml(q)}" placeholder="搜索校内帖子、人物、编号、旧档案词..." />
          <button type="submit">搜索</button>
        </form>
        ${!q ? `<div style="margin-top:14px;font-size:12px;color:#64748b;">常用快捷访问：可直接点击上方书签栏，或在地址栏直接输入内网IP地址</div>` : ""}
      </div>
      ${q ? `
        <div class="search-results-wrap">
          <div style="font-size:12px;color:#64748b;margin-bottom:10px;">找到约${hits.length}条与「${escapeHtml(q)}」相关的校内索引</div>
          ${hits.map((h, i) => `
            <div class="sr-card">
              <div class="sr-url">${escapeHtml(h.url)}</div>
              <button class="sr-title" data-sr-act="${i}" type="button">${escapeHtml(h.title)}</button>
              <div class="sr-desc">${escapeHtml(h.desc)}</div>
            </div>
          `).join("")}
        </div>
      ` : ""}
    `;
  }

  function buildSearchResults(q) {
    const ql = q.toLowerCase();
    if (q.trim().toUpperCase() === "ANCHOR_17") {
      setTimeout(() => triggerEnding("HID"), 120);
      return [{ url: "datum://donghai/anchor_17", title: "PATCH: ANCHOR_17_STATIC_LOCK", desc: "正在重载东海市主地理基准终端…" }];
    }
    const res = [];
    if (ql.includes("林致远") || ql.includes("990417") || ql.includes("软盘")) {
      res.push({
        url: "http://bbs.dhit.edu.cn/thread/t_xiaoman_search",
        title: "【寻人】哥哥林致远，东海理工信息中心，99年11月失联，小满考上老师了 — 明月畔",
        desc: "2004-11-20 · 妹妹林小满横跨二十年寻找1999年失联的东海理工信息中心技术员林致远（工号990417）…",
        run: () => { openBbsThread("t_xiaoman_search"); }
      });
      res.push({
        url: "http://lib.dhit.edu.cn/seat",
        title: "图书馆4F临湖24H自习区：30号座持续在座记录（林致远990417）",
        desc: "签到时间1999-11-20 02:14，状态仍为未签退占用。",
        run: () => openChromeUrl("http://lib.dhit.edu.cn/seat", false)
      });
    }
    if (ql.includes("2016") || ql.includes("校史") || ql.includes("考察社") || ql.includes("赵明轩")) {
      res.push({
        url: "http://bbs.dhit.edu.cn/thread/t_club_2016",
        title: "【归档】东海校史与水文考察社今天正式注销了 — 明月畔历史归档",
        desc: "原社长赵明轩留贴：加密压缩包密码为考察社最后一次湖心测出4.1℃的8位日期，校图书馆电子目录有备案。",
        run: () => openBbsThread("t_club_2016")
      });
    }
    if (ql.includes("1989") || ql.includes("岳溪") || ql.includes("明月湖")) {
      res.push({
        url: "http://bbs.dhit.edu.cn/thread/t_1989_village",
        title: "【考据】咱学校1978年建校前，明月湖底下是不是淹过一座古村？",
        desc: "87级老校友回忆1989年11月18日清淤挖穿旧岳溪村古水井、5名测绘员失联旧闻。",
        run: () => openBbsThread("t_1989_village")
      });
    }
    if (ql.includes("192.168.14.302") || ql.includes("1999") || ql.includes("旧内网")) {
      res.push({
        url: "http://192.168.14.302:1999/index.htm",
        title: "东海理工学院 · 1999内部档案镜像站（192.168.14.302:1999）",
        desc: "遗留于教学楼2 · 302机房的旧内网服务器，需输入6位工号与发布会故障卡点登录封存库。",
        run: () => openChromeUrl("http://192.168.14.302:1999/index.htm", true)
      });
    }
    if (ql.includes("第9") || ql.includes("第九") || ql.includes("泳道") || ql.includes("558") || ql.includes("岳泳馆")) {
      res.push({
        url: "http://bbs.dhit.edu.cn/thread/t_locker09",
        title: "宿舍1楼下09号快递柜半夜冻手！单号写着1999年 / 岳泳馆前台 / 55-84-56",
        desc: "学生夜拍结霜快递柜与游泳馆晚上9点清场的传闻讨论。",
        run: () => openBbsThread("t_locker09")
      });
    }
    if (!res.length) {
      res.push({
        url: "search://none",
        title: `未检索到与「${q}」相关的公开结果`,
        desc: "请尝试更换其他关键词重新检索。"
      });
    }
    return res;
  }

  function openBbsThread(threadId) {
    const tab = S.chromeTabs.find((t) => t.id === S.chromeActiveTab);
    if (!tab) return;
    tab.url = "http://bbs.dhit.edu.cn/index";
    tab.title = "明月畔 · 校内论坛";
    tab.bbsTab = "posts";
    tab.bbsThreadId = threadId;
    if (threadId === "t_1999_floppy" || threadId === "t_xiaoman_search") markSeen("linZhiyuan");
    if (threadId === "t_1989_village") markSeen("seen1989");
    renderWindowContent("chrome");
  }

  // --- Chrome站点2：2026智慧校园门户 ---
  function renderSitePortal(tab) {
    const logoSlot = S.act >= 4 ? "dhit_logo_red" : "dhit_logo_blue";
    const logoUrl = LIFE.PHOTO_SLOTS[logoSlot].file;
    const sub = tab.sub || "home";
    const bldCount = S.act >= 3 ? `<b style="color:#b91c1c;">17</b>` : `<b>16</b>`;

    let inner = "";
    if (sub === "home") {
      inner = `
        <div class="edu-alert">
          <div style="font-weight:700;color:#b91c1c;margin-bottom:5px;">⚠️ 教务处学籍异动紧急提醒（待06:30自动提交）</div>
          陈屿同学（20240402）：系统检测到您的<b>《离校 / 学籍注销证明》</b>已于今日<b>02:14</b>在<b>行政楼1F-02自助打印终端</b>打印并盖章。若非本人操作，请于<b>06:30</b>校验前完成溯源拦截。
          <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn-primary" id="pt-open-pdf" type="button">查阅打印副本PDF</button>
            <button class="btn-secondary" data-pt-sub="card" type="button">核对一卡通与门禁流水</button>
          </div>
        </div>
        <div class="edu-card">
          <div class="edu-card-h"><span>校内最新通知公告</span><span style="font-weight:400;color:#64748b;font-size:12px;">信息化中心同步</span></div>
          <div class="edu-card-b">
            ${LIFE.PORTAL_NOTICES.map((n) => `
              <div style="padding:8px 0;border-bottom:1px dashed #e2e8f0;">
                <div style="display:flex;justify-content:space-between;gap:10px;align-items:baseline;">
                  <span><span class="bbs-tag">${n.tag}</span><b>${escapeHtml(n.title)}</b></span>
                  <span style="font-family:var(--font-mono);font-size:11.5px;color:#94a3b8;flex-shrink:0;">${n.date}</span>
                </div>
                <div style="font-size:12.5px;color:#475569;margin-top:4px;white-space:pre-line;">${escapeHtml(n.body)}</div>
              </div>
            `).join("")}
          </div>
        </div>
      `;
    } else if (sub === "card") {
      inner = `
        <div class="edu-card">
          <div class="edu-card-h"><span>个人一卡通消费与门禁流水（20240402陈屿）</span><span style="color:#64748b;font-size:12px;">当前余额：¥184.50</span></div>
          <div class="edu-card-b" style="overflow-x:auto;">
            <table class="edu-tbl">
              <thead><tr><th>时间</th><th>终端位置</th><th>业务详情</th><th>金额 / 状态</th></tr></thead>
              <tbody>
                <tr class="anom"><td>今日02:14:00</td><td>行政楼1F-02自助打印</td><td>打印《离校/学籍注销证明》（源：192.168.14.302）</td><td>待06:30生效</td></tr>
                <tr class="anom"><td>今日02:14:00</td><td>未知水域终端(558,456)</td><td>一卡通脱机扣费（校验码：990417）</td><td>-0.00元</td></tr>
                <tr class="anom"><td>今日02:13:47</td><td>宿舍1-4号楼门禁</td><td>刷卡入楼（警告：连续入楼第2次，无外出记录）</td><td>已入楼</td></tr>
                <tr><td>昨日21:48:12</td><td>宿舍1-4号楼门禁</td><td>正常刷卡归寝</td><td>已入楼</td></tr>
                <tr><td>昨日18:12:04</td><td>第二食堂二楼风味窗</td><td>黄焖鸡米饭（小份）</td><td>-14.50元</td></tr>
                <tr><td>昨日12:18:33</td><td>图书馆4F临湖自习区</td><td>座位预约签到（36号座）</td><td>已签退</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      `;
    } else {
      inner = `
        <div class="edu-card">
          <div class="edu-card-h"><span>个人学籍与春季课表简览</span></div>
          <div class="edu-card-b">
            <p><b>姓名：</b>陈屿 &nbsp;|&nbsp; <b>学号：</b>20240402 &nbsp;|&nbsp; <b>专业班级：</b>计算机科学与技术24-2班 &nbsp;|&nbsp; <b>宿舍：</b>宿舍1-4号楼402室</p>
            <table class="edu-tbl">
              <thead><tr><th>节次</th><th>周一</th><th>周二</th><th>周三</th><th>周四（今日）</th><th>周五</th></tr></thead>
              <tbody>
                <tr><td>1-2节08:00</td><td>数据结构</td><td>大学英语</td><td>概率论</td><td style="background:#eff6ff;font-weight:600;">高等数学 (王建国)</td><td>离散数学</td></tr>
                <tr><td>3-4节10:00</td><td>计算机组成</td><td>体育（田径）</td><td>数据结构实验</td><td>马原</td><td>计网导论</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    return `
      <div class="edu-header">
        <div style="display:flex;align-items:center;gap:11px;">
          <div class="edu-brand-seal">
            <img src="${logoUrl}" alt="校徽" onerror="this.style.display='none';this.nextElementSibling.style.display='inline';" />
            <span style="display:none;">东理</span>
          </div>
          <div>
            <div style="font-size:18px;font-weight:700;letter-spacing:1.5px;">东海理工学院</div>
            <div style="font-size:11px;opacity:0.82;">DONGHAI INSTITUTE OF TECHNOLOGY · 智慧校园统一门户</div>
          </div>
        </div>
        <div style="font-size:12px;background:rgba(255,255,255,0.15);padding:4px 10px;border-radius:4px;">已登录：陈屿(20240402)</div>
      </div>
      <div class="edu-subnav">
        <button class="edu-subtab ${sub === "home" ? "active" : ""}" data-pt-sub="home">门户首页与通知</button>
        <button class="edu-subtab ${sub === "card" ? "active" : ""}" data-pt-sub="card">一卡通与门禁流水</button>
        <button class="edu-subtab ${sub === "info" ? "active" : ""}" data-pt-sub="info">学籍与课表</button>
      </div>
      <div class="edu-body">
        ${inner}
        <div style="text-align:center;font-size:11.5px;color:#64748b;margin-top:20px;border-top:1px solid #e2e8f0;padding-top:12px;">
          © 1978–2026东海理工学院信息化建设与管理中心 ｜ 校内拓扑登记：全校共${bldCount}栋主建筑 · 31条道路 ｜ 每日06:30例行校验
        </div>
      </div>
    `;
  }

  // --- Chrome站点3：「明月畔」校内论坛 & 知识问答加密私信 ---
  function renderSiteBBS(tab) {
    const bbsTab = tab.bbsTab || "posts";
    const curB = tab.bbsBoard || "全部";
    const bbsQ = (tab.bbsQuery || "").trim();
    const bbsQLow = bbsQ.toLowerCase();
    let mainHtml = "";

    if (bbsTab === "posts" && tab.bbsThreadId) {
      const th = MYS.BBS_POSTS.find((p) => p.id === tab.bbsThreadId);
      if (th) {
        const replyCnt = Math.max(0, th.floors.length - 1);
        mainHtml = `
          <div style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <button class="btn-secondary" id="bbs-back-list" type="button">← 返回帖子列表</button>
            <span style="font-size:12px;color:#64748b;">版块：${escapeHtml(th.board)} ｜ 共 ${replyCnt} 条回复 ｜ ${th.views} 次浏览</span>
          </div>
          <div class="bbs-thread-card">
            <div style="padding:14px 18px;background:#f8fafc;border-bottom:1px solid #e5e7eb;">
              <div style="font-size:16.5px;font-weight:700;color:#111827;">${escapeHtml(th.title)}</div>
              <div style="font-size:12px;color:#64748b;margin-top:4px;">楼主：${escapeHtml(th.author)}（注册${th.reg}）｜ 发帖时间：${escapeHtml(th.time)} ｜ IP属地：${escapeHtml(th.ip)}</div>
            </div>
            ${th.floors.map((fl, i) => `
              <div class="bbs-floor">
                <div class="bbs-floor-meta">
                  <span style="font-weight:600;color:${fl.eerie ? "#991b1b" : "#1e3a8a"};">${i === 0 ? "楼主" : i + "楼"} · ${escapeHtml(fl.user)}</span>
                  <span>${escapeHtml(fl.time)}</span>
                </div>
                <div class="bbs-floor-body" style="${fl.eerie ? "color:#7f1d1d;font-weight:600;" : ""}">${escapeHtml(fl.text)}</div>
                ${fl.photoSlot ? (fl.photoCompact && LIFE.PHOTO_SLOTS[fl.photoSlot]
                  ? `<div style="margin:10px 0 4px;"><img src="${escapeHtml(LIFE.PHOTO_SLOTS[fl.photoSlot].file)}" alt="${escapeHtml(LIFE.PHOTO_SLOTS[fl.photoSlot].title)}" style="display:block;max-width:260px;width:100%;height:auto;border-radius:6px;border:1px solid #e2e8f0;" /></div>`
                  : renderPhotoSlot(fl.photoSlot, "", true)) : ""}
              </div>
            `).join("")}
          </div>
        `;
      }
    } else if (bbsTab === "posts") {
      const boards = ["全部", "日常灌水", "学习/选课", "失物/奇事", "二手/拼车", "历史归档"];
      const countOf = (b) => MYS.BBS_POSTS.filter((p) => b === "全部" || p.board === b || (b === "失物/奇事" && p.pinned)).length;
      const list = MYS.BBS_POSTS.filter((p) => {
        const boardOk = curB === "全部" || p.board === curB || (curB === "失物/奇事" && p.pinned);
        if (!boardOk) return false;
        if (!bbsQLow) return true;
        return (
          p.title.toLowerCase().includes(bbsQLow) ||
          p.author.toLowerCase().includes(bbsQLow) ||
          p.board.toLowerCase().includes(bbsQLow) ||
          p.floors.some((fl) => fl.text.toLowerCase().includes(bbsQLow) || fl.user.toLowerCase().includes(bbsQLow))
        );
      });
      mainHtml = `
        <div class="bbs-board-pills">
          ${boards.map((b) => `<button class="bbs-pill ${curB === b ? "active" : ""}" data-bbs-board="${b}" type="button">${b} <span style="opacity:0.72;font-size:11px;">(${countOf(b)})</span></button>`).join("")}
        </div>
        ${bbsQ ? `
          <div style="margin-bottom:10px;padding:7px 12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:6px;font-size:12.5px;color:#1e3a8a;display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <span>搜索「<b>${escapeHtml(bbsQ)}</b>」：在「${escapeHtml(curB)}」版块中找到 <b>${list.length}</b> 篇帖子</span>
            <button id="bbs-search-clear" type="button" style="border:1px solid #93c5fd;background:#fff;color:#1d4ed8;border-radius:4px;padding:2px 8px;font-size:12px;cursor:pointer;">清空搜索</button>
          </div>
        ` : ""}
        <div class="bbs-list">
          ${list.length === 0 ? `
            <div style="padding:30px 14px;text-align:center;color:#64748b;font-size:13px;">当前条件下未找到匹配帖子，试试切换「全部」版块或更换关键词。</div>
          ` : list.map((p) => {
            const hasPic = p.floors.some((fl) => !!fl.photoSlot);
            const tagCls = p.pinned ? "pin" : p.arch ? "arch" : p.board === "学习/选课" ? "study" : "";
            const tagTxt = p.pinned ? "置顶异常" : p.arch ? "历史归档" : p.board;
            const replies = Math.max(0, p.floors.length - 1);
            return `
              <div class="bbs-row ${p.pinned ? "pinned" : ""}" data-bbs-tid="${p.id}">
                <div class="bbs-row-top">
                  <span class="bbs-tag ${tagCls}">${escapeHtml(tagTxt)}</span>
                  ${hasPic ? `<span class="bbs-tag pic">📷 图</span>` : ""}
                  <span style="font-size:13.5px;font-weight:${p.pinned || p.arch ? "600" : "500"};color:${p.pinned ? "#991b1b" : "#111827"};">${escapeHtml(p.title)}</span>
                </div>
                <div class="bbs-row-meta">
                  <span>${escapeHtml(p.author)} · ${escapeHtml(p.time)}</span>
                  <span>💬 ${replies}回复 &nbsp; 👁 ${p.views}浏览</span>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    } else {
      // 站内私信（含3题人文真相加密会话 远行者_990417）
      const activeDm = MYS.BBS_DMS.find((d) => d.id === tab.bbsDmId) || MYS.BBS_DMS[2];
      let dmRight = "";
      if (activeDm.locked && !S.dm990417Unlocked) {
        const qObj = activeDm.questions[S.dmQuestionStep];
        dmRight = `
          <div style="padding:20px;">
            <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:6px;padding:14px 16px;margin-bottom:14px;">
              <div style="font-weight:700;color:#991b1b;font-size:14px;">🔒 该私信会话已启用个人安全问答加密</div>
              <div style="font-size:12.5px;color:#7f1d1d;margin-top:4px;">来源：1999信息中心遗留接口（990417）自动投递。回答以下3个关于当年往事的问题即可解密（本站不保存答案）：</div>
            </div>
            <div style="font-size:14px;font-weight:600;color:#0f172a;margin-bottom:12px;">${escapeHtml(qObj.q)}</div>
            <form id="dm-q-form" style="display:flex;gap:8px;max-width:420px;">
              <input id="dm-q-inp" type="text" placeholder="输入你的答案..." style="flex:1;padding:7px 10px;border:1px solid #cbd5e1;border-radius:4px;font-size:13.5px;" />
              <button class="btn-primary" type="submit">验证 (${S.dmQuestionStep + 1}/3)</button>
            </form>
            <div id="dm-q-err" style="font-size:12.5px;color:#b91c1c;margin-top:8px;"></div>
          </div>
        `;
      } else {
        const msgs = activeDm.locked ? activeDm.unlockedMessages : activeDm.messages;
        dmRight = `
          <div style="padding:16px 18px;">
            <div style="font-weight:700;font-size:14.5px;border-bottom:1px solid #e2e8f0;padding-bottom:8px;margin-bottom:12px;">与${escapeHtml(activeDm.name)}的站内私信</div>
            ${msgs.map((m) => `
              <div style="margin-bottom:14px;padding:12px 14px;border-radius:6px;background:${m.from === "me" ? "#eff6ff" : "#f8fafc"};border:1px solid #e2e8f0;">
                <div style="font-size:11.5px;color:#64748b;margin-bottom:6px;">${m.from === "me" ? "我（陈屿）" : escapeHtml(activeDm.name)} · ${escapeHtml(m.time)}</div>
                <div style="font-size:13.5px;line-height:1.85;white-space:pre-line;color:#1f2937;">${escapeHtml(m.text)}</div>
                ${m.pdfId ? `<div style="margin-top:12px;"><button class="btn-primary" data-dm-pdf="${m.pdfId}" type="button">${escapeHtml(m.pdfLabel)}</button></div>` : ""}
              </div>
            `).join("")}
          </div>
        `;
      }

      mainHtml = `
        <div style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;">
          <button class="btn-secondary" data-bbs-tab="posts" type="button">← 返回论坛广场</button>
          <span style="font-size:12px;color:#64748b;">我的站内私信箱（共 ${MYS.BBS_DMS.length} 条会话）</span>
        </div>
        <div class="bbs-dm-grid">
          <div class="bbs-dm-list">
            ${MYS.BBS_DMS.map((d) => `
              <div class="bbs-dm-item ${d.id === activeDm.id ? "active" : ""}" data-dm-id="${d.id}">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <span>${escapeHtml(d.name)}</span>
                  <span style="font-size:10.5px;color:${d.locked && !S.dm990417Unlocked ? "#b91c1c" : "#64748b"};">${d.locked && S.dm990417Unlocked ? "🔓 已解密" : escapeHtml(d.tag)}</span>
                </div>
                <div style="font-size:11px;color:#94a3b8;margin-top:2px;">${escapeHtml(d.time)}</div>
              </div>
            `).join("")}
          </div>
          <div>${dmRight}</div>
        </div>
      `;
    }

    const hotIds = ["t_select_course", "t_coat_402", "t_run_app", "t_campus_cat", "t_xiaoman_search"];
    const hotPosts = hotIds.map((id) => MYS.BBS_POSTS.find((p) => p.id === id)).filter(Boolean);

    const sidebarHtml = `
      <aside class="bbs-side">
        <div class="bbs-card">
          <div class="bbs-user-row">
            <div class="bbs-avatar">陈</div>
            <div style="min-width:0;">
              <div style="font-size:13.5px;font-weight:700;color:#0f172a;">陈屿</div>
              <div style="font-size:11.5px;color:#64748b;">计科2班 · 学号20240402</div>
            </div>
          </div>
          <button type="button" class="bbs-dm-card ${S.dm990417Unlocked ? "unlocked" : ""}" data-bbs-tab="dm">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
              <span style="font-weight:700;font-size:13px;">✉️ 站内私信箱</span>
              <span class="bbs-dm-badge ${S.dm990417Unlocked ? "ok" : ""}">${S.dm990417Unlocked ? "已解密" : "1条加密未读"}</span>
            </div>
            <div style="font-size:12px;line-height:1.55;">
              ${S.dm990417Unlocked
                ? "共3条私信会话（含远行者_990417完整备份）"
                : "🔒 收到「远行者_990417」发来的加密私信，点击查收并验证"}
            </div>
            <div style="margin-top:6px;font-size:12px;font-weight:700;">${bbsTab === "dm" ? "当前正在私信箱中" : "立即进入私信箱 →"}</div>
          </button>
        </div>

        <div class="bbs-card">
          <div class="bbs-card-title">
            <span>🔥 校园热议榜</span>
            <span style="font-size:11px;font-weight:400;color:#94a3b8;">实时浏览</span>
          </div>
          ${hotPosts.map((hp, idx) => `
            <div class="bbs-hot-item" data-bbs-tid="${hp.id}">
              <span class="bbs-hot-rank ${idx < 3 ? "top" : ""}">${idx + 1}</span>
              <span style="flex:1;min-width:0;line-height:1.45;">${escapeHtml(hp.title)}</span>
            </div>
          `).join("")}
        </div>

        <div class="bbs-card" style="font-size:12px;color:#64748b;line-height:1.7;">
          <div class="bbs-card-title" style="margin-bottom:6px;">📌 社区公告</div>
          欢迎来到东海理工实名校内社区！文明发帖，理性吃瓜。2004–2019年老帖已统一封存于「<button type="button" data-bbs-jump-arch="1" style="border:none;background:none;padding:0;color:#1d4ed8;cursor:pointer;text-decoration:underline;font-size:12px;">历史归档</button>」版块供只读查阅。
        </div>
      </aside>
    `;

    return `
      <div class="bbs-page">
        <div class="bbs-top">
          <div>
            <span style="font-size:16.5px;font-weight:700;letter-spacing:1px;">明月畔 · 东海理工校内论坛</span>
            <span style="font-size:11.5px;color:#94a3b8;margin-left:8px;">bbs.dhit.edu.cn</span>
          </div>
          <form id="bbs-search-form" class="bbs-search">
            <input id="bbs-search-inp" type="text" value="${escapeHtml(bbsQ)}" placeholder="搜校内帖子、关键词或发帖人..." />
            <button class="bbs-btn" type="submit">搜帖</button>
          </form>
        </div>

        <div class="bbs-subnav">
          <button class="bbs-subtab ${bbsTab === "posts" && curB !== "历史归档" ? "active" : ""}" data-bbs-tab="posts" type="button">
            📋 论坛广场
          </button>
          <button class="bbs-subtab ${bbsTab === "dm" ? "active" : ""} ${!S.dm990417Unlocked ? "dm-attn" : ""}" data-bbs-tab="dm" type="button">
            ✉️ 站内私信
            <span class="bbs-dm-badge ${S.dm990417Unlocked ? "ok" : ""}">${S.dm990417Unlocked ? "3" : "1条加密未读"}</span>
          </button>
          <button class="bbs-subtab ${bbsTab === "posts" && curB === "历史归档" ? "active" : ""}" data-bbs-jump-arch="1" type="button">
            📂 历史归档区
          </button>
        </div>

        <div class="bbs-wrap">
          <div class="bbs-layout">
            <div class="bbs-main">${mainHtml}</div>
            ${sidebarHtml}
          </div>
        </div>
      </div>
    `;
  }

  // --- Chrome站点4：学生邮箱(Webmail) ---
  function renderSiteMail(tab) {
    const active = LIFE.WEBMAIL_INBOX.find((m) => m.id === tab.mailId) || LIFE.WEBMAIL_INBOX[0];
    return `
      <div style="background:#0f172a;color:#fff;padding:10px 16px;font-size:13.5px;display:flex;justify-content:space-between;">
        <span><b>东海理工学生邮箱</b> · chenyu24@stu.dhit.edu.cn</span>
        <span style="font-size:12px;color:#94a3b8;">收件箱 (${LIFE.WEBMAIL_INBOX.length})</span>
      </div>
      <div class="bbs-dm-grid" style="margin:14px;min-height:430px;">
        <div class="bbs-dm-list">
          ${LIFE.WEBMAIL_INBOX.map((m) => `
            <div class="bbs-dm-item ${m.id === active.id ? "active" : ""}" data-mail-id="${m.id}">
              <div style="font-size:12.5px;font-weight:${m.unread ? "700" : "500"};color:${m.eerie ? "#991b1b" : "#111"};">${escapeHtml(m.subject)}</div>
              <div style="font-size:11px;color:#64748b;margin-top:3px;">${escapeHtml(m.time)}</div>
            </div>
          `).join("")}
        </div>
        <div style="padding:18px 20px;">
          <h3 style="margin:0 0 8px;font-size:16px;color:${active.eerie ? "#991b1b" : "#0f172a"};">${escapeHtml(active.subject)}</h3>
          <div style="font-size:12px;color:#64748b;border-bottom:1px solid #e2e8f0;padding-bottom:10px;margin-bottom:14px;">
            发件人：${escapeHtml(active.from)} ｜ 时间：${escapeHtml(active.time)}
          </div>
          <div style="font-size:13.5px;line-height:1.9;white-space:pre-line;color:#1f2937;">${escapeHtml(active.body)}</div>
        </div>
      </div>
    `;
  }

  // --- Chrome站点5：图书馆选座 & 馆藏电子目录 ---
  function renderSiteLibrary(tab) {
    const ltab = tab.libTab || "seat";
    let inner = "";
    if (ltab === "seat") {
      const rings = [
        [12, 30],
        [1, 14, 22, 30],
        [1, 14, 21, 22, 27, 28, 29, 30, 35, 37],
        [1, 14, 20, 21, 22, 27, 28, 29, 30, 34, 35, 37, 38, 43, 44, 45]
      ];
      const occ = new Set(rings[Math.min(3, S.libEncroach)]);
      let grid = "";
      for (let i = 1; i <= 48; i++) {
        let cls = "lib-seat", sub = "空闲";
        if (i === 36) { cls += " mine"; sub = "我的"; }
        else if (i === 30) { cls += " s30"; sub = "990417"; }
        else if (occ.has(i)) { cls += " occ"; sub = "占用"; }
        grid += `<button class="${cls}" data-lib-seat="${i}" type="button"><span>${String(i).padStart(2, "0")}</span><span style="font-size:9.5px;">${sub}</span></button>`;
      }
      inner = `
        <div style="margin-bottom:10px;font-size:12.5px;color:#475569;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;">
          <span>区域：4F临湖24H通宵自习区（点击任意座位查看签到详情）</span>
          <span style="font-family:var(--font-mono);color:#0f172a;">当前占用：${occ.size + 1} / 48</span>
        </div>
        <div style="display:flex;gap:10px;">
          <div class="lib-grid">${grid}</div>
          <div style="width:28px;background:#0f172a;color:#93c5fd;border-radius:4px;writing-mode:vertical-rl;font-size:11px;display:flex;align-items:center;justify-content:center;padding:6px 2px;">东侧封闭临湖窗</div>
        </div>
        <div id="lib-seat-detail" style="margin-top:12px;padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:5px;font-size:13px;color:#334155;">
          点击上方30号座或36号座可查看详细刷卡签到记录。
        </div>
      `;
    } else {
      const q = (tab.libQuery || "").trim().toLowerCase();
      const hits = q
        ? LIFE.LIBRARY_CATALOG.filter((c) =>
            c.keywords.some((k) => {
              const kl = k.toLowerCase();
              return q.includes(kl) || (q.length >= 2 && kl.includes(q));
            }) ||
            c.title.toLowerCase().includes(q) ||
            c.code.toLowerCase().includes(q) ||
            c.summary.toLowerCase().includes(q)
          )
        : LIFE.LIBRARY_CATALOG.filter((c) => !c.hiddenDefault);
      inner = `
        <form id="lib-cat-form" style="display:flex;gap:8px;margin-bottom:10px;">
          <input id="lib-cat-inp" type="text" value="${escapeHtml(tab.libQuery || "")}" placeholder="输入书名、刊名、档号或关键词检索馆藏目录" style="flex:1;padding:7px 10px;border:1px solid #cbd5e1;border-radius:4px;font-size:13px;" />
          <button class="btn-primary" type="submit">目录检索</button>
          ${q ? `<button id="lib-cat-clear" type="button" style="padding:6px 10px;border:1px solid #cbd5e1;background:#f8fafc;color:#334155;border-radius:4px;font-size:12.5px;cursor:pointer;">清空</button>` : ""}
        </form>
        <div style="font-size:12px;color:#64748b;margin-bottom:12px;">
          ${q
            ? `关键词「<b>${escapeHtml(tab.libQuery.trim())}</b>」共检索到 <b>${hits.length}</b> 条馆藏记录`
            : `当前默认展示近期常借常规馆藏（共${hits.length}条）；历史过刊、旧校报及封存目录请通过上方检索框查询。`}
        </div>
        ${hits.length === 0 ? `
          <div class="edu-card">
            <div class="edu-card-b" style="text-align:center;color:#64748b;padding:24px 12px;">
              未检索到与「${escapeHtml(tab.libQuery.trim())}」匹配的馆藏目录记录，请更换关键词重试。
            </div>
          </div>
        ` : hits.map((c) => `
          <div class="edu-card">
            <div class="edu-card-h"><span>${escapeHtml(c.title)}</span><span style="font-family:var(--font-mono);font-size:11.5px;color:#64748b;">${c.code}</span></div>
            <div class="edu-card-b">
              <div style="font-size:12px;color:#64748b;margin-bottom:5px;">馆藏位置：${escapeHtml(c.location)}</div>
              <div>${escapeHtml(c.summary)}</div>
            </div>
          </div>
        `).join("")}
      `;
    }

    return `
      <div style="background:#136f8a;color:#fff;padding:12px 18px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
        <div><b>东海理工学院图书馆</b> · 综合信息服务平台(v2.4)</div>
        <div style="display:flex;gap:6px;">
          <button class="bbs-btn ${ltab === "seat" ? "active" : ""}" data-lib-tab="seat">4F临湖选座图</button>
          <button class="bbs-btn ${ltab === "catalog" ? "active" : ""}" data-lib-tab="catalog">馆藏过刊与电子目录</button>
        </div>
      </div>
      <div style="max-width:880px;margin:16px auto;padding:0 14px;">${inner}</div>
    `;
  }

  // --- Chrome站点6：1999校园旧内网档案馆 (纯正Web 1.0孤岛风) ---
  function renderSite1999() {
    const rows = MYS.ARCHIVES_1999.map((a) => {
      const ok = S.unlockedArchives.includes(a.id) && (!a.requiresLogin || S.archiveLoggedIn);
      const read = S.readArchives.includes(a.id);
      const lockedCode = !S.archiveLoggedIn && a.requiresLogin ? "[已加密]" : "[待检出]";
      const lockedLabel = !S.archiveLoggedIn && a.requiresLogin
        ? "封存文件（需工号身份认证后调阅）"
        : "封存案卷（文件需输入关键词检索调档）";
      const statusText = read
        ? '<b style="color:#15803d;">已查阅</b>'
        : ok
          ? "可打开"
          : (!S.archiveLoggedIn && a.requiresLogin ? "未认证" : "封存");
      return `
        <tr>
          <td style="font-family:var(--font-mono);font-size:12px;">${ok ? a.code : `<span style="color:#888;">${lockedCode}</span>`}</td>
          <td>
            ${ok
              ? `<button class="w99-btn" data-open-pdf99="${a.id}" type="button">📄 打开：${escapeHtml(a.title)}</button>`
              : `<span style="color:#666;">🔒 ${lockedLabel}</span>`}
          </td>
          <td>${statusText}</td>
        </tr>
      `;
    }).join("");

    const allBonus = MYS.BONUS_ARCHIVES_1999 || [];
    const unlockedBonusIds = Array.isArray(S.unlockedBonusArchives) ? S.unlockedBonusArchives : [];
    const readBonusIds = Array.isArray(S.readBonusArchives) ? S.readBonusArchives : [];
    const unlockedBonus = allBonus.filter((b) => unlockedBonusIds.includes(b.id));
    const bonusSection = S.archiveLoggedIn ? `
      <div style="margin-top:14px;border-top:1px dashed #b5b0a0;padding-top:10px;">
        <div style="font-size:12.5px;color:#444;margin-bottom:8px;">
          📂 <b>校内异常备查残卷库</b>（已检出 <b>${unlockedBonus.length}/${allBonus.length}</b> 份 · 可在上方检索框输入校园地点、年份或异常词条自由调阅）
        </div>
        ${unlockedBonus.length > 0 ? `
          <table class="w99-tbl">
            <thead><tr><th style="width:155px;">残卷号</th><th>已检出备查残卷</th><th style="width:66px;">状态</th></tr></thead>
            <tbody>
              ${unlockedBonus.map((b) => {
                const bRead = readBonusIds.includes(b.id);
                return `
                  <tr>
                    <td style="font-family:var(--font-mono);font-size:12px;">${b.code}</td>
                    <td><button class="w99-btn" data-open-pdf99="${b.id}" type="button">📄 打开：${escapeHtml(b.title)}</button></td>
                    <td>${bRead ? '<b style="color:#15803d;">已查阅</b>' : "可打开"}</td>
                  </tr>
                `;
              }).join("")}
            </tbody>
          </table>
        ` : `<div style="font-size:12px;color:#777;background:#f3f1e9;border:1px solid #d4cfc0;padding:8px 10px;">暂未检出旁支备查残卷。可在上方检索框输入您留意到的校内地点、事件或编号进行调档探索。</div>`}
      </div>
    ` : "";

    return `
      <div class="w99-page">
        <div class="w99-box">
          <div class="w99-bar">
            <div>
              <div style="font-size:18px;font-weight:bold;letter-spacing:2px;">东海理工学院 · 1999内部档案镜像站</div>
              <div style="font-size:11.5px;color:#dbeafe;">HOST: 192.168.14.302:1999 ｜ GB2312 ｜ 仅限教学楼2 302机房内部访问</div>
            </div>
            <span style="font-size:12px;background:#000;color:#0f0;font-family:var(--font-mono);padding:2px 7px;">VISITOR: 000017</span>
          </div>
          <div class="w99-marquee">【公告】严禁于每日凌晨02:00–04:00启动CampusNav地图编辑模式！问题反馈请电信息中心林致远（工号990417）。</div>
          <div style="padding:14px 16px;">
            <p style="margin-top:0;font-size:13px;">本服务器存放1978–1999年校内封存扫描档案。点击已授权文档将调用系统PDF阅读器查看。</p>
            <table class="w99-tbl">
              <thead><tr><th style="width:155px;">档号</th><th>主控封存案卷</th><th style="width:66px;">状态</th></tr></thead>
              <tbody>${rows}</tbody>
            </table>

            ${!S.archiveLoggedIn ? `
              <div style="background:#e8e6de;border:2px inset #fff;padding:14px;margin-top:14px;">
                <div style="font-weight:bold;color:#003399;margin-bottom:10px;">🔐 1999封存库身份认证</div>
                <form id="w99-login-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                  <label>工号：<input id="w99-u" type="text" size="10" style="padding:3px 6px;font-family:var(--font-mono);" /></label>
                  <label>密码：<input id="w99-p" type="password" size="10" style="padding:3px 6px;font-family:var(--font-mono);" /></label>
                  <button class="w99-btn" type="submit">登录</button>
                </form>
                <div id="w99-err" style="color:#990000;font-size:12px;margin-top:6px;"></div>
              </div>
            ` : `
              <div style="background:#dff0d8;border:1px solid #3c763d;padding:9px 12px;margin-top:12px;font-size:12.5px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;align-items:center;">
                <span>已授权工号<b>990417</b>接入封存库（主控案卷已阅${S.readArchives.length}/4份）</span>
                <form id="w99-search-form" style="display:flex;gap:6px;">
                  <input id="w99-q" type="text" size="18" placeholder="输入档案关键词检索" style="padding:3px 7px;font-family:var(--font-mono);" />
                  <button class="w99-btn" type="submit">检索调档</button>
                </form>
              </div>
            `}
            <div id="w99-search-msg" style="font-size:12.5px;color:${S.w99SearchOk ? "#15803d" : "#990000"};margin-top:6px;">${escapeHtml(S.w99SearchMsg || "")}</div>
            ${bonusSection}
          </div>
        </div>
      </div>
    `;
  }

  // --- Chrome站点7：CampusNav v1.0校内拓扑地图 ---
  function calcDijkstra(startId, endId) {
    const adj = {};
    MYS.CAMPUS_NODES.filter((n) => !n.hidden).forEach((n) => (adj[n.id] = []));
    MYS.CAMPUS_EDGES.forEach((e) => {
      adj[e.a].push({ to: e.b, w: e.dist });
      adj[e.b].push({ to: e.a, w: e.dist });
    });
    const dist = {}, prev = {}, vis = new Set();
    Object.keys(adj).forEach((k) => (dist[k] = Infinity));
    dist[startId] = 0;
    while (true) {
      let u = null, best = Infinity;
      for (const k of Object.keys(dist)) if (!vis.has(k) && dist[k] < best) { best = dist[k]; u = k; }
      if (!u || u === endId) break;
      vis.add(u);
      for (const nb of adj[u]) if (dist[u] + nb.w < dist[nb.to]) { dist[nb.to] = dist[u] + nb.w; prev[nb.to] = u; }
    }
    const path = [];
    let cur = endId;
    while (cur) { path.unshift(cur); cur = prev[cur]; }
    return { path, total: dist[endId] };
  }

  function renderSiteMap() {
    const isCrisis = S.act >= 4 && !S.ringLocked;
    const nmap = {};
    MYS.CAMPUS_NODES.forEach((n) => (nmap[n.id] = n));

    const activeEdges = new Set();
    let note = "";
    if (!isCrisis && !S.ringLocked) {
      const r = calcDijkstra(S.mapStart, S.mapEnd);
      for (let i = 0; i < r.path.length - 1; i++) {
        activeEdges.add(r.path[i] + "-" + r.path[i + 1]);
        activeEdges.add(r.path[i + 1] + "-" + r.path[i]);
      }
      note = `最短路径：${nmap[S.mapStart].name} → ${nmap[S.mapEnd].name}（约${r.total}m · 全校16节点正常）`;
    } else if (S.ringLocked) {
      note = "✅ 环湖16节点收容外环已锁闭！请打开桌面【PuTTY 302】连接192.168.14.302执行06:30校验！";
    } else {
      note = "⚠️ 全校31条常规道路已被锁红【施工封路】！唯一推荐终点：【岳泳馆(558,456) -12m】";
    }

    const edgesSvg = MYS.CAMPUS_EDGES.map((e) => {
      const a = nmap[e.a], b = nmap[e.b];
      let stroke = e.walkOnly ? "#94a3b8" : "#cbd5e1", w = e.walkOnly ? 2.5 : 4;
      if (isCrisis) { stroke = "#dc2626"; w = 3.5; }
      else if (activeEdges.has(e.a + "-" + e.b)) { stroke = "#16a34a"; w = 5.5; }
      return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${stroke}" stroke-width="${w}" ${e.walkOnly ? 'stroke-dasharray="6 5"' : ""} />`;
    }).join("");

    let specialSvg = "";
    if (isCrisis) {
      specialSvg += `<line x1="945" y1="330" x2="558" y2="456" stroke="#ef4444" stroke-width="5" stroke-dasharray="10 6"/>`;
    }
    if (S.lockedAnchors.length >= 2) {
      const pts = S.lockedAnchors.map((id) => `${nmap[id].x},${nmap[id].y}`);
      if (S.ringLocked) pts.push(`${nmap[S.lockedAnchors[0]].x},${nmap[S.lockedAnchors[0]].y}`);
      specialSvg += `<polyline points="${pts.join(" ")}" fill="${S.ringLocked ? "rgba(34,197,94,0.12)" : "none"}" stroke="#16a34a" stroke-width="5.5" />`;
    }

    const nodesSvg = MYS.CAMPUS_NODES.filter((n) => !n.hidden || isCrisis).map((n) => {
      const isAnom = n.id === "n17";
      const isLock = S.lockedAnchors.includes(n.id);
      const fill = isAnom ? "#991b1b" : isLock ? "#15803d" : "#0b3b75";
      return `
        <g style="cursor:pointer;" data-map-nid="${n.id}">
          <circle cx="${n.x}" cy="${n.y}" r="${isAnom ? 20 : 15}" fill="${fill}" stroke="#fff" stroke-width="2.5"/>
          <text x="${n.x}" y="${n.y + 4}" text-anchor="middle" fill="#fff" font-size="11" font-weight="bold" font-family="Consolas">${n.code}</text>
          <rect x="${n.x - 34}" y="${n.y + 18}" width="68" height="19" rx="3" fill="${isAnom ? "#7f1d1d" : "rgba(255,255,255,0.92)"}" stroke="#cbd5e1"/>
          <text x="${n.x}" y="${n.y + 31}" text-anchor="middle" fill="${isAnom ? "#fecaca" : "#0f172a"}" font-size="11.5" font-weight="bold">${n.name}</text>
        </g>`;
    }).join("");

    const opts = MYS.CAMPUS_NODES.filter((n) => !n.hidden).map((n) => `<option value="${n.id}">${n.code} ${n.name}</option>`).join("");
    return `
      <div style="padding:12px 14px;">
        <div style="background:#ece9d8;border:2px outset #fff;">
          <div style="background:linear-gradient(90deg,#000080,#1084d0);color:#fff;padding:5px 10px;font-size:12.5px;font-weight:700;display:flex;justify-content:space-between;">
            <span>🗺️ CampusNav v1.0 — 东海理工学院拓扑图 [map.txt · 1200×800]</span>
            <span style="font-family:var(--font-mono);">${isCrisis ? "NODES: 17 [ALERT]" : "NODES: 16 [OK]"}</span>
          </div>
          <div style="padding:9px 12px;background:#e2dfd2;border-bottom:1px solid #b5b2a4;display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:12.5px;">
            ${!isCrisis && !S.ringLocked ? `
              <label>起点：<select id="map-s">${opts}</select></label>
              <label>终点：<select id="map-e">${opts}</select></label>
              <span style="color:#1e40af;font-weight:600;">${note}</span>
            ` : isCrisis ? `
              <button id="btn-map-lock" class="btn-primary" type="button">${S.mapMode === "lock" ? "🔒 16节点闭环锁闭校验中" : "🛡️ 16节点环湖锁闭校验"}</button>
              <button id="btn-map-be1" class="btn-danger" type="button">⚠️ 前往唯一推荐终点【岳泳馆-12m】</button>
              <b style="color:#991b1b;">已锁闭：${S.lockedAnchors.length}/4</b>
            ` : `
              <b style="color:#15803d;">${note}</b>
              <button id="btn-map-putty" class="btn-primary" type="button">打开桌面PuTTY 302终端 →</button>
            `}
          </div>
          <div id="map-msg" style="padding:6px 12px;font-size:12px;background:${isCrisis ? "#fef2f2" : "#f0f9ff"};color:${isCrisis ? "#991b1b" : "#0c4a6e"};">
            ${S.mapMode === "lock" && isCrisis ? "环湖闭环校验模式已开启，请按承压顺序依次点击地图上的四个主锚点。" : (isCrisis ? "拓扑异常：常规道路均已标红封路，仅余坐标(558,456)节点响应。" : "灰色虚线为校内4条仅步行窄路（湖心木栈道、寝室连廊、味香小道、科创小径）。")}
          </div>
          <svg viewBox="0 0 1200 800" style="width:100%;height:auto;display:block;background:${isCrisis ? "#111827" : "#f8fafc"};">
            <path d="M 435 415 Q 515 365 620 392 Q 690 432 668 502 Q 618 554 510 532 Q 418 505 435 415 Z" fill="${isCrisis ? "#0b2540" : "#bae6fd"}" stroke="#38bdf8" stroke-width="3"/>
            <text x="558" y="498" text-anchor="middle" fill="${isCrisis ? "#7dd3fc" : "#0369a1"}" font-size="16" font-weight="bold">明 月 湖</text>
            ${edgesSvg}${specialSvg}${nodesSvg}
          </svg>
        </div>
      </div>
    `;
  }

  function bindChromePageEvents(body, tab) {
    // 1. 千度搜索事件
    const sf = body.querySelector("#site-search-form");
    if (sf) {
      sf.addEventListener("submit", (e) => {
        e.preventDefault();
        openChromeUrl(body.querySelector("#site-search-inp").value, false);
      });
    }
    if (tab.url.startsWith("search://q?k=")) {
      const hits = buildSearchResults(decodeURIComponent(tab.url.slice(13)));
      body.querySelectorAll("[data-sr-act]").forEach((b) => {
        b.addEventListener("click", () => {
          const h = hits[parseInt(b.getAttribute("data-sr-act"), 10)];
          if (h && h.run) h.run();
        });
      });
    }

    // 2. 教务门户事件
    body.querySelectorAll("[data-pt-sub]").forEach((b) => {
      b.addEventListener("click", () => { tab.sub = b.getAttribute("data-pt-sub"); renderChrome(body); });
    });
    const ptPdf = body.querySelector("#pt-open-pdf");
    if (ptPdf) ptPdf.addEventListener("click", () => openPdf("leave_notice", 0));

    // 3. 明月畔论坛 & 加密私信事件
    body.querySelectorAll("[data-bbs-tab]").forEach((b) => {
      b.addEventListener("click", () => {
        const nextTab = b.getAttribute("data-bbs-tab");
        tab.bbsTab = nextTab;
        tab.bbsThreadId = null;
        if (nextTab === "posts" && tab.bbsBoard === "历史归档") tab.bbsBoard = "全部";
        renderChrome(body);
      });
    });
    body.querySelectorAll("[data-bbs-jump-arch]").forEach((b) => {
      b.addEventListener("click", () => {
        tab.bbsTab = "posts";
        tab.bbsThreadId = null;
        tab.bbsBoard = "历史归档";
        renderChrome(body);
      });
    });
    const bsf = body.querySelector("#bbs-search-form");
    if (bsf) {
      bsf.addEventListener("submit", (e) => {
        e.preventDefault();
        tab.bbsQuery = body.querySelector("#bbs-search-inp").value.trim();
        tab.bbsTab = "posts";
        tab.bbsThreadId = null;
        renderChrome(body);
      });
    }
    const bsc = body.querySelector("#bbs-search-clear");
    if (bsc) {
      bsc.addEventListener("click", () => {
        tab.bbsQuery = "";
        renderChrome(body);
      });
    }
    body.querySelectorAll("[data-bbs-board]").forEach((b) => {
      b.addEventListener("click", () => { tab.bbsBoard = b.getAttribute("data-bbs-board"); renderChrome(body); });
    });
    body.querySelectorAll("[data-bbs-tid]").forEach((r) => {
      r.addEventListener("click", () => {
        const tid = r.getAttribute("data-bbs-tid");
        tab.bbsTab = "posts";
        tab.bbsThreadId = tid;
        if (tid === "t_1999_floppy" || tid === "t_xiaoman_search") markSeen("linZhiyuan");
        if (tid === "t_1989_village") markSeen("seen1989");
        renderChrome(body);
      });
    });
    const bBack = body.querySelector("#bbs-back-list");
    if (bBack) bBack.addEventListener("click", () => { tab.bbsThreadId = null; renderChrome(body); });
    body.querySelectorAll("[data-dm-id]").forEach((d) => {
      d.addEventListener("click", () => { tab.bbsDmId = d.getAttribute("data-dm-id"); renderChrome(body); });
    });
    body.querySelectorAll("[data-dm-pdf]").forEach((b) => {
      b.addEventListener("click", () => openPdf(b.getAttribute("data-dm-pdf"), 0));
    });
    const dmf = body.querySelector("#dm-q-form");
    if (dmf) {
      dmf.addEventListener("submit", (e) => {
        e.preventDefault();
        const dm = MYS.BBS_DMS.find((x) => x.id === "dm_990417");
        const qObj = dm.questions[S.dmQuestionStep];
        const ans = body.querySelector("#dm-q-inp").value.trim().toLowerCase();
        if (qObj.answers.some((a) => ans === a.toLowerCase())) {
          AUD.playNotify();
          S.dmQuestionStep++;
          if (S.dmQuestionStep >= dm.questions.length) {
            S.dm990417Unlocked = true;
            if (!S.discoveredPdfs.includes("lin_letter")) S.discoveredPdfs.push("lin_letter");
            showToast("明月畔私信", "加密会话已解开！", "已收到1999远行者留下的《致小满与后来者》完整PDF。", "info");
          }
          saveState();
          renderChrome(body);
        } else {
          AUD.playError();
          body.querySelector("#dm-q-err").textContent = "验证未通过，答案不匹配。";
        }
      });
    }

    // 4. 学生邮箱事件
    body.querySelectorAll("[data-mail-id]").forEach((el) => {
      el.addEventListener("click", () => {
        const mid = el.getAttribute("data-mail-id");
        tab.mailId = mid;
        if (mid === "m_leave" || mid === "m_draft_eerie") markSeen("recycleLog");
        renderChrome(body);
      });
    });

    // 5. 图书馆事件
    body.querySelectorAll("[data-lib-tab]").forEach((b) => {
      b.addEventListener("click", () => { tab.libTab = b.getAttribute("data-lib-tab"); renderChrome(body); });
    });
    const lcf = body.querySelector("#lib-cat-form");
    if (lcf) {
      lcf.addEventListener("submit", (e) => {
        e.preventDefault();
        tab.libQuery = body.querySelector("#lib-cat-inp").value;
        renderChrome(body);
      });
    }
    const lcc = body.querySelector("#lib-cat-clear");
    if (lcc) {
      lcc.addEventListener("click", () => {
        tab.libQuery = "";
        renderChrome(body);
      });
    }
    body.querySelectorAll("[data-lib-seat]").forEach((b) => {
      b.addEventListener("click", () => {
        const sid = parseInt(b.getAttribute("data-lib-seat"), 10);
        const det = body.querySelector("#lib-seat-detail");
        if (!det) return;
        if (sid === 30) {
          markSeen("libSeat30");
          markSeen("linZhiyuan");
          det.innerHTML = `<b style="color:#991b1b;">4F-临湖30号座（异常超期占用）</b><br/>签到人：<b>林致远（工号990417）</b> ｜ 首次签到：<b>1999-11-20 02:14:00</b> ｜ 连续在座：<b>9,870天（未签退）</b><br/>刷卡入馆通道：<b style="color:#b91c1c;">四楼东侧封闭临湖窗</b> ｜ 终端缓存：<code>DATUM (558,456) // 192.168.14.302:1999</code>`;
        } else if (sid === 36) {
          det.innerHTML = `<b>我的预约：4F-临湖36号座（陈屿20240402）</b><br/>状态：夜间锁座保护生效中，06:30前不可释放。${S.libEncroach >= 2 ? '<span style="color:#b91c1c;"> 注意：您周围的空座正在陆续翻红被未知终端签到占用。</span>' : ""}`;
        } else {
          det.innerHTML = `4F-临湖${String(sid).padStart(2, "0")}号座：${b.classList.contains("occ") ? "已被未知校内终端签到占用（通道：四楼东侧封闭临湖窗）。" : "当前空闲。"}`;
        }
      });
    });

    // 6. 1999旧内网事件
    body.querySelectorAll("[data-open-pdf99]").forEach((b) => {
      b.addEventListener("click", () => openPdf(b.getAttribute("data-open-pdf99"), 0));
    });
    const wf = body.querySelector("#w99-login-form");
    if (wf) {
      wf.addEventListener("submit", (e) => {
        e.preventDefault();
        const u = body.querySelector("#w99-u").value.trim();
        const p = body.querySelector("#w99-p").value.trim().replace(/:/g, "");
        if (u === "990417" && p === "001408") {
          S.archiveLoggedIn = true;
          AUD.playNotify();
          saveState();
          renderChrome(body);
        } else {
          AUD.playError();
          body.querySelector("#w99-err").textContent = "身份校验失败，工号或密码错误。";
        }
      });
    }
    const ws = body.querySelector("#w99-search-form");
    if (ws) {
      ws.addEventListener("submit", (e) => {
        e.preventDefault();
        const rawQ = body.querySelector("#w99-q").value.trim();
        const q = rawQ.toLowerCase();
        if (!q) {
          S.w99SearchOk = false;
          S.w99SearchMsg = "请输入检索关键词后再点击调档。";
          renderChrome(body);
          return;
        }

        // 1. 先检查四大主控封存案卷
        let coreId = null;
        if (q.includes("1989") || q.includes("岳溪") || q.includes("清淤") || q.includes("测绘") || q.includes("dhit-survey")) {
          coreId = "survey1989";
          if (!S.unlockedArchives.includes("survey1989")) S.unlockedArchives.push("survey1989");
        } else if (q.includes("第9") || q.includes("第九") || q.includes("9泳") || q.includes("泳") || q.includes("558") || q.includes("岳-09") || q.includes("pool-1999")) {
          coreId = "pool09";
          if (!S.unlockedArchives.includes("pool09")) S.unlockedArchives.push("pool09");
        } else if (q.includes("112") || q.includes("115") || q.includes("118") || q.includes("溺水") || q.includes("陈明") || q.includes("校医院") || q.includes("med-1999")) {
          coreId = "med112";
        } else if (q.includes("发布会") || q.includes("1119") || q.includes("launch-1999")) {
          coreId = "pub1999";
        }

        // 2. 同时检索10份可扩展校内异常备查残卷
        const matchedBonus = (MYS.BONUS_ARCHIVES_1999 || []).filter((b) =>
          b.keywords.some((k) => {
            const kl = k.toLowerCase();
            return q.includes(kl) || (q.length >= 2 && kl.includes(q));
          }) ||
          b.code.toLowerCase().includes(q) ||
          (q.length >= 2 && b.title.toLowerCase().includes(q))
        );
        if (!Array.isArray(S.unlockedBonusArchives)) S.unlockedBonusArchives = [];
        matchedBonus.forEach((b) => {
          if (!S.unlockedBonusArchives.includes(b.id)) S.unlockedBonusArchives.push(b.id);
        });

        if (coreId) {
          const coreMeta = MYS.ARCHIVES_1999.find((a) => a.id === coreId);
          S.w99SearchOk = true;
          S.w99SearchMsg = `已检出主控封存案卷：${coreMeta ? coreMeta.code : coreId}${matchedBonus.length > 0 ? `（并同步收录${matchedBonus.length}份关联备查残卷至下方列表）` : ""}`;
          AUD.playNotify();
          openPdf(coreId, 0);
        } else if (matchedBonus.length > 0) {
          S.w99SearchOk = true;
          S.w99SearchMsg = `已从备查残卷库检出 ${matchedBonus.length} 份记录（已收录至下方残卷列表）：${matchedBonus.map((b) => b.code).join("、")}`;
          AUD.playNotify();
          openPdf(matchedBonus[0].id, 0);
        } else {
          AUD.playError();
          S.w99SearchOk = false;
          S.w99SearchMsg = `封存库未检出与「${rawQ}」匹配的档案记录，可尝试更换校内地点、年份或编号。`;
          renderChrome(body);
        }
      });
    }

    // 7. CampusNav地图事件
    const ms = body.querySelector("#map-s"), me = body.querySelector("#map-e");
    if (ms && me) {
      ms.value = S.mapStart; me.value = S.mapEnd;
      ms.onchange = () => { S.mapStart = ms.value; renderChrome(body); };
      me.onchange = () => { S.mapEnd = me.value; renderChrome(body); };
    }
    const bl = body.querySelector("#btn-map-lock");
    if (bl) bl.onclick = () => { S.mapMode = S.mapMode === "lock" ? "normal" : "lock"; S.lockedAnchors = []; renderChrome(body); };
    const bbe1 = body.querySelector("#btn-map-be1");
    if (bbe1) bbe1.onclick = () => triggerEnding("BE1");
    const bput = body.querySelector("#btn-map-putty");
    if (bput) bput.onclick = () => openWindow("putty");

    body.querySelectorAll("[data-map-nid]").forEach((g) => {
      g.addEventListener("click", () => {
        const nid = g.getAttribute("data-map-nid");
        if (nid === "n17") { triggerEnding("BE1"); return; }
        if (S.act >= 4 && S.mapMode === "lock" && !S.ringLocked) {
          const exp = ANCHOR_ORDER[S.lockedAnchors.length];
          if (nid === exp) {
            S.lockedAnchors.push(nid);
            AUD.playClick();
            if (S.lockedAnchors.length === ANCHOR_ORDER.length) {
              S.ringLocked = true;
              S.act = 5;
              S.clock = "02:58";
              AUD.playNotify();
              updateActVisuals();
              showToast("CampusNav拓扑锁闭", "16节点环湖闭环已锁死！", "现在请打开桌面【PuTTY 302】接入教学楼2 · 302机房14号终端！", "info", () => openWindow("putty"));
            }
            saveState();
            renderChrome(body);
          } else {
            AUD.playError();
            S.lockedAnchors = [];
            renderChrome(body);
            const mm = body.querySelector("#map-msg");
            if (mm) mm.textContent = "锚点承压校验失败，闭环已重置。";
          }
        }
      });
    });
  }

  // --------------------------------------------------------------------------
  // 应用4：Windows记事本(Notepad)
  // --------------------------------------------------------------------------
  function renderNotepad(body) {
    const titleEl = document.getElementById("win-title-notepad");
    if (titleEl) titleEl.textContent = S.noteFileTitle + " — 记事本";
    body.innerHTML = `
      <div class="note-shell">
        <div class="note-menu">
          <span>${S.noteEditable ? "可自由编辑（自动保存至本地）" : "只读模式 · " + escapeHtml(S.noteFileTitle)}</span>
          ${!S.noteEditable ? `<button class="btn-secondary" id="note-to-draft" style="padding:2px 8px;font-size:11.5px;" type="button">切回我的调查草稿</button>` : ""}
        </div>
        <textarea class="note-area" id="note-textarea" ${S.noteEditable ? "" : "readonly"}>${escapeHtml(S.noteEditable ? S.noteDraft : S.noteReadContent)}</textarea>
      </div>
    `;
    const ta = body.querySelector("#note-textarea");
    if (S.noteEditable) {
      ta.addEventListener("input", () => { S.noteDraft = ta.value; saveState(); });
    }
    const bDraft = body.querySelector("#note-to-draft");
    if (bDraft) bDraft.addEventListener("click", () => openNotepadFile("我的调查草稿.txt", S.noteDraft, true));
  }

  // --------------------------------------------------------------------------
  // 应用5：多页Foxit/Adobe风格PDF阅读器（含底片反白 + 胸片曝光滑块！）
  // --------------------------------------------------------------------------
  function renderPdfViewer(body) {
    const doc = MYS.PDF_DOCS[S.pdfCurrentId] || MYS.PDF_DOCS.leave_notice;
    const total = doc.pages.length;
    const pIdx = Math.max(0, Math.min(total - 1, S.pdfPage));
    S.pdfPage = pIdx;
    const page = doc.pages[pIdx];

    // 如果翻到林致远绝笔第5页，标记已读并平滑启动Act 4异常反噬！
    if (doc.id === "lin_letter" && pIdx >= total - 1 && !S.readLinLetter) {
      S.readLinLetter = true;
      saveState();
      setTimeout(() => triggerAct4Crisis(), 1400);
    }

    const docOpts = S.discoveredPdfs.map((id) => {
      const d = MYS.PDF_DOCS[id];
      return d ? `<option value="${id}" ${id === doc.id ? "selected" : ""}>${escapeHtml(d.title)}</option>` : "";
    }).join("");

    // 替换正文里的 [data-photo-slot]
    let pageBody = page.body.replace(/<div data-photo-slot="([^"]+)"><\/div>/g, (_, sid) => renderPhotoSlot(sid));

    body.innerHTML = `
      <div class="pdf-shell">
        <div class="pdf-toolbar">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <select id="pdf-doc-sel" style="background:#202326;color:#f1f5f9;border:1px solid #525659;padding:3px 6px;border-radius:3px;font-size:12px;max-width:220px;">${docOpts}</select>
            <button class="pdf-tool-btn" id="pdf-prev" ${pIdx <= 0 ? "disabled" : ""}>◀ 上一页</button>
            <span style="font-family:var(--font-mono);">${pIdx + 1} / ${total}</span>
            <button class="pdf-tool-btn" id="pdf-next" ${pIdx >= total - 1 ? "disabled" : ""}>下一页 ▶</button>
          </div>
          <button class="pdf-tool-btn ${S.pdfNegative ? "active" : ""}" id="pdf-neg-btn" type="button">
            ${S.pdfNegative ? "☑ 反色 / 底片模式：开" : "☐ 反色 / 底片模式"}
          </button>
        </div>
        <div class="pdf-viewport">
          <div class="pdf-sheet ${S.pdfNegative ? "neg-on" : ""}">
            <div>
              <div class="pdf-runhead"><span>${escapeHtml(page.head)}</span><span>${escapeHtml(doc.code)}</span></div>
              ${pageBody}
            </div>
            <div class="pdf-runfoot">
              <span>${escapeHtml(doc.title)}</span>
              <span>第${pIdx + 1}页 / 共${total}页</span>
            </div>
          </div>
        </div>
      </div>
    `;

    // #112 103室50Hz水声录音按钮
    const vBox = body.querySelector("#pdf-voice-112-box");
    if (vBox) {
      vBox.innerHTML = `<button class="btn-primary" id="btn-pdf-v112" type="button">▶ 播放1999-12-03 103观察室50Hz录音残段</button>`;
      vBox.querySelector("#btn-pdf-v112").addEventListener("click", () => AUD.playWaterVoice(4.0));
    }

    // 回滚篡改（Gaslighting）：阅读#112第2页4秒后，官方声明悄然变脸
    const gl = body.querySelector("#gaslight-med-slot");
    if (gl) {
      const txt = `<b style="color:#b91c1c;">【402室的陈屿，别往下翻了】</b>你刚才明明以为这段写的是“校方官方结案口径”对不对？听见门外走廊的声音了吗？`;
      if (S.medGaslit) gl.innerHTML = txt;
      else {
        setTimeout(() => {
          const cur = document.querySelector("#gaslight-med-slot");
          if (cur) { S.medGaslit = true; cur.innerHTML = txt; }
        }, 4200);
      }
    }

    body.querySelector("#pdf-doc-sel").addEventListener("change", (e) => openPdf(e.target.value, 0));
    body.querySelector("#pdf-prev").addEventListener("click", () => { S.pdfPage = Math.max(0, S.pdfPage - 1); renderPdfViewer(body); });
    body.querySelector("#pdf-next").addEventListener("click", () => { S.pdfPage = Math.min(total - 1, S.pdfPage + 1); renderPdfViewer(body); });
    body.querySelector("#pdf-neg-btn").addEventListener("click", () => { S.pdfNegative = !S.pdfNegative; renderPdfViewer(body); });
  }

  // --------------------------------------------------------------------------
  // 应用6：DH-NVR东海安防监控客户端（含CH03突脸高能吓人机制！！）
  // --------------------------------------------------------------------------
  function renderNvrClient(body) {
    if (!S.nvrLoggedIn) {
      body.innerHTML = `
        <div class="nvr-shell">
          <div class="nvr-login">
            <div class="nvr-login-box">
              <div style="font-size:15px;font-weight:700;color:#60a5fa;margin-bottom:4px;">DH-NVR v4.2东海理工安防监控客户端</div>
              <div style="font-size:11.5px;color:#94a3b8;margin-bottom:14px;">仅限校保卫处异常巡检科值班员授权登录</div>
              <form id="nvr-login-form" style="display:flex;flex-direction:column;gap:10px;">
                <label style="font-size:12px;">值班账号：<input id="nvr-u" type="text" placeholder="保卫处值班账号" style="width:100%;margin-top:4px;padding:7px 9px;background:#0a0f14;border:1px solid #334155;color:#f1f5f9;border-radius:4px;" /></label>
                <label style="font-size:12px;">应急口令：<input id="nvr-p" type="password" placeholder="6位数字口令" style="width:100%;margin-top:4px;padding:7px 9px;background:#0a0f14;border:1px solid #334155;color:#f1f5f9;border-radius:4px;" /></label>
                <button class="btn-primary" type="submit" style="margin-top:4px;">连接校内NVR监控矩阵</button>
              </form>
              <div id="nvr-err" style="font-size:12px;color:#fca5a5;margin-top:10px;line-height:1.5;"></div>
            </div>
          </div>
        </div>
      `;
      body.querySelector("#nvr-login-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const u = body.querySelector("#nvr-u").value.trim().toLowerCase();
        const p = body.querySelector("#nvr-p").value.trim();
        if (u === "zmd1989" && p === "558456") {
          S.nvrLoggedIn = true;
          S.nvrChannel = "CH01";
          AUD.playStatic();
          saveState();
          renderNvrClient(body);
        } else {
          AUD.playError();
          body.querySelector("#nvr-err").textContent = "认证失败：账号或口令错误。";
        }
      });
      return;
    }

    const ch = S.nvrChannel;
    const isFig = ch === "CH03" && S.nvrScarePhase === "figure";
    const isFace = ch === "CH03" && S.nvrScarePhase === "face";
    const viewerWarn = isFace || S.nvrScaredOnce;
    let stageInner = "";

    if (ch === "CH03") {
      const slotKey = isFace ? "cctv_ch03_face" : isFig ? "cctv_ch03_figure" : "cctv_ch03_empty";
      const info = LIFE.PHOTO_SLOTS[slotKey];
      const brightStyle = isFace ? "" : `filter:brightness(${S.nvrExposure / 100});`;
      stageInner = `
        <div class="nvr-face-frame ${isFace ? "nvr-scare-active" : ""}">
          <img src="${info.file}" alt="${escapeHtml(info.title)}" style="${brightStyle}"
            onload="this.style.display='block';this.nextElementSibling.style.display='none';"
            onerror="this.style.display='none';this.nextElementSibling.style.display='block';" />
          <div class="nvr-face-placeholder">
            <div style="color:#ef4444;font-size:12px;letter-spacing:3px;margin-bottom:8px;">[ ALERT · IR FEED ]</div>
            <div style="font-size:18px;font-weight:700;color:#ffffff;">${escapeHtml(info.title)}</div>
          </div>
        </div>
      `;
    } else if (ch === "CH01") {
      stageInner = `
        <div style="text-align:center;padding:24px;max-width:540px;">
          <div style="color:#64748b;font-size:12px;margin-bottom:10px;">[LIVE FEED · 红外低照度]</div>
          <div style="font-size:15px;color:#e2e8f0;margin-bottom:8px;">CH01宿舍1-4号楼一楼门禁大厅</div>
          <div style="font-size:12.5px;color:#94a3b8;line-height:1.8;">大厅空无一人，玻璃大门反锁完好。<br/>门禁叠加日志：<span style="color:#fca5a5;">02:13:47卡号20240402（陈屿）连续刷卡入楼第2次</span>。<br/>画面地面自大门向楼梯间方向留有一串湿漉漉的赤脚印，在四楼拐角处消失。</div>
        </div>
      `;
    } else if (ch === "CH02") {
      stageInner = `
        <div style="text-align:center;padding:24px;max-width:540px;">
          <div style="font-size:15px;color:#e2e8f0;margin-bottom:8px;">CH02宿舍东侧连廊（135m · 仅步行通道）</div>
          <div style="font-size:12.5px;color:#94a3b8;line-height:1.8;">浓重白雾笼罩通道，环境温控传感器报警：<b style="color:#7dd3fc;">4.1℃/相对湿度98%</b>。<br/>${S.nvrExposure >= 150 ? '<span style="color:#86efac;">[曝光增益显影]1989规程记录：四条仅步行虚线窄路严禁纳入16节点锁闭路径。</span>' : '<span style="color:#475569;">[画面照度极低，细节模糊]</span>'}</div>
        </div>
      `;
    } else {
      stageInner = `
        <div style="text-align:center;padding:24px;max-width:540px;">
          <div style="font-size:15px;color:#e2e8f0;margin-bottom:8px;">CH04行政楼1F-02自助打印区</div>
          <div style="font-size:12.5px;color:#94a3b8;line-height:1.8;">大厅彻底漆黑无值守人员。唯独02号自助机屏幕惨白亮起，出纸口悬着一张盖有红章的《陈屿离校/学籍注销证明》。<br/>打印来源IP：<b style="color:#fca5a5;">192.168.14.302 (0.00V)</b></div>
        </div>
      `;
    }

    body.innerHTML = `
      <div class="nvr-shell">
        <div class="nvr-top">
          <span>● REC  DHIT-SEC-${ch}  //  ${ch === "CH03" ? "宿舍1-4号楼四楼走廊(402门外)" : ch === "CH01" ? "宿舍1一楼大厅" : ch === "CH02" ? "寝室连廊(仅步行)" : "行政楼1F自助打印"}</span>
          <span style="color:#94a3b8;">值班员：zmd1989</span>
        </div>
        <div class="nvr-stage">
          ${ch === "CH03" ? "" : `<div class="nvr-osd-tl">${ch} · 2026-03-12 ${S.clock}:18</div>`}
          <div class="nvr-osd-tr ${viewerWarn ? "alert" : ""}">当前观看设备：${viewerWarn ? "2台（本机/402室门内）" : "1台（本机）"}</div>
          ${stageInner}
          ${ch === "CH03" && !isFace ? "" : `<div class="nvr-osd-bl">${isFace ? "⚠️ 红外活体告警：距离0.08m / 34.2℃（402门外）" : "STATUS: ONLINE // IR_LED: ON"}</div>`}
          <div class="nvr-scanlines"></div>
        </div>
        <div class="nvr-controls">
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${["CH01", "CH02", "CH03", "CH04"].map((c) => `
              <button class="nvr-ch-btn ${ch === c ? "active" : ""} ${c === "CH03" ? "danger" : ""}" data-nvr-ch="${c}" type="button">${c}${c === "CH03" ? "(402门外)" : ""}</button>
            `).join("")}
          </div>
          <label style="display:flex;align-items:center;gap:6px;color:#94a3b8;">
            曝光增益：<input id="nvr-exp" type="range" min="90" max="200" value="${S.nvrExposure}" />
            <span>${S.nvrExposure}%</span>
          </label>
        </div>
      </div>
    `;

    body.querySelectorAll("[data-nvr-ch]").forEach((b) => {
      b.addEventListener("click", () => {
        const nextCh = b.getAttribute("data-nvr-ch");
        cctvTimers.forEach((t) => clearTimeout(t));
        cctvTimers = [];
        S.nvrChannel = nextCh;
        AUD.playStatic();
        if (nextCh === "CH03") {
          if (!S.nvrScaredOnce) {
            // 仅首次打开CH03播放三段式突脸：0.0s空走廊湿脚印 -> 1.15s走廊中央苍白长发人影 -> 2.35s骤然贴脸轰鸣
            S.nvrScarePhase = "empty";
            renderNvrClient(body);
            const t1 = setTimeout(() => {
              if (S.windows.nvr.open && S.nvrChannel === "CH03") {
                S.nvrScarePhase = "figure";
                AUD.playStatic();
                renderNvrClient(document.getElementById("win-body-nvr"));
              }
            }, 1150);
            const t2 = setTimeout(() => {
              if (S.windows.nvr.open && S.nvrChannel === "CH03") {
                S.nvrScarePhase = "face";
                S.nvrScaredOnce = true;
                AUD.playCctvScare();
                saveState();
                renderNvrClient(document.getElementById("win-body-nvr"));
                if (S.windows.wechat.open) renderWindowContent("wechat");
              }
            }, 2350);
            cctvTimers.push(t1, t2);
          } else {
            // 首次惊吓已播放过：后续再打开CH03仅稳定显示第一张带湿脚印的走廊监控，不再重播鬼脸
            S.nvrScarePhase = "empty";
            renderNvrClient(body);
          }
        } else {
          S.nvrScarePhase = "idle";
          renderNvrClient(body);
        }
      });
    });

    const exp = body.querySelector("#nvr-exp");
    if (exp) exp.addEventListener("input", () => { S.nvrExposure = parseInt(exp.value, 10); renderNvrClient(body); });
  }

  // --------------------------------------------------------------------------
  // 应用7：PuTTY · 教学楼2 · 302机房14号终端（真假林致远心智决战！）
  // --------------------------------------------------------------------------
  function renderPutty(body) {
    if (!S.puttyConnected) {
      body.innerHTML = `
        <div class="nvr-shell" style="background:#0c1117;">
          <div class="nvr-login">
            <div class="nvr-login-box">
              <div style="font-size:15px;font-weight:700;color:#4ade80;margin-bottom:4px;">PuTTY SSH / Telnet — 校内机房终端</div>
              <div style="font-size:11.5px;color:#94a3b8;margin-bottom:14px;">目标：教学楼2 · 302机房14号机（0.00V断电自亮）</div>
              <form id="putty-conn-form" style="display:flex;flex-direction:column;gap:10px;">
                <label style="font-size:12px;">目标主机IP：<input id="putty-host" type="text" value="192.168.14.302" style="width:100%;margin-top:4px;padding:7px 9px;background:#05080c;border:1px solid #334155;color:#86efac;border-radius:4px;" /></label>
                <label style="font-size:12px;">端口：<input id="putty-port" type="text" value="302" style="width:100%;margin-top:4px;padding:7px 9px;background:#05080c;border:1px solid #334155;color:#86efac;border-radius:4px;" /></label>
                <button class="btn-primary" type="submit">建立远程终端会话</button>
              </form>
              <div id="putty-err" style="font-size:12px;color:#fca5a5;margin-top:10px;line-height:1.6;">
                ${S.ringLocked ? "检测到环湖16节点拓扑已锁闭，允许建立会话。" : "目标端口当前处于环湖拓扑保护锁闭状态。"}
              </div>
            </div>
          </div>
        </div>
      `;
      body.querySelector("#putty-conn-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const host = body.querySelector("#putty-host").value.trim();
        if (!S.ringLocked) {
          AUD.playError();
          body.querySelector("#putty-err").textContent = "CONNECTION REFUSED：环湖16节点拓扑尚未锁闭，拒绝建立远程会话。";
          return;
        }
        if (host !== "192.168.14.302") {
          AUD.playError();
          body.querySelector("#putty-err").textContent = "HOST UNREACHABLE：找不到目标主机。";
          return;
        }
        S.puttyConnected = true;
        AUD.playHorrorSting();
        saveState();
        renderPutty(body);
      });
      return;
    }

    const nags = [
      "陈屿同学别怕，我是信息中心的林致远（990417）。我都替你查好了，点下面这个蓝色按钮立刻就能撤回你的离校证明——然后把402寝室门打开透透气，顺着红线去明月湖边吹吹风，一切就结束了。",
      "你为什么点拒绝？我真是林致远啊！别再去看什么底层扇区命令行了，外面才4.1度，快点蓝色按钮，我马上帮你把学籍恢复正常，顺便开门让周凯进来。",
      "别固执了陈屿。小满？哦对，我妹妹也盼着你早点点这个蓝色按钮呢——快点下去，跟我一起去湖心吧。"
    ];
    const nagTxt = nags[Math.min(nags.length - 1, S.mirrorNag)];

    body.innerHTML = `
      <div class="term-shell">
        <div style="display:flex;justify-content:space-between;font-size:11.5px;color:#86efac;border-bottom:1px solid #14532d;padding-bottom:6px;margin-bottom:8px;flex-wrap:wrap;gap:6px;">
          <span>HOST: 192.168.14.302 [CRT-14]</span>
          <span>PWR: <b style="color:#f87171;">0.00V</b></span>
          <span>ARCHIVES: <b>${S.readArchives.length}/4</b></span>
          <span>LETTER: <b>${S.readLinLetter ? "YES" : "NO"}</b></span>
        </div>
        <div class="term-log" id="term-log">${S.terminalLogs.map((l) => `<div class="${l.cls}">${escapeHtml(l.text)}</div>`).join("")}</div>
        <div style="margin-bottom:8px;">
          <button id="btn-sector" class="w99-btn" type="button">读取底层扇区0x990417</button>
        </div>
        ${S.sectorOpened ? `
          <div style="background:#081c24;border:1px solid #38bdf8;color:#bae6fd;padding:9px 11px;font-size:12px;line-height:1.7;margin-bottom:8px;">
            <div><b>// SECTOR 0x990417 — LIN ZHIYUAN 1999-11-20</b></div>
            <div>// 别点下方那个蓝色的“恢复学籍”按钮。真正的我绝不会叫你开门或去湖边。</div>
            <div style="color:#fde047;">&gt; verify 16 --lock 0630</div>
            <div style="color:#86efac;">&gt; verify 16 --lock 0630 --key &lt;密钥&gt; --report</div>
          </div>
        ` : ""}
        <div class="mirror-wiz" style="margin-left:${(S.mirrorNag % 2) * 14}px;">
          <div class="mirror-wiz-bar">
            <span>🛡️ 教务学籍异常一键修复向导（操作员：林致远990417）</span>
            <button id="wiz-x" class="w99-btn" style="padding:0 6px;font-weight:bold;" type="button">×</button>
          </div>
          <div class="mirror-wiz-body">
            <p style="margin:0 0 10px;">${escapeHtml(nagTxt)}</p>
            <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
              <button id="wiz-be2" class="mirror-blue-btn" type="button">✓ 立即一键恢复正常学籍（推荐）</button>
              <button id="wiz-no" class="w99-btn" type="button">拒绝</button>
            </div>
            <div style="margin-top:6px;font-size:10.5px;color:#64748b;font-family:var(--font-mono);">PROC: MAP_EDIT_MODE // QUEUE_PENDING</div>
          </div>
        </div>
        <form id="term-form" class="term-cli" autocomplete="off">
          <span>CRT14:\&gt;</span>
          <input id="term-inp" type="text" placeholder="输入终端命令..." />
          <button class="w99-btn" type="submit">执行</button>
        </form>
      </div>
    `;

    const tl = body.querySelector("#term-log");
    if (tl) tl.scrollTop = tl.scrollHeight;
    body.querySelector("#btn-sector").onclick = () => { S.sectorOpened = true; AUD.playClick(); renderPutty(body); };
    body.querySelector("#wiz-be2").onclick = () => triggerEnding("BE2");
    const refuse = () => { S.mirrorNag++; AUD.playError(); renderPutty(body); };
    body.querySelector("#wiz-x").onclick = refuse;
    body.querySelector("#wiz-no").onclick = refuse;

    body.querySelector("#term-form").onsubmit = (e) => {
      e.preventDefault();
      const raw = body.querySelector("#term-inp").value.trim();
      if (!raw) return;
      const cmd = raw.toLowerCase().replace(/\s+/g, " ");
      S.terminalLogs.push({ cls: "", text: `CRT14:\\> ${raw}` });
      if (cmd === "help") {
        S.terminalLogs.push({ cls: "term-cyan", text: "COMMANDS: status | sector 0x990417 | verify 16 --lock 0630 [--key <KEY> --report]" });
      } else if (cmd === "status") {
        S.terminalLogs.push({ cls: "term-warn", text: `RING_LOCKED=${S.ringLocked} | ARCHIVES=${S.readArchives.length}/4 | LETTER=${S.readLinLetter}` });
      } else if (cmd.includes("sector") || cmd.includes("0x990417")) {
        S.sectorOpened = true;
        S.terminalLogs.push({ cls: "term-cyan", text: "SECTOR 0x990417 DECRYPTED." });
      } else if (cmd.includes("verify") && cmd.includes("16") && cmd.includes("0630")) {
        if (cmd.includes("report")) {
          if (!cmd.includes("k417")) {
            AUD.playError();
            S.terminalLogs.push({ cls: "term-err", text: "ERR_KEY_INVALID: 缺少或错误的加密上报密钥（--key）。" });
          } else if (S.readArchives.length < 4 || !S.readLinLetter) {
            AUD.playError();
            S.terminalLogs.push({ cls: "term-err", text: `EVIDENCE INCOMPLETE (${S.readArchives.length}/4)：归档核验材料尚不完整，无法加密上报。` });
          } else {
            triggerEnding("TE");
            return;
          }
        } else {
          triggerEnding("NE");
          return;
        }
      } else {
        AUD.playError();
        S.terminalLogs.push({ cls: "term-err", text: "UNKNOWN COMMAND. 输入help查看可用命令。" });
      }
      saveState();
      renderPutty(body);
    };
  }

  // --------------------------------------------------------------------------
  // 五大结局演出（含林致远&林小满催泪尾声 + 妈妈06:35早晨微信 + zms0717.top联动！）
  // --------------------------------------------------------------------------
  function triggerEnding(id) {
    saveEnding(id);
    AUD.setAmbientHum(0);
    AUD.stopCallRing();
    const ov = document.getElementById("ending-overlay");
    ov.classList.remove("hidden");

    const isLightEnd = id === "BE2" || id === "NE";
    const creatorBox = `
      <div style="margin-top:20px;padding:12px 16px;border-radius:6px;border:1px solid ${isLightEnd ? "#cbd5e1" : "rgba(148,163,184,0.28)"};background:${isLightEnd ? "#f8fafc" : "rgba(15,23,42,0.72)"};color:${isLightEnd ? "#334155" : "#cbd5e1"};font-family:var(--font-ui);font-size:12.5px;line-height:1.8;text-align:center;">
        <div style="font-weight:700;color:${isLightEnd ? "#0f172a" : "#e2e8f0"};margin-bottom:4px;">感谢游玩《东海理工学院异常档案 · 第十七号坐标系》</div>
        <div style="display:flex;justify-content:center;flex-wrap:wrap;gap:6px 18px;">
          <span>哔哩哔哩：<b style="color:${isLightEnd ? "#0369a1" : "#7dd3fc"};">镇魔司东海署异常档案</b></span>
          <span>小红书：<b style="color:${isLightEnd ? "#be123c" : "#fda4af"};">东海校园信息中心</b></span>
        </div>
      </div>
    `;

    const btns = `
      <div style="margin-top:22px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
        ${localStorage.getItem(SNAP_KEY) ? `<button id="e-snap" class="btn-primary" type="button">↺ 回溯至02:51快照（探索其他结局）</button>` : ""}
        <button id="e-desk" class="btn-secondary" type="button">返回桌面（保留已解锁结局）</button>
      </div>
      ${creatorBox}
    `;

    if (id === "BE1") {
      AUD.playHorrorSting();
      ov.style.background = "radial-gradient(circle, #0a1b2e 0%, #03070d 100%)";
      ov.style.color = "#e2e8f0";
      ov.innerHTML = `
        <div class="ending-stage" style="text-align:center;">
          <div style="color:#93c5fd;font-family:var(--font-mono);font-size:12.5px;letter-spacing:2px;">ENDING · BE 1 // SHORTEST AVAILABLE PATH</div>
          <h2 style="font-size:28px;color:#fff;margin:10px 0;">《最短可用路径》</h2>
          <div style="background:#0d1724;border:1px solid #1e3a5f;padding:22px;border-radius:6px;text-align:left;line-height:1.95;font-size:14.5px;">
            <p>你点击了【前往唯一推荐终点：岳泳馆】。屏幕边缘瞬间凝满冰霜，系统托盘的时间彻底停摆，宿舍温度计跌至<b>4.1℃</b>。</p>
            <p>DH-NVR监控CH04画面里，行政楼1F-02自助打印机缓缓吐出最后一张带红章的纸页——陈屿（20240402）的<b>《离校 / 学籍注销证明》</b>状态跳变为 <b style="color:#f87171;">【已生效】</b>。</p>
            <p style="color:#94a3b8;font-size:13px;">402室门外，那个刚刚贴在CH03镜头前的苍白影子，轻轻拧开了门把手。</p>
          </div>
          ${btns}
        </div>`;
    } else if (id === "BE2") {
      AUD.playError();
      ov.style.background = "#ffffff";
      ov.style.color = "#111827";
      ov.innerHTML = `
        <div class="ending-stage" style="text-align:left;font-family:var(--font-mono);padding:26px;border:1px solid #e5e7eb;background:#fff;">
          <h1 style="font-size:32px;margin:0 0 10px;color:#111;">404 Not Found</h1>
          <hr style="border:none;border-top:1px solid #d1d5db;margin:14px 0;"/>
          <p style="font-size:14px;color:#374151;line-height:1.85;">Requested student node <b>[20240402 · 陈屿 · 宿舍1-402]</b> has been permanently deleted from <code>map.txt</code> via MAP_EDIT_MODE.</p>
          <p style="font-size:13px;color:#6b7280;">Ending · BE 2《节点已移除》——你点击了假冒林致远的蓝色诱饵按钮。真正的林致远早就提醒过你：他绝不会叫你开门，也绝不会叫你去湖边。</p>
          <p style="font-size:12px;color:#991b1b;margin-top:20px;">Last modified by operator: 990417 (MIRROR)</p>
          ${btns}
        </div>`;
    } else if (id === "NE") {
      AUD.playDawnChime();
      ov.style.background = "linear-gradient(180deg, #eff6ff 0%, #dbeafe 100%)";
      ov.style.color = "#1e293b";
      ov.innerHTML = `
        <div class="ending-stage" style="background:#fff;padding:28px;border-radius:8px;border:1px solid #bfdbfe;">
          <div style="color:#1d4ed8;font-family:var(--font-mono);font-size:12.5px;">ENDING · NE // 06:30 VERIFICATION PASSED</div>
          <h2 style="font-size:26px;color:#0f172a;margin:8px 0 14px;">《06:30校验正常》</h2>
          <p style="font-size:14.5px;line-height:1.95;">三声清脆温暖的老式校园广播铃声响彻清晨。电脑右下角时钟稳稳跳至<b>06:30</b>，结霜暗角彻底褪去，桌面上多出来的诡异文件凭空消失。</p>
          <p style="font-size:14.5px;line-height:1.95;">七点整，周凯打着哈欠拎着两袋热腾腾的豆浆包子推门回来，说昨晚在图书馆趴着睡着手机没电了。你长长吐了一口气活过了今夜——但因为没能将全部4份旧档与林致远绝笔（密钥<code>K417</code>）一并上报保卫处，湖底深处似乎依然在等待下一个深夜。</p>
          ${btns}
        </div>`;
    } else if (id === "TE") {
      AUD.playDawnChime();
      ov.style.background = "#09111a";
      ov.style.color = "#e2e8f0";
      const zmsImg = LIFE.PHOTO_SLOTS.zms_logo_blue.file;
      ov.innerHTML = `
        <div class="ending-stage">
          <div class="red-doc">
            <div class="red-doc-h">东海理工学院保卫处异常巡检科 · 紧急回执</div>
            <div style="font-size:12.5px;color:#475569;display:flex;justify-content:space-between;flex-wrap:wrap;margin-bottom:14px;">
              <span>文号：东理保巡密〔2026〕0402号</span>
              <span>核验时间：2026-03-12 06:30:00</span>
            </div>
            <div class="red-doc-p">
              <p><b>陈屿同学（20240402 · 宿舍1-402）：</b></p>
              <p>你经由教学楼2 · 302机房14号终端以密钥<b><code>K417</code></b>加密上报之全部4份1989–1999历史旧档、林致远遗留私信备份及16节点环湖闭环锁死日志，我科已全数签收。</p>
              <p>清晨<b>06:30</b>全校拓扑校验已顺利将异常波动压回<b>16节点稳态</b>。行政楼1F-02离校打印记录已彻底作废销毁，你的学籍与一卡通状态永久保护。<b>请严格保密，切勿外传涉密编号与坐标。</b></p>
              <div style="background:#f5efe1;border-left:3px solid #92400e;padding:12px 15px;margin:14px 0;font-size:14px;color:#451a03;">
                <b>周明德 亲笔附言：</b><br/>
                “孩子，辛苦你熬了一整夜。刚才天亮前，我把1999年那张始终没寄出的K417车票复印件和林致远留下的信，正式打包准备明天周六寄往沈阳三中林小满老师手上。二十七年了，也该让她知道，她哥哥当年不是失约去海南，是替东海理工几万个年轻人，守了一整夜的门。去二食堂吃碗热面，好好睡一觉吧。”
              </div>
              <p style="text-align:right;"><b>核准人：周明德（东海理工保卫处异常巡检科）</b></p>
            </div>
            <div style="margin-top:16px;padding:10px 14px;background:#f0fdf4;border:1px solid #86efac;border-radius:5px;font-family:var(--font-ui);font-size:13px;color:#14532d;">
              <b>💬 微信新消息 · 妈妈（06:35）：</b>“醒了吧儿子？昨晚吓死妈了，平安就好！赶紧下楼买屉热包子吃别饿着，周五晚上回家妈给你炖一锅玉米排骨汤！”
            </div>
            <div class="zms-box">
              <div style="width:42px;height:42px;border-radius:50%;background:#0b3b75;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;overflow:hidden;flex-shrink:0;">
                <img src="${zmsImg}" alt="镇魔司蓝徽" style="width:100%;height:100%;object-fit:cover;" onerror="this.style.display='none';" />
              </div>
              <div style="font-size:12.5px;color:#1e293b;line-height:1.6;">
                <div style="font-weight:700;color:#0b3b75;">[SYSTEM RELAY] 原始数据包已密转外部绝密专班档案站（0717）</div>
                <div>跨站核验口令：<b>K417</b> / <b>20240402</b> / <b>990417</b> ｜ 外部档案站：
                  <a href="https://zms0717.top/" target="_blank" rel="noopener noreferrer" style="color:#1d4ed8;font-weight:700;text-decoration:underline;">https://zms0717.top/</a>
                </div>
              </div>
            </div>
          </div>
          <div style="text-align:center;margin-top:12px;font-size:12.5px;color:#93c5fd;">
            恭喜达成真结局TE《第十六号闭环》！二周目可在Chrome搜索框输入<code>ANCHOR_17</code>解锁终局隐藏结局。
          </div>
          ${btns}
        </div>`;
    } else {
      AUD.playDawnChime();
      ov.style.background = "#050a10";
      ov.style.color = "#e2e8f0";
      ov.innerHTML = `
        <div class="ending-stage" style="text-align:center;font-family:var(--font-mono);">
          <div style="color:#64748b;font-size:12px;letter-spacing:2px;margin-bottom:20px;">DONGHAI MUNICIPAL GEOGRAPHIC DATUM TERMINAL // 06:30:00</div>
          <div style="border:1px solid #1e3a5f;background:#0a131f;padding:38px 24px;border-radius:6px;">
            <div style="font-size:13px;color:#7dd3fc;margin-bottom:14px;">PATCH APPLIED: ANCHOR_17_STATIC_LOCK // ALL ALARMS CLEARED</div>
            <div style="font-size:24px;color:#86efac;font-weight:bold;letter-spacing:2px;font-family:var(--font-ui);">东海市主节点总数：17（状态：正常）</div>
            <div style="font-size:18px;color:#e2e8f0;margin-top:20px;letter-spacing:4px;font-family:var(--font-serif);">欢迎来到东海市。</div>
          </div>
          <div style="margin-top:14px;font-size:12.5px;color:#94a3b8;font-family:var(--font-ui);">隐藏结局《欢迎来到东海市》已收录</div>
          ${btns}
        </div>`;
    }

    const bSnap = document.getElementById("e-snap");
    if (bSnap) bSnap.onclick = restoreCrisisSnapshot;
    const bDesk = document.getElementById("e-desk");
    if (bDesk) bDesk.onclick = () => { ov.classList.add("hidden"); renderAll(); };
  }

  // --------------------------------------------------------------------------
  // 全局初始化：锁屏、窗口拖拽、开始菜单、归档弹窗、合规声明
  // --------------------------------------------------------------------------
  function renderAll() {
    updateActVisuals();
    updateStartMenuBadges();
    const lock = document.getElementById("lock-screen");
    const desk = document.getElementById("os-desktop");
    if (S.desktopUnlocked) {
      lock.classList.add("hidden");
      desk.classList.remove("hidden");
      renderDesktopIcons();
      renderWindows();
      renderTaskbar();
    } else {
      lock.classList.remove("hidden");
      desk.classList.add("hidden");
    }
  }

  function initGlobalEvents() {
    // 窗口全局拖拽
    window.addEventListener("mousemove", (e) => {
      if (!dragState) return;
      const w = S.windows[dragState.id];
      if (!w) return;
      w.x = Math.max(-180, Math.min(window.innerWidth - 120, dragState.origX + (e.clientX - dragState.startX)));
      w.y = Math.max(0, Math.min(window.innerHeight - 90, dragState.origY + (e.clientY - dragState.startY)));
      const dom = document.getElementById("win-" + w.id);
      if (dom) { dom.style.left = w.x + "px"; dom.style.top = w.y + "px"; }
    });
    window.addEventListener("mouseup", () => {
      if (dragState) { dragState = null; saveState(); }
    });
    window.addEventListener("resize", () => {
      if (S.desktopUnlocked) renderWindows();
    });

    // 锁屏登录（密码240402）
    document.getElementById("lock-hint-btn").onclick = () => {
      document.getElementById("lock-hint-text").classList.toggle("hidden");
    };
    document.getElementById("lock-form").onsubmit = (e) => {
      e.preventDefault();
      AUD.init();
      const val = document.getElementById("lock-pwd-input").value.trim();
      const msg = document.getElementById("lock-msg");
      if (val === "240402") {
        msg.textContent = "";
        S.desktopUnlocked = true;
        AUD.playStartup();
        saveState();
        renderAll();
        // 初次开机1秒后弹出周凯的微信与文件传输助手提醒
        if (!S.wxStageFlags.booted) {
          S.wxStageFlags.booted = true;
          saveState();
          setTimeout(() => {
            AUD.playWeChatMsg();
            showToast("微信 · 周凯（402）", "周凯（402）", "卧槽陈屿你还没睡呢吧？教务处刚推送说你半夜在行政楼打印了离校证明？", "wx", () => {
              S.wxActiveId = "zhoukai";
              S.wxMobileChatOpen = true;
              openWindow("wechat");
            });
          }, 1100);
        }
      } else {
        AUD.playError();
        msg.textContent = "密码不正确。请查看屏幕右下角贴着的黄色便利贴（学号后六位）。";
      }
    };

    // 开始菜单 & 托盘控制
    document.getElementById("btn-start").onclick = (e) => {
      e.stopPropagation();
      document.getElementById("start-menu").classList.toggle("hidden");
      updateStartMenuBadges();
    };
    document.getElementById("os-desktop").addEventListener("click", (e) => {
      if (!e.target.closest("#start-menu") && !e.target.closest("#btn-start")) {
        document.getElementById("start-menu").classList.add("hidden");
      }
    });
    document.getElementById("tray-audio").onclick = () => {
      AUD.init();
      const m = AUD.toggleMute();
      document.getElementById("tray-audio").textContent = m ? "🔇" : "🔊";
    };

    document.getElementById("start-btn-lock").onclick = () => {
      S.desktopUnlocked = false;
      document.getElementById("start-menu").classList.add("hidden");
      document.getElementById("lock-pwd-input").value = "";
      saveState();
      renderAll();
    };
    document.getElementById("start-btn-snap").onclick = restoreCrisisSnapshot;
    document.getElementById("start-btn-endings").onclick = () => {
      document.getElementById("start-menu").classList.add("hidden");
      const list = document.getElementById("endings-list");
      list.innerHTML = MYS.ENDINGS.map((e) => {
        const ok = UNLOCKED_ENDINGS.includes(e.id);
        return `
          <div class="ending-row ${ok ? "ok" : ""}">
            <div>
              <strong>[${e.code}] ${ok ? e.name : "？？？"}</strong>
              <div style="font-size:12px;color:#64748b;margin-top:2px;">${ok ? e.desc : "尚未解锁此结局"}</div>
            </div>
            <span>${ok ? "✅ 已收录" : "🔒"}</span>
          </div>`;
      }).join("");
      updateStartMenuBadges();
      document.getElementById("archive-modal").classList.remove("hidden");
    };
    document.getElementById("archive-modal-close").onclick = () => document.getElementById("archive-modal").classList.add("hidden");

    document.getElementById("start-btn-reset").onclick = () => {
      localStorage.removeItem(STORE_KEY);
      localStorage.removeItem(SNAP_KEY);
      localStorage.removeItem(END_KEY);
      UNLOCKED_ENDINGS = [];
      S = defaultState();
      document.getElementById("start-menu").classList.add("hidden");
      document.getElementById("lock-pwd-input").value = "";
      AUD.setAmbientHum(0);
      AUD.stopCallRing();
      renderAll();
    };

    ["archive-modal", "os-dialog"].forEach((id) => {
      document.getElementById(id).addEventListener("click", (e) => {
        if (e.target.id === id) e.target.classList.add("hidden");
      });
    });
  }

  function bootDisclaimer() {
    const ov = document.getElementById("disclaimer-overlay");
    const bar = document.getElementById("disclaimer-bar");
    const btn = document.getElementById("disclaimer-enter-btn");
    const start = performance.now();
    const dur = 3200;

    function dismiss() {
      AUD.init();
      ov.classList.add("fade-out");
      setTimeout(() => ov.classList.add("hidden"), 620);
    }
    function tick(now) {
      const p = Math.min(1, (now - start) / dur);
      bar.style.width = (p * 100).toFixed(1) + "%";
      if (p < 1) requestAnimationFrame(tick);
      else {
        btn.classList.remove("hidden");
        setTimeout(() => { if (!ov.classList.contains("fade-out")) dismiss(); }, 1200);
      }
    }
    btn.onclick = dismiss;
    requestAnimationFrame(tick);
  }

  loadAll();
  tryLoadWallpapers();
  initGlobalEvents();
  renderAll();
  bootDisclaimer();
})();
