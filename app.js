const CLOUD = window.StoryCloud || null;
const $ = (s) => document.querySelector(s),
  esc = (v) =>
    String(v ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
const I = (k, s = 19) =>
  '<svg width="' +
  s +
  '" height="' +
  s +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  (icons[k] || icons.star)
    .map(
      ([tag, a]) =>
        "<" +
        tag +
        " " +
        Object.entries(a)
          .map(([k, v]) => k + '="' + v + '"')
          .join(" ") +
        "/>",
    )
    .join("") +
  "</svg>";
const navs = {
  Overview: "layout-dashboard",
  "Paid customers": "badge-check",
  Inbox: "messages-square",
  WhatsApp: "message-circle",
  Shortlist: "star",
  "Follow-up": "bell",
  Customers: "users",
  "Customer data": "download",
  "Video studio": "clapperboard",
  Orders: "wallet",
  Finance: "banknote",
  "Ads": "megaphone",
  "Business ads": "briefcase-business",
  "Dukanein": "briefcase-business",
  "Bot training": "bot",
  Connections: "plug",
  Settings: "settings-2",
};
const themes = ["Superhero", "Dinosaur", "Birthday", "Space"];
let S,
  page = "Overview",
  id = "",
  timer,
  prev = "",
  scope = "All",
  todo = "Sab",
  paidTab = "all",
  dashMore = false,
  busy = false,
  search = "",
  changed = false,
  drawn = "",
  watched = "",
  pendingFile = null;
if (sessionStorage.at) {
  [page, id] = JSON.parse(sessionStorage.at);
  sessionStorage.removeItem("at");
}
const opened = {};
const MEDIA_PLACEHOLDERS = new Set([
  "Photo received",
  "Attachment",
  "Photo",
  "Video",
  "Voice message",
]);
const ATTACH_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/quicktime",
]);
// A manager's login: the Mac refuses these too, here they are only hidden.
const isManager = () => S?.role == "manager";
const ownerOnly = ["paid", "payGo", "pickOrder", "delete", "close", "fixBot", "receiptPay", "receiptNo", "nextOrder", "given", "ungiven", "accountShow", "editQuick", "remind"],
  ownerPages = ["Finance", "Customer data", "Ads", "Dukanein", "Bot training", "Connections", "Settings"];
let team = null,
  people = null, // accounts that asked for the tool
  asked = 0,
  trainEdit = { id: "", q: "", a: "" },
  botTry = { q: "", reply: "", error: "", loading: false };
const B = (a, label, icon, cl = "outline", v = "") =>
  isManager() && (ownerOnly.includes(a) || (a == "go" && ownerPages.includes(v))) ? "" :
  '<button type="button" class="' +
  cl +
  '" data-a="' +
  a +
  '" data-v="' +
  esc(v) +
  '" title="' +
  esc(label || a) +
  '">' +
  (icon ? I(icon) : "") +
  esc(label) +
  "</button>";
const link = (url, label) =>
  '<a class="outline" rel="noreferrer" href="' +
  esc(url) +
  '" target="_blank">' +
  esc(label) +
  I("arrow-up-right") +
  "</a>";
const go = (pg, l = pg, i = "arrow-right", cl = "link") =>
  B("go", l, i, cl, pg);
const tag = (v, c = "") => '<span class="pill ' + c + '">' + esc(v) + "</span>",
  tile = (icon, c = "violet") =>
    '<span class="tile ' + c + '">' + I(icon, 21) + "</span>";
const field = (key, l, val = "", type = "text", ph = "", req = false) =>
  "<label>" +
  esc(l) +
  '<input autocomplete="off" type="' +
  type +
  '" name="' +
  key +
  '" placeholder="' +
  esc(ph) +
  '" value="' +
  esc(val) +
  '" ' +
  (type == "number" ? 'min="0"' : "") +
  (req ? " required" : "") +
  "></label>";
const select = (key, l, options, val) =>
  "<label>" +
  esc(l) +
  '<select name="' +
  key +
  '">' +
  options
    .map(
      (x) =>
        "<option " + (x == val ? "selected" : "") + ">" + esc(x) + "</option>",
    )
    .join("") +
  "</select></label>";
const area = (k, l, v = "") =>
  "<label>" +
  esc(l) +
  '<textarea rows="3" name="' +
  k +
  '">' +
  esc(v) +
  "</textarea></label>";
const form = (key, html, label, icon = "check") =>
  '<form class="stack" id="' +
  key +
  '">' +
  html +
  '<button class="primary">' +
  I(icon) +
  esc(label) +
  '</button><div class="formerror red" hidden></div></form>';
const box = (h, cl = "") =>
    '<section class="box ' + cl + '">' + h + "</section>",
  title = (h, action = "") =>
    '<div class="between panel-title"><h2>' +
    esc(h) +
    "</h2>" +
    action +
    "</div>";
const empty = (icon, h, p, action = "") =>
  '<div class="empty">' +
  tile(icon) +
  "<h3>" +
  esc(h) +
  "</h3><p>" +
  esc(p) +
  "</p>" +
  action +
  "</div>";
const time = (t) =>
  new Date(t * 1000).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
const amt = (n) =>
    Number(n || 0).toLocaleString("en-PK", { maximumFractionDigits: 2 }),
  money = (n) => "Rs " + amt(n);
const current = () => S.chats.find((t) => t.id === id);
const lastMsg = (t) => t.messages.filter((m) => m.who != "System").at(-1);
// The customer spoke last and it needs an answer that nobody is preparing right now.
const unread = (t) =>
  !["By hand", "Test"].includes(t.channel) &&
  !["Closed", "Rendering"].includes(t.stage) &&
  Boolean(t.attention || (lastMsg(t)?.who == "Parent" && !lastMsg(t).quiet));
const answered = (t) =>
  !unread(t) && t.messages.some((m) => ["Bot", "You"].includes(m.who));
const leads = () =>
  S.chats.filter(
    (t) =>
      t.attention ||
      ["Shortlisted", "Needs review", "Business"].includes(t.stage),
  );
// Customers who said "later" or had a problem: they stay pinned here until it is done.
const followUps = () =>
  (S.followups || [])
    .filter((f) => f.status == "pending" && !S.chats.some((t) => t.id == f.chat && t.stage == "Closed"))
    .sort((x, y) => x.due_at - y.due_at);
const isDue = (f) => f.due_at * 1000 <= Date.now();
// Who has paid and waits comes first, then the other paid customers, then the rest as they wrote.
const paidFirst = (x, y) => Boolean(y.paid && unread(y)) - Boolean(x.paid && unread(x));
const orders = () =>
  S.chats.filter(
    (t) =>
      t.paid ||
      t.clean ||
      t.channel == "By hand" ||
      [
        "Shortlisted",
        "Manual",
        "In studio",
        "Business",
        "Film ready",
        "Delivered",
      ].includes(t.stage),
  );
const uri = (t, f) => (CLOUD ? CLOUD.media(t.id, f) : "/media/" + t.id + "/" + f);
const video = (src, cl = "", attr = "") =>
  '<video class="' +
  cl +
  '" controls playsinline preload="metadata" src="' +
  esc(src) +
  '" ' +
  attr +
  "></video>";
const bubbleMedia = (t, m) => {
  if (!m.media) return "";
  let ext = m.media.split(".").pop().toLowerCase();
  if (CLOUD)
    return (
      '<small class="media-note">' +
      (ext == "mp4"
        ? "Video (Mac par dekhein)"
        : ext == "m4a" || ext == "ogg"
          ? "Voice (Mac par sunein)"
          : "Photo (Mac par dekhein)") +
      "</small>"
    );
  let src = uri(t, m.media);
  if (ext == "mp4") return video(src);
  if (ext == "m4a" || ext == "ogg")
    return (
      '<audio class="media-audio" controls preload="none" src="' +
      esc(src) +
      '"></audio>'
    );
  return (
    '<img class="media-img" loading="lazy" alt="Photo" src="' +
    esc(src) +
    '" data-a="viewPhoto" data-v="' +
    esc(src) +
    '">'
  );
};
const attachBar = (chatId) =>
  CLOUD || !pendingFile || pendingFile.chatId != chatId
    ? ""
    : '<div class="row attach-bar"><span class="clip fill">' +
      I("image", 15) +
      " " +
      esc(pendingFile.file.name) +
      '</span><button type="button" class="icon smallBtn" data-a="clearAttach" aria-label="Hatayein" title="Hatayein">' +
      I("x", 15) +
      "</button></div>";
// What WhatsApp itself has for the open chat: voices, photos and files this tool did not keep are played from there.
const real = {};
function pull(t) {
  if (CLOUD || t?.channel != "WhatsApp" || S.wa?.status != "ready") return;
  const key = t.messages.length + "|" + t.messages.at(-1)?.time;
  if (real[t.id]?.key == key) return;
  real[t.id] = { key, list: real[t.id]?.list || [] };
  fetch("/api/wa?what=messages&limit=150&chat=" + t.id)
    .then((r) => r.json())
    .then((j) => {
      if (!j.data) return;
      real[t.id] = { key, list: j.data.filter((x) => x.type != "chat") };
      if (page == "Inbox" && id == t.id) patchInbox(frozen());
    })
    .catch(() => {});
}
const NO_MEDIA = "Phone se jawab diya";
function borrowed(t) {
  const left = [...(real[t.id]?.list || [])],
    out = new Map();
  for (const m of t.messages) {
    const empty = m.voice || MEDIA_PLACEHOLDERS.has(m.text) || m.text == NO_MEDIA;
    if (m.who == "System" || !(m.media || m.file || empty)) continue;
    const near = left
      .filter(
        (x) =>
          x.me == (m.who != "Parent") &&
          Math.abs(x.t - m.time) <= 30 &&
          (!m.voice || x.type == "ptt" || x.type == "audio"),
      )
      .sort((a, b) => Math.abs(a.t - m.time) - Math.abs(b.t - m.time))[0];
    if (!near) continue;
    left.splice(left.indexOf(near), 1); // one file belongs to one message
    if (!m.media && !m.file) out.set(m, near);
  }
  return out;
}
const typing = {};
function watchTyping() {
  if (CLOUD || document.hidden || !["Inbox", "WhatsApp"].includes(page) || S?.wa?.status != "ready") return;
  post("waWatch", page == "Inbox" ? {} : { peer: window.WA?.open() || "" }).catch(() => {});
}
function openChat(chatId) {
  if (CLOUD || !chatId) return;
  let t = S?.chats?.find((x) => x.id === chatId);
  if (!t || t.channel != "WhatsApp" || t.stage == "Closed") return;
  let ts = Date.now();
  if (opened[chatId] && ts - opened[chatId] < 60000) return;
  opened[chatId] = ts;
  post("open", { id: chatId }).catch(() => {});
}
const fname = (t, suf) =>
  ((t.kid || t.name || "story")
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "") || "story") +
  "-" +
  suf +
  ".mp4";
const inThisMonth = (u) => {
  if (!u) return false;
  let d = new Date(u * 1000),
    n = new Date();
  return d.getFullYear() == n.getFullYear() && d.getMonth() == n.getMonth();
};
const demoSent = (t) =>
  Boolean(
    t.demo_at ||
      (t.channel == "By hand" &&
        (t.delivered ||
          (t.video &&
            (t.messages || []).some(
              (m) => m.file == t.video && m.status != "Failed",
            )))),
  );
const prog = (t) => {
  if (!t.job && !t.progress) return "";
  let p = Math.max(0, Math.min(100, Math.round(Number(t.progress?.pct ?? 0))));
  let txt = t.progress?.text || "Kaam chal raha hai…";
  return (
    '<div class="prog" data-prog="' +
    esc(t.id) +
    '"><div class="between"><small data-ptxt>' +
    esc(txt) +
    '</small><b data-ppct>' +
    p +
    '%</b></div><div class="bar" role="progressbar" aria-label="' +
    esc(txt) +
    '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' +
    p +
    '"><span data-pbar style="width:' +
    p +
    '%"></span></div></div>'
  );
};
function syncProgress() {
  for (const el of document.querySelectorAll("[data-prog]")) {
    let t = S.chats.find((x) => x.id === el.dataset.prog);
    let bar = el.querySelector('[role="progressbar"]'),
      fill = el.querySelector("[data-pbar]"),
      pct = el.querySelector("[data-ppct]"),
      txt = el.querySelector("[data-ptxt]");
    if (!t || (!t.job && !t.progress)) {
      let msg = t?.error || "Mukammal";
      if (bar) {
        bar.setAttribute("aria-valuenow", "100");
        bar.setAttribute("aria-label", msg);
      }
      if (fill) fill.style.width = "100%";
      if (pct) pct.textContent = "100%";
      if (txt) txt.textContent = msg;
      continue;
    }
    let p = Math.max(0, Math.min(100, Math.round(Number(t.progress?.pct ?? 0))));
    let text = t.progress?.text || "Kaam chal raha hai…";
    if (bar) {
      bar.setAttribute("aria-valuenow", String(p));
      bar.setAttribute("aria-label", text);
    }
    if (fill) fill.style.width = p + "%";
    if (pct) pct.textContent = p + "%";
    if (txt) txt.textContent = text;
  }
}
const sendBtns = (t, which, sendLabel, primary = false) => {
  let cl = primary ? "primary" : "outline";
  if (t.channel == "By hand") {
    let digits = String(t.phone || "").replace(/\D+/g, "");
    return (
      (digits
        ? '<a class="outline" rel="noreferrer" target="_blank" href="https://wa.me/' +
          esc(digits) +
          '">' +
          I("message-circle") +
          "WhatsApp kholein</a>"
        : "") + B("sendVideo", "Bhej diya", "check", cl, which)
    );
  }
  return B("sendVideo", sendLabel, "send", cl, which);
};
const avatar = (t) =>
  '<div class="avatar ' +
  (t.channel == "WhatsApp"
    ? "green"
    : t.channel == "Test"
      ? "amber"
      : t.channel == "By hand"
        ? "violet"
        : "blue") +
  '">' +
  esc(t.name.slice(0, 2).toUpperCase()) +
  "</div>";
const stage = (t) =>
  tag(
    t.stage,
    t.stage == "Shortlisted"
      ? "amber"
      : t.stage == "Needs review"
        ? "red"
        : t.owner
          ? "blue"
          : "violet",
  );
const row = (t, sub, btn, extra = "") =>
  '<div class="item"><div class="row">' +
  avatar(t) +
  '<div class="fill"><b class="clip">' +
  esc(t.name) +
  '</b><small class="clip">' +
  esc(sub) +
  "</small>" +
  extra +
  '</div></div><div class="actions">' +
  stage(t) +
  btn +
  "</div></div>";
const openBtn = (t) => B("chat", "Open", "arrow-right", "link", t.id);
function toast(msg) {
  clearTimeout(timer);
  let el = $("#toast");
  el.innerText = msg;
  el.style.display = "block";
  timer = setTimeout(() => (el.style.display = "none"), 4200);
}
function modal(h, html) {
  let el = $("#dialog");
  if (el.open) el.close();
  el.innerHTML = title(h, B("cancel", "", "x", "icon")) + html;
  el.showModal();
}
$("#dialog").onclose = () => {
  if ($("#dialog").open) return; // closed and opened again at once: the new content stays
  let img = $("#orderPreview");
  if (img && img.src.startsWith("blob:")) URL.revokeObjectURL(img.src);
  $("#dialog").innerHTML = "";
};
function shell() {
  let n = leads().length,
    s = S.settings;
  $("#nav").innerHTML =
    '<div class="brand"><img src="logo.svg">StoryDesk</div>' +
    Object.entries(navs)
      .filter(([k]) => !(isManager() && ownerPages.includes(k)) && !(CLOUD && k == "WhatsApp"))
      .map(
        ([k, v], j) =>
          (j == 0
            ? '<div class="eyebrow">Workspace</div>'
            : k == "Ads"
              ? '<div class="gap"></div><div class="eyebrow">Manage</div>'
              : "") +
          '<button class="' +
          (page == k ? "active" : "") +
          '" data-a="go" data-v="' +
          k +
          '">' +
          I(v) +
          k +
          (k == "Shortlist" && n
            ? '<span class="badge">' + n + "</span>"
            : k == "Inbox" && S.chats.some(unread)
              ? '<span class="badge">' + S.chats.filter(unread).length + "</span>"
              : k == "Follow-up" && followUps().some(isDue)
                ? '<span class="badge">' + followUps().filter(isDue).length + "</span>"
              : "") +
          "</button>",
      )
      .join("") +
    '<div class="spacer"></div><div class="account row"><span class="avatar violet">' +
    I("user-round") +
    '</span><div class="fill"><b class="clip">' +
    esc(s.brand || "My studio") +
    "</b><small>" +
    (isManager() ? "Manager · Web" : S.role == "admin" ? "Admin · Web" : CLOUD ? "Owner · Web" : "Owner · This Mac") +
    "</small></div></div>";
  $("#top").innerHTML =
    '<div class="row">' +
    B("menu", "", "menu", "icon mobile") +
    "<h2>" +
    page +
    '</h2></div><div class="actions"><span class="pill ' +
    (s.live ? "green" : "amber") +
    '"><span class="dot"></span>' +
    (s.live ? "Live sending" : "Test mode") +
    "</span>" +
    (S.update?.busy
      ? '<span class="pill amber">Update ho raha hai…</span>'
      : isManager()
        ? ""
        : S.update?.new?.length
          ? B("newer", "Update (" + S.update.new.length + ")", "download", "primary")
          : B("newer", "Updates", "download", "outline")) +
    (S.account?.requests ? B("go", "Login request (" + S.account.requests + ")", "users", "outline", "Settings") : "") +
    B("alerts", n ? String(n) : "", "bell", "icon") +
    B("new", "Test chat", "plus", "outline") +
    B("order", "Naya order", "plus", "primary") +
    (CLOUD || S.account?.email ? B("logout", "Logout", "power", "outline") : "") +
    "</div>";
  document.title = (n ? "(" + n + ") " : "") + page + " · StoryDesk";
}
function home() {
  const s = S.settings,
    live = S.chats.filter((t) => t.channel != "Test"),
    sent = live.filter(demoSent),
    n = leads().filter((t) => t.channel != "Test").length,
    credits =
      S.fazita && S.fazita.left != null
        ? S.fazita.left + " credits baqi"
        : "";
  const cards = [
    ["Inbox", "messages-square", "violet", live.length, "Conversations"],
    ["Video studio", "clapperboard", "blue", sent.length, "Demos sent"],
    ["Shortlist", "star", "amber", n, "Needs your reply"],
    [
      "Orders",
      "wallet",
      "green",
      money(live.reduce((a, b) => a + b.paid, 0)),
      "Payments verified",
    ],
  ];
  const D = S.daily || { rows: [], today: "" },
    dashRows = [...(D.rows || [])].reverse(),
    dashShown = dashRows.slice(0, dashMore ? 62 : 7),
    dashBox = box(
      title(
        "Roz ka hisab",
        (!CLOUD && S.customer_data?.at && S.customer_data?.has_xlsx
          ? '<a class="btnLink" href="customer-data/Customers.xlsx" download>' + I("download") + "Excel</a>"
          : "") +
          (CLOUD ? "" : B("customerData", "Excel update", "refresh-cw", "outline smallBtn")),
      ) +
        '<div class="dashTable"><table><thead><tr><th>Din</th><th>Message kiya</th><th>Naye</th><th>Paise diye</th><th>Conversion</th><th>Ad kharcha</th><th>Fi naya</th><th>Fi customer</th><th>Sale</th><th>Bachat</th></tr></thead><tbody>' +
        (dashShown.length
          ? dashShown
              .map(
                (r) =>
                  "<tr><td><b>" +
                  esc(r.date == D.today ? "Aaj (" + r.date + ")" : r.date) +
                  "</b></td><td>" +
                  r.messaged +
                  "</td><td>" +
                  r.new +
                  "</td><td>" +
                  r.paid +
                  "</td><td>" +
                  esc(r.conversion + "%") +
                  "</td><td>" +
                  esc(r.ads ? money(r.ads) : "—") +
                  "</td><td>" +
                  esc(r.per_new ? money(r.per_new) : "—") +
                  "</td><td>" +
                  esc(r.per_paid ? money(r.per_paid) : "—") +
                  "</td><td>" +
                  esc(money(r.sale)) +
                  '</td><td class="' +
                  (r.profit < 0 ? "red" : "") +
                  '"><b>' +
                  esc(money(r.profit)) +
                  "</b></td></tr>",
              )
              .join("")
          : '<tr><td colspan="10">Pehla message aate hi roz ka hisab shuru hoga.</td></tr>') +
        "</tbody></table></div>" +
        '<div class="between" style="margin-top:10px;gap:8px;flex-wrap:wrap">' +
        (dashRows.length > 7
          ? B("dashMore", dashMore ? "Kam din dikhayein" : "Purane din bhi dikhayein (" + dashRows.length + ")", null, "link")
          : "<span></span>") +
        '<form id="adSpendDay" class="row" style="gap:6px;align-items:center">' +
        '<input name="date" type="date" value="' + esc(D.today || "") + '" required style="max-width:148px">' +
        '<input name="amount" type="number" min="0" placeholder="Ad kharcha (Rs)" style="max-width:145px">' +
        '<button class="outline smallBtn">Ads save</button></form></div>',
    );
  return (
    '<div class="stack"><div class="hero"><img src="orbit.svg" alt=""><div><div class="eyebrow">' +
    I("sparkles", 17) +
    " Kids story studio</div><h1>" +
    (s.brand ? esc(s.brand) : "Your story studio") +
    '</h1><p>Turn a customer’s message into a 10-second cartoon. Pick up the conversation when they’re ready to order.</p><div class="actions">' +
    B("order", "Naya order", "plus", "primary") +
    B("new", "Test chat", "plus", "outline") +
    B("preview", "Play sample", "play", "ghost") +
    (CLOUD ? "" : go("Connections", "Connect channels", "plug", "ghost")) +
    '</div></div></div><div class="stats">' +
    cards
      .map(
        ([pg, i, c, v, l]) =>
          '<button class="stat" data-a="go" data-v="' +
          pg +
          '"><div class="between">' +
          tile(i, c) +
          '<span class="arrow">' +
          I("arrow-up-right") +
          '</span></div><div class="amount">' +
          v +
          "</div><small>" +
          l +
          "</small></button>",
      )
      .join("") +
    "</div>" +
    dashBox +
    '<div class="grid wide">' +
    box(
      title("Recent conversations", go("Inbox", "View inbox")) +
        (S.chats.length
          ? S.chats
              .slice(0, 4)
              .map((t) =>
                row(
                  t,
                  t.channel + " · " + (t.messages.at(-1)?.text || "New chat"),
                  openBtn(t),
                ),
              )
              .join("")
          : empty(
              "inbox",
              "Your inbox is ready",
              "Try the full conversation as a customer, from the first hello to a demo and handoff.",
              B("new", "Start a test chat", "plus", "link"),
            )),
    ) +
    box(
      title("Studio setup", CLOUD ? "" : go("Connections", "Manage")) +
        [
          [
            "message-circle",
            "WhatsApp Business",
            S.checks.WhatsApp || S.wa?.status == "ready",
            "green",
            S.wa?.status == "ready" && S.wa.me ? "Number ••" + S.wa.me : "",
          ],
          ["messages-square", "Messenger", S.checks.Messenger, "blue", ""],
          ["megaphone", "Meta Ads", S.checks["Meta Ads"], "violet", ""],
          ["film", "3D video engine", Boolean(S.engine), "amber", credits],
          [
            "sparkles",
            "Video hardware encoder",
            S.gpu_encoder && S.gpu_encoder != "libx264",
            "violet",
            S.gpu_encoder ? S.gpu_encoder + " · BT.709 color-safe" : "libx264",
          ],
        ]
          .map(
            ([i, h, ok, c, sub]) =>
              '<div class="item"><div class="row">' +
              tile(i, c) +
              '<div class="fill"><b>' +
              esc(h) +
              "</b>" +
              (sub ? "<small>" + esc(sub) + "</small>" : "") +
              "</div></div>" +
              (ok
                ? tag("Ready", "green")
                : CLOUD
                  ? tag("Band")
                  : go("Connections", "Set up", "chevron-right", "link")) +
              "</div>",
          )
          .join("") +
        (S.fazita && S.fazita.left != null && S.fazita.left < 25
          ? '<div class="notice red" style="margin-top:10px"><b>Fazita credits kam hain (' +
            esc(S.fazita.left) +
            " baqi)</b> — naye demos ya scenes ruk sakte hain.</div>"
          : ""),
    ) +
    "</div><small>Live totals exclude test chats. " +
    (s.live ? "" : "Live replies are off.") +
    "</small></div>"
  );
}
function threads() {
  return (
    S.chats
      .filter(
        (t) =>
          (scope == "All" || scope == t.channel) &&
          (todo == "Sab" || (todo == "Jawab baqi" ? unread(t) : answered(t))) &&
          (t.name + " " + t.messages.map((m) => m.text).join(" "))
            .toLowerCase()
            .includes(search.toLowerCase()),
      )
      .sort(paidFirst)
      .map(
        (t) =>
          '<button class="threadBtn ' +
          (id == t.id ? "selected" : "") +
          '" data-a="chat" data-v="' +
          t.id +
          '">' +
          avatar(t) +
          '<span class="fill"><span class="clip">' +
          esc(t.name) +
          (unread(t) ? ' <span class="badge">Jawab baqi</span>' : "") +
          (followUps().some((f) => f.chat == t.id) ? ' <span class="pill amber">Follow-up</span>' : "") +
          '</span><small class="clip">' +
          (t.final ? '<b style="color:var(--green)">Deal final</b> · ' : "") +
          (t.paid ? '<b style="color:var(--green)">Premium · Paid ' + esc(money(t.paid)) + "</b> · " : "") +
          esc((t.phone ? t.phone + " · " : "") + t.channel + " · " + t.stage) +
          '</small><small class="clip' +
          (["typing", "recording"].includes(typing[t.id])
            ? ' wa-doing">' + window.WA.DOING[typing[t.id]]
            : '">' + esc((unread(t) && t.read == t.messages.length && t.advice?.status) || t.messages.at(-1)?.text || "Start here")) +
          "</small></span></button>",
      )
      .join("") || '<div class="pad muted">Yahan koi chat nahi</div>'
  );
}
function inbox() {
  let t = current() || (scope == "All" ? S.chats[0] : null);
  if (!t && S.chats.length)
    return box(
      empty(
        "messages-square",
        "No " + scope + " chats",
        "Try the other channels.",
        B("scope", "Show all", "inbox", "outline", "All"),
      ),
    );
  if (!t)
    return box(
      empty(
        "messages-square",
        "No messages yet",
        "Connect WhatsApp or Messenger, or try a test conversation.",
        B("new", "Test chat", "plus", "primary") + go("Connections"),
      ),
    );
  id = t.id;
  openChat(t.id);
  pull(t);
  const lent = CLOUD ? new Map() : borrowed(t);
  let test = t.channel == "Test",
    byHand = t.channel == "By hand",
    closed = t.stage == "Closed",
    digits = String(t.phone || "").replace(/\D+/g, "");
  let messages = t.messages
    .map((m, idx) => {
      const x = lent.get(m);
      let hide = Boolean(m.media || x) && (MEDIA_PLACEHOLDERS.has(m.text) || (x && m.text == NO_MEDIA));
      return (
        '<div class="bubble ' +
        (m.who == "Parent" ? "" : "out") +
        '">' +
        (m.file ? video(uri(t, m.file)) : "") +
        bubbleMedia(t, m) +
        (x ? window.WA.media(x) : "") +
        (hide ? "" : (m.voice ? "Voice: " : "") + esc(m.text)) +
        "<small>" +
        esc(
          (m.who == "Parent" ? "Customer" : m.who) +
            " · " +
            time(m.time) +
            (m.status ? " · " + m.status : ""),
        ) +
        "</small>" +
        (m.who == "Bot" ? B("fixBot", "Theek karo", null, "link smallBtn", String(idx)) : "") +
        (m.who != "Parent" && m.client_react
          ? '<span class="react on" title="Customer ka reaction">' + esc(m.client_react) + "</span>"
          : "") +
        (m.who == "Parent" && m.mid && !closed
          ? '<button type="button" class="react' + (m.react ? " on" : "") + '" data-a="react" data-v="' + esc(m.mid) + '" aria-pressed="' + Boolean(m.react) +
            '" title="' + (m.react ? "React hata dein" : "React karein: baat OK hai, jawab baqi nahi") + '" aria-label="' + (m.react ? "React hata dein" : "OK ka react karein") + '">' + esc(m.react || "👍") + "</button>"
          : "") +
        "</div>"
      );
    })
    .join("");
  if (["typing", "recording"].includes(typing[t.id]))
    messages += '<div class="bubble wa-doing" role="status">' + window.WA.DOING[typing[t.id]] + "</div>";
  return (
    '<div class="stack"><div class="actions">' +
    ["All", "By hand", "Test", "WhatsApp", "Messenger"]
      .map((x) => B("scope", x, null, x == scope ? "primary" : "outline", x))
      .join("") +
    '</div><div class="actions">' +
    [
      ["Sab", S.chats.length],
      ["Jawab baqi", S.chats.filter(unread).length],
      ["Jawab diya", S.chats.filter(answered).length],
    ]
      .map(([x, n]) => B("todo", x + " (" + n + ")", null, x == todo ? "primary" : "outline", x))
      .join("") +
    B("review", S.chats.some((x) => x.checking) ? "Parh raha hun, " + S.chats.filter((x) => x.checking).length + " baqi…" : "Sab pending check karo", "sparkles", "primary") +
    '</div><div class="box inbox"><div><div class="pad"><label class="sr-only" for="find">Search messages</label><input id="find" placeholder="Search messages" value="' +
    esc(search) +
    '"></div><div id="threads">' +
    threads() +
    '</div></div><div class="chat"><div class="between listTitle"><div><b>' +
    esc(t.name) +
    "</b><p>" +
    esc(t.channel) +
    " · " +
    (byHand ? "Khud order" : t.owner ? "Bot paused" : "Auto-reply") +
    "</p></div>" +
    (t.owner || byHand
      ? stage(t)
      : B("manual", "Take over", "hand", "outline smallBtn")) +
    (!closed && !test && !t.job
      ? (t.delivered
          ? B("ungiven", "Delivered ✓", "check", "outline smallBtn", t.id)
          : B("given", "Mark Delivered", "check", "primary smallBtn", t.id))
      : "") +
    '</div><div class="thread">' +
    (messages ||
      empty(
        "messages-square",
        byHand ? "Order notes" : "Say hello",
        byHand
          ? "Yahan apne private notes likh sakte hain."
          : "Use the customer controls below to test the bot.",
      )) +
    prog(t) +
    "</div>" +
    (closed
      ? ""
      : (test
          ? '<div class="test"><b style="width:100%;font-size:11px">TEST AS CUSTOMER</b>' +
            [
              ["Hello", "Hello"],
              ["Story", "Dinosaur"],
              ["Sample photo", "sample"],
              ["Full video", "Full video please"],
            ]
              .map(([k, v]) => B("simulate", k, null, "", v))
              .join("") +
            B("photo", "Upload", "image", "") +
            '<label class="sr-only" for="parent">Type a customer message</label><input id="parent" placeholder="Type a customer message">' +
            B("parent", "Send", "send", "") +
            "</div>"
          : "") +
        (byHand || test ? "" : quickBar()) +
        '<div id="attachBar">' +
        attachBar(t.id) +
        '</div><div class="row pad">' +
        (CLOUD
          ? ""
          : '<input id="replyFile" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime" hidden><button type="button" class="icon" data-a="attach" aria-label="Photo ya video bhejein" title="Photo ya video bhejein">' +
            I("image") +
            "</button>") +
        '<label class="sr-only" for="reply">' +
        (byHand ? "Note likhein" : "Reply as owner (ya @bot likhein)") +
        '</label><input id="reply" placeholder="' +
        (byHand ? "Note likhein" : "Reply as owner (ya @bot se hukum dein)") +
        '">' +
        (byHand
          ? B("reply", "Note likhein", "check", "primary")
          : B("reply", "", "send", "primary")) +
        "</div>") +
    "</div>" +
    '<div class="pad stack details"><h3>Conversation</h3>' +
    stage(t) +
    helper(t) +
    orderBox(t) +
    (t.error ? '<div class="notice red">' + esc(t.error) + "</div>" : "") +
    "<p>" +
    esc(t.reason || (byHand ? "By hand order" : "Waiting for customer")) +
    "</p><small>Photo</small><b>" +
    (t.photo || t.photos?.length ? "Mil gayi" : "Nahi aayi") +
    "</b><small>Story</small><b>" +
    esc(t.story) +
    "</b>" +
    (t.idea ? "<small>Kahani</small><p>" + esc(t.idea) + "</p>" : "") +
    (t.phone
      ? "<small>WhatsApp</small><b>" +
        esc(t.phone) +
        "</b>" +
        (digits
          ? '<a class="outline" rel="noreferrer" target="_blank" href="https://wa.me/' +
            esc(digits) +
            '">' +
            I("message-circle") +
            "WhatsApp kholein</a>"
          : "")
      : "") +
    (t.source ? "<small>Ad ID " + esc(t.source) + "</small>" : "") +
    (t.video
      ? '<img src="' +
        esc(uri(t, "cartoon.jpg")) +
        '" style="border-radius:15px;width:100px" alt="Local cartoon">'
      : "") +
    (t.video || t.job || t.progress || byHand
      ? B("studio", "Open studio", "film", "outline", t.id)
      : "") +
    (t.owner && !closed && !t.video && !byHand
      ? B("resume", "Resume demo bot", "bot", "outline")
      : "") +
    B("edit", "Order details", "pencil", "outline", t.id) +
    (!closed && !byHand ? B("addFollowup", "Follow-up reminder", "bell", "outline", t.id) : "") +
    (!closed ? B("close", "Close & clear files", "x", "outline") : "") +
    B("delete", "Delete chat", "", "link") +
    "</div></div></div>"
  );
}
// The answers the owner sends all day: one press opens the text, nothing goes without his OK.
const quickBar = () =>
  '<div class="actions pad" style="padding-bottom:0">' +
  (S.quick || []).map((q, i) => B("quick", q.name, null, "outline smallBtn", String(i))).join("") +
  (S.samples?.length ? B("sample", "Sample video", "film", "outline smallBtn") : "") +
  B("editQuick", "Badlein", "pencil", "link") +
  "</div>";
const quickText = (text) => {
  if (!text.includes("{payment}")) return text;
  let shown = (S.accounts || []).filter((a) => a.number);
  if (!shown.length) throw Error("Pehle Finance mein apna account aur number likhein");
  return text.replace("{payment}", shown.map((a) => [a.kind, a.holder, a.number].filter(Boolean).join("\n")).join("\n\n"));
};
const messageForm = (h, text) =>
  modal(h, form("quickSend", area("text", "Message, chahein to badal dein", text), "Customer ko bhejein", "send"));
// Money and state of this customer's order, and his earlier films.
function orderBox(t) {
  if (t.channel == "Test" || t.stage == "Closed") return "";
  let films = t.films || [];
  return (
    '<div class="stack"><b>Order</b><small>' +
    esc(money(t.paid) + " aaye" + (t.price ? " / " + money(t.price) : "") + (t.delivered ? " · film de di " + time(t.delivered) : "")) +
    "</small>" +
    films
      .map(
        (x) =>
          "<small>Pehle: " + esc(x.title + " · " + time(x.time)) + "</small>" + (x.file && !CLOUD ? video(uri(t, x.file)) : ""),
      )
      .join("") +
    '<div class="actions">' +
    B("final", t.final ? "Deal final hai (wapas lein)" : "Deal final", "check", (t.final ? "primary" : "outline") + " smallBtn", t.id) +
    B("paid", "Payment likhein", "wallet", "outline smallBtn", t.id) +
    (t.price > t.paid && t.channel != "By hand" ? B("remind", "Baqi paise yaad dilayein", "bell", "outline smallBtn", t.id) : "") +
    (!t.job
      ? (t.delivered
          ? B("ungiven", "Delivered wapas lein", "x", "outline smallBtn", t.id)
          : B("given", "Mark Delivered", "check", "primary smallBtn", t.id))
      : "") +
    (t.paid && !t.job ? B("nextOrder", "Isi ka naya order", "plus", "outline smallBtn", t.id) : "") +
    "</div></div>"
  );
}
// What the tool can do with this chat: advice, photo check, making the video.
const nextLabel = {
  reply: "Yeh jawab bhejein",
  photos: "Photos check karein",
  make: "Video banayein",
  demo: "Demo bhejein",
  payment: "Payment likhein",
  wait: "Theek hai",
};
const askText = (t) => {
  let faults = [...new Set((t.photos || []).flatMap((p) => p.faults))];
  return (
    (t.photos?.length && t.photos.every((p) => p.video) ? "Video" : "Photo") + " ke liye shukriya! " +
    (faults.length ? "Bas masla yeh hai ke " + faults.join(", ") + ". " : "") +
    "Ek aur saaf photo bhej dein: chehra samne se, roshni achi, topi ya hood ke baghair. Video itni hi achi banegi."
  );
};
// The owner's way: characters first, his OK, the demo, then the film.
const styleNotes = {
  classic: "Qudrati chehra, pehle jaisi 3D",
  cinema: "Sunehri roshni, filmi camera",
  cartoon: "Bari aankhein, mazedar harkatein",
  real: "Kids & Family · Asli photo jaisa",
};
const photoPermission = "Tasveer se video banane ki ijazat hai. Bachon ke liye parent ya guardian ki ijazat li hai.";
function stylePicker(t = {}, upload = false) {
  if (!S.video_styles) return CLOUD ? "" : '<p class="notice">Chaar video styles ke liye chalti video mukammal hone ke baad StoryDesk.command dobara kholein.</p>';
  const active = t.video_style || "classic";
  return '<fieldset class="look-picker"><legend>Video style</legend><div>' +
    Object.entries(S.video_styles).map(([key, label]) =>
      '<label class="look-card"><input type="radio" name="video_style" value="' + esc(key) + '"' +
      (key === active ? " checked" : "") + '><span><b>' + esc(label) + '</b><small>' +
      esc(styleNotes[key]) + '</small></span></label>').join("") +
    '</div><div class="photo-permission">' +
      (!S.family_realistic
        ? '<small>Kids &amp; Family update tayyar hai. Chalti film ke baad StoryDesk.command dobara kholein.</small>'
        : '<small>Chehra, umar aur baal photo ke mutabiq rakhe jayenge. Pehle preview zaroor dekhein.</small>' +
          (upload ? "" : '<label class="inline"><input type="checkbox" name="photo_permission">' + photoPermission + '</label>')) +
    '</div></fieldset>';
}
function styleData(d) {
  if (d.video_style !== "real") return { video_style: d.video_style };
  if (!S.family_realistic) throw Error("Chalti film ke baad StoryDesk.command dobara kholein.");
  if (!(d.photo_permission || d.consent)) throw Error("Photo ki ijazat confirm karein.");
  return { video_style: "real", photo_permission: true };
}
function styleLabel(t) {
  return esc(S.video_styles?.[t.video_style || "classic"] || "3D asli touch");
}
function characters(t, inStudio = false) {
  let sheets = t.sheets || [],
    ready = sheets.length && sheets.every(Boolean) && !t.job;
  return (
    (sheets.some(Boolean)
      ? '<div class="stack"><b>Characters · ' + styleLabel(t) + '</b><div class="row" style="flex-wrap:wrap;align-items:flex-start">' +
        sheets
          .map((f, i) =>
            f
              ? '<div class="stack" style="width:104px"><button data-a="bigSheet" data-v="' +
                esc(f) +
                '" aria-label="Bara dekhein" style="padding:0"><img src="' +
                esc(uri(t, f)) +
                '" alt="Character ' +
                esc(t.cast?.[i] || "") +
                '" style="width:104px;border-radius:10px;display:block"></button><small>' +
                esc(t.cast?.[i] || "Character") +
                "</small>" +
                (t.job ? "" : B("resheet", "Badlo", "refresh-cw", "outline smallBtn", String(i))) +
                "</div>" +
                (t.spare?.[i]
                  ? '<div class="stack" style="width:104px"><button data-a="bigSheet" data-v="' +
                    esc(t.spare[i]) +
                    '" aria-label="Doosra character bara dekhein" style="padding:0"><img src="' +
                    esc(uri(t, t.spare[i])) +
                    '" alt="Doosra character ' +
                    esc(t.cast?.[i] || "") +
                    '" style="width:104px;border-radius:10px;display:block;opacity:.6"></button><small>Doosra</small>' +
                    (t.job ? "" : B("pick", "Chuno", "check", "outline smallBtn", String(i))) +
                    "</div>"
                  : "")
              : "",
          )
          .join("") +
        "</div>" +
        (ready && !inStudio && t.stage != "Closed" ? B("sendSheets", sheets.length > 1 ? "Characters customer ko bhejein" : "Character customer ko bhejein", "send", "outline") : "") +
        (ready && !t.video ? B("demo", "Character theek hai, demo banao · 30 credits", "film", "primary") : "") +
        "</div>"
      : "") +
    (!inStudio && t.video && !t.job
      ? '<div class="stack"><b>Demo</b>' +
        video(uri(t, t.video)) +
        sendBtns(t, "video", t.demo_at ? "Demo dobara bhejein" : "Demo customer ko bhejein", !t.demo_at) +
        (ready ? B("demo", "Naya demo banao · 30 credits", "refresh-cw", "outline") : "") +
        "</div>"
      : "") +
    (!inStudio && (ready || t.video) ? B("studio", t.clean ? "Poori film dekhein" : "Poori film banao", "clapperboard", "outline", t.id) : "")
  );
}
const pilotText = {
  photo: "photo aur kahani dekh raha hai",
  draw: "character bana raha hai",
  ask: "customer ke jawab ka intezar",
  story: "kahani likh raha hai",
  demo: "demo bana raha hai",
  okdemo: "demo chala gaya, customer ke OK ka intezar",
  film: "film bana raha hai",
  send: "film tayyar hai, aap ki ijazat se jayegi",
  after: "film chali gayi, customer ki raaye dekh raha hai",
};
const filmLength = (m) => (m < 1 ? Math.round(m * 60) + " second" : m + " minute");
function autoFilm(t) {
  if (t.channel != "WhatsApp") return "";
  let p = t.pilot,
    on = p && !p.stop,
    w = p && t.plan,
    long = p && (p.minutes || p.length),
    file = p?.step == "demo" ? t.video : p?.step == "send" ? t.clean : "",
    ready = p?.stop && !t.job && file && p.ok != file ? file : "",
    line = (k, v) => (v ? "<span><b>" + k + ":</b> " + esc(v) + "</span>" : "");
  return (
    (p
      ? '<div class="notice stack" role="status"><span><b>Auto film:</b> ' + esc(p.stop ? "ruka hua hai, " + p.stop : pilotText[p.step]) + "</span>" +
        (w ? line("Kahani", (p.step != "photo" && t.idea) || w.idea) + line("Kaun", w.people.join(", ")) : "") +
        line("Banana hai", p.kind ? (p.kind == "demo" ? "10 second ka demo" : "poori film") : "") +
        line("Duration", long && p.kind != "demo" ? filmLength(long) : "") +
        (w
          ? line("Payment", t.price ? money(t.paid) + " / " + money(t.price) + (w.paid_for ? " · " + w.paid_for : "") : "abhi nahi likhi, video ban kar ruki rahegi") +
            line("Hum bhej chuke", w.sent) +
            line("Kami", w.missing)
          : "") +
        (w && p.kind != "demo" && !t.scenes?.length ? B("pilotLength", "Duration badlo", "refresh-cw", "outline smallBtn") : "") +
        (ready
          ? (CLOUD ? "" : '<video controls playsinline preload="metadata" src="' + esc(uri(t, ready)) + '" style="width:100%;max-height:420px;border-radius:12px;background:#000"></video>') +
            ((S.payments || []).some((x) => x.chat == t.id && x.auto) ? "<span>Payment screenshot se khud likhi gayi thi. Bhejne se pehle apne account mein paise dekh lein.</span>" : "") +
            B("pilotSend", "Theek hai, customer ko bhej dein", "send", "primary")
          : "") +
        (p.step == "draw" && !t.sheets?.length && !t.job && !CLOUD ? B("faces", "Chehre chunein", "users", "primary smallBtn") : "") +
        "</div>"
      : "") +
    (p ? "" : B("payGo", "Payment aa gayi: sab check karke banao", "wallet", t.job ? "outline" : "primary", t.id)) +
    (!p && t.paid ? "" : B("pilot", on ? "Auto film roko" : p ? "Auto film aage chalao" : "Client tayyar hai: video banao", on ? "x" : "film", !p || on || t.job ? "outline" : "primary"))
  );
}
function helper(t) {
  if (t.stage == "Closed" || t.channel == "Test" || t.channel == "By hand") return "";
  if (t.checking) return '<div class="notice" role="status">Chat dekh raha hun, thora intezar karein…</div>';
  let a = t.advice,
    photos = t.photos || [];
  return (
    autoFilm(t) +
    (a
      ? '<div class="notice stack"><b>Agla qadam' +
        (a.count != t.messages.length ? " (is ke baad naye messages aaye hain)" : "") +
        "</b><span>" +
        esc(a.status) +
        "</span>" +
        (a.message ? "<i>" + esc(a.message) + "</i>" : "") +
        '<div class="actions">' +
        B("advice", nextLabel[a.next], "check", "primary smallBtn", a.next) +
        (a.next == "wait" ? "" : B("advice", "Rehne do", "x", "outline smallBtn", "skip")) +
        "</div></div>"
      : "") +
    (t.job ? "" : B("photos", "Photos aur videos check karo", "image", "outline")) +
    (photos.length
      ? '<div class="stack">' +
        photos
          .map(
            (p) =>
              '<div class="row">' +
              (CLOUD || !p.file ? "" : '<img src="' + esc(uri(t, p.file)) + '" alt="Customer ki photo" style="width:52px;height:64px;object-fit:cover;border-radius:8px">') +
              "<small>" +
              (p.video ? "Video se · " : "") +
              (p.faults.length
                ? '<b class="red">Theek nahi:</b> ' + esc(p.faults.join(", "))
                : "<b>Theek hai</b>" + (p.faces.length > 1 ? " · " + p.faces.length + " chehre" : "")) +
              "</small></div>",
          )
          .join("") +
        "</div>" +
        B("askPhoto", "Behtar photo maango", "message-circle", "outline")
      : "") +
    characters(t) +
    (t.job ? "" : B("plan", t.sheets?.length ? "Naye sire se shuru karo" : "Video banao", "film", t.sheets?.length ? "outline" : "primary"))
  );
}
function planForm(t) {
  let faces = (t.photos || []).flatMap((p) => p.faces.map((f) => [f, p.faults.length])),
    names = t.plan?.people || t.cast || (t.kid ? [t.kid] : []);
  if (!faces.length)
    return modal("Video banao", "<p>Is chat mein abhi koi saaf chehra nahi mila. Pehle customer se photo mangwa lein.</p>" + B("askPhoto", "Photo maango", "message-circle", "primary"));
  if (CLOUD && faces.length > 1)
    return modal("Video banao", "<p>Chehre chunne ke liye yeh button Mac wale tool mein dabayein. Customers ki photos web par nahi jatin.</p>");
  let best = [...faces].reverse().find((f) => !f[1]) || faces[faces.length - 1],
    rows = Math.min(4, Math.max(1, names.length) + (faces.length > names.length ? 1 : 0));
  modal(
    "Video banao",
    form(
      "make",
      (t.plan?.missing ? '<div class="notice">' + esc(t.plan.missing) + "</div>" : "") +
        area("idea", "Main ne yeh kahani samjhi hai, chahein to badal dein", t.plan?.idea || t.idea || t.story || "") +
        stylePicker(t) +
        Array.from({ length: faces.length == 1 ? 1 : rows }, (_, i) =>
          '<fieldset class="stack" style="border:0;padding:0;margin:0">' +
          field("name" + i, i < Math.max(1, names.length) ? "Naam " + (i + 1) : "Aur koi (zaroori nahi)", names[i] || "") +
          (CLOUD
            ? ""
            : '<div class="row" style="flex-wrap:wrap">' +
              faces
                .map(
                  ([f, bad]) =>
                    '<label style="width:62px;text-align:center"><img src="' +
                    esc(uri(t, f)) +
                    '" alt="Chehra" style="width:60px;height:76px;object-fit:cover;border-radius:8px;' +
                    (bad ? "opacity:.5" : "") +
                    '"><input type="radio" name="face' +
                    i +
                    '" value="' +
                    esc(f) +
                    '"' +
                    (names.length < 2 && !i && f == best[0] ? " checked" : "") +
                    "></label>",
                )
                .join("") +
              "</div>") +
          "</fieldset>",
        ).join("") +
        (S.flow && !CLOUD && faces.length > 1 ? '<label class="inline"><input type="checkbox" name="more">Sab photos isi ek shakhs ki hain</label>' : "") +
        (S.flow
          ? "<p>Pehle do characters banenge (muft, 5 minute), jo zyada mile woh chun lein. Aap OK karein ge, phir 10 second ka demo (30 credits). Customer ko khud kuch nahi jayega.</p>"
          : "<p>10 second ka demo banega (25 Fazita credits). Ban kar pehle aap ko dikhega, customer ko khud nahi jayega.</p>"),
      S.flow ? "Character banao" : "Banana shuru karo",
      "film",
    ),
  );
  $("#make").dataset.single = CLOUD || faces.length == 1 ? best[0] : "";
}
async function whenRead(chat) {
  for (let i = 0; i < 120; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    await refresh(true);
    let t = S.chats.find((x) => x.id == chat);
    if (!t?.checking) return t;
  }
}
const kinds = ["JazzCash", "Easypaisa", "SadaPay", "NayaPay", "Raast", "Bank", "Cash", "Doosra"];
const accName = (a) => a.kind + (a.holder ? " · " + a.holder : "");
const accLabel = (k) => {
  let a = (S.accounts || []).find((x) => x.id == k);
  return a ? accName(a) : "Account nahi likha";
};
const accSelect = (l, none = "") =>
  "<label>" +
  esc(l) +
  '<select name="account">' +
  (none ? '<option value="">' + esc(none) + "</option>" : "") +
  (S.accounts || [])
    .map((a) => '<option value="' + a.id + '">' + esc(accName(a)) + "</option>")
    .join("") +
  "</select></label>";
const sum = (a) => a.reduce((n, x) => n + Number(x.amount || 0), 0);
const phoneOf = (t) => t.phone || "Number nahi mila";
function finance() {
  let accounts = S.accounts || [],
    payments = S.payments || [],
    expenses = S.expenses || [],
    month = (a) => a.filter((x) => inThisMonth(x.time)),
    income = sum(month(payments)),
    spend = sum(month(expenses)),
    dp = S.daily_profit || {},
    tools = Object.entries(S.spent?.tools || {}),
    due = orders().filter((t) => t.channel != "Test" && t.paid && t.price > t.paid);
  let periodRow = (lbl, b) =>
    '<div class="item"><div class="fill"><b>' +
    esc(lbl) +
    '</b><small>Aaye ' +
    esc(money(b?.income || 0)) +
    " · Kharcha " +
    esc(money(b?.expenses || 0)) +
    (b?.ad_spend ? " · Ads " + esc(money(b.ad_spend)) : "") +
    " · " +
    esc(String(b?.orders || 0)) +
    " payments</small> " +
    (b?.wallets && Object.keys(b.wallets).length
      ? "<small>" +
        Object.entries(b.wallets)
          .map(([w, v]) => esc(w + ": " + money(v)))
          .join(" · ") +
        "</small>"
      : "") +
    '</div><div class="actions"><b class="' +
    ((b?.profit || 0) >= 0 ? "" : "red") +
    '">' +
    esc(money(b?.profit || 0)) +
    "</b></div></div>";
  const fd = S.finance_days || { wallets: [], days: {}, total: { sale: 0, count: 0, expense: 0, profit: 0, wallets: {} }, today: "" },
    fdDays = Object.keys(fd.days || {}).reverse(),
    fdLine = (lbl, row, cls = "") =>
      '<tr class="' + cls + '"><td>' + lbl + "</td><td><b>" + esc(money(row.sale || 0)) + "</b></td>" +
      (fd.wallets || []).map((w) => "<td>" + esc(row.wallets?.[w] ? money(row.wallets[w]) : "—") + "</td>").join("") +
      "<td>" + (row.count || 0) + "</td><td>" + esc(money(row.expense || 0)) + '</td><td class="' + ((row.profit || 0) < 0 ? "red" : "") + '"><b>' + esc(money(row.profit || 0)) + "</b></td></tr>",
    finDaysBox = fdDays.length
      ? box(
          title(
            "Din ba din, account ke hisab se",
            !CLOUD && S.customer_data?.at && S.customer_data?.has_xlsx
              ? '<a class="btnLink" href="customer-data/Customers.xlsx" download>' + I("download") + "Excel file</a>"
              : "",
          ) +
            '<div class="dashTable"><table><thead><tr><th>Din</th><th>Kul sale</th>' +
            (fd.wallets || []).map((w) => "<th>" + esc(w) + "</th>").join("") +
            "<th>Payments</th><th>Kharcha</th><th>Bachat</th></tr></thead><tbody>" +
            fdLine("<b>Total</b>", fd.total || {}, "on") +
            fdDays.slice(0, 31).map((d) => fdLine(esc(d == fd.today ? "Aaj (" + d + ")" : d), fd.days[d])).join("") +
            "</tbody></table></div>",
        )
      : "";
  return (
    '<div class="stack">' +
    receiptBox() +
    finDaysBox +
    (dp.today
      ? box(
          title(
            "Aaj, Kal aur Total Bachat",
            dp.daily_ad_spend ? tag("Daily Ads: " + money(dp.daily_ad_spend), "blue") : "",
          ) +
            periodRow("Aaj (Today)", dp.today) +
            periodRow("Kal (Yesterday)", dp.yesterday) +
            periodRow("Is Mahine (This Month)", dp.month) +
            periodRow("Total Ab Tak", dp.total),
        )
      : "") +
    box(
      title(
        "Is mahine ka hisab",
        tag(new Date().toLocaleString("en-GB", { month: "long", year: "numeric" }), "violet"),
      ) +
        '<div class="stats money-stats">' +
        [
          ["wallet", "green", money(income), "Paise aaye", "Total ab tak " + money(sum(payments))],
          ["banknote", "amber", money(spend), "Kharcha", "Total ab tak " + money(sum(expenses))],
          ["megaphone", "blue", money(dp.month?.ad_spend), "Ads ka kharcha", "Total ab tak " + money(dp.total?.ad_spend)],
          [
            "sparkles",
            "violet",
            amt(tools.reduce((n, [, x]) => n + x.month, 0)),
            "Video credits",
            "Is mahine, " + tools.reduce((n, [, x]) => n + x.clips, 0) + " clips ab tak",
          ],
        ]
          .map(
            ([ic, cl, val, h, sub]) =>
              '<div class="metric"><div class="row">' +
              tile(ic, cl) +
              "<small>" +
              esc(h) +
              '</small></div><div class="amount' +
              '">' +
              val +
              "</div><small>" +
              esc(sub) +
              "</small></div>",
          )
          .join("") +
        '</div><div class="bachat between' + (dp.month?.profit < 0 ? " loss" : "") + '"><div><b>Bachat</b><small>Is mahine aaye paise, kharcha aur ads nikaal kar</small></div><div class="amount">' +
        esc(money(dp.month ? dp.month.profit : income - spend)) +
        "</div></div>",
    ) +
    videoCredits(tools) +
    box(
      title("Mere accounts", B("addAccount", "Account add karein", "plus", "primary")) +
        (accounts.length
          ? accounts
              .map((a) => {
                let got = sum(payments.filter((p) => p.account == a.id)),
                  out = sum(expenses.filter((x) => x.account == a.id));
                return (
                  '<div class="item"><div class="row">' +
                  tile("wallet", "green") +
                  '<div class="fill"><b class="clip">' +
                  esc(accName(a)) +
                  "</b><small class=\"clip\">" +
                  esc((a.number || "Number nahi likha") + (a.show ? " · customer ko bheja jata hai" : "")) +
                  "</small><small class=\"clip\">Aaye " +
                  esc(money(got)) +
                  " · Kharch " +
                  esc(money(out)) +
                  '</small></div></div><div class="actions"><b>' +
                  esc(money(got - out)) +
                  "</b>" +
                  B("accountShow", a.show ? "Bot ko number dene se rokein" : "Bot yeh number de", null, "link", a.id) +
                  (got || out ? "" : B("removeAccount", "Hatayein", "x", "link", a.id)) +
                  "</div></div>"
                );
              })
              .join("")
          : empty(
              "wallet",
              "Pehle apna account add karein",
              "JazzCash, SadaPay, bank ya cash. Phir har payment isi account mein likhi jayegi.",
            )),
    ) +
    box(
      title("Kis ne kitne paise diye", B("pickOrder", "Payment likhein", "plus", "primary")) +
        "<p>Paise pehle apni app mein dekh lein, screenshot par na likhein.</p>" +
        (payments.length
          ? payments
              .map(
                (p) =>
                  '<div class="item"><div class="row"><div class="fill"><b class="clip">' +
                  esc(p.name + " · " + phoneOf(p)) +
                  "</b><small class=\"clip\">" +
                  esc(accLabel(p.account) + " · " + time(p.time) + (p.ref ? " · ID " + p.ref : "") + (p.auto ? " · screenshot se khud likhi" : "")) +
                  '</small><small class="clip">Order: ' +
                  esc(p.order) +
                  '</small></div></div><div class="actions"><b>' +
                  esc(money(p.amount)) +
                  "</b>" +
                  (S.chats.some((t) => t.id == p.chat) ? B("chat", "Chat", "arrow-right", "link", p.chat) : "") +
                  B("removePayment", "Hatayein", "x", "link", p.id) +
                  "</div></div>",
              )
              .join("")
          : '<p class="muted">Abhi koi payment nahi likhi.</p>'),
    ) +
    (due.length
      ? box(
          title("Baqi paise lene hain", tag(due.length + " order", "amber")) +
            due
              .map((t) =>
                row(
                  t,
                  money(t.price - t.paid) + " baqi · " + phoneOf(t),
                  (t.channel == "By hand" ? "" : B("remind", "Yaad dilayein", "bell", "outline smallBtn", t.id)) + B("paid", "Payment likhein", "wallet", "outline smallBtn", t.id),
                ),
              )
              .join(""),
        )
      : "") +
    '<div class="grid">' +
    box(
      title("Kharcha likhein") +
        form(
          "expense",
          field("name", "Kharchay ka naam", "", "text", "Jaise: Internet, credits", true) +
            field("amount", "Raqam (PKR)", "", "number", "500", true) +
            accSelect("Kis account se", "Account nahi likhna"),
          "Kharcha save karein",
          "plus",
        ),
    ) +
    box(
      title("Kharchay", tag(expenses.length + " total")) +
        (expenses.length
          ? expenses
              .map(
                (x) =>
                  '<div class="item"><div class="fill"><b class="clip">' +
                  esc(x.name) +
                  "</b><small>" +
                  esc(time(x.time) + (x.account ? " · " + accLabel(x.account) : "")) +
                  '</small></div><div class="actions"><b>' +
                  esc(money(x.amount)) +
                  "</b>" +
                  B("removeExpense", "Hatayein", "x", "link", x.id) +
                  "</div></div>",
              )
              .join("")
          : '<p class="muted">Abhi koi kharcha nahi likha.</p>'),
    ) +
    "</div></div>"
  );
}
// Payment screenshots found in the chats; the owner decides, the picture stays next to the numbers.
function receiptBox() {
  let rows = S.receipts || [];
  if (CLOUD || !rows.length) return "";
  return box(
    title("Naye payment screenshots", tag(rows.length + " check karein", "amber")) +
      "<p>Yeh screenshots aap khud dekhein. Pehle apni app mein paise dekhein, phir likhein.</p>" +
      rows
        .map((r) => {
          let t = S.chats.find((x) => x.id == r.chat);
          return t
            ? '<div class="item"><div class="row"><img src="' +
                esc(uri(t, r.id)) +
                '" alt="Receipt" data-a="viewPhoto" data-v="' +
                esc(uri(t, r.id)) +
                '" style="width:52px;height:64px;object-fit:cover;border-radius:8px;cursor:pointer"><div class="fill"><b class="clip">' +
                esc(t.name + " · " + phoneOf(t)) +
                "</b><small>" +
                esc((r.amount ? money(r.amount) : "Raqam saaf nahi parhi gayi") + " · " + time(r.time) + (r.ref ? " · ID " + r.ref : "")) +
                "</small>" +
                (r.warn ? '<div>' + tag(r.warn, "red") + "</div>" : "") +
                '</div></div><div class="actions">' +
                B("receiptPay", "Paise aa gaye", "check", "primary smallBtn", r.id) +
                B("receiptNo", "Hatayein", "x", "link", r.id) +
                "</div></div>"
            : "";
        })
        .join(""),
  );
}
// Which tool made which video, and how many credits it took.
function videoCredits(tools) {
  const items = S.spent?.items || [],
    left = S.fazita?.left,
    line = (i) =>
      '<div class="item"><div class="fill"><b class="clip">' +
      esc(i.name) +
      "</b><small>" +
      esc(Object.entries(i.tools).map(([t, n]) => t + ": " + amt(n)).join(" · ") + " · " + i.clips + " clips · " + time(i.time)) +
      '</small></div><div class="actions"><b>' +
      amt(i.credits) +
      "</b>" +
      (i.chat ? B("chat", "Chat", "arrow-right", "link", i.chat) : "") +
      "</div></div>";
  return box(
    title("Kaun si video kis se bani", tag(items.length + " videos", "violet")) +
      (tools.length
        ? tools
            .map(
              ([t, x]) =>
                '<div class="item"><div class="fill"><b>' +
                esc(t) +
                "</b><small>Aaj " + amt(x.today) + " · Is mahine " + amt(x.month) + " · " + x.clips + " clips" +
                (t == "Fazita" && left != null ? " · " + amt(left) + " baqi (" + esc(time(S.fazita.time)) + ")" : "") +
                '</small></div><div class="actions"><b>' + amt(x.total) + " credits</b></div></div>",
            )
            .join("") +
          '<div class="line"></div>' +
          items.slice(0, 10).map(line).join("") +
          (items.length > 10 ? "<details><summary>Baqi " + (items.length - 10) + " videos</summary>" + items.slice(10).map(line).join("") + "</details>" : "")
        : '<p class="muted">Abhi koi video nahi bani.</p>'),
  );
}
let custom = "Sab";
// How far the customers come, from the first message to the payment.
function journey(all) {
  const n = (f) => all.filter(f).length,
    paid = n((t) => t.paid),
    cost = S.daily_profit?.total?.ad_spend || 0,
    waits = all
      .map((t) => {
        let i = t.messages.findIndex((m) => m.who == "Parent"),
          a = i < 0 ? null : t.messages.slice(i).find((m) => ["Bot", "You"].includes(m.who));
        return a ? Math.max(0, a.time - t.messages[i].time) : null;
      })
      .filter((x) => x != null)
      .sort((a, b) => a - b),
    wait = waits[Math.floor(waits.length / 2)],
    cell = (h, v, sub) => '<div class="metric"><small>' + esc(h) + '</small><div class="amount">' + esc(v) + "</div><small>" + esc(sub) + "</small></div>",
    part = (x) => (all.length ? Math.round((x / all.length) * 100) : 0) + "% customers",
    photo = n((t) => t.photo || t.photos?.length || t.messages.some((m) => m.who == "Parent" && m.text == "Photo received")),
    demo = n((t) => t.video || t.sheets?.some(Boolean));
  return box(
    title("Pehle message se payment tak") +
      '<div class="stats money-stats">' +
      cell("Message aaya", all.length, wait == null ? "" : "Pehla jawab: " + (wait < 60 ? "1 minute se kam" : Math.round(wait / 60) + " minute")) +
      cell("Photo di", photo, part(photo)) +
      cell("Character ya demo bana", demo, part(demo)) +
      cell("Paise diye", paid, part(paid) + (paid && cost && !isManager() ? " · ads " + money(cost / paid) + " har ek par" : "")) +
      "</div>",
  );
}
// Every customer with number, name and wish; the Mac also keeps it as files after every message.
function customers() {
  const all = S.chats.filter((t) => t.channel != "Test"),
    b = S.backup || {},
    filters = {
      Sab: () => true,
      "Paid": (t) => t.paid,
      "Paise baqi": (t) => t.price > t.paid && t.paid,
      "Abhi paise nahi diye": (t) => !t.paid,
    },
    shown = all.filter(filters[custom]).sort((x, y) => (custom == "Paid" ? y.paid - x.paid : 0));
  return (
    '<div class="stack">' +
    box(
      title(
        "Customers ka record",
        CLOUD
          ? tag(all.length + " customers", "violet")
          : '<div class="actions"><a class="btn primary" href="customers.csv" download="customers.csv">' + I("download") + 'Excel file (CSV)</a><a class="btn outline" href="customers.json" download="customers.json">' + I("download") + "Poori chats (JSON)</a></div>",
      ) +
        (b.error
          ? '<p class="red">Backup nahi bana: ' + esc(b.error) + "</p>"
          : "<p>" +
            (b.time ? b.count + " customers mehfooz. Aakhri backup: " + esc(time(b.time)) + ". " : "") +
            "Har message ke baad khud banta hai, credit nahi lagta." +
            (b.second ? " Doosri copy TB Drive par bhi hai." : b.second === false ? ' <span class="red">TB Drive wali copy nahi bani, drive check karein.</span>' : "") +
            "</p>"),
    ) +
    journey(all) +
    '<div class="actions">' +
    Object.entries(filters)
      .map(([k, f]) => B("custom", k + " (" + all.filter(f).length + ")", null, k == custom ? "primary" : "outline", k))
      .join("") +
    "</div>" +
    box(
      shown
        .map(
          (t) =>
            '<div class="item"><div class="fill"><b class="clip">' +
            esc((/^[+\d\s]+$/.test(t.name) ? "Naam nahi bataya" : t.name) + " · " + phoneOf(t)) +
            "</b><small>" +
            esc(t.want || "Abhi kuch nahi bataya") +
            '</small></div><div class="actions">' +
            (t.paid && !isManager() ? tag("Paid " + money(t.paid), "green") : "") +
            tag(t.stage) +
            openBtn(t) +
            "</div></div>",
        )
        .join("") || '<p class="muted">Yahan koi customer nahi.</p>',
    ) +
    "</div>"
  );
}
function followPage() {
  let all = followUps(),
    card = (f) => {
      let t = S.chats.find((x) => x.id == f.chat);
      return (
        '<div class="item"><div class="fill"><b>' +
        esc(f.name) +
        (t && phoneOf(t) != f.name ? " · " + esc(phoneOf(t)) : "") +
        "</b> " +
        (t?.paid ? tag("Premium", "green") : "") +
        tag(f.due_label, isDue(f) ? "red" : "amber") +
        "<p>" +
        esc(f.reason) +
        "</p><small>Message: " +
        esc(f.message) +
        "</small>" +
        (f.error ? '<p style="color:var(--red)">' + esc(f.error) + "</p>" : "") +
        '</div><div class="actions">' +
        (t ? openBtn(t) : "") +
        B("followupSend", "Yeh message bhejein", "send", "primary smallBtn", f.id) +
        B("followupDone", "Ho gaya", "check", "outline smallBtn", f.id) +
        B("followupRemove", "Hatayein", "x", "link", f.id) +
        "</div></div>"
      );
    },
    group = (h, a, none, which) => box(title(h, a.length
      ? B("followupAll", S.followups_left ? "Bhej raha hun, " + S.followups_left + " baqi…" : "Sab ko bhejein (" + a.length + ")", "send", which == "due" ? "primary smallBtn" : "outline smallBtn", which)
      : tag("0 customers")) + (a.map(card).join("") || '<p class="muted">' + none + "</p>"));
  return (
    '<div class="stack">' +
    group("Abhi rabta karein", all.filter(isDue), "Abhi kisi ka waqt nahi hua.", "due") +
    group("Baad mein", all.filter((f) => !isDue(f)), 'Jab customer kahe "kal banwaunga", "shaam ko payment karunga" ya "account nahi chal raha", woh yahan khud aa jata hai.', "later") +
    "<small>Customer payment kar de to yahan se khud hat jata hai. Message sirf aap ke button dabane par jata hai: aik ko, ya Sab ko bhejein se sab ko, beech mein chand second ke waqfe se.</small></div>"
  );
}
function list(kind) {
  let a = (kind == "Shortlist" ? leads() : orders()).sort(paidFirst);
  let pg = S.paid_guardian || {};
  let pc = pg.counts || {};
  return (
    '<div class="stack">' +
    (kind == "Orders" && pc.total_paid
      ? box(
          title(
            "VIP Paid Guardian",
            tag(
              pc.delayed_sla || pc.unanswered
                ? (pc.delayed_sla + pc.unanswered) + " tawajjo zaroori"
                : "Sab theek chal raha hai",
              pc.delayed_sla || pc.unanswered ? "red" : "green",
            ),
          ) +
            '<div class="actions">' +
            tag("Paid: " + pc.total_paid, "violet") +
            tag("Delivered: " + (pc.delivered || 0), "green") +
            tag("Rendering: " + (pc.active || 0), "blue") +
            (pc.delayed_sla ? tag("Delayed SLA: " + pc.delayed_sla, "red") : "") +
            (pc.unanswered ? tag("Unanswered: " + pc.unanswered, "amber") : "") +
            "</div>" +
            (pg.rows || [])
              .filter((r) => r.status != "delivered")
              .slice(0, 6)
              .map(
                (r) =>
                  '<div class="item"><div class="fill"><b>' +
                  esc(r.name) +
                  " · " +
                  esc(r.order) +
                  '</b><small>' +
                  esc(money(r.paid) + " · Wait " + r.wait + " · " + r.reason) +
                  '</small></div><div class="actions">' +
                  (r.delayed ? tag("Late", "red") : "") +
                  (r.unanswered ? tag("Jawab baqi", "amber") : "") +
                  B("given", "Mark Delivered", "check", "primary smallBtn", r.id) +
                  B("chat", "Open", "arrow-right", "link", r.id) +
                  "</div></div>",
              )
              .join(""),
        )
      : "") +
    box(
      title(
        kind == "Shortlist" ? "Waiting for you" : "Order ledger",
        tag(a.length + " total"),
      ) +
        "<p>" +
        (kind == "Shortlist"
          ? "Bot pauses on buying intent, follow-ups, and requests for a person. Open a chat and reply to take it off this list."
          : "Use your payment app to confirm funds. A screenshot never counts as payment.") +
        "</p>" +
        (a.length
          ? a
              .map((t) =>
                row(
                  t,
                  phoneOf(t) +
                    " · " +
                    (kind == "Shortlist"
                      ? t.reason
                      : money(t.paid) +
                        " / " +
                        (t.price ? money(t.price) : "Quote pending")),
                  openBtn(t) +
                    B("edit", "Details", "pencil", "outline smallBtn", t.id) +
                    (kind == "Orders"
                      ? B("paid", "Payment", "wallet", "outline smallBtn", t.id) +
                        (!t.job
                          ? (t.delivered
                              ? B("ungiven", "Delivered ✓", "check", "outline smallBtn", t.id)
                              : B("given", "Mark Delivered", "check", "primary smallBtn", t.id))
                          : "")
                      : ""),
                  kind == "Orders" ? prog(t) : "",
                ),
              )
              .join("")
          : empty(
              "star",
              kind == "Shortlist" ? "All caught up" : "No orders yet",
              "Interested customers will appear here.",
              go("Inbox"),
            )),
    ) +
    "</div>"
  );
}
function studio() {
  let ts = S.chats.filter(
    (t) => t.video || t.job || t.progress || t.sheets?.length || t.channel == "By hand",
  );
  let t = ts.find((x) => x.id == id) || ts[0];
  if (!t)
    return box(
      empty(
        "clapperboard",
        "Start with a demo",
        "A customer story and one clear portrait unlock the studio. Test it with a fictional character.",
        '<div class="actions">' +
          B("order", "Naya order", "plus", "primary") +
          B("new", "Test chat", "plus", "outline") +
          "</div>",
      ),
    );
  id = t.id;
  let ready = t.price && t.price == t.paid,
    scenes = Array.isArray(t.scenes) ? t.scenes : [],
    missing = scenes.filter((sc) => !sc.clip).length,
    chars = Boolean(t.sheets?.length && t.sheets.every(Boolean)),
    counts = chars ? [3, 4, 5, 6, 8, 10, 12, 15, 18] : [3, 4, 5, 6, 7, 8],
    defaultCount = String(counts.includes(scenes.length) ? scenes.length : 6),
    filmLabel = !scenes.length
      ? "Film banao · pehle kahani likhein"
      : missing
        ? "Film banao · " + missing + " scenes · " + missing * (chars ? 30 : 25) + " credits"
        : "Film mukammal karo";
  return (
    '<div class="stack"><div class="actions">' +
    ts
      .map((x) =>
        B(
          "studio",
          x.name,
          "user-round",
          x.id == id ? "primary" : "outline",
          x.id,
        ),
      )
      .join("") +
    '</div><div class="grid">' +
    box(
      title("10-second sample", stage(t)) +
        (S.video_styles ? '<div class="between"><b>' + styleLabel(t) + '</b>' +
          (!t.job && t.stage !== "Closed" && t.photos?.some(p => p.faces?.length)
            ? B("restyle", "Style badlein", "sparkles", "outline smallBtn", t.id) : "") + "</div>" : "") +
        (t.sheets?.length && !t.video && t.stage !== "Closed" ? characters(t, true) : "") +
        prog(t) +
        (t.video ? video(uri(t, t.video), "vframe") : "") +
        '<div class="item"><div><h3>' +
        esc(t.name) +
        "</h3><p>" +
        esc(t.story) +
        " · " +
        esc(t.channel) +
        "</p></div>" +
        openBtn(t) +
        "</div>" +
        (t.error || t.stage == "Needs review"
          ? '<p class="red">' + esc(t.error || t.reason) + "</p>"
          : "") +
        (t.video
          ? '<div class="actions">' +
            '<a class="outline" href="' +
            esc(uri(t, t.video)) +
            '" download="' +
            esc(fname(t, "demo")) +
            '">' +
            I("download") +
            "Download</a>" +
            B("redo", "Dobara banao · " + (t.sheets?.length ? 30 : 20) + " credits", "refresh-cw", "outline", t.id) +
            sendBtns(t, "video", "Send demo", false) +
            "</div>"
          : t.hero && !t.job
            ? '<div class="actions">' +
              B("redo", "Video dobara banao · " + (t.sheets?.length ? 30 : 20) + " credits", "refresh-cw", "primary", t.id) +
              "</div>"
            : ""),
    ) +
    box(
      title(
        "Poori film banao",
        tag(
          t.approved ? "Approved" : "Approval baqi",
          t.approved ? "green" : "amber",
        ),
      ) +
        prog(t) +
        '<div class="stack"><form class="stack" id="write"><h4>Step 1 · Kahani ka khayal</h4>' +
        "<label>" +
        (chars ? "Kahani ka idea" : "Kahani ka idea (naam na likhein)") +
        '<textarea rows="3" name="idea" placeholder="Jaise: Jungal mein ek chhota dinosaur khoya hua tara dhoondta hai...">' +
        esc(t.idea || "") +
        "</textarea></label>" +
        '<div class="scene-row">' +
        select(
          "count",
          "Scenes ki tadad",
          counts.map(String),
          defaultCount,
        ) +
        "<small>Har scene 10 second: 6 = 1 minute, 12 = 2 minute</small>" +
        '<div class="align-end"><button class="primary">' +
        I("wand-sparkles") +
        "Kahani likho (muft)</button></div></div>" +
        '<div class="formerror red" hidden></div></form>' +
        (S.catalog?.length
          ? '<details class="tools-details"><summary>21 Tayyar Urdu Kahaniyan (1 click mein scenes lagayein)</summary>' +
            '<form class="stack" id="applyCatalog" style="margin-top:10px">' +
            '<label>Kahani chunein<select name="movie">' +
            S.catalog
              .map(
                (m) =>
                  '<option value="' +
                  esc(m.id) +
                  '">' +
                  esc("[" + m.group + "] " + m.title) +
                  "</option>",
              )
              .join("") +
            "</select></label>" +
            '<div class="scene-row">' +
            '<label>Lambai<select name="length">' +
            '<option value="short" selected>1 minute (6 scenes)</option>' +
            '<option value="long">3 minute (18 scenes)</option>' +
            '<option value="demo">10-second demo (1 scene)</option>' +
            "</select></label>" +
            field("name", "Hero ka naam (optional)", t.kid || "", "text", "Jaise: Ali") +
            '</div><div class="actions"><button class="outline">' +
            I("sparkles") +
            'Kahani lagayein (muft)</button></div><div class="formerror red" hidden></div></form></details>'
          : "") +
        (!CLOUD
          ? '<details class="tools-details"><summary>Reference video link se kahani banao (FB / TikTok / IG / YT)</summary>' +
            '<form class="stack" id="analyzeRef" style="margin-top:10px">' +
            field("url", "Reference video link", "", "url", "https://www.tiktok.com/... ya facebook.com/...", true) +
            field("note", "Customer ki khas farmaish (optional)", "", "text", "Jaise: superhero dress, Urdu dialogue") +
            '<div class="actions"><button class="outline">' +
            I("sparkles") +
            'Style copy kar ke 6 scenes banao</button></div><div class="formerror red" hidden></div></form></details>'
          : "") +
        '<div class="line"></div>' +
        '<div><h4>Step 2 · Scenes</h4>' +
        (scenes.length
          ? '<form class="stack" id="scenes">' +
            scenes
              .map(
                (sc, j) =>
                  '<div class="scene-card" data-scene-idx="' +
                  j +
                  '"><div class="between"><b>Scene ' +
                  (j + 1) +
                  "</b>" +
                  (sc.clip
                    ? tag("Clip tayyar", "green")
                    : tag("Clip baqi", "amber")) +
                  "</div>" +
                  (sc.note
                    ? '<div class="notice amber">' + esc(sc.note) + "</div>"
                    : "") +
                  (sc.change ? "<small>Tabdeeli: " + esc(sc.change) + "</small>" : "") +
                  (sc.clip && !t.job ? '<div class="actions">' + B("rescene", "Yeh scene badlo", "refresh-cw", "outline smallBtn", String(j)) + "</div>" : "") +
                  '<div class="scene-row"><label>Title<input autocomplete="off" data-sf="title" value="' +
                  esc(sc.title || "") +
                  '"></label><label>Place<input autocomplete="off" data-sf="place" value="' +
                  esc(sc.place || "") +
                  '"></label></div><label>Action<textarea rows="2" data-sf="action">' +
                  esc(sc.action || "") +
                  '</textarea></label><div class="scene-row"><label>Urdu<textarea rows="3" dir="auto" data-sf="urdu">' +
                  esc(sc.urdu || "") +
                  '</textarea></label><label>Roman Urdu line<input autocomplete="off" data-sf="line" value="' +
                  esc(sc.line || "") +
                  '"></label></div></div>',
              )
              .join("") +
            '<div class="actions"><button class="outline">' +
            I("save") +
            'Save kahani</button></div><div class="formerror red" hidden></div></form>'
          : '<p class="muted">Pehle Step 1 mein idea likhein aur "Kahani likho (muft)" dabayein.</p>') +
        '</div><div class="line"></div>' +
        '<div class="stack"><h4>Step 3 · Manzoori aur film</h4>' +
        (chars ? "<p>Kahani parh lein, phir film banayein. Har scene 4 se 6 minute leta hai. Jo scene pasand na aaye, neeche Timeline mein Remove karke dobara Film banao dabayein, sirf woh dobara banega.</p>" : "") +
        '<div class="between">' +
        (chars ? "" : tag(
          t.approved
            ? "Cartoon aur kahani manzoor hai"
            : "Order details mein manzoori dein",
          t.approved ? "green" : "amber",
        )) +
        B("edit", "Order details", "pencil", "outline", t.id) +
        '</div><div class="actions">' +
        (t.job ? "" : B("captions", "Captions (film par likhai): " + (t.nocaps ? "band" : "on"), "message-circle", "outline")) +
        (scenes.length
          ? B("produce", filmLabel, "film", "primary", "Scenes")
          : '<button type="button" class="primary" disabled>' +
            I("film") +
            esc(filmLabel) +
            "</button>") +
        "</div></div>" +
        '<details class="tools-details"><summary>Doosre tools</summary><div class="stack" style="margin-top:12px">' +
        (t.prompt ? "<pre>" + esc(t.prompt) + "</pre>" : "") +
        '<div class="actions">' +
        (t.prompt ? B("copy", "Copy prompt", "copy", "outline", t.prompt) : "") +
        (t.video
          ? '<a class="outline" href="' +
            esc(uri(t, "cartoon.jpg")) +
            '" download="character.jpg">' +
            I("download") +
            "Cartoon</a>"
          : "") +
        link("https://labs.google/fx/tools/flow", "Open Flow") +
        B("produce", "Omni Flash", "sparkles", "outline", "Omni") +
        B("produce", "Kling · fal", "sparkles", "outline", "Kling") +
        B("import", "Import clip", "upload", "outline") +
        "</div><p>Flow website uses manual export and import. Omni API is separate. Imported clips must be cartoons.</p></div></details></div>",
    ) +
    "</div>" +
    box(
      title("Timeline", B("produce", "Build film", "film", "primary", "Film")) +
        prog(t) +
        '<div class="arch">' +
        t.clips
          .map(
            (f, j) =>
              "<div>" +
              video(uri(t, f), "vframe") +
              '<div class="between"><b>Scene ' +
              (j + 1) +
              "</b>" +
              B("removeClip", "Remove", "x", "link", f) +
              "</div></div>",
          )
          .join("") +
        "</div>" +
        (t.clips.length
          ? ""
          : "<p>Add clips in story order. Build creates a watermarked proof and a locked clean film.</p>"),
    ) +
    (t.proof
      ? '<div class="grid">' +
        box(
          title("Review copy") +
            video(uri(t, t.proof), "vframe") +
            '<div class="actions" style="margin-top:12px"><a class="outline" href="' +
            esc(uri(t, t.proof)) +
            '" download="' +
            esc(fname(t, "proof")) +
            '">' +
            I("download") +
            "Download</a>" +
            sendBtns(t, "proof", "Send sample", true) +
            "</div>",
        ) +
        box(
          title("Clean delivery", tag(money(t.paid) + " verified", "green")) +
            (ready
              ? video(uri(t, t.clean), "vframe") +
                '<div class="actions" style="margin-top:12px"><a class="outline" href="' +
                esc(uri(t, t.clean)) +
                '" download="' +
                esc(fname(t, "film")) +
                '">' +
                I("download") +
                "Download</a>" +
                sendBtns(t, "clean", "Send clean film", true) +
                (t.account == "web" ? B("sendHd", "HD file bhejein", "send", "outline") : "") +
                "</div>"
              : "<p>Verify the full payment to unlock delivery.</p>" +
                B("paid", "Payment likhein", "wallet", "outline", t.id)),
        ) +
        "</div>"
      : "") +
    "</div>"
  );
}
const manager = "https://adsmanager.facebook.com/adsmanager/manage/campaigns";
const studioPage = () => S.settings.page === "61597924989802";
function facebookLink() {
  if (studioPage())
    return link(
      "https://www.facebook.com/KidsMagicalWorldStudio/",
      "Kids Magical World",
    );
  if (S.settings.page)
    return link(
      "https://www.facebook.com/profile.php?id=" +
        encodeURIComponent(S.settings.page),
      "Open Page",
    );
  return link("https://www.facebook.com/pages/create", "Create Page");
}
function brandAssets() {
  if (!studioPage()) return "";
  return box(
    title("Page branding", tag("@KidsMagicalWorldStudio", "violet")) +
      '<div class="grid wide"><div><img alt="Kids Magical World Facebook cover" src="kmw-cover.png" style="display:block;width:100%;border-radius:14px"></div><div class="stack"><div class="row"><img src="kmw-profile.png" alt="Dragon" class="avatar"><b>Kids Magical World</b></div><div class="actions"><a href="kmw-cover.png" download="KMW-Cover.png">Cover ↓</a><a href="kmw-profile.png" download="KMW-Profile.png">Profile ↓</a><a href="kmw-welcome.png" download="KMW-Welcome.png">Poster ↓</a></div><div class="actions">' +
      B(
        "copy",
        "Copy welcome caption",
        "copy",
        "outline",
        "Agar aapka bacha ek din ke liye superhero ban jaye, toh sab se pehle kya karega? \u2728\n\nKisi nanhe dinosaur ko uski ammi se milayega ya apna birthday chaand par manayega? Kids Magical World mein hum aapke bachay ki pasand ko uski apni cartoon film mein badalte hain.\n\n\ud83c\udfac 10-second demo ke liye Messenger par DEMO likhein aur batayein ke aapke bachay ko kya pasand hai.\n\nBachay ki photo comments mein share na karein. Photo sirf parent ya guardian ki ijazat se private inbox mein lete hain.\n\n#KidsMagicalWorld #CartoonStories\n",
      ) +
      link(
        "https://business.facebook.com/latest/inbox/all?asset_id=61597924989802",
        "Meta Inbox",
      ) +
      "</div></div></div>",
  );
}
// What the ads cost per day, read from the Ads Manager or written by hand.
function adCosts() {
  const rows = S.spent?.ads || [],
    r = S.spent?.read || {},
    total = (src) => rows.filter((x) => x.source == src).reduce((n, x) => n + x.spend, 0),
    msgs = rows.reduce((n, x) => n + (x.messages || 0), 0),
    all = rows.reduce((n, x) => n + x.spend, 0),
    today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  return box(
    title("Ads ka kharcha", tag("Total " + money(all), "blue")) +
      '<div class="stats money-stats">' +
      [
        ["megaphone", "blue", money(total("Facebook")), "Facebook / Instagram"],
        ["megaphone", "violet", money(total("TikTok")), "TikTok"],
        ["messages-square", "green", amt(msgs), "Messages aaye"],
        ["wallet", "amber", msgs ? "Rs " + (total("Facebook") / msgs).toFixed(1) : "-", "Ek message ka kharcha"],
      ]
        .map(([ic, cl, v, h]) => '<div class="metric"><div class="row">' + tile(ic, cl) + "<small>" + esc(h) + '</small></div><div class="amount">' + v + "</div></div>")
        .join("") +
      "</div>" +
      (r.can && !CLOUD
        ? r.busy
          ? "<p>" + tag("Parh raha hoon…", "amber") + "</p>"
          : form("adread", field("account", "Facebook ad account number", r.account, "text", "", true), "Abhi taaza karein", "refresh-cw")
        : "") +
      (r.error ? '<p class="red">' + esc(r.error) + "</p>" : r.time ? "<small>Aakhri dafa parha: " + esc(time(r.time)) + "</small>" : "") +
      (rows.length
        ? rows
            .map(
              (x) =>
                '<div class="item"><div class="fill"><b class="clip">' +
                esc(x.day + " · " + x.source) +
                "</b><small>" +
                esc(x.name + (x.messages ? " · " + x.messages + " messages" : "") + (x.views ? " · " + amt(x.views) + " views" : "")) +
                '</small></div><div class="actions"><b>' +
                money(x.spend) +
                "</b>" +
                B("removeAdspend", "Hatayein", "x", "link", x.id) +
                "</div></div>",
            )
            .join("")
        : '<p class="muted">Abhi kuch nahi likha.</p>') +
      "<details><summary>Khud likhein</summary>" +
      form(
        "adspend",
        field("day", "Tareekh", today, "date", "", true) +
          select("source", "Kahan", ["Facebook", "TikTok", "Doosra"]) +
          field("amount", "Raqam (PKR)", "", "number", "500", true) +
          field("messages", "Kitne messages aaye", "", "number", "0") +
          field("name", "Ad ka naam", "", "text", "Marzi ho to"),
        "Save karein",
        "plus",
      ) +
      "</details>",
  );
}
function ads() {
  let a = S.ads;
  return (
    '<div class="stack">' +
    adCosts() +
    box(
      title(
        "Facebook campaigns",
        CLOUD ? "" : B("sync", "Sync Meta", "refresh-cw", "outline"),
      ) +
        (S.syncerror ? '<p class="red">' + esc(S.syncerror) + "</p>" : "") +
        '<div class="actions">' +
        facebookLink() +
        link(manager, "Ads Manager") +
        (CLOUD ? "" : go("Connections", "Connect Meta")) +
        (CLOUD ? "" : B("adpreview", "Play ad draft", "play", "primary")) +
        "</div>" +
        (a
          ? '<div class="line"></div><p>' +
            esc(a.name) +
            " · Last 7 days · Synced " +
            time(a.time) +
            "</p>" +
            a.rows
              .map(
                (r) =>
                  '<div class="item"><div class="fill"><b>' +
                  esc(r.name) +
                  "</b> " +
                  tag(
                    r.effective_status,
                    r.effective_status == "ACTIVE" ? "green" : "amber",
                  ) +
                  "<p>" +
                  esc(a.currency) +
                  " " +
                  amt(r.spend) +
                  " spent · " +
                  amt(r.views) +
                  " impressions · " +
                  amt(r.clicks) +
                  " clicks · " +
                  amt(r.messages) +
                  " chats</p></div>" +
                  (!CLOUD && r.status == "ACTIVE"
                    ? B("pause", "Pause", "pause", "outline", r.id)
                    : "") +
                  "</div>",
              )
              .join("")
          : "<p>No data synced. Connect your authorized ad account to see spend, impressions, clicks, and message starts.</p>"),
    ) +
    brandAssets() +
    '<div class="grid">' +
    box(
      title("New campaign brief", tag("Local draft", "violet")) +
        form(
          "draft",
          field("name", "Campaign name") +
            select("channel", "Message destination", [
              "WhatsApp",
              "Messenger",
            ]) +
            field(
              "audience",
              "Audience and location",
              "",
              "text",
              "Parents · city, country",
            ) +
            '<div class="grid">' +
            field("budget", "Daily budget (account currency)", "", "number") +
            field("end", "End date", "", "date") +
            "</div>" +
            field(
              "headline",
              "Headline",
              "Your child’s own cartoon adventure",
            ) +
            area(
              "copy",
              "Ad text",
              "Superhero ya space adventure? Apni pasand ki kahani chunein aur 10-second cartoon demo ke liye message karein.",
            ) +
            "<small>Use fictional characters for ads. Customer photos and videos stay out of this workspace.</small>",
          "Save draft",
          "save",
        ),
    ) +
    box(
      title("Saved briefs") +
        (S.drafts.length
          ? S.drafts
              .map(
                (x) =>
                  '<div class="stack"><h3>' +
                  esc(x.name) +
                  "</h3><small>" +
                  esc(
                    [x.channel, x.audience, x.budget, x.end]
                      .filter(Boolean)
                      .join(" · "),
                  ) +
                  "</small><b>" +
                  esc(x.headline) +
                  "</b><p>" +
                  esc(x.copy) +
                  '</p><div class="actions">' +
                  B(
                    "copy",
                    "Copy ad",
                    "copy",
                    "outline",
                    x.headline + "\n" + x.copy,
                  ) +
                  (x.remote
                    ? tag("Meta shell #" + x.remote, "blue")
                    : CLOUD
                      ? ""
                      : B(
                          "stageAd",
                          "Create paused campaign",
                          "pause",
                          "outline",
                          x.id,
                        )) +
                  B("removeDraft", "Remove local draft", "x", "link", x.id) +
                  '</div><div class="line"></div></div>',
              )
              .join("")
          : empty(
              "megaphone",
              "No drafts yet",
              "Save a brief here. Creating a paused campaign sends only its name and engagement objective to Meta.",
            )) +
        "<p>Finish the audience, end date, budget, destination, creative and publishing in Ads Manager. No automatic spend.</p>",
    ) +
    "</div></div>"
  );
}
function settings() {
  let s = S.settings;
  return (
    '<div class="grid">' +
    box(
      title("Business profile") +
        form(
          "prefs",
          field(
            "brand",
            "Public brand name",
            s.brand,
            "text",
            "Choose your own name",
          ) +
            '<div class="grid">' +
            field("start", "Rate kitne se start hai (PKR)", s.start, "number") +
            field("price", "Full film price (PKR)", s.price, "number") +
            field("advance", "Advance (PKR)", s.advance, "number") +
            "</div>" +
            area("pay", "Verified payment instructions", s.pay) +
            "<p>Leave prices blank to quote manually. With an advance set, these instructions are included in the sales handoff.</p>" +
            field(
              "limit",
              "Maximum live demos per rolling day",
              s.limit,
              "number",
            ) +
            field(
              "daily_ad_spend",
              "Daily Facebook Ads kharcha (PKR · Finance profit hisab ke liye)",
              s.daily_ad_spend || 0,
              "number",
            ),
          "Save settings",
        ),
    ) +
    box(
      title("Automation") +
        [
          ["bot", "Auto-reply", "Stories, demos and interest detection"],
          ["live", "Live sending", "Allow real outbound replies and demos"],
          [
            "demo3d",
            "3D demo",
            "Photo se 3D film, 25 credits. Band ho to muft 2D cartoon",
          ],
          [
            "autofilm",
            "Paid film khud banao (Agent 3)",
            "Payment ka screenshot theek ho to payment khud likhi jati hai aur kaam shuru: character, customer se pasand, kahani, film. 6 scenes ke taqreeban 210 credits",
          ],
          [
            "auto_deliver",
            "Video khud bhej dein (Auto-Deliver)",
            "Payment verified ho aur video theek bane to aap ke click ke baghair khud customer ko chali jaye, feedback le, aur masla ho to sirf 1 dafa refine kare",
          ],
          [
            "paid_agent",
            "Paid Support Agent (Agent 2)",
            "Sirf paid customers ke liye alag VIP support agent — har message, ETA aur sawal foran handle karta hai",
          ],
          [
            "autolearn",
            "Bot roz khud seekhe",
            "Raat ko aap ke naye jawab parhta hai. Naye usool tab hi lagte hain jab asal sawalon ke test mein purane se behtar hon",
          ],
          [
            "botsamples",
            "Bot aur sample khud bheje",
            "Customer aur namoone maange to more-samples folder se ek video jati hai. Us folder mein kisi customer ki film na rakhein",
          ],
          [
            "reminders",
            "Chup customer ko yaad dilaye",
            "Deal na hui ho to 2, 4, 10 aur 30 minute baad, phir 3 ghante baad aakhri dafa. Log bohat zyada block karein to WhatsApp number band ho sakta hai: tab isay band kar dein",
          ],
        ]
          .map(([k, h, l]) => {
            let on = k == "demo3d" ? s.demo3d !== false : !!s[k];
            return (
              '<div class="item"><div class="fill"><h4>' +
              esc(h) +
              "</h4><p>" +
              esc(l) +
              '</p></div><button type="button" role="switch" aria-label="' +
              esc(h) +
              '" aria-checked="' +
              on +
              '" data-a="toggle" data-v="' +
              k +
              '" class="toggle ' +
              (on ? "on" : "") +
              '"></button></div>'
            );
          })
          .join("") +
        '<div class="line"></div><p>Customer ki photo film banane ke liye AI video tool (Fazita) par jati hai aur us ke baad is Mac se delete kar di jati hai. Clips 30 din (ya delivery ke 7 din baad) khatam ho jate hain.</p><p>Test chats Facebook ke baghair kaam karti hain. 3D demo band ho to muft local 2D cartoon banta hai.</p>' +
        B("notify", "Enable shortlist alerts", "bell", "outline"),
    ) +
    (CLOUD
      ? box(
          title("Doosre device par login") +
            "<p>Yahan apna password rakhein. Phir kisi bhi phone ya computer par panel ka link kholein aur is email aur password se login karein: <b>" +
            esc(CLOUD.email()) +
            "</b></p><p>Arise mein bhi yehi password chalega.</p>" +
            form("password", field("password", "Naya password (kam az kam 8 huroof)", "", "password", "", true), "Password save karein"),
        )
      : "") +
    ((CLOUD ? S.role != "admin" : S.account?.admin)
      ? box(
          title("Login ki manzoori", tag((people || []).filter((p) => p.status == "pending").length + " baqi", "amber")) +
            "<p>Jo bhi naya account banata hai woh yahan aata hai. Manzoori se sirf tool khulta hai, har ek ke customers aur sales apne computer par rehte hain.</p>" +
            ((people || [])
              .map(
                (p) =>
                  '<div class="item"><div class="fill"><b class="clip">' +
                  esc(p.name) +
                  " · " +
                  (p.status == "pending" ? "Manzoori baqi" : p.status == "blocked" ? "Band" : p.admin ? "Admin" : "Manzoor") +
                  '</b><small class="clip">' +
                  esc(p.email) +
                  "</small></div>" +
                  (p.me
                    ? "<small>Aap</small>"
                    : (p.status == "approved" ? "" : B("accessYes", "Manzoor", "check", "primary", p.id)) +
                      (p.admin ? "" : B("accessAdmin", "Admin banayein", "", "outline", p.id)) +
                      (p.status == "blocked" ? "" : B("accessNo", p.status == "pending" ? "Mana" : "Band karein", "x", "link", p.id))) +
                  "</div>",
              )
              .join("") || '<p class="muted">Abhi koi darkhwast nahi.</p>'),
        )
      : "") +
    (S.role == "admin" || (!CLOUD && !S.cloud?.page) ? "" : box(
      title("Team") +
        "<p><b>Admin</b> sab kuch kar sakta hai: chats, payments, settings aur delete. <b>Manager</b> sirf chats, orders aur videos sambhalta hai. Har ek apne account se login karta hai.</p>" +
        (CLOUD
          ? (team || [])
              .map(
                (m) =>
                  '<div class="item"><div class="fill"><b class="clip">' +
                  esc(m.name) +
                  " · " +
                  (m.role == "admin" ? "Admin" : "Manager") +
                  '</b><small class="clip">' +
                  esc(m.email || "Code abhi istemal nahi hua") +
                  "</small></div>" +
                  B("removeManager", "Hatayein", "x", "link", m.id) +
                  "</div>",
              )
              .join("") +
            form("invite", field("name", "Naam", "", "text", "", true) + select("role", "Access", ["Admin", "Manager"], "Admin"), "Code banayein", "plus")
          : S.cloud?.page
            ? link(S.cloud.page, "Web panel se team banayein")
            : "<p>Pehle web panel jorein.</p>"),
    )) +
    "</div>"
  );
}
function waInner() {
  let w = S.wa || {},
    st = w.linked ? w.status || "starting" : "off",
    pill =
      st == "ready"
        ? tag("Jur gaya", "green")
        : st == "qr"
          ? tag("QR scan karein", "amber")
          : st == "error"
            ? tag("Masla", "red")
            : w.linked
              ? tag("Jur raha hai…", "amber")
              : tag("Jura nahi"),
    body = "";
  if (!w.linked) {
    body = CLOUD
      ? "<p>WhatsApp jura hua nahi hai. Mac par jorein.</p>"
      : "<p>Phone par WhatsApp &gt; Linked devices &gt; Link a device kholein aur yeh QR scan karein. Scan ke baad bot naye customers ko khud jawab dega. Purani chats, saved contacts aur groups ko nahi chherega.</p>" +
        '<div class="actions">' +
        B("waLink", "WhatsApp jorein", "message-circle", "primary") +
        "</div>";
  } else if (st == "qr") {
    body = CLOUD
      ? "<p>Mac par WhatsApp QR scan karein.</p>"
      : "<p>Phone par WhatsApp &gt; Linked devices &gt; Link a device kholein aur yeh QR scan karein.</p>" +
        (w.qr
          ? '<div class="wa-qr"><img src="' +
            esc(w.qr) +
            '" alt="WhatsApp link QR code"></div>'
          : "<p>Jur raha hai…</p>") +
        '<div class="actions">' +
        B("waUnlink", "Alag karein", "x", "outline") +
        "</div>";
  } else if (st == "ready") {
    let active = Boolean(S.settings.live && S.settings.bot);
    body =
      '<div class="stack"><p><b>Jur gaya · number ••' +
      esc(w.me || "----") +
      "</b></p><p>" +
      (active
        ? "Bot naye customers ko jawab de raha hai"
        : "Bot ka jawab band hai (Settings)") +
      "</p><small>Purani chats aur saved contacts chhore gaye: " +
      Number(w.skipped || 0) +
      "</small>" +
      (CLOUD
        ? ""
        : '<div class="actions">' +
          B("waUnlink", "Alag karein", "x", "outline") +
          "</div>") +
      "</div>";
  } else if (st == "error") {
    body =
      '<div class="stack"><div class="notice red">' +
      esc(w.error || "WhatsApp connect nahi ho saka") +
      "</div>" +
      (CLOUD
        ? ""
        : '<div class="actions">' +
          B("waLink", "Dobara koshish karein", "refresh-cw", "primary") +
          B("waUnlink", "Alag karein", "x", "outline") +
          "</div>") +
      "</div>";
  } else {
    body =
      '<div class="stack"><p>Jur raha hai…</p>' +
      (w.error ? '<div class="notice red">' + esc(w.error) + "</div>" : "") +
      (CLOUD
        ? ""
        : '<div class="actions">' +
          B("waUnlink", "Alag karein", "x", "outline") +
          "</div>") +
      "</div>";
  }
  return title("Aap ka WhatsApp number", pill) + body;
}
function syncWa() {
  let el = $("#waBox");
  if (el) el.innerHTML = waInner();
}
function cloudBox() {
  let cl = S.cloud || {},
    st = !cl.on ? "Band" : cl.ok ? "On" : "Masla",
    cls = !cl.on ? "" : cl.ok ? "green" : "red",
    safeUrl = /^https?:\/\//i.test(cl.page || "") ? cl.page : "";
  return box(
    title("Web se dekhna", tag(st, cls)) +
      (cl.on && cl.error ? '<p class="red">' + esc(cl.error) + "</p>" : "") +
      (cl.on && safeUrl
        ? '<div class="actions">' + link(safeUrl, safeUrl) + "</div>"
        : ""),
  );
}
function setup() {
  if (CLOUD)
    return (
      '<div id="setup" class="stack"><section class="box" id="waBox">' +
      waInner() +
      "</section></div>"
    );
  let s = S.settings;
  let secret = (k, l) =>
    field(
      k,
      l,
      "",
      "password",
      s[k] ? "Saved · leave blank to keep" : "Paste locally",
    );
  return (
    '<div id="setup" class="stack">' +
    '<section class="box" id="waBox">' +
    waInner() +
    "</section>" +
    cloudBox() +
    box(
      title("Connect your business") +
        '<div class="actions">' +
        facebookLink() +
        link("https://business.facebook.com/", "Meta Business Suite") +
        link("https://developers.facebook.com/apps/", "Meta Developers") +
        link(manager, "Ads Manager") +
        "</div><p>Use an authorized business login. Enter API credentials only here on this Mac. A browser login alone does not activate the inbox.</p>",
    ) +
    '<div class="grid">' +
    box(
      title("Meta connections") +
        form(
          "meta",
          secret("secret", "Meta app secret") +
            '<div class="grid">' +
            field("phone", "WhatsApp phone number ID", s.phone) +
            secret("wa", "WhatsApp Cloud token") +
            field("page", "Facebook Page ID", s.page) +
            secret("fb", "Page access token") +
            field("account", "Ad account ID (digits)", s.account) +
            secret("ads", "Marketing API token") +
            "</div><small>Credentials are saved on this Mac in a private local file. Reconnecting turns off live sending.</small>",
          "Save connections",
        ) +
        ["WhatsApp", "Messenger", "Meta Ads"]
          .map(
            (ch) =>
              '<div class="item"><div><b>' +
              ch +
              "</b><p>" +
              esc(S.checks[ch] || "Not verified") +
              "</p></div>" +
              B("test", "Verify", "shield-check", "outline", ch) +
              "</div>",
          )
          .join(""),
    ) +
    box(
      title(
        "Receive new messages",
        tag(S.hook ? "Webhook seen" : "Waiting", S.hook ? "green" : "amber"),
      ) +
        '<p>1. Start a temporary HTTPS tunnel to the webhook port only, or use a stable HTTPS domain forwarding to <code>127.0.0.1:8785/webhook</code>.</p><div class="actions">' +
        B(
          "tunnel",
          S.running ? "Stop tunnel" : "Start test tunnel",
          "globe",
          "outline",
        ) +
        (S.tunnel
          ? B("copy", "Copy callback", "copy", "outline", S.tunnel)
          : "") +
        "</div>" +
        (S.tunnel
          ? "<pre>" + esc(S.tunnel) + "</pre>"
          : S.running
            ? "<p>Waiting for Cloudflare…</p>"
            : "") +
        '<div class="line"></div><p>2. In the same Meta app, set the callback URL and verification token. Subscribe to messages for your Page and WhatsApp Business account.</p>' +
        B("verify", "Copy verification token", "copy", "outline") +
        '<div class="line"></div><p>3. Verify the channels, test with an authorized contact, then enable live sending in Settings. Keep the Mac and service running.</p>' +
        go("Settings") +
        (S.hookerror ? '<p class="red">' + esc(S.hookerror) + "</p>" : "") +
        "<p>Only the webhook is exposed. Test tunnel URLs change on restart.</p>",
    ) +
    "</div>" +
    box(
      title("Video tools") +
        '<div class="item"><div><b>Antigravity AI Backend (primary)</b><p>' +
        (S.antigravity?.ready
          ? esc(
              "Chal raha hai · " +
                (S.antigravity.ultra || 0) +
                " Ultra / " +
                (S.antigravity.accounts || 0) +
                " accounts · Sab AI replies, stories, review aur @bot pehle Antigravity par, baad mein Gemini pool fallback"
            )
          : "Is computer par Antigravity CLI nahi mila · Gemini pool chal raha hai") +
        "</p></div>" +
        (S.antigravity?.ready ? tag("Active", "green") : tag("Gemini fallback", "amber")) +
        '</div><div class="item"><div><b>Face Match Lock (All Styles)</b><p>Har style (3D asli touch, Cinema 3D, 3D cartoon, Full realistic) mein approved character sheet ke sath asli photo aur face close-up lagta hai</p></div>' +
        tag("On · 4 styles", "green") +
        '</div><div class="item"><div><b>3D video engine (Fazita)</b><p>' +
        (S.fazita && S.fazita.left != null
          ? esc(S.fazita.left + " credits baqi") +
            (S.fazita.time ? " · " + esc(time(S.fazita.time)) : "") +
            " · "
          : "") +
        "Demo 25, dobara 20, har scene 25 credits</p></div>" +
        (S.engine ? tag("Ready", "green") : tag("Tayyar nahi", "red")) +
        '</div><div class="item"><div><b>Local 2D cartoon renderer (fallback)</b><p>10 seconds · four adventures · no credits · 3D band ho to chalta hai</p></div>' +
        tag("Ready", "green") +
        '</div><div class="item"><div><b>Google Flow / Omni Flash</b><p>Export the cartoon and prompt, then import your finished clip.</p></div>' +
        link("https://labs.google/fx/tools/flow", "Open Flow") +
        '</div><div class="line"></div>' +
        form(
          "providers",
          '<div class="grid">' +
            secret("gemini", "Omni Flash · Gemini API key") +
            secret("fal", "Kling 2.6 Pro via fal · API key") +
            secret("ai33_key", "AI33 Pro · Urdu Voice API key (optional)") +
            field("ai33_voice", "AI33 Pro Voice ID (optional)", s.ai33_voice || "") +
            '</div><div class="actions">' +
            link("https://aistudio.google.com/apikey", "Gemini keys") +
            link("https://fal.ai/dashboard/keys", "fal keys") +
            "</div><small>External tools require a separate approval for each paid clip. Settings are not proof of a working session.</small>",
          "Save video tools",
        ),
    ) +
    box(
      (() => {
        let ox = S.openlux || { configured: false, enabled: true, mode: "hybrid", chat_model: "gpt-6-luna", vision_model: "gpt-6.1-sol", daily_budget_usd: 3, status: "unconfigured", calls_today: 0, vision_calls_today: 0, spent_today_usd: 0, spent_today_pkr: 0, avg_ms: 0, budget_pct: 0 };
        let stTag = ox.status == "ready" ? tag("OpenLux LIVE" + (ox.avg_ms ? " · " + ox.avg_ms + "ms" : ""), "green") : ox.status == "budget_hit" ? tag("Daily Budget Poora", "red") : ox.status == "error" ? tag("Error", "red") : tag(ox.configured ? "Paused" : "Key Lagayein", "amber");
        return (
          title("⚡ OpenLux Paid API Gateway (Smart Cost-Saving Hybrid)", stTag) +
          "<p>Free Gemini keys ($0) pehle chalti hain — limit (429) aate hi 0 second mein OpenLux Paid API chal parti hai. Ek key se GPT-6-Luna, GPT-6.1-Sol aur Gemini Vision, daily budget cap ke saath.</p>" +
          '<div class="ox-kpis">' +
          '<div class="ox-kpi green"><small>Aaj ka Kharcha</small><b>$' + Number(ox.spent_today_usd || 0).toFixed(3) + '</b><span>~Rs ' + (ox.spent_today_pkr || 0) + " aaj</span></div>" +
          '<div class="ox-kpi blue"><small>Aaj ki Calls</small><b>' + (ox.calls_today || 0) + '</b><span>Vision: ' + (ox.vision_calls_today || 0) + "</span></div>" +
          '<div class="ox-kpi gold"><small>Daily Safety Budget</small><b>$' + Number(ox.daily_budget_usd || 0).toFixed(2) + '</b><span>' + (ox.budget_pct || 0) + "% used</span></div>" +
          '<div class="ox-kpi"><small>Speed & Mode</small><b>' + (ox.avg_ms ? ox.avg_ms + "ms" : "Ready") + '</b><span>' + esc(ox.mode == "vip_direct" ? "Vision/VIP Direct" : ox.mode == "primary" ? "All OpenLux" : "Free Pehle → OpenLux") + "</span></div>" +
          "</div>" +
          (ox.configured ? '<div class="actions" style="margin:8px 0">' + B("openluxTest", "Live Test", "shield-check", "outline smallBtn") + B("openluxToggle", ox.enabled ? "Off" : "On", "power", "outline smallBtn") + B("openluxRemove", "Key Hatayein", "x", "link smallBtn") + "</div>" : "") +
          form(
            "openluxSave",
            '<div class="grid">' +
              field("api_key", "OpenLux API Key (sk-...)", "", "password", ox.configured ? "Saved (" + ox.masked + ")" : "sk-...") +
              '<label>Routing Mode<select name="mode">' +
              '<option value="hybrid"' + (ox.mode == "hybrid" ? " selected" : "") + ">Smart Hybrid (Free Pehle → OpenLux)</option>" +
              '<option value="vip_direct"' + (ox.mode == "vip_direct" ? " selected" : "") + ">Vision/VIP Direct OpenLux</option>" +
              '<option value="primary"' + (ox.mode == "primary" ? " selected" : "") + ">All OpenLux Primary</option>" +
              "</select></label>" +
              '<label>Chat Model<select name="chat_model">' +
              ["gpt-6-luna", "gemini-3.5-flash-lite", "gpt-6.1-sol", "deepseek-v4.1-flash"].map((m) => '<option value="' + m + '"' + (ox.chat_model == m ? " selected" : "") + ">" + m + "</option>").join("") +
              "</select></label>" +
              '<label>Vision Model<select name="vision_model">' +
              ["gpt-6.1-sol", "gemini-3.8-flash", "gemini-3.5-flash-lite"].map((m) => '<option value="' + m + '"' + (ox.vision_model == m ? " selected" : "") + ">" + m + "</option>").join("") +
              "</select></label>" +
              field("daily_budget_usd", "Daily Max Budget ($)", String(ox.daily_budget_usd ?? 3), "number") +
              "</div>",
            "Save & Live Test OpenLux",
            "check",
          )
        );
      })(),
    ) +
    box(
      title(
        "Gemini Multi-Key Rotation Pool & Live Graph",
        tag((S.gemini_pool?.active || 0) + " / " + (S.gemini_pool?.total || 0) + " active", (S.gemini_pool?.active || 0) ? "green" : "amber"),
      ) +
        "<p>10, 15, 20, jitni keys hon ek sath paste karein. Tool sab ko ek hi dafa check karta hai, chalne wali keys bari bari istemal hoti hain, kharab key save nahi hoti. Har key alag Google project ki ho: ek hi project ki keys ki limit bhi ek hi hoti hai.</p>" +
        ((S.gemini_pool?.keys || []).length
          ? '<div class="actions" style="margin-bottom:8px">' +
            B("geminiTestAll", "Sab check karo", "shield-check", "outline smallBtn") +
            B("geminiResetAll", "Cooldown Reset", "refresh-cw", "outline smallBtn") +
            B("geminiRemoveBad", "Kharab Keys Hatayein", "trash-2", "outline smallBtn") +
            '</div><div class="gem-graph-bars">' +
            S.gemini_pool.keys
              .map((k, idx) => {
                let isRed = Boolean(k.limit_hit || k.status == "rate_limited" || k.status == "invalid");
                let hPct = isRed ? 100 : Math.max(12, Number(k.pct || 0) || Math.min(100, Math.round((Number(k.used_today || 0) / 160) * 100)));
                return (
                  '<div class="gem-bar-col ' + (isRed ? "red" : "green") + '" title="' + esc(k.label + " (" + k.masked + ") · " + k.used_today + "/" + k.rpd_limit) + '">' +
                  '<div class="gem-bar-top">' + (isRed ? '<span class="gem-reset-pill">' + esc(k.reset_label || "429") + "</span>" : '<span class="gem-cnt-mini">' + (k.used_today || 0) + "</span>") + "</div>" +
                  '<div class="gem-bar-track"><div class="gem-bar-fill" style="height:' + hPct + '%"></div></div>' +
                  '<div class="gem-bar-lbl">#' + (idx + 1) + "</div></div>"
                );
              })
              .join("") +
            "</div>"
          : "") +
        keyReport() +
        ((S.gemini_pool?.keys || []).length
          ? S.gemini_pool.keys
              .map(
                (k) =>
                  '<div class="item' + (k.limit_hit ? " gem-row-red" : "") + '"><div class="fill"><b>' +
                  esc(k.label) +
                  " · " +
                  esc(k.masked) +
                  "</b> " +
                  tag(
                    k.limit_hit ? "LIMIT · " + (k.reset_label || "Reset") : k.status,
                    k.status == "ready" ? "green" : k.status == "near_limit" ? "amber" : "red",
                  ) +
                  '<small>Aaj: ' +
                  esc(String(k.used_today)) +
                  " / " +
                  esc(String(k.rpd_limit)) +
                  " (" +
                  esc(String(k.pct)) +
                  "%)" +
                  (k.cooldown ? " · Reset " + esc(String(k.reset_label || k.cooldown + "s")) : "") +
                  (k.last_error ? " · " + esc(k.last_error) : "") +
                  '</small><div class="bar" style="margin-top:4px"><span style="width:' +
                  esc(String(k.limit_hit ? 100 : k.pct)) +
                  "%" + (k.limit_hit ? ";background:#dc2626" : "") + '"></span></div></div><div class="actions">' +
                  B("geminiTest", "Test", "shield-check", "outline smallBtn", k.id) +
                  B("geminiToggle", k.enabled ? "Off" : "On", "power", "outline smallBtn", k.id) +
                  B("geminiRemove", "Hatayein", "x", "link", k.id) +
                  "</div></div>",
              )
              .join("")
          : '<p class="muted">Abhi pool mein koi extra key nahi. Neeche apni sari keys paste karein.</p>') +
        '<div class="line"></div>' +
        form(
          "geminiAdd",
          area("keys", "Gemini API keys (har line mein ek, ya jaise bhi copy ho)") +
            '<div class="grid">' +
            field("rpd_limit", "Daily limit (RPD)", "1500", "number") +
            field("rpm_limit", "Per-minute limit (RPM)", "15", "number") +
            "</div>",
          "Sab check karke add karein",
          "plus",
        ),
    ) +
    B("disconnect", "Clear stored tokens", "lock-keyhole", "outline") +
    "</div>"
  );
}
// The result of the last check, key by key.
let keyRows = [];
function keyReport() {
  let words = { ok: ["Chal rahi hai", "green"], limit: ["Theek hai, limit abhi poori", "amber"], busy: ["Google masroof, khud dobara dekhega", "amber"], net: ["Rabta nahi hua, dobara paste karein", "red"], bad: ["Kharab", "red"] };
  return keyRows.map((r) => '<div class="item"><b class="fill">' + esc(r.masked) + "</b>" + tag(words[r.state][0] + (r.state == "bad" && !r.old ? ", save nahi hui" : ""), words[r.state][1]) + "</div>").join("");
}
// What the bot has learnt from the owner's real chats: his to read and to change.
function styleBox() {
  let p = S.playbook || {};
  return box(
    title("Aap ki chats se seekha", B("learnStyle", p.learning ? "Parh raha hun…" : p.text ? "Dobara seekho" : "Meri chats se seekho", "sparkles", "primary smallBtn")) +
      "<p>Bot aap ke asal jawab parh kar samajhta hai ke customer ki baat ka matlab kya hota hai. Yeh usoolon ki list hai, jo ghalat lage badal dein.</p>" +
      (p.error ? '<div class="notice red">' + esc(p.error) + "</div>" : "") +
      (p.test && p.test.of
        ? "<p><b>" + (p.test.won ? "Naye usool lag gaye" : "Purane usool qaim hain") + "</b> · " + esc(p.test.of + " asal sawalon ka test: naye " + p.test.new + ", purane " + p.test.old + " mein behtar · " + time(p.test.time)) + "</p>"
        : "") +
      (p.old ? B("styleBack", "Pichle usool wapas lao", "refresh-cw", "outline smallBtn") : "") +
      (p.text ? form("saveStyle", area("text", "Usool" + (p.chats ? " (" + p.chats + " chats se)" : ""), p.text), "Save karein") : ""),
  );
}
function training() {
  let lessons = S.lessons || [];
  return (
    '<div class="stack"><div class="grid">' +
    box(
      title("Bot ko sikhayein", trainEdit.id ? B("cancelTeach", "Naya likhein", "x", "link") : "") +
        form(
          "teach",
          '<input type="hidden" name="lessonId" value="' +
            esc(trainEdit.id) +
            '">' +
            field("q", "Customer yeh pooche", trainEdit.q, "text", "", true) +
            area("a", "Bot yeh jawab de", trainEdit.a),
          "Sikha do",
        ),
    ) +
    box(
      title("Bot ko aazmayein") +
        "<p>Yeh sirf test hai, kisi customer ko nahi jata.</p>" +
        form(
          "askBot",
          field("text", "Customer ka sawal", botTry.q, "text", "", true),
          botTry.loading ? "Soch raha hai…" : "Pooch kar dekhein",
          "bot",
        ) +
        (botTry.loading
          ? '<div class="notice" role="status">Bot soch raha hai…</div>'
          : botTry.error
            ? '<div class="notice red">' + esc(botTry.error) + "</div>"
            : botTry.reply
              ? '<div class="notice stack"><b>Bot ka jawab</b><span>' +
                esc(botTry.reply) +
                '</span><div class="actions">' +
                B("fixTry", "Yeh jawab theek karo", "pencil", "outline smallBtn") +
                "</div></div>"
              : ""),
    ) +
    "</div>" +
    styleBox() +
    box(
      title("Sikhaye hue jawab (" + lessons.length + ")") +
        (lessons.length
          ? lessons
              .map(
                (x) =>
                  '<div class="item"><div class="fill"><b>' +
                  esc(x.q) +
                  "</b><p>" +
                  esc(x.a) +
                  "</p><small>" +
                  esc(time(x.time)) +
                  '</small></div><div class="actions">' +
                  B("editLesson", "Badlo", "pencil", "outline smallBtn", x.id) +
                  B("unteach", "Hatao", "x", "link", x.id) +
                  "</div></div>",
              )
              .join("")
          : '<p class="muted">Abhi koi jawab nahi sikhaya.</p>'),
    ) +
    "</div>"
  );
}
function agentCards() {
  let a = S.agents;
  if (!a) return "";
  let wd = a.video_producer?.watchdog,
    wdc = wd?.counts || {};
  const cards = [
    [
      a.sales,
      "Leads: " + (a.sales?.leads || 0) + " · Jawab baqi: " + (a.sales?.waiting || 0) + " · Handoffs: " + (a.sales?.handoffs || 0),
    ],
    [
      a.paid_support,
      "Paid clients: " + (a.paid_support?.customers || 0) + " · Jawab baqi: " + (a.paid_support?.waiting || 0) + " · Handled: " + (a.paid_support?.answered || 0),
    ],
    [
      a.video_producer,
      "Ban rahi: " + (a.video_producer?.rendering || 0) + " · Delivered: " + (a.video_producer?.delivered || 0) + " · Refined (1x): " + (a.video_producer?.refined || 0),
    ],
    [
      wd,
      "Delivered: " + (wdc.delivered || 0) + " · Working: " + (wdc.working || 0) + " · Client input baqi: " + (wdc.waiting_client || 0) + " · Ruka hua: " + (wdc.stalled || 0),
    ],
  ];
  return box(
    title("3-Agent Autonomous System", a.video_producer?.auto_deliver ? tag("Auto-Deliver ON", "green") : tag("Manual approval", "amber")) +
      '<div class="grid">' +
      cards
        .map(
          ([item, line]) =>
            '<div class="item"><div class="fill"><div class="row" style="gap:6px;flex-wrap:wrap"><b>' +
            esc(item?.name || "") +
            "</b>" +
            tag(item?.active ? "Active" : "Off", item?.active ? "green" : "amber") +
            "</div><p>" +
            esc(item?.role || "") +
            "</p><small>" +
            esc(line) +
            "</small></div></div>",
        )
        .join("") +
      "</div>",
  );
}
function watchdogBoard() {
  let wb = S.watchdog_board || { counts: {}, rows: [] },
    c = wb.counts || {},
    open = (wb.rows || []).filter((r) => r.state != "delivered");
  const fmtWait = (sec) => {
    if (sec < 0) return "Max reminders poore";
    if (sec <= 60) return "Agla reminder abhi";
    let m = Math.ceil(sec / 60);
    return "Agla reminder ~" + (m >= 60 ? Math.floor(m / 60) + "h " + (m % 60) + "m" : m + "m");
  };
  const stateTag = (r) =>
    r.state == "stalled"
      ? tag("Kaam ruka hua hai", "red")
      : r.state == "waiting_client"
        ? tag("Client input: " + (r.need_label || r.need), "amber")
        : tag("Kaam chal raha hai", "blue");
  return box(
    title(
      "Sub-Agent 3.1 · Delivery Watchdog Board",
      tag((c.delivered || 0) + " / " + (c.total || 0) + " delivered", open.length ? "amber" : "green"),
    ) +
      "<p>Har paid order ko 60 second mein check karta hai: video bani/deliver hui ya nahi, kaam chal raha hai ya ruka hai. Client input baqi ho to 30 min aur phir har 1 ghante baad khud poochta hai.</p>" +
      (open.length
        ? open
            .map(
              (r) =>
                '<div class="item"><div class="fill"><div class="row" style="gap:6px;flex-wrap:wrap"><b>' +
                esc(r.name) +
                "</b>" +
                tag("Paid " + money(r.paid), "green") +
                stateTag(r) +
                (r.state == "waiting_client"
                  ? tag("Reminder " + (r.chases || 0) + "/" + (r.max_chases || 8) + " · " + fmtWait(r.next_chase_in || 0), "violet")
                  : "") +
                '</div><small class="clip">' +
                esc(
                  (r.phone ? r.phone + " · " : "") +
                    "Kaam chal raha: " +
                    (r.working ? "Haan" : "Nahi") +
                    (r.stop ? " · " + r.stop : ""),
                ) +
                '</small></div><div class="actions">' +
                B("given", "Mark Delivered", "check", "primary smallBtn", r.id) +
                B("chat", "Chat kholein", "message-circle", "outline smallBtn", r.id) +
                B("studio", "Studio", "clapperboard", "outline smallBtn", r.id) +
                "</div></div>",
            )
            .join("")
        : '<p class="muted">Sab paid orders deliver ho chuke hain! Koi order pending nahi.</p>'),
  );
}
function paidCustomersView() {
  let pd = S.paid_desk || { counts: { all: 0, reply: 0, make: 0, working: 0, done: 0 }, total_paid: 0, rows: [] },
    c = pd.counts || {},
    rows = pd.rows || [],
    shown = paidTab == "all" ? rows : rows.filter((r) => r.tab == paidTab),
    stat = (v, l) => '<div class="stat"><div class="amount">' + v + "</div><small>" + l + "</small></div>";
  const tabs = [
    ["all", "Sab", c.all || 0],
    ["reply", "Jawab baqi", c.reply || 0],
    ["working", "Ban rahi", c.working || 0],
    ["make", "Shuru karein", c.make || 0],
    ["done", "Mukammal", c.done || 0],
  ];
  return (
    '<div class="stack">' +
    agentCards() +
    watchdogBoard() +
    '<div class="stats paid-stats">' +
    stat(c.all || 0, "Paid customers") +
    stat(money(pd.total_paid || 0), "Kul payment") +
    stat((c.reply || 0) + (c.make || 0), "Dhyan chahiye") +
    stat(c.working || 0, "Ban rahi hain") +
    stat(c.done || 0, "Mukammal orders") +
    "</div>" +
    box(
      title("Paid Customers Board", tag(shown.length + " orders", shown.length ? "green" : "")) +
        '<div class="actions" style="margin-bottom:10px">' +
        tabs.map(([k, lbl, n]) => B("paidTab", lbl + " (" + n + ")", null, paidTab == k ? "primary smallBtn" : "outline smallBtn", k)).join("") +
        "</div>" +
        (shown.length
          ? shown
              .map(
                (r) =>
                  '<div class="item"><div class="fill"><div class="row" style="gap:8px;flex-wrap:wrap"><b>' +
                  esc(r.name) +
                  "</b>" +
                  tag("Paid " + money(r.paid) + (r.price && r.price > r.paid ? " / " + money(r.price) : ""), "green") +
                  (r.auto_paid ? tag("Auto-verified", "blue") : "") +
                  tag("Agent 2: " + (r.agent2_status || r.status_label), r.tab == "reply" ? "amber" : "green") +
                  tag("Agent 3: " + (r.agent3_status || r.status_label), r.tab == "working" ? "blue" : r.tab == "done" ? "green" : "") +
                  (r.refined ? tag("Refined 1/1", "violet") : "") +
                  (r.eta ? tag("ETA: " + r.eta, "violet") : "") +
                  '</div><small class="clip">' +
                  esc(
                    (r.phone ? r.phone + " · " : "") +
                      (r.video_style ? r.video_style + " · " : "") +
                      (r.accounts?.length ? r.accounts.join("/") + " · " : "") +
                      (r.refs?.length ? "TID: " + r.refs.join(", ") + " · " : "") +
                      (r.idea || ""),
                  ) +
                  '</small><small class="clip">' +
                  esc(r.reason || r.last_msg || "") +
                  '</small></div><div class="actions">' +
                  (!r.delivered && !r.job ? B("given", "Mark Delivered", "check", "primary smallBtn", r.id) : "") +
                  B("chat", "Chat kholein", "message-circle", "outline smallBtn", r.id) +
                  B("studio", "Studio", "clapperboard", "outline smallBtn", r.id) +
                  "</div></div>",
              )
              .join("")
          : '<p class="muted">Is list mein abhi koi paid order nahi hai.</p>'),
    ) +
    "</div>"
  );
}
function customerDataView() {
  if (CLOUD) return box(title("Customer data") + "<p>Excel aur CSV files sirf computer wale tool se banti aur download hoti hain.</p>");
  let d = S.customer_data || {},
    c = d.counts || {},
    dl = (f, label, cls) =>
      '<a class="btnLink ' + cls + '" href="customer-data/' + encodeURIComponent(f) + '" download>' + I("download") + esc(label) + "</a>";
  const about = {
    all: "Har woh shakhs jis ne message kiya",
    paid: "Jinhon ne paise diye, rakam aur stage ke sath",
    photo: "Photo bhej di magar payment nahi ki",
    other: "Business ya alag qisam ki enquiry",
    silent: "Pehle message ke baad dobara nahi likha",
    talk: "Baat ki, magar photo ya payment nahi di",
  };
  return (
    '<div class="stack">' +
    box(
      title("Sab customers ka data", '<div class="actions">' + B("customerData", "Abhi update karein", "refresh-cw", "primary smallBtn") + "</div>") +
        (d.at
          ? "<p>" +
            esc("Aakhri update " + time(d.at) + ". Mobile number " + (d.numbers || 0) + " logon ka mila hai. Files aap ke computer par hi rehti hain, GitHub par kabhi nahi jatin.") +
            "</p>" +
            (d.error ? '<div class="notice amber">' + esc(d.error) + "</div>" : "") +
            '<div class="actions">' +
            (d.has_xlsx ? dl(d.xlsx || "Customers.xlsx", "Excel file (sab lists)", "primary") : '<span class="muted">Excel (.xlsx) ke liye: pip install openpyxl (CSV files neeche tayyar hain)</span>') +
            "</div>"
          : '<p>Excel aur CSV files banane ke liye upar <b>Abhi update karein</b> dabayein.</p>'),
    ) +
    (d.at
      ? box(
          title("Alag alag CSV lists") +
            (d.daily ? '<div class="between dataRow"><div class="fill"><b>Roz ka hisab</b><p>Har din kitne log aaye, kitnon ne paise diye, ad kharcha aur bachat</p></div>' + dl(d.daily, "CSV", "") + "</div>" : "") +
            (d.cash ? '<div class="between dataRow"><div class="fill"><b>Paise account ke hisab se</b><p>Har din har account mein kitne paise aaye</p></div>' + dl(d.cash, "CSV", "") + "</div>" : "") +
            (d.lists || [])
              .map(
                ([k, name, f]) =>
                  '<div class="between dataRow"><div class="fill"><b>' +
                  esc(name) +
                  "</b><p>" +
                  esc(about[k] || "") +
                  "</p></div><b>" +
                  (c[k] || 0) +
                  "</b>" +
                  dl(f, "CSV", "") +
                  "</div>",
              )
              .join(""),
        ) + '<p class="muted">' + esc("Folder: " + (d.folder || "")) + "</p>"
      : "") +
    "</div>"
  );
}
function draw() {
  let old = $("#view").scrollTop;
  if (isManager() && ownerPages.includes(page)) page = "Overview";
  if (CLOUD && page == "Settings" && !team) {
    team = [];
    CLOUD.team().then((x) => ((team = x), draw()), () => (team = null));
  }
  const waiting = S.account?.requests || 0;
  if (page == "Settings" && (!people || waiting != asked) && (CLOUD ? S.role != "admin" : S.account?.admin)) {
    people ||= [];
    asked = waiting;
    loadPeople().catch((e) => toast(e.message));
  }
  shell();
  if (page == "WhatsApp" && drawn == page && $("#view").firstChild) return; // it keeps itself up to date
  if (drawn == "WhatsApp") window.WA?.leave();
  $("#view").innerHTML = {
    Overview: home,
    "Paid customers": paidCustomersView,
    Inbox: inbox,
    WhatsApp: () => window.WA?.view() || "",
    Shortlist: () => list(page),
    "Follow-up": followPage,
    "Video studio": studio,
    Customers: customers,
    "Customer data": customerDataView,
    Orders: () => list(page),
    Finance: finance,
    "Ads": ads,
    "Dukanein": () => {
      if (CLOUD) return box(title("Dukanein") + "<p>Dukanein sirf computer wale tool se banti aur chalti hain.</p>");
      const sh = S.shops || { main: true, items: [], cats: [], countries: { pk: "Pakistan", in: "India" }, common_rules: "" };
      if (!sh.main) {
        return '<div class="stack">' + box(title("Dukan: " + esc(sh.name || sh.id)) + "<p>Yeh alag dukan hai — nayi dukan sirf Main Shop se banti hai.</p>") + "</div>";
      }
      const rows = (sh.items || [])
        .map(
          (x) =>
            '<div class="item"><div><b>' +
            esc(x.name) +
            '</b> <span class="muted">(' +
            esc(x.country_label || x.country) +
            " · " +
            esc(x.cat) +
            " · port " +
            esc(x.port) +
            ")</span></div><div class=\"actions\">" +
            (x.running ? tag("Chalu", "green") + link(x.url, "Kholo") + B("shopStop", "Band karo", "square", "outline", x.id) : tag("Band", "") + B("shopStart", "Chalu karo", "play", "btn", x.id)) +
            B("shopRemove", "Hatao", "x", "outline", x.id) +
            "</div></div>",
        )
        .join("");
      return (
        '<div class="stack">' +
        box(
          title("Dukanein (Multi-Shop)", B("shopAdd", "Nayi Dukan Banao", "plus", "btn")) +
            '<p class="muted">Har dukan ka apna alag WhatsApp, alag data folder aur alag port hota hai — customers aur payments bilkul mix nahi hote.</p>' +
            (rows || '<p class="muted">Abhi koi extra dukan nahi bani. "Nayi Dukan Banao" dabayein.</p>'),
        ) +
        box(
          title("Sab Dukanon Ke Common Bot Rules") +
            form(
              "shopRules",
              area("rules", "Common rules", sh.common_rules || "", "Aisi hidayat jo sab extra dukanon ke bots ke liye common ho..."),
              "Save Rules",
            ),
        ) +
        "</div>"
      );
    },
    "Business ads": () =>
      '<div class="stack">' +
      box(
        title("Business enquiries") +
          (S.chats
            .filter((t) => t.stage == "Business")
            .map((t) => row(t, t.channel, openBtn(t)))
            .join("") || "<p>Business messages go straight to you.</p>"),
      ) +
      (CLOUD
        ? ""
        : box(
            title("Existing local ads") +
              '<div class="arch">' +
              S.library
                .map(
                  (k) =>
                    "<div>" +
                    video("/business/" + k) +
                    "<h3>" +
                    esc(k) +
                    "</h3><p>Local sample · placeholder contact</p></div>",
                )
                .join("") +
              "</div>",
          )) +
      "</div>",
    "Bot training": training,
    Connections: setup,
    Settings: settings,
  }[page]();
  const f = $(".thread");
  if (f) f.scrollTop = f.scrollHeight;
  changed = false;
  drawn = page == "Inbox" ? "Inbox " + id : page;
  if (page == "WhatsApp") window.WA?.mount();
  if (watched != drawn) watchTyping();
  watched = drawn;
}
const frozen = () =>
  $("#dialog").open ||
  document.querySelector("input:focus,select:focus,textarea:focus,form[data-dirty],input[data-dirty]") ||
  [...document.querySelectorAll("video,audio")].some((v) => !v.paused) ||
  (pendingFile && pendingFile.chatId == id);
// New messages come in while the owner reads, types or hears a voice: only what changed is replaced.
function patchInbox(still) {
  const next = document.createElement("template");
  next.innerHTML = inbox();
  const t = $(".thread"),
    low = t && t.scrollHeight - t.scrollTop - t.clientHeight < 90;
  if (drawn != "Inbox " + id || !t || (!still && Boolean($("#reply")) != Boolean(next.content.querySelector("#reply")))) return draw();
  for (const s of ["#threads", ".thread", ...(still ? [] : [".stack>.actions:nth-child(2)", ".chat .listTitle", ".details"])]) {
    const old = $("#view " + s),
      now = [...old.children],
      want = [...next.content.querySelector(s).children];
    want.forEach((n, i) => {
      if (!now[i]) old.append(n);
      else if (!now[i].isEqualNode(n) && ![...now[i].querySelectorAll("audio,video")].some((v) => !v.paused)) now[i].replaceWith(n);
    });
    now.slice(want.length).forEach((x) => x.remove());
  }
  if (low) t.scrollTop = t.scrollHeight;
}
// Login of this computer: the local server asks the login server.
const localLogin = {
  login: (d) => post("login", d).then(() => refresh(true)),
  signup: (d) => post("signup", d).then(() => refresh(true)),
  logout: async () => {
    await post("logout");
    $("#view").innerHTML = "";
    people = null;
    await refresh(true);
  },
};
const loadPeople = () => (CLOUD ? CLOUD.team("desk_people") : post("people").then((r) => r.people)).then((x) => ((people = x || []), draw()));
async function refresh(force = false) {
  let data;
  if (CLOUD) {
    data = await CLOUD.state();
    if (!data) return;
  } else {
    const res = await fetch("/api/state");
    if (!res.ok) throw Error("Studio server unavailable");
    data = await res.text();
  }
  if (data === prev && !force && !changed) return;
  const next = JSON.parse(data);
  if (next.gate) {
    prev = "";
    localLogin.page = next.gate.page;
    return StoryLogin.show(next.gate.mode, localLogin, next.gate.email);
  }
  if (!CLOUD) StoryLogin.hide();
  let last = S?.chats || [];
  S = next;
  if (prev && prev !== data) {
    for (const t of leads())
      if (!last.some((x) => x.id == t.id && x.flag == t.flag)) {
        toast("Needs your reply · " + t.name);
        if (window.Notification?.permission == "granted")
          new Notification("StoryDesk", {
            body: "A conversation needs your reply.",
          });
      }
  }
  prev = data;
  const still = frozen();
  if (!force && page == "Inbox" && drawn.startsWith("Inbox ")) {
    changed = Boolean(still);
    shell();
    patchInbox(still);
  } else if (force || !still) draw();
  else {
    changed = true;
    shell();
    syncProgress();
    syncWa();
  }
  showUpdates();
}
// What is new in the tool and who added it: once per person and device.
let wasBusy = false,
  loaded = "";
function showUpdates() {
  const all = S.updates || [],
    note = S.update?.note || "";
  loaded ||= all[0]?.id || "";
  if (!CLOUD && !S.update?.busy && loaded != (all[0]?.id || "") && !frozen()) {
    sessionStorage.at = JSON.stringify([page, id]); // the new version opens at the same place
    return location.reload();
  }
  if (S.update?.busy) wasBusy = true;
  if ($("#dialog").open || document.querySelector("input:focus,select:focus,textarea:focus,form[data-dirty]")) return;
  if (wasBusy && !S.update?.busy) {
    wasBusy = false;
    if (!note.startsWith("Live")) return modal("Update", "<p>" + esc(note || "Update mukammal nahi hua") + "</p>");
  }
  if (!all.length) return askUpdate();
  let n = all.findIndex((u) => u.id == localStorage.updates);
  if (!n) return askUpdate();
  if (n < 0) n = 5; // first visit: the latest ones
  localStorage.updates = all[0].id;
  modal(
    "Naye features",
    '<div class="stack">' +
      all
        .slice(0, n)
        .map(newsRow)
        .join("") +
      B("updatesOk", "Theek hai", "check", "primary") +
      "</div>",
  );
}
const newsRow = (u) =>
  '<div class="item"><div class="fill"><b>' + esc(u.text) + "</b><br><small>" + esc(u.by) + " ne add kiya · " + esc(u.at) + "</small></div></div>";
// Others have published something: asks once for each new version, the button stays at the top.
function askUpdate(again = false) {
  const list = S.update?.new || [];
  const auto = S.update?.auto,
    own = isManager()
      ? ""
      : '<div class="actions">' + B("autoUpdate", auto ? "Khud update: ON" : "Khud update: OFF", auto ? "check" : "power", "outline", auto ? "" : "1") + "</div>";
  if (again && !list.length)
    return modal("Updates", '<div class="stack"><p>Aap ka tool naya hai. Ab tak yeh add hua:</p>' + own + (S.updates || []).map(newsRow).join("") + "</div>");
  if (auto && !again) return; // it comes by itself, the news are shown afterwards
  if (isManager() || S.update?.busy || !list.length || (!again && localStorage.asked == list[0].id)) return;
  localStorage.asked = list[0].id;
  modal(
    "Naya update aaya hai",
    '<div class="stack">' +
      list.map(newsRow).join("") +
      "<p>Sirf features aate hain. Aap ke customers, sales aur settings wahi rehte hain. Tool ek do minute mein khud dobara khulta hai.</p>" +
      '<div class="actions">' +
      B("update", "Abhi update karein", "download", "primary") +
      B("cancel", "Baad mein", "", "outline") +
      "</div>" +
      own +
      "</div>",
  );
}
async function post(op, d = {}) {
  const body = { op, id, ...d };
  if (CLOUD) {
    const result = await CLOUD.post(body);
    if (result?.error) throw Error(result.error);
    return result || {};
  }
  const r = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Studio": "1" },
    body: JSON.stringify(body),
  });
  const result = await r.json();
  if (result.error) throw Error(result.error);
  return result;
}
window.StoryRefresh = refresh;
async function work(f, b) {
  if (busy) return;
  busy = true;
  if (b) b.disabled = true;
  let errEl = $("dialog[open] .formerror");
  if (errEl) errEl.hidden = true;
  try {
    await f();
  } catch (e) {
    let el = $("dialog[open] .formerror");
    if (el) {
      el.textContent = e.message;
      el.hidden = false;
    } else toast(e.message);
  } finally {
    busy = false;
    if (b) b.disabled = false;
  }
}
function navigate(p) {
  page = p;
  draw();
  window.scrollTo(0, 0);
}
function fileInput(vid) {
  let target = id;
  const el = document.createElement("input");
  el.type = "file";
  el.accept = vid
    ? "video/mp4,video/quicktime"
    : "image/png,image/jpeg,image/webp";
  el.onchange = () =>
    work(async () => {
      let f = el.files[0];
      if (!f) return;
      if (f.size > (vid && !CLOUD ? 80 : 8) * 1e6) throw Error("File too large");
      const data = await new Promise((ok, no) => {
        let r = new FileReader();
        r.onload = () => ok(r.result.split(",")[1]);
        r.onerror = no;
        r.readAsDataURL(f);
      });
      await post(vid ? "produce" : "receive", {
        id: target,
        data,
        kind: "Import",
      });
      await refresh(true);
    });
  el.click();
}
document.addEventListener("input", (e) => {
  if (e.target.id == "find") {
    search = e.target.value;
    $("#threads").innerHTML = threads();
    return;
  }
  if (e.target.form) e.target.form.dataset.dirty = 1;
  else if (e.target.value) e.target.dataset.dirty = 1;
  else delete e.target.dataset.dirty;
});
function pickReplyFile(el) {
  let f = el.files?.[0];
  el.value = "";
  if (!f) return;
  if (!ATTACH_TYPES.has(f.type)) {
    toast("Sirf JPG, PNG, WebP photo ya MP4/MOV video chunein");
    return;
  }
  if (f.size > 60 * 1e6) {
    toast("File 60 MB se choti honi chahiye");
    return;
  }
  pendingFile = { chatId: id, file: f };
  let bar = $("#attachBar");
  if (bar) bar.innerHTML = attachBar(id);
}
document.addEventListener("change", (e) => {
  if (e.target.id == "replyFile") {
    pickReplyFile(e.target);
    return;
  }
  if (e.target.id == "orderPhoto") {
    let img = $("#orderPreview"),
      f = e.target.files[0];
    if (img && img.src.startsWith("blob:")) URL.revokeObjectURL(img.src);
    if (!f) {
      if (img) {
        img.removeAttribute("src");
        img.hidden = true;
      }
      return;
    }
    if (f.size > 8 * 1e6) {
      e.target.value = "";
      if (img) {
        img.removeAttribute("src");
        img.hidden = true;
      }
      let err = $("dialog[open] .formerror");
      if (err) {
        err.textContent = "Photo 8 MB se choti honi chahiye";
        err.hidden = false;
      } else toast("Photo 8 MB se choti honi chahiye");
      return;
    }
    let err = $("dialog[open] .formerror");
    if (err) err.hidden = true;
    if (img) {
      img.src = URL.createObjectURL(f);
      img.hidden = false;
    }
    return;
  }
  if (e.target.form && e.target.type != "file") e.target.form.dataset.dirty = 1;
});
document.addEventListener("keydown", (e) => {
  if (e.key == "Enter" && ["parent", "reply"].includes(e.target.id)) {
    e.preventDefault();
    $('[data-a="' + e.target.id + '"]').click();
  }
});
document.addEventListener("submit", (e) => {
  if (e.target.closest("#cloudAuth")) return; // login and manager code: never a studio command
  e.preventDefault();
  work(async () => {
    let f = e.target,
      d = Object.fromEntries(new FormData(f)),
      op = f.id,
      msg = "Saved";
    if (["prefs", "meta", "providers"].includes(op)) {
      if (op == "meta")
        d = Object.fromEntries(
          Object.entries(d).filter(
            ([k, v]) => v || !["wa", "fb", "ads", "secret"].includes(k),
          ),
        );
      await post("settings", { values: d });
    } else if (op == "order") {
      let name = String(d.name || "").trim();
      if (!name) throw Error("Customer ka naam likhein");
      let input = $("#orderPhoto"),
        file = input?.files?.[0];
      if (!file) throw Error("Photo chunein");
      if (file.size > 8 * 1e6) throw Error("Photo 8 MB se choti honi chahiye");
      if (!f.querySelector('input[name="consent"]')?.checked)
        throw Error("Customer ki ijazat zaroori hai");
      const data = await new Promise((ok, no) => {
        let r = new FileReader();
        r.onload = () => ok(r.result.split(",")[1]);
        r.onerror = () => no(Error("Photo read nahi ho saki"));
        r.readAsDataURL(file);
      });
      let r = await post("order", {
        ...styleData(d),
        name,
        phone: String(d.phone || "").trim(),
        story: d.story,
        kid: String(d.kid || "").trim(),
        consent: true,
        data,
      });
      input.value = "";
      let img = $("#orderPreview");
      if (img && img.src.startsWith("blob:")) URL.revokeObjectURL(img.src);
      id = r.id;
      scope = "All";
      search = "";
      page = "Video studio";
      msg = d.video_style && d.video_style !== "classic" && S.flow ? "Character ban raha hai" : "Demo ban raha hai";
    } else if (op == "write") {
      await post("write", {
        idea: String(d.idea || "").trim(),
        count: Number(d.count || 6),
      });
      msg = "Kahani likhi ja rahi hai, ek do minute";
    } else if (op == "scenes") {
      const list = [...f.querySelectorAll(".scene-card")].map((card) => ({
        title: card.querySelector('[data-sf="title"]').value.trim(),
        place: card.querySelector('[data-sf="place"]').value.trim(),
        action: card.querySelector('[data-sf="action"]').value.trim(),
        urdu: card.querySelector('[data-sf="urdu"]').value.trim(),
        line: card.querySelector('[data-sf="line"]').value.trim(),
      }));
      await post("scenes", { scenes: list });
      msg = "Kahani save ho gayi";
    } else if (op == "password") {
      if (d.password.length < 8) throw Error("Password kam az kam 8 huroof ka rakhein");
      await CLOUD.setPassword(d.password);
      msg = "Password save ho gaya";
    } else if (op == "invite") {
      const code = await CLOUD.team("desk_invite", { p_name: String(d.name || "").trim(), p_role: d.role == "Admin" ? "admin" : "manager" });
      team = await CLOUD.team();
      await refresh(true);
      return modal(
        "Code · " + d.name,
        "<p>Yeh code aur panel ka link " + esc(d.name) + " ko bhejein. Woh pehle apne account se login kare, phir code likhe. Code ek dafa chalta hai, 7 din tak.</p><h3>" +
          esc(code) +
          "</h3>" +
          B("copy", "Copy", "copy", "primary", "StoryDesk panel: " + location.origin + location.pathname + "\nCode: " + code),
      );
    } else if (op == "make") {
      let people = [];
      for (let i = 0; i < 4; i++) {
        let face = d["face" + i] || (i ? "" : f.dataset.single),
          name = String(d["name" + i] || "").trim();
        if (face) people.push({ name, face });
        else if (name) throw Error(name + " ka chehra chunein");
      }
      if (!people.length) throw Error("Chehra chunein");
      const style = styleData(d);
      const current = S.chats.find(x => x.id === id);
      if (current && (current.video || current.clips?.length || current.scenes?.length) &&
          !confirm("Naye characters banenge aur maujooda timeline reset hogi. Jaari rakhein?")) return;
      await post("make", { ...style, idea: d.idea, people, more: Boolean(d.more) });
      msg = S.flow ? "Character ban raha hai, taqreeban 5 minute mein yahin nazar aayega" : "Demo banna shuru ho gaya";
    } else if (op == "sendSheets") {
      await post("sendSheets", { text: d.text });
    } else if (op == "resheet") {
      await post("resheet", { i: Number(f.dataset.i), change: d.change });
      msg = "Character dobara ban raha hai";
    } else if (op == "quickSend") {
      if (!d.text.trim()) throw Error("Message likhein");
      await post("reply", { text: d.text });
      msg = "Bhej diya";
    } else if (op == "sendSample") {
      await post(op, d);
      msg = "Sample ja raha hai, ek minute";
    } else if (op == "rescene") {
      await post(op, { i: Number(f.dataset.i), change: d.change });
      msg = "Ab Film banao dabayein";
    } else if (op == "askPhoto") {
      await post("askPhoto", { text: d.text });
      msg = "Message bhej diya";
    } else if (op == "adviceReply") {
      await post("askPhoto", { text: d.text });
      await post("adviceDone", { taken: true });
      msg = "Jawab bhej diya";
    } else if (op == "teach") {
      let q = String(d.q || "").trim(),
        a = String(d.a || "").trim();
      if (q.length < 2) throw Error("Sawal likhein");
      if (a.length < 2) throw Error("Jawab likhein");
      await post("teach", { q, a, id: String(d.lessonId || "") });
      trainEdit = { id: "", q: "", a: "" };
      msg = "Bot ko sikha diya";
    } else if (op == "askBot") {
      let text = String(d.text || "").trim();
      if (!text) throw Error("Sawal likhein");
      botTry = { q: text, reply: "", error: "", loading: true };
      draw();
      try {
        let r = await post("askBot", { text, id: "" });
        botTry = { q: text, reply: r.reply || "", error: "", loading: false };
      } catch (err) {
        botTry = { q: text, reply: "", error: err.message, loading: false };
      }
      draw();
      return;
    } else if (op == "openluxSave") {
      let payload = {
        mode: String(d.mode || "hybrid"),
        chat_model: String(d.chat_model || "gpt-6-luna"),
        vision_model: String(d.vision_model || "gpt-6.1-sol"),
        daily_budget_usd: Number(d.daily_budget_usd || 3),
        test: true,
      };
      if (String(d.api_key || "").trim()) payload.api_key = String(d.api_key).trim();
      let r = await post("openluxSave", payload);
      msg = r.info || "OpenLux save ho gaya";
    } else if (op == "geminiAdd") {
      let r = await post("geminiAdd", {
        keys: String(d.keys || ""),
        rpd_limit: Number(d.rpd_limit || 1500),
        rpm_limit: Number(d.rpm_limit || 15),
      });
      keyRows = r.rows;
      msg = r.info;
    } else if (op == "followupAdd") {
      await post("followupAdd", {
        chat: f.dataset.chat || id,
        reason: String(d.reason || "").trim(),
        message: String(d.message || "").trim(),
      });
      msg = "Follow-up reminder save ho gaya";
    } else if (op == "botRun") {
      let r = await post("botRun", {
        order: f.dataset.order || "",
        action: f.dataset.action || "none",
        reply: String(d.reply || "").trim(),
        remember: String(d.remember || "").trim(),
      });
      msg = r.done || "@bot hukum mukammal";
    } else if (op == "analyzeRef") {
      await post("analyzeRef", {
        url: String(d.url || "").trim(),
        note: String(d.note || "").trim(),
      });
      msg = "Reference video se 6 scenes ban gaye";
    } else if (op == "applyCatalog") {
      if (S.chats.find((x) => x.id === id)?.scenes?.length && !confirm("Maujooda scenes hat kar yeh kahani lagegi. Jaari rakhein?")) return;
      let r = await post("applyCatalog", {
        movie: String(d.movie || ""),
        length: String(d.length || "short"),
        name: String(d.name || "").trim(),
      });
      msg = (r.title || "Kahani") + " (" + (r.count || 0) + " scenes) lag gayi";
    } else if (op == "adspend") {
      await post("adspend", { day: d.day, source: d.source, amount: Number(d.amount || 0), messages: Number(d.messages || 0), name: d.name });
      msg = "Ads ka kharcha save ho gaya";
    } else if (op == "adread") {
      await post("adread", { account: String(d.account || "").trim() });
      msg = "Ads ka kharcha parh raha hoon, ek do minute";
    } else if (op == "expense") {
      let name = String(d.name || "").trim(),
        amount = Number(d.amount || 0);
      if (!name) throw Error("Kharchay ka naam likhein");
      if (!(amount > 0)) throw Error("Sahi raqam likhein");
      await post("expense", { name, amount, account: d.account });
      msg = "Kharcha save ho gaya";
    } else {
      if (op == "payment" && d.video_style) Object.assign(d, styleData(d));
      if (
        op == "payment" &&
        !confirm(
          "Kya aap ne apni app mein dekh liya ke Rs " +
            d.amount +
            " aa gaye hain?" +
            (d.send ? " Poori payment hone par film customer ko abhi chali jayegi." : ""),
        )
      )
        return;
      let r = await post(op, d);
      if (op == "new") {
        id = r.id;
        scope = "All";
        search = "";
        page = "Inbox";
        msg = "Test chat ready";
      }
    }
    if ($("#dialog").open) $("#dialog").close();
    await refresh(true);
    toast(msg);
  }, e.submitter);
});
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-a]");
  if (!b) {
    if (!e.target.closest("aside")) $("#nav").classList.remove("open");
    return;
  }
  let { a, v } = b.dataset;
  work(async () => {
    if (a == "go") {
      if (v == "Inbox") {
        scope = "All";
        search = "";
      }
      return navigate(v);
    }
    if (a == "logout") return CLOUD ? CLOUD.logout() : localLogin.logout();
    if (a == "menu") return $("#nav").classList.toggle("open");
    if (a == "cancel") return $("#dialog").close();
    if (a == "newer") return askUpdate(true);
    if (a == "update") {
      await post("update");
      wasBusy = true;
      $("#dialog").close();
      await refresh(true);
      return toast("Update ho raha hai, tool band na karein");
    }
    if (a == "autoUpdate") {
      await post("autoUpdate", { on: Boolean(v) });
      await refresh(true);
      return askUpdate(true);
    }
    if (a == "accessYes" || a == "accessAdmin" || a == "accessNo") {
      const yes = a != "accessNo",
        d = { id: v, status: yes ? "approved" : "blocked", admin: a == "accessAdmin" };
      if (!yes && !confirm("Is shakhs ki access band karni hai?")) return;
      if (CLOUD) {
        await CLOUD.team("desk_decide", { p_id: d.id, p_status: d.status, p_admin: d.admin });
        await loadPeople();
      } else people = (await post("decide", d)).people;
      return draw();
    }
    if (a == "updatesOk") return location.reload(); // loads the new version
    if (a == "alerts") return navigate("Shortlist");
    if (a == "scope") {
      scope = v;
      id = S.chats.find((x) => scope == "All" || x.channel == scope)?.id || "";
      draw();
      return;
    }
    if (a == "adpreview")
      return modal(
        "Kids Magical World · Ad draft",
        video("campaign.mp4") +
          '<p>Private review · 14 seconds · synthetic scratch voice. Replace or clear the voice for commercial use before publishing.</p><a class="outline" href="campaign.mp4" download="Ad-preview.mp4">Download draft</a>',
      );
    if (a == "preview") {
      const samples = [
        ["Dinosaur", "sample-dinosaur.mp4"],
        ["Superhero", "sample-superhero.mp4"],
        ["Space", "sample-space.mp4"],
        ["Birthday", "sample-birthday.mp4"],
      ];
      modal(
        "Cartoon samples",
        '<div class="sample-grid">' +
          samples
            .map(
              ([name, src]) =>
                '<div class="sample-item"><h4>' +
                esc(name) +
                "</h4>" +
                video(src, "vframe", 'data-sample="1"') +
                "</div>",
            )
            .join("") +
          '</div><p class="sample-empty muted" hidden>Abhi koi sample video maujood nahi.</p>',
      );
      for (const vid of $("#dialog").querySelectorAll("video[data-sample]")) {
        vid.addEventListener("error", () => {
          vid.closest(".sample-item").hidden = true;
          if (
            ![...$("#dialog").querySelectorAll(".sample-item")].some(
              (x) => !x.hidden,
            )
          )
            $("#dialog .sample-empty").hidden = false;
        });
      }
      return;
    }
    if (a == "order")
      return modal(
        "Naya order",
        form(
          "order",
          field("name", "Customer ka naam", "", "text", "", true) +
            field(
              "phone",
              "WhatsApp number (optional)",
              "",
              "tel",
              "+92 3xx xxxxxxx",
            ) +
            field("kid", "Pehla naam (optional)", "", "text") +
            select("story", "Kahani", themes) +
            stylePicker({}, true) +
            '<label>Saaf photo (max 8 MB)<input id="orderPhoto" type="file" accept="image/png,image/jpeg,image/webp" required></label>' +
            '<img id="orderPreview" class="order-preview" alt="Photo preview" hidden>' +
            '<label class="inline"><input name="consent" type="checkbox" required>' + photoPermission + '</label>' +
            (S.flow && S.video_styles
              ? '<p class="muted">3D asli touch ka seedha demo · 25 credits. Doosre styles mein pehle character chunein, phir demo · 30 credits.</p>'
              : '<p class="muted">Is demo par 25 Fazita credits lagenge</p>'),
          "Shuru karein",
          "sparkles",
        ),
      );
    if (a == "new")
      return modal(
        "Start a test chat",
        form(
          "new",
          "<p>No external messages or credits. Play both sides of the conversation.</p>" +
            field("name", "Customer label", "Test customer") +
            select("story", "Adventure", themes),
          "Start chat",
          "messages-square",
        ),
      );
    if (a == "viewPhoto")
      return modal(
        "Photo",
        '<img class="media-full" src="' +
          esc(v) +
          '" alt="Photo"><div class="actions"><a class="outline" href="' +
          esc(v) +
          '" download="photo.jpg">' +
          I("download") +
          "Download</a>" +
          (S.chats.some((x) => x.messages.some((m) => m.who == "Parent" && m.media == v.split("/").pop())) ? B("receiptPay", "Yeh payment ka screenshot hai", "wallet", "outline", v.split("/").pop()) : "") +
          "</div>",
      );
    if (a == "custom") {
      custom = v;
      return draw();
    }
    if (a == "attach") {
      let el = $("#replyFile");
      if (!el) return;
      el.onchange = () => pickReplyFile(el);
      el.click();
      return;
    }
    if (a == "clearAttach") {
      pendingFile = null;
      let bar = $("#attachBar");
      if (bar) bar.innerHTML = "";
      return;
    }
    if (a == "chat" || a == "studio") {
      id = v;
      scope = "All";
      search = "";
      if (a == "chat") openChat(v);
      return navigate(a == "chat" ? "Inbox" : "Video studio");
    }
    if (["edit", "paid", "remind", "nextOrder", "given", "ungiven"].includes(a)) id = v;
    if (a == "receiptPay") id = S.chats.find((x) => x.messages.some((m) => m.media == v)).id;
    let t = current();
    if (a == "quick") return messageForm(S.quick[v].name, quickText(S.quick[v].text));
    if (a == "remind")
      return messageForm(
        "Baqi paise · " + t.name,
        "Assalam o Alaikum! Aap ki video ke " + money(t.price - t.paid) + " baqi hain. Jab sahulat ho bhej dein, shukriya.",
      );
    if (a == "editQuick")
      return modal(
        "Jaldi jawab badlein",
        form(
          "quick",
          "<p>Pehli line button ka naam hai, neeche message. Do jawabon ke darmiyan ek khali line chhorein. {payment} ki jagah aap ke accounts khud aa jate hain.</p>" +
            '<label>Jawab<textarea rows="16" name="text">' +
            esc(S.quick.map((q) => q.name + "\n" + q.text).join("\n\n")) +
            "</textarea></label>",
          "Save karein",
        ),
      );
    if (a == "sample")
      return modal(
        "Sample video bhejein",
        form("sendSample", select("name", "Kaun si video", S.samples, S.samples[0]) + area("text", "Message", "Yeh hamari banayi hui video hai. Kaisi lagi?"), "Customer ko bhejein", "send"),
      );
    if (a == "nextOrder")
      return modal(
        "Isi customer ka naya order",
        form(
          "nextOrder",
          "<p>Pehli film \"Pehle\" mein mehfooz rahegi. Characters aur style wahi rahenge. Naya style Video studio mein chunein.</p>" +
            field("price", "Naye order ki qeemat (PKR)", "", "number", "500", true) +
            area("idea", "Nayi video mein kya ho"),
          "Order banayein",
          "plus",
        ),
      );
    if (a == "rescene") {
      modal(
        "Scene " + (Number(v) + 1) + " badlo",
        form("rescene", area("change", "Kya alag ho? Jaise: chehra character jaisa rahe, hello na kahe") + "<p>Purana clip hat jayega. Phir Film banao dabayein, sirf yeh scene dobara banega (" + (t.sheets?.length ? 30 : 25) + " credits). Bolne ke alfaz badalne hon to Urdu wale khane mein badlein.</p>", "Theek hai", "refresh-cw"),
      );
      $("#rescene").dataset.i = v;
      return;
    }
    if (a == "sendHd") {
      if (!confirm("HD film " + t.name + " ko file ki surat mein bhejein?")) return;
      await post("sendVideo", { which: "clean", hd: true });
      await refresh(true);
      return toast("HD film bhej di");
    }
    if (a == "shopAdd") {
    return modal(
      "Nayi Dukan Banao",
      form(
        "shopCreate",
        '<label>Mulak<select name="country"><option value="pk">Pakistan</option><option value="in">India</option></select></label>' +
          '<label>Category<select name="cat"><option value="kids">Kids Story</option><option value="business">Business Ad</option><option value="shadi">Shadi Ad</option><option value="song">Song Ad</option><option value="backup">Backup</option></select></label>' +
          field("name", "Dukan ka naam (optional)", "", "text", "Jaise: Kids Story 2"),
        "Dukan Banao",
        "plus",
      ),
    );
  }
  if (a == "shopStart" || a == "shopStop" || a == "shopRemove") {
    if (a == "shopRemove" && !confirm("Yeh dukan list se hata dein? Us ke customers ki files computer par rehti hain.")) return;
    await post(a, { id: v });
    await refresh(true);
    return toast(a == "shopStart" ? "Dukan chalu ho gayi" : a == "shopStop" ? "Dukan band ho gayi" : "Dukan hata di gayi");
  }
  if (a == "addFollowup") {
      modal(
        "Follow-up Reminder",
        form(
          "followupAdd",
          field("reason", "Kab aur kis liye yaad dilana hai", "Kal 12 baje payment follow-up", "text", "", true) +
            area("message", "Customer ko bhejne wala message (khali chhorein to khud banega)", ""),
          "Reminder save karein",
          "bell",
        ),
      );
      $("#followupAdd").dataset.chat = v || id;
      return;
    }
    if (a == "edit")
      return modal(
        "Order details",
        form(
          "details",
          '<div class="grid">' +
            field("name", "Customer ka naam", t.name, "text", "", true) +
            field("phone", "WhatsApp number", t.phone) +
            "</div>" +
            select("story", "Story for next clip", themes, t.story) +
            '<div class="grid">' +
            field("kid", "First name (optional)", t.kid) +
            field("age", "Age (optional)", t.age) +
            "</div>" +
            field("price", "Agreed total (PKR)", t.price, "number") +
            area("notes", "Private notes and story", t.notes) +
            area(
              "scene",
              "Next scene for video tools · optional, no names or contact details",
              t.scene,
            ) +
            '<label class="inline"><input name="approved" type="checkbox" ' +
            (t.approved ? "checked" : "") +
            ">I checked the cartoon and story with the customer</label>",
          "Save details",
        ),
      );
    if (a == "fixBot") {
      let j = Number(v),
        m = t?.messages?.[j];
      if (!m) return;
      let qs = [];
      for (let k = j - 1; k >= 0; k--) {
        let p = t.messages[k];
        if (p.who == "Bot" || p.who == "You") break;
        if (p.who == "Parent" && !["Photo received", "Attachment", "Voice message"].includes(p.text))
          qs.unshift(p.text);
      }
      return modal(
        "Bot ko sikhayein",
        form(
          "teach",
          '<input type="hidden" name="lessonId" value="">' +
            field("q", "Customer yeh pooche", qs.join(" ").slice(0, 300), "text", "", true) +
            area("a", "Bot yeh jawab de", (m.text || "").slice(0, 500)),
          "Bot ko sikha do",
        ),
      );
    }
    if (a == "fixTry") {
      trainEdit = { id: "", q: botTry.q, a: botTry.reply };
      draw();
      $("#teach textarea")?.focus();
      return;
    }
    if (a == "editLesson") {
      let x = (S.lessons || []).find((l) => l.id == v);
      if (!x) return;
      trainEdit = { id: x.id, q: x.q, a: x.a };
      draw();
      $("#teach textarea")?.focus();
      return;
    }
    if (a == "cancelTeach") {
      trainEdit = { id: "", q: "", a: "" };
      draw();
      return;
    }
    if (a == "askPhoto")
      return modal("Customer ko message", form("askPhoto", area("text", "Bhejne se pehle dekh lein", askText(t)), "Bhej do", "send"));
    if (a == "review") {
      let r = await post("review", {});
      await refresh(true);
      return toast(r.count ? r.count + " chats parh raha hun. Jahan baat poori hai woh list se hat jayengi, baqi par tayyar jawab aa jayega" : "Sab parhi hui hain, " + r.pending + " ko jawab chahiye");
    }
    if (a == "react") {
      let r = await post("react", { mid: v });
      await refresh(true);
      return r.note ? toast(r.note) : undefined;
    }
    if (a == "final") {
      await post("final");
      await refresh(true);
      return toast(t.final ? "Deal wapas khol di" : "Deal final, chat pending se hat gayi");
    }
    if (a == "followupAll") {
      let ids = followUps().filter((f) => isDue(f) == (v == "due")).map((f) => f.id);
      if (!confirm(ids.length + " customers ko un ka likha hua follow-up message bhej dein? Aik aik kar ke jayenge.")) return;
      let r = await post("followupAll", { ids });
      await refresh(true);
      return toast(r.count + " follow-up ja rahe hain, har aik ke beech chand second");
    }
    if (a == "learnStyle") {
      await post("learnStyle");
      await refresh(true);
      return toast("Bot aap ki chats parh raha hai, 1 se 4 minute lagte hain");
    }
    if (a == "paidTab") {
      paidTab = v;
      return draw();
    }
    if (a == "dashMore") {
      dashMore = !dashMore;
      return draw();
    }
    if (a == "customerData") {
      let r = await post("customerData", {});
      await refresh(true);
      return toast(r.info || "Customer data update ho gaya");
    }
    if (a == "advice") {
      if (v == "reply") return modal("Customer ko jawab", form("adviceReply", area("text", "Bhejne se pehle dekh lein", t.advice.message), "Bhej do", "send"));
      if (v == "demo") await post("sendVideo", { which: "video" });
      await post("adviceDone", { taken: v != "skip" });
      if (["skip", "wait", "demo"].includes(v)) return refresh(true);
      a = v == "make" ? "plan" : v == "payment" ? "paid" : v;
    }
    if (a == "bigSheet") return modal("Character", '<img src="' + esc(uri(t, v)) + '" alt="Character" style="max-width:100%;max-height:72vh;border-radius:14px">');
    if (a == "resheet") {
      modal("Character badlo", form("resheet", area("change", "Kya alag ho? (khali chhor dein to bas dobara banega)") + "<p>Muft hai, 2 minute lagte hain.</p>", "Dobara banao", "refresh-cw"));
      $("#resheet").dataset.i = v;
      return;
    }
    if (a == "sendSheets") {
      let many = t.sheets.length > 1;
      return modal(
        "Customer ko bhejein",
        form("sendSheets", area("text", "Message", many ? "Yeh aap ke bachon ke characters ka sample hai. Kaisa laga?" : "Yeh character ka sample hai. Kaisa laga?") + "<p>Tasveer par halka logo, naam aur number khud lag jata hai.</p>", "Bhej do", "send"),
      );
    }
    if (a == "captions") {
      await post("captions");
      await refresh(true);
      return toast(t.nocaps ? "Naye scenes par captions lagenge" : "Naye scenes baghair captions banenge");
    }
    if (a == "pick") {
      await post("pick", { i: Number(v) });
      await refresh(true);
      return toast("Yeh character chun liya");
    }
    if (a == "demo") {
      if (!confirm("10 second ka demo banayein? 30 Flow credits lagenge.")) return;
      await post("demo", {});
      await refresh(true);
      return toast("Demo ban raha hai, taqreeban 5 minute");
    }
    if (a == "payGo" && t.paid) a = "pilot";
    if (a == "pilot" && !t.pilot) {
      await post("pilot");
      await refresh(true);
      return toast("Photos, kahani, payment aur poori chat check kar raha hun. Phir character logo ke sath customer ko jayega");
    }
    if (a == "pilotSend") {
      if (!confirm("Video dekh li? Customer ko abhi bhej dein?")) return;
      await post("pilotSend");
      await refresh(true);
      return toast("Theek hai, customer ko ja rahi hai");
    }
    if (a == "pilotLength")
      return modal(
        "Film kitni lambi ho?",
        '<div class="actions">' + [0.5, 1, 1.5, 2, 2.5, 3].map((m) => B("setLength", filmLength(m), null, "outline", String(m))).join("") + "</div>",
      );
    if (a == "setLength") {
      await post("pilot", { minutes: Number(v) });
      $("#dialog").close();
      await refresh(true);
      return toast("Film " + filmLength(Number(v)) + " ki banegi");
    }
    if (a == "faces") return planForm(t);
    if (a == "restyle") return planForm({ ...t, plan: null });
    if (a == "plan") {
      await post("plan", {});
      await refresh(true);
      toast("Chat aur photos dekh raha hun…");
      whenRead(t.id).then((x) => x && !x.error && id == x.id && !$("#dialog").open && planForm(x), (e) => toast(e.message));
      return;
    }
    let shot = a == "receiptPay" ? S.receipts?.find((r) => r.id == v) || { id: v } : null;
    if (a == "paid" || a == "payGo" || shot)
      return modal(
        "Payment likhein",
        (S.accounts || []).length
          ? form(
              "payment",
              "<p><b>" +
                esc(t.name + " · " + phoneOf(t)) +
                "</b><br>Ab tak " +
                esc(money(t.paid)) +
                " aaye.</p>" +
                (a == "payGo" ? '<input type="hidden" name="pilot" value="1"><p>Payment likhte hi tool sab check karke video shuru kar dega.</p>' : "") +
                (shot
                  ? '<input type="hidden" name="receipt" value="' + esc(shot.id) + '"><img src="' + esc(uri(t, shot.id)) + '" alt="Receipt" style="max-width:100%;max-height:44vh;border-radius:10px;margin:auto"><p>Raqam tasveer se mila lein, tool ghalat bhi parh sakta hai.</p>'
                  : "") +
                field("price", "Is customer ke sab orders ki kul qeemat (PKR)", Math.max(Number(t.price || 0), shot?.amount ? t.paid + shot.amount : 0) || (t.stage == "Demo payment" ? 200 : ""), "number", "", true) +
                field("amount", "Abhi kitne aaye (PKR)", shot ? shot.amount || "" : t.stage == "Demo payment" ? 200 : "", "number", "", true) +
                accSelect("Kis account mein aaye") +
                ((t.stage === "Demo payment" || (t.pay_sent && !t.demo_paid)) && t.photo && !t.video && !t.job && !t.cast?.length ? stylePicker(t) : "") +
                field("ref", "Transaction ID (marzi hai)", shot?.ref || "") +
                (t.clean && !t.delivered && t.channel != "By hand"
                  ? '<label class="inline"><input name="send" type="checkbox" checked>Poori payment ho jaye to film customer ko bhej dein</label>'
                  : ""),
              "Payment save karein",
            )
          : "<p>Pehle Finance mein apna account add karein, phir payment likhein.</p>" +
              go("Finance", "Finance kholein", "banknote", "primary"),
      );
    if (a == "removeManager") {
      if (!confirm("Is shakhs ki access band karni hai?")) return;
      await CLOUD.team("desk_remove", { p_id: Number(v) });
      team = await CLOUD.team();
      return draw();
    }
    if (a == "todo") {
      todo = v;
      let first = S.chats.find((t) => (v == "Jawab baqi" ? unread(t) : answered(t)));
      if (v != "Sab" && first) id = first.id;
      return draw();
    }
    if (a == "addAccount")
      return modal(
        "Account add karein",
        form(
          "account",
          select("kind", "Qisam", kinds, "JazzCash") +
            field("holder", "Account kis ke naam par hai") +
            field("number", "Number ya IBAN") +
            '<label class="inline"><input name="show" type="checkbox">Customer jab full film maange to bot yeh number bhej de</label>',
          "Account save karein",
        ),
      );
    if (a == "pickOrder") {
      let open = S.chats.filter(
        (t) => t.channel != "Test" && t.stage != "Closed",
      );
      return modal(
        "Kis customer ki payment hai?",
        open
          .map((t) => row(t, phoneOf(t), B("paid", "Yeh wala", "arrow-right", "outline smallBtn", t.id)))
          .join("") || "<p>Abhi koi order nahi. Naya order banayein ya WhatsApp par customer ka intezar karein.</p>",
      );
    }
    if (a == "notify") {
      if (!window.Notification) throw Error("Notifications unavailable");
      return toast(await Notification.requestPermission());
    }
    if (a == "photo") {
      if (!confirm("Asli photo ka test 25 credits lega. Theek hai?")) return;
      return fileInput(false);
    }
    if (a == "import") return fileInput(true);
    if (a == "copy" || a == "verify") {
      await navigator.clipboard.writeText(
        a == "verify" ? (await post(a)).token : v,
      );
      return toast("Copied");
    }
    let missingScenes = (t?.scenes || []).filter((sc) => !sc.clip).length;
    const asks = {
      waLink:
        "WhatsApp aise bot ki ijazat nahi deta. Number band ho sakta hai. Jorein?",
      waUnlink:
        "WhatsApp alag karein? Bot naye messages ka jawab band kar dega.",
      stageAd:
        "Create a PAUSED campaign shell in Meta? No ad or budget will be published.",
      pause: "Pause this campaign on Meta?",
      tunnel: S.running
        ? "Stop receiving messages through this tunnel?"
        : "Expose only the signed webhook endpoint using a temporary Cloudflare tunnel?",
      pilot: t?.pilot && !t.pilot.stop
        ? "Auto film rokni hai? Jo ban chuka hai woh rehta hai."
        : "Tool khud character banaye, customer se poochay aur film banaye? Customer ko messages jayenge aur credits lagenge. Film bhejne se pehle aap se poochega.",
      disconnect: "Clear all tokens and disable live sending?",
      close: "Close this chat and permanently remove its local media?",
      delete: "Delete this chat and its files from this Mac?",
      resume: "Resume automatic demo replies in this conversation?",
      manual: "Take over this thread and stop the bot?",
      removeDraft: "Remove local brief?",
      removeExpense: "Kya yeh kharcha list se hatana hai?",
      removePayment: "Kya yeh payment hisab se hatani hai?",
      removeAccount: "Kya yeh account hatana hai?",
      receiptNo: "Yeh payment nahi hai? List se hat jayegi, chat mein tasveer rahegi.",
      given: "Kya yeh project / video customer ko deliver ho chuki hai? Delivered mark karne par is chat par koi aur auto-reminder nahi jayega aur 7 din baad purani media khud clean ho jayegi.",
      ungiven: "Kya is project ka Delivered status wapas lena hai?",
      accountShow: "Bot customer ko payment ka number khud dene ka yeh faisla badlein?",
      unteach: "Kya yeh jawab list se hatana hai?",
      redo: "Hero picture se 3D demo dobara banana hai? Is par 20 Fazita credits lagenge.",
      sendVideo:
        t?.channel == "By hand"
          ? "Kya aap ne video khud bhej di hai?"
          : "Send this " + v + " to " + t?.name + " via " + t?.channel + "?",
      produce:
        v == "Scenes"
          ? missingScenes
            ? "Kya aap " +
              missingScenes +
              " scenes ki 3D film banana chahte hain? Is par " +
              missingScenes * 25 +
              " Fazita credits lagenge."
            : "Saare scenes tayyar hain. Film mukammal karni hai? Koi Fazita credit nahi lagega."
          : v == "Film"
            ? "Combine the clips and create a review copy?"
            : "Send only the cartoon to " +
              v +
              " and spend provider credits for one clip?",
    };
    if (asks[a] && !confirm(asks[a])) return;
    let r;
    if (a == "toggle") {
      if (
        v == "live" &&
        !S.settings.live &&
        !confirm(
          "Live sending shuru karni hai? Connected channels par har naye 3D demo par 25 Fazita credits lagenge.",
        )
      )
        return;
      let cur = v == "demo3d" ? S.settings.demo3d !== false : !!S.settings[v];
      r = await post("settings", { values: { [v]: !cur } });
    } else if (a == "simulate")
      r = await post(
        "receive",
        v == "sample" ? { example: true } : { text: v },
      );
    else if (["reply", "parent"].includes(a)) {
      let text = $("#" + a).value.trim();
      let att =
        a == "reply" && pendingFile && pendingFile.chatId == id
          ? pendingFile.file
          : null;
      if (!text && !att) return;
      if (a == "reply" && !att && /^\s*@\s*bot\b/i.test(text)) {
        let res = await post("botPlan", { text });
        let p = res.plan || {};
        modal(
          "@bot ne yeh samjha",
          '<p>' +
            esc(p.understood || "Hidayat samajh li.") +
            "</p>" +
            form(
              "botRun",
              area("reply", "Customer ko yeh message jayega (khali chhorein to kuch nahi jayega)", p.reply || "") +
                field("remember", "Bot yeh yaad rakhega", p.remember || ""),
              "Theek hai, kar do",
              "send",
            ),
        );
        $("#botRun").dataset.order = p.order || "";
        $("#botRun").dataset.action = p.action || "none";
        return;
      }
      if (
        a == "reply" &&
        t.channel != "Test" &&
        t.channel != "By hand" &&
        !confirm("Send to " + t.name + " on " + t.channel + "?")
      )
        return;
      if (att) {
        const data = await new Promise((ok, no) => {
          let r = new FileReader();
          r.onload = () => ok(r.result.split(",")[1]);
          r.onerror = () => no(Error("File read nahi ho saki"));
          r.readAsDataURL(att);
        });
        r = await post("reply", { text, data, type: att.type });
        pendingFile = null;
        toast("Bhej raha hun…");
      } else {
        r = await post(a == "reply" ? "reply" : "receive", { text });
      }
    } else
      r = await post(a, {
        ...([
          "stageAd",
          "removeDraft",
          "removeExpense",
          "removeAdspend",
          "removePayment",
          "removeAccount",
          "unteach",
          "pause",
          "redo",
          "geminiRemove",
          "geminiToggle",
          "geminiTest",
          "followupSend",
          "followupDone",
          "followupRemove",
          "receiptNo",
          "accountShow",
        ].includes(a)
          ? { id: v }
          : {}),
        channel: v,
        which: v,
        kind: v,
        file: v,
      });
    if (a == "geminiTestAll") keyRows = r.rows;
    if (a == "unteach" && trainEdit.id == v) trainEdit = { id: "", q: "", a: "" };
    await refresh(true);
    if (r.info) toast("Verified · " + r.info);
  }, b);
});
refresh(true).catch((e) => toast(e.message));
if (CLOUD) {
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !busy) refresh().catch(() => {});
  });
}
// This Mac says at once when something changed. Asking every few seconds is only the way without that line.
let line, soon, relinked, ticks = 0;
function listen() {
  if (document.hidden) {
    line?.close(); // a browser keeps only six lines to one address, hidden tabs must not use them up
    line = null;
    return;
  }
  if (line) return;
  line = new EventSource("/api/live");
  line.onopen = () => {
    refresh().catch(() => {});
    window.WA?.live({ k: "wastate" }); // what came while nobody listened
  };
  line.onmessage = (e) => {
    const d = JSON.parse(e.data);
    if (d.k == "typing" && d.id) {
      const was = typing[d.id];
      typing[d.id] = d.state;
      if (page == "Inbox" && S && [was, d.state].some((x) => x in { typing: 1, recording: 1 })) patchInbox(frozen());
    }
    if (d.k != "state" && d.k != "wastate") return window.WA?.live(d);
    relinked ||= d.k == "wastate";
    soon ||= setTimeout(async () => {
      soon = 0;
      if (!busy) await refresh().catch(() => {});
      if (relinked) window.WA?.live({ k: "wastate" });
      relinked = false;
    }, 250);
  };
}
if (!CLOUD) {
  const s = document.createElement("script");
  s.src = "whatsapp.js"; // not on the web view: private chats never leave this Mac
  document.body.append(s);
  document.addEventListener("visibilitychange", listen);
  setInterval(watchTyping, 25000); // the bridge goes offline again when this stops for a minute
  listen();
}
setInterval(() => {
  if (line?.readyState == 1 && ++ticks % 6) return;
  if (!busy && (!CLOUD || !document.hidden))
    refresh().catch((e) => {
      if (!CLOUD && !wasBusy) toast("Studio offline. Reopen StoryDesk.command.");
      else if (e?.message) toast(e.message);
    });
}, 2600);
