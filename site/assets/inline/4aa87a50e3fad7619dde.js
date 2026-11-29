(() => {
    const announcement = document.querySelector("[data-site-announcement]");
    const message = announcement?.querySelector("[data-site-announcement-message]");
    if (!announcement || !message) return;
    const messages = ["所有產品運費另計", "彌月專區訂購滿30盒以上享有特價優惠"];
    let index = 0;
    let rotationTimer = 0;
    let transitionTimer = 0;
    const rotate = () => {
      message.classList.add("is-changing");
      window.clearTimeout(transitionTimer);
      transitionTimer = window.setTimeout(() => {
        index = (index + 1) % messages.length;
        message.textContent = messages[index];
        message.classList.remove("is-changing");
      }, 220);
      rotationTimer = window.setTimeout(rotate, 4000);
    };
    const restart = () => {
      window.clearTimeout(rotationTimer);
      window.clearTimeout(transitionTimer);
      message.classList.remove("is-changing");
      rotationTimer = window.setTimeout(rotate, document.hidden ? 4000 : 400);
    };
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) restart();
    });
    restart();
  })();
