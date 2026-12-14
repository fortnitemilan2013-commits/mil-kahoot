(() => {
  "use strict";

  // The endpoint is the same quiz-data proxy used by the uploaded script.
  const API = "https://damp-leaf-16aa.johnwee.workers.dev/api-proxy/";
  const SEARCH_API = "https://damp-leaf-16aa.johnwee.workers.dev/rest/kahoots/?query=";

  const input = document.getElementById("quizInput");
  const enterButton = document.getElementById("enterButton");
  const status = document.getElementById("status");
  const results = document.getElementById("searchResults");
  const list = document.getElementById("questionList");
  const count = document.getElementById("questionCount");
  const showButton = document.getElementById("showButton");
  const questionsHeader = document.getElementById("questionsHeader");
  const lightbox = document.getElementById("lightbox");
  const lightboxImage = document.getElementById("lightboxImage");

  let showAnswers = false;
  let questionsExpanded = true;

  const shapes = ["▲", "◆", "●", "■"];

  function setStatus(message, error = false) {
    status.textContent = message;
    status.style.color = error ? "#d88b94" : "#888";
  }

  function extractQuizId(value) {
    const trimmed = value.trim();
    const uuid = trimmed.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    if (uuid) return uuid[0];

    if (/^[0-9a-f]{32}$/i.test(trimmed)) return trimmed;

    try {
      const url = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
      const parts = url.pathname.split("/").filter(Boolean);
      return parts.pop() || "";
    } catch {
      return trimmed;
    }
  }

  function safeImageUrl(value) {
    if (typeof value !== "string") return "";
    const v = value.trim();
    if (/^https?:\/\/\S+$/i.test(v)) return v;
    if (/^data:image\/(?:png|jpeg|jpg|gif|webp);base64,/i.test(v)) return v;
    return "";
  }

  function findImage(value, depth = 0) {
    if (!value || depth > 4) return "";
    const direct = safeImageUrl(value);
    if (direct) return direct;

    if (Array.isArray(value)) {
      for (const item of value) {
        const found = findImage(item, depth + 1);
        if (found) return found;
      }
    } else if (typeof value === "string") {
      try { return findImage(JSON.parse(value), depth + 1); } catch { return ""; }
    } else if (typeof value === "object") {
      for (const key of ["url", "src", "fullUrl", "imageUrl", "image", "originalUrl", "downloadUrl", "contentUrl", "assetUrl", "mediaUrl"]) {
        if (value[key]) {
          const found = findImage(value[key], depth + 1);
          if (found) return found;
        }
      }
    }
    return "";
  }

  function htmlImage(value) {
    if (typeof value !== "string" || !/<img\b/i.test(value)) return "";
    const doc = new DOMParser().parseFromString(value, "text/html");
    const img = doc.querySelector("img");
    return img ? safeImageUrl(img.getAttribute("src") || img.getAttribute("data-src") || "") : "";
  }

  function plainText(value) {
    if (typeof value !== "string") return "";
    const doc = new DOMParser().parseFromString(value, "text/html");
    return (doc.body.textContent || "").trim();
  }

  function questionImage(q) {
    for (const field of [q.image, q.imageUrl, q.media, q.resources, q.attachment, q.assets]) {
      const found = findImage(field);
      if (found) return found;
    }
    return htmlImage(q.question || "");
  }

  function choiceImage(choice) {
    for (const field of [choice.image, choice.imageUrl, choice.media, choice.mediaUrl, choice.picture, choice.attachment, choice.answer]) {
      const found = findImage(field);
      if (found) return found;
    }
    return htmlImage(typeof choice.answer === "string" ? choice.answer : "");
  }

  function choiceText(choice) {
    if (typeof choice.answer === "string") return plainText(choice.answer);
    if (choice.answer && typeof choice.answer === "object") {
      return choice.answer.text || choice.answer.answer || choice.answer.title || choice.answer.value || "";
    }
    return choice.answerText || choice.text || "";
  }

  function addImage(parent, url, className) {
    if (!url) return;
    const img = document.createElement("img");
    img.className = className;
    img.src = url;
    img.alt = "Quiz image";
    img.loading = "lazy";
    img.addEventListener("click", event => {
      event.stopPropagation();
      lightboxImage.src = url;
      lightbox.hidden = false;
    });
    img.addEventListener("error", () => img.remove());
    parent.appendChild(img);
  }

  function renderQuestions(data) {
    list.replaceChildren();
    const usable = Array.isArray(data) ? data.filter(q => q && (q.question || (Array.isArray(q.choices) && q.choices.length))) : [];

    if (!usable.length) {
      list.innerHTML = '<div class="empty">Für dieses Quiz wurden keine Fragen gefunden.</div>';
      count.textContent = "0 QUESTIONS　⌄";
      return;
    }

    usable.forEach((question, index) => {
      const card = document.createElement("article");
      card.className = "question-card";

      const title = document.createElement("button");
      title.type = "button";
      title.className = "question-title";

      const number = document.createElement("span");
      number.className = "number";
      number.textContent = String(index + 1);

      const label = document.createElement("span");
      label.className = "question-label";
      label.textContent = plainText(question.question || "Question") || "Question";

      const arrow = document.createElement("span");
      arrow.className = "arrow";
      arrow.textContent = "⌄";
      title.append(number, label, arrow);

      const content = document.createElement("div");
      content.className = "question-content";

      const qText = document.createElement("p");
      qText.className = "question-text";
      qText.textContent = plainText(question.question || "No question text available");
      content.appendChild(qText);

      addImage(content, questionImage(question), "question-image");

      const choices = Array.isArray(question.choices) ? question.choices : [];
      if (choices.length) {
        const heading = document.createElement("div");
        heading.className = "answer-heading";
        heading.textContent = "ANSWER OPTIONS";
        const grid = document.createElement("div");
        grid.className = "answer-grid";

        choices.forEach((choice, choiceIndex) => {
          const tile = document.createElement("div");
          tile.className = "choice";
          const isCorrect = choice.correct === true;
          tile.dataset.correct = String(isCorrect);

          const shape = document.createElement("span");
          shape.className = "choice-shape";
          shape.textContent = shapes[choiceIndex % shapes.length];

          const text = document.createElement("span");
          text.textContent = choiceText(choice);

          const mark = document.createElement("span");
          mark.className = "choice-mark";
          tile.append(shape, text, mark);
          addImage(tile, choiceImage(choice), "choice-image");
          if (showAnswers && isCorrect) tile.classList.add("correct");
          grid.appendChild(tile);
        });

        content.append(heading, grid);
      } else {
        const empty = document.createElement("div");
        empty.className = "empty";
        empty.textContent = "Keine Antwortmöglichkeiten vorhanden.";
        content.appendChild(empty);
      }

      title.addEventListener("click", () => card.classList.toggle("open"));
      card.append(title, content);
      list.appendChild(card);
    });

    count.textContent = `${usable.length} QUESTIONS　⌄`;
  }

  function updateShowButton() {
    showButton.textContent = `SHOW: ${showAnswers ? "ON" : "OFF"}`;
    showButton.setAttribute("aria-pressed", String(showAnswers));
    list.querySelectorAll(".choice").forEach(tile => {
      tile.classList.toggle("correct", showAnswers && tile.dataset.correct === "true");
    });
  }

  async function loadQuiz(id) {
    const response = await fetch(API + encodeURIComponent(id));
    if (!response.ok) throw new Error("Quiz konnte nicht geladen werden.");
    const data = await response.json();
    if (!data || !Array.isArray(data.questions) || !data.questions.length) {
      throw new Error("Die Antwort enthält keine Quizfragen.");
    }
    return data;
  }

  async function searchQuiz(term) {
    const response = await fetch(SEARCH_API + encodeURIComponent(term));
    if (!response.ok) throw new Error("Quiz-Suche fehlgeschlagen.");
    const data = await response.json();
    const entities = Array.isArray(data.entities) ? data.entities : [];
    results.replaceChildren();

    const entries = entities.map(entity => {
      const card = entity.card || {};
      return { title: card.title || card.name || "Quiz ohne Titel", cover: safeImageUrl(card.cover || card.image || ""), id: card.uuid || card.id || "" };
    }).filter(item => item.id);

    if (!entries.length) throw new Error("Kein passendes Quiz gefunden.");

    entries.forEach(entry => {
      const item = document.createElement("div");
      item.className = "search-item";
      if (entry.cover) {
        const img = document.createElement("img");
        img.src = entry.cover;
        img.alt = "";
        img.onerror = () => img.remove();
        item.appendChild(img);
      }
      const name = document.createElement("span");
      name.textContent = entry.title;
      item.appendChild(name);
      item.addEventListener("click", () => {
        input.value = entry.id;
        results.hidden = true;
        runLookup(entry.id);
      });
      results.appendChild(item);
    });

    results.hidden = false;
    setStatus("Wähle ein Quiz aus den Suchergebnissen.");
  }

  async function runLookup(forcedId = "") {
    const id = forcedId || extractQuizId(input.value);
    results.hidden = true;
    if (!id) {
      setStatus("Bitte einen Kahoot-Link oder eine Quiz-ID eingeben.", true);
      return;
    }

    enterButton.disabled = true;
    enterButton.textContent = "LOADING";
    setStatus("Quiz wird gesucht ...");

    try {
      const data = await loadQuiz(id);
      renderQuestions(data.questions);
      setStatus(`${data.questions.length} Fragen geladen.`);
    } catch (directError) {
      try {
        await searchQuiz(id);
      } catch (searchError) {
        console.error("MIL KAHOOT ANSWERS:", directError, searchError);
        setStatus(searchError.message || directError.message || "Quiz konnte nicht geladen werden.", true);
      }
    } finally {
      enterButton.disabled = false;
      enterButton.textContent = "ENTER";
    }
  }

  enterButton.addEventListener("click", () => runLookup());
  input.addEventListener("keydown", event => {
    if (event.key === "Enter") runLookup();
  });
  input.addEventListener("input", () => {
    if (!input.value.trim()) results.hidden = true;
  });

  showButton.addEventListener("click", () => {
    showAnswers = !showAnswers;
    updateShowButton();
  });

  questionsHeader.addEventListener("click", () => {
    questionsExpanded = !questionsExpanded;
    list.hidden = !questionsExpanded;
    questionsHeader.setAttribute("aria-expanded", String(questionsExpanded));
    count.textContent = count.textContent.replace(/[⌄›]$/, questionsExpanded ? "⌄" : "›");
  });

  lightbox.addEventListener("click", () => {
    lightbox.hidden = true;
    lightboxImage.removeAttribute("src");
  });
  lightboxImage.addEventListener("click", event => event.stopPropagation());

  updateShowButton();
})();
