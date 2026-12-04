export type SendDiplomaInput = {
  email: string;
  name: string;
  score: number;
  date: string;
  diplomaPdfBase64: string;
};

type ApiBody<T> = T & { error?: string };

const sendEndpoint = "/api/send-diploma";
const statusEndpoint = "/api/diploma-status";
const genericSendError = "We couldn't send the diploma right now. You can try again or download it without email.";
const genericStatusError = "Delivery status is unavailable right now.";

async function readBody<T>(response: Response): Promise<ApiBody<T> | null> {
  try {
    return (await response.json()) as ApiBody<T>;
  } catch {
    return null;
  }
}

export async function sendDiploma(input: SendDiplomaInput): Promise<{ id: string }> {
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

  const body = await readBody<{ id?: string }>(response);
  if (!response.ok || !body?.id) throw new Error(body?.error ?? genericSendError);
  return { id: body.id };
}

export async function fetchDeliveryStatus(id: string): Promise<string> {
  const response = await fetch(`${statusEndpoint}/${encodeURIComponent(id)}`);
  const body = await readBody<{ lastEvent?: string }>(response);
  if (!response.ok || !body?.lastEvent) throw new Error(body?.error ?? genericStatusError);
  return body.lastEvent;
}
