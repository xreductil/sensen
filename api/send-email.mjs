import nodemailer from "nodemailer";
import { timingSafeEqual } from "node:crypto";

const json = (response, body, status = 200) => {
  response.setHeader("Cache-Control", "no-store, max-age=0");
  return response.status(status).json(body);
};

const text = value => String(value ?? "").trim();
const sameSecret = (left, right) => {
  const leftBytes = Buffer.from(left);
  const rightBytes = Buffer.from(right);
  return leftBytes.length === rightBytes.length && timingSafeEqual(leftBytes, rightBytes);
};

export default async function handler(request, response) {
  if (request.method !== "POST") return json(response, { error: "只接受 POST 請求。" }, 405);

  const internalToken = text(process.env.EMAIL_INTERNAL_TOKEN);
  const authorization = text(request.headers.authorization);
  if (!internalToken) return json(response, { error: "寄信服務尚未完成安全設定。" }, 503);
  if (!authorization.startsWith("Bearer ") || !sameSecret(authorization.slice(7), internalToken)) {
    return json(response, { error: "未授權的寄信請求。" }, 401);
  }
  if (Number(request.headers["content-length"] || 0) > 32 * 1024) {
    return json(response, { error: "郵件內容過大。" }, 413);
  }

  const smtpUser = text(process.env.SMTP_USER);
  const smtpPass = text(process.env.SMTP_PASS);
  const mailTo = text(process.env.MAIL_TO);

  let body;
  try { body = typeof request.body === "string" ? JSON.parse(request.body) : request.body || {}; }
  catch { return json(response, { error: "請提供有效的 JSON 資料。" }, 400); }

  const type = text(body.type);
  const isOrderStatus = type === "order_status";
  const isOrderCreated = type === "order_created";
  const isContact = type === "contact";
  const isAccountAction = type === "account_action";
  if (!isOrderStatus && !isOrderCreated && !isContact && !isAccountAction) {
    return json(response, { error: "不支援的寄信類型。" }, 400);
  }
  if (!smtpUser || !smtpPass || (!mailTo && !isOrderStatus && !isAccountAction)) {
    return json(response, { error: "寄信服務尚未完成環境變數設定。" }, 503);
  }

  const name = text(body.name).slice(0, 120);
  const email = text(body.email).toLowerCase().slice(0, 254);
  const phone = text(body.phone).slice(0, 50);
  const subject = (text(body.subject) || "網站聯絡通知").slice(0, 200);
  const message = text(body.message).slice(0, 10000);
  if ((!isAccountAction && (!name || !message)) || !/^\S+@\S+\.\S+$/.test(email)) {
    return json(response, { error: "請填寫姓名、有效 Email 與訊息內容。" }, 400);
  }

  const port = Number(process.env.SMTP_PORT || 465);
  const transporter = nodemailer.createTransport({
    host: text(process.env.SMTP_HOST) || "smtp.gmail.com",
    port,
    secure: port === 465,
    auth: { user: smtpUser, pass: smtpPass },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });

  if (isAccountAction) {
    const action = text(body.action);
    const accountSubjects = {
      verify_email: "驗證森森點心坊會員信箱",
      change_email: "確認森森點心坊新信箱",
      reset_password: "重設森森點心坊密碼",
      email_changed_notice: "森森點心坊帳號信箱已變更",
    };
    if (!Object.hasOwn(accountSubjects, action) || !/^\S+@\S+\.\S+$/.test(email)) {
      return json(response, { error: "帳號通知資料無效。" }, 400);
    }
    const link = text(body.url);
    if (action !== "email_changed_notice") {
      let parsed;
      try { parsed = new URL(link); } catch { return json(response, { error: "驗證連結無效。" }, 400); }
      if (parsed.origin !== "https://www.sensen.com.tw" || !["/customer/admin/security/", "/admin/reset-password.html"].includes(parsed.pathname)) {
        return json(response, { error: "驗證連結無效。" }, 400);
      }
    }
    const message = action === "email_changed_notice"
      ? "您的森森點心坊帳號信箱已變更。如非本人操作，請立即聯絡店家。"
      : `請使用以下連結完成操作。連結將於 30 分鐘後失效，且只能使用一次。\n\n${link}\n\n如非本人操作，請忽略這封信。`;
    try {
      await transporter.sendMail({ from: smtpUser, to: email, subject: accountSubjects[action], text: message });
      return json(response, { ok: true }, 201);
    } catch (error) {
      console.error("SMTP account email failed", error instanceof Error ? error.message : error);
      return json(response, { error: "帳號通知信寄送失敗。" }, 502);
    }
  }

  if (isOrderStatus) {
    try {
      await transporter.sendMail({
        from: smtpUser,
        to: email,
        subject: subject || "您的訂單已完成",
        text: message,
      });
      return json(response, { ok: true, message: "訂單完成通知信已寄出。", email: { customer: true } }, 201);
    } catch (error) {
      console.error("SMTP order status email failed", error instanceof Error ? error.message : error);
      return json(response, { error: "訂單完成通知信寄送失敗，請稍後再試。" }, 502);
    }
  }

  if (isOrderCreated) {
    try {
      await transporter.sendMail({
        from: smtpUser,
        to: mailTo,
        replyTo: email,
        subject: subject || `顧客「${name}」的新訂單`,
        text: message,
      });
      return json(response, { ok: true, message: "店家訂單通知信已寄出。", email: { store: true } }, 201);
    } catch (error) {
      console.error("SMTP order notification email failed", error instanceof Error ? error.message : error);
      return json(response, { error: "店家訂單通知信寄送失敗，請稍後再試。" }, 502);
    }
  }

  const details = [
    `姓名：${name}`,
    `Email：${email}`,
    phone ? `電話：${phone}` : "",
    "",
    message,
  ].filter(Boolean).join("\n");
  const isTasteApplication = subject === "彌月試吃申請";
  const tasteMail = [
    "郵件內容來自 森森官網-彌月試吃申請",
    "===== 以下為內容 ====",
    details,
    "----完畢----",
    "",
    "這封電子郵件由《森森點心坊》\"彌月試吃申請表單\"傳送，網站網址為 https://www.sensen.com.tw",
  ].join("\n");
  const storeSubject = subject === "彌月試吃申請"
    ? `顧客「${name}」的彌月試吃申請單`
    : `[森森網站] ${subject}`;

  try {
    // 店家通知：直接回覆這封信即可聯絡客戶。
    await transporter.sendMail({
      from: smtpUser,
      to: mailTo,
      replyTo: email,
      subject: storeSubject,
      text: isTasteApplication ? tasteMail : details,
    });

    // 客戶確認信：讓申請人知道表單已被系統收到。
    await transporter.sendMail({
      from: smtpUser,
      to: email,
      subject: "森森點心坊已收到您的申請",
      text: [
        `您好 ${name}：`,
        "",
        `我們已收到您的「${subject}」申請，內容如下：`,
        "",
        message,
        "",
        "森森點心坊會再與您聯絡，謝謝。",
      ].join("\n"),
    });
    return json(response, {
      ok: true,
      message: "店家與客戶通知信已寄出。",
      email: { store: true, customer: true },
    }, 201);
  } catch (error) {
    console.error("SMTP send failed", error instanceof Error ? error.message : error);
    return json(response, { error: "通知信寄送失敗，請稍後再試。" }, 502);
  }
}
