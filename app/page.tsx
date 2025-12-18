"use client";
import { useEffect, useState } from "react";
import { createSolanaRpc, devnet, KeyPairSigner, lamports } from "@solana/kit";
import { getLocalWallet } from "./utils/getLocalWallet";

export default function SwapPage() {
  const [fromAmount, setFromAmount] = useState("");
  const [toAmount, setToAmount] = useState("");
  const [fromToken, setFromToken] = useState("SOL");
  const [toToken, setToToken] = useState("USDC");
  const [wallet, setWallet] = useState<KeyPairSigner | null>(null);

  const poolAddress = "3KBZiL2g8C7tiJ32hTv5v3KM7aK9htpqTw4cTXz1HvPt";
  const mintAddress = "So11111111111111111111111111111111111111112";
  const amount = BigInt(1_000_000); // 0.001 WSOL (SOL has 9 decimals)
  const slippageTolerance = 100; // 100bps = 1%

  useEffect(() => {
    connectToPool();
  }, []);

  const connectToPool = async () => {
    // Only load on client side
    if (typeof window === "undefined") return;

    try {
      const { setWhirlpoolsConfig } = await import("@orca-so/whirlpools");
      await setWhirlpoolsConfig("solanaDevnet");
    } catch (error) {
      console.error("Error loading Whirlpools:", error);
    }
  };

  const setTokenToWallet = async () => {
    const response = await fetch("/api/wallet");
    const data = await response.json();
    const wallet = data.wallet;
    const devnetRpc = createSolanaRpc(devnet("https://api.devnet.solana.com"));
    devnetRpc
      .requestAirdrop(wallet.address, lamports(BigInt(1000000000)))
      .send();
    setWallet(wallet);
  };

  return (
    <div className="min-h-screen bg-base-200 flex items-center justify-center p-4">
      <div className="card bg-base-100 shadow-2xl w-full max-w-md border border-base-300">
        <div className="card-body p-6 sm:p-8">
          <h2 className="card-title text-3xl font-bold mb-6 pb-2 border-b border-base-300">
            Swap Tokens
          </h2>
          <button
            className="btn btn-primary mb-6"
            onClick={() => setTokenToWallet()}
          >
            Request tokens to wallet
          </button>
          {/* From Token Input */}
          <div className="form-control w-full mb-6">
            <label className="label pb-2">
              <span className="label-text font-semibold text-base">From</span>
              <span className="label-text-alt text-sm opacity-70">
                Balance: 0.00
              </span>
            </label>
            <div className="input-group">
              <input
                type="number"
                placeholder="0.0"
                className="input input-bordered w-full text-lg font-medium focus:input-primary"
                value={fromAmount}
                onChange={(e) => setFromAmount(e.target.value)}
              />
              <select
                className="select select-bordered font-semibold min-w-[120px] focus:select-primary"
                value={fromToken}
                onChange={(e) => setFromToken(e.target.value)}
              >
                <option>SOL</option>
                <option>USDC</option>
                <option>USDT</option>
                <option>ETH</option>
              </select>
            </div>
          </div>

          {/* Swap Button */}
          <div className="flex justify-center my-1 -mb-2 relative z-10">
            <button
              className="btn btn-circle btn-outline btn-sm hover:btn-primary hover:scale-110 transition-all duration-200 shadow-md"
              //  onClick={handleSwitchTokens}
              aria-label="Switch tokens"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2.5}
                  d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4"
                />
              </svg>
            </button>
          </div>

          {/* To Token Input */}
          <div className="form-control w-full mb-6">
            <label className="label pb-2">
              <span className="label-text font-semibold text-base">To</span>
              <span className="label-text-alt text-sm opacity-70">
                Balance: 0.00
              </span>
            </label>
            <div className="input-group">
              <input
                type="number"
                placeholder="0.0"
                className="input input-bordered w-full text-lg font-medium focus:input-primary bg-base-200"
                value={toAmount}
                onChange={(e) => setToAmount(e.target.value)}
                readOnly
              />
              <select
                className="select select-bordered font-semibold min-w-[120px] focus:select-primary"
                value={toToken}
                onChange={(e) => setToToken(e.target.value)}
              >
                <option>SOL</option>
                <option>USDC</option>
                <option>USDT</option>
                <option>ETH</option>
              </select>
            </div>
          </div>

          {/* Swap Info */}
          <div className="bg-base-200 rounded-xl p-5 mb-6 border border-base-300">
            <div className="space-y-3">
              <div className="flex justify-between items-center text-sm">
                <span className="text-base-content/60 font-medium">Rate</span>
                <span className="font-semibold">
                  1 {fromToken} = 0.00 {toToken}
                </span>
              </div>
              <div className="divider my-0 h-0.5"></div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-base-content/60 font-medium">
                  Price Impact
                </span>
                <span className="text-success font-semibold">0.01%</span>
              </div>
              <div className="divider my-0 h-0.5"></div>
              <div className="flex justify-between items-center text-sm">
                <span className="text-base-content/60 font-medium">
                  Network Fee
                </span>
                <span className="font-semibold">~$0.00</span>
              </div>
            </div>
          </div>

          {/* Swap Button */}
          <div className="card-actions mt-2">
            <button
              className="btn btn-primary w-full text-lg font-semibold h-14 shadow-lg hover:shadow-xl transition-all duration-200"
              //    onClick={handleSwap}
              disabled={!fromAmount || parseFloat(fromAmount) <= 0}
            >
              Swap
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
