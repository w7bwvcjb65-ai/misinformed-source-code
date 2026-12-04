export type SendDiplomaInput = {
  email: string;
  name: string;
  score: number;
  date: string;
  diplomaPdfBase64: string;
};

type SendDiplomaResponse = {
  ok?: boolean;
  error?: string;
};

export async function sendDiploma(input: SendDiplomaInput): Promise<void> {
  const baseUrl = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!baseUrl || !anonKey) throw new Error("Email is not configured yet. You can still download your diploma.");

  const response = await fetch(baseUrl + "/functions/v1/send-diploma", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + anonKey,
      apikey: anonKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  let result: SendDiplomaResponse = {};
  try {
    result = await response.json() as SendDiplomaResponse;
  } catch {
    result = {};
  }

  if (!response.ok || result.ok !== true) {
    throw new Error(result.error || "Email service is unavailable.");
  }
}
