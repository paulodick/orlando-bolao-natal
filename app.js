/* ===== Página de Natal: contagem, estado de encerrado, links do checkout, vídeos, barra fixa ===== */
(function () {
  "use strict";
  var doc = document, raiz = doc.documentElement;
  var D = {};
  try { D = JSON.parse(doc.getElementById("dados-pagina").textContent); } catch (e) {}
  var fim = D.fim ? Date.parse(D.fim) : null;

  /* ---------- estado da oferta: a partir de 24/12 23:59 (Brasília) a página entra em "encerrado" ---------- */
  function aplicarEstado() {
    var agora = Date.now();
    var enc = !!(fim && agora > fim);
    raiz.classList.toggle("oferta-encerrada", enc);
    raiz.classList.toggle("oferta-ativa", !enc);
    if (window.__atualizarBarra) window.__atualizarBarra();
    if (!enc && fim && fim - agora < 2147483000) setTimeout(aplicarEstado, fim - agora + 500);
  }
  aplicarEstado();

  /* ---------- contagem regressiva até o fim REAL da oferta (data fixa; não reinicia) ---------- */
  var contas = doc.querySelectorAll("[data-contagem]");
  if (contas.length && fim) {
    var dois = function (n) { return (n < 10 ? "0" : "") + n; };
    var passo = function () {
      var r = fim - Date.now();
      if (r <= 0) { contas.forEach(function (c) { c.hidden = true; }); aplicarEstado(); return; }
      var s = Math.floor(r / 1000);
      var v = { d: dois(Math.floor(s / 86400)), h: dois(Math.floor(s / 3600) % 24), m: dois(Math.floor(s / 60) % 60), s: dois(s % 60) };
      contas.forEach(function (c) {
        c.hidden = false;
        c.querySelectorAll("[data-u]").forEach(function (b) { b.textContent = v[b.getAttribute("data-u")]; });
      });
      setTimeout(passo, 1000 - (Date.now() % 1000) + 5);
    };
    passo();
  }

  /* ---------- parâmetros de origem → checkout Hotmart (src com a posição; UTMs repassadas) ---------- */
  var R = D.rastreio || {};
  var busca = new URLSearchParams(window.location.search);
  var origem = {};
  (R.repassar || []).forEach(function (k) {
    var v = busca.get(k);
    if (!v) return;
    v = v.trim();
    if (/^utm_/.test(k)) v = v.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9_.|-]+/g, "-").replace(/^-+|-+$/g, "");
    if (k === "sck" || k === "src") v = v.slice(0, 30);
    if (v) origem[k] = v;
  });
  function hrefCheckout(local) {
    var u = new URL(D.checkout);
    Object.keys(origem).forEach(function (k) { u.searchParams.set(k, origem[k]); });
    var pad = R.padrao || {};
    Object.keys(pad).forEach(function (k) { if (pad[k] && !u.searchParams.has(k)) u.searchParams.set(k, pad[k]); });
    if (!u.searchParams.has("utm_content")) u.searchParams.set("utm_content", local);
    if (R.src_prefixo && !origem.src) u.searchParams.set("src", (R.src_prefixo + "_" + local).slice(0, 30));
    if (R.sck_prefixo && !origem.sck) u.searchParams.set("sck", (R.sck_prefixo + "-" + local).slice(0, 30));
    return u.href;
  }
  if (D.checkout) {
    try {
      doc.querySelectorAll(".btn-comprar[data-local]").forEach(function (a) { a.href = hrefCheckout(a.getAttribute("data-local")); });
    } catch (e) { /* mantém o link original do HTML */ }
  }

  /* ---------- cliques ---------- */
  doc.addEventListener("click", function (ev) {
    var alvo = ev.target;
    if (!alvo || !alvo.closest) return;
    var comprar = alvo.closest(".btn-comprar");
    if (comprar) {
      if (comprar.hasAttribute("data-checkout-pendente")) { ev.preventDefault(); }
      return; /* navegação normal, na mesma aba; o pixel é disparado pelo script do <head> */
    }
    var abrir = alvo.closest("a[data-abrir]");
    if (abrir) {
      var d = doc.getElementById(abrir.getAttribute("data-abrir"));
      if (d && d.tagName === "DETAILS") {
        ev.preventDefault();
        d.open = true;
        d.scrollIntoView({ block: "center" });
      }
      return;
    }
    var fachada = alvo.closest(".video-fachada");
    if (fachada) abrirVideo(fachada);
  });

  /* ---------- vídeo em fachada: o player só carrega depois do toque ---------- */
  function abrirVideo(btn) {
    var caixa = btn.parentNode;
    var el = doc.createElement("video");
    el.src = btn.getAttribute("data-embed");
    el.controls = true; el.autoplay = true; el.playsInline = true;
    el.setAttribute("playsinline", ""); el.setAttribute("preload", "auto");
    el.setAttribute("aria-label", btn.getAttribute("data-titulo") || "Vídeo");
    caixa.classList.add("expandido");
    var fig = caixa.closest ? caixa.closest(".dep") : null; if (fig) fig.classList.add("tocando");
    caixa.replaceChild(el, btn);
    var leg = caixa.querySelector(".video-legenda"); if (leg) leg.hidden = true;
    el.setAttribute("tabindex", "-1");
    try { el.focus({ preventScroll: true }); } catch (e) {}
  }
  /* um vídeo por vez */
  doc.addEventListener("play", function (e) {
    var tocando = e.target;
    if (!tocando || tocando.tagName !== "VIDEO") return;
    doc.querySelectorAll("video").forEach(function (v) { if (v !== tocando && !v.paused) v.pause(); });
  }, true);

  /* ---------- abre o acordeão da âncora (#presente) ao chegar pelo endereço ---------- */
  if (location.hash.length > 1) {
    var alvoHash = doc.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (alvoHash && alvoHash.tagName === "DETAILS") alvoHash.open = true;
  }

  /* ---------- barra fixa no celular: aparece depois que o primeiro botão sai da tela ---------- */
  var barra = doc.getElementById("barra-fixa");
  if (barra && "IntersectionObserver" in window) {
    var visiveis = new Set();
    var atualizarBarra = function () {
      var esconder = visiveis.size > 0;
      barra.classList.toggle("escondida", esconder);
      barra.setAttribute("aria-hidden", esconder ? "true" : "false");
      var a = barra.querySelector("a"); if (a) a.tabIndex = esconder ? -1 : 0;
    };
    var obs = new IntersectionObserver(function (entradas) {
      entradas.forEach(function (en) { if (en.isIntersecting) visiveis.add(en.target); else visiveis.delete(en.target); });
      atualizarBarra();
    });
    doc.querySelectorAll(".btn-comprar[data-local]").forEach(function (b) { if (!barra.contains(b)) obs.observe(b); });
    barra.hidden = false;
    doc.body.classList.add("tem-barra");
    atualizarBarra();
    window.__atualizarBarra = atualizarBarra;
  }

  /* faixa do topo: ao rolar, só a linha da contagem fica presa (o texto sai da tela) */
  function ajustarFaixa() {
    var f = doc.querySelector(".faixa"), c = f && f.querySelector(".contagem");
    if (!f || !c || !f.offsetHeight) return;
    f.style.setProperty("--faixa-topo", "-" + Math.max(0, c.offsetTop - 5) + "px");
  }
  ajustarFaixa();
  window.addEventListener("resize", ajustarFaixa);
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(ajustarFaixa);
})();
