class BookmarkButton extends HTMLElement {
  static observedAttributes = ["data-time"];

  connectedCallback() {
    if (this.getAttribute("action") === "AddActivity") {
      this.innerHTML =
        '<button type="button">Utiliser la page pour le recensement</button>';
      this.querySelector("button").addEventListener("click", event => {
        AddActivity(event.currentTarget);
      });
      return;
    }

    this.innerHTML =
      '<button id="bookmark-button" commandfor="#bookmark-list" command=""></button>';
    this.attributeChangedCallback();

    this.querySelectorAll("button").forEach(button => {
      button.addEventListener("click", () => {
        document.querySelector(button.getAttribute("commandfor")).dispatchEvent(
          new CustomEvent("command", {
            detail: {
              page: window.location.pathname,
              title: document.title,
              src: button,
              command: button.getAttribute("command")
            }
          })
        );
      });
    });
  }

  attributeChangedCallback() {
    if (this.getAttribute("action") === "AddActivity") return;

    const bookmarks = new Bookmarks();
    const button = this.querySelector("button");
    if (!button) return;

    if (bookmarks.favorite(window.location.pathname)) {
      button.setAttribute("command", "removeFavorite");
      button.innerHTML = "Retirer la page des favoris";
    } else {
      button.setAttribute("command", "addFavorite");
      button.innerHTML = "Ajouter la page aux favoris";
    }
  }
}

class BookmarkList extends HTMLElement {
  static observedAttributes = ["data-time"];

  connectedCallback() {
    this.innerHTML = '<div id="bookmark-list"></div>';
    this.attributeChangedCallback();

    this.querySelector("#bookmark-list").addEventListener("command", event => {
      const { page, title, command } = event.detail;
      const bookmarks = new Bookmarks();

      if (command === "addFavorite") bookmarks.add(page, title);
      if (command === "removeFavorite") bookmarks.remove(page);

      this.render();
      this.refreshBookmarkButtons();
    });
  }

  attributeChangedCallback() {
    if (this.isConnected) this.render();
  }

  render() {
    const list = this.querySelector("#bookmark-list");
    if (!list) return;

    const bookmarks = new Bookmarks().list();
    list.replaceChildren();

    Object.keys(bookmarks).forEach((page, index) => {
      const item = bookmarks[page];
      const checkbox = document.createElement("input");
      checkbox.id = `bookmark-check-${index}`;
      checkbox.className = "hidden";
      checkbox.type = "checkbox";
      checkbox.value = page;
      checkbox.checked = Boolean(item.status);
      checkbox.addEventListener("change", () => {
        new Bookmarks().update(page, checkbox.checked);
        this.refreshBookmarkButtons();
      });

      const row = document.createElement("div");
      const link = document.createElement("a");
      link.href = page;
      link.textContent = item.title;

      const label = document.createElement("label");
      label.htmlFor = checkbox.id;

      const removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.value = page;
      removeButton.textContent = "×";
      removeButton.addEventListener("click", () => {
        list.dispatchEvent(new CustomEvent("command", {
          detail: { page, src: removeButton, command: "removeFavorite" }
        }));
      });

      row.append(link, label, removeButton);
      list.append(checkbox, row);
    });
  }

  refreshBookmarkButtons() {
    document
      .querySelectorAll('x-bookmark-button:not([action="AddActivity"])')
      .forEach(button => {
        button.setAttribute("data-time", String(Date.now()));
      });
  }
}

class Bookmarks {
  constructor() {
    const userId = window._userdata && window._userdata.user_id;
    this.key = "bookmarks-" + (userId || "guest");
  }

  list() {
    return String.load(this.key);
  }

  favorite(page) {
    return Object.prototype.hasOwnProperty.call(this.list(), page);
  }

  add(page, title) {
    const bookmarks = this.list();
    bookmarks[page] = { title, status: false };
    String.save(this.key, bookmarks);
  }

  update(page, status) {
    const bookmarks = this.list();
    if (!bookmarks[page]) return;
    bookmarks[page].status = status;
    String.save(this.key, bookmarks);
  }

  remove(page) {
    const bookmarks = this.list();
    delete bookmarks[page];
    String.save(this.key, bookmarks);
  }
}

String.load = (key, fallback = {}) => {
  const value = window.localStorage.getItem(key);
  return value === null ? fallback : JSON.parse(value);
};

String.save = (key, value) => {
  window.localStorage.setItem(key, JSON.stringify(value));
};

String.remove = key => {
  window.localStorage.removeItem(key);
};

const ADD_ACTIVITY_ENDPOINT =
  "https://script.google.com/macros/s/AKfycbzRozO4kESh6m2WbixMZyhfAIZ-1_Ufz_VSLWgqzdmFWcFbHhT_53bU8OdHsrAwEcnjgg/exec";

function checkActivityUser(userId) {
  return new Promise((resolve, reject) => {
    const callback = "__activityCheck_" + Date.now() + "_" +
      Math.random().toString(36).slice(2);
    const script = document.createElement("script");
    let finished = false;

    function finish(error, result) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      delete window[callback];
      script.remove();
      error ? reject(error) : resolve(result);
    }

    window[callback] = result => {
      if (result && result.error) {
        finish(new Error(result.error));
      } else {
        finish(null, result);
      }
    };

    script.onerror = () => finish(new Error("Could not reach the Sheet endpoint."));
    const timer = setTimeout(
      () => finish(new Error("Timed out checking the Sheet.")),
      10000
    );

    const query = new URLSearchParams({
      action: "check",
      UserId: userId,
      callback
    });

    script.src = ADD_ACTIVITY_ENDPOINT + "?" + query.toString();
    document.head.appendChild(script);
  });
}

function AddActivity(button) {
  const user = window._userdata || {};
  const userId = String(user.user_id || "").trim();
  const username = String(user.username || "").trim();

  const originalLabel = button.textContent;
  let completed = false;
  button.disabled = true;
  button.textContent = "Vérification…";

  (async () => {
    const existing = await checkActivityUser(userId);

    if (existing.exists) {
      button.textContent = "Déjà recensé";
      completed = true;
      alert("Votre compte est déjà recensé.");
      return;
    }

    await fetch(ADD_ACTIVITY_ENDPOINT, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({
        UserId: userId,
        Username: username,
        Preuve: window.location.href
      })
    });

    for (let attempt = 0; attempt < 10; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 600));
      const result = await checkActivityUser(userId);

      if (result.exists) {
        button.textContent = "Page recensée";
        completed = true;
        alert("Page ajoutée au recensement.");
        return;
      }
    }

    throw new Error("The new row could not be confirmed.");
  })().catch(error => {
    console.error("AddActivity failed:", error);
    alert("Impossible de confirmer l’ajout au recensement. Réessayez plus tard.");
  }).finally(() => {
    if (!completed) button.textContent = originalLabel;
    button.disabled = completed;
  });
}

customElements.define("x-bookmark-list", BookmarkList);
customElements.define("x-bookmark-button", BookmarkButton);
