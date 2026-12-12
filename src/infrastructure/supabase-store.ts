import type { SupabaseClient } from "@supabase/supabase-js";
import type { Store } from "@/application/store";
import type { Recipe } from "@/domain/recipe/recipe";
import { ShoppingMemo } from "@/domain/shopping/shopping-memo";
import type { RecipeRow } from "@/lib/types";
import { toDomainRecipe, toRecipeRow } from "./recipe-mapper";

function check<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data;
}

/** Supabase に保存する Store。読み書きはすべて RLS（家族だけ）の下で行う */
export class SupabaseStore implements Store {
  constructor(private readonly db: SupabaseClient) {}

  async loadRecipe(id: string) {
    const row = check(
      await this.db.from("recipes").select("id, title, servings, ingredients").eq("id", id).maybeSingle(),
    );
    return row ? toDomainRecipe(row as Pick<RecipeRow, "id" | "title" | "servings" | "ingredients">) : null;
  }

  async saveRecipe(recipe: Recipe, mode: "insert" | "update") {
    const row = toRecipeRow(recipe);
    check(
      mode === "insert"
        ? await this.db.from("recipes").insert({ id: recipe.id, ...row }).select("id").single()
        : await this.db.from("recipes").update(row).eq("id", recipe.id).select("id").single(),
    );
  }

  async deleteRecipe(id: string) {
    check(await this.db.from("recipes").delete().eq("id", id));
  }

  async loadShoppingMemo() {
    const row = check(await this.db.from("shopping_memo").select("text, version").maybeSingle()) as {
      text: string;
      version: number;
    } | null;
    if (!row) throw new Error("買い物メモがありません（0008 の SQL を実行してください）");
    return ShoppingMemo.reconstitute(row);
  }

  async saveShoppingMemo(memo: ShoppingMemo, expectedVersion: number) {
    const saved = check(
      await this.db.rpc("save_shopping_memo", {
        new_text: memo.text,
        // 献立があったころの「反映済みの品」。もう使わないが、DB の関数が受け取る形なので空で渡す
        new_reflected: [],
        expected_version: expectedVersion,
      }),
    ) as number | null;
    return saved ?? null;
  }
}
