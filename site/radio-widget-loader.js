(() => {
  "use strict";
  const script = document.currentScript;
  const base = new URL("./", script.src);
  if (!document.querySelector('link[data-ekab-radio-style]')) {
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = new URL('styles/radio.css?v=20261122-1', base).href;
    style.dataset.ekabRadioStyle = '1';
    document.head.append(style);
  }
  if (!document.querySelector('link[data-ekab-radio-channels-style]')) {
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = new URL('styles/radio-channels.css?v=20261122-1', base).href;
    style.dataset.ekabRadioChannelsStyle = '1';
    document.head.append(style);
  }
  fetch(new URL("radio-widget.html?v=20261223-12", base), { cache: "force-cache" })
    .then((response) => {
      if (!response.ok) throw new Error("radio widget unavailable");
      return response.text();
    })
    .then((markup) => {
      document.body.insertAdjacentHTML("beforeend", (/<body[^>]*>([\s\S]*)<\/body>/i.exec(markup) || [0, markup])[1]);
      // The shell can mount the button before the channel handlers have loaded.
      document.getElementById("radioLaunch").disabled = true;
      return ["app/radio/radio.js?v=20261223-12", "app/radio/radio-channels.js?v=20261223-1"].reduce(
        (chain, file) => chain.then(() => new Promise((resolve, reject) => {
          const node = document.createElement("script");
          node.src = new URL(file, base).href;
          node.onload = resolve;
          node.onerror = () => reject(new Error("radio script unavailable"));
          document.body.append(node);
        })),
        Promise.resolve()
      );
    })
    .then(() => {
      if (!window.EKAB_CHANNEL_HUB?.show) throw new Error("radio hub unavailable");
      document.getElementById("radioLaunch").disabled = false;
      window.dispatchEvent(new Event("ekab-radio-ready"));
    })
    .catch(() => {
      const status = document.createElement("p");
      status.className = "radio-load-error";
      status.textContent = "Ο ασύρματος δεν φόρτωσε. Κάνε ανανέωση της σελίδας.";
      status.setAttribute("role", "status");
      document.body.append(status);
    });
})();
