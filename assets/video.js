for (const link of document.querySelectorAll(".lite-video-play[data-video-id]")) {
  link.setAttribute("role", "button");
  link.addEventListener("keydown", (event) => {
    if (event.key === " ") event.preventDefault();
  });
  link.addEventListener("keyup", (event) => {
    if (event.key === " ") link.click();
  });
  link.addEventListener("click", (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const frame = document.createElement("iframe");
    frame.title = link.getAttribute("aria-label");
    frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.src = `https://www.youtube-nocookie.com/embed/${link.dataset.videoId}?autoplay=1`;
    link.replaceWith(frame);
    frame.focus();
    document.dispatchEvent(new CustomEvent("fpp:video-play", { detail: link.dataset.videoId }));
  });
}
