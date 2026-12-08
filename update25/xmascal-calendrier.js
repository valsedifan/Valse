$.getScript("https://valsedifan.github.io/Valse/update25/xmascal-2026.js", function () {
  
function shuffle(lots) {
    for (let i = lots.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [lots[i], lots[j]] = [lots[j], lots[i]];
    }
    return lots;
  }

  function pickRandom(lots) {
    return lots[Math.floor(Math.random() * lots.length)];
  }

  function makeLayout() {
    const selected = [];

    // Seven common lots; repeats are possible because there are only five.
    for (let i = 0; i < 7; i++) {
      selected.push(pickRandom(xmascal12.common));
    }

    selected.push(...shuffle(xmascal12.rare.slice()).slice(0, 4));
    selected.push(pickRandom(xmascal12.legendary));

    return shuffle(selected);
  }

  function escapeHtml(value) {
    const characters = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };

    return String(value).replace(/[&<>"']/g, function (character) {
      return characters[character];
    });
  }

  function renderGrid(layout) {
    const cases = layout.map(function (lot, index) {
      const day = index + 1;

      return `  <div class="xmascal-case" id="day${day}" data-lot-id="${escapeHtml(lot.id)}">Day ${day}</div>`;
    });

    return `<div class="xmascal-grid">${cases.join("\n")}</div>
    <button id="open_gift">ouvrir son cadeau</button>`;
  }

  function postCalendarTopic(playerName, message) {
    var form = document.createElement("form");
    form.action = "/posting.forum";
    form.method = "post";
    form.style.display = "none";

    function addField(name, value, tag) {
      var field;

      if (tag === "textarea") {
        field = document.createElement("textarea");
      } else {
        field = document.createElement("input");
        field.type = "hidden";
      }

      field.name = name;
      field.value = value;
      form.appendChild(field);
    }

    addField("subject", playerName);
    addField("message", message, "textarea");
    addField("mode", "newtopic");
    addField("f", "129");
    addField("topictype", "0");
    addField("post", "Poster");

    document.body.appendChild(form);

    console.log("Submitting Christmas calendar topic:", {
      subject: form.elements["subject"] ? form.elements["subject"].value : "",
      message: form.elements["message"] ? form.elements["message"].value : ""
    });

    form.submit();
  }

  function init() {
    const button = document.getElementById("xmascal-btn");

    if (!button) return;

    button.addEventListener("click", function () {
      var playerName = button.closest(".post").find(".field-pseudo .field_content").text();

      if (!playerName) {
        window.alert("Could not determine the current user's name.");
        return;
      }

      postCalendarTopic(playerName, renderGrid(makeLayout()));
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
});
