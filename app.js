const $ = (id) => document.getElementById(id);
const rub = (n) => n.toLocaleString("ru-RU") + " ₽";
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const byId = (id) => DATA.machines.find((m) => m.id === id);
let picked = "excavator", hours = 8, calcNote = "";

document.querySelectorAll("[data-phone],[data-tel]").forEach((a) => {
  a.href = "tel:" + DATA.phone.replace(/[^+\d]/g, "");
  if ("phone" in a.dataset) a.textContent = DATA.phone;
});

/* ---------- экскаватор копает при прокрутке ---------- */
(function dig() {
  const N = 44, cv = $("dig"), ctx = cv.getContext("2d"), hero = $("hero"), stage = $("stage");
  const METERS = 13, G = DIG.ground, RATIO = DIG.ratio;      // ширина кадра в метрах, линия земли, пропорции
  const frames = Array.from({ length: N }, () => new Image());
  let W, H, gy, fw, fh, fx, fy, front, back, cur = calm ? 27 : 0, goal = cur, drawn = -1, dpr = 1;

  const load = (i) => new Promise((ok) => { const f = frames[i]; f.onload = f.onerror = ok; f.src = `img/dig/${String(i).padStart(2, "0")}.webp`; });
  load(cur).then(() => { drawn = -1; draw(); if (!calm) (async () => { // сначала каждый четвёртый кадр, потом остальные
    const order = [...Array(N).keys()].sort((a, b) => (a % 4 > 0) - (b % 4 > 0) || a - b);
    for (let k = 0; k < N; k += 4) { await Promise.all(order.slice(k, k + 4).filter((i) => i).map(load)); drawn = -1; }
  })(); });

  // выпуклый контур по точкам двух соседних положений ковша: это след, который он вынул
  function hull(p) {
    p = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (q) => { const r = []; for (const v of q) { while (r.length > 1 && c(r[r.length - 2], r[r.length - 1], v) <= 0) r.pop(); r.push(v); } r.pop(); return r; };
    return half(p).concat(half(p.reverse()));
  }
  const up = (p) => p.concat(p.filter((v) => v[1] > G).map((v) => [v[0], G - .01]));   // земля над ковшом тоже вынута
  const cuts = DIG.poly.map((p, i) => hull(up(i ? p.concat(DIG.poly[i - 1]) : p)));
  const deep = []; DIG.poly.reduce((m, p, i) => (deep[i] = Math.max(m, ...p.map((v) => v[1]))), 0);

  function soil(dark) {
    const c = document.createElement("canvas"); c.width = W * dpr; c.height = (H - gy) * dpr;
    const x = c.getContext("2d"); x.scale(dpr, dpr); const h = H - gy;
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const wave = (y, a, k) => { x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= W + 20; i += 20) x.lineTo(i, y + Math.sin(i / 210 + k) * a + Math.sin(i / 83 + k * 2) * a * .35); x.lineTo(W, h); x.closePath(); x.fill(); };
    const cols = dark ? ["#17100B", "#6E341D", "#9C7235"] : ["#3A281E", "#A4512E", "#DDA95A"];
    x.fillStyle = cols[0]; x.fillRect(0, 0, W, h);
    const y1 = h * (W < 761 ? .3 : .4), y2 = h * .93;
    x.fillStyle = cols[1]; wave(y1, 7, 1); x.fillStyle = cols[2]; wave(y2, 6, 3);
    for (let i = 0; i < W * h / 1500; i++) {
      const px = rnd() * W, py = rnd() * h, r = .8 + rnd() * rnd() * 7, top = py < y1;
      if (Math.abs(py - y1) < 16 || py > y2 - 14) continue;
      x.fillStyle = top ? (dark ? "#231710" : "#5A4131") : (dark ? "#59280F" : ["#8C4123", "#BC6A45"][i % 2]);
      x.beginPath(); x.ellipse(px, py, r * 1.35, r, rnd() * 3, 0, 7); x.fill();
    }
    return c;
  }
  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2); W = stage.clientWidth; H = stage.clientHeight;
    const phone = W < 761; gy = Math.round(H * (phone ? .69 : .665));
    const m = phone ? Math.min(W * 1.12 / METERS, (gy - 300) / 6.6) : Math.min((gy - 82) / 7, W * .66 / METERS);
    fw = m * METERS; fh = fw * RATIO; fx = W - fw + (phone ? m * .3 : -m * .1); fy = gy - fh * G;
    cv.width = W * dpr; cv.height = H * dpr; front = soil(false); back = soil(true); drawn = -1;
  }
  function draw() {
    const i = Math.round(cur); if (i === drawn) return;
    let k = i; while (k > 0 && !(frames[k].complete && frames[k].naturalWidth)) k--;
    const f = frames[k]; drawn = i;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.drawImage(front, 0, gy, W, H - gy);
    if (deep[k] > G) {
      ctx.save(); ctx.beginPath(); ctx.rect(0, gy - 1, W, H); ctx.clip(); ctx.beginPath();
      for (let j = 0; j <= k; j++) { cuts[j].forEach((p, n) => ctx[n ? "lineTo" : "moveTo"](fx + p[0] * fw, fy + p[1] * fh)); ctx.closePath(); }
      ctx.clip(); ctx.drawImage(back, 0, gy, W, H - gy);
      const g = ctx.createLinearGradient(0, gy, 0, gy + fh * .3); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.35)"); ctx.fillStyle = g; ctx.fillRect(0, gy, W, H - gy);
      ctx.restore();
    }
    // тень под гусеницами
    const tx = fx + fw * .77, r = fw * .22; ctx.save(); ctx.translate(tx, gy); ctx.scale(1, .035);
    const s = ctx.createRadialGradient(0, 0, 0, 0, 0, r); s.addColorStop(0, "rgba(20,10,5,.75)"); s.addColorStop(1, "rgba(20,10,5,0)"); ctx.fillStyle = s; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.restore();
    if (f.naturalWidth) ctx.drawImage(f, fx, fy, fw, fh);
  }
  function tick() {
    const r = hero.getBoundingClientRect(), span = r.height - H;
    goal = Math.max(0, Math.min(1, -r.top / (span * .94))) * (N - 1);
    if (r.bottom > 0) { cur += (goal - cur) * .16; if (Math.abs(goal - cur) < .02) cur = goal; draw(); }
    requestAnimationFrame(tick);
  }
  size(); draw(); let lastW = innerWidth, lastH = stage.clientHeight;
  addEventListener("resize", () => { if (innerWidth !== lastW || stage.clientHeight !== lastH) { lastW = innerWidth; lastH = stage.clientHeight; size(); draw(); } });
  if (!calm) requestAnimationFrame(tick);
})();

/* ---------- подбор машины по задаче ---------- */
$("tasks").innerHTML = DATA.machines.map((m) => `<button type="button" role="tab" data-id="${m.id}">${m.task}</button>`).join("");
const tabs = [...$("tasks").children];
function fill(m) {
  $("mImg").src = `img/fleet/${m.id}.webp`; $("mImg").alt = m.name;
  $("mName").textContent = m.name; $("mText").textContent = m.text; $("mHour").textContent = rub(m.hour);
  $("mSpecs").innerHTML = m.specs.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("");
}
let swap = 0;
function show(id, instant) {
  const m = byId(id), img = $("mImg"), run = ++swap;
  tabs.forEach((t) => { const on = t.dataset.id === id; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1;
    if (on && !instant) $("tasks").scrollTo({ left: t.offsetLeft - 20, behavior: calm ? "auto" : "smooth" }); });
  choose(id);
  if (instant || calm) return fill(m);
  const next = new Image(); next.src = `img/fleet/${id}.webp`;
  img.className = "out";
  Promise.all([next.decode().catch(() => {}), new Promise((r) => setTimeout(r, 300))]).then(() => {
    if (run !== swap) return;
    fill(m); img.className = "pre"; img.offsetWidth; img.className = "in";
  });
}
tabs.forEach((t, i) => {
  t.onclick = () => show(t.dataset.id);
  t.onkeydown = (e) => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); const n = tabs[(i + d + tabs.length) % tabs.length]; n.focus({ preventScroll: true }); show(n.dataset.id); };
});

/* ---------- цены и расчёт ---------- */
const opts = DATA.machines.map((m) => `<option value="${m.id}">${m.name}</option>`).join("");
$("cM").innerHTML = opts; $("fM").innerHTML = opts + `<option value="">Не знаю, подскажите</option>`;
$("rows").innerHTML = DATA.machines.map((m) => `<tr data-id="${m.id}"><td><button type="button">${m.name}</button></td><td>${rub(m.hour)}</td><td>${rub(m.hour * DATA.shiftHours)}</td><td>${m.min} часов</td></tr>`.replace("4 часов", "4 часа")).join("");
document.querySelectorAll("#rows tr").forEach((r) => { r.onclick = () => choose(r.dataset.id); });
function choose(id) {
  picked = id; hours = Math.max(hours, byId(id).min); $("cM").value = id; $("fM").value = id; forget();
  document.querySelectorAll("#rows tr").forEach((r) => r.classList.toggle("sel", r.dataset.id === id)); count();
}
function count() {
  const m = byId(picked), km = +$("cKm").value, d = DATA.delivery;
  const work = m.hour * hours, del = d.base + Math.max(0, km - d.freeKm) * d.perKm;
  $("cH").textContent = hours; $("hMinus").disabled = hours <= m.min; $("hPlus").disabled = hours >= 80; $("cKmT").textContent = km + " км";
  $("sW").textContent = rub(work); $("sD").textContent = rub(del); $("sT").textContent = rub(work + del);
  return { hours, km, total: work + del };
}
function forget() { calcNote = ""; $("with").hidden = true; }
$("cM").onchange = (e) => choose(e.target.value);
$("hMinus").onclick = () => { hours--; forget(); count(); }; $("hPlus").onclick = () => { hours++; forget(); count(); };
$("cKm").oninput = () => { forget(); count(); };
$("cGo").onclick = () => { const c = count(); $("fM").value = picked; calcNote = `${c.hours} ч, ${c.km} км, примерно ${rub(c.total)}`; $("with").textContent = "Расчёт в заявке: " + calcNote; $("with").hidden = false; };
$("mBook").onclick = () => { $("fM").value = picked; };
$("fM").onchange = forget;

$("faqList").innerHTML = DATA.faq.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("");

/* ---------- заявка ---------- */
const form = $("form");
form.date.min = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
form.onsubmit = (e) => {
  e.preventDefault();
  const v = (n) => form[n].value.trim(), name = form.elements.name.value.trim(), dig = v("phone").replace(/\D/g, "");
  const bad = !name ? ["name", "Напишите имя, чтобы диспетчер знал, как к вам обратиться."]
    : dig.length !== 11 || !/^[78]/.test(dig) ? ["phone", "Проверьте телефон: нужно 11 цифр, первая 7 или 8."]
    : !form.agree.checked ? ["agree", "Отметьте согласие, без него мы не сможем перезвонить."] : null;
  [...form.elements].forEach((x) => x.removeAttribute("aria-invalid")); $("err").textContent = bad ? bad[1] : "";
  if (bad) { const f = form.elements[bad[0]]; f.setAttribute("aria-invalid", "true"); f.focus(); return; }
  const m = v("machine") ? byId(v("machine")).name : "нужна подсказка";
  const L = [`Заявка с сайта «${DATA.name}»`, `Имя: ${name}`, `Телефон: ${v("phone")}`, `Техника: ${m}`];
  if (v("date")) L.push("Когда: " + v("date").split("-").reverse().join("."));
  if (v("place")) L.push("Где: " + v("place")); if (calcNote) L.push("Расчёт: " + calcNote);
  const live = !!DATA.telegram;      // без ника показываем пример заявки и ничего не отправляем
  $("doneT").textContent = live ? `${name}, осталось отправить её диспетчеру. Он перезвонит и подтвердит время.` : L.slice(1).join("\n");
  $("doneNote").textContent = live ? "На рабочем сайте заявку получит диспетчер." : "Это демо: заявка никуда не отправлена. На рабочем сайте такое сообщение получит диспетчер.";
  $("tg").hidden = !live; if (live) $("tg").href = `https://t.me/${DATA.telegram}?text=${encodeURIComponent(L.join("\n"))}`;
  form.hidden = true; $("done").hidden = false; $("done").focus({ preventScroll: true });
};
$("again").onclick = () => { $("done").hidden = true; form.hidden = false; };

/* ---------- шапка и самосвал внизу ---------- */
function onScroll() {
  $("top").classList.toggle("on", $("hero").getBoundingClientRect().bottom < 70);
  const r = $("truck").parentNode.getBoundingClientRect(), t = calm ? .5 : Math.max(0, Math.min(1, (innerHeight - r.top) / (r.height + 190)));
  $("truck").style.transform = `translateX(${(innerWidth + 60) - t * (innerWidth * .72)}px)`;
}
addEventListener("scroll", onScroll, { passive: true }); addEventListener("resize", onScroll);
show("excavator", true); onScroll();
