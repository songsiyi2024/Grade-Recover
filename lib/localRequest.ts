/** Only accept same-origin JSON requests from the local browser. */
export function isLocalRequest(request: Request) {
  const host = request.headers.get("host") ?? "";
  return /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)
    && request.headers.get("origin") === "http://" + host
    && request.method === "POST"
    && request.headers.get("content-type")?.split(";")[0].trim() === "application/json"
    && Number(request.headers.get("content-length") ?? 0) <= 8192;
}
