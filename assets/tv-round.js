(() => {
  const player = document.querySelector("[data-tv-round]");
  if (!player) return;

  const stage = player.querySelector(".tv-stage");
  const slides = [...stage.children];
  const back = player.querySelector("[data-tv-back]");
  const next = player.querySelector("[data-tv-next]");
  const fullscreen = player.querySelector("[data-tv-fullscreen]");
  const toolbar = player.querySelector(".tv-toolbar");
  const finishHeading = stage.querySelector(".tv-finish-summary h2");
  const announcement = player.querySelector("[role=status]");
  const firstQuestion = player.hasAttribute("data-tv-first-question");
  let index = 0;
  let started = false;
  let completed = false;

  function track(action) {
    document.dispatchEvent(new CustomEvent("fpp:tv-round-" + action, {
      detail: player.dataset.tvRound,
    }));
  }

  function keepFinishVisible() {
    if (!document.fullscreenElement && player.classList.contains("is-finished")) {
      player.scrollIntoView({ block: "nearest" });
    }
  }

  function show(target) {
    if (target < 0 || target >= slides.length || target === index) return;
    slides[index].hidden = true;
    slides[target].hidden = false;
    index = target;
    const slide = slides[index];
    const last = slides.length - 1;
    back.disabled = index === 0;
    next.textContent = index === last ? "Play again" : index === last - 1 ? "Finish round" :
      index === 0 && !firstQuestion ? "Start round" :
      (index + Number(firstQuestion)) % 2 ? "Reveal answer" : "Next question";
    if (finishHeading && index === last) {
      player.classList.add("is-finished");
      stage.after(toolbar);
      finishHeading.focus({ preventScroll: true });
      keepFinishVisible();
    } else if (player.classList.contains("is-finished")) {
      player.classList.remove("is-finished");
      stage.before(toolbar);
      next.focus({ preventScroll: true });
      toolbar.scrollIntoView({ block: "nearest" });
    }
    announcement.textContent = slide.dataset.announcement;
    if (!started && index > 0) {
      started = true;
      track("start");
    }
    if (!completed && index === last) {
      completed = true;
      track("complete");
    }
  }

  function advance() {
    show(index === slides.length - 1 ? 0 : index + 1);
  }

  back.addEventListener("click", () => {
    show(index - 1);
    if (back.disabled) next.focus({ preventScroll: true });
  });
  next.addEventListener("click", advance);
  stage.addEventListener("click", (event) => {
    if (event.target.closest("a") || index === slides.length - 1) return;
    stage.focus({ preventScroll: true });
    advance();
  });
  player.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const space = event.key === " ";
    if (event.target.closest("a") || (space && event.target.closest("button"))) return;
    if (event.key === "ArrowRight" || space || event.key === "ArrowLeft") {
      event.preventDefault();
      if (event.repeat) return;
      if (event.key === "ArrowLeft") {
        show(index - 1);
        if (back.disabled && event.target === back) next.focus({ preventScroll: true });
      } else {
        advance();
      }
    }
  });

  fullscreen.addEventListener("click", async () => {
    try {
      if (document.fullscreenElement === player) {
        await document.exitFullscreen();
      } else {
        await player.requestFullscreen();
        stage.focus({ preventScroll: true });
      }
    } catch {
      announcement.textContent = "Fullscreen unavailable. Try expanding your browser window.";
    }
  });
  document.addEventListener("fullscreenchange", () => {
    fullscreen.textContent = document.fullscreenElement === player ? "Exit fullscreen" : "Fullscreen";
    if (!document.fullscreenElement) requestAnimationFrame(keepFinishVisible);
  });

  if (!document.fullscreenEnabled || !player.requestFullscreen) {
    fullscreen.disabled = true;
    fullscreen.title = "Fullscreen is unavailable in this browser.";
  }
  toolbar.hidden = false;
})();
