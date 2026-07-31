import { NextResponse } from "next/server";
import { listAssets, createAsset, updateAsset, deleteAsset } from "../../../lib/assets";

export async function GET() {
  return NextResponse.json(listAssets());
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const asset = createAsset(body || {});
    return NextResponse.json(asset);
  } catch (err) {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    if (!body?.id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }
    const updated = updateAsset(String(body.id), body);
    if (!updated) return NextResponse.json({ error: "not found" }, { status: 404 });
    return NextResponse.json(updated);
  } catch (err) {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  const url = new URL(req.url);
  const id = url.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });
  const ok = deleteAsset(id);
  if (!ok) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ success: true });
}
