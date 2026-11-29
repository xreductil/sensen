(() => {
    document.querySelectorAll("[data-catering-inquiry]").forEach((form) => {
      const message = form.querySelector("[data-inquiry-message]");
      const button = form.querySelector("button[type=submit]");
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        const originalLabel = button.textContent;
        button.disabled = true;
        button.textContent = "送出中…";
        message.textContent = "";
        const value = (name) => form.elements[name]?.value.trim() || "";
        const payload = {
          name: value("name"),
          phone: value("phone"),
          email: value("email"),
          subject: form.dataset.inquirySubject || "外燴詢價",
          message: [
            "預計人數：" + value("guests"),
            "活動日期：" + value("date"),
            "活動時間：" + value("time"),
            "活動地址：" + value("address"),
            "特殊需求：" + (value("specialRequests") || "無")
          ].join("\n")
        };
        try {
          const response = await fetch("/api/contact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          });
          const data = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(data.error || "送出失敗，請稍後再試。");
          form.reset();
          message.className = "catering-inquiry-message is-success";
          message.textContent = "詢價資料已送出，謝謝您！森森團隊將盡快與您聯繫。";
        } catch (error) {
          message.className = "catering-inquiry-message is-error";
          message.textContent = error.message;
        } finally {
          button.disabled = false;
          button.textContent = originalLabel;
        }
      });
    });
  })();
