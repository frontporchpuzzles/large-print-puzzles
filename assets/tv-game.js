// The classic TV game: a tap counts, the score keeps itself, two rounds.
// A host who never taps a choice still reveals at the room's pace.
// After each round, "keep playing" and "host it" are offered side by side and counted apart.
(() => {
  const game = document.querySelector("[data-tv-game]");
  if (!game) return;

  const host = game.querySelector("[data-host]");
  const cards = [...game.querySelectorAll(".tvg-card:not([data-host])")];
  const questions = cards.filter((card) => !card.dataset.end);
  const bar = game.querySelector(".tvg-bar");
  const back = game.querySelector("[data-tv-back]");
  const next = game.querySelector("[data-tv-next]");
  const fullscreen = game.querySelector("[data-tv-fullscreen]");
  const status = game.querySelector("[role=status]");
  const sent = new Set();
  let index = 0;
  let armedAt = 0;

  // A second tap of a double tap must not skip past an answer.
  const armed = () => performance.now() >= armedAt;
  const arm = () => { armedAt = performance.now() + 450; };

  function track(signal) {
    document.dispatchEvent(new CustomEvent("fpp:tv-round-" + signal, {
      detail: game.dataset.tvGame,
    }));
  }

  function once(signal) {
    if (sent.has(signal)) return;
    sent.add(signal);
    track(signal);
  }

  function tally(rounds) {
    const asked = questions.filter((card) => rounds.includes(card.dataset.round));
    return {
      total: asked.length,
      answered: asked.filter((card) => card.dataset.pick !== undefined).length,
      right: asked.filter((card) => card.dataset.pick === card.dataset.answer).length,
    };
  }

  function showScore() {
    const { answered, right } = tally([cards[index].dataset.round]);
    const slot = cards[index].querySelector(".tvg-score");
    if (slot) slot.textContent = answered ? "Score " + right : "";
  }

  function result({ total, answered, right }) {
    if (!answered) return "Add up your points out of " + total + ".";
    if (answered < total) return right + " right of the " + answered + " you tapped.";
    return "You got " + right + " out of " + total + ".";
  }

  function remark({ total, answered, right }) {
    if (answered < total) return "";
    const share = right / total;
    if (share === 1) return "A perfect score. Somebody’s been watching.";
    if (share >= 0.8) return "You know your television.";
    if (share >= 0.5) return "Nicely done. A few of those were sneaky.";
    return "Those were sneaky ones.";
  }

  function fillEnd(card) {
    const last = card.dataset.end === "2";
    const score = tally(last ? ["1", "2"] : ["1"]);
    card.querySelector(".tvg-result").textContent = result(score);
    card.querySelector(".tvg-remark").textContent = remark(score);
    if (!last) return;
    const one = tally(["1"]);
    const two = tally(["2"]);
    const split = card.querySelector(".tvg-split");
    split.textContent = score.answered === score.total
      ? "Round one: " + one.right + ". Round two: " + two.right + "." : "";
    card.querySelector(".tvg-pass").textContent =
      score.answered === score.total && score.right
        ? "Now hand it to someone. Can they " +
          (score.right === score.total ? "match " : "beat ") + score.right + "?"
        : "Now hand it to someone and see how they do.";
  }

  function label() {
    const card = cards[index];
    if (!host.hidden || card.dataset.end) {
      next.hidden = true;
      return;
    }
    next.hidden = false;
    const revealed = card.classList.contains("is-revealed");
    const roundEnds = cards[index + 1]?.dataset.end;
    next.textContent = !revealed ? "Show the answer" : roundEnds ? "See your score" : "Next question";
    next.classList.toggle("is-go", revealed);
  }

  // On a short screen, bring the whole card up so the answer isn't below the edge.
  function keepInView() {
    if (document.fullscreenElement) {
      game.scrollTop = 0;
      return;
    }
    const top = game.getBoundingClientRect().top;
    if (top < 0 || bar.getBoundingClientRect().bottom > window.innerHeight) {
      window.scrollBy(0, top - 4);
    }
    // Still too short for the button: go a little further, never past the choices.
    const over = bar.getBoundingClientRect().bottom - window.innerHeight;
    const choices = cards[index].querySelector(".tvg-choices");
    if (over > 0 && choices) {
      window.scrollBy(0, Math.min(over + 2, Math.max(0, choices.getBoundingClientRect().top - 8)));
    }
  }

  // The host page sits outside the order of cards; Back returns to the card left.
  function showHost(open) {
    host.hidden = !open;
    cards[index].hidden = open;
    back.disabled = !open && index === 0;
    label();
    arm();
    const heading = (open ? host : cards[index]).querySelector("h2");
    heading.focus({ preventScroll: true });
    status.textContent = heading.textContent;
    if (document.fullscreenElement) game.scrollTop = 0;
    else game.scrollIntoView({ block: "start" });
  }

  function show(target) {
    if (target < 0 || target >= cards.length || target === index) return;
    cards[index].hidden = true;
    index = target;
    const card = cards[index];
    card.hidden = false;
    back.disabled = index === 0;
    label();
    arm();
    if (card.dataset.end) {
      fillEnd(card);
      once(card.dataset.end === "1" ? "complete" : "2-complete");
      const heading = card.querySelector("h2");
      heading.focus({ preventScroll: true });
      status.textContent = heading.textContent + ". " + card.querySelector(".tvg-result").textContent;
      if (!document.fullscreenElement) game.scrollIntoView({ block: "start" });
      else game.scrollTop = 0;
    } else {
      showScore();
      status.textContent = card.dataset.say;
      keepInView();
    }
  }

  function reveal(pick) {
    if (!host.hidden) return;
    const card = cards[index];
    if (card.dataset.end || card.classList.contains("is-revealed")) return;
    const choices = [...card.querySelectorAll(".tvg-choice")];
    const answer = Number(card.dataset.answer);
    const name = choices[answer].querySelector(".tvg-name").textContent;
    card.classList.add("is-revealed");
    if (pick !== null) card.dataset.pick = String(pick);
    choices.forEach((choice, i) => {
      const kind = i === answer ? "right" : i === pick ? "wrong" : "other";
      choice.classList.add("tvg-" + kind);
      choice.setAttribute("aria-disabled", "true");
      choice.querySelector(".tvg-mark").textContent = kind === "right" ? "✓" : kind === "wrong" ? "✗" : "";
    });
    const verdict = card.querySelector(".tvg-verdict");
    verdict.textContent = pick === null ? "It’s " + name + "."
      : pick === answer ? "Yes, it’s " + name + "." : "Not quite. It’s " + name + ".";
    status.textContent = verdict.textContent + " " + card.querySelector(".tvg-note").textContent;
    showScore();
    label();
    arm();
    next.focus({ preventScroll: true });
    keepInView();
    once(card.dataset.round === "1" ? "start" : "2-start");
  }

  function advance() {
    if (!host.hidden || cards[index].dataset.end) return;
    if (cards[index].classList.contains("is-revealed")) show(index + 1);
    else reveal(null);
  }

  function goBack() {
    if (!host.hidden) showHost(false);
    else show(index - 1);
  }

  function restart() {
    if (!host.hidden) showHost(false);
    for (const card of questions) {
      card.classList.remove("is-revealed");
      delete card.dataset.pick;
      card.querySelector(".tvg-score").textContent = "";
      for (const choice of card.querySelectorAll(".tvg-choice")) {
        choice.classList.remove("tvg-right", "tvg-wrong", "tvg-other");
        choice.removeAttribute("aria-disabled");
        choice.querySelector(".tvg-mark").textContent = "";
      }
    }
    show(0);
    next.focus({ preventScroll: true });
  }

  game.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button || button === fullscreen || !armed()) return;
    if (button.classList.contains("tvg-choice")) {
      reveal([...button.closest(".tvg-choices").querySelectorAll(".tvg-choice")].indexOf(button));
    } else if (button === next) {
      advance();
    } else if (button === back) {
      goBack();
      if (back.disabled) next.focus({ preventScroll: true });
    } else if (button.classList.contains("tvg-start")) {
      restart();
    } else if (button.dataset.fork === "alone") {
      once("alone");
      show(index + 1);
      next.focus({ preventScroll: true });
    } else if (button.dataset.fork === "again") {
      track("again");
      restart();
    } else if (button.dataset.fork) {
      once(button.dataset.fork);
      showHost(true);
    }
  });

  // Arrow and page keys also serve presentation clickers. Outside the game
  // only the two arrows act, so Space still scrolls the page.
  document.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const inside = game.contains(event.target);
    if (!inside && event.target !== document.body) return;
    const key = event.key;
    const forward = key === "ArrowRight" || (inside && key === "PageDown") ||
      (inside && key === " " && !event.target.closest("a, button"));
    const backward = key === "ArrowLeft" || (inside && key === "PageUp");
    const letter = inside ? "abc".indexOf(key.toLowerCase()) : -1;
    const number = inside ? "123".indexOf(key) : -1;
    const pick = key.length === 1 ? Math.max(letter, number) : -1;
    if (!forward && !backward && pick < 0) return;
    event.preventDefault();
    if (event.repeat) return;
    if (pick >= 0) {
      reveal(pick);
    } else if (backward) {
      goBack();
    } else if (host.hidden && cards[index].dataset.end === "1") {
      show(index + 1);
      next.focus({ preventScroll: true });
    } else {
      advance();
    }
  });

  if (document.fullscreenEnabled && game.requestFullscreen) {
    fullscreen.addEventListener("click", async () => {
      try {
        if (document.fullscreenElement === game) {
          await document.exitFullscreen();
        } else {
          await game.requestFullscreen();
          (next.hidden ? (host.hidden ? cards[index] : host).querySelector("h2") : next)
            .focus({ preventScroll: true });
        }
      } catch {
        status.textContent = "Full screen isn’t available. Try making your window bigger.";
      }
    });
    document.addEventListener("fullscreenchange", () => {
      fullscreen.textContent = document.fullscreenElement === game ? "Exit" : "Full screen";
    });
  } else {
    fullscreen.hidden = true;
  }
  bar.hidden = false;
})();
