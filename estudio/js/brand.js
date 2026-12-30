/* Identidade de cada cliente. Tudo que a plataforma pinta ou desenha sai daqui.
   Fica guardada em settings.brand do projeto. */
(function () {
  const BR = {};
  BR.FONTS = {
    "Baskerville": { css: 'Baskerville, Baskervville, serif', w: 700, italic: true },
    "Playfair Display": { css: '"Playfair Display", Georgia, serif', w: 600, italic: true },
    "Sora": { css: 'Sora, sans-serif', w: 700 },
    "Montserrat": { css: 'Montserrat, sans-serif', w: 700, italic: true },
    "Archivo": { css: 'Archivo, sans-serif', w: 800, italic: true },
    "Figtree": { css: 'Figtree, sans-serif', w: 700, italic: true }
  };
  // identidade real de cada perfil: cores e fotos dos posts publicados
  BR.PRESETS = {
    fathima: {
      ground: "#F1EEEA", accent: "#2668A5", second: "#1788D7", dark: "#121A33", paper: "#FBFAF8", tela: "",
      display: "Montserrat", dw: 400, body: "Montserrat", upper: false,
      photos: ["img/fat-3.jpg", "img/fat-1.jpg", "img/fat-2.jpg", "img/fat-4.jpg", "img/fat/abraco.jpg"], hero: "img/fat-3.jpg", heroPos: "50% 30%", avatar: "img/av-fat.jpg"
    },
    tissi: {
      ground: "#F0EDE6", accent: "#46543D", second: "#C96735", dark: "#2B3524", paper: "#F9F7F3", tela: "img/tis/papel.jpg",
      display: "Sora", dw: 600, body: "Sora", upper: false,
      photos: ["img/tis-4.jpg", "img/tis-2.jpg", "img/tis-3.jpg", "img/tis-1.jpg", "img/tis/comendo.jpg", "img/tis/cafe.jpg"], hero: "img/tis-4.jpg", heroPos: "64% 40%", avatar: "img/av-tis.jpg"
    },
    ian: {
      ground: "#D3CCC5", accent: "#15192B", second: "#C96735", dark: "#15192B", paper: "#F1EDE7", tela: "img/ian/papel.jpg",
      display: "Baskerville", dw: 700, body: "Sora", upper: false,
      photos: ["img/ian/ian-1.jpg", "img/ian/ian-2.jpg", "img/ian/ian-3.jpg", "img/ian/ian-4.jpg", "img/ian/vinil.jpg"], hero: "", heroPos: "50% 30%", avatar: "img/ian/avatar.jpg"
    }
  };
  // ---------- cores ----------
  const rgb = (h) => { h = String(h || "#888888").replace("#", ""); if (h.length === 3) h = h.replace(/./g, "$&$&"); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0); };
  const hex = (a) => "#" + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  BR.mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
  BR.rgba = (h, a) => `rgba(${rgb(h).join(",")},${a})`;
  BR.lum = (h) => { const c = rgb(h).map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  BR.contrast = (a, b) => { const x = BR.lum(a), y = BR.lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  BR.on = (bg, light, dark) => (BR.contrast(bg, light) >= BR.contrast(bg, dark) ? light : dark);
  // uma marca nova nasce de uma cor só
  BR.fromAccent = (accent) => ({
    ground: BR.mix(accent, "#FFFFFF", .84), accent, second: BR.mix(accent, "#D9853B", .6), dark: BR.mix(accent, "#000000", .55), paper: BR.mix(accent, "#FFFFFF", .95),
    display: "Playfair Display", body: "Figtree", upper: false, texture: "", photos: [], hero: "", heroPos: "50% 30%", avatar: ""
  });
  BR.of = (p) => {
    const n = String((p && p.client_name) || "").toLowerCase(), saved = (p && p.settings && p.settings.brand) || {};
    const base = /f[áa]thima/.test(n) ? BR.PRESETS.fathima : /tissi/.test(n) ? BR.PRESETS.tissi : /ian henrique/.test(n) ? BR.PRESETS.ian : BR.fromAccent("#46543D");
    const b = Object.assign({}, base, saved);
    b._p = p; if (!b.avatar && p && p.settings && p.settings.avatar) b.avatar = p.settings.avatar;
    return b;
  };
  // pinta a plataforma com a marca do cliente aberto
  BR.apply = (b) => {
    const dark = document.documentElement.dataset.theme === "dark" || (!document.documentElement.dataset.theme && matchMedia("(prefers-color-scheme: dark)").matches);
    const s = document.documentElement.style, set = (k, v) => s.setProperty("--" + k, v);
    if (dark) {
      const g = BR.mix(b.dark, "#0C0B0C", .62), ac = BR.mix(b.accent, "#FFFFFF", .56);
      set("ground", g); set("casa", BR.mix(g, "#000000", .16)); set("sheet", BR.mix(g, "#FFFFFF", .07)); set("sheet2", BR.mix(g, "#FFFFFF", .13));
      set("ink", BR.mix(b.paper, g, .04)); set("soft", BR.mix(b.paper, g, .36)); set("line", BR.rgba("#FFFFFF", .13));
      set("accent", ac); set("on", BR.on(ac, "#FFFFFF", b.dark)); set("tint", BR.rgba(ac, .16));
    } else {
      set("ground", b.ground); set("casa", BR.mix(b.paper, "#FFFFFF", .5)); set("sheet", BR.mix(b.paper, "#FFFFFF", .55)); set("sheet2", BR.mix(b.ground, "#FFFFFF", .42));
      set("ink", BR.mix(b.dark, "#000000", .3)); set("soft", BR.mix(b.dark, b.ground, .28)); set("line", BR.rgba(b.dark, .13));
      set("accent", b.accent); set("on", BR.on(b.accent, "#FFFFFF", b.dark)); set("tint", BR.rgba(b.accent, .1));
    }
    set("raw", b.accent); set("second", b.second); set("brandfont", (BR.FONTS[b.display] || BR.FONTS["Playfair Display"]).css);
    set("brandweight", b.dw || (BR.FONTS[b.display] || {}).w || 600); set("bodyfont", (BR.FONTS[b.body] || BR.FONTS.Figtree).css);
    const tl = b.tela && (window.App && App.urlOf ? App.urlOf(b.tela) : b.tela); set("tela", !dark && tl ? `url(${new URL(tl, document.baseURI).href})` : "none");
    const m = document.querySelector("meta[name=theme-color]"); if (m) m.content = getComputedStyle(document.documentElement).getPropertyValue("--ground").trim();
  };
  window.BR = BR;
})();
