type FeedbackPayload = {
  name?: unknown;
  phone?: unknown;
  email?: unknown;
  message?: unknown;
};

const FEEDBACK_RECIPIENT = "jennycool227@gmail.com";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function readText(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return "";
  const text = value.trim();
  return text.length <= maxLength ? text : null;
}

export async function POST(request: Request) {
  let payload: FeedbackPayload;
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return Response.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
    }
    payload = body as FeedbackPayload;
  } catch {
    return Response.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }

  const name = readText(payload.name, 100);
  const phone = readText(payload.phone, 40);
  const email = readText(payload.email, 254);
  const message = readText(payload.message, 3000);

  if (name === null || phone === null || email === null || message === null) {
    return Response.json({ error: "Nội dung quá dài. Vui lòng kiểm tra lại." }, { status: 400 });
  }
  if (!phone && !email) {
    return Response.json({ error: "Vui lòng nhập số điện thoại hoặc email để liên hệ với bạn." }, { status: 400 });
  }
  if (email && !EMAIL_PATTERN.test(email)) {
    return Response.json({ error: "Email chưa đúng định dạng." }, { status: 400 });
  }
  if (!message) {
    return Response.json({ error: "Vui lòng nhập nội dung góp ý." }, { status: 400 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !from) {
    return Response.json({ error: "Dịch vụ gửi email chưa được cấu hình. Vui lòng thử lại sau." }, { status: 503 });
  }

  const subjectName = (name || "người dùng").replace(/[\r\n]/g, " ");
  const text = [
    `Tên: ${name || "Không cung cấp"}`,
    `Số điện thoại: ${phone || "Không cung cấp"}`,
    `Email: ${email || "Không cung cấp"}`,
    "",
    "Nội dung góp ý:",
    message,
  ].join("\n");

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [FEEDBACK_RECIPIENT],
        ...(email ? { reply_to: email } : {}),
        subject: `Góp ý từ ${subjectName}`,
        text,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      return Response.json({ error: "Chưa gửi được góp ý. Vui lòng thử lại sau." }, { status: 502 });
    }

    return Response.json({ success: true });
  } catch {
    return Response.json({ error: "Không thể kết nối dịch vụ email. Vui lòng thử lại sau." }, { status: 502 });
  }
}
