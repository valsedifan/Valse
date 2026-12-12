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

customElements.define("x-bookmark-button", BookmarkButton);

const ADD_ACTIVITY_ENDPOINT =
  "https://script.google.com/macros/s/AKfycbyX-y2bmQXdjmLHBmru6b3e2GsxdSRtlszD6dXN-dcuY8gJmHRzl4g6xdNEyA_9WVaYjA/exec";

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

  if (!userId || userId === "0" || !username) {
    alert("Connectez-vous avant d’utiliser ce bouton.");
    return;
  }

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
        URL: window.location.href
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
