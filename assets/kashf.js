// Online preliminary check-up (kashf.html): one page of questions at a time,
// branching on the main complaint, then the answers go to the clinic on WhatsApp.
// Nothing is sent to a server; progress is kept in this browser only.
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const clinic = window.JOZOUR || {};
  const toDigits = (s) => String(s || "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[^\d+]/g, "");
  const WA = toDigits(clinic.whatsapp).replace(/^\+/, "");
  const STORE = "jozour-kashf-v1";

  // Clinic details in the intro.
  document.querySelectorAll("[data-clinic]").forEach((el) => {
    const v = (clinic[el.dataset.clinic] || "").trim();
    if (!v) { el.hidden = true; return; }
    el.textContent = v;
    if (el.dataset.clinic === "phone") el.href = `tel:${toDigits(v)}`;
  });

  /* ---------- Questions ----------
     type: text | tel | number | textarea | one (single choice) | many (multi choice) | file
     options: strings, or { v, more: "placeholder" } to ask a follow-up text when picked,
              or { v, only: true } for an option that clears the others (e.g. "none"). */
  const YES_NO = ["نعم", "لا"];
  const PAGES = [
    { id: "info", title: "بياناتك", fields: [
      { id: "name", label: "الاسم بالكامل", type: "text", req: true, auto: "name" },
      { id: "age", label: "السن", type: "number", req: true },
      { id: "phone", label: "رقم الواتساب", type: "tel", req: true, ph: "01xxxxxxxxx" },
      { id: "address", label: "العنوان", type: "text", ph: "مثال: الرضوان، أسوان" },
    ] },
    { id: "med", title: "التاريخ المرضي", fields: [
      { id: "chronic", label: "هل بتعاني من أي أمراض مزمنة؟", hint: "اختار كل اللي ينطبق عليك", type: "many", req: true,
        options: ["ضغط", "سكر", "غدة", "أمراض قلب", "سيولة في الدم أو بتاخد أدوية سيولة", "حساسية من أدوية أو بنج", { v: "أخرى", more: "اكتبها" }, { v: "لا توجد أي أمراض مزمنة", only: true }] },
      { id: "meds", label: "بتاخد أي أدوية بشكل منتظم؟", type: "one", req: true, options: [{ v: "نعم", more: "اذكرها" }, "لا"] },
      { id: "surgery", label: "عملت أي عمليات جراحية خلال آخر 6 شهور؟", type: "one", req: true, options: [{ v: "نعم", more: "اذكرها" }, "لا"] },
      { id: "smoker", label: "مدخن؟", type: "one", req: true, options: YES_NO },
      { id: "pregnant", label: "حامل؟", hint: "للسيدات فقط", type: "one", options: ["لا", "نعم", "مش متأكدة"] },
    ] },
    { id: "complaint", title: "الشكوى", fields: [
      { id: "complaint", label: "بتشتكي من إيه؟", type: "one", req: true, big: true, options: [
        { v: "عندي ألم في ضرس أو سنة", key: "pain" },
        { v: "عندي ضروس مخلوعة عايز أعوضها", key: "missing" },
        { v: "عندي نزيف في اللثة", key: "gums" },
        { v: "شكل ابتسامتي مش عاجبني وعايز أظبطه", key: "smile" },
        { v: "حاجة تانية", key: "other" },
      ] },
    ] },
    { id: "pain", when: "pain", title: "الألم", fields: [
      { id: "p_where", label: "مكان الألم", type: "one", req: true, letters: true, options: ["الفك العلوي يمين", "الفك العلوي شمال", "الفك السفلي يمين", "الفك السفلي شمال", "الأسنان الأمامية", "مش عارف أحدد"] },
      { id: "p_kind", label: "طبيعة الألم", hint: "ممكن تختار أكتر من حاجة", type: "many", req: true, options: ["ألم مستمر", "ألم بييجي ويختفي", "ألم مع المضغ", "نبض في الضرس", "ألم بيصحيني من النوم"] },
      { id: "p_trig", label: "إيه اللي بيزوّد الألم؟", hint: "ممكن تختار أكتر من حاجة", type: "many", req: true, options: ["الحاجة السخنة", "الحاجة الساقعة", "الحلويات", "المضغ", { v: "مفيش حاجة معينة", only: true }] },
      { id: "p_since", label: "الألم بدأ من إمتى؟", type: "text", req: true, ph: "مثال: 5 أيام" },
      { id: "p_swell", label: "فيه ورم أو خراج؟", type: "one", req: true, options: ["نعم", "لا", "مش متأكد"] },
      { id: "p_filled", label: "الألم في ضرس اتحشى قبل كده؟", type: "one", req: true, letters: true, options: ["لا", "حشو عادي", "حشو عصب", "مش متأكد"] },
      { id: "p_spread", label: "الألم بيمتد لأماكن تانية (الودن، الرقبة، جنب الوش)؟", type: "one", req: true, letters: true, options: YES_NO },
    ] },
    { id: "missing", when: "missing", title: "تعويض الأسنان", fields: [
      { id: "m_where", label: "المكان اللي عايز تعوض فيه الأسنان أو الضروس المخلوعة", type: "many", req: true, options: ["الفك العلوي يمين", "الفك العلوي شمال", "الفك السفلي يمين", "الفك السفلي شمال", "الأسنان الأمامية فوق", "الأسنان الأمامية تحت"] },
      { id: "m_since", label: "خلعت الأسنان أو الضروس من قد إيه؟", type: "text", ph: "مثال: سنة أو أكتر" },
      { id: "m_count", label: "محتاج تعوض كام ضرس أو سنة؟", type: "text", ph: "مثال: ضرسين" },
      { id: "m_pref", label: "بتفضّل نوع معين للتعويض؟", type: "one", req: true, letters: true, options: ["تركيب ثابت", "تركيب متحرك", "زراعة الأسنان", "مش محدد بالظبط إيه الأنسب"] },
      { id: "m_prev", label: "عملت أي نوع تركيبات في المكان ده قبل كده؟", type: "one", req: true, letters: true, options: YES_NO },
    ] },
    { id: "gums", when: "gums", title: "اللثة", fields: [
      { id: "g_brush", label: "فيه نزيف مع استخدام الفرشاة؟", type: "one", req: true, letters: true, options: ["نعم", "لا", "أحيانًا"] },
      { id: "g_sens", label: "فيه حساسية أو ألم مع المضمضة والحاجات الساقعة؟", type: "one", req: true, letters: true, options: ["نعم", "لا", "أحيانًا"] },
      { id: "g_loose", label: "بتحس بحركة في الأسنان أو الضروس؟", type: "one", req: true, letters: true, options: YES_NO },
      { id: "g_breath", label: "بتحس برائحة فم مش لطيفة مستمرة؟", type: "one", req: true, letters: true, options: ["نعم", "لا", "مش متأكد"] },
      { id: "g_brushing", label: "بتستخدم فرشاة ومعجون كل قد إيه؟", type: "one", req: true, letters: true, options: ["مرة يوميًا أو أكتر", "كل كام يوم", "نادرًا"] },
    ] },
    { id: "smile", when: "smile", title: "الابتسامة", fields: [
      { id: "s_dislike", label: "إيه اللي مش عاجبك في ابتسامتك؟", hint: "ممكن تختار أكتر من حاجة", type: "many", req: true, options: ["لون الأسنان", "شكل الأسنان", "حجم الأسنان مش متناسق", "فيه فراغات أو تزاحم", "لثتي باينة مع الابتسامة", "شكل الابتسامة عامةً مش مريح", { v: "مش قادر أحدد", only: true }] },
      { id: "s_goal", label: "نفسك توصل لإيه؟", type: "one", req: true, options: ["أبيّض أسناني", "أظبط شكل وترتيب الأسنان الأمامية", "أسد الفراغات", "مش قادر أحدد، محتاج رأي متخصص"] },
      { id: "s_event", label: "فيه مناسبة معينة بتحضّر لها؟", type: "one", req: true, options: [{ v: "نعم", more: "إمتى؟ مثال: فرح بعد شهرين" }, "لا"] },
      { id: "s_plan", label: "مقرر طريقة علاجية معينة لحالتك؟", type: "one", req: true, options: ["تقويم", "حشوات تجميلية", "تركيبات تجميلية (مثال: فينير)", "جلسات تبييض", "تنظيف وتلميع الأسنان", "حابب أعرف كل الحلول"] },
    ] },
    { id: "other", when: "other", title: "الشكوى", fields: [
      { id: "o_text", label: "اكتب شكوتك بالتفصيل", type: "textarea", req: true, ph: "مثال: سنة مكسورة من قدام، أو عايز أكشف على طفلي…" },
    ] },
    { id: "extra", title: "حاجة أخيرة", fields: [
      { id: "notes", label: "اكتب هنا لو حابب تضيف حاجة عن حالتك", hint: "اختياري", type: "textarea" },
      { id: "photo", label: "صورة للمكان اللي بتشتكي منه", hint: "اختياري — هتساعدنا كتير في تحديد المشكلة وأنسب طريقة لحلها", type: "file" },
    ] },
  ];

  /* ---------- State ---------- */
  let ans = {};
  let photo = null; // File; never stored
  try { ans = JSON.parse(localStorage.getItem(STORE) || "{}") || {}; } catch { ans = {}; }
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(ans)); } catch {} };
  const branch = () => (PAGES[2].fields[0].options.find((o) => o.v === ans.complaint) || {}).key;
  const flow = () => PAGES.filter((p) => !p.when || p.when === branch());
  let idx = 0;

  const els = { intro: $("#intro"), wizard: $("#wizard"), page: $("#page"), err: $("#e-page"), next: $("#next"), back: $("#back"), bar: $("#bar"), done: $("#done"), form: $("#wiz") };
  if (Object.keys(ans).length) $("#resume-note").hidden = false;

  /* ---------- Rendering ---------- */
  const optV = (o) => (typeof o === "string" ? o : o.v);
  const h = (tag, props = {}, ...kids) => {
    const el = Object.assign(document.createElement(tag), props);
    kids.flat().forEach((k) => k != null && el.append(k));
    return el;
  };

  function fieldEl(f) {
    const hint = f.hint ? h("p", { className: "hint", textContent: f.hint }) : null;
    const star = f.req ? h("span", { className: "req", textContent: " *", ariaHidden: "true" }) : null;

    if (f.type === "one" || f.type === "many") {
      const box = h("fieldset", { className: "q", id: `q-${f.id}` });
      box.append(h("legend", {}, f.label, star));
      if (hint) box.append(hint);
      const chips = h("div", { className: "chips" + (f.big ? " col" : "") });
      const cur = ans[f.id] || (f.type === "many" ? [] : "");
      f.options.forEach((o, i) => {
        const v = optV(o);
        const checked = f.type === "many" ? cur.includes(v) : cur === v;
        const input = h("input", { type: f.type === "many" ? "checkbox" : "radio", name: f.id, value: v, checked });
        const label = h("label", { className: "chip" + (f.big ? " big" : "") },
          input,
          f.letters ? h("span", { className: "letter", textContent: String.fromCharCode(65 + i) }) : h("span", { className: "tick" }),
          h("span", { textContent: v }));
        chips.append(label);
      });
      box.append(chips);
      // Follow-up text boxes ("اذكرها")
      f.options.filter((o) => o.more).forEach((o) => {
        const key = `${f.id}__${o.v}`;
        const inp = h("input", { type: "text", className: "more", placeholder: o.more, value: ans[key] || "", maxLength: 200 });
        inp.dataset.key = key; inp.dataset.for = o.v;
        inp.addEventListener("input", () => { ans[key] = inp.value; save(); });
        box.append(inp);
      });
      const sync = () => {
        box.querySelectorAll(".more").forEach((m) => {
          const on = f.type === "many" ? (ans[f.id] || []).includes(m.dataset.for) : ans[f.id] === m.dataset.for;
          m.hidden = !on;
        });
      };
      chips.addEventListener("change", (e) => {
        const t = e.target;
        if (f.type === "many") {
          const only = f.options.filter((o) => o.only).map(optV);
          if (t.checked && only.includes(t.value)) chips.querySelectorAll("input").forEach((c) => { if (c !== t) c.checked = false; });
          else if (t.checked) chips.querySelectorAll("input").forEach((c) => { if (only.includes(c.value)) c.checked = false; });
          ans[f.id] = [...chips.querySelectorAll("input:checked")].map((c) => c.value);
        } else {
          ans[f.id] = t.value;
        }
        save(); sync(); clearErr(box);
        // Single-question pages move on by themselves, like Tally.
        if (f.type === "one" && f.big && !t.closest("label").nextElementSibling?.matches?.(".more")) setTimeout(() => go(1), 220);
      });
      sync();
      return box;
    }

    if (f.type === "file") {
      const box = h("div", { className: "q" });
      const input = h("input", { type: "file", accept: "image/*", id: `f-${f.id}`, className: "file-input" });
      const preview = h("div", { className: "file-preview" });
      const drop = h("label", { className: "drop", htmlFor: `f-${f.id}` },
        h("span", { innerHTML: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4m0 0-5 5m5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>' }),
        h("span", { textContent: "اضغط واختار صورة أو صوّر دلوقتي" }));
      const show = () => {
        preview.replaceChildren();
        if (!photo) return;
        const img = h("img", { alt: "الصورة اللي اخترتها", src: URL.createObjectURL(photo) });
        const rm = h("button", { type: "button", className: "btn btn-sm", textContent: "شيل الصورة" });
        rm.addEventListener("click", () => { photo = null; input.value = ""; show(); });
        preview.append(img, rm);
      };
      input.addEventListener("change", () => {
        const file = input.files[0];
        if (file && file.size > 10 * 1024 * 1024) { showErr("الصورة أكبر من 10 ميجا، اختار صورة أصغر."); input.value = ""; return; }
        photo = file || null; show();
      });
      box.append(h("label", { htmlFor: `f-${f.id}` }, f.label), ...[hint, drop, input, preview].filter(Boolean));
      show();
      return box;
    }

    // text / tel / number / textarea
    const id = `f-${f.id}`;
    const input = f.type === "textarea"
      ? h("textarea", { id, rows: 4, maxLength: 800, placeholder: f.ph || "" })
      : h("input", { id, type: f.type === "number" ? "text" : f.type, placeholder: f.ph || "", maxLength: 120 });
    if (f.type === "number") { input.inputMode = "numeric"; input.maxLength = 3; }
    if (f.type === "tel") { input.inputMode = "tel"; input.dir = "ltr"; input.autocomplete = "tel"; }
    if (f.auto) input.autocomplete = f.auto;
    input.value = ans[f.id] || "";
    input.addEventListener("input", () => { ans[f.id] = input.value; save(); clearErr(input.closest(".q")); });
    return h("div", { className: "q", id: `q-${f.id}` }, h("label", { htmlFor: id }, f.label, star), hint, input);
  }

  function render() {
    const pages = flow();
    const p = pages[idx];
    els.page.replaceChildren(h("h2", { className: "page-title", textContent: p.title }), ...p.fields.map(fieldEl));
    els.err.textContent = "";
    els.back.hidden = false;
    els.next.textContent = idx === pages.length - 1 ? "ابعت حالتي للدكتور" : "التالي";
    els.bar.style.width = `${Math.round((idx / pages.length) * 100)}%`;
    const first = els.page.querySelector("input:not([type=file]),textarea");
    if (first && matchMedia("(hover: hover)").matches) first.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------- Validation ---------- */
  function clearErr(box) { if (box) box.classList.remove("bad"); els.err.textContent = ""; }
  function showErr(msg) { els.err.textContent = msg; }
  function validate(p) {
    for (const f of p.fields) {
      const box = $(`#q-${f.id}`);
      const v = ans[f.id];
      let msg = "";
      if (f.req && (!v || (Array.isArray(v) ? !v.length : !String(v).trim()))) msg = f.type === "one" || f.type === "many" ? `اختار إجابة لسؤال: ${f.label}` : `اكتب ${f.label}`;
      else if (f.id === "phone" && v && !/^(\+?20)?0?1[0125]\d{8}$/.test(toDigits(v)) && !/^\+\d{8,15}$/.test(toDigits(v))) msg = "اكتب رقم واتساب صحيح، مثل 01012345678";
      else if (f.id === "age" && v && !(+toDigits(v) > 0 && +toDigits(v) < 110)) msg = "اكتب السن بالأرقام";
      else if (f.id === "name" && v && v.trim().length < 2) msg = "اكتب اسمك";
      else if (f.options) {
        const picked = Array.isArray(v) ? v : [v];
        const miss = f.options.find((o) => o.more && picked.includes(o.v) && !(ans[`${f.id}__${o.v}`] || "").trim());
        if (miss) msg = `${miss.more}: ${f.label}`;
      }
      if (msg) {
        if (box) { box.classList.add("bad"); box.scrollIntoView({ behavior: "smooth", block: "center" }); box.querySelector("input,textarea")?.focus({ preventScroll: true }); }
        showErr(msg);
        return false;
      }
    }
    return true;
  }

  /* ---------- Navigation ---------- */
  function go(step) {
    const pages = flow();
    if (step > 0 && !validate(pages[idx])) return;
    if (step > 0 && idx === pages.length - 1) return finish();
    if (step < 0 && idx === 0) { els.wizard.hidden = true; els.intro.hidden = false; return; }
    idx = Math.max(0, Math.min(pages.length - 1, idx + step));
    render();
  }
  // Analytics: only that someone started / finished / opened WhatsApp, never what they answered.
  const track = (name, params) => { if (window.gtag) window.gtag("event", name, params || {}); };
  let counted = {}; // each step counts once per person, even if they go back and edit
  const countContact = () => { if (!counted.contact) { counted.contact = true; track("contact", { method: "whatsapp_kashf" }); } };
  $("#start").addEventListener("click", () => { if (!counted.start) { counted.start = true; track("kashf_start"); } els.intro.hidden = true; els.wizard.hidden = false; idx = 0; render(); });
  els.form.addEventListener("submit", (e) => { e.preventDefault(); go(1); });
  els.back.addEventListener("click", () => go(-1));

  /* ---------- Message to the clinic ---------- */
  function fmt(f) {
    const v = ans[f.id];
    if (v == null || (Array.isArray(v) ? !v.length : !String(v).trim())) return "";
    const list = Array.isArray(v) ? v : [v];
    return list.map((x) => { const more = (ans[`${f.id}__${x}`] || "").trim(); return more ? `${x} (${more})` : x; }).join("، ");
  }
  function buildMessage() {
    const ref = "JZ-" + new Date().toISOString().slice(2, 10).replace(/-/g, "") + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
    const lines = ["🦷 *كشف مبدئي أونلاين — موقع مركز جذور*", `رقم الطلب: ${ref}`, ""];
    flow().forEach((p) => {
      const rows = p.fields.filter((f) => f.type !== "file").map((f) => [f, fmt(f)]).filter(([, v]) => v);
      if (!rows.length) return;
      lines.push(`*${p.title}*`);
      rows.forEach(([f, v]) => lines.push(`• ${f.label.replace(/[؟?]$/, "")}: ${v}`));
      lines.push("");
    });
    if (photo) lines.push("📷 هبعت صورة للمكان في الرسالة الجاية.");
    return lines.join("\n").trim();
  }

  function finish() {
    const msg = buildMessage();
    const url = `https://wa.me/${WA}?text=${encodeURIComponent(msg)}`;
    if (!counted.done) { counted.done = true; track("kashf_done"); }
    els.bar.style.width = "100%";
    els.wizard.hidden = true;
    const d = els.done;
    d.replaceChildren();
    d.append(
      h("div", { className: "done-ic", innerHTML: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.7 2.7L16 9.8"/></svg>' }),
      h("h2", { className: "h1", textContent: "خطوة أخيرة: ابعت حالتك على واتساب" }),
      h("p", { className: "lede", textContent: "إجاباتك جاهزة في رسالة. اضغط الزرار وابعتها، وهيراجع الطبيب المختص حالتك ويتواصل معاك على واتساب. الخدمة حاليًا مجانية بالكامل ومقدمة من الفريق الطبي بالمركز." }),
    );
    const acts = h("div", { className: "done-acts" });
    // A button, not a link: Analytics records the address of outbound links, and this one holds the patient's answers.
    const waBtn = h("button", { type: "button", className: "btn btn-solid btn-lg", innerHTML: '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3z"/></svg>ابعت حالتي على واتساب' });
    waBtn.addEventListener("click", () => {
      countContact();
      const w = window.open(url, "_blank");
      if (w) w.opener = null; else location.href = url; // in-app browsers that block new tabs
    });
    acts.append(waBtn);
    // On phones that can share files, send the photo and the text together.
    if (photo && navigator.canShare && navigator.canShare({ files: [photo] })) {
      const share = h("button", { type: "button", className: "btn btn-green btn-lg", textContent: "ابعت الرسالة مع الصورة" });
      share.addEventListener("click", async () => {
        try { await navigator.share({ files: [photo], text: msg }); countContact(); } catch {}
      });
      acts.append(share);
      acts.append(h("p", { className: "soft small", textContent: "زرار «مع الصورة» هيفتحلك قايمة المشاركة: اختار واتساب وبعدين محادثة مركز جذور (" + (clinic.phone || "") + ")." }));
    } else if (photo) {
      acts.append(h("p", { className: "soft small", textContent: "بعد ما تبعت الرسالة، ابعت الصورة في نفس المحادثة." }));
    }
    d.append(acts);

    // Fallback: copy the message if WhatsApp links are blocked.
    const copy = h("button", { type: "button", className: "btn btn-sm", textContent: "انسخ الرسالة" });
    copy.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(msg); copy.textContent = "اتنسخت ✓"; }
      catch { const ta = h("textarea", { className: "copy-box", value: msg, readOnly: true }); copy.after(ta); ta.select(); }
    });
    d.append(h("p", { className: "soft small" }, "لو واتساب ما فتحش: انسخ الرسالة وابعتها على ", h("bdi", { dir: "ltr", textContent: clinic.whatsapp || "" }), " "), copy);

    const restart = h("button", { type: "button", className: "btn btn-sm", textContent: "ابدأ من الأول لشخص تاني" });
    restart.addEventListener("click", () => { ans = {}; photo = null; counted = {}; save(); d.hidden = true; els.intro.hidden = false; $("#resume-note").hidden = true; window.scrollTo(0, 0); });
    const edit = h("button", { type: "button", className: "btn btn-sm", textContent: "عدّل إجاباتي" });
    edit.addEventListener("click", () => { d.hidden = true; els.wizard.hidden = false; render(); });
    d.append(h("div", { className: "done-more" }, edit, restart));
    d.append(h("p", { className: "soft small", textContent: "لو عندك استفسار عاجل، كلمنا على " + (clinic.phone || "") + " أو ابعتلنا على صفحة المركز." }));
    d.hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
    // Open WhatsApp right away; the button stays for browsers that block pop-ups.
    if (!photo) { countContact(); window.open(url, "_blank", "noopener"); }
  }
})();
