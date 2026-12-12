import type { Recipe } from "@/domain/recipe/recipe";
import type { ShoppingMemo } from "@/domain/shopping/shopping-memo";

/** アプリケーション層が使う保存先。本番は Supabase、テストはメモリ上の実装 */
export interface Store {
  loadRecipe(id: string): Promise<Recipe | null>;
  /** レシピを保存する。mode が insert なら新しく作り、update なら上書きする */
  saveRecipe(recipe: Recipe, mode: "insert" | "update"): Promise<void>;
  deleteRecipe(id: string): Promise<void>;

  loadShoppingMemo(): Promise<ShoppingMemo>;
  /**
   * 買い物メモを保存する。保存されているメモの番号が expectedVersion のときだけ保存し、新しい番号を返す。
   * 相手が先に保存していて番号が違えば保存せず null を返す。
   */
  saveShoppingMemo(memo: ShoppingMemo, expectedVersion: number): Promise<number | null>;
}
