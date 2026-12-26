import { isLocalRequest } from "@/lib/localRequest";
import { queryMainCampus } from "@/lib/iaaa";

const headers = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  if (!isLocalRequest(request)) {
    return Response.json({ success: false, errMsg: "请从本机查分页面打开。" }, { status: 403, headers });
  }

  const input = await request.json().catch(() => null);
  const reply = await queryMainCampus(input);
  return Response.json(reply, { headers });
}
