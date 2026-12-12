"use server";

import { refresh } from "next/cache";
import * as useCases from "@/application/use-cases";
import { DomainError } from "@/domain/shared/domain-error";
import { recipeFromDraft } from "@/infrastructure/recipe-mapper";
import { SupabaseStore } from "@/infrastructure/supabase-store";
import type { RecipeDraft } from "@/lib/types";
import { createClient } from "@/lib/supabase/server";

/** 画面に返す結果。ドメインのルール違反はメッセージとして返し、それ以外は例外のまま */
export type ActionResult<T = void> = { ok: true; value: T } | { ok: false; error: string };

/** Server Actions は URL を知っていれば直接呼べるので、毎回ログインを確かめる（家族かどうかは RLS が守る） */
async function storeForSignedInUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) throw new Error("ログインしてください");
  return new SupabaseStore(supabase);
}

async function run<T>(fn: (store: SupabaseStore) => Promise<T>): Promise<ActionResult<T>> {
  const store = await storeForSignedInUser();
  try {
    return { ok: true, value: await fn(store) };
  } catch (err) {
    if (err instanceof DomainError) return { ok: false, error: err.message };
    console.error(err);
    return { ok: false, error: "保存できませんでした。通信状況を確認してもう一度試してください" };
  }
}

const newId = () => crypto.randomUUID();

/** レシピを保存する。画面の入力はドメインのレシピに変換する時点でルールを確かめる */
export async function saveRecipeAction(input: { id?: string; draft: RecipeDraft }): Promise<ActionResult<string>> {
  const result = await run(async (store) => {
    const id = input.id ?? newId();
    await useCases.saveRecipe(store, recipeFromDraft(id, input.draft), input.id ? "update" : "insert");
    return id;
  });
  if (result.ok) refresh();
  return result;
}

export async function deleteRecipeAction(recipeId: string) {
  const result = await run((store) => useCases.deleteRecipe(store, recipeId));
  if (result.ok) refresh();
  return result;
}

/** 画面に渡す買い物メモの形 */
export type ShoppingMemoView = { text: string; version: number };

const toView = (memo: { text: string; version: number }): ShoppingMemoView => ({ text: memo.text, version: memo.version });

export async function openShoppingMemoAction(): Promise<ActionResult<ShoppingMemoView>> {
  return run(async (store) => toView(await useCases.openShoppingMemo(store)));
}

/**
 * 買い物メモを保存する。baseText・baseVersion は手元で書き始めたときの内容。
 * 相手が先に保存していたら行単位でまとめた結果を返す（merged = true）。
 */
export async function saveShoppingMemoAction(input: {
  baseText: string;
  baseVersion: number;
  text: string;
}): Promise<ActionResult<ShoppingMemoView & { merged: boolean }>> {
  return run(async (store) => {
    const { memo, merged } = await useCases.saveShoppingMemoText(store, input);
    return { ...toView(memo), merged };
  });
}

/** レシピの材料を、作る人数に合わせて買い物メモに入れる */
export async function addRecipeToShoppingMemoAction(input: { recipeId: string; servingsToCook: number }) {
  return run(async (store) => {
    await useCases.addRecipeToShoppingMemo(store, input);
  });
}
