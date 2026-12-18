/* Stable addon entrypoint; telemetry and decisions share the core dashboard snapshot. */
(() => {
  "use strict";
  if (window.ZroAddonLoaderStarted) return;
  window.ZroAddonLoaderStarted = true;
  for (const source of ["./market-intelligence-ui-v1.js", "./decision-support.js"]) {
    const script = document.createElement("script");
    script.src = source; script.async = false;
    script.onerror = () => {
      const box = document.getElementById("err");
      if (box) {box.style.display = "block";box.textContent = "UI module unavailable: " + source + ". Do not substitute legacy HOLD for missing primary decision data.";}
    };
    document.head.appendChild(script);
  }
})();
