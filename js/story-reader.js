(function () {
  "use strict";

  var output = document.getElementById("story-output");
  var indexOutput = document.getElementById("chapter-index");
  var enButton = document.getElementById("story-en");
  var soButton = document.getElementById("story-so");

  function escapeHtml(value) {
    return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function inline(value) {
    return escapeHtml(value)
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>");
  }

  function slug(text) {
    return text.toLowerCase()
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-|-$/g, "") || "chapter";
  }

  function renderMarkdown(markdown) {
    var lines = markdown.replace(/\r/g, "").split("\n");
    var html = [];
    var index = [];
    var listType = null;

    function closeList() {
      if (listType) {
        html.push("</" + listType + ">");
        listType = null;
      }
    }

    lines.forEach(function (line) {
      var trimmed = line.trim();
      if (!trimmed) {
        closeList();
        return;
      }

      var heading = trimmed.match(/^##\s+(.+)/);
      var title = trimmed.match(/^#\s+(.+)/);
      var ordered = trimmed.match(/^\d+\.\s+(.+)/);

      if (title) {
        closeList();
        html.push("<h1>" + inline(title[1]) + "</h1>");
      } else if (heading) {
        closeList();
        var id = slug(heading[1]);
        html.push("<h2 id='" + id + "'>" + inline(heading[1]) + "</h2>");
        index.push("<a href='#" + id + "'>" + inline(heading[1]) + "</a>");
      } else if (ordered) {
        if (listType !== "ol") {
          closeList();
          listType = "ol";
          html.push("<ol>");
        }
        html.push("<li>" + inline(ordered[1]) + "</li>");
      } else {
        closeList();
        html.push("<p>" + inline(trimmed) + "</p>");
      }
    });

    closeList();
    output.innerHTML = html.join("");
    indexOutput.innerHTML = index.join("");
  }

  function loadStory(language) {
    var isEnglish = language === "en";
    var file = isEnglish ? "zombiestory.md" : "zombiestory-so.md";
    document.documentElement.lang = language;
    enButton.setAttribute("aria-pressed", String(isEnglish));
    soButton.setAttribute("aria-pressed", String(!isEnglish));
    output.innerHTML = '<p class="loading">Opening the graveyard…</p>';

    fetch(file)
      .then(function (response) {
        if (!response.ok) throw new Error("Story unavailable");
        return response.text();
      })
      .then(function (markdown) {
        renderMarkdown(markdown);
        localStorage.setItem("bluestain-language", language);
        window.scrollTo({ top: 0, behavior: "smooth" });
      })
      .catch(function () {
        output.innerHTML = "<p>The story could not be opened. Return to the main page and try again.</p>";
        indexOutput.innerHTML = "";
      });
  }

  enButton.addEventListener("click", function () { loadStory("en"); });
  soButton.addEventListener("click", function () { loadStory("so"); });

  var saved = localStorage.getItem("bluestain-language") === "so" ? "so" : "en";
  loadStory(saved);
})();
