"use client";

import Link from "next/link";
import { useState } from "react";
import { addRecipeToShoppingMemoAction } from "@/app/actions";
import { HOUSEHOLD_SERVINGS } from "@/domain/recipe/servings";
import { ServingsStepper } from "./servings-stepper";
import { Spinner, buttonClass } from "./ui";

/** レシピの材料を、作る人数を選んで買い物リストに入れる */
export function AddToShopping({ recipeId }: { recipeId: string }) {
  const [servings, setServings] = useState(HOUSEHOLD_SERVINGS);
  const [status, setStatus] = useState<"idle" | "saving" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function add() {
    setStatus("saving");
    setError(null);
    const result = await addRecipeToShoppingMemoAction({ recipeId, servingsToCook: servings }).catch(
      () => ({ ok: false, error: "買い物リストに入れられませんでした。通信状況を確認してください" }) as const,
    );
    if (!result.ok) setError(result.error);
    setStatus(result.ok ? "done" : "idle");
  }

  return (
    <div className="mb-3 rounded-2xl border border-border bg-surface p-3">
      {/* 入れた後は押せなくして、同じ材料が二重に入らないようにする */}
      {status === "done" ? (
        <div className="flex items-center justify-between gap-2" role="status">
          <span className="text-sm font-semibold">{servings}人分を入れました ✓</span>
          <Link href="/shopping" className={buttonClass}>
            買い物リストを見る
          </Link>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm">作る人数</span>
            <ServingsStepper value={servings} onChange={setServings} disabled={status === "saving"} />
          </div>
          <button className={`${buttonClass} mt-3 w-full`} onClick={() => void add()} disabled={status === "saving"}>
            {status === "saving" ? (
              <>
                <Spinner /> 入れています…
              </>
            ) : (
              "買い物リストに入れる"
            )}
          </button>
        </>
      )}
      {error && <p className="mt-2 text-sm text-accent">{error}</p>}
    </div>
  );
}
