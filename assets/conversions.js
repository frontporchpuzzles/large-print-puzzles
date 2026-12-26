(() => {
  function send(name, params = {}) {
    if (typeof window.gtag === "function") {
      window.gtag("event", name, {
        ...params, page_path: window.location.pathname, transport_type: "beacon",
      });
    }
  }

  function sendBeforeFollowing(event, link, name, params) {
    const sameTab = event.type === "click" && event.button === 0 &&
      !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey &&
      (!link.target || link.target.toLowerCase() === "_self") && !link.hasAttribute("download");
    if (!sameTab || event.defaultPrevented || typeof window.gtag !== "function") {
      send(name, params);
      return;
    }

    // Give GA4 a chance to dispatch before the customer leaves this page.
    // A blocked or slow tag must not keep the link from opening.
    event.preventDefault();
    const destination = link.href;
    let timer = window.setTimeout(navigate, 500);
    function navigate() {
      if (!timer) return;
      window.clearTimeout(timer);
      timer = null;
      window.location.assign(destination);
    }
    send(name, { ...params, event_callback: navigate, event_timeout: 500 });
  }

  const previewLinks = document.querySelectorAll("[data-tv-preview]");
  const storeLink = document.querySelector("[data-tv-store-links]");
  const tvPlayer = document.querySelector("[data-tv-round]");
  const fromRound = new URLSearchParams(window.location.search).getAll("tv_round");
  const tvRound = tvPlayer?.dataset.tvRound ||
    (fromRound.length === 1 && ["classic-tv-stars", "classic-mix"].includes(fromRound[0]) ? fromRound[0] : null);
  if (previewLinks.length || storeLink) {
    const query = new URLSearchParams(window.location.search);
    const keys = ["utm_source", "utm_medium", "utm_campaign"];
    const tags = keys.map((key) => query.getAll(key));
    const [source, medium, campaign] = tags.map(([value]) => value);
    const singleTriplet = tags.every((values) => values.length === 1);
    const isVideo = singleTriplet && source === "youtube" && medium === "video" &&
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(campaign);
    let route;
    let carried = new URLSearchParams();
    if (tags.flat().some((value) => value === "autarch_qa" || value === "internal_test")) {
      route = "qa";
      carried = new URLSearchParams("utm_source=autarch_qa&utm_medium=internal_test&utm_campaign=free_tv_round");
    } else if (singleTriplet && source === "youtube" &&
        ((medium === "channel_link" && campaign === "free_tv_round") || isVideo)) {
      if (!isVideo) route = "youtube";
      keys.forEach((key, i) => carried.set(key, tags[i][0]));
    } else if (tags.some((values) => values.length)) {
      carried.set("tv_route", "unmatched");
    }

    for (const link of previewLinks) {
      if (!carried.size) break;
      const url = new URL(link.href);
      carried.forEach((value, key) => url.searchParams.set(key, value));
      link.href = url.href;
    }
    if (storeLink && route) {
      const links = JSON.parse(storeLink.dataset.tvStoreLinks);
      if (links[route]) storeLink.href = links[route];
    } else if (storeLink && isVideo) {
      const url = new URL(storeLink.href);
      carried.forEach((value, key) => url.searchParams.set(key, value));
      storeLink.href = url.href;
    }
  }

  const entryButtons = document.querySelectorAll("[data-entry-offer]");
  if (entryButtons.length && typeof IntersectionObserver === "function") {
    const observer = new IntersectionObserver((entries) => {
      for (const { target, intersectionRatio } of entries) {
        if (intersectionRatio < 0.5) continue;
        send("entry_offer_view", {
          offer_id: target.dataset.entryOffer,
          product_slug: target.dataset.packSlug,
        });
        observer.unobserve(target);
      }
    }, { threshold: 0.5 });
    entryButtons.forEach((button) => observer.observe(button));
  }

  function trackLink(event) {
    const link = event.target.closest?.("a[href]");
    if (!link || (event.type === "auxclick" && event.button !== 1)) return;
    const url = new URL(link.href);
    const extension = url.pathname.match(/\.(pdf|pptx|xlsx|zip)$/i)?.[1].toLowerCase();
    if (link.hasAttribute("data-tv-preview")) {
      sendBeforeFollowing(event, link, "tv_round_preview_click", { round_id: tvRound || "classic-mix" });
    } else if (link.dataset.entryPreview) {
      sendBeforeFollowing(event, link, "entry_offer_preview", {
        offer_id: link.dataset.entryPreview,
        product_slug: link.dataset.productSlug,
      });
    } else if (/^https?:$/.test(url.protocol) &&
        (extension === "pdf" || (extension && link.dataset.downloadSlug))) {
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
      const params = {
        item_id: itemId,
        product_slug: itemId,
        value,
        currency: "USD",
        items: [{ item_id: itemId, price: value, quantity: 1 }],
        ...(storeLink === link && tvRound && { round_id: tvRound }),
        ...(link.dataset.entryOffer && { offer_id: link.dataset.entryOffer }),
      };
      if (link === storeLink || link.dataset.entryOffer) {
        sendBeforeFollowing(event, link, "begin_checkout", params);
      } else {
        send("begin_checkout", params);
      }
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
  const roundEvents = {
    "start": "tv_round_start",
    "complete": "tv_round_complete",
    "2-start": "tv_round2_start",
    "2-complete": "tv_round2_complete",
    "again": "tv_round_again",
    "alone": "tv_round_alone",
    "host": "tv_round_host",
    "host-end": "tv_round_host_after",
  };
  for (const [signal, name] of Object.entries(roundEvents)) {
    document.addEventListener("fpp:tv-round-" + signal, (event) => {
      send(name, { round_id: event.detail });
    });
  }
})();
