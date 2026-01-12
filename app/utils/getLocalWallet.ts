import { createKeyPairSignerFromBytes } from "@solana/kit";
import fs from "fs";

export async function getLocalWallet() {
  const keyPairBytes = new Uint8Array(
    JSON.parse(fs.readFileSync(process.env.LOCAL_WALLET_PATH!, "utf8"))
  );
  const wallet = await createKeyPairSignerFromBytes(keyPairBytes);
  // Include keyPairBytes for dev environment (remove in production!)
  return { ...wallet, keyPairBytes: Array.from(keyPairBytes) };
}
