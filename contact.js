/* Копирование контакта */

function initCopy() {
  document.querySelectorAll("[data-copy]").forEach(b => {
    b.hidden = false;
    let timer;
    b.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(b.dataset.copy);
        b.textContent = "Скопировано";
      } catch {
        b.textContent = b.dataset.copy;
      }
      clearTimeout(timer);
      timer = setTimeout(() => (b.textContent = "Скопировать"), 2000);
    });
  });
}

initCopy();
