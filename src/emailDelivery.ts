export type SendDiplomaInput = {
  email: string;
  name: string;
  score: number;
  date: string;
  diplomaPdfBase64: string;
  recaptchaToken: string;
};

type ApiBody = { ok?: boolean; error?: string };

const sendEndpoint = "/api/send-diploma";
const genericSendError = "We couldn't send the diploma right now. You can try again or download it without email.";

async function readBody(response: Response): Promise<ApiBody | null> {
  try {
    return (await response.json()) as ApiBody;
  } catch {
    return null;
  }
}

export async function sendDiploma(input: SendDiplomaInput): Promise<void> {
  let response: Response;
  try {
    response = await fetch(sendEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  } catch {
    throw new Error(genericSendError);
  }

  const body = await readBody(response);
  if (!response.ok || body?.ok !== true) throw new Error(body?.error ?? genericSendError);
}
