import type { Recipe } from "@/domain/recipe/recipe";
import { ShoppingMemo } from "@/domain/shopping/shopping-memo";
import type { Store } from "./store";

/** テスト用のメモリ上の保存先 */
export class InMemoryStore implements Store {
  recipes = new Map<string, Recipe>();
  memo = { text: "", version: 1 };

  async loadRecipe(id: string) {
    return this.recipes.get(id) ?? null;
  }
  async saveRecipe(recipe: Recipe, mode: "insert" | "update") {
    if (mode === "update" && !this.recipes.has(recipe.id)) throw new Error("レシピがありません");
    this.recipes.set(recipe.id, recipe);
  }
  async deleteRecipe(id: string) {
    this.recipes.delete(id);
  }

  async loadShoppingMemo() {
    return ShoppingMemo.reconstitute(this.memo);
  }
  async saveShoppingMemo(memo: ShoppingMemo, expectedVersion: number) {
    if (this.memo.version !== expectedVersion) return null;
    this.memo = { text: memo.text, version: expectedVersion + 1 };
    return this.memo.version;
  }
}
