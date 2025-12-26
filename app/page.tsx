"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import {
  Address,
  createSolanaRpc,
  devnet,
  KeyPairSigner,
  lamports,
  TransactionSigner,
} from "@solana/kit";
import { setRpc } from "@orca-so/whirlpools";
// Note: @orca-so/whirlpools is imported dynamically to avoid WASM loading issues

// Token decimals
const TOKEN_DECIMALS: Record<string, number> = {
  SOL: 9,
  USDC: 6,
  USDT: 6,
  ETH: 18,
};

// Token mint addresses (devnet)
const TOKEN_MINTS: Record<string, string> = {
  SOL: "So11111111111111111111111111111111111111112",
  USDC: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU", // devUSDC
  USDT: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", // devUSDT
  ETH: "7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs", // devETH
};

export default function SwapPage() {
  const [fromAmount, setFromAmount] = useState("");
  const [toAmount, setToAmount] = useState("");
  const [fromToken, setFromToken] = useState("SOL");
  const [toToken, setToToken] = useState("USDC");
  const [wallet, setWallet] = useState<KeyPairSigner | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [isSwapping, setIsSwapping] = useState(false);
  const [quote, setQuote] = useState<{
    rate: number;
    priceImpact: number;
    fee: number;
  } | null>(null);
  const [lastEdited, setLastEdited] = useState<"from" | "to">("from");
  const isUpdatingProgrammatically = useRef(false);
  const lastCalculatedInput = useRef<{
    field: "from" | "to";
    value: string;
  } | null>(null);
  const calculateQuoteRef = useRef<(() => Promise<void>) | null>(null);

  const devnetRpc = createSolanaRpc(devnet("https://api.devnet.solana.com"));
  const poolAddress = "3KBZiL2g8C7tiJ32hTv5v3KM7aK9htpqTw4cTXz1HvPt";
  const slippageTolerance = 100; // 100bps = 1%

  useEffect(() => {
    connectToPool();
  }, []);

  // Convert human-readable amount to BigInt (with decimals)
  const toTokenAmount = useCallback((amount: string, token: string): bigint => {
    if (!amount || parseFloat(amount) <= 0) return BigInt(0);
    const decimals = TOKEN_DECIMALS[token] || 9;
    const amountFloat = parseFloat(amount);
    return BigInt(Math.floor(amountFloat * Math.pow(10, decimals)));
  }, []);

  // Convert BigInt amount to human-readable (with decimals)
  const fromTokenAmount = useCallback(
    (amount: bigint, token: string): string => {
      if (amount === BigInt(0)) return "";
      const decimals = TOKEN_DECIMALS[token] || 9;
      const divisor = Math.pow(10, decimals);
      return (Number(amount) / divisor).toFixed(6).replace(/\.?0+$/, "");
    },
    []
  );

  // Calculate quote based on input
  const calculateQuote = useCallback(async () => {
    if (!wallet) return;

    const fromMint = TOKEN_MINTS[fromToken];
    const toMint = TOKEN_MINTS[toToken];

    if (!fromMint || !toMint) {
      console.error("Invalid token selection");
      return;
    }

    try {
      setIsCalculating(true);

      if (lastEdited === "from" && fromAmount) {
        // Calculate exact in (fromAmount -> toAmount)
        const inputAmount = toTokenAmount(fromAmount, fromToken);
        if (inputAmount === BigInt(0)) {
          setToAmount("");
          setQuote(null);
          return;
        }

        const { swapInstructions } = await import("@orca-so/whirlpools");
        const { quote: swapQuote } = await swapInstructions(
          devnetRpc,
          {
            inputAmount,
            mint: fromMint as unknown as Address,
          },
          poolAddress as unknown as Address,
          slippageTolerance,
          wallet as unknown as TransactionSigner<string>
        );

        const outputAmount = swapQuote.tokenEstOut;
        const outputAmountStr = fromTokenAmount(outputAmount, toToken);

        // Update the opposite field programmatically
        isUpdatingProgrammatically.current = true;
        setToAmount(outputAmountStr);
        // Mark that we've calculated for this input
        lastCalculatedInput.current = { field: "from", value: fromAmount };
        // Reset flag after state update
        setTimeout(() => {
          isUpdatingProgrammatically.current = false;
        }, 0);

        // Calculate rate and price impact
        const rate = Number(outputAmount) / Number(inputAmount);
        // Price impact is calculated as (tokenEstOut - tokenMinOut) / tokenEstOut
        const priceImpact =
          swapQuote.tokenMinOut < swapQuote.tokenEstOut
            ? (Number(swapQuote.tokenEstOut - swapQuote.tokenMinOut) /
                Number(swapQuote.tokenEstOut)) *
              100
            : 0;
        const fee = swapQuote.tradeFee;
        const feeStr = fromTokenAmount(fee, fromToken);

        setQuote({
          rate,
          priceImpact,
          fee: parseFloat(feeStr) || 0,
        });
      } else if (lastEdited === "to" && toAmount) {
        // Calculate exact out (toAmount -> fromAmount)
        const outputAmount = toTokenAmount(toAmount, toToken);
        if (outputAmount === BigInt(0)) {
          setFromAmount("");
          setQuote(null);
          return;
        }

        const { swapInstructions } = await import("@orca-so/whirlpools");
        const { quote: swapQuote } = await swapInstructions(
          devnetRpc,
          {
            outputAmount,
            mint: toMint as unknown as Address,
          },
          poolAddress as unknown as Address,
          slippageTolerance,
          wallet as unknown as TransactionSigner<string>
        );

        const inputAmount = swapQuote.tokenEstIn;
        const inputAmountStr = fromTokenAmount(inputAmount, fromToken);

        // Update the opposite field programmatically
        isUpdatingProgrammatically.current = true;
        setFromAmount(inputAmountStr);
        // Mark that we've calculated for this input
        lastCalculatedInput.current = { field: "to", value: toAmount };
        // Reset flag after state update
        setTimeout(() => {
          isUpdatingProgrammatically.current = false;
        }, 0);

        // Calculate rate and price impact
        const rate = Number(outputAmount) / Number(inputAmount);
        // Price impact is calculated as (tokenMaxIn - tokenEstIn) / tokenEstIn
        const priceImpact =
          swapQuote.tokenMaxIn > swapQuote.tokenEstIn
            ? (Number(swapQuote.tokenMaxIn - swapQuote.tokenEstIn) /
                Number(swapQuote.tokenEstIn)) *
              100
            : 0;
        const fee = swapQuote.tradeFee;
        const feeStr = fromTokenAmount(fee, fromToken);

        setQuote({
          rate,
          priceImpact,
          fee: parseFloat(feeStr) || 0,
        });
      }
    } catch (error) {
      console.error("Error calculating quote:", error);
      setQuote(null);
    } finally {
      setIsCalculating(false);
    }
  }, [
    fromAmount,
    toAmount,
    fromToken,
    toToken,
    wallet,
    lastEdited,
    devnetRpc,
    toTokenAmount,
    fromTokenAmount,
  ]);

  // Keep ref updated with latest calculateQuote
  useEffect(() => {
    calculateQuoteRef.current = calculateQuote;
  }, [calculateQuote]);

  // Debounced quote calculation
  useEffect(() => {
    // Skip if we're programmatically updating to prevent infinite loops
    if (isUpdatingProgrammatically.current) {
      return;
    }

    // Don't calculate if no wallet
    if (!wallet) {
      setQuote(null);
      return;
    }

    const timer = setTimeout(async () => {
      // Check if we need to recalculate
      const shouldCalculateFrom =
        fromAmount && lastEdited === "from" && parseFloat(fromAmount) > 0;
      const shouldCalculateTo =
        toAmount && lastEdited === "to" && parseFloat(toAmount) > 0;

      if (shouldCalculateFrom) {
        const lastCalc = lastCalculatedInput.current;
        // Calculate if: no previous calc, different field, or different value
        if (
          !lastCalc ||
          lastCalc.field !== "from" ||
          lastCalc.value !== fromAmount
        ) {
          console.log("Calculating quote for fromAmount:", fromAmount);
          if (calculateQuoteRef.current) {
            await calculateQuoteRef.current();
          }
        } else {
          console.log("Skipping calculation - value unchanged:", fromAmount);
        }
      } else if (shouldCalculateTo) {
        const lastCalc = lastCalculatedInput.current;
        // Calculate if: no previous calc, different field, or different value
        if (
          !lastCalc ||
          lastCalc.field !== "to" ||
          lastCalc.value !== toAmount
        ) {
          console.log("Calculating quote for toAmount:", toAmount);
          if (calculateQuoteRef.current) {
            await calculateQuoteRef.current();
          }
        } else {
          console.log("Skipping calculation - value unchanged:", toAmount);
        }
      } else {
        // Clear quote if no valid input
        setQuote(null);
        lastCalculatedInput.current = null;
      }
    }, 1000); // 1 second debounce

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromAmount, toAmount, lastEdited, fromToken, toToken, wallet]);

  const connectToPool = async () => {
    // Only load on client side
    if (typeof window === "undefined") return;

    try {
      const { setWhirlpoolsConfig } = await import("@orca-so/whirlpools");
      await setWhirlpoolsConfig("solanaDevnet");
      await setRpc("https://api.devnet.solana.com");
      console.log("Whirlpools config set and RPC set");
    } catch (error) {
      console.error("Error loading Whirlpools:", error);
    }
  };

  const connectToWallet = async () => {
    const response = await fetch("/api/wallet");
    const data = await response.json();
    const wallet = data.wallet;
    console.log("Wallet connected:", wallet);
    setWallet(wallet);
  };

  const handleSwap = async () => {
    if (!wallet || !fromAmount || parseFloat(fromAmount) <= 0) return;

    try {
      setIsSwapping(true);
      const fromMint = TOKEN_MINTS[fromToken];
      if (!fromMint) {
        throw new Error("Invalid token selection");
      }

      const inputAmount = toTokenAmount(fromAmount, fromToken);

      // Get swap instructions (dynamic import to avoid WASM loading issues)
      const { swapInstructions } = await import("@orca-so/whirlpools");
      const { instructions } = await swapInstructions(
        devnetRpc,
        {
          inputAmount,
          mint: fromMint as unknown as Address,
        },
        poolAddress as unknown as Address,
        slippageTolerance,
        wallet as unknown as TransactionSigner<string>
      );
      console.log("swap instructions", swapInstructions);

      // Use the swap function which includes a callback for sending the transaction
      // First set the payer using keypair bytes from wallet
      const { swap: swapWithCallback, setPayerFromBytes } = await import(
        "@orca-so/whirlpools"
      );

      // Get keypair bytes from the wallet object (stored when wallet was set)
      // Note: In a real app, you'd handle this more securely
      const walletResponse = await fetch("/api/wallet");
      const walletData = await walletResponse.json();

      if (walletData.wallet?.keyPairBytes) {
        await setPayerFromBytes(new Uint8Array(walletData.wallet.keyPairBytes));
      }

      // Use swap function which handles transaction building and sending
      const { callback } = await swapWithCallback(
        {
          inputAmount,
          mint: fromMint as unknown as Address,
        },
        poolAddress as unknown as Address,
        slippageTolerance
      );

      const signature = await callback();

      console.log("Swap transaction sent:", signature);
      alert(`Swap transaction sent! Signature: ${signature}`);

      // Reset amounts after successful swap
      setFromAmount("");
      setToAmount("");
      setQuote(null);
    } catch (error) {
      console.error("Error executing swap:", error);
      alert(
        `Swap failed: ${
          error instanceof Error ? error.message : "Unknown error"
        }`
      );
    } finally {
      setIsSwapping(false);
    }
  };

  const handleSwitchTokens = () => {
    const tempAmount = fromAmount;
    const tempToken = fromToken;
    setFromAmount(toAmount);
    setFromToken(toToken);
    setToAmount(tempAmount);
    setToToken(tempToken);
    setLastEdited(lastEdited === "from" ? "to" : "from");
    setQuote(null);
  };

  const handleFromAmountChange = (value: string) => {
    // Only update if not programmatically updating
    if (!isUpdatingProgrammatically.current) {
      setFromAmount(value);
      setLastEdited("from");
    }
    if (!value) {
      setToAmount("");
      setQuote(null);
      lastCalculatedInput.current = null;
    }
  };

  const handleToAmountChange = (value: string) => {
    // Only update if not programmatically updating
    if (!isUpdatingProgrammatically.current) {
      setToAmount(value);
      setLastEdited("to");
    }
    if (!value) {
      setFromAmount("");
      setQuote(null);
      lastCalculatedInput.current = null;
    }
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
            onClick={() => connectToWallet()}
          >
            Connect to wallet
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
                onChange={(e) => handleFromAmountChange(e.target.value)}
                disabled={isCalculating || isSwapping}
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
              onClick={handleSwitchTokens}
              aria-label="Switch tokens"
              disabled={isCalculating || isSwapping}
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
                className="input input-bordered w-full text-lg font-medium focus:input-primary"
                value={toAmount}
                onChange={(e) => handleToAmountChange(e.target.value)}
                disabled={isCalculating || isSwapping}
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
          {(quote || isCalculating) && (
            <div className="bg-base-200 rounded-xl p-5 mb-6 border border-base-300">
              <div className="space-y-3">
                {isCalculating ? (
                  <div className="flex justify-center items-center py-4">
                    <span className="loading loading-spinner loading-md"></span>
                    <span className="ml-2 text-sm opacity-70">
                      Calculating quote...
                    </span>
                  </div>
                ) : quote ? (
                  <>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-base-content/60 font-medium">
                        Rate
                      </span>
                      <span className="font-semibold">
                        1 {fromToken} = {quote.rate.toFixed(6)} {toToken}
                      </span>
                    </div>
                    <div className="divider my-0 h-0.5"></div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-base-content/60 font-medium">
                        Price Impact
                      </span>
                      <span
                        className={`font-semibold ${
                          quote.priceImpact > 1
                            ? "text-error"
                            : quote.priceImpact > 0.5
                            ? "text-warning"
                            : "text-success"
                        }`}
                      >
                        {quote.priceImpact.toFixed(2)}%
                      </span>
                    </div>
                    <div className="divider my-0 h-0.5"></div>
                    <div className="flex justify-between items-center text-sm">
                      <span className="text-base-content/60 font-medium">
                        Network Fee
                      </span>
                      <span className="font-semibold">
                        ~{quote.fee.toFixed(6)} {fromToken}
                      </span>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          )}

          {/* Swap Button */}
          <div className="card-actions mt-2">
            <button
              className="btn btn-primary w-full text-lg font-semibold h-14 shadow-lg hover:shadow-xl transition-all duration-200"
              onClick={handleSwap}
              disabled={
                !wallet ||
                !fromAmount ||
                parseFloat(fromAmount) <= 0 ||
                isCalculating ||
                isSwapping ||
                !quote
              }
            >
              {isSwapping ? (
                <>
                  <span className="loading loading-spinner loading-sm"></span>
                  Swapping...
                </>
              ) : (
                "Swap"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
