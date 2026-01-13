"use client";

import React, { useEffect, useState } from "react";
import "@jup-ag/plugin/css";

export default function JupiterSwap() {
  const [getInfoResponse, setGetInfoResponse] = useState<any>(null);

  useEffect(() => {
    import("@jup-ag/plugin").then((mod) => {
      const { init } = mod;
      init({
        displayMode: "integrated",
        integratedTargetId: "jupiter-plugin",
        onRequestConnectWallet: () => {
          console.log("request connect wallet");
        },
        onFormUpdate: (formData) => {
          setGetInfoResponse(formData);
        },
      });
    });
  }, []);

  console.log("getInfoResponse", getInfoResponse);
  return (
    <div className="w-full h-full">
      <h1 className="text-2xl font-bold text-center pb-4">Jupiter Swap</h1>
      <div id="jupiter-plugin" />

      <button
        className="btn btn-primary mt-4"
        onClick={() => {
          console.log("swap");
        }}
      >
        Swap
      </button>
    </div>
  );
}
