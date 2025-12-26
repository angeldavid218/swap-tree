import { createKeyPairSignerFromBytes } from "@solana/kit";
import fs from "fs";

export async function getLocalWallet() {
  const keyPairBytes = new Uint8Array(
    JSON.parse(
      fs.readFileSync(
        "/Users/angelserrano/local-solana-wallet/my-keypair.json",
        "utf8"
      )
    )
  );
  const wallet = await createKeyPairSignerFromBytes(keyPairBytes);
  // Include keyPairBytes for dev environment (remove in production!)
  return { ...wallet, keyPairBytes: Array.from(keyPairBytes) };
}
