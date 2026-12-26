import type { ApiResult } from "./api";

export type Challenge = {
  id: string;
  method: "otp" | "sms" | "email" | null;
  image?: string;
  sentAt?: number;
};

export type LoginRequest = {
  action: "query" | "send" | "captcha";
  username: string;
  id?: string;
  password?: string;
  code?: string;
  captcha?: string;
};

export type LoginReply = ApiResult | {
  success: false;
  challenge: Challenge;
  errMsg?: string;
};

export async function fetchMainCampusScores(input: LoginRequest): Promise<LoginReply> {
  const response = await fetch("/api/iaaa", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    cache: "no-store",
    redirect: "error",
  });
  return response.json();
}
