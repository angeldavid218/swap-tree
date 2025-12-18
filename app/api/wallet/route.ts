import { getLocalWallet } from "@/app/utils/getLocalWallet";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  try {
    const wallet = await getLocalWallet();
    return NextResponse.json({ wallet });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
