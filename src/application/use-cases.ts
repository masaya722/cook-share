import type { Recipe } from "@/domain/recipe/recipe";
import { DomainError } from "@/domain/shared/domain-error";
import { mergeMemoText, type ShoppingMemo } from "@/domain/shopping/shopping-memo";
import type { Store } from "./store";

/** レシピを保存する。ルール（R1・R2・R7）はレシピを作る時点（Recipe.create）で守られている */
export async function saveRecipe(store: Store, recipe: Recipe, mode: "insert" | "update") {
  await store.saveRecipe(recipe, mode);
}

/** レシピを削除する。買い物メモに入れた材料は残る（S7） */
export async function deleteRecipe(store: Store, recipeId: string) {
  await store.deleteRecipe(recipeId);
}

// ---- 買い物メモ ----

export async function openShoppingMemo(store: Store): Promise<ShoppingMemo> {
  return store.loadShoppingMemo();
}

/** 保存がぶつかったとき（相手が先に保存した）に、もう一度だけ最新を読み直してやり直す */
async function saveWithRetry(store: Store, build: (latest: ShoppingMemo) => ShoppingMemo): Promise<ShoppingMemo> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const latest = await store.loadShoppingMemo();
    const next = build(latest);
    const version = await store.saveShoppingMemo(next, latest.version);
    if (version !== null) return next.withVersion(version);
  }
  throw new DomainError("もう一人が同時に書き換えています。少し待ってからもう一度試してください");
}

/**
 * メモを保存する。baseText・baseVersion は手元で書き始めたときの内容。
 * 相手がその後に保存していたら、行単位でまとめてから保存する（両方が足した行はどちらも残る）。
 */
export async function saveShoppingMemoText(
  store: Store,
  input: { baseText: string; baseVersion: number; text: string },
): Promise<{ memo: ShoppingMemo; merged: boolean }> {
  let merged = false;
  const memo = await saveWithRetry(store, (latest) => {
    if (latest.version === input.baseVersion) return latest.withText(input.text);
    merged = true;
    return latest.withText(mergeMemoText(input.baseText, latest.text, input.text));
  });
  return { memo, merged };
}

/** レシピの材料を、作る人数に合わせて買い物メモの末尾に足す */
export async function addRecipeToShoppingMemo(
  store: Store,
  input: { recipeId: string; servingsToCook: number },
): Promise<ShoppingMemo> {
  const recipe = await store.loadRecipe(input.recipeId);
  if (!recipe) throw new DomainError("レシピが見つかりません");
  return saveWithRetry(store, (latest) => latest.addIngredientsOf(recipe, input.servingsToCook));
}
