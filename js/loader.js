// Premium site loader for The Exclusive. Uses full window load so images, CSS, JS, fonts, and page assets can finish.
document.body.classList.add("is-loading");

function hideLoader() {
  const loader = document.getElementById("site-loader");
  if (!loader) return;

  loader.classList.add("is-hidden");
  document.body.classList.remove("is-loading");

  setTimeout(() => {
    loader.remove();
  }, 700);
}

window.addEventListener("load", () => {
  setTimeout(hideLoader, 500);
});

setTimeout(hideLoader, 8000);