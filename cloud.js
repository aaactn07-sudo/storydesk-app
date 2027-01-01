(() => {
  const cfg = window.STORYDESK_CLOUD || {};
  if (!cfg.url || !cfg.anon || !window.supabase?.createClient) return;

  const client = window.supabase.createClient(cfg.url, cfg.anon);
  const BLANK =
    "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
  const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "video/mp4"]);
  const NAME_RE = /^[a-f0-9]{32}\/[a-zA-Z0-9._-]{1,80}$/;

  let cachedStateAt = null;
  let cachedStateText = "";
  let email = ""; // the account of this login
  let managerOf = null; // owner id when this login is a manager or an admin
  const TEXTS = ["pending", "approved", "blocked"];
  const blobCache = new Map();
  const inFlight = new Set();
  const retryAfter = new Map();

  function clearCache() {
    cachedStateAt = null;
    cachedStateText = "";
    for (const url of blobCache.values()) {
      try {
        URL.revokeObjectURL(url);
      } catch (_) {}
    }
    blobCache.clear();
    inFlight.clear();
    retryAfter.clear();
  }

  function ensureBanner() {
    let el = document.getElementById("cloudBanner");
    if (!el) {
      el = document.createElement("div");
      el.id = "cloudBanner";
      el.className = "cloud-banner";
      el.hidden = true;
      const top = document.getElementById("top");
      if (top && top.parentNode) top.insertAdjacentElement("afterend", el);
      else document.body.prepend(el);
    }
    return el;
  }

  function setBanner(text) {
    const el = ensureBanner();
    if (!text) {
      el.textContent = "";
      el.hidden = true;
    } else {
      el.textContent = text;
      el.hidden = false;
    }
  }

  const home = location.origin + location.pathname;
  const fail = (error, text) => {
    if (!error) return;
    const known = [
      [/invalid login/i, "Email ya password ghalat hai"],
      [/already registered/i, "Is email ka account pehle se hai. Login karein."],
      [/rate limit|security purposes/i, "Thori der baad dobara koshish karein"],
      [/not authorized|sending .*email/i, "Mail nahi ja saki. Google se login karke naya password rakhein."],
    ].find(([re]) => re.test(error.message || ""));
    throw Error(known ? known[1] : error.message || text);
  };
  const refresh = () => window.StoryRefresh?.(true);
  const loginApi = {
    async login(d) {
      const { error } = await client.auth.signInWithPassword({ email: d.email.trim(), password: d.password });
      fail(error, "Login nahi ho saka");
      await refresh();
    },
    async signup(d) {
      const { data, error } = await client.auth.signUp({ email: d.email.trim(), password: d.password, options: { data: { name: d.name.trim() }, emailRedirectTo: home } });
      fail(error, "Account nahi ban saka");
      if (!data.session) return "Is email ka account pehle se hai ya mail ki tasdeeq baqi hai. Login karke dekhein.";
      await refresh();
    },
    async forgot(d) {
      const { error } = await client.auth.resetPasswordForEmail(d.email.trim(), { redirectTo: home });
      fail(error, "Mail nahi ja saki");
      return "Agar is email ka account hai to link bhej diya gaya hai. Spam folder bhi dekhein.";
    },
    async google() {
      const { error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: home, queryParams: { prompt: "select_account" } } });
      fail(error, "Google login nahi ho saka");
    },
    async setPassword(d) {
      await setPassword(d.password);
      recovering = false;
      window.StoryLogin.hide();
      await refresh();
    },
    async join(d) {
      const { data, error } = await client.rpc("desk_join", { p_code: d.code });
      fail(error, "Server se rabta nahi ho saka");
      if (!data) throw Error("Code ghalat ya purana hai");
      await refresh();
    },
    logout: () => logout(),
  };
  let recovering = false; // came from the mail "password bhool gaye"

  function showAuth(mode) {
    window.StoryLogin.show(recovering ? "new" : mode, loginApi, email);
  }

  function hideAuth() {
    if (!recovering) window.StoryLogin.hide();
  }

  function formatSeen(ms) {
    if (!ms || Number.isNaN(ms)) return "abhi tak";
    return new Date(ms).toLocaleString("en-GB", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function showSeen(meta) {
    const seenMs = meta.seen_at ? Date.parse(meta.seen_at) : 0;
    if (!seenMs || Date.now() - seenMs > 90000) {
      setBanner("Mac band hai, " + formatSeen(seenMs) + " tak ka data");
    } else {
      setBanner("");
    }
  }

  async function managerState() {
    const { data, error } = await client.rpc("desk_manager_state", { p_since: cachedStateAt });
    if (error) throw Error(error.message || "Server se rabta nahi ho saka");
    if (!data) {
      clearCache();
      setBanner("");
      // no share in a panel: the approval opens the tool on the person's own computer
      const { data: me } = await client.rpc("desk_me");
      showAuth(TEXTS.includes(me?.status) ? me.status : "pending");
      return "";
    }
    managerOf = data.owner;
    hideAuth();
    showSeen(data);
    if (data.state) {
      cachedStateAt = data.state_at;
      cachedStateText = JSON.stringify(data.state);
    }
    return cachedStateText;
  }

  async function team(fn = "desk_team", args = {}) {
    const { data, error } = await client.rpc(fn, args);
    if (error) throw Error(error.message || "Server se rabta nahi ho saka");
    return data;
  }

  async function setPassword(password) {
    const { error } = await client.auth.updateUser({ password });
    fail(error, "Password save nahi ho saka");
  }

  async function state() {
    if (document.hidden && cachedStateText) return cachedStateText;
    const {
      data: { session },
    } = await client.auth.getSession();
    if (!session) {
      clearCache();
      setBanner("");
      showAuth("in");
      return "";
    }
    email = session.user.email || "";
    const { data: meta, error } = await client
      .from("desk_cloud")
      .select("owner,state_at,seen_at")
      .eq("owner", session.user.id)
      .maybeSingle();
    if (error) throw Error(error.message || "Server se rabta nahi ho saka");
    managerOf = null;
    if (!meta) return managerState();
    hideAuth();
    showSeen(meta);
    if (cachedStateText && meta.state_at && meta.state_at === cachedStateAt) {
      return cachedStateText;
    }
    const { data: full, error: err2 } = await client
      .from("desk_cloud")
      .select("state,state_at,seen_at")
      .eq("owner", session.user.id)
      .maybeSingle();
    if (err2) throw Error(err2.message || "Data load nahi ho saka");
    if (!full || !full.state) {
      setBanner("Mac band hai, abhi tak ka data");
      return "";
    }
    cachedStateAt = full.state_at;
    cachedStateText = JSON.stringify(full.state);
    return cachedStateText;
  }

  async function post(body) {
    const {
      data: { session },
    } = await client.auth.getSession();
    if (!session) {
      showAuth("in");
      throw Error("Pehle login karein");
    }
    const { data: row, error } = await client
      .from("desk_commands")
      .insert(managerOf ? { body, owner: managerOf } : { body })
      .select("id")
      .single();
    if (error) throw Error(error.message || "Command bhejne mein masla");
    const deadline = Date.now() + 90000;
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 1000));
      const { data: cur, error: pollErr } = await client
        .from("desk_commands")
        .select("status,result")
        .eq("id", row.id)
        .maybeSingle();
      if (pollErr) throw Error(pollErr.message || "Jawab check karne mein masla");
      if (cur && cur.status === "done") return cur.result || {};
    }
    throw Error("Mac se jawab nahi aaya");
  }

  function media(chatId, file) {
    const name = String(chatId || "") + "/" + String(file || "");
    if (!NAME_RE.test(name)) return BLANK;
    if (blobCache.has(name)) return blobCache.get(name);
    if (inFlight.has(name)) return BLANK;
    const until = retryAfter.get(name) || 0;
    if (until > Date.now()) return BLANK;
    inFlight.add(name);
    (async () => {
      try {
        const { data, error } = await client
          .from("desk_files")
          .select("mime,data")
          .eq("name", name)
          .maybeSingle();
        if (
          error ||
          !data ||
          !ALLOWED_MIME.has(data.mime) ||
          typeof data.data !== "string"
        ) {
          retryAfter.set(name, Date.now() + 20000);
          return;
        }
        const bin = atob(data.data);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const url = URL.createObjectURL(
          new Blob([bytes], { type: data.mime }),
        );
        blobCache.set(name, url);
        retryAfter.delete(name);
        if (window.StoryRefresh) window.StoryRefresh(true).catch(() => {});
      } catch (_) {
        retryAfter.set(name, Date.now() + 20000);
      } finally {
        inFlight.delete(name);
      }
    })();
    return BLANK;
  }

  async function logout() {
    clearCache();
    managerOf = null;
    setBanner("");
    try {
      await client.auth.signOut({ scope: "local" });
    } catch (_) {}
    const view = document.getElementById("view");
    if (view) view.innerHTML = "";
    showAuth("in");
  }

  client.auth.onAuthStateChange((event) => {
    if (event === "PASSWORD_RECOVERY") {
      recovering = true;
      showAuth("new");
    } else if (event === "SIGNED_IN" && window.StoryRefresh) {
      window.StoryRefresh(true).catch(() => {});
    } else if (event === "SIGNED_OUT") {
      clearCache();
      setBanner("");
      showAuth("in");
    }
  });

  if (location.hash == "#forgot") window.StoryLogin.show("forgot", loginApi);
  if (/error_code=otp_expired/.test(location.hash)) {
    window.StoryLogin.show("forgot", loginApi);
    document.querySelector("#cloudAuth .notice").textContent = "Yeh link purana ho gaya hai. Email likh kar naya mangwa lein.";
    document.querySelector("#cloudAuth .notice").hidden = false;
  }
  window.StoryCloud = { state, post, media, logout, team, setPassword, email: () => email };
})();
