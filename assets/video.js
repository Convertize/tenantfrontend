/* Vídeo (README: Mecânicas): nada de vídeo baixa antes de tocar; a biblioteca HLS só baixa ao tocar, em
 * navegador com MediaSource (fora do iPhone). [data-cvz-video="click|hover|auto"] com data-source, data-src,
 * data-fallback, data-lib e, opcional, data-sound. */
(function () {
  "use strict";
  window.cvzTheme.video = function (api) {
    var doc = document, lib, now;
    var conn = navigator.connection;
    // economia de dados ou "reduzir movimento": nada toca sozinho
    var calm = (conn && conn.saveData) || matchMedia("(prefers-reduced-motion: reduce)").matches;
    var MAX_AUTO = 4; // cards tocando sozinhos por página

    function hls(url) {
      return lib || (lib = new Promise(function (ok, fail) {
        var s = doc.createElement("script");
        s.src = url;
        s.onload = ok;
        s.onerror = fail;
        doc.head.appendChild(s);
      }));
    }

    function build(el) {
      if (el.cvzVideo) return el.cvzVideo;
      var mode = el.getAttribute("data-cvz-video"), src = el.getAttribute("data-src");
      var img = el.querySelector("img"), label = img ? img.alt : "", node;
      if (el.getAttribute("data-source") === "youtube") {
        node = doc.createElement("iframe");
        node.src = src + "?autoplay=1&mute=1&playsinline=1";
        node.allow = "autoplay; encrypted-media; picture-in-picture";
        node.allowFullscreen = true;
        node.title = label || "Vídeo";
      } else {
        var v = (node = doc.createElement("video")), mp4 = el.getAttribute("data-fallback");
        v.muted = true;
        v.playsInline = true;
        v.controls = mode === "click";
        v.loop = mode !== "click";
        v.poster = img ? img.currentSrc || img.src : "";
        if (label) v.setAttribute("aria-label", label);
        // HLS do navegador só onde não há MediaSource (iPhone): no desktop ele falha em alguns vídeos
        if (!window.MediaSource && v.canPlayType("application/vnd.apple.mpegurl")) v.src = src;
        else {
          hls(el.getAttribute("data-lib")).then(function () {
            var H = window.Hls;
            if (!H || !H.isSupported()) { v.src = mp4; return; }
            var h = new H({ capLevelToPlayerSize: true });
            // vídeo que não carrega (404, rede): cai no mp4
            h.on(H.Events.ERROR, function (e, d) {
              if (!d.fatal) return;
              h.destroy();
              v.src = mp4;
              if (now === v) go(v);
            });
            h.loadSource(src);
            h.attachMedia(v);
          }, function () { v.src = mp4; }).then(function () { if (now === v) go(v); });
        }
      }
      el.textContent = "";
      el.appendChild(node);
      if (node.play && mode !== "click" && el.hasAttribute("data-sound")) {
        var b = doc.createElement("button");
        b.type = "button";
        b.className = "video__sound";
        b.setAttribute("aria-pressed", "false");
        b.setAttribute("aria-label", "Som do vídeo");
        b.onclick = function (e) {
          e.preventDefault();
          e.stopPropagation();
          node.muted = !node.muted;
          b.setAttribute("aria-pressed", String(!node.muted));
        };
        el.appendChild(b);
      }
      return (el.cvzVideo = node);
    }

    function go(v) {
      var p = v.play();
      if (p && p.catch) p.catch(function () {});
    }

    // um vídeo por vez
    function play(el) {
      var v = build(el);
      if (now && now !== v) now.pause();
      now = v.play ? v : null; // YouTube (iframe) toca sozinho ao entrar
      if (now) go(v);
    }

    function stop(el) {
      var v = el.cvzVideo;
      if (v && v.pause) v.pause();
      if (now === v) now = null; // saiu antes de carregar: não começa depois
    }

    doc.addEventListener("click", function (e) {
      var el = e.target.closest && e.target.closest('[data-cvz-video="click"]');
      if (el && !el.cvzVideo) { e.preventDefault(); play(el); }
    });

    var hover = matchMedia("(hover: hover)").matches, autos = 0;
    var io = window.IntersectionObserver && new IntersectionObserver(function (es) {
      es.forEach(function (e) { (e.intersectionRatio >= 0.6 ? play : stop)(e.target); });
    }, { threshold: [0, 0.6] });

    api.$$("[data-cvz-video]").forEach(function (el) {
      var mode = el.getAttribute("data-cvz-video");
      if (mode === "hover" && hover) {
        el.addEventListener("mouseenter", function () { play(el); });
        el.addEventListener("mouseleave", function () { stop(el); });
      } else if (mode === "auto" && io && !calm && (!el.closest(".card") || autos++ < MAX_AUTO)) {
        io.observe(el);
      }
    });
    return {};
  };
})();
