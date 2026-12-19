(function() {
  if (window.__tlm1688GalleryV3) return;
  window.__tlm1688GalleryV3 = true;

  var slides = [], currentIdx = 0;
  var dragStartX = 0, didDrag = false, touchStartX = 0, touchStartY = 0;

  function getThumbs() { return Array.from(document.querySelectorAll("#detailGalleryThumbs > *")); }
  function toYtId(raw) {
    if (!raw) return "";
    var m = raw.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : "";
  }
  function getVidSrc() {
    var sec = document.getElementById("detailVideoSection");
    if (sec) {
      var btn = sec.querySelector("[data-vid-src], button[onclick*='youtu'], a[href*='youtu']");
      if (btn) {
        var s = btn.getAttribute("data-vid-src") || btn.getAttribute("href") || btn.getAttribute("onclick") || "";
        var ym = s.match(/https?:\/\/[^'"\s)]+/);
        if (ym) return ym[0];
        if (s.startsWith("http")) return s;
      }
      var ifr = sec.querySelector("iframe[src]");
      if (ifr && ifr.getAttribute("src")) return ifr.getAttribute("src");
    }
    return "";
  }
  function extractThumbImg(el) {
    if (!el) return "";
    if (el.tagName === "IMG") return el.currentSrc || el.getAttribute("src") || el.getAttribute("data-src") || "";
    var img = el.querySelector("img");
    if (img) return img.currentSrc || img.getAttribute("src") || img.getAttribute("data-src") || "";
    var bg = (el.style && el.style.backgroundImage) || getComputedStyle(el).backgroundImage || "";
    var bm = bg.match(/url\(["']?([^"')]+)["']?\)/);
    return bm ? bm[1] : "";
  }
  function buildSlidesFromDom() {
    var stage = document.getElementById("detailMediaContainer");
    var thumbs = getThumbs();
    var vidSrc = getVidSrc();
    var initialImg = stage ? stage.querySelector("img") : null;
    var fallbackImg = initialImg ? (initialImg.currentSrc || initialImg.getAttribute("src") || "") : "";
    var list = [];
    thumbs.forEach(function(el, i) {
      var isVid = /video/i.test(el.textContent || "");
      if (isVid) {
        list.push({ type: "video", src: vidSrc || "", thumbEl: el });
      } else {
        var src = extractThumbImg(el) || (i === 0 ? fallbackImg : "");
        if (src) list.push({ type: "image", src: src });
      }
    });
    if (!list.length && fallbackImg) list.push({ type: "image", src: fallbackImg });
    slides = list;
  }
  function setActiveThumb(idx) {
    var thumbs = getThumbs();
    thumbs.forEach(function(el, i) { el.classList.toggle("tlm-thumb-active", i === idx); });
    if (thumbs[idx]) {
      try { thumbs[idx].scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }); } catch(e) {}
    }
  }
  function ensureLightbox() {
    var lb = document.getElementById("tlmLuxLightbox");
    if (lb) return lb;
    lb = document.createElement("div");
    lb.id = "tlmLuxLightbox";
    lb.innerHTML =
      '<button type="button" class="tlm-lb-close" id="tlmLbClose" aria-label="Close">&times;</button>' +
      '<div class="tlm-lb-content" id="tlmLbContent"></div>';
    document.body.appendChild(lb);
    function closeLb(fromPopState) {
      if (!lb.classList.contains("open")) return;
      lb.classList.remove("open");
      lb.querySelector("#tlmLbContent").innerHTML = "";
      if (!fromPopState && history.state && history.state.tlmLuxLightbox) {
        try { history.back(); } catch(e) {}
      }
    }
    window.addEventListener("popstate", function(e) {
      if (window.__tlmStepNav) return;
      if (lb.classList.contains("open")) {
        e.stopImmediatePropagation();
        closeLb(true);
      }
    }, true);
    lb.querySelector("#tlmLbClose").addEventListener("click", function() { closeLb(false); });
    lb.addEventListener("click", function(e) { if (e.target === lb) closeLb(false); });
    document.addEventListener("keydown", function(e) { if (e.key === "Escape" && lb.classList.contains("open")) closeLb(false); });
    return lb;
  }
  function openLightbox(item) {
    if (!item || !item.src) return;
    var lb = ensureLightbox();
    var box = lb.querySelector("#tlmLbContent");
    if (item.type === "video") {
      if (typeof window.renderDetailVideoAt === "function") {
        window.renderDetailVideoAt(0, true);
        appendControls(stage, idx);
        return;
      }
      var yid = toYtId(item.src);
      var url = yid ? ("https://www.youtube.com/embed/" + yid + "?autoplay=1&playsinline=1&rel=0&modestbranding=1") : item.src;
      box.innerHTML = '<div class="tlm-lb-vid-wrap"><iframe src="' + url + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>';
    } else {
      box.innerHTML = '<img src="' + item.src + '" alt="">';
    }
    lb.classList.add("open");
    if (window.__tlmStepNav && typeof window.__tlmNavSync === 'function') {
      window.__tlmNavSync();
    } else {
      try { history.pushState({ tlmLuxLightbox: true }, "", location.href); } catch(e) {}
    }
  }
  function appendControls(stage, idx) {
    stage.querySelectorAll(".tlm-1688-counter, .tlm-zoom-hint, .tlm-stage-arrow").forEach(function(n) { n.remove(); });
    if (!slides.length) return;
    var badge = document.createElement("div");
    badge.className = "tlm-1688-counter";
    badge.textContent = (idx + 1) + "/" + slides.length;
    stage.appendChild(badge);

    var zoomBtn = document.createElement("button");
    zoomBtn.type = "button";
    zoomBtn.className = "tlm-zoom-hint";
    zoomBtn.innerHTML = (slides[idx].type === "video" ? '<span>⤢</span><span>အကြီးချဲ့</span>' : '<span>🔍</span><span>အကြီးချဲ့</span>');
    zoomBtn.onclick = function(e) { e.stopPropagation(); openLightbox(slides[idx]); };
    stage.appendChild(zoomBtn);

    if (slides.length > 1) {
      var p = document.createElement("button");
      p.type = "button"; p.className = "tlm-stage-arrow prev"; p.innerHTML = "&#10094;";
      p.onclick = function(e) { e.stopPropagation(); renderSlide(currentIdx - 1); };
      var n = document.createElement("button");
      n.type = "button"; n.className = "tlm-stage-arrow next"; n.innerHTML = "&#10095;";
      n.onclick = function(e) { e.stopPropagation(); renderSlide(currentIdx + 1); };
      stage.appendChild(p); stage.appendChild(n);
    }
  }
  function renderSlide(idx) {
    var stage = document.getElementById("detailMediaContainer");
    if (!stage || !slides.length) return;
    if (idx < 0) idx = slides.length - 1;
    if (idx >= slides.length) idx = 0;
    currentIdx = idx;
    var item = slides[idx];
    setActiveThumb(idx);
    if (item.type === "video") {
      if (typeof window.renderDetailVideoAt === "function") {
        window.renderDetailVideoAt(0, true);
        return;
      }
      var yid = toYtId(item.src);
      if (yid) {
        var autoUrl = "https://www.youtube.com/embed/" + yid + "?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1";
        stage.innerHTML =
          '<div class="tlm-stage-vid-wrap">' +
          '<iframe src="' + autoUrl + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>';
      }
    } else {
      stage.innerHTML = '<img src="' + item.src + '" alt="">';
    }
    appendControls(stage, idx);
  }

  document.addEventListener("click", function(e) {
    var thumb = e.target.closest("#detailGalleryThumbs > *");
    if (thumb && !thumb.classList.contains("gallery-video-thumb")) {
      var thumbs = getThumbs(), idx = thumbs.indexOf(thumb);
      if (idx === -1) return;
      e.preventDefault(); e.stopPropagation();
      buildSlidesFromDom();
      renderSlide(Math.min(idx, slides.length - 1));
      return;
    }
    if (e.target.closest("#detailMediaContainer img") && !didDrag) {
      buildSlidesFromDom();
      openLightbox(slides[currentIdx] || { type: "image", src: e.target.src });
      return;
    }
    if (e.target.closest("[onclick*='openProductDetail'], .product-card")) {
      slides = []; currentIdx = 0;
      [300, 750].forEach(function(delay) {
        setTimeout(function() {
          var stage = document.getElementById("detailMediaContainer");
          if (!stage) return;
          buildSlidesFromDom();
          if (slides.length) {
            setActiveThumb(currentIdx < slides.length ? currentIdx : 0);
            appendControls(stage, currentIdx < slides.length ? currentIdx : 0);
          }
        }, delay);
      });
    }
  }, true);

  document.addEventListener("pointerdown", function(e) {
    if (!e.target.closest("#detailMediaContainer") || e.target.closest(".tlm-stage-arrow, .tlm-zoom-hint")) return;
    dragStartX = e.clientX; didDrag = false;
  });
  document.addEventListener("pointerup", function(e) {
    if (!e.target.closest("#detailMediaContainer") || e.target.closest(".tlm-stage-arrow, .tlm-zoom-hint")) return;
    var dx = e.clientX - dragStartX;
    if (Math.abs(dx) > 40 && slides.length > 1) {
      didDrag = true;
      renderSlide(dx < 0 ? currentIdx + 1 : currentIdx - 1);
    }
  });
  document.addEventListener("touchstart", function(e) {
    if (!e.target.closest("#detailMediaContainer") || !e.touches.length) return;
    touchStartX = e.touches[0].clientX; touchStartY = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener("touchend", function(e) {
    if (!e.target.closest("#detailMediaContainer") || !e.changedTouches.length || slides.length <= 1) return;
    var dx = e.changedTouches[0].clientX - touchStartX;
    var dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) renderSlide(dx < 0 ? currentIdx + 1 : currentIdx - 1);
  }, { passive: true });
})();
