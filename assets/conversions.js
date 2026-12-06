(() => {
  function send(name, params = {}) {
    if (typeof window.gtag === "function") {
      window.gtag("event", name, {
        ...params, page_path: window.location.pathname, transport_type: "beacon",
      });
    }
  }

  function trackLink(event) {
    const link = event.target.closest?.("a[href]");
    if (!link || (event.type === "auxclick" && event.button !== 1)) return;
    const url = new URL(link.href);
    const extension = url.pathname.match(/\.(pdf|pptx)$/i)?.[1].toLowerCase();
    if (/^https?:$/.test(url.protocol) &&
        (extension === "pdf" || (extension === "pptx" && link.dataset.downloadSlug))) {
      const fileName = url.pathname.split("/").pop();
      url.search = url.hash = url.username = url.password = "";
      send("file_download", {
        file_name: fileName,
        file_extension: extension,
        link_url: url.href,
        printable_slug: link.dataset.downloadSlug || fileName.replace(/(?:-answers)?\.pdf$/i, ""),
        ...(link.dataset.productSlug && { product_slug: link.dataset.productSlug }),
      });
    } else if (link.dataset.packSlug) {
      const itemId = link.dataset.packSlug;
      const value = Number(link.dataset.packPrice);
      send("begin_checkout", {
        item_id: itemId,
        product_slug: itemId,
        value,
        currency: "USD",
        items: [{ item_id: itemId, price: value, quantity: 1 }],
      });
    }
  }

  document.addEventListener("click", trackLink);
  document.addEventListener("auxclick", trackLink);
  document.addEventListener("submit", (event) => {
    if (event.target.matches("form.embeddable-buttondown-form")) send("generate_lead");
  });
  document.addEventListener("fpp:video-play", (event) => {
    send("video_play", { video_id: event.detail });
  });
  for (const action of ["start", "complete"]) {
    document.addEventListener("fpp:tv-round-" + action, (event) => {
      send("tv_round_" + action, { round_id: event.detail });
    });
  }
})();
