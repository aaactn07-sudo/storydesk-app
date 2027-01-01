// The login page, the same on the web and on each computer. "api" does the work: login, signup, forgot, google, setPassword, join, logout.
(() => {
  const input = (name, label, type, auto) =>
    "<label>" + label + "<input type=" + type + ' name="' + name + '" autocomplete="' + auto + '" required' + (auto == "new-password" ? " minlength=8" : "") + "></label>";
  const EMAIL = input("email", "Email", "email", "email"),
    NEW = input("password", "Password (kam az kam 8 huroof)", "password", "new-password");
  const go = (mode, text) => '<button type="button" class="link" data-go="' + mode + '">' + text + "</button>";
  const FORMS = {
    in: ["Login", "Apne email aur password se login karein", EMAIL + input("password", "Password", "password", "current-password"), "Login karein"],
    up: ["Naya account", "Account banane ke baad admin manzoori dega, phir tool khulega", input("name", "Naam", "text", "name") + EMAIL + NEW, "Account banayein"],
    forgot: ["Password bhool gaye?", "Email likhein, naya password rakhne ka link aap ko mail ho jayega", EMAIL, "Link bhejein"],
    new: ["Naya password", "Ab yahan apna naya password rakhein", NEW, "Password save karein"],
  };
  const TEXTS = {
    pending: ["Admin ki manzoori baqi hai", "Aap ka account ban gaya hai. Admin ko darkhwast chali gayi hai, manzoori milte hi yeh page khud khul jayega."],
    approved: ["Aap ka account manzoor hai", "StoryDesk apne computer par kholein aur isi email aur password se login karein."],
    blocked: ["Access band hai", "Admin ne is account ki access band ki hui hai."],
  };
  let shown = "";

  window.StoryLogin = {
    hide() {
      shown = "";
      document.getElementById("cloudAuth")?.remove();
    },
    show(mode, api, email = "", force = false) {
      // a screen that the person has opened (new account, forgotten) stays while the page refreshes
      if (!force && (shown == mode || shown == "new" || (mode == "in" && ["up", "forgot"].includes(shown)))) return;
      shown = mode;
      let el = document.getElementById("cloudAuth");
      if (!el) {
        el = document.createElement("div");
        el.id = "cloudAuth";
        el.className = "cloud-auth";
        document.body.appendChild(el);
      }
      const f = FORMS[mode],
        [head, text] = f || TEXTS[mode];
      el.innerHTML =
        '<section class="box cloud-card stack"><div class="brand"><img src="logo.svg" alt="">StoryDesk</div><h2>' + head + "</h2><p>" + text + "</p>" +
        (f
          ? '<form class="stack" data-form="' + mode + '">' + f[2] + '<button type="submit" class="primary">' + f[3] + '</button><div class="notice" role="alert" hidden></div></form>'
          : '<p>Login: <b data-who></b></p>') +
        (mode == "in" ? '<div class="actions">' + go("up", "Naya account") + (api.forgot ? go("forgot", "Password bhool gaye?") : '<a class="link" target="_blank" rel="noopener" data-forgot>Password bhool gaye?</a>') + "</div>" : "") +
        (["up", "forgot", "new"].includes(mode) ? '<div class="actions">' + go("in", mode == "new" ? "Wapas" : "Wapas login par") + "</div>" : "") +
        (api.google && ["in", "up"].includes(mode) ? '<div class="cloud-or">ya</div><button type="button" class="outline" data-google>Google se login</button>' : "") +
        (mode == "forgot" && api.google ? "<small>Mail na aaye to Google se login karein, phir naya password rakhein.</small>" : "") +
        (!f && api.join && mode != "blocked"
          ? '<div class="cloud-or">ya</div><form class="stack" data-form="join">' + input("code", "Team ka code mila hai?", "text", "off") + '<button type="submit" class="outline">Shuru karein</button><div class="notice" role="alert" hidden></div></form>'
          : "") +
        (!f && api.google && mode != "blocked" ? '<div class="actions">' + go("new", "Naya password rakhein") + "</div>" : "") +
        (f ? "" : '<button type="button" class="outline" data-logout>Doosre account se login</button>') +
        "</section>";
      const who = el.querySelector("[data-who]");
      if (who) who.textContent = email;
      if (email && f) for (const x of el.querySelectorAll("input[name=email]")) x.value = email;
      const forgot = el.querySelector("[data-forgot]");
      if (forgot) forgot.href = api.page + "#forgot";
      el.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => this.show(b.dataset.go, api, el.querySelector("input[name=email]")?.value, true)));
      const run = async (btn, note, fn) => {
        btn.disabled = true;
        if (note) note.hidden = true;
        try {
          const said = await fn();
          if (said && note) {
            note.className = "notice";
            note.textContent = said;
            note.hidden = false;
          }
        } catch (e) {
          const box = note || el.querySelector(".notice");
          if (box) {
            box.className = "notice red";
            box.textContent = e?.message || "Internet se rabta nahi ho saka";
            box.hidden = false;
          }
        } finally {
          btn.disabled = false;
        }
      };
      const google = el.querySelector("[data-google]"),
        out = el.querySelector("[data-logout]");
      if (google) google.onclick = () => run(google, null, api.google);
      if (out) out.onclick = () => run(out, null, api.logout);
      for (const form of el.querySelectorAll("form"))
        form.onsubmit = (ev) => {
          ev.preventDefault();
          const d = Object.fromEntries(new FormData(form));
          run(form.querySelector("[type=submit]"), form.querySelector(".notice"), () => api[{ in: "login", up: "signup", forgot: "forgot", new: "setPassword", join: "join" }[form.dataset.form]](d));
        };
      el.querySelector("input")?.focus();
    },
  };
})();
