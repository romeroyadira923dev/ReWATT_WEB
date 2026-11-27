/* ReWATT — barra de progreso e idioma */
(function () {
  "use strict";

  /* ---------- progreso ---------- */
  var TARGET_PERCENT = 62; /* avance real del objetivo principal */
  var bar = document.getElementById("bar");
  if (bar) {
    var fill = bar.querySelector("i");
    var value = document.getElementById("progValue");
    function paint(v) {
      fill.style.width = v + "%";
      bar.setAttribute("aria-valuenow", v);
      if (value) value.textContent = v;
    }
    function run() {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { paint(TARGET_PERCENT); return; }
      var start = null, dur = 900;
      function step(ts) {
        if (!start) start = ts;
        var p = Math.min((ts - start) / dur, 1);
        paint(Math.round(TARGET_PERCENT * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) { run(); io.disconnect(); } });
      }, { threshold: 0.35 });
      io.observe(bar);
    } else { run(); }
  }

  /* ---------- formulario ---------- */
  var form = document.getElementById("contactForm");
  if (!form) return;
  var status = document.getElementById("formStatus");
  var btn = form.querySelector("button[type=submit]");
  var dict = {
    es: {
      sending: "Validando…",
      ok: "Gracias. Hemos validado el mensaje; en la versión conectada recibirías respuesta en 2 días laborables.",
      bad: "Revisa los campos marcados."
    },
    en: {
      sending: "Validating…",
      ok: "Thank you. The message has been validated; in the connected version you would hear back within 2 working days.",
      bad: "Please check the highlighted fields."
    }
  };
  var lang = document.documentElement.lang === "en" ? "en" : "es";

  function setStatus(state) {
    status.dataset.state = state;
    status.className = "form-status" + (state === "ok" ? " ok" : state === "bad" ? " bad" : "");
    status.textContent = state ? dict[lang][state] : "";
  }
  function fieldOf(el) { return el.closest(".field"); }
  function mark(el, bad) {
    var f = fieldOf(el);
    if (f) f.classList.toggle("invalid", bad);
    el.setAttribute("aria-invalid", bad ? "true" : "false");
  }
  function badValue(id, el) {
    var v = el.value.trim();
    if (!v) return true;
    if (id === "email") return !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
    if (id === "mensaje" || id === "message") return v.length < 10;
    return false;
  }

  var ids = ["nombre", "name", "email", "motivo", "topic", "mensaje", "message"];
  ids.forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("blur", function () {
      if (el.value.trim() || fieldOf(el).classList.contains("invalid")) mark(el, badValue(id, el));
    });
    el.addEventListener("input", function () {
      if (fieldOf(el).classList.contains("invalid")) mark(el, badValue(id, el));
    });
  });
  var priv = document.getElementById("privacidad") || document.getElementById("privacy");
  if (priv) priv.addEventListener("change", function () { priv.closest(".check").classList.remove("invalid"); });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var firstBad = null;
    ids.forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      var bad = badValue(id, el);
      mark(el, bad);
      if (bad && !firstBad) firstBad = el;
    });
    if (priv && !priv.checked) {
      priv.closest(".check").classList.add("invalid");
      priv.setAttribute("aria-invalid", "true");
      if (!firstBad) firstBad = priv;
    }
    if (firstBad) { setStatus("bad"); firstBad.focus(); return; }

    /* Envío real: sustituir por fetch a un endpoint (Formspree o el servidor del proyecto).
       fetch("https://formspree.io/f/TU_ID", { method: "POST", headers: { Accept: "application/json" }, body: new FormData(form) })
    */
    btn.disabled = true;
    btn.classList.add("loading");
    setStatus("sending");
    setTimeout(function () {
      btn.disabled = false;
      btn.classList.remove("loading");
      setStatus("ok");
      form.reset();
    }, 1200);
  });
})();
