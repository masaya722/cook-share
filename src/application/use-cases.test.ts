import { beforeEach, describe, expect, it } from "vitest";
import { Ingredient } from "@/domain/recipe/ingredient";
import { Recipe } from "@/domain/recipe/recipe";
import { Servings } from "@/domain/recipe/servings";
import { InMemoryStore } from "./in-memory-store";
import { addRecipeToShoppingMemo, deleteRecipe, openShoppingMemo, saveRecipe, saveShoppingMemoText } from "./use-cases";

let store: InMemoryStore;

beforeEach(() => {
  store = new InMemoryStore();
  store.recipes.set(
    "curry",
    Recipe.create({
      id: "curry",
      title: "カレー",
      servings: Servings.of(2),
      ingredients: [Ingredient.of("豚ばら肉", "200g"), Ingredient.of("玉ねぎ", "1個")],
    }),
  );
});

describe("レシピ", () => {
  it("新しいレシピを保存すると、買い物メモに入れられる", async () => {
    await saveRecipe(
      store,
      Recipe.create({ id: "pasta", title: "パスタ", servings: Servings.of(1), ingredients: [Ingredient.of("パスタ", "100g")] }),
      "insert",
    );
    const memo = await addRecipeToShoppingMemo(store, { recipeId: "pasta", servingsToCook: 2 });
    expect(memo.text).toBe("【パスタ（2人分）】\n☐ パスタ 200g");
  });

  it("ないレシピは上書きできない", async () => {
    const r = Recipe.create({ id: "nope", title: "x", servings: Servings.assumed(), ingredients: [] });
    await expect(saveRecipe(store, r, "update")).rejects.toThrow();
  });

  it("削除しても、買い物メモに入れた材料は残る", async () => {
    const { text } = await addRecipeToShoppingMemo(store, { recipeId: "curry", servingsToCook: 2 });
    await deleteRecipe(store, "curry");
    expect(store.recipes.has("curry")).toBe(false);
    expect((await openShoppingMemo(store)).text).toBe(text);
  });
});

describe("買い物メモを保存する", () => {
  it("相手が保存していなければ、そのまま保存する", async () => {
    const opened = await openShoppingMemo(store);
    const { memo, merged } = await saveShoppingMemoText(store, {
      baseText: opened.text,
      baseVersion: opened.version,
      text: "☐ 牛乳\n安ければ2本",
    });
    expect(merged).toBe(false);
    expect(memo.text).toBe("☐ 牛乳\n安ければ2本");
    expect(memo.version).toBe(opened.version + 1);
  });

  it("相手が先に保存していたら、行単位でまとめて保存する（どちらの行も残る）", async () => {
    store.memo.text = "☐ 牛肉";
    const wife = await openShoppingMemo(store);
    const husband = await openShoppingMemo(store);

    await saveShoppingMemoText(store, { baseText: husband.text, baseVersion: husband.version, text: "☐ 牛肉\n☐ 靴洗剤" });
    const { memo, merged } = await saveShoppingMemoText(store, {
      baseText: wife.text,
      baseVersion: wife.version,
      text: "☐ 牛肉\n☐ 卵",
    });
    expect(merged).toBe(true);
    expect(memo.text.split("\n").sort()).toEqual(["☐ 卵", "☐ 牛肉", "☐ 靴洗剤"].sort());
  });
});

describe("レシピの材料を買い物メモに入れる", () => {
  it("作る人数に合わせて、メモの末尾に足して保存する", async () => {
    store.memo.text = "☐ 牛乳";
    await addRecipeToShoppingMemo(store, { recipeId: "curry", servingsToCook: 4 });
    expect((await openShoppingMemo(store)).text).toBe("☐ 牛乳\n\n【カレー（4人分）】\n☐ 豚ばら肉 400g\n☐ 玉ねぎ 2個");
  });

  it("ないレシピは入れられない", async () => {
    await expect(addRecipeToShoppingMemo(store, { recipeId: "nope", servingsToCook: 2 })).rejects.toThrow(
      "レシピが見つかりません",
    );
  });

  it("入れている途中で相手がメモを保存しても、相手の行は消えない", async () => {
    const original = store.saveShoppingMemo.bind(store);
    let first = true;
    store.saveShoppingMemo = async (memo, expected) => {
      if (first) {
        // 保存する直前に、相手が保存した
        first = false;
        store.memo = { text: "☐ 筆箱", version: store.memo.version + 1 };
      }
      return original(memo, expected);
    };
    const memo = await addRecipeToShoppingMemo(store, { recipeId: "curry", servingsToCook: 2 });
    expect(memo.text.startsWith("☐ 筆箱\n\n【カレー")).toBe(true);
  });
});
